# VOLTERA feature audit

Baseline commit 3ecefc3. Includes all checkbox rows, the 18 demonstration steps, nine comparison outputs and four integration modes. Roadmap repetitions are intentionally retained. A count is a row count, not a readiness percentage. The project objective and development instructions are process constraints.

- **V** IMPLEMENTED AND VERIFIED (170)
- **U** IMPLEMENTED BUT UNVERIFIED (64)
- **P** PARTIALLY IMPLEMENTED (149)
- **B** BLOCKED BY PHYSICAL PLANT DATA (7)
- **I** UI ONLY (0)
- **M** MISSING (391)

V indicates exercised software within the documented demo domain, never plant validation. U means code exists but full behavior has not been checked. P includes simplified proxies and isolated functions without full workflow integration. B needs site data, access or commissioning. I is reserved for visual placeholders. See [evidence and roadmap](GAPS.md).

## 2. Interactive 3D Virtual Plant

| ID | Requirement | Before | Current |
|---|---|---|---|
| 2.1 | Fully interactive 3D hydrogen production plant. | V | V |
| 2.2 | Industrial-quality equipment models. | P | P |
| 2.3 | Realistic plant layout. | P | P |
| 2.4 | Electrolyzer stacks. | U | U |
| 2.5 | Water purification system. | U | U |
| 2.6 | Water storage tanks. | U | U |
| 2.7 | Water circulation pumps. | U | U |
| 2.8 | Gas-liquid separators. | U | U |
| 2.9 | Hydrogen purification system. | U | U |
| 2.10 | Hydrogen compressor. | U | U |
| 2.11 | Hydrogen storage vessels. | U | U |
| 2.12 | Oxygen handling system. | U | U |
| 2.13 | Cooling system. | U | U |
| 2.14 | Heat exchangers. | U | U |
| 2.15 | Power supply and rectifier. | U | U |
| 2.16 | Renewable energy supply system. | M | M |
| 2.17 | Industrial pipelines. | U | U |
| 2.18 | Control valves. | U | U |
| 2.19 | Pressure relief systems. | M | M |
| 2.20 | Virtual sensor locations. | U | U |
| 2.21 | Electrical connections. | U | U |
| 2.22 | Rotate, zoom and pan around the plant. | V | V |
| 2.23 | First-person plant walkthrough. | M | M |
| 2.24 | Equipment selection by clicking. | V | V |
| 2.25 | Equipment-level information panels. | V | V |
| 2.26 | Equipment isolation view. | V | V |
| 2.27 | Exploded equipment views. | M | M |
| 2.28 | Transparent equipment mode. | M | M |
| 2.29 | Internal component visualization. | P | P |
| 2.30 | Camera presets. | V | V |
| 2.31 | Fullscreen plant visualization. | V | V |
| 2.32 | Equipment labels. | V | V |
| 2.33 | Equipment search and automatic camera navigation. | P | P |
| 2.34 | Animated water flow through pipelines. | V | V |
| 2.35 | Animated hydrogen flow. | V | V |
| 2.36 | Animated oxygen flow. | V | V |
| 2.37 | Cooling water circulation. | V | V |
| 2.38 | Pump operation animations. | U | U |
| 2.39 | Compressor operation animations. | U | U |
| 2.40 | Valve opening and closing animations. | M | M |
| 2.41 | Tank filling and emptying. | P | P |
| 2.42 | Electrolyzer activity visualization. | M | M |
| 2.43 | Electrical energy flow animation. | M | M |
| 2.44 | Flow animation speed proportional to actual simulated flow. | P | P |
| 2.45 | Equipment colour changes according to operating condition. | U | U |
| 2.46 | Temperature-based colour gradients. | M | M |
| 2.47 | Fault indication directly on affected equipment. | V | V |

## 3. Process Flow Diagram (PFD)

| ID | Requirement | Before | Current |
|---|---|---|---|
| 3.1 | Interactive process flow diagram. | M | M |
| 3.2 | Directional material flow. | M | M |
| 3.3 | Water, hydrogen and oxygen streams. | M | M |
| 3.4 | Electrical energy flow. | M | M |
| 3.5 | Thermal energy flow. | M | M |
| 3.6 | Live simulated stream values. | M | M |
| 3.7 | Equipment identification tags. | M | M |
| 3.8 | Clickable process equipment. | M | M |
| 3.9 | Temperature and pressure indicators. | M | M |
| 3.10 | Flow rate indicators. | M | M |
| 3.11 | Mass balance visualization. | M | M |
| 3.12 | Energy balance visualization. | M | M |
| 3.13 | Stream composition information. | M | M |
| 3.14 | Process bottleneck identification. | M | M |

## 4. Piping and Instrumentation Diagram (P&ID)

| ID | Requirement | Before | Current |
|---|---|---|---|
| 4.1 | Interactive P&ID. | M | M |
| 4.2 | Industrial instrumentation symbols. | M | M |
| 4.3 | Equipment tags. | M | M |
| 4.4 | Pressure transmitters. | M | M |
| 4.5 | Temperature transmitters. | M | M |
| 4.6 | Flow transmitters. | M | M |
| 4.7 | Level transmitters. | M | M |
| 4.8 | Control valves. | M | M |
| 4.9 | PID control loops. | M | M |
| 4.10 | Signal connections. | M | M |
| 4.11 | Safety interlocks. | M | M |
| 4.12 | Emergency shutdown logic. | M | M |
| 4.13 | Valve position indicators. | M | M |
| 4.14 | Sensor health indicators. | M | M |
| 4.15 | Alarm indications. | M | M |

## 5. Physics-Based Simulation Engine

