from fastapi.testclient import TestClient
from backend import main


def test_cloud_boundaries(monkeypatch):
    origin = "https://voltera.example"
    monkeypatch.setattr(main,"CLOUD",True)
    monkeypatch.setattr(main,"CLOUD_ORIGINS",{origin})
    client=TestClient(main.app)
    assert client.get("/api/accounts/me").json()["role"]=="operator"
    for path in ("accounts/audit","external","integration/snapshot","records/backup"):
        assert client.get("/api/"+path).status_code==403
    assert client.post("/api/integration/readings",json=[]).status_code==403
    assert client.post("/api/simulate",headers={"origin":origin},json={}).status_code==200
    assert client.post("/api/simulate",headers={"origin":"https://other.example"},json={}).status_code==403
    with client.websocket_connect("/ws",headers={"origin":origin}) as ws:
        assert ws.receive_json()["build"]==main.VERSION["build"]


def test_plant_startup_without_research_packages(tmp_path):
    import subprocess
    import sys
    from pathlib import Path

    script = """
import sys
from pathlib import Path
from fastapi.testclient import TestClient
from backend import main, storage, integration
storage.DB = Path(sys.argv[1]) / 'plant.sqlite3'
integration.DB = Path(sys.argv[1]) / 'integration.sqlite3'
with TestClient(main.app) as client:
    assert client.get('/api/health').status_code == 200
    assert client.get('/api/status').json()['snapshot']['source'] == 'SIMULATED'
    with client.websocket_connect('/ws') as socket:
        assert socket.receive_json()['snapshot']['source'] == 'SIMULATED'
    assert main._diagnostics is None
    for module in ('sklearn', 'numpy', 'scipy', 'CoolProp'):
        assert module not in sys.modules, module
"""
    subprocess.run([sys.executable, '-c', script, str(tmp_path)],
                   cwd=Path(__file__).resolve().parents[1], check=True, timeout=30)


def test_concurrent_first_diagnostics_request(monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    from backend import diagnostics

    created = []
    def build():
        created.append(object())
        return created[-1]

    monkeypatch.setattr(main, '_diagnostics', None)
    monkeypatch.setattr(diagnostics, 'Diagnostics', build)
    with ThreadPoolExecutor(max_workers=4) as pool:
        models = list(pool.map(lambda _: main.get_diagnostics(), range(8)))
    assert len(created) == 1
    assert all(model is created[0] for model in models)
