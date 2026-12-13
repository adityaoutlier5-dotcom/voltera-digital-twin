# VOLTERA research release 0.2

[Before and current audit](CHECKLIST.md) · [Initial evidence and technical debt](GAPS.md) · [Scientific notes](SCIENTIFIC_MODEL.md)

## Start and verify

Extract a fresh full ZIP and run START.bat on Windows with Python 3.12 x64. If the Python launcher and PATH are unavailable, set VOLTERA_PYTHON to the absolute path to python.exe in the same PowerShell session and run .\START.bat. A checked-out copy can be updated with git pull --ff-only when clean. Use the printed address and compare the build in System with the other machine. The folder ID is machine specific. The displayed commit is the checkout revision at server start, or the archive revision where export substitution is available. The build fingerprint identifies the running backend and dashboard even without Git.

For local Docker trials, build with `docker build -t voltera .` and run `docker run --rm -p 127.0.0.1:8000:8000 voltera`. The image includes the bundled dashboard. Data inside this disposable container is ephemeral. Docker and remote CI have not been verified locally. Keep the service on a trusted, isolated workstation.

## Phase reports and reproducible demonstrations

1. **Audit** at 2d5f058. All 781 rows were classified before implementation. The baseline is in the Before column. Some items repeat in the roadmap.
2. **Process engine** at f5086c7 with later power and thermal corrections. See backend/physics.py, process.py, main.py, research.py and tests/test_process.py. Start a fresh batch in Control room, observe the pump, simulated inventory and power, select a pump fault and inspect the simulated trip. An injected temperature or production alert is a signal drill. Other faults have different effects on the balances. Full equipment transients and independent stack dispatch remain open.
3. **Engineering views** at 1e2d162. frontend/src/Engineering.tsx, Plant.tsx, EquipmentModel.tsx, TourCamera.tsx and ProcessNetwork.tsx bind to the shared sample. Try Walk, heat view, isolation and the 360° tour. Process flow and Instrumentation are training schematics. Select a node and inspect it in 3D. Timeline replay searches archived simulation records, compares saved frames and starts a new batch from parameters. Actuator integrators and historical state are not restored when branching. SensorBridge displays external minus model values only for a matching unit, tag, asset and wall clock within three seconds. Compare only synchronized experiments. No reconciliation or automatic control is attempted.
4. **Accounts** at 94ad68a. backend/accounts.py and frontend/src/Gate.tsx implement local sessions and private or published settings. See below and tests/test_accounts.py. There is one shared simulation. Browser storage in guest mode belongs to the browser profile.
5. **Research tools, verification and distribution** at ffd2b33 and following commits. Choose Experiments, sweep current and temperature and select a numerical plot output. Expand Distribution to inspect the min/max box plot, histogram, response grid and Pearson correlations. Statistics below the optimizer use eligible points. Distribution plots include feasible samples before objective filters. Use Model verification for step refinement and PEM fitting. CI runs the bundle check before npm rebuild. The frontend bundle is still large, roughly 1.84 MB of JS before gzip. No speedup or accessibility claim has been established.

### Evidence