| ID | Requirement | Before | Current |
|---|---|---|---|
| 5.1 | Faraday's law of electrolysis. | V | V |
| 5.2 | Hydrogen production rate calculation. | V | V |
| 5.3 | Oxygen production rate calculation. | V | V |
| 5.4 | Reversible cell voltage. | V | V |
| 5.5 | Thermoneutral voltage. | M | M |
| 5.6 | Activation overpotential. | V | V |
| 5.7 | Ohmic overpotential. | V | V |
| 5.8 | Concentration overpotential where applicable. | M | M |
| 5.9 | Current density calculation. | U | U |
| 5.10 | Polarization curve. | P | P |
| 5.11 | Cell voltage prediction. | V | V |
| 5.12 | Stack voltage prediction. | V | V |
| 5.13 | Faradaic efficiency. | V | V |
| 5.14 | Electrolyzer efficiency. | V | V |
| 5.15 | Hydrogen purity estimation. | M | M |
| 5.16 | Heat generation. | V | V |
| 5.17 | Heat transfer. | V | V |
| 5.18 | Thermal losses. | P | P |
| 5.19 | Temperature-dependent properties. | U | U |
| 5.20 | Cooling requirements. | U | U |
| 5.21 | Enthalpy calculations. | U | U |
| 5.22 | Energy balance. | V | V |
| 5.23 | Transient thermal response. | V | V |
| 5.24 | Water flow calculations. | V | V |
| 5.25 | Hydrogen flow calculations. | V | V |
| 5.26 | Oxygen flow calculations. | V | V |
| 5.27 | Pressure drop. | M | M |
| 5.28 | Pump performance curves. | M | M |
| 5.29 | Valve flow characteristics. | M | M |
| 5.30 | Pipe resistance. | M | M |
| 5.31 | Compressor performance. | M | M |
| 5.32 | Tank pressure calculations. | M | M |
| 5.33 | Gas storage dynamics. | M | M |
| 5.34 | Steady-state simulation. | P | P |
| 5.35 | Dynamic transient simulation. | V | V |
| 5.36 | Time-dependent state variables. | V | V |
| 5.37 | Numerical integration. | V | V |
| 5.38 | Configurable simulation time step. | M | M |
| 5.39 | Solver convergence monitoring. | M | M |
| 5.40 | Numerical stability checks. | P | P |
| 5.41 | Physical operating constraints. | V | V |
| 5.42 | Mass balance verification. | V | V |
| 5.43 | Energy balance verification. | V | V |
| 5.44 | Unit consistency checks. | P | P |

## 6. Multiple Electrolyzer Technologies

| ID | Requirement | Before | Current |
|---|---|---|---|
| 6.1 | Proton Exchange Membrane (PEM) electrolyzer. | V | V |
| 6.2 | Alkaline Water Electrolyzer (AWE). | M | M |
| 6.3 | Solid Oxide Electrolyzer Cell (SOEC). | M | M |
| 6.4 | Anion Exchange Membrane (AEM) electrolyzer. | M | M |
| 6.5 | Hydrogen production comparison. | M | M |
| 6.6 | Energy consumption comparison. | M | M |
| 6.7 | Operating temperature comparison. | M | M |
| 6.8 | Pressure comparison. | M | M |
| 6.9 | Efficiency comparison. | M | M |
| 6.10 | Dynamic response comparison. | M | M |
| 6.11 | Renewable energy compatibility. | M | M |
| 6.12 | Capital cost comparison. | M | M |
| 6.13 | Operating cost comparison. | M | M |
| 6.14 | Degradation comparison. | M | M |

## 7. Virtual Industrial Sensors

| ID | Requirement | Before | Current |
|---|---|---|---|
| 7.1 | Temperature sensors. | P | P |
| 7.2 | Pressure sensors. | P | P |
| 7.3 | Flow sensors. | P | P |
| 7.4 | Hydrogen purity sensors. | M | M |
| 7.5 | Hydrogen leak detectors. | V | V |
| 7.6 | Oxygen concentration sensors. | M | M |
| 7.7 | Voltage sensors. | P | P |
| 7.8 | Current sensors. | P | P |
| 7.9 | Power meters. | P | P |
| 7.10 | Water conductivity sensors. | M | M |
| 7.11 | Water level sensors. | U | U |
| 7.12 | Vibration sensors. | V | V |
| 7.13 | Pump condition sensors. | M | M |
| 7.14 | Compressor condition sensors. | M | M |
| 7.15 | Ambient temperature sensors. | M | M |
| 7.16 | Measurement noise. | M | M |
| 7.17 | Sensor drift. | M | M |
| 7.18 | Calibration error. | M | M |
| 7.19 | Measurement delay. | M | M |
| 7.20 | Missing data. | P | P |
| 7.21 | Data transmission interruption. | P | P |
| 7.22 | Sensor saturation. | M | M |
| 7.23 | Sensor failure. | P | P |
| 7.24 | Configurable sampling frequency. | M | M |
| 7.25 | Sensor measurement uncertainty. | M | M |
| 7.26 | Data quality flags. | P | P |
| 7.27 | Sensor timestamps. | P | P |

## 8. Industrial Control Room

| ID | Requirement | Before | Current |
|---|---|---|---|
| 8.1 | Live plant overview. | V | V |
| 8.2 | Plant operating status. | V | V |
| 8.3 | Equipment operating status. | P | P |
| 8.4 | Hydrogen production rate. | V | V |
| 8.5 | Total hydrogen produced. | V | V |
| 8.6 | Hydrogen purity. | M | M |
| 8.7 | Oxygen production rate. | V | V |
| 8.8 | Electrical power consumption. | V | V |
| 8.9 | Water consumption. | V | V |
| 8.10 | Stack temperature. | V | V |
| 8.11 | Stack pressure. | V | V |
| 8.12 | Stack efficiency. | P | P |
| 8.13 | Specific energy consumption in kWh/kg H2. | V | V |
| 8.14 | Storage tank inventory. | M | M |
| 8.15 | Renewable energy contribution. | M | M |
| 8.16 | Equipment availability. | M | M |
| 8.17 | Active alarms. | V | V |
| 8.18 | Historical trends. | V | V |
| 8.19 | Operator event log. | M | M |
| 8.20 | Equipment maintenance indicators. | P | P |

## 9. Virtual Plant Operation

