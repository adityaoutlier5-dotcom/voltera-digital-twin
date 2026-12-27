"""Run with Blender 4.5: blender -b -t 4 -P blender/build.py"""
import ast
import json
import re
from math import pi, sin, cos
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix

out = Path(__file__).resolve().parent
src = out.parent / "frontend/src"
catalog = (src / "plantCatalog.ts").read_text(encoding="utf8")
network = (src / "ProcessNetwork.tsx").read_text(encoding="utf8")
assets = re.findall(r"id:'([^']+)',name:'([^']+)',type:'(\w+)',pos:(\[.*?\]),service:'(\w+)'", catalog)
assert len(assets) == 24
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
# Model in the catalog's Y-up axes, convert to Blender Z-up once.
basis = Matrix.Rotation(pi/2, 4, 'X')
steel, dark, white, blue, brass, red = 'Steel','Graphite','Ceramic','Marine','Copper','Signal'
palette = {steel:'abbecb',dark:'203345',white:'edf4f5',blue:'176390',brass:'db8841',
           red:'ef4833','Water':'14aece','Hydrogen':'91c937','Oxygen':'ff923c',
           'Utilities':'937ada','Deck':'536779','Glass':'073445','Stripe':'ffbd32','PV':'143672','Cell':'244b95','Seal':'172335'}
materials = {}
for name, h in palette.items():
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    m.diffuse_color = p.inputs['Base Color'].default_value = [pow(int(h[i:i+2],16)/255,2.2) for i in (0,2,4)]+[1]
    p.inputs['Metallic'].default_value = .76 if name in (steel,brass) else .24
    p.inputs['Roughness'].default_value = .28 if name != 'Deck' else .56
    materials[name] = m

def group(name, pos):
    global root, bm, slots
    root = bpy.data.objects.new(name,None)
    scene.collection.objects.link(root)
    root.location = basis @ Vector(pos)
    root.empty_display_size = .12
    bm, slots = bmesh.new(), []

def finish(name='Body', offset=(0,0,0)):
    global bm, slots
    mesh = bpy.data.meshes.new(root.name+' '+name)
    bm.transform(basis)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    for mat in slots:
        mesh.materials.append(materials[mat])
    obj = bpy.data.objects.new(mesh.name, mesh)
    scene.collection.objects.link(obj)
    obj.parent = root
    obj.location = basis @ Vector(offset)
    obj['part'] = name
    bm, slots = bmesh.new(), []

    return obj

def shape(op, mat, pos, scale, axis, angle=0, tilt=0, **kwargs):
    if mat not in slots:
        slots.append(mat)
    rot = Matrix.Rotation(pi/2,4,'Y') if axis=='x' else Matrix.Rotation(-pi/2,4,'X') if axis=='y' else Matrix.Identity(4)
    matrix = Matrix.Translation(pos) @ Matrix.Rotation(angle,4,'Y') @ Matrix.Rotation(tilt,4,'X') @ rot @ Matrix.Diagonal((*scale,1))
    verts = op(bm, matrix=matrix, **kwargs)['verts']
    for f in {f for v in verts for f in v.link_faces}:
        f.material_index = slots.index(mat)
        f.smooth = op != bmesh.ops.create_cube and (op == bmesh.ops.create_uvsphere or abs(f.normal.dot(rot.col[2].xyz))<.1)
    if op == bmesh.ops.create_cube and min(scale)>.075:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm,geom=edges,offset=.014,segments=2,affect='EDGES')

def box(m,x,y,z,w,h,d,angle=0):
    shape(bmesh.ops.create_cube,m,(x,y,z),(w,h,d),'z',angle,size=1)

def cyl(m,x,y,z,r,h,axis='y',n=32):
    shape(bmesh.ops.create_cone,m,(x,y,z),(1,1,1),axis,segments=n,radius1=r,radius2=r,depth=h,cap_ends=True)

def dome(m,x,y,z,r,h):
    shape(bmesh.ops.create_uvsphere,m,(x,y,z),(r,h,r),'z',u_segments=40,v_segments=20,radius=1)

def pipe(m,a,b,r=.064):
    delta = Vector(b)-Vector(a)
    i = max(range(3),key=lambda i:abs(delta[i]))
    assert abs(abs(delta[i])-delta.length)<.001
    cyl(m,*((Vector(a)+Vector(b))*.5),r,delta.length,'xyz'[i],20)

def flange(x,y,r):
    cyl(steel,x,y,0,r,.084,'x')
    for i in range(8):
        t = i*pi/4
        cyl(dark,x,y+.8*r*cos(t),.8*r*sin(t),.021,.115,'x',6)

