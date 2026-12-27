"""Check saved transforms in Blender after reopening the project."""
import bpy

scene = bpy.context.scene
assert scene.frame_end == 181
objects = bpy.data.objects
parts = [o for o in objects if o.get('part') in ('Rotor','Fan','Wheel','Inventory','Current','Turbine','Stored energy','Piston','Gate','Flow rotor','Impeller')]
assert len(parts) == 18
markers = [o for o in objects if o.parent and o.parent.name=='Simulation replay' and o.get('part','').startswith('Flow ')]
assert len(markers)==13
parts.extend(markers)
parts.extend(o for o in objects if o.get('part')=='Needle' and o.parent.name in ('TK-101','WT-101','H2-101'))
assert len(parts)==36
# No cylinder head should be parented to a translating piston.
heads=[o for o in objects['C-101'].children if o.get('part')=='Compression heads']
assert len(heads)==2 and all(o.animation_data is None for o in heads)
assert all(o.dimensions.z < .6 for o in parts if o.get('part')=='Piston')
scene.frame_set(1)
before = {o.name:o.matrix_world.copy() for o in parts}
scene.frame_set(21)
for o in parts:
    assert before[o.name]!=o.matrix_world,o.name
    assert o.animation_data and o.animation_data.action
scene.frame_set(181)
assert objects['Simulation replay Inventory'].scale.z>1.5
assert abs(objects['FV-101 Wheel'].rotation_euler.z)<.001
print('Verified replay across',len(parts),'objects')