| ID | Requirement | Before | Current |
|---|---|---|---|
| 9.1 | Start plant. | P | P |
| 9.2 | Stop plant. | M | M |
| 9.3 | Pause simulation. | V | V |
| 9.4 | Resume simulation. | V | V |
| 9.5 | Reset simulation. | V | V |
| 9.6 | Controlled startup sequence. | M | M |
| 9.7 | Controlled shutdown sequence. | M | M |
| 9.8 | Simulated emergency shutdown. | M | M |
| 9.9 | Standby mode. | M | M |
| 9.10 | Full-load operation. | U | U |
| 9.11 | Partial-load operation. | V | V |
| 9.12 | Manual control mode. | P | P |
| 9.13 | Automatic control mode. | M | M |
| 9.14 | Variable simulation speed. | V | V |
| 9.15 | Equipment-level controls. | M | M |
| 9.16 | Operating setpoint configuration. | U | U |
| 9.17 | Operating mode transitions. | M | M |
| 9.18 | Plant state machine. | M | M |
| 9.19 | Electrical current. | V | V |
| 9.20 | Voltage or power setpoint. | M | M |
| 9.21 | Current density. | P | P |
| 9.22 | Water inlet temperature. | M | M |
| 9.23 | Water flow rate. | M | M |
| 9.24 | Operating pressure. | V | V |
| 9.25 | Cooling flow rate. | M | M |
| 9.26 | Renewable power availability. | M | M |
| 9.27 | Pump speed. | M | M |
| 9.28 | Compressor operating conditions. | M | M |
| 9.29 | Valve positions. | M | M |
| 9.30 | Ambient conditions. | M | M |

## 10. Closed-Loop Process Control

| ID | Requirement | Before | Current |
|---|---|---|---|
| 10.1 | PID controller simulation. | M | M |
| 10.2 | Temperature control loop. | M | M |
| 10.3 | Pressure control loop. | M | M |
| 10.4 | Water flow control loop. | M | M |
| 10.5 | Tank level control loop. | M | M |
| 10.6 | Current or power control loop. | M | M |
| 10.7 | Cooling system control. | M | M |
| 10.8 | Automatic load adjustment. | M | M |
| 10.9 | Controller tuning interface. | M | M |
| 10.10 | Setpoint tracking. | M | M |
| 10.11 | Disturbance rejection. | M | M |
| 10.12 | Controller response visualization. | M | M |
| 10.13 | Overshoot analysis. | M | M |
| 10.14 | Settling time analysis. | M | M |
| 10.15 | Steady-state error calculation. | M | M |
| 10.16 | Controller performance comparison. | M | M |

## 11. Virtual Experimentation Laboratory

| ID | Requirement | Before | Current |
|---|---|---|---|
| 11.1 | Create custom experiments. | P | P |
| 11.2 | Define initial conditions. | P | P |
| 11.3 | Select independent variables. | P | P |
| 11.4 | Select dependent variables. | M | M |
| 11.5 | Define experimental duration. | M | M |
| 11.6 | Parameter sweep. | V | V |
| 11.7 | Multi-parameter sweep. | M | M |
| 11.8 | Sensitivity analysis. | P | P |
| 11.9 | Design of Experiments (DOE). | M | M |
| 11.10 | Monte Carlo simulations. | M | M |
| 11.11 | Uncertainty analysis. | M | M |
| 11.12 | Response surface analysis. | M | M |
| 11.13 | Batch simulation execution. | P | P |
| 11.14 | Compare multiple experimental runs. | U | U |
| 11.15 | Save experimental configurations. | M | M |
| 11.16 | Reproduce previous experiments. | M | M |
| 11.17 | Export experimental results. | M | M |
| 11.18 | Effect of current density on hydrogen production. | P | P |
| 11.19 | Effect of temperature on efficiency. | P | P |
| 11.20 | Effect of pressure on plant performance. | P | P |
| 11.21 | Effect of water quality on performance. | M | M |
| 11.22 | Effect of renewable power fluctuations. | M | M |
| 11.23 | Effect of cooling system performance. | M | M |
| 11.24 | Effect of stack degradation. | M | M |
| 11.25 | Efficiency versus hydrogen production. | U | U |
| 11.26 | Energy consumption versus operating load. | U | U |
| 11.27 | Comparison of electrolyzer technologies. | M | M |

## 12. What-If Scenario Simulator

| ID | Requirement | Before | Current |
|---|---|---|---|
| 12.1 | What if available renewable power decreases? | M | M |
| 12.2 | What if electricity prices increase? | P | P |
| 12.3 | What if the electrolyzer becomes less efficient? | P | P |
| 12.4 | What if cooling capacity decreases? | P | P |
| 12.5 | What if water supply becomes insufficient? | M | M |
| 12.6 | What if hydrogen demand increases? | M | M |
| 12.7 | What if a virtual sensor fails? | M | M |
| 12.8 | What if ambient temperature increases? | M | M |
| 12.9 | What if storage capacity changes? | M | M |
| 12.10 | What if the plant operates continuously? | M | M |
| 12.11 | Baseline performance | P | P |
| 12.12 | Modified performance | P | P |
| 12.13 | Differences between scenarios | P | P |
| 12.14 | Hydrogen production impact | P | P |
| 12.15 | Energy consumption impact | P | P |
| 12.16 | Economic impact | P | P |
| 12.17 | Sustainability impact | M | M |
| 12.18 | Equipment health impact | M | M |
| 12.19 | Operational constraints | M | M |

## 13. Fault Simulation and Safety Training

| ID | Requirement | Before | Current |
|---|---|---|---|
| 13.1 | Pump failure scenario. | P | P |
| 13.2 | Cooling system failure scenario. | P | P |
| 13.3 | Compressor malfunction scenario. | V | V |
| 13.4 | Sensor failure scenario. | P | P |
| 13.5 | Power interruption scenario. | M | M |
| 13.6 | Water supply interruption scenario. | M | M |
| 13.7 | Electrolyzer degradation scenario. | M | M |
| 13.8 | Abnormal pressure scenario. | P | P |
| 13.9 | Abnormal temperature scenario. | P | P |
| 13.10 | Simulated gas leak detection scenario. | V | V |
| 13.11 | Hydrogen purity deterioration scenario. | M | M |
| 13.12 | Communication failure scenario. | P | P |
| 13.13 | Automatic alarm generation. | V | V |
| 13.14 | Equipment highlighting in 3D. | V | V |
| 13.15 | Fault propagation visualization. | M | M |
| 13.16 | Root cause analysis. | M | M |
| 13.17 | Alarm history. | U | U |
| 13.18 | Fault severity classification. | V | V |
| 13.19 | Simulated protective interlocks. | M | M |
| 13.20 | Simulated emergency shutdown response. | M | M |
| 13.21 | Operator training mode. | P | P |
| 13.22 | Incident timeline. | P | P |
| 13.23 | Post-incident analysis. | M | M |

