"""Check ZIP compatibility, fallback port origins and stale build rejection."""
import shutil
from fastapi.testclient import TestClient
from backend import main, runtime
from scripts import launch


def test_exported_dashboard_matches_sources(tmp_path):
    assert runtime.frontend_current()
    front = tmp_path / 'copy with spaces'
    shutil.copytree(runtime.FRONT, front, ignore=shutil.ignore_patterns('node_modules', '*.tsbuildinfo'))
    html = front/'dist/index.html'
    original = html.read_bytes()
    html.write_bytes(original.replace(b'\n', b'\r\n'))
    assert runtime.frontend_current(front)
    html.write_bytes(b'old dashboard')
    assert not runtime.frontend_current(front)
    html.write_bytes(original)
    (front/'src/App.tsx').write_text('changed source')
    assert not runtime.frontend_current(front)


def test_alternate_origin_and_no_cache():
    client = TestClient(main.app, base_url='http://127.0.0.1:8003')
    assert client.get('/api/version').json() == runtime.identity()
    assert client.get('/').headers['cache-control'] == 'no-store'
    url = 'http://127.0.0.1:8003'
    assert client.post('/api/simulate',headers={'origin':url},json={}).status_code == 200
    assert client.post('/api/simulate',headers={'origin':'http://localhost:8000'},json={}).status_code == 403
    with client.websocket_connect('ws://127.0.0.1:8003/ws',headers={'origin':url}) as ws:
        assert ws.receive_json()['build'] == runtime.identity()['build']


def test_skip_old_server_reuse_exact_copy(monkeypatch):
    class FakeSocket:
        def __enter__(self): return self
        def __exit__(self,*args): pass
        def setsockopt(self,*args): pass
        def bind(self,address):
            if address[1] in (8000,8002): raise OSError('busy')
    monkeypatch.setattr(launch.socket,'socket',FakeSocket)
    monkeypatch.setattr(launch,'matches',lambda port, expected: port==8002 and expected=='current')
    assert launch.choose_port('current') == (8002,True)
    assert launch.choose_port('another folder') == (8001,False)
