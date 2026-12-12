# Architecture and integration

```mermaid
flowchart LR
  UI[React / TypeScript dashboard] -->|REST scenario and property requests| API[FastAPI on loopback]
  API -->|WebSocket simulated snapshots| UI
  API --> PEM[PEM mass / electrochemical / thermal model]
  API --> CP[CoolProp pure-fluid properties]
  API --> AI[Synthetic Isolation Forest / session trends]
  API --> DB[(SQLite simulated history)]
  UI --> THREE[React Three Fiber illustrative plant]
  OPC[Opt-in OPC UA read collector] --> ING[Token-gated ingestion]
  MQTT[Opt-in MQTT subscription] --> ING
  MB[Opt-in Modbus input-register reads] --> ING
  ING --> EXT[Separate external sample buffer]
  CSV[Validated offline CSV] --> EXT
```

`backend/physics.py` contains the model and domain schema; `diagnostics.py` contains demonstration ML; `storage.py` provides bounded SQLite history; `main.py` exposes endpoints and owns the simulation loop; `adapters.py` provides separately invoked read collectors. `frontend/src/Plant.tsx` owns scene interaction and the equipment explorer; `plantCatalog.ts` defines the 18 illustrative assets, linked metrics and limitations; `EquipmentModel.tsx` renders their distinct component geometry; `ProcessNetwork.tsx` renders colour-coded routes and visual flow markers; `PlantEnvironment.tsx` provides lighting and plant furniture. `App.tsx` owns dashboard views and API state. Scene filters, focus and isolate are visual controls only. Imported models accept embedded resources only and have no automatic process/asset registration.

Run one Uvicorn worker: simulation state is process-local. Configuration and comparison scenarios do not persist across restart. SQLite keeps at most 100,000 simulated samples; external ingestion keeps at most 5,000 samples in memory. PostgreSQL and durable external ingestion are future work.

## Read-only collectors

Collectors are implemented but have not been commissioned against physical equipment. They never issue OPC writes, Modbus writes or MQTT publications. Endpoint owner authorization and reviewed tag mappings are required before execution. Define `VOLTERA_INGEST_TOKEN` in both the server and collector environments. Never put credentials in source control.

```powershell
.\.venv\Scripts\python.exe -m backend.adapters opcua path\to\reviewed-config.json --authorized-read
```

OPC UA config example (replace endpoint and node with approved values):

```json
{"endpoint":"opc.tcp://APPROVED_HOST:4840","interval_seconds":2,"mappings":[{"node":"ns=2;s=Temperature","sensor":"temperature","unit":"°C"}]}
```

Optional `security_string` follows asyncua's certificate/security configuration. Username/password are read from `VOLTERA_OPC_USER`/`VOLTERA_OPC_PASSWORD`. Configure trust and certificates before real use.

MQTT config uses `host`, `port` (default 8883), `topic`, `tls` (default true), and optional `ca_file`. Credentials use `VOLTERA_MQTT_USER`/`VOLTERA_MQTT_PASSWORD`. Payloads follow the sample schema in API.md and retain publisher timestamps. This is a basic JSON subscriber, not Sparkplug B.

Modbus config uses `host`, `port` (default 502), `device_id` (default 1), and `mappings` with `address`, `sensor`, `unit`, optional `scale`/`offset`. Only one unsigned 16-bit input register per mapping is implemented. Float, signed, word-order, holding-register and multi-register mappings require explicit extensions and tests.

## Commissioning work still required

Obtain the RVCE P&ID, equipment datasheets, allowable envelopes, instrument units/calibration and timestamp semantics, sampling rates, certificate policy, network permissions, historical data and approved plant geometry. Validate sensor quality and model residuals against independent measurements. Fit and validate parameters on separate operating runs. Add durable provenance, historian integration, uncertainty, multi-user authorization, audits and deployment hardening before external deployment. This app does not replace plant interlocks or emergency systems.

For geometry replacement, reconstruct outside VOLTERA using separately installed Meshroom/Blender, scale and simplify the mesh, then export a self-contained GLB/glTF. The import replaces the illustrative geometry only; asset registration and process mapping are manual, unimplemented commissioning steps.