## 14. Predictive Maintenance

| ID | Requirement | Before | Current |
|---|---|---|---|
| 14.1 | Equipment health score. | M | M |
| 14.2 | Electrolyzer stack degradation model. | M | M |
| 14.3 | Efficiency deterioration model. | M | M |
| 14.4 | Voltage degradation monitoring. | M | M |
| 14.5 | Pump condition monitoring. | P | P |
| 14.6 | Compressor condition monitoring. | U | U |
| 14.7 | Sensor health monitoring. | U | U |
| 14.8 | Equipment operating hours. | M | M |
| 14.9 | Operating cycle counter. | M | M |
| 14.10 | Thermal stress indicators. | M | M |
| 14.11 | Remaining Useful Life (RUL) estimation. | M | M |
| 14.12 | Maintenance recommendations. | P | P |
| 14.13 | Maintenance scheduling. | M | M |
| 14.14 | Equipment maintenance history. | M | M |
| 14.15 | Maintenance cost estimation. | M | M |
| 14.16 | Health trend visualization. | M | M |

## 15. Artificial Intelligence Layer

| ID | Requirement | Before | Current |
|---|---|---|---|
| 15.1 | Anomaly detection. | V | V |
| 15.2 | Fault classification. | M | M |
| 15.3 | Performance forecasting. | V | V |
| 15.4 | Hydrogen production prediction. | V | V |
| 15.5 | Energy consumption prediction. | V | V |
| 15.6 | Equipment health prediction. | M | M |
| 15.7 | Pattern recognition. | U | U |
| 15.8 | Multivariable fault analysis. | P | P |
| 15.9 | Explainable AI. | M | M |
| 15.10 | Prediction uncertainty. | M | M |
| 15.11 | Model confidence indicators. | M | M |
| 15.12 | Model training pipeline. | V | V |
| 15.13 | Synthetic training dataset generation. | V | V |
| 15.14 | Separate training and testing datasets. | V | V |
| 15.15 | Model evaluation metrics. | V | V |
| 15.16 | Model comparison. | M | M |
| 15.17 | Model versioning. | M | M |
| 15.18 | Prediction history. | M | M |
| 15.19 | Data drift monitoring. | M | M |
| 15.20 | Model performance monitoring. | P | P |

## 16. Intelligent Plant Copilot

| ID | Requirement | Before | Current |
|---|---|---|---|
| 16.1 | Natural-language plant queries. | M | M |
| 16.2 | Understand current simulation state. | M | M |
| 16.3 | Explain plant behaviour. | M | M |
| 16.4 | Explain changes in hydrogen production. | M | M |
| 16.5 | Explain efficiency losses. | M | M |
| 16.6 | Summarize active alarms. | M | M |
| 16.7 | Analyse experimental results. | M | M |
| 16.8 | Compare operating scenarios. | M | M |
| 16.9 | Suggest potential operating improvements. | M | M |
| 16.10 | Explain mathematical models. | M | M |
| 16.11 | Generate experiment configurations. | M | M |
| 16.12 | Generate technical reports. | M | M |
| 16.13 | Reference relevant engineering literature. | M | M |

## 17. Intelligent Optimization Engine

| ID | Requirement | Before | Current |
|---|---|---|---|
| 17.1 | Maximize hydrogen production. | M | M |
| 17.2 | Minimize electrical energy consumption. | M | M |
| 17.3 | Minimize water consumption. | M | M |
| 17.4 | Maximize electrolyzer efficiency. | M | M |
| 17.5 | Minimize hydrogen production cost. | M | M |
| 17.6 | Minimize equipment degradation. | M | M |
| 17.7 | Maximize renewable energy utilization. | M | M |
| 17.8 | Optimize operating setpoints. | M | M |
| 17.9 | Constraint-based optimization. | M | M |
| 17.10 | Multi-objective optimization. | M | M |
| 17.11 | Pareto frontier visualization. | M | M |
| 17.12 | Optimization convergence graphs. | M | M |
| 17.13 | Compare optimized and baseline conditions. | M | M |
| 17.14 | Explain recommended operating conditions. | M | M |

## 18. Renewable Energy Integration

| ID | Requirement | Before | Current |
|---|---|---|---|
| 18.1 | Solar photovoltaic generation model. | M | M |
| 18.2 | Wind energy generation model. | M | M |
| 18.3 | Grid electricity model. | M | M |
| 18.4 | Battery energy storage model. | M | M |
| 18.5 | Hybrid energy supply. | M | M |
| 18.6 | Hourly renewable generation profiles. | M | M |
| 18.7 | Seasonal generation profiles. | M | M |
| 18.8 | Intermittent renewable power simulation. | M | M |
| 18.9 | Electricity price variation. | M | M |
| 18.10 | Power allocation management. | M | M |
| 18.11 | Energy storage management. | M | M |
| 18.12 | Electrolyzer load scheduling. | M | M |
| 18.13 | Renewable energy curtailment analysis. | M | M |
| 18.14 | Renewable utilization percentage. | M | M |
| 18.15 | Grid dependency analysis. | M | M |
| 18.16 | Energy management strategy comparison. | M | M |

## 19. Green Technology and Sustainability

