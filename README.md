# VOLTERA

Bridging Physical Hydrogen Systems with Digital Intelligence.

A local research prototype with illustrative PEM, AWE and AEM hydrogen plants, Python simulation, React/Three.js dashboard, simulated streaming telemetry, CoolProp workbench, and demonstration diagnostics. No RVCE plant measurements or geometry are included. This is not a plant-validated model or safety system.

[Feature checklist](docs/CHECKLIST.md) · [Release guide, local accounts, experiments and validation](docs/IMPLEMENTATION.md)

## Hosted simulation

[Open the shared demo](https://voltera-woad.vercel.app) · [Backend health](https://voltera-7f0w.onrender.com/api/health)

Vercel builds the frontend folder from main. Render runs one Python worker in Singapore. The browser connects directly over HTTPS and WSS. The origins are paired in frontend/src/endpoint.ts and the Render variable VOLTERA_CLOUD_ORIGIN. If the public domain changes, update both and rebuild. Other installations use same-origin requests.

All visitors share the same simulation, including faults and batch changes. The service may need time to start after inactivity. Cloud history is temporary and capped at 2,500 rows. Use only demo data. The public instance excludes physical ingestion, account management and full-database export. For private experiments, use the local installation.

## Windows quick start

1. Install **64-bit Python 3.12** with the Python launcher. For a custom Python installation, set VOLTERA_PYTHON to its absolute python.exe path. Use a WebGL-capable browser.
2. [Download the latest main ZIP](https://github.com/adityaoutlier5-dotcom/voltera-digital-twin/archive/refs/heads/main.zip) and choose **Extract All** into a new writable folder.
3. Double-click **START_VOLTERA.bat** or **START.bat**. On first run the launcher creates a private Python environment and installs pinned packages. Keep the window open and allow a few minutes with internet access.
4. Use the tab opened by the launcher. Open **3D Digital Twin** for **360° Tour**, or **Live Sensor Monitoring** for the sensor bridge. The sidebar shows the build ID.

The ZIP includes the compiled dashboard. A normal start needs neither Node.js nor Git. The launcher checks the source and asset hashes before opening a tab. It prefers port 8000 and can use 8001 through 8019 when another copy is running. The exact URL and build appear in the launcher. The chosen port is also in `server.local.json`. Append `/docs` to the local origin for API documentation.

### Updating an older copy

Download and extract a fresh ZIP, or run `git pull --ff-only` in a clean checkout. Run the launcher from the updated folder. Close old browser tabs and avoid old localhost bookmarks or opening `frontend/index.html`. Copying just a batch file cannot update an older checkout. Each folder has separate simulation history, sensor configuration and optional local research data. The real sensor bridge starts locked. See [sensor setup](docs/SENSORS.md) and [optional experimental replay](docs/ALARMS.md).

If setup fails, read the console message or the matching `server-PORT.log`. Run `START_VOLTERA.bat -Check` from a terminal to prepare dependencies and verify files without launching the server.

### Development

For changes to the UI, install Node.js 22.12+ and npm. Run `npm --prefix frontend ci` then `npm --prefix frontend run build` from the repository root. Commit the refreshed `frontend/dist` together with the source. The launcher also attempts a rebuild when it detects modified or missing frontend files. Run `npm run dev` in `frontend` with your development API on port 8000. For a foreground server after setup:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

## 360° inspection

Open **3D Digital Twin** and select **360° Tour**. The camera circles the plant independently of simulation playback. Drag to take manual control. Use the arrows for 45° turns, the speed button for 0.5×, 1× or 2×, and + or − to zoom. The angle readout wraps at 360°.

For an individual part, select it and choose **Isolate → 360° Tour**. Use **Show plant** to return. **Fit view** recenters the camera. Fullscreen preserves the heading and relative zoom. Use **Plan view** in the upper toolbar for an overhead inspection.

## Features

- Thirteen navigation views covering overview, 3D twin, sensors, simulation, laboratory, diagnostics, maintenance, energy, economics, safety, history, reports, and configuration.
- Interactive illustrative plant with orbit/pan/zoom, asset selection, process-flow animation and synthetic fault highlighting; GLB and self-contained glTF geometry import.
- Polished industrial scene with reflective metal vessels, service walkways, railings, utility rack, control enclosure, animated fans, perspective/plan cameras, label visibility and automatic orbit controls. All geometry remains illustrative.
- Equipment explorer with 24 selectable assets, water/hydrogen/oxygen/utility filters, component search, focus and isolation views, and equipment-specific explanations of model limitations. Pumps, compressor, heat exchanger, rectifier, instruments, valves and storage have distinct geometry.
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

The liquid models share a process simulator. SOEC is limited to a steam screening point. Exchange current, resistance, heat transfer, auxiliary demand, capital and operating costs are provisional assumptions. Stack pressure is imposed. Storage, pumping and compression use simplified equipment models. DWSIM is not integrated. Arbitrary chemistry, mixtures, CFD dispersion, validated remaining useful life, industrial AI training, PostgreSQL deployment, and photogrammetric reconstruction are not implemented. Imported geometry has no automatic asset mapping.

Configuration/scenario edits are session-local; telemetry persists in `backend/voltera.sqlite3` (maximum 100,000 rows). Legacy untagged samples occupy a separate bounded in-memory buffer and never replace simulated dashboard data. No physical connections are started automatically. Keep this prototype bound to loopback; multi-user deployment needs authentication and security engineering.

## Documentation

- [Alarm drills, sound, per-tag limits and local experimental replay](docs/ALARMS.md)

- [Sensor setup, tagged SQLite history and commissioning test](docs/SENSORS.md)

- [Scientific model](docs/SCIENTIFIC_MODEL.md)
- [Architecture and integration](docs/ARCHITECTURE.md)
- [Reference and license audit](docs/REFERENCES.md)
- [API guide](docs/API.md)

Downloaded upstream review material under `docs/upstream-audit` is excluded from version control and is not part of the app distribution. Source licenses do not transfer merely because a repository is public.

## Blender and hydrogen technology

[Open the Blender guide](blender/README.md) or follow the [six-stage Chapter 4 walkthrough](docs/HYDROGEN_TECHNOLOGY.md).

## Equipment audio on the website

Choose **Start whole plant** above the 3D view to run or resume the current simulation and hear active equipment together. Existing inventory and fault settings are preserved. **Pause plant** freezes the simulation and equipment audio. **Solo** switches to the selected device. Readout cues play in solo mode only.

Choose **Enable sound** to unlock the browser audio and alarm chimes. In the overview or digital twin, select equipment by clicking its model or choosing its tag. The panel above the 3D view shows the active sound, a device-only mute, volume and a short **Preview**. This preview uses a sample level and does not start the simulation or change the selected device's measurements.

In solo mode only the selected machine plays. Motor speed, airflow, water and bubbling textures follow model signals. The valve plays a short cue on selection and position changes. The pressure, conductivity, detector and solar cues identify a selection. These are generated Web Audio effects, not site recordings or calibrated fault diagnostics. Alarm chimes have priority over equipment audio. Continuous playback stops when the simulation pauses, the connection drops or the tab becomes hidden. The Blender file remains a visual replay.

## Watching water and hydrogen

The overview and detailed twin show a three-stage strip. Select TK-101 for the water cutaway, EL-101 for the stack, or H₂-101 for gas storage. Use **Show plant** to return. **Flow** displays the transparent vessels and process routes.

- **Water only** puts the simulated stack in standby and opens the inlet at 120 kg/h if closed. An existing inlet setting stays unchanged. Production falls as the current ramps down. The readout switches to Water only once production reaches zero and the tank is filling.
- **Start H₂** brings current back up at the configured load. **Close water inlet** stops makeup while electrolysis can continue drawing from the existing water inventory.
- The speed selector changes simulation time. At 1× the display follows two-second simulation snapshots. Water interpolates between reported levels without predicting future inventory. A full tank can admit replacement water without increasing its level.
- Blue represents liquid water. Green and orange markers distinguish hydrogen and oxygen. The gas occupies the vessel, so marker density illustrates inventory rather than a liquid surface. The storage readout uses stored mass and the pressure model. The stack shows production rate and cumulative mass before delivery. Flow animation freezes or stops while paused or offline.

These controls operate on the current simulation batch. The live display does not read a physical tank.
