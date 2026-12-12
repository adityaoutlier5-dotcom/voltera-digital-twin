import json, sqlite3
from pathlib import Path
DB = Path(__file__).resolve().parent / 'voltera.sqlite3'

def connect():
    con=sqlite3.connect(DB)
    con.execute('CREATE TABLE IF NOT EXISTS telemetry (id INTEGER PRIMARY KEY, timestamp REAL NOT NULL, payload TEXT NOT NULL)')
    return con

def save(row):
    with connect() as con:
        con.execute('INSERT INTO telemetry(timestamp,payload) VALUES (?,?)',(row['timestamp'],json.dumps(row)))
        con.execute('DELETE FROM telemetry WHERE id <= (SELECT MAX(id)-100000 FROM telemetry)')

def history(limit=300):
    with connect() as con:
        rows=con.execute('SELECT payload FROM telemetry ORDER BY id DESC LIMIT ?',(limit,)).fetchall()
    return [json.loads(row[0]) for row in reversed(rows)]
