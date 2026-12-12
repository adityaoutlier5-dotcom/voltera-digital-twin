import time
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from backend import integration
from backend.adapters import mapped_sample

BASE = "/api/integration"
TOKEN = "test-only-local-token-for-bridge"

@pytest.fixture
def api(tmp_path, monkeypatch):
    monkeypatch.setattr(integration, "DB", tmp_path / "data.sqlite3")
    monkeypatch.setenv("VOLTERA_INGEST_TOKEN", TOKEN)
    app = FastAPI()
    app.include_router(integration.router)
    with TestClient(app, headers={"X-Ingest-Token": TOKEN}) as client:
        yield client

def sample(**kw):
    return dict(dict(tag="TT-101", unit="K", value=333.15, timestamp=time.time(),
                     origin="commissioning", source="bench"), **kw)

def stack(api):
    channels = api.get(BASE+"/snapshot").json()["channels"]
    return next(c for c in channels if c["id"]=="TT-101")

def test_lock_and_dry_run(api, monkeypatch):
    assert api.get(BASE+"/snapshot", headers={"X-Ingest-Token":"wrong"}).status_code == 401
    assert api.post(BASE+"/commissioning-check").json()["hardware_tested"] is False
    assert stack(api)["quality"] == "missing"
    monkeypatch.delenv("VOLTERA_INGEST_TOKEN")
    assert api.post(BASE+"/readings", json=[sample()]).status_code == 503

def test_conversion_and_history(api):
    row = sample()
    assert api.post(BASE+"/readings", json=[row]).status_code == 200
    assert api.post(BASE+"/readings", json=[row]).status_code == 409
    c = stack(api)
    assert c["value"] == pytest.approx(60)
    assert c["origin"] == "commissioning"
    assert api.get(BASE+"/history/TT-101").json()[0]["raw_unit"] == "K"
    tags = api.get(BASE+"/tags").json()
    next(t for t in tags if t["id"]=="TT-101")["asset_id"]="C-101"
    assert api.put(BASE+"/tags", json=tags).status_code == 409

@pytest.mark.parametrize("changes", [dict(unit="Pa"),dict(value=600),dict(tag="UNKNOWN")])
def test_reject_entire_batch(api, changes):
    assert api.post(BASE+"/readings",json=[sample(),sample(**changes)]).status_code == 422
    assert stack(api)["value"] is None

@pytest.mark.parametrize("quality", ["bad","uncertain","stale","offline"])
def test_unusable(api, quality):
    changes = {"stale":dict(timestamp=time.time()-60),"offline":dict(origin="offline")}
    row = sample(**changes.get(quality,dict(quality=quality)))
    assert api.post(BASE+"/readings", json=[row]).status_code == 200
    c = stack(api)
    assert c["quality"] == quality and c["value"] is None

def test_mapping(api):
    row = mapped_sample(dict(tag="TT-101",unit="K",scale=.01,origin="commissioning"),33315,"test")
    assert api.post(BASE+"/readings",json=[row]).status_code == 200
    assert stack(api)["value"] == pytest.approx(60)
