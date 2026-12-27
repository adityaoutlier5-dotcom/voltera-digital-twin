"""Read-only tagged telemetry with durable provenance and explicit quality.

No plant-control calls. Authenticated transport is not proof of calibration.
"""
from . import alarms
import json, math, os, secrets, sqlite3, time
from pathlib import Path
from typing import Literal
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator

DB=Path(__file__).resolve().parent/'integration.sqlite3'
router=APIRouter(prefix='/api/integration',tags=['Read-only sensor integration'])
ASSETS={'WT-101','TK-101','P-101','EL-101','HX-101','GS-101','PU-101','C-101','H2-101','CL-101','PS-101','O2-101','VS-101','FV-101','FT-101','PT-101','GD-101','P-102','PV-101','WG-101','BAT-101','P-103','FL-101','EC-101'}
UNITS={'temperature':'°C','pressure':'bar','flow':'kg/h','voltage':'V','current':'A','hydrogen_concentration':'%','water_level':'%','vibration':'mm/s','power':'kW'}
CONVERSIONS={'temperature':{'°C':(1,0),'K':(1,-273.15),'°F':(5/9,-32*5/9)},'pressure':{'bar':(1,0),'kPa':(.01,0),'Pa':(.00001,0)},'flow':{'kg/h':(1,0),'kg/s':(3600,0)},'voltage':{'V':(1,0),'mV':(.001,0)},'current':{'A':(1,0),'mA':(.001,0)},'hydrogen_concentration':{'%':(1,0),'ppm':(.0001,0)},'water_level':{'%':(1,0)},'vibration':{'mm/s':(1,0)},'power':{'kW':(1,0),'W':(.001,0)}}

