"""Render an equipment index from the saved scene without modifying the .blend."""
from pathlib import Path
from mathutils import Vector, Matrix
import bpy

scene = bpy.context.scene
scene.frame_set(80)
scene.world.color = (.055,.092,.148)
cam = scene.camera
cam.location = (0, -25, 0)
cam.rotation_euler = (1.5707963, 0, 0)
cam.data.ortho_scale = 24
scene.render.resolution_x,scene.render.resolution_y = 1920,1440
scene.cycles.samples = 8
objects=bpy.data.objects
for o in list(objects):
    if o.type in ('MESH','FONT'): o.hide_render=True
    if o.type=='LIGHT':
        o.location.y-=7
        o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
        o.data.energy*=1.4

def ink(name,color):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    light=tree.nodes.new('ShaderNodeEmission')
    light.inputs[0].default_value=(*color,1)
    tree.links.new(light.outputs[0],tree.nodes.get('Material Output').inputs[0])
    return m

def caption(body,x,z,size,mat):
    bpy.ops.object.text_add(location=(x,-3,z),rotation=(1.5707963,0,0))
    txt=bpy.context.object
    txt.data.body=body
    txt.data.align_x='CENTER'
    txt.data.size=size
    txt.data.materials.append(mat)

white=ink('Legend',(.94,1.2,1.5))
accent=ink('Tag',(.32,1.3,1.14))
tags=['PV-101','WG-101','BAT-101','PS-101','WT-101','EC-101',
      'TK-101','P-101','FT-101','FV-101','EL-101','O2-101',
      'P-103','FL-101','VS-101','HX-101','P-102','CL-101',
      'GS-101','PT-101','PU-101','C-101','H2-101','GD-101']
for i,tag in enumerate(tags):
    root=objects[tag]
    x,z=(i%6-2.5)*4,(1.5-i//6)*4.45
    transform=Matrix.Rotation(.32,4,'X') @ Matrix.Rotation(-.48,4,'Z')
    pts=[transform @ child.matrix_local @ Vector(p) for child in root.children for p in child.bound_box]
    lo=Vector(min(v[j] for v in pts) for j in range(3))
    hi=Vector(max(v[j] for v in pts) for j in range(3))
    scale=min(3.32/(hi.x-lo.x),3.03/(hi.z-lo.z))
    placement=Matrix.Translation((x,0,z+.4)) @ Matrix.Scale(scale,4) @ Matrix.Translation(-(hi+lo)/2) @ transform
    for original in root.children:
        obj=original.copy()
        obj.animation_data_clear()
        obj.parent=None
        obj.hide_render=False
        obj.matrix_world=placement @ original.matrix_local
        scene.collection.objects.link(obj)
    caption(tag,x,z-1.56,.215,accent)
    caption(root['equipment'],x,z-1.89,min(.253,6.5/len(root['equipment'])),white)

scene.render.filepath=str(Path(__file__).with_name('equipment.png'))
bpy.ops.render.render(write_still=True)