| ID | Requirement | Before | Current |
|---|---|---|---|
| 19.1 | Carbon intensity of hydrogen production. | M | M |
| 19.2 | Electricity carbon intensity. | M | M |
| 19.3 | Renewable energy percentage. | M | M |
| 19.4 | Water consumption per kilogram of hydrogen. | M | M |
| 19.5 | Carbon emissions estimation. | M | M |
| 19.6 | Avoided emissions against a defined baseline. | M | M |
| 19.7 | Oxygen by-product utilization analysis. | M | M |
| 19.8 | Waste heat recovery analysis. | M | M |
| 19.9 | Water recycling analysis. | M | M |
| 19.10 | Resource efficiency indicators. | M | M |
| 19.11 | Sustainability dashboard. | M | M |
| 19.12 | Lifecycle assessment framework. | M | M |
| 19.13 | Comparison with conventional hydrogen production. | M | M |
| 19.14 | Green hydrogen eligibility assessment using configurable criteria. | M | M |

## 20. Techno-Economic Analysis

| ID | Requirement | Before | Current |
|---|---|---|---|
| 20.1 | Capital expenditure estimation. | P | P |
| 20.2 | Operating expenditure estimation. | P | P |
| 20.3 | Electricity cost. | V | V |
| 20.4 | Water cost. | V | V |
| 20.5 | Maintenance cost. | P | P |
| 20.6 | Stack replacement cost. | M | M |
| 20.7 | Hydrogen storage cost. | M | M |
| 20.8 | Compression cost. | M | M |
| 20.9 | Hydrogen production revenue. | M | M |
| 20.10 | Oxygen by-product revenue where applicable. | M | M |
| 20.11 | Levelized Cost of Hydrogen (LCOH). | U | U |
| 20.12 | Payback period. | M | M |
| 20.13 | Net Present Value (NPV). | M | M |
| 20.14 | Internal Rate of Return (IRR). | M | M |
| 20.15 | Break-even analysis. | M | M |
| 20.16 | Economic sensitivity analysis. | P | P |
| 20.17 | Electricity price impact analysis. | P | P |
| 20.18 | Plant capacity factor analysis. | M | M |
| 20.19 | Economic scenario comparison. | P | P |

## 21. Equipment-Level Digital Twin Modules

| ID | Requirement | Before | Current |
|---|---|---|---|
| 21.1 | Electrical performance. | V | V |
| 21.2 | Hydrogen generation. | V | V |
| 21.3 | Oxygen generation. | V | V |
| 21.4 | Stack temperature. | V | V |
| 21.5 | Efficiency. | V | V |
| 21.6 | Polarization curve. | P | P |
| 21.7 | Degradation state. | M | M |
| 21.8 | Flow rate. | P | P |
| 21.9 | Pressure head. | M | M |
| 21.10 | Power consumption. | M | M |
| 21.11 | Efficiency. | M | M |
| 21.12 | Operating status. | P | P |
| 21.13 | Equipment health. | M | M |
| 21.14 | Inlet pressure. | P | P |
| 21.15 | Outlet pressure. | M | M |
| 21.16 | Compression ratio. | M | M |
| 21.17 | Power consumption. | M | M |
| 21.18 | Temperature. | M | M |
| 21.19 | Equipment health. | M | M |
| 21.20 | Stored hydrogen mass. | M | M |
| 21.21 | Storage pressure. | M | M |
| 21.22 | Storage temperature. | M | M |
| 21.23 | Charging rate. | P | P |
| 21.24 | Discharging rate. | M | M |
| 21.25 | Available capacity. | M | M |
| 21.26 | Heat removal rate. | V | V |
| 21.27 | Coolant temperature. | P | P |
| 21.28 | Coolant flow rate. | M | M |
| 21.29 | Cooling efficiency. | M | M |
| 21.30 | Thermal load. | V | V |
| 21.31 | Water inlet quality. | M | M |
| 21.32 | Water outlet quality. | M | M |
| 21.33 | Water consumption. | P | P |
| 21.34 | Recovery efficiency. | M | M |
| 21.35 | Treatment system health. | M | M |

## 22. Digital Twin Timeline and Replay

| ID | Requirement | Before | Current |
|---|---|---|---|
| 22.1 | Record complete simulation history. | P | P |
| 22.2 | Save plant snapshots. | P | P |
| 22.3 | Replay previous operations. | M | M |
| 22.4 | Interactive timeline. | M | M |
| 22.5 | Jump to a selected timestamp. | M | M |
| 22.6 | Replay equipment failures. | M | M |
| 22.7 | Reconstruct previous plant states. | M | M |
| 22.8 | Compare two points in time. | M | M |
| 22.9 | Visualize historical sensor measurements. | P | P |
| 22.10 | Replay 3D animations from recorded states. | M | M |
| 22.11 | Branch a new experiment from a previous snapshot. | M | M |
| 22.12 | Export historical simulation data. | V | V |

## 23. Fleet and Multi-Plant Simulation

| ID | Requirement | Before | Current |
|---|---|---|---|
| 23.1 | Multiple electrolyzer stacks. | M | M |
| 23.2 | Parallel stack operation. | M | M |
| 23.3 | Individual stack monitoring. | M | M |
| 23.4 | Load balancing. | M | M |
| 23.5 | Different plant capacities. | M | M |
| 23.6 | Modular plant configurations. | M | M |
| 23.7 | Multiple virtual plants. | M | M |
| 23.8 | Plant performance comparison. | M | M |
| 23.9 | Equipment availability comparison. | M | M |
| 23.10 | Plant-scale optimization. | M | M |
| 23.11 | Capacity expansion studies. | M | M |

## 24. Plant Configuration Builder

| ID | Requirement | Before | Current |
|---|---|---|---|
| 24.1 | Create a custom virtual plant. | P | P |
| 24.2 | Select electrolyzer technology. | M | M |
| 24.3 | Configure rated capacity. | P | P |
| 24.4 | Configure number of cells. | V | V |
| 24.5 | Configure number of stacks. | M | M |
| 24.6 | Configure equipment parameters. | P | P |
| 24.7 | Configure storage capacity. | M | M |
| 24.8 | Configure renewable energy capacity. | M | M |
| 24.9 | Configure cooling system. | U | U |
| 24.10 | Configure sensor locations. | P | P |
| 24.11 | Configure operating limits. | P | P |
| 24.12 | Save plant configuration. | M | M |
| 24.13 | Duplicate plant configuration. | M | M |
| 24.14 | Import and export configurations. | M | M |
| 24.15 | Version plant configurations. | M | M |

