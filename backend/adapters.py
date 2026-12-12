"""Opt-in, read-only protocol collectors. Run separately from the dashboard.
No writes to PLCs, OPC nodes, or MQTT command topics exist in this module.
"""
import argparse, asyncio, json, os, time
from pathlib import Path
import httpx
from .main import Sample, validate_sample

def publish(sample):
    validated=Sample(**sample); validate_sample(validated)
    token=os.environ.get('VOLTERA_INGEST_TOKEN')
    if not token: raise RuntimeError('Set VOLTERA_INGEST_TOKEN in both API and collector environments')
    response=httpx.post('http://127.0.0.1:8000/api/ingest',json=[validated.model_dump()],headers={'X-Ingest-Token':token},timeout=10)
    response.raise_for_status()

def mapped_sample(config, value, source):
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
                value=await client.get_node(mapping['node']).read_value()
                await asyncio.to_thread(publish,mapped_sample(mapping,value,'OPC UA / '+mapping['node']))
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
                await asyncio.to_thread(publish,mapped_sample(mapping,response.registers[0],'Modbus / '+str(mapping['address'])))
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
