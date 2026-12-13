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