def screen(x,y,z,w):
    box(dark,x,y,z,w,.24,.09)
    box('Glass',x,y,z+.05,w*.87,.16,.02)
    for i in range(3):
        box('Water',x-.28*w+i*.08,y,z+.065,.046,.055,.01)

for tag,title,k,pos,s in assets:
    group(tag,ast.literal_eval(pos))
    root['equipment'] = title
    if k not in ('valve','meter','detector','vent'):
        w,d = (2.94,1.72) if k=='stack' else (2.22,1.24) if k in ('storage','exchanger') else (1.82,1.34)
        if tag=='P-102': w=1.55
        if k=='solar': w,d=2.8,1.35
        if k=='battery': w,d=1.46,1.08
        if k=='filter': w,d=.97,1.05
        if k=='wind': w,d=1.24,1.24
        box(dark,0,.075,0,w,.15,d)
        for j in (-1,1):
            box(steel,0,.164,j*(d/2-.09),w,.046,.12)
            for x in (-1,1):
                cyl(steel,x*(w/2-.09),.2,j*(d/2-.09),.043,.04,'y',6)
        box(s,0,.08,d/2,w*.67,.035,.012)
        for side in (-1,1):
            x=side*(w/2-.115)
            box(steel,x,.08,d/2+.006,.15,.098,.014)
            box(dark,x,.08,d/2+.014,.104,.06,.008)
            for dz in (-1,1):
                cyl(dark,x,.196,dz*(d/2-.09),.069,.018)
                cyl(steel,x,.219,dz*(d/2-.09),.032,.038,'y',6)
        finish('Skid')
    if k in ('treatment','tank','storage','purifier','separator'):
        h = dict(tank=2,storage=3.2,separator=2.5,purifier=2.35,treatment=1.7)[k]
        span = .57 if k=='storage' else .48 if k in ('purifier','treatment') else 0
        r = .42 if span else .48
        for x in ([-span,span] if span else [0]):
            cyl(white if k in ('storage','treatment') else steel,x,h/2+.3,0,r,h)
            finish('Shell')
            if k=='separator':
                for i in range(13):
                    off=(i-6)*.058
                    length=2*(.415**2-off**2)**.5
                    box(steel,x+off,2.32,0,.014,.09,length)
                    box(steel,x,2.38,off,length,.04,.014)
                cyl(brass,x,2.28,0,.43,.026)
                cyl(steel,x,1.44,0,.058,1.58)
                finish('Mist eliminator')
            if k in ('treatment','purifier'):
                cyl(brass if k=='purifier' else blue,x,h*.5+.3,0,.302,h-.46)
                for i in range(24):
                    a=i*pi/12
                    box(white,x+.306*sin(a),h*.5+.3,.306*cos(a),.032,h-.52,.042,a)
                for y in (.52,h+.08): cyl(dark,x,y,0,.347,.052)
                finish('Dryer bed' if k=='purifier' else 'Filter media')
            if k=='storage':
                cyl(steel,x,3.94,0,.089,.25)
                cyl(brass,x,4.08,0,.114,.05)
                cyl(steel,x,4.13,0,.043,.074)
                box(red,x,4.17,0,.26,.034,.055)
                finish('Manifold valve')
            if k=='tank':
                for i in range(21):
                    box(white,-.386,.3+i*.10,.526,.078 if i%5==0 else .041,.009,.018)
                finish('Level scale')
            for y in (.3,h+.3):
                dome(steel,x,y,0,r,.205)
                cyl(dark,x,y,0,r+.014,.047)
            for y in (.48,h+.06):
                cyl(s,x,y,0,r+.012,.105)
                cyl(steel,x,y-.08,0,r+.016,.026)
            cyl(steel,x,h+.56,0,.071,.24)
            cyl(dark,x,h+.55,0,.149,.045)
            for i in range(4):
                cyl(dark,x+.29*cos(i*pi/2),.25,.29*sin(i*pi/2),.05,.23)
            box(dark,x,h*.5,r,.38,.19,.048)
            box(s,x,h*.5,r+.026,.29,.035,.01)
            # Vertical sight tube and flanged sample taps
            for y in (.65,h-.13):
                cyl(steel,x-.31,y,.33,.036,.33,'z')
                cyl(brass,x-.31,y,.496,.053,.07)
            cyl(dark,x-.31,(h+.52)/2,.496,.027,h-.78)
            for y in (.3,h+.3):
                for i in range(12):
                    a=i*pi/6
                    cyl(steel,x+(r+.008)*sin(a),y+.021,(r+.008)*cos(a),.017,.027,'y',6)
            cyl(steel,x+.26,h*.72,.33,.032,.3,'z')
            finish('Fittings')
            cyl(dark,x+.26,h*.72+.18,.46,.134,.078,'z')
            cyl(white,x+.26,h*.72+.18,.503,.113,.014,'z')
            for i in range(13):
                a=(i-6)*pi/8
                cyl(dark,x+.26+.094*sin(a),h*.72+.18+.094*cos(a),.512,.007,.005,'z',8)
            finish('Dial')
            box(red,0,.035,0,.012,.11,.006)
            finish('Needle',(x+.26,h*.72+.18,.515))
        if span:
            y = 3.85 if k=='storage' else h+.58
            cyl(steel,0,y,0,.067,span*2+.14,'x')
            for x in (-span,span):
                cyl(steel,x,y-.09,0,.065,.27)
            if k=='storage':
                for x in (-1.04,1.04): box(dark,x,1.56,.47,.07,2.8,.07)
                for y in (.54,2.64): box(dark,0,y,.47,2.14,.09,.07)
            else:
                box(blue,0,1,.58,.7,.64,.14)
                screen(0,1.12,.684,.52)
                cyl(steel,0,.45,.7,.06,1.23,'x')
                for x in (-span,span): cyl(steel,x,.45,.47,.06,.5,'z')
        elif k=='tank':
            box(dark,-.31,1.3,.47,.1,2.08,.04)
            finish('Gauge backing')
            # Entry from the front, clear of the front-facing level glass.
            for x in (-1.14,-.59):
                for z in (-.37,.36):
                    box(dark,x,1.13,z,.055,2.22,.055)
                    box(steel,x,.018 if x<-1 else .17,z,.145,.036,.145)
                    box('Stripe',x,2.68,z,.041,1.04,.041)
                for y in (2.18,2.66,3.18):
                    box(dark if y<2.2 else 'Stripe',x,y,0,.053,.055,.78)
            for y in (2.18,2.66,3.18):
                box('Stripe',-.865,y,-.37,.59,.052,.048)
            for z in (-.36,0,.36): box(dark,-.865,2.18,z,.6,.082,.05)
            for i in range(15): box(steel,-1.145+.04*i,2.24,0,.024,.04,.75)
            finish('Grated landing')
            for x in (-1.14,-.59):
                box(steel,x,1.6,.58,.05,3.16,.052)
                box('Stripe',x,3.18,.47,.05,.05,.27)
                box(dark,x,.018 if x<-1 else .17,.58,.145,.036,.145)
                for y in (.42,1.26,2.1):
                    box(steel,x,y,.47,.043,.046,.24)
                    cyl(brass,x,y,.615,.021,.024,'z',6)
            for i in range(8):
                y=.355+i*.27
                box('Stripe',-.865,y,.58,.55,.04,.085)
                for z in (.56,.6): box(dark,-.865,y+.022,z,.48,.006,.01)
        else:
            cyl(steel,0,3,0,.073,.24)
    elif k=='stack':
        for z in (-.69,.69):
            for x in (-1.23,1.23):
                cyl(brass,x,.607,z,.055,.126)
            box(steel,0,.56,z,2.73,.057,.11)
        box(dark,0,.355,0,2.86,.37,1.55)
        finish('Frame')
        for i in range(39):
            x=(i-19)*.064
            box(steel if i%5 else brass,x,1.18,0,.047,1.14,1.08)
            box('Seal',x+.028,1.18,0,.009,1.114,1.056)
        finish('Cell pack')
        for x in (-1.28,1.28):
            box(brass,x,1.18,0,.035,1.12,1.04)
            for j in range(14):
                box(dark,x*1.015,.715+j*.071,0,.009,.026,.913)
        finish('Current collectors')
        for x in (-1.33,1.33):
            box(blue,x,1.18,0,.16,1.34,1.32)
            box(brass,x,1.94,0,.11,.25,.31)
            cyl(dark,x,2.07,0,.061,.055)
            for j in range(6): cyl(steel,x,.68+j*.2,.674,.032,.042,'z',6)
        finish('End plates')
        for y in (.62,1.72):
            for z in (-.59,.59):
                cyl(steel,0,y,z,.039,2.96,'x')
                for x in (-1.44,1.44): cyl(dark,x,y,z,.076,.08,'x',6)
        for z in (-.69,.69): cyl(s,0,.77,z,.055,2.69,'x')
        screen(.57,1.28,.57,.66)
    elif k in ('pump','compressor'):
        box(steel,0,.28,0,1.45,.21,.85)
        cyl(blue,.25,.65,0,.304,.97,'x')
        for i in range(14): cyl(blue,-.16+i*.063,.65,0,.34,.029,'x')
        for x in (-.24,.73): cyl(dark,x,.65,0,.345,.08,'x')
        cyl(blue,-.5,.65,0,.386,.38,'x')
        flange(-.765,.65,.26)
        cyl(blue,-.55,1.08,0,.11,.43)
        cyl(dark,-.55,1.24,0,.17,.06)
        box(blue,.28,1,0,.39,.19,.3)
        box(dark,.28,1,.154,.33,.163,.012)
        for y in (.406,.89):
            cyl(s,-.48,y,.272,.037,.11,'x',12)
        for j in range(12):
            a=j*pi/6
            cyl(steel,-.704,.65+.313*cos(a),.313*sin(a),.026,.066,'x',6)
        for i in range(6):
            cyl(steel,.16+.05*i,1.105,0,.016,.035)
        cyl(steel,-.75,.65,0,.104,.23,'x')
        finish('Motor')
        if k=='pump':
            cyl(brass,0,0,0,.27,.032,'x')
            cyl(steel,-.04,0,0,.076,.113,'x')
            for i in range(9):
                a=i*2*pi/9
                shape(bmesh.ops.create_cube,brass,(-.052,.158*cos(a),.158*sin(a)),(.074,.197,.028),'z',size=1,tilt=a+.42)
            finish('Impeller',(-.533,.65,0))
        cyl(steel,0,.65,0,.058,1.39,'x')
        for x in (-.29,.6): cyl(brass,x,.65,0,.094,.124,'x')
        finish('Drive shaft')
        for i in range(8):
            a=i*pi/4
            shape(bmesh.ops.create_cube,steel,(0,.15*cos(a),.15*sin(a)),(.028,.23,.061),'z',size=1,tilt=a)
        cyl(steel,0,0,0,.091,.063,'x')
        finish('Rotor',(.797,.65,0))
        if k=='compressor':
            for x in (-.5,.5):
                cyl(steel,0,0,0,.17,.16)
                for y in (-.05,.05): cyl(brass,0,y,0,.174,.021)
                cyl(dark,0,-.195,0,.044,.26)
                finish('Piston',(x,1.32,-.28))
                cyl(steel,x,1.32,-.28,.21,.81)
                for i in range(9): cyl(dark,x,1.1+.06*i,-.28,.242,.026)
                cyl(blue,x,1.69,-.28,.24,.115)
                cyl(brass,x,1.763,-.28,.087,.09)
                for j in range(6):
                    a=j*pi/3
                    cyl(steel,x+.179*sin(a),1.758,-.28+.179*cos(a),.021,.043,'y',6)
                finish('Compression heads')
            cyl(steel,0,1.8,-.28,.07,1.07,'x')
            finish('Discharge manifold')
    elif k=='exchanger':
        for i in range(-3,4):
            for j in range(-3,4):
                if i*i+j*j<=10: cyl(brass,0,1+i*.097,j*.097,.031,2.04,'x',12)
        finish('Tube bundle')
        for x in (-.55,0,.55): cyl(steel,x,1,0,.392,.023,'x')
        finish('Tube supports')
        cyl(steel,0,1,0,.43,1.99,'x')
        for j in (-1,1):
            flange(j*.92,1,.51)
            box(dark,j*.57,.43,0,.18,.52,.78)
            cyl(steel,j*.6,1.59,0,.108,.46)
            cyl(s,j*.6,1.75,0,.173,.065)
            cyl(dark,j*.64,1,0,.45,.056,'x')
    elif k=='cooler':
        box(steel,0,.89,0,1.78,1.42,1.16)
        for i in range(13): box(dark,0,.32+i*.095,.59,1.65,.052,.048)
        for j in (-1,1):
            cyl(brass,j*.796,.89,.632,.046,1.23)
        for i in range(13): cyl(steel,0,.32+i*.095,.614,.022,1.6,'x',12)
        finish('Radiator')
        for x in (-.45,.45):
            cyl(dark,x,1.61,0,.39,.05)
            finish('Fan shroud')
            for i in range(7):
                a=i*2*pi/7
                box(steel,.18*cos(a),0,-.18*sin(a),.3,.035,.094,a+.38)
            cyl(blue,0,0,0,.094,.09)
            finish('Fan',(x,1.66,0))
            for j in range(8):
                box(steel,x,1.724,0,.776,.012,.012,j*pi/8)
            for r in (.17,.29,.39):
                for j in range(32):
                    a=j*pi/16
                    box(dark,x+r*sin(a),1.728,r*cos(a),r*.205,.016,.014,a)
            finish('Fan guard')
    elif k=='cabinet':
        box(dark,0,1,0,1.44,1.7,.74)
        finish('Chassis')
        for j in range(3):
            y=.5+j*.439
            box(blue,0,y,0,1.15,.304,.53)
            for i in range(18):
                box(steel,-.47+i*.055,y,.266,.021,.24,.105)
        for x in (-.622,.622): box(brass,x,.991,0,.055,1.56,.12)
        finish('Rectifier modules')
        for x in (-.35,.35):
            box(white,x,1,.38,.675,1.62,.048)
            for i in range(7): box(dark,x,.32+i*.054,.41,.5,.021,.018)
            box(dark,x+.23,1,.425,.04,.22,.05)
        screen(-.35,1.4,.446,.46)
        for i,m in enumerate((red,'Stripe',s)): cyl(m,.2+i*.15,1.4,.43,.045,.05,'z')
    elif k=='solar':
        for x in (-1,1):
            box(steel,x,.62,0,.08,.97,.08)
            box(dark,x,.22,0,.26,.09,.41)
        box(blue,0,.53,0,.74,.5,.36)
        screen(0,.54,.19,.54)
        for x in (-.275,.275):
            cyl(steel,x,.36,.193,.029,.04,'z',6)
            cyl(steel,x,.684,.193,.029,.04,'z',6)
        finish('Combiner')
        pitch=.49
        def panel(m,x,y,z,w,h,d):
            shape(bmesh.ops.create_cube,m,(x,1.12+y*cos(pitch)-z*sin(pitch),y*sin(pitch)+z*cos(pitch)),(w,h,d),'z',tilt=pitch,size=1)
        panel(steel,0,0,0,2.79,.084,1.55)
        panel(dark,0,.045,0,2.75,.018,1.51)
        finish('Rack')
        for i in range(12):
            for j in range(6):
                x,z=(i-5.5)*.226,(j-2.5)*.246
                panel('Cell' if i%2 else 'PV',x,.062,z,.216,.019,.235)
                for a in (-.046,.046): panel(steel,x+a,.073,z,.004,.004,.228)
        finish('Solar cells')
    elif k=='wind':
        cyl(white,0,1.73,0,.121,3.15)
        for y in (.23,.45,3.08): cyl(dark,0,y,0,.158,.064)
        for i in range(12):
            a=i*pi/6
            cyl(steel,.227*cos(a),.23,.227*sin(a),.035,.09,'y',6)
        cyl(steel,0,.19,0,.31,.06)
        finish('Tower')
        box(white,0,3.28,-.13,.44,.42,.86)
        cyl(steel,0,3.28,.29,.143,.39,'z')
        for i in range(6): box(dark,.224,3.28,-.45+i*.055,.012,.18,.024)
        finish('Nacelle')
        cyl(brass,0,3.28,-.091,.162,.346,'z')
        cyl(steel,0,3.28,.149,.056,.59,'z')
        for i in range(12):
            a=i*pi/6
            cyl(dark,.163*sin(a),3.28+.163*cos(a),-.091,.015,.32,'z',10)
        finish('Generator')
        for i in range(3):
            a=i*2*pi/3
            # Tapered blades with coloured tips, in the rotor plane.
            for start,end,width,m in ((.11,.36,.14,steel),(.36,.86,.17,white),(.86,1.22,.121,white),(1.22,1.4,.085,'Stripe')):
                mid=(start+end)/2
                matrix=Matrix.Rotation(a,4,'Z') @ Matrix.Translation((0,mid,0)) @ Matrix.Rotation(.22,4,'Y') @ Matrix.Diagonal((width,end-start,.053,1))
                verts=bmesh.ops.create_cube(bm,size=1,matrix=matrix)['verts']
                if m not in slots: slots.append(m)
                for v in verts:
                    for face in v.link_faces: face.material_index=slots.index(m)
        dome(white,0,0,0,.2,.2)
        finish('Turbine',(0,3.28,.49))
    elif k=='battery':
        box(dark,0,.93,0,1.32,1.54,.86)
        for x in (-.65,.65): box(white,x,.95,0,.07,1.56,.92)
        box(white,0,1.73,0,1.39,.09,.94)
        finish('Enclosure')
        for i in range(6):
            y=.335+i*.183
            box(steel,0,y,.425,1.17,.153,.13)
            for x in (-.44,.44): box(dark,x,y,.504,.093,.048,.05)
            for j in range(8): box(dark,(j-3.5)*.07,y,.494,.035,.079,.018)
        for x in (-.58,.58): box(brass,x,.81,.524,.032,1.09,.032)
        finish('Modules')
        for i in range(6):
            for j in range(8):
                x=(j-3.5)*.134
                y=.335+i*.183
                box(blue,x,y,0,.122,.143,.612)
                cyl(brass,x,y,.323,.029,.042,'z',12)
        finish('Cells')
        screen(0,1.51,.47,.62)
    elif k=='filter':
        cyl(steel,0,.26,0,.26,.18)
        cyl(blue,0,.65,0,.117,1.01,'x')
        cyl(steel,0,.65,0,.316,.24)
        for x in (-.42,.42): flange(x,.65,.18)
        for y in (.79,1.64):
            cyl(dark,0,y,0,.35,.064)
            for i in range(8):
                a=i*pi/4
                cyl(steel,.31*cos(a),y+.034,.31*sin(a),.025,.065,'y',6)
        dome(steel,0,1.67,0,.29,.12)
        finish('Housing')
        cyl(white,0,1.21,0,.235,.8)
        for i in range(32):
            a=i*pi/16
            box('Water',.246*sin(a),1.21,.246*cos(a),.022,.78,.064,a)
        finish('Cartridge')
        for x in (-.29,.29): cyl(steel,x,1.2,0,.025,.82)
        screen(0,.65,.318,.37)
    elif tag=='EC-101':
        cyl(steel,0,0,0,.11,.49)
        for y in (-.24,.24): cyl(dark,0,y,0,.156,.063)
        finish('Sample tee')
        for y in (-.027,.027): cyl(brass,.123,y,0,.015,.245,'x')
        cyl(steel,.21,0,0,.057,.175,'x')
        finish('Probe')
        box(blue,.45,0,0,.46,.4,.23)
        screen(.45,0,.132,.4)
    elif k in ('valve','meter'):
        cyl(steel,0,0,0,.115,.59,'x')
        for x in (-.3,.3): flange(x,0,.18)
        cyl(brass,0,.22,0,.05,.42)
        for y in (.173,.306): cyl(steel,0,y,0,.079,.042,'y',6)
        finish('Spool')
        if k=='meter':
            if tag=='FT-101':
                cyl(brass,0,0,0,.024,.18,'x')
                for i in range(6):
                    a=i*pi/3
                    shape(bmesh.ops.create_cube,steel,(0,.055*cos(a),.055*sin(a)),(.1,.072,.015),'z',size=1,tilt=a)
                finish('Flow rotor')
            else:
                cyl(brass,0,.136,0,.084,.068)
                cyl(steel,0,.179,0,.094,.017)
                finish('Diaphragm')
            box(blue,0,.48,-.022,.44,.291,.123)
            screen(0,.48,.042,.4)
        else:
            dome(blue,0,0,0,.18,.17)
            cyl(blue,0,.138,0,.121,.09)
            cyl(steel,0,.195,0,.133,.029)
            finish('Valve')
            cyl(brass,0,0,0,.119,.054,'x')
            cyl(steel,0,.131,0,.025,.174)
            finish('Gate')
            box('Stripe',.17,.456,0,.08,.018,.04)
            for i in range(24):
                a=i*pi/12
                box(red,.21*sin(a),.43,.21*cos(a),.064,.038,.038,a)
            for a in (0,pi/2): box(red,0,.43,0,.41,.03,.025,a)
            finish('Wheel')
    elif k=='vent':
        cyl(steel,0,1.69,0,.099,3.38)
        finish('Riser')
        for x in (-.17,.17):
            for z in (-.17,.17): cyl(steel,x,.152,z,.029,.063,'y',6)
        for y in (.3,1.1,2.1):
            box(dark,0,y,-.16,.089,.066,.208)
        box(steel,0,1.104,-.26,.072,2.192,.062)
        finish('Support')
        for y in (.42,2.98):
            cyl(dark,0,y,0,.163,.055)
            for i in range(8):
                a=i*pi/4
                cyl(steel,.138*sin(a),y,.138*cos(a),.018,.09,'y',6)
        cyl(steel,.18,3.32,0,.101,.44,'x')
        for y in (.18,1.6,3.14): cyl(s,0,y,0,.14,.09)
        box(dark,0,.06,0,.5,.12,.5)
    elif k=='detector':
        cyl(steel,0,.9,0,.044,1.8)
        box(dark,0,.08,0,.42,.16,.42)
        box('Stripe',0,1.8,0,.42,.4,.18)
        screen(0,1.8,.12,.34)
        for i in range(6): cyl(steel,0,1.39+i*.031,0,.084,.014)
        finish('Detector')
        for j in range(12):
            a=j*pi/6
            cyl(steel,.062*cos(a),1.342,.062*sin(a),.008,.143,'y',8)
        cyl(dark,0,1.324,0,.065,.072)
        finish('Sensor head')
        cyl(s,0,2.09,0,.085,.18)
        finish('Beacon')
    if bm.verts:
        finish(dict(treatment='Water manifold',tank='Service ladder',storage='Restraint frame',
                    separator='Outlet',purifier='Dryer manifold',stack='Tie rods',exchanger='Shell and saddles',
                    cabinet='Door panel',battery='Display',filter='Display',meter='Transmitter',
                    vent='Terminal elbow').get(k,'Housing'))

