import time
import pytest
from fastapi.testclient import TestClient
from backend import main,storage

@pytest.fixture
def client(tmp_path,monkeypatch):
    monkeypatch.setattr(storage,'DB',tmp_path/'test.sqlite3')
    monkeypatch.setattr(main,'parameters',main.Parameters())
    monkeypatch.setattr(main,'state',{'running':True,'fault':'none','snapshot':None,'ticks':0,'thermal_limit':False})
    monkeypatch.setattr(main,'session_history',[])
    monkeypatch.setattr(main,'external',[])
    monkeypatch.delenv('VOLTERA_INGEST_TOKEN',raising=False)
    with TestClient(main.app) as c: yield c

def test_end_to_end(client):
    status=client.get('/api/status').json()
    assert status['snapshot']['source']=='SIMULATED'
    p=status['parameters']; p['current_a']=200
    result=client.post('/api/simulate',json=p)
    assert result.status_code==200 and result.json()['hydrogen_kg_h']>0
    assert client.put('/api/config',json=p).status_code==200
    assert client.get('/api/history').json()
    assert 'SIMULATED' in client.get('/api/export').text
    assert client.get('/api/report').json()['disclaimer'].startswith('SIMULATION')
    with client.websocket_connect('/ws') as ws: assert ws.receive_json()['snapshot']['source']=='SIMULATED'

def test_invalid_and_property_states(client):
    assert client.post('/api/simulate',json={'current_a':-20}).status_code==422
    assert client.post('/api/simulate',json={'technology':'other'}).status_code==422
    assert client.post('/api/properties',json={'fluid':'Benzene'}).status_code==422
    r=client.post('/api/properties',json={'fluid':'Water','temperature_c':25,'pressure_bar':1})
    assert r.status_code==200 and 990<r.json()['density_kg_m3']<1005

def test_demo_fault_and_forecast(client):
    client.post('/api/demo',json={'running':True,'fault':'compressor'})
    main.tick()
    assert client.get('/api/diagnostics').json()['anomaly']
    client.post('/api/demo',json={'running':True,'fault':'none'})
    for i in range(12): main.tick()
    assert not client.get('/api/diagnostics').json()['anomaly']
    assert len(client.get('/api/diagnostics').json()['forecasts'])==2

def test_ingest_auth_validation_and_separation(client,monkeypatch):
    row={'sensor':'temperature','value':60,'unit':'°C','timestamp':time.time(),'source':'test'}
    assert client.post('/api/ingest',json=[row]).status_code==503
    monkeypatch.setenv('VOLTERA_INGEST_TOKEN','test-only-token')
    assert client.post('/api/ingest',json=[row]).status_code==401
    headers={'X-Ingest-Token':'test-only-token'}
    assert client.post('/api/ingest',json=[{**row,'unit':'K'}],headers=headers).status_code==422
    assert client.post('/api/ingest',json=[row],headers=headers).status_code==200
    assert client.get('/api/status').json()['snapshot']['source']=='SIMULATED'
    assert client.get('/api/external',headers=headers).json()[0]['source']=='test'

def test_csv_transactional_validation(client):
    header='sensor,value,unit,timestamp,source\n'
    valid=f'temperature,50,°C,{time.time()},offline\n'
    assert client.post('/api/import-csv',content=header+valid+'bad,1,x,0,x').status_code==422
    assert len(main.external)==0
    assert client.post('/api/import-csv',content=header+valid).json()['accepted']==1

def test_cross_origin_mutation_blocked(client):
    assert client.post('/api/demo',json={'running':False},headers={'origin':'https://evil.example'}).status_code==403

def test_batch_inventory_and_speed(client):
    body = {'parameters':{'current_a':180}, 'speed':30}
    result = client.post('/api/batch',json=body).json()
    assert result['snapshot']['elapsed_s']==0
    main.tick()
    s=main.state['snapshot']
    assert s['elapsed_s']==60
    assert s['hydrogen_total_kg']==pytest.approx(s['hydrogen_kg_h']/60)
    assert 65-s['water_level_pct']==pytest.approx(s['hydrogen_total_kg']+s['oxygen_total_kg'],rel=.0001)
    assert s['electricity_kwh']>0
    assert client.post('/api/batch',json={**body,'speed':-1}).status_code==422