## 25. Data Historian and Management

| ID | Requirement | Before | Current |
|---|---|---|---|
| 25.1 | Time-series data storage. | V | V |
| 25.2 | Structured equipment data. | P | P |
| 25.3 | Sensor data storage. | V | V |
| 25.4 | Alarm data storage. | V | V |
| 25.5 | Simulation run storage. | P | P |
| 25.6 | Experiment metadata. | M | M |
| 25.7 | Model version tracking. | P | P |
| 25.8 | Data source tracking. | V | V |
| 25.9 | Data quality management. | V | V |
| 25.10 | Data filtering. | P | P |
| 25.11 | Historical data queries. | V | V |
| 25.12 | CSV export. | V | V |
| 25.13 | Excel export. | M | M |
| 25.14 | JSON export. | V | V |
| 25.15 | Database backups. | M | M |
| 25.16 | Configurable data retention. | P | P |

## 26. Future Physical Plant Integration

| ID | Requirement | Before | Current |
|---|---|---|---|
| 26.1 | Replaceable data source interface. | P | P |
| 26.2 | MQTT integration adapter. | U | U |
| 26.3 | OPC UA integration adapter. | U | U |
| 26.4 | Modbus TCP integration adapter. | U | U |
| 26.5 | REST API integration. | V | V |
| 26.6 | WebSocket streaming. | V | V |
| 26.7 | PLC integration architecture. | P | P |
| 26.8 | SCADA integration architecture. | P | P |
| 26.9 | Historical CSV data ingestion. | V | V |
| 26.10 | Sensor tag mapping. | V | V |
| 26.11 | Equipment identifier mapping. | V | V |
| 26.12 | Unit conversion. | V | V |
| 26.13 | Timestamp synchronization. | P | P |
| 26.14 | Data quality validation. | V | V |
| 26.15 | Missing data handling. | V | V |
| 26.16 | Connection health monitoring. | P | P |
| 26.17 | Live-versus-simulated comparison. | M | M |
| 26.18 | Model calibration framework. | M | M |
| 26.19 | Parameter estimation. | M | M |
| 26.20 | State estimation. | M | M |
| 26.21 | Model reconciliation. | M | M |
| 26.22 | Simulation Mode | V | V |
| 26.23 | Historical Replay Mode | P | P |
| 26.24 | Shadow Mode | B | B |
| 26.25 | Connected Digital Twin Mode | B | B |

## 27. Scientific Model Validation

| ID | Requirement | Before | Current |
|---|---|---|---|
| 27.1 | Analytical equation verification. | V | V |
| 27.2 | Comparison against published experimental datasets. | P | P |
| 27.3 | Comparison against reference polarization curves. | M | M |
| 27.4 | Benchmarking against published electrolyzer models. | M | M |
| 27.5 | Mass conservation validation. | V | V |
| 27.6 | Energy conservation validation. | V | V |
| 27.7 | Numerical convergence testing. | M | M |
| 27.8 | Time-step sensitivity testing. | M | M |
| 27.9 | Parameter sensitivity testing. | P | P |
| 27.10 | Boundary condition testing. | V | V |
| 27.11 | Model uncertainty quantification. | M | M |
| 27.12 | Error metrics. | V | V |
| 27.13 | Model validity ranges. | V | V |
| 27.14 | Assumption documentation. | V | V |
| 27.15 | Limitations documentation. | V | V |
| 27.16 | Future experimental validation plan. | P | P |

## 28. Research and Publication Features

| ID | Requirement | Before | Current |
|---|---|---|---|
| 28.1 | Mathematical model documentation. | V | V |
| 28.2 | Interactive equation explanations. | M | M |
| 28.3 | Literature references. | U | U |
| 28.4 | Model parameter references. | P | P |
| 28.5 | Research experiment repository. | M | M |
| 28.6 | Reproducible simulation runs. | P | P |
| 28.7 | Configurable random seeds. | M | M |
| 28.8 | Experiment version control. | M | M |
| 28.9 | Publication-quality graphs. | P | P |
| 28.10 | High-resolution graph export. | M | M |
| 28.11 | Automatic experiment reports. | P | P |
| 28.12 | PDF report export. | M | M |
| 28.13 | LaTeX equation export. | M | M |
| 28.14 | Citation management. | M | M |
| 28.15 | Comparison tables. | U | U |
| 28.16 | Research findings summary. | M | M |
| 28.17 | Transparent uncertainty reporting. | P | P |

## 29. Engineering Analytics and Visualization

| ID | Requirement | Before | Current |
|---|---|---|---|
| 29.1 | Live time-series graphs. | V | V |
| 29.2 | Multivariable plots. | P | P |
| 29.3 | Polarization curves. | P | P |
| 29.4 | Efficiency curves. | P | P |
| 29.5 | Sankey diagrams. | M | M |
| 29.6 | Energy flow diagrams. | P | P |
| 29.7 | Material flow diagrams. | P | P |
| 29.8 | Heatmaps. | M | M |
| 29.9 | Correlation matrices. | M | M |
| 29.10 | Scatter plots. | M | M |
| 29.11 | Histograms. | M | M |
| 29.12 | Box plots. | M | M |
| 29.13 | Three-dimensional response surfaces. | M | M |
| 29.14 | Contour plots. | M | M |
| 29.15 | Pareto frontiers. | M | M |
| 29.16 | Uncertainty bands. | M | M |
| 29.17 | Baseline-versus-optimized comparisons. | M | M |
| 29.18 | Interactive graph tooltips. | U | U |
| 29.19 | Graph zooming. | M | M |
| 29.20 | Custom graph creation. | M | M |
| 29.21 | Exportable plots. | M | M |

## 30. Professional UI/UX

