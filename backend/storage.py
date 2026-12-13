import json, sqlite3, os
from pathlib import Path
DB = Path(__file__).resolve().parent / 'voltera.sqlite3'

def connect():
    con=sqlite3.connect(DB)
    con.execute('CREATE TABLE IF NOT EXISTS telemetry (id INTEGER PRIMARY KEY, timestamp REAL NOT NULL, payload TEXT NOT NULL)')
    con.execute('CREATE INDEX IF NOT EXISTS sample_time ON telemetry(timestamp)')
    return con

def save(row):
    with connect() as con:
        con.execute('INSERT INTO telemetry(timestamp,payload) VALUES (?,?)',(row['timestamp'],json.dumps(row)))
        con.execute('DELETE FROM telemetry WHERE id <= (SELECT MAX(id)-? FROM telemetry)',
                    (2500 if os.getenv('RENDER') or os.getenv('VOLTERA_CLOUD_ORIGIN') else 100000,))

def history(limit=300):
    with connect() as con:
        rows=con.execute('SELECT payload FROM telemetry ORDER BY id DESC LIMIT ?',(limit,)).fetchall()
    return [json.loads(row[0]) for row in reversed(rows)]


def search(start, end, run, faults, limit):
    where = ['timestamp BETWEEN ? AND ?']
    args = [start, end]
    if run:
        where.append("json_extract(payload,'$.run_id')=?")
        args.append(run)
    if faults:
        where.append("json_extract(payload,'$.fault') != 'none'")
    with connect() as con:
        rows = con.execute('SELECT payload FROM telemetry WHERE '+' AND '.join(where)
                           +' ORDER BY timestamp DESC, id DESC LIMIT ?', [*args,limit]).fetchall()
    return [json.loads(row[0]) for row in reversed(rows)]


def backup():
    # Page by ID, releasing the read lock between chunks for slow clients.
    with connect() as con:
        end = con.execute('SELECT MAX(id) FROM telemetry').fetchone()[0] or 0
        last = 0
        while last < end:
            rows = con.execute('SELECT id,payload FROM telemetry WHERE id>? AND id<=? ORDER BY id LIMIT 64',
                               (last,end)).fetchall()
            if not rows:
                break
            last = rows[-1][0]
            yield ''.join(row[1]+'\n' for row in rows)