def test_batch_zero_and_depletion(client):
    client.post('/api/batch',json={'parameters':{'current_a':0}})
    main.tick()
    assert main.state['snapshot']['hydrogen_total_kg']==0
    assert main.state['snapshot']['water_level_pct']==65
    client.post('/api/batch',json={'parameters':{'current_a':150}})
    main.state['batch']['water_level_pct']=.000001
    main.tick()
    assert main.state['snapshot']['water_level_pct']==0
    assert not main.state['running']
    assert client.post('/api/demo',json={'running':True}).status_code==409
    assert client.post('/api/batch',json={'parameters':{}}).json()['running']

@pytest.mark.parametrize('fault,target',[('temperature','EL-101'),('production','GS-101'),('equipment','P-102')])
def test_alarm_drill(client,fault,target):
    assert client.post('/api/demo',json={'running':False,'fault':fault,'failed_asset':target}).status_code==200
    snapshot=client.get('/api/status').json()['snapshot']
    assert snapshot['alerts'][0]['asset']==target
    client.post('/api/demo',json={'running':False,'fault':'none'})
    assert not client.get('/api/status').json()['snapshot']['alerts']

def test_production_threshold(client):
    data=client.post('/api/batch',json={'parameters':{'current_a':450}}).json()
    assert any(a['asset']=='GS-101' for a in data['snapshot']['alerts'])

def test_inlet_and_speed_preserve_inventory(client):
    client.post('/api/batch',json={'parameters':{'makeup_kg_h':0,'recovery':.85}})
    client.post('/api/demo',json={'running':False})
    for payload in [{'action':'speed','speed':30},{'action':'inlet','makeup_kg_h':120}]:
        response=client.post('/api/operation',json=payload)
        assert response.status_code==200
        assert not response.json()['running']
    s=response.json()['snapshot']
    assert s['water_level_pct']==65 and s['inlet_kg_h']==102 and s['elapsed_s']==0
    client.post('/api/demo',json={'running':True})
    main.tick()
    t=main.state['snapshot']
    assert t['run_id']==s['run_id']
    assert t['water_level_pct']==pytest.approx(65+t['water_net_kg_h']/60)
    client.post('/api/demo',json={'running':True,'fault':'water'})
    main.tick()
    assert main.state['snapshot']['inlet_kg_h']==0
    assert main.state['snapshot']['water_level_pct']<t['water_level_pct']
    for bad in [{'action':'inlet'},{'action':'inlet','makeup_kg_h':220},{'action':'speed','speed':5}]:
        assert client.post('/api/operation',json=bad).status_code==422

def test_full_tank_only_replaces_outflow(client):
    client.post('/api/batch',json={'parameters':{'makeup_kg_h':120}})
    for _ in range(2):
        main.state['batch']['water_level_pct']=99.999
        main.tick()
        s=main.state['snapshot']
        assert s['water_level_pct']==pytest.approx(100)
        assert s['water_net_kg_h']==0 and s['inlet_kg_h']==s['water_kg_h']

def test_live_rates_and_reserve_alarms(client):
    def rates(water, demand):
        return client.post('/api/operation',json=dict(action='rates',makeup_kg_h=water,demand_kg_h=demand))
    client.post('/api/batch',json={'parameters':{'makeup_kg_h':120}})
    main.tick()
    before=main.state['snapshot']
    start=rates(0,.6).json()['snapshot']
    assert start['stored_kg']==before['stored_kg'] and start['delivery_kg_h']==.6
    assert {'TK-101','H2-101'}<={a['asset'] for a in start['alerts']}
    main.tick()
    end=main.state['snapshot']
    assert end['water_level_pct']<start['water_level_pct'] and end['stored_kg']<start['stored_kg']
    assert end['hydrogen_total_kg']==pytest.approx(end['stored_kg']+end['delivered_kg'])
    assert not rates(120,0).json()['snapshot']['alerts']
    main.state['batch']['water_level_pct']=19
    assert rates(0,0).json()['snapshot']['alerts'][0]['severity']=='critical'
    for bad in (-1,101,None):
        assert rates(0,bad).status_code==422
    main.state['batch']['water_level_pct']=0
    rates(120,100)
    assert client.post('/api/operation',json={'action':'start'}).json()['running']
    main.tick()
    assert main.state['snapshot']['water_level_pct']>0
    assert main.state['snapshot']['stored_kg']==0