group('Network',(0,0,0))
for s,points in re.findall(r"service:'(\w+)',(?:(?:inlet|returning):true,)?points:(\[\[.*?\]\])",network):
    path = ast.literal_eval(points)
    for a,b in zip(path,path[1:]):
        pipe(s,a,b)
        dome(s,*b,.065,.065)
        if (Vector(b)-Vector(a)).length > .8:
            for t,m in ((.46,steel),(.49,dark),(.52,steel)):
                u,v = Vector(a),Vector(b)
                gap = (v-u).normalized()*.022
                mid = u.lerp(v,t)
                pipe(m,mid-gap,mid+gap,.091)
    finish(s)

for points in re.findall(r"metric:'\w+',points:(\[\[.*?\]\])",network)+re.findall(r"const cable:Vec\[\]=(.*?);",network):
    path=ast.literal_eval(points)
    for a,b in zip(path,path[1:]): pipe(dark,a,b,.059)
    finish('Cable')
group('Platform',(0,0,0))
box('Deck',0,-.125,-.78,17,.24,11.2)
for j in (-1,1):
    box('Stripe',0,0,-.78+j*5.36,16.55,.009,.045)
    box('Stripe',j*8.25,0,-.78,.045,.009,10.72)
for i in range(-8,9): box(dark,i,-.004,-.78,.012,.006,11.2)
for i in range(-6,5): box(dark,0,-.004,i,16.98,.006,.012)
finish()
group('Infrastructure',(0,0,0))
# Metering station facing the service aisle, fed by the common H2 header.
pipe('Hydrogen',(6.7,3.85,0),(6.7,3.85,1.1),.046)
pipe('Hydrogen',(6.7,3.85,1.1),(6.7,1.15,1.1),.046)
pipe('Hydrogen',(6.7,1.15,1.1),(6.7,1.15,2.74),.046)
for y in (1.15,3.85): dome('Hydrogen',6.7,y,1.1,.05,.05)
finish('Delivery pipe')
for z in (1.35,1.84,2.36):
    cyl(steel,6.7,1.15,z,.095,.065,'z')
    box(dark,6.7,.54,z,.072,1.08,.072)
    box(steel,6.7,.025,z,.23,.05,.17)
