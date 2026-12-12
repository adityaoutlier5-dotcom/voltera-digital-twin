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
