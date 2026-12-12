# External readings in VOLTERA

The 3D view and Live Sensor Monitoring share a read-only panel. Selecting an asset in the sensor table opens its 3D view. External values stay separate from the simulation, dial artwork, alarms and forecasts. Never use these demo displays for plant control or protection.

## Local check

Start from the extracted project directory. The launcher reuses an existing server, so restart the server to change its environment. Use a unique random ASCII token of at least 24 characters from a password manager. Keep it local. The same credential can write readings and edit the registry.

~~~powershell
$env:VOLTERA_INGEST_TOKEN = (Get-Credential -UserName local -Message "Enter bridge token as password").GetNetworkCredential().Password
.\START_VOLTERA.bat
$port = (Get-Content -Raw server.local.json | ConvertFrom-Json).port
$base = "http://127.0.0.1:$port/api/integration"
$headers = @{'X-Ingest-Token' = $env:VOLTERA_INGEST_TOKEN}
Invoke-RestMethod "$base/commissioning-check" -Method Post -Headers $headers
~~~

The dry run only checks local authentication and registry access. Enter the token in Live Sensor Monitoring. The browser keeps it in memory until disconnect or reload. Keep the server on loopback. Status and tag metadata are visible locally without a token.

For an optional **stored test sample** on a development database, run in the same shell before connecting any devices.

~~~powershell
$row = @{tag='TT-101'; value=333.15; unit='K'; timestamp=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()/1000; quality='good'; origin='commissioning'; source='local bench'}
$body = ConvertTo-Json -InputObject @($row) -Compress
Invoke-RestMethod "$base/readings" -Headers $headers -Method Post -ContentType application/json -Body $body
~~~

Expect 60 °C on EL-101 with commissioning origin. After 15 seconds the default tag goes stale and the current value disappears on refresh. GET /snapshot and GET /history/TT-101 use the same header. SQLite stores the latest 100,000 accepted rows across tags in backend/integration.sqlite3.

## Map a device

Review GET /api/integration/tags against the instrument list. The 12 seeded mappings and ranges are examples. PUT the complete edited array to the same path with the token header. Use new IDs for new meanings. Check calibration, clock, units, pressure reference, mass vs volume flow, signal scaling, quality and stale timeout against an independent instrument display before accepting the data.

Use a local *.local.json file and the same environment as the API. For example, this fictional Modbus mapping assumes a single unsigned 16-bit input register.

~~~json
{"host":"localhost","device_id":1,"interval_seconds":2,"mappings":[{"address":0,"tag":"TT-101","unit":"K","scale":0.01,"origin":"commissioning"}]}
~~~

Run only for an authorized read endpoint with a reviewed configuration.

~~~powershell
.\.venv\Scripts\python.exe -m backend.adapters modbus bench.local.json --authorized-read
~~~

Modbus uses collector time. For opcua use endpoint and mappings with node instead of address. OPC UA uses source timestamps. For mqtt use host, topic and TLS configuration. Publish one JSON object per message with the same fields as the test row, using Unix seconds. The collector sets source from the topic. See [architecture](ARCHITECTURE.md) and [collector code](../backend/adapters.py). Untagged messages use the legacy API.

Only use device origin for actual measurements. Source and origin are publisher assertions. Rejects include incompatible units and non-increasing timestamps per tag. Out-of-range values are rejected on unmonitored tags. On monitored tags they are retained as invalid and generate [alarm events](ALARMS.md). A rejected batch leaves previous samples unchanged until they expire. Check collector logs for rejects and restart collectors after connection failures. No automatic hardware discovery, calibration, write commands or guaranteed delivery.
