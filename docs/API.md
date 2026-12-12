# Local API

Use the URL opened by the launcher. The selected port is stored in `server.local.json`. Open `/docs` for interactive documentation and `/openapi.json` for the schema.

| Method | Path | Purpose |
|---|---|---|
| GET | /api/version | Local build ID and folder fingerprint |
| GET | /api/status | Simulation state, current snapshot and parameters |
| POST | /api/simulate | Calculate a scenario from Parameters; does not change live simulation |
| PUT | /api/config | Update local simulation parameters |
| POST | /api/demo | Pause/resume and select synthetic fault: none/compressor/leak |
| GET | /api/history?limit=300 | Simulated SQLite rows; capped at 5000 |
| GET | /api/diagnostics | Synthetic anomaly detection and session trend forecasts |
| POST | /api/properties | CoolProp Water/Hydrogen/Oxygen property evaluation |
| POST | /api/import-csv | Raw UTF-8 CSV; offline samples kept separate |
| POST | /api/ingest | Token-gated external sample array |
| GET | /api/external | Token-gated external buffer |
| GET | /api/export | Download simulated history CSV |
| GET | /api/report | Download JSON snapshot, assumptions and diagnostics |
| WebSocket | /ws | State/snapshot every two seconds, including paused state |

External ingestion is disabled unless `VOLTERA_INGEST_TOKEN` is configured. Send it in `X-Ingest-Token`. Limits: 5000 samples per ingest; CSV max 2 MB and 5000 rows. The buffer is bounded to 5000 entries. Range and unit errors reject a batch before insertion. A plausible range does not establish sensor accuracy or authenticity.

Sample schema:

```json
{"sensor":"temperature","value":60,"unit":"°C","timestamp":1797000000,"source":"approved-tag-identifier"}
```

Supply an actual measurement timestamp in Unix seconds. Timestamps more than one year old or more than 60 seconds in the future are rejected. Supported sensor/unit pairs: temperature/°C, pressure/bar, flow/kg/h, voltage/V, current/A, hydrogen_concentration/%, water_level/%, vibration/mm/s, power/kW. Bounds are in `backend/main.py:UNITS`, not safety limits. CSV columns are `sensor,value,unit,timestamp,source`.

The external buffer is accessible via the authenticated API; only offline CSV results are displayed in the current dashboard. Neither source replaces the live simulated view. Physical-control APIs do not exist.
