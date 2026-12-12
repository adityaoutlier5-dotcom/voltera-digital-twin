"""Opt-in, read-only protocol collectors. Run separately from the dashboard.
No writes to PLCs, OPC nodes, or MQTT command topics exist in this module.
"""
import argparse, asyncio, json, os, time
from pathlib import Path
import httpx
from .runtime import active_url
from .main import Sample, validate_sample

def publish(sample):
    tagged='tag' in sample
    if not tagged:
        validated=Sample(**sample)
        validate_sample(validated)
        sample=validated.model_dump()
    endpoint='integration/readings' if tagged else 'ingest'
    token=os.environ.get('VOLTERA_INGEST_TOKEN')
    if not token: raise RuntimeError('Set VOLTERA_INGEST_TOKEN in both API and collector environments')
    response=httpx.post(active_url()+'/api/'+endpoint,json=[sample],headers={'X-Ingest-Token':token},timeout=10)
    response.raise_for_status()

def deliver(sample):
    try:
        publish(sample)
    except httpx.HTTPError as error:
        print('Reading delivery failed:',error,flush=True)

def mapped_sample(config, value, source):
    if 'tag' in config:
        return dict(tag=config['tag'],origin=config.get('origin','device'),unit=config['unit'],value=float(value)*config.get('scale',1)+config.get('offset',0),timestamp=time.time(),source=source)
    return {'sensor':config['sensor'],'unit':config['unit'],'value':float(value)*config.get('scale',1)+config.get('offset',0),'timestamp':time.time(),'source':source}

async def opcua(config):
    from asyncua import Client
    client=Client(config['endpoint'])
    if config.get('security_string'): await client.set_security_string(config['security_string'])
    if os.getenv('VOLTERA_OPC_USER'): client.set_user(os.environ['VOLTERA_OPC_USER'])
    if os.getenv('VOLTERA_OPC_PASSWORD'): client.set_password(os.environ['VOLTERA_OPC_PASSWORD'])
    async with client:
        while True:
            for mapping in config['mappings']:
                data=await client.get_node(mapping['node']).read_data_value(raise_on_bad_status=False)
                if not data.SourceTimestamp or not data.Value or data.Value.Value is None:
                    continue
                sample=mapped_sample(mapping,data.Value.Value,'OPC UA / '+mapping['node'])
                sample['timestamp']=data.SourceTimestamp.timestamp()
                if 'tag' in sample:
                    sample['quality']='good' if data.StatusCode.is_good() else 'bad'
                elif not data.StatusCode.is_good():
                    continue
                await asyncio.to_thread(deliver,sample)
            await asyncio.sleep(config.get('interval_seconds',2))

async def modbus(config):
    from pymodbus.client import AsyncModbusTcpClient
    client=AsyncModbusTcpClient(config['host'],port=config.get('port',502))
    if not await client.connect(): raise ConnectionError('Modbus connection failed')
    try:
        while True:
            for mapping in config['mappings']:
                # Explicit one-register unsigned integer mapping; signed/float layouts unsupported.
                response=await client.read_input_registers(mapping['address'],count=1,device_id=config.get('device_id',1))
                if response.isError(): raise RuntimeError(str(response))
                await asyncio.to_thread(deliver,mapped_sample(mapping,response.registers[0],'Modbus / '+str(mapping['address'])))
            await asyncio.sleep(config.get('interval_seconds',2))
    finally: client.close()

def mqtt(config):
    import paho.mqtt.client as mqtt_client
    client=mqtt_client.Client(mqtt_client.CallbackAPIVersion.VERSION2)
    if config.get('tls',True): client.tls_set(ca_certs=config.get('ca_file'))
    if os.getenv('VOLTERA_MQTT_USER'): client.username_pw_set(os.environ['VOLTERA_MQTT_USER'],os.getenv('VOLTERA_MQTT_PASSWORD'))
    def connected(client,userdata,flags,reason,properties):
        if reason.is_failure: raise ConnectionError(str(reason))
        client.subscribe(config['topic'],qos=1)
    def message(client,userdata,msg):
        try:
            payload=json.loads(msg.payload)
            # Retain publisher timestamp; do not disguise delayed data as current.
            payload['source']='MQTT / '+msg.topic
            publish(payload)
        except Exception as e: print('Rejected MQTT sample:',type(e).__name__,str(e),flush=True)
    client.on_connect=connected;client.on_message=message
    client.connect(config['host'],config.get('port',8883));client.loop_forever()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description='VOLTERA opt-in read-only collector')
    parser.add_argument('protocol',choices=['opcua','mqtt','modbus']);parser.add_argument('config',type=Path)
    parser.add_argument('--authorized-read',action='store_true',help='Attest the endpoint owner authorized these reads')
    args=parser.parse_args()
    if not args.authorized_read: parser.error('Endpoint-owner authorization is required: --authorized-read')
    config=json.loads(args.config.read_text())
    if args.protocol=='mqtt': mqtt(config)
    else: asyncio.run({'opcua':opcua,'modbus':modbus}[args.protocol](config))
