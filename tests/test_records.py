import json
from fastapi.testclient import TestClient
from backend import main, storage


def test_record_search_and_backup(tmp_path, monkeypatch):
    monkeypatch.setattr(storage, "DB", tmp_path/"records.db")
    client = TestClient(main.app)
    for n in range(70):
        storage.save(dict(timestamp=n, run_id=str(n//10), fault="pump" if n%2 else "none"))
    data = client.get("/api/records?start=21&end=30&run=2&faults=true&limit=3").json()
    assert [r["timestamp"] for r in data] == [25,27,29]
    assert client.get("/api/records?start=20&end=1").status_code == 422
    assert client.get("/api/records?limit=501").status_code == 422
    rows = client.get("/api/records/backup").text.splitlines()
    assert [json.loads(row)["timestamp"] for row in rows] == list(range(70))
    health = client.get("/api/health").json()
    assert health["build"] == main.VERSION["build"]
    assert health["built"] != "unknown"
    assert health["version"] == main.app.version