| ID | Requirement | Before | Current |
|---|---|---|---|
| 30.1 | Premium dark industrial theme. | V | V |
| 30.2 | Consistent design system. | U | U |
| 30.3 | Clear visual hierarchy. | V | V |
| 30.4 | Professional typography. | U | U |
| 30.5 | Consistent equipment icons. | U | U |
| 30.6 | Responsive layout. | P | P |
| 30.7 | Collapsible navigation. | M | M |
| 30.8 | Fullscreen engineering workspace. | V | V |
| 30.9 | Resizable panels. | M | M |
| 30.10 | Customizable dashboard. | M | M |
| 30.11 | Dockable engineering panels. | M | M |
| 30.12 | Command palette. | M | M |
| 30.13 | Global equipment search. | P | P |
| 30.14 | Keyboard shortcuts. | M | M |
| 30.15 | Smooth transitions. | U | U |
| 30.16 | Meaningful loading states. | U | U |
| 30.17 | Proper error messages. | U | U |
| 30.18 | Accessible colours. | P | P |
| 30.19 | Accessible text contrast. | P | P |
| 30.20 | Consistent units. | P | P |
| 30.21 | Context-sensitive help. | P | P |
| 30.22 | Tooltips for engineering terminology. | M | M |
| 30.23 | Performance-optimized 3D rendering. | P | P |

## 31. Main Application Workspaces

| ID | Requirement | Before | Current |
|---|---|---|---|
| 31.1 | Command Centre | V | V |
| 31.2 | 3D Virtual Plant | V | V |
| 31.3 | Process Flow Diagram | M | M |
| 31.4 | Piping and Instrumentation Diagram | M | M |
| 31.5 | Equipment Explorer | V | V |
| 31.6 | Simulation Studio | V | V |
| 31.7 | Virtual Experimentation Laboratory | P | P |
| 31.8 | What-If Analysis | M | M |
| 31.9 | Process Control Studio | M | M |
| 31.10 | Fault Simulation Laboratory | P | P |
| 31.11 | Predictive Maintenance | P | P |
| 31.12 | AI Engineering Copilot | M | M |
| 31.13 | Optimization Centre | M | M |
| 31.14 | Renewable Energy Management | M | M |
| 31.15 | Sustainability Analytics | M | M |
| 31.16 | Techno-Economic Analysis | P | P |
| 31.17 | Data Historian | V | V |
| 31.18 | Digital Twin Replay | M | M |
| 31.19 | Plant Configuration Builder | P | P |
| 31.20 | Physical Integration Centre | P | P |
| 31.21 | Model Validation Centre | M | M |
| 31.22 | Research and Reports | U | U |
| 31.23 | System Settings | M | M |

## 32. User Management and Collaboration

| ID | Requirement | Before | Current |
|---|---|---|---|
| 32.1 | User authentication. | M | M |
| 32.2 | Researcher role. | M | M |
| 32.3 | Operator role. | M | M |
| 32.4 | Student role. | M | M |
| 32.5 | Administrator role. | M | M |
| 32.6 | Viewer role. | M | M |
| 32.7 | Role-based permissions. | M | M |
| 32.8 | Personal experiment workspace. | M | M |
| 32.9 | Shared experiments. | M | M |
| 32.10 | Saved plant configurations. | M | M |
| 32.11 | User activity history. | M | M |
| 32.12 | Experiment ownership. | M | M |
| 32.13 | Audit logs. | M | M |
| 32.14 | Session management. | M | M |

## 33. Software Architecture

| ID | Requirement | Before | Current |
|---|---|---|---|
| 33.1 | Separate frontend and backend. | V | V |
| 33.2 | Independent physics simulation engine. | V | V |
| 33.3 | Modular equipment models. | P | P |
| 33.4 | Central plant state manager. | V | V |
| 33.5 | Sensor simulation layer. | P | P |
| 33.6 | Control system layer. | M | M |
| 33.7 | Data ingestion layer. | V | V |
| 33.8 | AI and ML layer. | V | V |
| 33.9 | Optimization layer. | M | M |
| 33.10 | Data historian. | V | V |
| 33.11 | Real-time communication layer. | V | V |
| 33.12 | Documented API interfaces. | U | U |
| 33.13 | Configuration-driven plant design. | P | P |
| 33.14 | Database migration system. | M | M |
| 33.15 | Background simulation workers. | V | V |
| 33.16 | Concurrent experiment execution. | P | P |
| 33.17 | Structured logging. | P | P |
| 33.18 | Error handling. | V | V |
| 33.19 | System health monitoring. | P | P |
| 33.20 | Performance monitoring. | M | M |

## 34. Testing and Quality Assurance

| ID | Requirement | Before | Current |
|---|---|---|---|
| 34.1 | Unit tests. | V | V |
| 34.2 | Physics model tests. | V | V |
| 34.3 | Equipment model tests. | P | P |
| 34.4 | Numerical solver tests. | U | U |
| 34.5 | Mass balance tests. | V | V |
| 34.6 | Energy balance tests. | V | V |
| 34.7 | Integration tests. | V | V |
| 34.8 | API tests. | V | V |
| 34.9 | Frontend tests. | V | V |
| 34.10 | End-to-end tests. | P | P |
| 34.11 | Simulation regression tests. | V | V |
| 34.12 | Fault scenario tests. | V | V |
| 34.13 | Data integrity tests. | V | V |
| 34.14 | Performance tests. | M | M |
| 34.15 | Accessibility tests. | M | M |
| 34.16 | Security tests. | V | V |
| 34.17 | Long-duration simulation tests. | M | M |
| 34.18 | Browser compatibility tests. | P | P |
| 34.19 | Automated CI/CD pipeline. | M | M |

## 35. Security and Reliability

| ID | Requirement | Before | Current |
|---|---|---|---|
| 35.1 | Secure authentication. | P | P |
| 35.2 | API input validation. | V | V |
| 35.3 | Role-based access control. | M | M |
| 35.4 | Environment variable management. | U | U |
| 35.5 | Secure credential storage. | P | P |
| 35.6 | Rate limiting. | M | M |
| 35.7 | Audit logging. | M | M |
| 35.8 | Database backup. | M | M |
| 35.9 | Error recovery. | P | P |
| 35.10 | Simulation state recovery. | M | M |
| 35.11 | Connection failure handling. | V | V |
| 35.12 | Graceful degradation. | P | P |
| 35.13 | Dependency vulnerability scanning. | M | M |
| 35.14 | Read-only physical integration by default. | V | V |
| 35.15 | Separation of simulation and physical control networks. | B | B |

