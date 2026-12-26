"""Render four complete, independently rotatable snowballs (Blender 5, Cycles).
blender -b --factory-startup -t 6 -P snow.py -- OUTPUT_DIRECTORY [preview]
From OUTPUT_DIRECTORY, for each n=0..3:
cwebp -q 93 -m 6 "$n-00.png" -o "snow-roll-$n.webp"
"""
import bpy, sys, os, random
from mathutils import noise
from math import pi, sin, cos, sqrt
from mathutils import Vector
args = sys.argv[sys.argv.index('--')+1:]
folder = os.path.abspath(args[0])
preview = 'preview' in args
os.makedirs(folder, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 10 if preview else 26
sc.cycles.max_bounces = 3
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 424 if preview else 512
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'Standard'
sc.world = bpy.data.worlds.new('Sky')
sc.world.color = (.25,.41,.71)
bpy.ops.object.camera_add(location=(0,0,7))
cam = sc.camera = bpy.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=2.16

def lamp(p,energy,color,diam):
    bpy.ops.object.light_add(type='AREA',location=p)
    ob=bpy.context.object
    ob.data.energy,ob.data.size,ob.data.color=energy,diam,color
    ob.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
# Symmetric studio light. The game adds a stationary sun and lower blue bounce.
lamp((0,0,5),236,(1,.96,.91),5)
for i in range(8):
    t=i*pi/4
    lamp((3*cos(t),3*sin(t),-0.7),53,(.75,.915,1),2.8)

def material(label,hexcode,fuzz=True):
    mat=bpy.data.materials.new(label)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    wire=mat.node_tree.links.new
    bs=nodes.get('Principled BSDF')
    color=tuple((int(hexcode[i:i+2],16)/255)**2.2 for i in (0,2,4))
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Roughness'].default_value=.82 if fuzz else .31
    if fuzz:
        tex=nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value=73
        tex.inputs['Detail'].default_value=2.5
        wire(nodes.new('ShaderNodeNewGeometry').outputs['Position'], tex.inputs['Vector'])
        ramp=nodes.new('ShaderNodeValToRGB')
        for e,k in zip(ramp.color_ramp.elements,[.66,1.19]):
            e.color=(*(i*k for i in color),1)
        ramp.color_ramp.elements[0].position=.24
        ramp.color_ramp.elements[1].position=.76
        wire(tex.outputs[0],ramp.inputs[0])
        wire(ramp.outputs[0],bs.inputs['Base Color'])
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.42
        bump.inputs['Distance'].default_value=.013
        wire(tex.outputs[0],bump.inputs['Height'])
        wire(bump.outputs[0],bs.inputs['Normal'])
        bs.inputs['Sheen Weight'].default_value=.15
    return mat
snow=material('Packed snow','f6fcff')
bs=snow.node_tree.nodes.get('Principled BSDF')
bs.inputs['Sheen Weight'].default_value=.18
for nd in snow.node_tree.nodes:
    if nd.type=='TEX_NOISE':
        nd.inputs['Scale'].default_value=54
        nd.inputs['Detail'].default_value=4
    if nd.type=='VALTORGB':
        nd.color_ramp.elements[0].color=(.63,.775,.95,1)
        nd.color_ramp.elements[1].color=(1.12,1.17,1.23,1)
    if nd.type=='BUMP':
        nd.inputs['Distance'].default_value=.022
        nd.inputs['Strength'].default_value=.52
tangerine=material('Tangerine','ff9222')
ginger=material('Warm fleece','ffc357')
vanilla=material('Vanilla','fff1db')
bean=material('Glass','391408',False)
mouth=material('Laugh','7d201c')
blush=material('Peach','ff705c')
spark=material('Specular','fffdf6',False)
tau=pi*2

def finish(ob,m,parent):
    ob.data.materials.append(m)
    ob.parent=parent
    for face in ob.data.polygons: face.use_smooth=True
    return ob

def mesh(name,points,faces,m,parent):
    data=bpy.data.meshes.new(name)
    data.from_pydata(points,[],faces)
    data.update()
    ob=bpy.data.objects.new(name,data)
    sc.collection.objects.link(ob)
    return finish(ob,m,parent)

def oval(p,scale,m,parent,angle=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,location=p)
    ob=bpy.context.object
    ob.scale=scale
    ob.rotation_euler.z=angle
    return finish(ob,m,parent)

def pivot(name):
    ob=bpy.data.objects.new(name,None)
    sc.collection.objects.link(ob)
    return ob

def face(n):
    toy=pivot('Snow bunny')
    toy.scale=(1.18-.13*n,)*3
    toy.location=(.018,-.048,.768+.046*n)
    for side in (-1,1):
        oval((side*.182,.395,.039),(.119,.238,.094),tangerine,toy,-side*.34)
        oval((side*.185,.411,.106),(.073,.161,.038),ginger,toy,-side*.34)
    oval((0,0,.018),(.513,.452,.24),tangerine,toy)
    oval((.063,-.095,.192),(.313,.201,.099),vanilla,toy)
    for side in (-1,1):
        x=side*.183+.058
        z=.255 if side<0 else .235
        oval((x,.059,z),(.056,.072,.039),bean,toy)
        oval((x-.014,.086,z+.035),(.019,.019,.009),spark,toy)
        oval((side*.335+.029,-.054,.194 if side<0 else .174),(.057,.031,.016),blush,toy)
        oval((side*.32,-.331,.153),(.103,.135,.085),tangerine,toy,side*.54)
    # A concave upper lip gives the same open smile as the walking character.
    verts=[]
    for j in range(33):
        u=j/16-1
        for v in (0,1):
            y=-.048+.021*u*u-v*.134*sqrt(max(0,1-u*u))
            verts.append((.077+.102*u,y,.296-.006*u*u))
    mesh('Smile',verts,[(k,k+1,k+3,k+2) for k in range(0,64,2)],mouth,toy)
    oval((.077,-.143,.296),(.066,.036,.009),blush,toy)
    # Snow caught on one ear, forehead and the little front paws.
    for x,y,z,r in [(-.26,.58,.084,.062),(-.205,.596,.08,.051),(-.3,.549,.087,.044),
                    (.135,.377,.142,.068),(.206,.36,.14,.049),(.093,.393,.139,.039),
                    (-.363,-.384,.202,.043),(.298,-.418,.223,.055)]:
        oval((x,y,z),(r,r*.77,r*.66),snow,toy)
    return toy

def snowcoat(n):
    shell=pivot('Rolled powder')
    rng=random.Random(32421)
    scale=1.18-.13*n
    def profile(t,b):
        p=Vector((cos(t)*sin(b),sin(t)*sin(b),cos(b)))
        # Packed clumps, granular dents and an irregular hollow around the face.
        lump=noise.noise(p*3.9,noise_basis='PERLIN_NEW')
        chip=noise.noise(p*12.4,noise_basis='PERLIN_NEW')
        grain=noise.noise(p*39.6,noise_basis='PERLIN_NEW')
        rad=1+.047*lump+.027*chip+.012*grain
        if p.z>.4:
            dx=(p.x-.018)/scale
            dy=(p.y+.048)/scale
            d=sqrt((dx/.48)**2+(dy/.423)**2)+.092*lump+.044*chip
            rad-=(.19-.036*n)*max(0,min(1,(1.16-d)*4.8))
        return p*rad
    rows=176
    cols=320
    v=[];f=[]
    for i in range(rows+1):
        for j in range(cols):
            v.append(profile(tau*j/cols,i*pi/rows))
            if i:
                l=i*cols+j
                h=i*cols+(j+1)%cols
                f.append((l-cols,l,h,h-cols))
    mesh('Compressed snow',v,f,snow,shell)

    # Use clusters of uneven grains instead of a pattern around the equator.
    points=[]; faces=[]
    def grain(pos,r):
        start=len(points)
        a=r*rng.uniform(.85,1.22)
        c=r*rng.uniform(.77,1.04)
        for j in range(9):
            b=pi*j/8
            for i in range(12):
                t=tau*i/12
                u=rng.uniform(.92,1.08)
                points.append(pos+Vector((a*sin(b)*cos(t),r*sin(b)*sin(t),c*cos(b)))*u)
                if j:
                    l=start+j*12+i
                    h=start+j*12+(i+1)%12
                    faces.append((l-12,l,h,h-12))
    for k in range(90+24*n):
        t=rng.random()*tau
        b=rng.uniform(.57-.053*n,1.84)
        origin=profile(t,b)
        if origin.z>.5 and abs(origin.x)<.395*scale and abs(origin.y+.05)<.345*scale: continue
        r=rng.uniform(.032,.123)
        if b>1.27: r*=.55
        grain(origin*(1-r*.48),r)
        for j in range(6):
            pos=profile(t+r*rng.uniform(-1.9,1.9), b+r*rng.uniform(-1.3,1.3))
            grain(pos,r*rng.uniform(.12,.43))
    # Little ridges packed against his chin as he burrows in.
    for x,y,z,r in [(-.25,-.412,.92,.073),(-.16,-.435,.942,.105),(-.04,-.466,.948,.082),(.06,-.482,.95,.095),(.15,-.47,.93,.068)]:
        base=Vector((x*scale,y*scale,z+.019*n))
        grain(base,r)
        for j in range(10):
            grain(base+Vector((rng.uniform(-r,r),rng.uniform(-r,r),rng.uniform(.2*r,.85*r))),rng.uniform(.011,.036))
    mesh('Loose grains',points,faces,snow,shell)
    return shell

for n in range(4):
    for ob in list(sc.objects):
        if ob.type not in {'CAMERA','LIGHT'}: bpy.data.objects.remove(ob,do_unlink=True)
    snowcoat(n)
    face(n)
    for k in range(2 if preview else 1):
        cam.location=(3,1,6) if k else (0,0,7)
        cam.rotation_euler=Vector((0,0,1)).rotation_difference(cam.location).to_euler()
        sc.render.filepath=os.path.join(folder,'%d-%02d.png'%(n,k))
        bpy.ops.render.render(write_still=True)
