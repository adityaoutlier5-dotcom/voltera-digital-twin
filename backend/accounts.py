"""Optional local accounts. Configure while the single server is stopped."""
import getpass
import hashlib
import json
import re
import secrets
import sqlite3
import time
from collections import deque
from pathlib import Path
from threading import Lock

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, SecretStr, ConfigDict
from .physics import Parameters
from .research import Study

DB = Path(__file__).with_name("accounts.sqlite3")
ROLES = ("administrator", "operator", "researcher", "student", "viewer")
COOKIE = "voltera_session"
router = APIRouter(prefix="/api/accounts")
sessions = {}
attempts = deque()
guard = Lock()


def connect():
    con = sqlite3.connect(DB)
    con.executescript("""
        CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY, role TEXT, salt BLOB, digest BLOB);
        CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, ts REAL, actor TEXT, action TEXT, status INTEGER);
        CREATE TABLE IF NOT EXISTS studies(id INTEGER PRIMARY KEY, ts REAL, owner TEXT, shared INTEGER, payload TEXT);
    """)
    return con


def derive(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1, dklen=32)


def provision(name, role, password):
    if not re.fullmatch('[a-zA-Z0-9_-]{1,40}', name) or role not in ROLES or not 12<=len(password)<=256:
        raise ValueError("Use a simple account name, valid role and 12-256 character password.")
    salt = secrets.token_bytes(16)
    with connect() as con:
        con.execute('INSERT OR REPLACE INTO users VALUES (?,?,?,?)', (name,role,salt,derive(password,salt)))


def identify(request):
    if not DB.exists():
        return {"name":"local","role":"administrator","protected":False}
    entry = sessions.get(request.cookies.get(COOKIE))
    if entry and time.monotonic()<entry[0]:
        return entry[1]


def allowed(user, method, path):
    if user["role"]=="administrator":
        return True
    if path in ("/api/accounts/audit","/api/records/backup","/api/external"):
        return False
    if method=="GET" or path=="/api/accounts/logout":
        return True
    if path in ("/api/accounts/studies","/api/research/study","/api/research/calibrate","/api/simulate","/api/properties"):
        return user["role"]!="viewer"
    return user["role"]=="operator" and path in ("/api/config","/api/batch","/api/operation","/api/demo")


def log(actor, action, status):
    if DB.exists():
        with connect() as con:
            con.execute("INSERT INTO audit(ts,actor,action,status) VALUES (?,?,?,?)",(time.time(),actor,action,status))


class Credentials(BaseModel):
    name: str = Field(max_length=40)
    password: SecretStr = Field(max_length=256)


@router.post("/login")
def login(body:Credentials, response:Response):
    if not DB.exists():
        raise HTTPException(409,"Local mode")
    now = time.monotonic()
    with guard:
        while attempts and attempts[0]<now-60:
            attempts.popleft()
        if len(attempts)>=10:
            raise HTTPException(429,"Please retry in one minute.")
        attempts.append(now)
    with connect() as con:
        row = con.execute('SELECT role,salt,digest FROM users WHERE name=?',(body.name,)).fetchone()
    digest = derive(body.password.get_secret_value(), row[1] if row else bytes(16))
    if not row or not secrets.compare_digest(row[2],digest):
        log(body.name,"login",401)
        raise HTTPException(401,"Invalid credentials")
    user = dict(name=body.name,role=row[0],protected=True)
    token = secrets.token_urlsafe(32)
    with guard:
        for key in [k for k,v in sessions.items() if v[0]<=now]:
            sessions.pop(key,None)
        sessions[token]=(now+28800,user)
    response.set_cookie(COOKIE,token,httponly=True,samesite="strict",max_age=28800)
    log(body.name,"login",200)
    return user


@router.get("/me")
def me(request:Request):
    return identify(request)


@router.post("/logout")
def logout(request:Request,response:Response):
    sessions.pop(request.cookies.get(COOKIE),None)
    response.delete_cookie(COOKIE)
    return {"signed_out":True}


@router.get("/audit")
def audit():
    if not DB.exists():
        return []
    with connect() as con:
        con.row_factory=sqlite3.Row
        return [dict(r) for r in con.execute("SELECT * FROM audit ORDER BY id DESC LIMIT 100")]


class Revision(BaseModel):
    model_config=ConfigDict(extra="forbid")
    name:str=Field(min_length=1,max_length=100)
    p:Parameters
    baseline:Parameters
    form:Study
    shared:bool=False


@router.post("/studies")
def store(body:Revision,request:Request):
    if not DB.exists():
        raise HTTPException(409,"Enable accounts first")
    user = identify(request)
    if body.shared and user["role"] not in ("administrator","researcher"):
        raise HTTPException(403,"Only researchers and administrators may publish.")
    with connect() as con:
        row=con.execute("INSERT INTO studies(ts,owner,shared,payload) VALUES (?,?,?,?)",
            (time.time(),user["name"],body.shared,body.model_dump_json()))
        return {"id":row.lastrowid}


@router.get("/studies")
def library(request:Request):
    if not DB.exists():
        return []
    with connect() as con:
        rows=con.execute("SELECT id,ts,owner,payload FROM studies WHERE owner=? OR shared=1 ORDER BY id DESC LIMIT 60",
                         (identify(request)["name"],))
        return [dict(**json.loads(payload),id=i,ts=ts,owner=owner) for i,ts,owner,payload in rows]


if __name__=="__main__":
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument("name")
    parser.add_argument("role",choices=ROLES)
    args=parser.parse_args()
    password=getpass.getpass("New password (12-256 characters): ")
    if password!=getpass.getpass("Confirm: "):
        raise SystemExit("Passwords differ")
    provision(args.name,args.role,password)
