# Reference and license review

Reviewed 12 December 2026. All 15 supplied GitHub repository landing pages and API metadata/tree listings were available. Root documentation, dependency manifests where present, license files and selected source files were retrieved for architectural review. This is a representative-source review, not an exhaustive audit or reproduction of upstream experiments. The local `upstream-audit/index.json` records downloaded paths; metadata files retain upstream URLs and license information. Downloads are research material excluded from version control, not vendored application code.

| Reference | Review findings / use in VOLTERA | License finding |
|---|---|---|
| [NAIC PEM twin](https://github.com/NAICNO/wp7-UC2-pem-electrolyzer-digital-twin) | PyTorch hybrid physics/MLP and distilled models; voltage residual learning is relevant to future calibrated work. No code, trained weights or data reused. | Software GPL-3.0-only; tutorials CC BY-NC 4.0; datasets CC BY-NC-ND 4.0, per LICENSE. |
| [Santiago Ávila PEM twin](https://github.com/santiagoavilaunal/DigitalTwinElectrolizadorPEM) | Python flows, electrolyzer, separators, exchanger and control classes; CoolProp dependencies. No code reuse. | No root license found; permission must not be assumed. |
| [Adarsh PEM twin](https://github.com/Adarsh-Kmt/Hydrogen-Electrolyser-Digital-Twin) | Modular NumPy/SciPy thermal and gas-production models. Reviewed current-to-molar-flow units and stack/cell distinction. Original Faraday implementation used here. | No root license found. |
| [Zeinali 0D PEM](https://github.com/sajjad-zeinali/pem-electrolyzer-0d) | Electrochemistry, thermal ODE and simulation modules; informative on explicit assumptions and literature references. Its validation does not validate VOLTERA. | MIT; no source copied into application. |
| [Digital Oil Field](https://github.com/MatinShahin/digital-oil-field) | Three.js single-browser industrial scene and interactive asset concepts. Original hydrogen scene authored here. | MIT. |
| [Water Treatment Twin](https://github.com/j03rul4nd/digital-twin-water) | Vite/Three.js procedural ModelFactory and browser telemetry architecture. No scene/code copied. | No root license found. |
| [Industrial Digital Twin FE](https://github.com/adityapratamaf/industrial-digital-twin-fe) | Next/React/R3F/Recharts structure, app layout and mock assets; informed technology comparison only. VOLTERA uses Vite. | No root license found. |
| [CanGems DWSIM](https://github.com/CanGems/DWSIM) | Large .NET chemical simulator; Windows branch tree, README and sample source inspected. No complete simulator audit or execution performed. Not integrated. | GPL-3.0. |
| [CoolProp](https://github.com/CoolProp/CoolProp) | C++ property library with Python wrapper. Used through installed `PropsSI` API, not copied source. | MIT; retain installed license. |
| [OPC UA DigitalTwin Platform](https://github.com/guaiguaiguai1/OPC-UA-DigitalTwin-Platform) | FastAPI/React architecture; startup, API and model modules reviewed. Original opt-in collector here. | MIT. |
| [Chemical Plant Twin](https://github.com/LakshmiSanjeev/chemical-plant-digital-twin) | Java/Spring Boot, MQTT and PostgreSQL architecture. README/tree reviewed; downloaded JS selections were generated documentation, not meaningful Java core review. No source reused. | No root license found. |
| [FreeOpcUa asyncua](https://github.com/FreeOpcUa/opcua-asyncio) | Async client/read examples and dependency manifest. Installed 1.x collector dependency; current upstream branch may have different APIs. | LGPL-3.0, dynamically imported. Preserve license and replacement rights if distributing. |
| [Meshroom](https://github.com/alicevision/meshroom) | Node-based reconstruction workflow; Python UI/build requirements. Not installed or integrated. | MPL-2.0 files plus component-specific notices; API metadata alone says NOASSERTION. |
| [Three.js](https://github.com/mrdoob/three.js) | Renderer, scene graph and loader dependency. Used via npm. | MIT. |
| [React Three Fiber](https://github.com/pmndrs/react-three-fiber) | Declarative scene integration; React 19 pairs with Fiber 9 in this app. | MIT. |

## Other supplied links

- [NAIC technical documentation](https://naicno.github.io/wp7-UC2-pem-electrolyzer-digital-twin/): direct browser research retrieval failed; do not treat it as independently verified documentation.
- [Oil-field demo](https://matinshahin.github.io/digital-oil-field/): direct retrieval failed; repository was accessible.
- [Water twin demo](https://j03rul4nd.github.io/digital-twin-water/): accessible; simulation/export/compare controls and explicit simulator labelling observed in page text.
- [Industrial frontend demo](https://industrial-digital-twin-fe.vercel.app/): direct retrieval failed; repository was accessible.
- [DWSIM official site](https://dwsim.org/) and [automation guide](https://dwsim.org/help/main/161-automation.html): accessible. DWSIM is a separate application, not silently substituted by VOLTERA's PEM model. Installation, flowsheet authoring and validated automation remain future work.
- [Blender](https://www.blender.org/): direct retrieval failed in this session; not installed or incorporated. Exporting an independently prepared GLB is supported without Blender integration.
- Supplied DOI [10.1016/j.compchemeng.2026.109582](https://doi.org/10.1016/j.compchemeng.2026.109582): DOI endpoint failed to resolve through the research tool. A secondary bibliographic hit mentions the identifier, but title/full-text alignment with the requested PEM paper was not verified. **Not used as scientific support.**
- Supplied [NLR research page](https://research-hub.nlr.gov/en/publications/development-of-a-digital-twin-for-hydrogen-dispersion-and-safety-/): direct retrieval failed. Related institutional records were found: [presentation record](https://research-hub.nlr.gov/en/publications/development-of-a-digital-twin-for-hydrogen-dispersion-and-safety--2/) and [conference preprint 94061](https://docs.nrel.gov/docs/fy26osti/94061.pdf). They describe facility-specific dispersion/safety research; VOLTERA does not implement that CFD model or claim those results.

## Runtime attribution

Frontend direct packages: React/ReactDOM (MIT), Three.js (MIT), React Three Fiber/drei (MIT), Recharts (MIT), Lucide (ISC). Build tools: TypeScript (Apache-2.0), Vite and its React plugin (MIT). Python direct packages include FastAPI (MIT), Uvicorn (BSD), NumPy/SciPy/scikit-learn (BSD), CoolProp (MIT), HTTPX (BSD), pytest (MIT), asyncua (LGPL-3.0), Paho MQTT (EPL-2.0/EDL-1.0), and PyModbus (BSD). Exact installed metadata/license texts are authoritative; preserve third-party notices for binary redistribution. `requirements-lock.txt` and `frontend/package-lock.json` record versions. No license is granted over an upstream project's unlicensed content by this document.

UI fonts are optionally requested from Google Fonts (DM Sans and Space Grotesk), with local system-font fallbacks. The app works without those requests. Do not represent the illustrative scene, default values, or repository authors' research as RVCE-owned measurements or validated results.
