# Voltera in Blender

Open OPEN_BLENDER.bat from the repository root or open Voltera.blend with Blender 4.5. Press Space in the viewport to play. Frames 1–181 replay six minutes at two simulated seconds per frame. Frame 80 is the preview. The water tank shell is hidden for the cutaway. Unhide it in the Outliner to edit it.

The battery starts at 3.2 kWh in the recorded example. The replay ramps current, pump and valve commands up and down. White markers indicate flow direction. Rotor and marker speeds are scaled for visibility. The plant is an illustrative simulation. Dimensions and motion have not been calibrated against a physical installation.

The web dashboard loads the GLB by equipment ID. It uses the current simulation frame for readings, motion and alarms. The web deck, process lines, water cutaway and instruments remain interactive. X-ray and exploded views use the Blender meshes. The procedural assembly is a loading fallback. The Blender recording is separate from the running dashboard.

## Rebuild from the repository root

Use the project's Python dependencies, Blender 4.5 and the frontend's locked dependencies.

1. Run `python -m blender.sample` to refresh batch.json from the process model.
2. Run `blender -b --python-exit-code 1 -P blender/build.py` to regenerate the GLB, editable file and preview. Save manual edits separately before rebuilding.
3. Run `blender -b blender/Voltera.blend --python-exit-code 1 -P blender/check.py` to check playback.
4. In frontend, run `npm ci`, `npm run build` and `node --test *.test.mjs` with Node 24 or later.

The generator reads plantCatalog.ts and ProcessNetwork.tsx. Preserve the catalog IDs, parent origins and part custom properties when editing the web model. Export before adding replay geometry so the dashboard can supply its own animated overlays.

## Inspect an assembly

In the detailed twin, select an equipment tag, then use **Inspect in 3D** below the viewport. The arrows move between assemblies. **Reassemble** restores the full machine. **Show plant** returns to the complete layout. **Explode** separates groups while keeping gauge needles with their dials. The reading beside the selector refers to the machine, not to the selected subassembly.

The 24 machines expose 114 selectable assemblies. Matching components such as paired fans are grouped. The impellers, valve gate, flow rotor and compressor pistons illustrate the simulated signals. Their angular speeds and strokes are visual conventions. Stationary parts such as filter media and collector plates remain fixed during operation.

[Equipment index](equipment.png) · [Plant overview](preview.png)

Regenerate the labelled index with `blender -b blender/Voltera.blend --python-exit-code 1 -P blender/equipment.py`. The index uses a separate scale for each machine.
