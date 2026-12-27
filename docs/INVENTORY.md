# Water and hydrogen inventory demo

Run START_VOLTERA.bat and use the address printed by the launcher. Choose **Start whole plant** or **Enable sound** for browser audio. The simulation runs without a physical controller.

1. Let the stack produce some hydrogen. Select 30× to watch the balance change faster.
2. Set **Raw water in** to 0 and **H₂ demand** to 0.8 kg/h. Choose **Apply rates**. At the default stack load both inventories decrease. The water tank consumes treated water and the delivery station draws from the gas already stored.
3. The warning chime repeats every 4.2 seconds when enabled. **Acknowledge** quiets the current warning. Crossing the demo reserve threshold of 20% water raises a separate alarm. Estimates assume unchanged rates and use simulation time.
4. Apply 120 and 0 to restore the default rates. Use 1× for wall-clock playback. **Water only** separately ramps down stack production. Gas delivery can continue from storage.

Raw water passes through the treatment recovery model before entering the 100 kg reservoir. At capacity only replacement flow is admitted. H₂ stored equals cumulative production plus starting inventory less cumulative deliveries. Once empty, the delivery station can only supply concurrent production. A full storage batch or empty feedwater tank may pause the simulation. Adjust the relevant rate and resume.

Controls, warnings and illustrated infrastructure are for training. The thresholds are illustrative. The Blender file contains a prerecorded example, while the website computes live balances.

## Recognizing alarms

Open **Alarm sounds** below the rate controls. Enable sound to audition Water, H₂ or Critical. The alarm volume is independent of machine volume. Two descending sweeps indicate water loss. Three short rising chirps indicate hydrogen reserve or delivery warnings. These signals play in sequence when both are present. A critical simulation alert takes priority with a faster alternating pattern every 2.2 seconds. Acknowledge it to hear remaining warnings.
