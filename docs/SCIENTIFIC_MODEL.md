# Scientific model v2

These equations describe the PEM baseline. See [research extensions](IMPLEMENTATION.md) for AWE, AEM, steam screening, ASR estimation, balance of plant, dispatch and economics.

This is an original, simplified implementation of standard PEM electrolysis equations, not a reproduction of any reference project's validation. Parameters are illustrative and must be fitted to the actual stack. Software verification is distinct from experimental validation.

## Domain and units

Temperature 20–85 °C; imposed equal dry H₂/O₂ absolute pressures 1–30 bar; current 0–500 A; active area 200–2000 cm²; cells 1–300. These are numerical prototype bounds, not approved equipment operating limits. Temperatures convert to kelvin internally. Pressure activities are divided by 1 bar. Liquid water activity is one. Gas crossover, humidification, detailed membrane ageing, resolved transport and transient stack pressure are omitted.

## Charge, mass and voltage

For N total cells across identical stacks of series cells at current I and Faradaic efficiency ηF:

```
nH2 [mol/s] = N I ηF / (2 F)
nO2 = nH2 / 2
nH2O_consumed = nH2
mass rate [kg/h] = molar rate × molecular mass [kg/mol] × 3600
```

F = 96485.33212 C/mol; R = 8.314462618 J/(mol K). Molecular masses: H₂ 0.00201588, O₂ 0.0319988, H₂O 0.01801528 kg/mol. Water consumption is net reaction consumption, excluding recirculation, blowdown and treatment losses.

```
Erev = 1.229 − 0.0009 (T − 298.15) + RT/(2F) ln(aH2 sqrt(aO2))
j = I / area_cm2
ηactivation = RT/(α n F) asinh(j/(2 j0)), with α=0.5 and n=2
ηohmic = j × ASR × (1 + wear_pct/100 + 0.00005 × inlet_us_cm)
ηtransport = −RT ln(1 − j/3)/(2F)
Vcell = Erev + ηactivation + ηohmic + ηtransport
```

The reversible voltage expression uses a linear temperature approximation and ideal dry-gas activities. Activation is one effective symmetric Butler–Volmer loss, not separately fitted anode and cathode kinetics. Defaults j0=10⁻⁵ A/cm² and ASR=0.18 Ω cm² are assumed constants. The transport term assumes a limiting 3 A/cm². Membrane water transport is unresolved. At zero current, the reported voltage is the reversible open-circuit value and stack electrical power is zero.

## Energy and dynamics

```
Pstack [kW] = N I Vcell / 1000
Ptotal = Pstack + Paux + Ppump + Pcompressor
Preaction [kW] = nH2 × 285830 / 1000
Qgenerated [W] = 1000 (Pstack − Preaction)
Qremoved [W] = stacks × UA × cooling_fraction × (T − Tcoolant) + Qambient + Qfeed
stacks × Cthermal dT/dt = Qgenerated − Qremoved
```

Reaction enthalpy is held at 285830 J/mol (standard liquid-water formation magnitude). Feed sensible heat uses 4180 J/(kg K). The ambient term uses 3 W/K per energized stack. Other stream enthalpy corrections are omitted. Electrical energy not appearing as net reaction enthalpy is assigned to heat; this is a lumped loss assumption, not a model of crossover chemistry. Auxiliaries are excluded from stack heat and treated as an external constant electrical load.

For each 2-second simulation step, freeze Qgenerated and integrate the linear cooling term exactly:

```
Teq = Tcoolant + Qgenerated / UA
Tnext = Teq + (T − Teq) exp(−UA Δt/Cthermal)
```

Temperature-dependent heat generation is reevaluated each step. The simulation pauses if its next state would leave 20–85 °C. Stack pressure is imposed while tank pressure evolves. The demonstration current follows Ibase × [1 + 0.015 sin(tick/25)], capped at 500 A. This synthetic excitation is explicitly labelled; it is not a measured load.

Mass residual = water − hydrogen − oxygen; energy residual = stack power − reaction enthalpy − cooling − thermal accumulation. These close algebraically and are useful implementation checks, not evidence of physical fidelity.

## Efficiency and economics

LHV efficiency = hydrogen kg/h × 33.33 kWh/kg ÷ total kW × 100. Specific electrical energy = total kW ÷ hydrogen kg/h. Cost and specific energy are undefined (`null`) at zero production.

Cost per kg = electricity tariff × specific energy + water tariff × water/H₂ mass ratio + CAPEX × (CRF + annual fixed O&M fraction) ÷ (annual hours × H₂ kg/h).

CRF = r(1+r)^n / [(1+r)^n−1], or 1/n at r=0. Tariffs, CAPEX, utilization and financing assumptions are editable hypothetical values, not sourced RVCE costs. Exclusions are listed in the dashboard.

## Properties and AI

CoolProp `PropsSI` returns density, specific enthalpy and heat capacity at specified T/P for Water, Hydrogen or Oxygen. Library errors are returned rather than replaced with invented values. No mixtures or arbitrary reaction chemistry are supported.

Three per-channel Isolation Forests train on seeded standard-normal synthetic residuals (1200 rows, 100 trees, contamination 0.02). Voltage and temperature residuals are zero in the current demonstration; synthetic vibration varies around 1.2 mm/s, with a fault excursion to 5.2 mm/s. Scaling is 0.02 V, 0.5 °C and 0.2 mm/s. Any channel anomaly raises the demonstration result. The score is not a calibrated failure probability. Production/power forecasts are nonnegative 60-second linear extrapolations over up to 120 session samples; fit RMSE is in-sample, not forecast validation. No remaining-life estimate is generated.

## References

- Colbertaldo, Gómez Aláez and Campanari (2017), *Zero-dimensional dynamic modeling of PEM electrolyzers*, DOI [10.1016/j.egypro.2017.12.594](https://doi.org/10.1016/j.egypro.2017.12.594). General 0D electrochemical/thermal modelling basis; this implementation is substantially simplified.
- Benmehel et al. (2024), *PEM water electrolyzer modeling: Issues and reflections*, DOI [10.1016/j.ecmx.2024.100738](https://doi.org/10.1016/j.ecmx.2024.100738). Context on model assumptions and limitations.
- [CoolProp high-level interface](https://coolprop.org/coolprop/HighLevelAPI.html), API units and property evaluation.
- Upstream PEM implementations reviewed are listed in [REFERENCES.md](REFERENCES.md). Their validation results are not claimed for VOLTERA.

## Simulated batches in 3D

Choose **Process Simulation → Run new batch in 3D** to start with the entered parameters. In **3D Digital Twin**, select a new current and 1×, 10× or 30×, then choose **New batch**. This uses the current model temperature and other settings, clears demo faults and session diagnostics, and resets elapsed time and totals. The SQLite archive remains available. The initial demo varies current slightly. User-started batches hold the chosen current.

Each two-second update advances 2, 20 or 60 simulated seconds using the selected time step subject to inventory and thermal boundaries. The illustrative 100 kg feedwater vessel starts at 65 kg with configurable makeup. The model integrates water consumption, hydrogen and oxygen production and electrical input. It pauses at depletion or before a temperature step leaves the model domain. H₂ produced excludes withdrawals and losses and does not predict storage pressure.

**Flow** shows simulated readings and relative motion. Fan and motor speeds and particle travel are visual indicators, not calculated RPM or pipe velocities. Analog dial artwork remains illustrative. Electronic displays show model values. The sensor bridge stays independent.
