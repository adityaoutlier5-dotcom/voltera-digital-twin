"""Monitoring events for the local research dashboard. No physical outputs."""
import json
import time

def prepare(con):
    con.execute("""CREATE TABLE IF NOT EXISTS alarm_events(
        id INTEGER PRIMARY KEY AUTOINCREMENT, tag TEXT NOT NULL,
        asset TEXT NOT NULL, origin TEXT NOT NULL, reason TEXT NOT NULL,
        message TEXT NOT NULL, opened REAL NOT NULL, cleared REAL, acknowledged REAL)""")
    con.execute("""CREATE UNIQUE INDEX IF NOT EXISTS current_alarm
                   ON alarm_events(tag) WHERE cleared IS NULL""")

def evaluate(con, tag, sample, now):
    """Evaluate each accepted sample, including spikes between browser polls."""
    reason = None
    origin = sample['origin'] if sample else 'bridge'
    active = con.execute(
        'SELECT id,reason,origin FROM alarm_events WHERE tag=? AND cleared IS NULL',
        (tag['id'],)).fetchone()
    if tag.get('monitored'):
        if not sample:
            reason = 'missing'
        elif origin == 'offline':
            reason = 'offline'
        elif now - sample['timestamp'] > tag['stale_after_s']:
            reason = 'stale'
        elif sample['quality'] != 'good':
            reason = sample['quality']
        else:
            v = sample['value']
            if v < tag['minimum'] or v > tag['maximum']:
                reason = 'range'
            elif tag.get('alarm_high') is not None and v >= tag['alarm_high']:
                reason = 'high'
            elif tag.get('alarm_low') is not None and v <= tag['alarm_low']:
                reason = 'low'
    if active and active[1:] == (reason, origin):
        return
    if active:
        con.execute('UPDATE alarm_events SET cleared=? WHERE id=?', (now, active[0]))
    if reason:
        message = f"{tag['label']} · {reason}"
        if reason in ('high','low'):
            message += f" · {sample['value']:.5g} {sample['unit']} (limit {tag['alarm_'+reason]:g})"
        con.execute("""INSERT INTO alarm_events(tag,asset,origin,reason,message,opened)
                       VALUES (?,?,?,?,?,?)""",
                    (tag['id'],tag['asset_id'],origin,reason,message,now))

def refresh(con, now=None):
    now = time.time() if now is None else now
    for payload, in con.execute('SELECT payload FROM tags'):
        tag = json.loads(payload)
        row = con.execute('SELECT payload FROM readings WHERE tag=? ORDER BY timestamp DESC LIMIT 1',
                          (tag['id'],)).fetchone()
        evaluate(con,tag,json.loads(row[0]) if row else None,now)
    con.execute('UPDATE alarm_events SET cleared=? WHERE cleared IS NULL AND tag NOT IN (SELECT id FROM tags)',(now,))
    con.execute('DELETE FROM alarm_events WHERE cleared IS NOT NULL AND acknowledged IS NOT NULL AND id < (SELECT max(id)-10000 FROM alarm_events)')

def events(con):
    cursor = con.execute("""SELECT * FROM alarm_events WHERE cleared IS NULL OR acknowledged IS NULL
        OR id IN (SELECT id FROM alarm_events ORDER BY id DESC LIMIT 50) ORDER BY id DESC""")
    return [dict(zip([x[0] for x in cursor.description], row)) for row in cursor]