class Tag(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
    id:str=Field(pattern=r'^[A-Za-z0-9_.-]{1,64}$')
    asset_id:str
    label:str=Field(min_length=1,max_length=100)
    sensor:Literal['temperature','pressure','flow','voltage','current','hydrogen_concentration','water_level','vibration','power']
    minimum:float
    maximum:float
    monitored:bool=False
    alarm_low:float|None=None
    alarm_high:float|None=None
    stale_after_s:float=Field(15,ge=2,le=3600)
    @model_validator(mode='after')
    def domain(self):
        if self.asset_id not in ASSETS:raise ValueError('Unknown asset ID')
        if self.minimum>=self.maximum:raise ValueError('Minimum must be below maximum')
        for threshold in (self.alarm_low,self.alarm_high):
            if threshold is not None and not self.minimum<=threshold<=self.maximum:
                raise ValueError('Alarm limits must fall inside the engineering range')
        if self.alarm_low is not None and self.alarm_high is not None and self.alarm_low>=self.alarm_high:
            raise ValueError('Low alarm must be below high alarm')
        return self

class Reading(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
    tag:str=Field(pattern=r'^[A-Za-z0-9_.-]{1,64}$')
    value:float
    unit:str
    timestamp:float
    quality:Literal['good','uncertain','bad']='good'
    origin:Literal['device','commissioning','offline']
    source:str=Field(min_length=1,max_length=120)

def seed_tags():
    rows=[('TT-101','EL-101','Stack temperature','temperature',0,100),('PT-101','PT-101','Electrolyzer gas pressure (absolute)','pressure',0,40),('FT-H2','GS-101','Hydrogen product mass flow','flow',0,20),('FT-WATER','FT-101','Feedwater mass flow','flow',0,1000),('VT-101','EL-101','Stack DC voltage','voltage',0,1000),('IT-101','EL-101','Stack DC current','current',0,1000),('LT-101','TK-101','Feedwater tank level','water_level',0,100),('VT-C101','C-101','Compressor vibration RMS','vibration',0,100),('GD-101','GD-101','Ambient hydrogen concentration','hydrogen_concentration',0,100),('PWR-101','PS-101','Electrical input power','power',0,1000),('TT-COOL','CL-101','Coolant outlet temperature','temperature',0,100),('PT-STORAGE','H2-101','Storage pressure (absolute)','pressure',0,400)]
    return [Tag(id=i,asset_id=a,label=l,sensor=s,minimum=lo,maximum=hi).model_dump() for i,a,l,s,lo,hi in rows]

def connection():
    con=sqlite3.connect(DB,timeout=10)
    con.execute('PRAGMA journal_mode=WAL')
    con.execute('CREATE TABLE IF NOT EXISTS tags(id TEXT PRIMARY KEY,payload TEXT NOT NULL)')
    con.execute('CREATE TABLE IF NOT EXISTS readings(id INTEGER PRIMARY KEY,tag TEXT NOT NULL, timestamp REAL NOT NULL, received_at REAL NOT NULL,payload TEXT NOT NULL)')
    con.execute('CREATE INDEX IF NOT EXISTS readings_tag_time ON readings(tag,timestamp)')
    con.execute('CREATE TABLE IF NOT EXISTS registry_state(id INTEGER PRIMARY KEY)')
    if not con.execute('SELECT id FROM registry_state').fetchone():
        con.executemany('INSERT OR IGNORE INTO tags VALUES (?,?)',[(r['id'],json.dumps(r)) for r in seed_tags()])
        con.execute('INSERT OR IGNORE INTO registry_state VALUES (1)');con.commit()
    alarms.prepare(con)
    return con

def require_token(token):
    key=os.getenv('VOLTERA_INGEST_TOKEN','')
    if len(key)<24 or key.startswith('replace-'):raise HTTPException(503,'Sensor bridge locked. Configure a unique VOLTERA_INGEST_TOKEN of at least 24 characters and restart the server.')
    if not token or not secrets.compare_digest(token.encode(),key.encode()):raise HTTPException(401,'Invalid sensor bridge token')

@router.get('/status')
def bridge_status():
    with connection() as con:
        n=con.execute('SELECT COUNT(*) FROM tags').fetchone()[0]
    key=os.getenv('VOLTERA_INGEST_TOKEN','')
    return {'enabled':len(key)>=24 and not key.startswith('replace-'),'configured_tags':n,'physical_control':False,'hardware_commissioned':False}

@router.get('/tags')
def tags():
    with connection() as con:return [json.loads(r[0]) for r in con.execute('SELECT payload FROM tags ORDER BY id')]

@router.put('/tags')
def save_tags(rows:list[Tag],x_ingest_token:str|None=Header(None)):
    require_token(x_ingest_token)
    if not 1<=len(rows)<=100 or len({r.id for r in rows})!=len(rows):raise HTTPException(422,'Require 1–100 unique tag IDs')
    with connection() as con:
        con.execute('BEGIN IMMEDIATE')
        removed={r[0] for r in con.execute('SELECT DISTINCT tag FROM readings')}-{r.id for r in rows}
        if removed: raise HTTPException(409,'Keep tags with recorded data in the registry.')
        # Do not reinterpret historical measurements after a unit/asset mapping change.
        old={r['id']:r for r in [json.loads(x[0]) for x in con.execute('SELECT payload FROM tags')]}
        for r in rows:
            if r.id in old and any(old[r.id][k]!=getattr(r,k) for k in ('sensor','asset_id')) and con.execute('SELECT 1 FROM readings WHERE tag=? LIMIT 1',(r.id,)).fetchone():
                raise HTTPException(409,'A tag with recorded readings cannot change sensor type or asset. Use a new tag ID.')
        con.execute('DELETE FROM tags')
        con.executemany('INSERT INTO tags VALUES (?,?)',[(r.id,json.dumps(r.model_dump())) for r in rows])
        alarms.refresh(con)
    return {'saved':len(rows)}

@router.post('/readings')
def ingest(rows:list[Reading],x_ingest_token:str|None=Header(None)):
    require_token(x_ingest_token)
    if not 1<=len(rows)<=1000:raise HTTPException(422,'Require 1–1000 readings per batch')
    now=time.time(); pending=[]
    with connection() as con:
        con.execute('BEGIN IMMEDIATE')
        registry={r['id']:r for r in [json.loads(x[0]) for x in con.execute('SELECT payload FROM tags')]}
        latest={r[0]:r[1] for r in con.execute('SELECT tag,MAX(timestamp) FROM readings GROUP BY tag')}
        for reading in rows:
            tag=registry.get(reading.tag)
            if tag is None:raise HTTPException(422,f'Unknown tag {reading.tag}')
            conversion=CONVERSIONS[tag['sensor']].get(reading.unit)
            if conversion is None:raise HTTPException(422,f'Unsupported unit for {reading.tag}; volumetric/mass-flow and gauge/absolute-pressure conversion require a reviewed upstream transform.')
            value=reading.value*conversion[0]+conversion[1]
            if not math.isfinite(value) or (not tag.get('monitored') and not tag['minimum']<=value<=tag['maximum']):raise HTTPException(422,f'{reading.tag} outside configured engineering range')
            if not now-86400<=reading.timestamp<=now+5:raise HTTPException(422,f'{reading.tag} timestamp outside the accepted 24-hour window')
            if reading.timestamp<=latest.get(reading.tag,0):raise HTTPException(409,f'{reading.tag} duplicate or out-of-order sample')
            latest[reading.tag]=reading.timestamp
            payload={**reading.model_dump(),'value':value,'unit':UNITS[tag['sensor']],'raw_value':reading.value,'raw_unit':reading.unit,'received_at':now}
            alarms.evaluate(con,tag,payload,now)
            pending.append((reading.tag,reading.timestamp,now,json.dumps(payload)))
        con.executemany('INSERT INTO readings(tag,timestamp,received_at,payload) VALUES (?,?,?,?)',pending)
        con.execute('DELETE FROM readings WHERE id <= (SELECT MAX(id)-100000 FROM readings)')
    return {'accepted':len(pending),'physical_control':False}

@router.get('/snapshot')
def snapshot(x_ingest_token:str|None=Header(None)):
    require_token(x_ingest_token); now=time.time(); channels=[]
    with connection() as con:
        con.execute('BEGIN IMMEDIATE')
        alarms.refresh(con,now)
        events=alarms.events(con)
        for payload, in con.execute('SELECT payload FROM tags ORDER BY id'):
            tag=json.loads(payload)
            row=con.execute('SELECT payload FROM readings WHERE tag=? ORDER BY timestamp DESC LIMIT 1',(tag['id'],)).fetchone()
            sample=json.loads(row[0]) if row else None
            age=max(0,now-sample['timestamp']) if sample else None
            quality='missing' if sample is None else 'stale' if age>tag['stale_after_s'] else sample['quality']
            if sample and not tag['minimum']<=sample['value']<=tag['maximum']: quality='out of range'
            if sample and sample['origin']=='offline': quality='offline'
            usable=quality=='good'
            channels.append({**tag,'unit':UNITS[tag['sensor']],'quality':quality,'value':sample['value'] if usable else None,'last_value':sample['value'] if sample else None,'timestamp':sample['timestamp'] if sample else None,'age_s':age,'source':sample['source'] if sample else None,'origin':sample['origin'] if sample else None,'received_at':sample['received_at'] if sample else None})
    return {'events':events,'channels':channels,'checked_at':now,'provenance':'External readings: device identity and calibration are not independently verified. Commissioning samples are tests.','physical_control':False}

@router.get('/history/{tag}')
def history(tag:str,limit:int=120,x_ingest_token:str|None=Header(None)):
    require_token(x_ingest_token)
    with connection() as con:rows=con.execute('SELECT payload FROM readings WHERE tag=? ORDER BY timestamp DESC LIMIT ?',(tag,max(1,min(limit,1000)))).fetchall()
    return [json.loads(r[0]) for r in reversed(rows)]

@router.post('/commissioning-check')
def commissioning_check(x_ingest_token:str|None=Header(None)):
    require_token(x_ingest_token)
    # A dry run never inserts synthetic data into the sensor historian.
    return {'ok':True,'authentication':'accepted','registry_tags':len(tags()),'storage':'available','hardware_tested':False,'notice':'Local API/database check only. No sensor was connected or reading inserted.'}


@router.post('/events/{event_id}/ack')
def acknowledge(event_id:int,x_ingest_token:str|None=Header(None)):
    require_token(x_ingest_token)
    with connection() as con:
        changed=con.execute('UPDATE alarm_events SET acknowledged=COALESCE(acknowledged,?) WHERE id=?',(time.time(),event_id))
        if not changed.rowcount: raise HTTPException(404,'Unknown event')
    return {'acknowledged':event_id}

def check_freshness():
    if not DB.exists():return
    with connection() as con:
        con.execute('BEGIN IMMEDIATE')
        alarms.refresh(con)

class Limits(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
    monitored:bool
    alarm_low:float|None
    alarm_high:float|None
    stale_after_s:float=Field(ge=2,le=3600)

@router.put('/tags/{tag_id}/limits')
def update_limits(tag_id:str,limits:Limits,x_ingest_token:str|None=Header(None)):
    require_token(x_ingest_token)
    with connection() as con:
        con.execute('BEGIN IMMEDIATE')
        row=con.execute('SELECT payload FROM tags WHERE id=?',(tag_id,)).fetchone()
        if not row:raise HTTPException(404,'Unknown tag')
        try:
            tag=Tag(**{**json.loads(row[0]),**limits.model_dump()})
        except ValueError:
            raise HTTPException(422,'Use limits within the instrument range and keep low below high.')
        con.execute('UPDATE tags SET payload=? WHERE id=?',(tag.model_dump_json(),tag_id))
        alarms.refresh(con)
    return tag