cyl(blue,6.7,1.15,1.6,.116,.31,'z')
cyl(brass,6.7,1.32,1.6,.032,.19)
box(red,6.7,1.42,1.6,.32,.038,.043)
box(dark,6.7,.09,2.88,1.22,.18,.75)
box(white,6.7,.89,2.88,1.02,1.42,.55)
box(blue,6.7,1.59,2.88,1.14,.095,.63)
screen(6.7,1.26,3.19,.69)
for x in (6.44,6.96):
    cyl(dark,x,.83,3.175,.125,.07,'z')
    cyl(steel,x,.83,3.23,.09,.08,'z')
    cyl('Seal',x,.83,3.276,.058,.016,'z')
for i in range(5): box(dark,6.7,.32+.053*i,3.16,.72,.022,.024)
finish('Delivery station')
for x in (5.89,7.51,-7.62,-6.12):
    cyl(dark,x,.04,3.56,.151,.08)
    cyl('Stripe',x,.49,3.56,.081,.89)
    for y in (.61,.8): cyl(dark,x,y,3.56,.083,.098)
    dome('Stripe',x,.94,3.56,.081,.058)
finish('Aisle bollards')
# Slotted surface channels and grated trench covers.
for x in (-5.6,0,5.6):
    box(dark,x,.009,4.02,5.54,.015,.21)
    for i in range(86): box(steel,x-2.72+i*.064,.02,4.02,.027,.012,.195)
