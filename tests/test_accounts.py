from fastapi.testclient import TestClient
from backend import accounts, main


def test_roles_and_revisions(tmp_path, monkeypatch):
    monkeypatch.setattr(accounts,"DB",tmp_path/"accounts.sqlite3")
    monkeypatch.setattr(accounts,"sessions",{})
    monkeypatch.setattr(accounts,"attempts",accounts.deque())
    client=TestClient(main.app)
    assert not client.get("/api/accounts/me").json()["protected"]
    pw="test password for local role checks"
    for role in accounts.ROLES:
        accounts.provision(role,role,pw)
    assert client.get("/api/status").status_code==401
    assert client.get("/api/version").status_code==200
    path="/api/accounts/studies"
    body=dict(name="example",p={},baseline={},form={"parameters":{},"kind":"grid"})
    def sign_in(role):
        res=client.post("/api/accounts/login",json=dict(name=role,password=pw))
        assert res.json()["role"]==role
        assert "HttpOnly" in res.headers["set-cookie"]
    sign_in("researcher")
    assert client.post(path,json=body).status_code==200
    assert client.post(path,json={**body,"shared":True}).status_code==200
    assert len(client.get(path).json())==2
    assert client.post("/api/demo",json={}).status_code==403
    sign_in("student")
    assert len(client.get(path).json())==1
    assert client.post(path,json={**body,"shared":True}).status_code==403
    assert client.post(path,json=body).status_code==200
    sign_in("viewer")
    assert client.get("/api/status").status_code==200
    assert client.post(path,json=body).status_code==403
    assert client.get("/api/accounts/audit").status_code==403
    sign_in("operator")
    assert client.post("/api/demo",json={"running":"invalid"}).status_code==422
    sign_in("administrator")
    assert client.get("/api/accounts/audit").json()
    assert client.post("/api/accounts/logout").status_code==200
    assert client.get("/api/status").status_code==401
