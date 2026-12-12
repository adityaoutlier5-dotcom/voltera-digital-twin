# Engineering audit and dependency plan

[Row-by-row checklist](CHECKLIST.md) starts from 3ecefc3. The initial 781 rows include 170 verified, 64 unverified, 149 partial, 391 missing and seven site-dependent items. No visual placeholder was counted as a working implementation.

## Baseline evidence

- Sections 2–4, 30–31. Plant.tsx, EquipmentModel.tsx, plantCatalog.ts and ProcessNetwork.tsx implement 18 selectable objects and orbit controls. Neither a PFD nor a P&ID exists. Meshes are illustrative. Several assets use a stack proxy. Arrows and fans do not solve network transport. See frontend/orbit.test.mjs.
- Sections 5–10 and 21. backend/physics.py and backend/main.py calculate lumped PEM output with imposed pressure, constant auxiliaries, ideal Faraday yield and frozen-heat temperature stepping. tests/test_physics.py and tests/test_api.py cover conservation, domains and batch inventory. No transport losses, pressure network, other chemistries, distributed storage or feedback controller. The single in-process state and hardcoded two-second interval limit experiments and concurrency.
- Sections 11–20. App.tsx supports one-off calculations, a current sweep and temporary comparisons. diagnostics.py uses synthetic anomaly training. scripts/train_reference.py separately fits cell voltage against NORCE observations. No validated degradation, life, fault classifier, dispatch, lifecycle or optimization model. The price model annualizes an illustrative steady operating point.
- Sections 22–29. storage.py holds bounded SQLite snapshots without complete run identity. integration.py, adapters.py, alarms.py and SensorBridge.tsx implement separate tagged readings with provenance and quality. tests/test_bridge.py exercises synthetic payloads. Live protocol behavior and site calibration are outstanding. Baseline plots and reports are limited to a few series and file formats.
- Sections 32–36. No user directory or authenticated experiment ownership. Local single-user loopback deployment, opt-in bridge token, no multi-user security boundary. tests/test_launch.py and the clean Windows ZIP trial cover bundled assets, identity, port conflict and first run. Reproducible automated browser coverage, controlled upgrades and retention need work.
- Sections 37–39. Existing drills set alarm flags and the equipment highlight. They do not consistently propagate through balances. A manual sequence is not a guided tour. The checklist retains these distinctions.

## Order of work

1. Extend the common state with explicit units, equipment balances, controller response and separate virtual measurements. Verify conservation and fault boundaries before connecting views.
2. Bind the diagrams, operator actions, inspection and timeline to this state. Track simulation and replay provenance.
3. Use isolated copies of the model for reproducible sweeps, uncertainty, dispatch, economic comparisons and optimization. Report assumptions, validity and error explicitly.
4. Add research records, comparison tools, guided workflows and deployment checks. Review permissions, migrations, backup and restart separately from plant logic.
5. Validate against independently held-out observations, then compare approved site telemetry in read-only shadow mode. Hardware commissioning, interlocks, plant-specific thresholds and site network isolation require the actual facility.
