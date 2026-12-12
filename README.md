# VOLTERA

Bridging Physical Hydrogen Systems with Digital Intelligence.

A local research prototype with an illustrative PEM hydrogen plant, Python simulation, React/Three.js dashboard, simulated streaming telemetry, CoolProp workbench, and demonstration diagnostics. No RVCE plant measurements or geometry are included. This is not a plant-validated model or safety system.

## Start on this computer

Double-click **START_VOLTERA.bat** in this folder. It starts a hidden local server and opens **http://127.0.0.1:8000** in your default browser. Startup errors appear in the launcher or `server-error.log`.

**Do not open `frontend/index.html` directly.** That is Vite's source entry, not a standalone application. Even the production build needs the Python server for its API and WebSocket connection.

API documentation: http://127.0.0.1:8000/docs

## Install on another Windows computer

Requirements: Python 3.12, Node.js 22.12+ and npm; WebGL-capable browser. Install these separately with the machine owner's authorization. All project dependencies are local.

```powershell
cd D:\project\voltera
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt
cd frontend
npm ci
npm run build
cd ..
.\START_VOLTERA.bat
```

For an interactive server that stops with Ctrl+C:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

For frontend development, run `npm run dev` in `frontend` while the Python server runs. Vite proxies API/WebSocket traffic to port 8000.

## 360° inspection

Open **3D Digital Twin** and select **360° Tour**. The camera circles the plant independently of simulation playback. Drag to take manual control. Use the arrows for 45° turns, the speed button for 0.5×, 1× or 2×, and + or − to zoom. The angle readout wraps at 360°.

For an individual part, select it and choose **Isolate → 360° Tour**. Use **Show plant** to return. **Fit view** recenters the camera. Fullscreen preserves the heading and relative zoom. Use **Plan view** in the upper toolbar for an overhead inspection.

## Features

- Thirteen navigation views covering overview, 3D twin, sensors, simulation, laboratory, diagnostics, maintenance, energy, economics, safety, history, reports, and configuration.
- Interactive illustrative plant with orbit/pan/zoom, asset selection, process-flow animation and synthetic fault highlighting; GLB and self-contained glTF geometry import.
- Polished industrial scene with reflective metal vessels, service walkways, railings, utility rack, control enclosure, animated fans, perspective/plan cameras, label visibility and automatic orbit controls. All geometry remains illustrative.
- Equipment explorer with 18 selectable assets, water/hydrogen/oxygen/utility filters, component search, focus and isolation views, and equipment-specific explanations of model limitations. Pumps, compressor, heat exchanger, rectifier, instruments, valves and storage have distinct geometry.
- Documented Faraday/Nernst/kinetics model, mass and energy balances, lumped thermal evolution, current sweeps and scenario comparisons.
- Pure Water/Hydrogen/Oxygen properties from CoolProp.
- SQLite simulated telemetry history; WebSocket stream; CSV import/export; JSON report export.
- Per-channel Isolation Forest models trained on synthetic residuals and short-horizon linear trend forecasts.
- Opt-in read-only OPC UA, MQTT and Modbus collectors. Physical commissioning is untested; no hardware writes exist.

## Verification

```powershell
.\.venv\Scripts\python.exe -m pytest -q
cd frontend
npm run build
```

Tests check conservation, Faraday production, boundary conditions, thermal stepping, APIs, WebSocket payloads, CSV transactions, ingestion authorization and synthetic anomaly detection. Passing software tests does not establish physical validity.

## Limits

PEM is the only implemented production technology. Exchange current, resistance, heat transfer, auxiliary demand, capital and operating costs are provisional assumptions. Pressure is a boundary condition; balance-of-plant equipment is illustrative, not individually simulated. DWSIM is not integrated. Arbitrary chemistry, mixtures, CFD dispersion, validated remaining useful life, industrial AI training, PostgreSQL deployment, and photogrammetric reconstruction are not implemented. Imported geometry has no automatic asset mapping.

Configuration/scenario edits are session-local; telemetry persists in `backend/voltera.sqlite3` (maximum 100,000 rows). Legacy untagged samples occupy a separate bounded in-memory buffer and never replace simulated dashboard data. No physical connections are started automatically. Keep this prototype bound to loopback; multi-user deployment needs authentication and security engineering.

## Documentation

- [Alarm drills, sound, per-tag limits and local experimental replay](docs/ALARMS.md)

- [Sensor setup, tagged SQLite history and commissioning test](docs/SENSORS.md)

- [Scientific model](docs/SCIENTIFIC_MODEL.md)
- [Architecture and integration](docs/ARCHITECTURE.md)
- [Reference and license audit](docs/REFERENCES.md)
- [API guide](docs/API.md)

Downloaded upstream review material under `docs/upstream-audit` is excluded from version control and is not part of the app distribution. Source licenses do not transfer merely because a repository is public.
