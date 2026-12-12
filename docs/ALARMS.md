# Dashboard alerts and experimental replay

## Try a drill

Open Safety Monitoring and press **Enable sound** for a short two-note chime. In Alarm drill select high temperature, high output, vibration, detector or a single equipment fault. **Locate** opens the tagged 3D asset. **Acknowledge** stops repeats for that occurrence and leaves the active state visible. Clear demo faults to end a drill. New occurrences can sound again. A simulated fault flag does not change the physics model or establish that a component failed.

Simulation rules include stack temperature above 80 °C and output above 0.8 kg/h. Both are arbitrary UI examples. Simulation updates normally arrive every two seconds. Simulation acknowledgements live in this tab. A disconnected simulation stream and a failed sensor poll have separate warnings. Tab suspension, browser permissions, hardware volume and network loss can prevent or delay sound. Audio must be enabled on each page load. The dashboard cannot provide guaranteed delivery, protection or equipment control.

## Sensor monitoring

Follow [SENSORS.md](SENSORS.md) to enable the local bridge. Live Sensor Monitoring → Configure sensor alarms edits one tag at a time. Select Monitor and enter reviewed engineering limits in the displayed canonical unit. Low and high are inclusive. Leave one or both blank for quality-only monitoring in that direction. No real-device thresholds are enabled by default.

All accepted tagged samples are checked in the same transaction as ingestion. Monitored finite samples outside the configured instrument range are retained as invalid with a range event and no usable value. Unmonitored tags still reject those samples. Bad, uncertain, missing, stale and offline states are distinct events. Check collector logs for unsupported units, invalid messages and rejected batches. A rejected sample never replaces the last accepted sample. Use a dedicated tag for each source and keep commissioning and real readings separate.

The backend checks freshness approximately every second. After login the browser polls across pages at roughly one-second intervals. A short event remains available for acknowledgement even after it ends. Acknowledgement is shared for a sensor event. The history shows the latest 50 events plus outstanding items. Limits, readings and events persist in the local SQLite database. No physical write is performed. Before deployment, provide site-specific alarm rationalization, instrument calibration, independent protection, authenticated operator roles, secure transport, service supervision and witnessed end-to-end testing.

## Local historical replay

Source [NORCE Norwegian Research Centre AS experimental subsets](https://github.com/NAICNO/wp7-UC2-pem-electrolyzer-digital-twin/tree/main/dataset), distributed by NAIC under [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/). Keep this research demo local and noncommercial. The public repository excludes the source CSVs and local processed results. Do not redistribute the modified data or use this demonstration for commercial operations.

For a permitted local reproduction place the original test2_subset.csv, test3_subset.csv and test4_subset.csv in docs/upstream-audit and run:

~~~powershell
.\.venv\Scripts\python.exe scripts/train_reference.py
~~~

Reload the app, open AI Diagnostics or Safety Monitoring, then choose Play replay or Show high sample. End replay disables replay alerts. The local server reads backend/reference.local.json. Keep it on loopback.

The script selects complete rows with current above 1 A and cell voltage above 1 V to focus on energized operation. It fits a gradient-boosted regression on test 4 only with measured current, hydrogen pressure, oxygen pressure and temperature as inputs. Tests 2 and 3 are evaluated separately without retraining. Metrics use all retained test rows. The replay shows 240 evenly spaced rows per test, advancing one row per second independently of the original time scale. The temperature marker is the 95th percentile of retained training readings. It flags a relatively high sample and has no safety interpretation. The model predicts mean cell voltage for this experiment only. Data lacks annotated failure outcomes. The original synthetic diagnostics and simulated plant remain separate.
