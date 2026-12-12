"""Run from the extracted folder's virtual environment. No Git or Node needed."""
import argparse
import json
import os
import socket
import subprocess
import sys
import time
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.runtime import ADDRESS, PORTS, ROOT, frontend_current, identity, matches


def choose_port(expected):
    first_free = None
    for port in PORTS:
        with socket.socket() as sock:
            if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            try:
                sock.bind(("127.0.0.1", port))
            except OSError:
                if matches(port, expected):
                    return port, True
            else:
                if first_free is None:
                    first_free = port
    if first_free is None:
        raise RuntimeError("All local ports 8000-8019 are busy.")
    return first_free, False


def launch(open_browser=True):
    expected = identity()
    port, reuse = choose_port(expected)
    if not reuse:
        print(f"Starting VOLTERA on port {port}...", flush=True)
        log = ROOT / f"server-{port}.log"
        with log.open("ab") as stream:
            process = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", str(port)],
                cwd=ROOT, stdin=subprocess.DEVNULL, stdout=stream, stderr=stream,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        for _ in range(120):
            if process.poll() is not None:
                raise RuntimeError(f"Startup failed. See {log}")
            if matches(port, expected):
                break
            time.sleep(.5)
        else:
            raise RuntimeError(f"Server did not report the correct version. See {log}")
        (ROOT / "server.pid").write_text(str(process.pid))
    ADDRESS.write_text(json.dumps({**expected,"port":port}), encoding="utf8")
    url = f"http://127.0.0.1:{port}/?build={expected['build']}"
    print(f"VOLTERA build {expected['build']} ready at {url}", flush=True)
    if port != 8000:
        print("Another service uses port 8000. Use the URL above, not an older bookmark.")
    if open_browser:
        if os.name == "nt":
            os.startfile(url)
        else:
            webbrowser.open(url)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    parser.add_argument("--no-browser",action="store_true")
    args = parser.parse_args()
    if not frontend_current():
        sys.exit("Dashboard missing or outdated. Extract a fresh full ZIP or rebuild with npm ci and npm run build in frontend.")
    if not args.check:
        launch(not args.no_browser)