finish('Drainage grilles')
bpy.ops.export_scene.gltf(filepath=str(src/'assets/voltera.glb'),export_extras=True,export_yup=True)

# Offline playback is isolated from the web export.
samples = json.loads((out/'batch.json').read_text())
scene.render.fps = 24
scene.frame_end = len(samples)
for frame,label in [(1,'Start'),(31,'Steady load'),(151,'Ramp down'),(181,'Idle')]:
    scene.timeline_markers.new(label,frame=frame)

def part(tag,name):
    return next(o for o in bpy.data.objects[tag].children if o['part']==name)

tank = part('TK-101','Shell')
tank.hide_render = True
tank.hide_set(True)
group('Simulation replay',(0,0,0))
cyl('Water',0,.5,0,.466,1)
water = finish('Inventory',(-6,.3,1.7))
wheel = part('FV-101','Wheel')
drives = [(part('P-101','Rotor'),0,1,.12),(part('P-102','Rotor'),0,2,.5),
          (part('C-101','Rotor'),0,3,12)]
drives.extend((o,2,2,.5) for o in bpy.data.objects['CL-101'].children if o['part']=='Fan')
drives.append((part('P-103','Rotor'),0,11,.12))
drives.append((part('WG-101','Turbine'),1,12,.55))
box('Hydrogen',.5,0,0,1,.044,.019)
charge=finish('Stored energy',(3.31,1.34,3.79))
for tag,col,rate in [('P-101',1,.12),('P-102',2,.5),('P-103',11,.12)]:
    drives.append((part(tag,'Impeller'),0,col,rate))