Run from the project root with dependencies installed.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
node --test frontend/orbit.test.mjs
npm --prefix frontend run build
.\.venv\Scripts\python.exe scripts/launch.py --check
```

tests/test_records.py checks time filters, run IDs, fault filters and a paged NDJSON export. The historian retains the latest 100,000 simulated rows. The download streams simulation records only. It excludes sensor databases, accounts and model files. Copy the SQLite databases with the server stopped for an offline backup. Browser test coverage, restore drills, long-run profiling and physical acceptance remain open.

## Local account setup

Stop the server before configuring users. From the project root, run `.\.venv\Scripts\python.exe -m backend.accounts alice administrator` and enter a new password when prompted. Repeat with distinct names and roles. The same name resets its password and role. Restart the service. The existence of backend/accounts.sqlite3 enables login. Protect the directory using OS permissions. The database and all site data stay outside Git.

- Administrators manage the simulation and read the account activity log. Sensor access still requires a separate bridge token.
- Operators can control the simulation. Researchers can share study revisions with every account. Students and researchers can run isolated studies. All three can save their own settings.
- Viewers can read shared results and live telemetry. The server enforces permissions, though some controls are still visible to read-only users.
- Sessions expire after eight hours or server restart. Login throttling is shared across local users. The audit records logins and API mutations including denied actions. This is a single-process local prototype. No remote identity provider, network hardening or tamper-proof audit storage is provided.

## Scientific extensions and assumptions

The liquid models share Faraday yield and reversible voltage. AWE uses an illustrative bubble coverage correction, AEM uses a hydration-dependent resistance, and PEM uses configurable ASR. The transport term is −RT ln(1−j/3)/(2F), with j in A/cm². The SOEC comparison has one idealized 750 °C steam point with external heat excluded from electrical consumption. It is unsuitable for full-system efficiency ranking. See the [DOE overview of electrolysis technologies](https://www.energy.gov/cmei/fuels/hydrogen-production-electrolysis) for context only. All new coefficients are provisional.

- Pump capacity solves the intersection of a quadratic speed-dependent pump curve and quadratic line and valve losses. Capacity bounds Faraday conversion. Water consumption and pump circulation are distinct. Gas inventory integrates production minus offtake. Pressure uses an isothermal ideal gas at ambient temperature. The compressor uses isothermal work divided by assumed efficiency. The model lacks real-gas correction and manufacturer maps.
- The thermal step holds heat production fixed and integrates linear cooling, feed and ambient terms. Stack power plus fixed auxiliaries is power_kw. plant_kw adds pump and compressor loads. Simulated stress, purity, oxygen composition, remaining hours and health are illustrative proxies. No maintenance date or alarm limit is validated.
- Temperature and power loops use bounded PID commands. Renewable tracking changes the power target. Plant verification repeats the same duration with 2, 1, 0.5 and 0.25 s steps. Results measure step sensitivity. A small residual does not establish real accuracy.
- Independent sweeps use a fixed seed for uniform random sampling. Optimization ranks feasible sampled points and reports the nondominated hydrogen versus specific-energy set. The 24-hour synthetic solar and wind scenario holds demand fixed, starts with an empty battery, uses 95% charge and discharge efficiencies, and applies grid backup. Annual economics extrapolate the representative day with assumed costs and seven-year stack replacement intervals. Emissions cover grid electricity only.
- Calibration accepts a CSV with current_a,temperature_c,pressure_bar,cell_v,split in that order. Use train and test as split values. Only the PEM resistance is varied. For each training observation the slope is j times the fixed conductivity and wear multiplier. The least-squares correction is sum(slope × baseline residual) divided by sum(slope²). Held-out voltages are used only for evaluation. Independent split selection, reference quality, geometry and instrument calibration remain the researcher's responsibility. The included numerical recovery test uses generated observations. No site dataset was fitted.

The plant assistant uses deterministic rules and the current simulation. Existing synthetic anomaly training and the optional external NORCE voltage regression remain separate. No control writes to physical equipment exist. Prioritize the M, P and B rows in the audit for further work, especially reference validation, remaining control loops, dynamic equipment models, long-term data and recovery.

### Local verification results

The production TypeScript and Vite build completed. All 72 Python tests and two Node orbit tests passed. The Python test client emitted a Starlette deprecation warning. A fresh git archive at 9636059 launched on Windows in a path containing spaces with VOLTERA_PYTHON set. START.bat -NoBrowser installed the locked dependencies, bypassed the occupied port 8000, returned version 0.2.0 on 8001 and exposed 17 simulated channels. The subsequent calibration change was tested in the project environment. Browser interactions and per-control accessibility need separate verification.

## Industrial 3D equipment detail

In 3D Digital Twin, turn Flow off to inspect materials, select EL-101 and use Inspect in 3D or isolate the stack. Rotate to see its end fittings and copper contacts. Check P-101 for motor fins and coupling, CL-101 for the fan guards and H2-101 for vessel straps. The model is procedural and illustrative. Plate count, mounting locations and dimensions are visual approximations. Analog dials use simulated values, including the imposed gas pressure for separators and dryers, model water demand for treatment, coolant temperature for the exchanger, level for the water tank and inventory-derived tank pressure for storage. The needle stops at the scale limit. Use numerical channels for exact values.

Run `node --test frontend/orbit.test.mjs frontend/hardware.test.mjs` after installing frontend dependencies. The hardware test checks finite vertices and normals, bounds, geometry batching and triangle budgets for the added fittings across all 18 assets. It does not measure GPU frame rate or certify visual fidelity.

## Factory dashboard

The header groups all 26 workspaces under Operations, Engineering, Performance, Records and Settings. Choose Workspaces (menu icon on smaller screens) or press Ctrl K to search by name or equipment tag. The bell opens Safety Monitoring. Sound is opt-in per browser.

Select one of the five overview indicators to open its 30, 90 or 180 sample trend. The small charts use recent simulated samples, scale independently and show a sampling message until data is available. Plant power includes pump and compressor demand. LHV efficiency is calculated using the model's stack plus fixed auxiliary boundary.

Select a part in the scene or use the equipment picker and previous/next controls. Readings shows model values, Sensors shows the associated virtual instruments and quality, and Details describes the model assumptions. Inspect in 3D starts at the selected asset. Flow starts enabled. Select TK-101 Water for the cutaway or toggle Flow off to inspect the metal shell. Water inventory follows the simulation samples. Arrow travel and ripple speeds are illustrative. The initial demo uses 120 kg/h raw feed before treatment. Changing speed or toggling the inlet preserves the batch.

Run `node --test frontend/operations.test.mjs frontend/orbit.test.mjs frontend/hardware.test.mjs` after npm ci in frontend. The navigation and instrument tests render React components to static markup. Camera tests check projected bounds across aspect ratios. These checks do not verify browser pixel output or touch interactions.