## 36. Local Deployment and Developer Experience

| ID | Requirement | Before | Current |
|---|---|---|---|
| 36.1 | One-click Windows launcher. | V | V |
| 36.2 | Automatic environment setup. | V | V |
| 36.3 | Automatic dependency installation. | V | V |
| 36.4 | Automatic frontend build. | V | V |
| 36.5 | Automatic backend startup. | V | V |
| 36.6 | Automatic browser launch. | V | V |
| 36.7 | GitHub synchronization. | P | P |
| 36.8 | Safe fast-forward-only updates. | M | M |
| 36.9 | Automatic rebuild after new commits. | U | U |
| 36.10 | Controlled server restart. | M | M |
| 36.11 | Update failure recovery. | M | M |
| 36.12 | Running commit identification. | M | M |
| 36.13 | Frontend build timestamp. | M | M |
| 36.14 | Backend version identification. | V | V |
| 36.15 | Application version displayed in UI. | V | V |
| 36.16 | Health-check endpoint. | P | P |
| 36.17 | Docker-based deployment. | M | M |
| 36.18 | Clear installation documentation. | V | V |

## 37. Flagship Demonstration Experience

| ID | Requirement | Before | Current |
|---|---|---|---|
| 37.1 | Open the interactive 3D virtual hydrogen plant. | V | V |
| 37.2 | Inspect the equipment. | V | V |
| 37.3 | Start the virtual plant. | V | V |
| 37.4 | Observe animated water and gas movement. | V | V |
| 37.5 | View changing sensor measurements. | V | V |
| 37.6 | Adjust electrical power. | U | U |
| 37.7 | Observe the physical system response. | V | V |
| 37.8 | Simulate renewable energy fluctuations. | M | M |
| 37.9 | Introduce a virtual equipment fault. | V | V |
| 37.10 | Observe alarms and simulated protective responses. | P | P |
| 37.11 | Use the AI copilot to explain the fault. | M | M |
| 37.12 | Analyse equipment health. | P | P |
| 37.13 | Run a virtual experiment. | P | P |
| 37.14 | Optimize operating conditions. | M | M |
| 37.15 | Compare baseline and optimized performance. | M | M |
| 37.16 | Analyse hydrogen production economics. | U | U |
| 37.17 | Analyse sustainability metrics. | M | M |
| 37.18 | Generate an engineering research report. | P | P |

## 38. Non-Negotiable Technical Requirements

| ID | Requirement | Before | Current |
|---|---|---|---|
| 38.1 | No fake functionality. | P | P |
| 38.2 | No non-functional buttons. | P | P |
| 38.3 | No hardcoded performance indicators presented as live data. | U | U |
| 38.4 | No random values presented as physics-based results. | U | U |
| 38.5 | No fabricated scientific validation. | V | V |
| 38.6 | No fabricated research references. | U | U |
| 38.7 | No simulated measurements presented as actual plant data. | V | V |
| 38.8 | No disconnected graphs. | U | U |
| 38.9 | No independent simulation states across workspaces. | U | U |
| 38.10 | No decorative 3D equipment disconnected from the physics engine. | P | P |
| 38.11 | No unsupported AI predictions presented as scientific facts. | U | U |
| 38.12 | No removal of existing working functionality without justification. | U | U |
| 38.13 | No physical plant actuation without separate validation. | V | V |
| 38.14 | No unnecessary full-project rewrites. | U | U |

## 39. Implementation Roadmap

| ID | Requirement | Before | Current |
|---|---|---|---|
| 39.1 | Physics simulation engine. | V | V |
| 39.2 | Core equipment models. | P | P |
| 39.3 | Interactive 3D plant. | V | V |
| 39.4 | Virtual sensors. | P | P |
| 39.5 | Industrial control room. | P | P |
| 39.6 | PFD. | M | M |
| 39.7 | Basic plant controls. | P | P |
| 39.8 | Mass and energy balance. | V | V |
| 39.9 | Simulation data historian. | V | V |
| 39.10 | Model verification. | P | P |
| 39.11 | Local deployment. | V | V |
| 39.12 | Experiment laboratory. | P | P |
| 39.13 | Parameter sweeps. | V | V |
| 39.14 | Sensitivity analysis. | P | P |
| 39.15 | Scenario comparison. | U | U |
| 39.16 | Dynamic process control. | M | M |
| 39.17 | Fault simulation. | V | V |
| 39.18 | Historical replay. | P | P |
| 39.19 | Research report generation. | P | P |
| 39.20 | AI copilot. | M | M |
| 39.21 | Anomaly detection. | V | V |
| 39.22 | Predictive maintenance. | P | P |
| 39.23 | Equipment degradation models. | M | M |
| 39.24 | Performance forecasting. | V | V |
| 39.25 | Multi-objective optimization. | M | M |
| 39.26 | Renewable energy integration. | M | M |
| 39.27 | Battery energy storage. | M | M |
| 39.28 | Energy management. | M | M |
| 39.29 | Sustainability analysis. | M | M |
| 39.30 | Techno-economic analysis. | P | P |
| 39.31 | Multiple electrolyzer technologies. | M | M |
| 39.32 | Multi-plant simulation. | M | M |
| 39.33 | Physical plant data collection. | B | B |
| 39.34 | Sensor mapping. | V | V |
| 39.35 | Industrial communication adapters. | U | U |
| 39.36 | Historical data integration. | P | P |
| 39.37 | Model calibration. | M | M |
| 39.38 | Model validation against actual measurements. | B | B |
| 39.39 | Shadow mode. | M | M |
| 39.40 | Connected operational digital twin. | B | B |
| 39.41 | Long-term performance evaluation. | B | B |