drives.append((part('FT-101','Flow rotor'),0,6,1.1))
pistons=[o for o in bpy.data.objects['C-101'].children if o['part']=='Piston']
gate=part('FV-101','Gate')
needles = []
for tag,_,kind,_,_ in assets:
    column,maximum = {'storage':(9,400),'tank':(0,100),'treatment':(5,200)}.get(kind,(10,40))
    needles.extend((o,column,maximum) for o in bpy.data.objects[tag].children if o['part']=='Needle')
box('Hydrogen',.5,0,0,1,.055,.025)
current = finish('Current',(-2.9,.4,.79))
for i,row in enumerate(samples,1):
    charge.scale.x = row[13]/row[14]
    charge.keyframe_insert('scale',index=0,frame=i)
    current.scale.x = 2.6*row[7]/500
    current.keyframe_insert('scale',index=0,frame=i)
    for needle,col,limit in needles:
        needle.rotation_euler.y = (min(1,row[col]/limit)-.5)*1.5*pi
        needle.keyframe_insert('rotation_euler',index=1,frame=i)
    water.scale.z = row[0]*.02
    water.keyframe_insert('scale',index=2,frame=i)
    wheel.rotation_euler.z = row[4]*pi/50
    wheel.keyframe_insert('rotation_euler',index=2,frame=i)
    for obj,axis,column,scale in drives:
        obj.rotation_euler[axis] += row[column]*scale/24
        obj.keyframe_insert('rotation_euler',index=axis,frame=i)
    for piston in pistons:
        piston.location.z=1.32+(.16 if piston.location.x>0 else -.16)*sin(part('C-101','Rotor').rotation_euler.x)
        piston.keyframe_insert('location',index=2,frame=i)
    gate.location.z=row[4]*.0023
    gate.keyframe_insert('location',index=2,frame=i)

