"""Identify the running copy independently of Git, including ZIP downloads."""
import hashlib
import http.client
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FRONT = ROOT / "frontend"
PORTS = range(8000, 8020)
ADDRESS = ROOT / "server.local.json"


def digest(path):
    data = path.read_bytes()
    if path.suffix in {".py", ".txt", ".js", ".mjs", ".ts", ".tsx", ".css", ".html", ".json"}:
        data = data.replace(b"\r\n", b"\n")
    return hashlib.sha256(data).hexdigest()


def frontend_current(front=FRONT):
    try:
        manifest = json.loads((front / "dist/build.json").read_text(encoding="utf8"))
        files = {"package.json", "package-lock.json", "index.html", "vite.config.ts",
                 "tsconfig.json", "stamp.mjs", "dist/index.html", "dist/built.json"}
        files.update(p.relative_to(front).as_posix() for p in (front / "src").rglob("*") if p.is_file())
        if not isinstance(manifest, dict) or not files.issubset(manifest):
            return False
        for name, value in manifest.items():
            if name not in files and not (name.startswith("dist/assets/") and Path(name).name == name[12:]):
                return False
            if digest(front / name) != value:
                return False
        return True
    except (ValueError, OSError):
        return False


def identity():
    files = sorted((ROOT / "backend").glob("*.py")) + [ROOT / "requirements-lock.txt", FRONT / "dist/build.json"]
    key = hashlib.sha256()
    for path in files:
        key.update(path.name.encode())
        if path.is_file():
            key.update(digest(path).encode())
    return {"app":"VOLTERA","build":key.hexdigest()[:12],
            "folder":hashlib.sha256(str(ROOT).casefold().encode()).hexdigest()[:16]}


def matches(port, expected):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=1)
    try:
        conn.request("GET", "/api/version")
        response = conn.getresponse()
        return response.status == 200 and json.loads(response.read(2048)) == expected
    except (OSError, ValueError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def active_url():
    try:
        port = int(json.loads(ADDRESS.read_text(encoding="utf8"))["port"])
    except (OSError, KeyError, TypeError, ValueError):
        port = 8000
    expected = identity()
    for candidate in dict.fromkeys([port, 8000]):
        if candidate in PORTS and matches(candidate, expected):
            return f"http://127.0.0.1:{candidate}"
    raise RuntimeError("No matching VOLTERA server. Run START_VOLTERA.bat in this folder.")


def release():
    import os
    import subprocess
    import re
    commit = 'unknown'
    try:
        if os.getenv('RENDER_GIT_COMMIT'):
            rev = os.environ['RENDER_GIT_COMMIT']
        elif (ROOT/'.git').exists():
            rev = subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,timeout=2,text=True)
        else:
            rev = (ROOT/'REVISION').read_text().strip()
        if re.fullmatch('[0-9a-f]{40}',rev.strip()):
            commit = rev[:12]
    except (OSError, subprocess.SubprocessError):
        pass
    try:
        built = json.loads((FRONT/'dist/built.json').read_text())['built']
    except (OSError, ValueError, KeyError):
        built = 'unknown'
    return dict(commit=commit, built=built, version='0.2.0')