# Moving markers follow each polyline by distance, with no movement at zero flow.
for index,(s,mode,points) in enumerate(re.findall(r"service:'(\w+)',(?:(inlet|returning):true,)?points:(\[\[.*?\]\])",network)):
    path = list(map(Vector,ast.literal_eval(points)))
    steps = [(a,b,(b-a).length) for a,b in zip(path,path[1:])]
    length = sum(d for _,_,d in steps)
    col = dict(Water=5 if mode=="inlet" else 11 if mode=="returning" else 1,Hydrogen=3,Oxygen=3,Utilities=2)[s]
    dome(white,0,0,0,.095,.095)
    marker = finish('Flow '+str(index))
    travel=0
    for i,row in enumerate(samples,1):
        travel += min(.085,row[col]*.14)
        left = travel%length
        for a,b,d in steps:
            if left<=d:
                marker.location=basis @ a.lerp(b,left/d)
                marker.keyframe_insert('location',frame=i)
                break
            left-=d
        marker.scale = (1 if row[col] else 0,)*3
        marker.keyframe_insert('scale',frame=i)

scene.frame_set(80)
def aim(obj):
    obj.rotation_euler = (Vector((0,.72,1.32))-obj.location).to_track_quat('-Z','Y').to_euler()

bpy.ops.object.camera_add(location=(9,-23,15))
cam = scene.camera = bpy.context.object
aim(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 22.8
for tag,title,k,pos,s in assets:
    if k in ('meter','valve','vent','detector'): continue
    x,y,z=ast.literal_eval(pos)
    depth = .88 if k=='stack' else .65 if k in ('exchanger','storage') else .69
    depth = dict(filter=.54,battery=.56,wind=.64).get(k,depth)
    bpy.ops.object.text_add(location=(x,-z-depth,.084),rotation=(pi/2,0,0))
    label = bpy.context.object
    label.name = tag+' ID'
    label.data.body = tag
    label.data.align_x='CENTER'
    label.data.align_y='CENTER'
    label.data.size=.14
    label.data.extrude=.002
    label.data.materials.append(materials[white])
for loc,power in [((-5,-5,12),2200),((4,9,9),1900),((9,-4,6),850)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    light = bpy.context.object
    light.data.energy = power
    light.data.size = 8
    aim(light)
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.19,.23,.3)
scene.render.engine='CYCLES'
scene.cycles.samples=8
scene.cycles.use_denoising=True
scene.render.resolution_x=1440
scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.render.filepath='//preview.png'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.overlay.show_overlays=False
        area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.object.select_all(action='DESELECT')
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Voltera.blend'),compress=True)
scene.frame_set(80)
bpy.ops.render.render(write_still=True)
