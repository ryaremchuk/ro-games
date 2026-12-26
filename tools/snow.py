"""Bake the four complete Cloud Paws snow forms. Blender 5, Cycles, no external textures.
Run blender -b -t 6 -P snow.py -- OUTPUT_DIRECTORY [preview]
Then from the output directory for each n=0..3:
ffmpeg -i "$n-%02d.png" -vf tile=4x4 -frames:v 1 "$n-grid.png"
cwebp -q 89 -m 6 "$n-grid.png" -o "snow-roll-$n.webp"
"""
import bpy, sys, os, math
from math import pi, sin, cos, sqrt, exp
from mathutils import Vector
args = sys.argv[sys.argv.index('--')+1:]
folder = os.path.abspath(args[0])
preview = 'preview' in args
os.makedirs(folder, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 10
sc.cycles.max_bounces = 3
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 440 if preview else 272
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'Standard'
sc.world = bpy.data.worlds.new('Sky')
sc.world.color = (.47,.54,.65)
bpy.ops.object.camera_add(location=(0,0,7))
cam = sc.camera = bpy.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=2.095

def lamp(p,energy,color,diam):
    bpy.ops.object.light_add(type='AREA',location=p)
    ob=bpy.context.object
    ob.data.energy,ob.data.size,ob.data.color=energy,diam,color
    ob.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
lamp((-3,4,4),263,(1,.85,.69),3.7)
lamp((4,0,3),125,(.72,.88,1),4)
lamp((1,3,-2),260,(1,.92,.83),2.5)
lamp((-1,-4,1),68,(1,.75,.59),3)

lamp((0,0,4),36,(1,.87,.78),4)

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
snow=material('Ivory snow','fff9ef')
ice=material('Powder blue','c3e7f4')
blue=material('Glacial thread','5095af')
cyan=material('Kingfisher felt','2f99ad')
wheat=material('Honey stitching','ffd473')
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

def seam(points,width,m,parent):
    cr=bpy.data.curves.new('embroidery','CURVE')
    cr.dimensions='3D'
    cr.bevel_depth=width
    cr.bevel_resolution=2
    cr.use_fill_caps=True
    line=cr.splines.new('POLY')
    line.points.add(len(points)-1)
    for k,p in enumerate(points): line.points[k].co=(*p,1)
    ob=bpy.data.objects.new('thread',cr)
    cr.materials.append(m)
    sc.collection.objects.link(ob)
    ob.parent=parent

def pivot(name):
    ob=bpy.data.objects.new(name,None)
    sc.collection.objects.link(ob)
    return ob

def polar(t,r,z):
    return r*cos(t),r*sin(t),z

def face(n):
    toy=pivot('Snow bunny')
    toy.scale=(1-.085*n,)*3
    toy.location=(.015,-.035,.92+.028*n)
    for side in (-1,1):
        oval((side*.182,.395,.002),(.119,.238,.094),tangerine,toy,-side*.34)
        oval((side*.185,.411,.071),(.073,.161,.038),ginger,toy,-side*.34)
    oval((0,0,.018),(.513,.452,.24),tangerine,toy)
    oval((.063,-.095,.192),(.313,.201,.099),vanilla,toy)
    for side in (-1,1):
        x=side*.183+.058
        z=.255 if side<0 else .235
        oval((x,.059,z),(.056,.072,.039),bean,toy)
        oval((x-.014,.086,z+.035),(.019,.019,.009),spark,toy)
        oval((side*.335+.029,-.054,.194 if side<0 else .174),(.057,.031,.016),blush,toy)
        oval((side*.32,-.331,.077),(.103,.135,.085),tangerine,toy,side*.54)
    # A concave upper lip gives the same open smile as the walking character.
    verts=[]
    for j in range(33):
        u=j/16-1
        for v in (0,1):
            y=-.048+.021*u*u-v*.134*sqrt(max(0,1-u*u))
            verts.append((.077+.102*u,y,.296-.006*u*u))
    mesh('Smile',verts,[(k,k+1,k+3,k+2) for k in range(0,64,2)],mouth,toy)
    oval((.077,-.143,.296),(.066,.036,.009),blush,toy)
    for i in range(26):
        t=i*tau/26
        seam([(.476*cos(t+a),.414*sin(t+a),.122) for a in (-.062,0,.062)],.008,ginger,toy)
    return toy

def snowcoat(n):
    shell=pivot('Six snow petals')
    # A quilted spherical surface with concentric, scalloped folded edges.
    bands=[.78-.065*n,1.162-.048*n,1.41]
    def point(t,b,lift=0):
        ripple=cos(6*t+2*b)
        r=1+.006*ripple*sin(b)**2
        for j,c in enumerate(bands):
            d=b-c-.045*cos(6*t+c*2)
            r+=.034*exp(-((d-.074)/.073)**2)-.023*exp(-(d/.032)**2)
        return polar(t,(r+lift)*sin(b),(r+lift)*cos(b))
    def patch(k,start,end,m):
        rows=68
        cols=192
        v=[]; f=[]
        for i in range(rows+1):
            for j in range(cols):
                t=tau*j/cols
                a=start+(.045*cos(6*t+2*start) if start else 0)
                b=end+(.045*cos(6*t+2*end) if end<pi else 0)
                v.append(point(t,a+(b-a)*i/rows))
                if i:
                    l=i*cols+j
                    h=i*cols+(j+1)%cols
                    f.append((l-cols,l,h,h-cols))
        mesh('Snow band '+str(k),v,f,m,shell)
    colors=[snow,ice if n in (0,3) else snow,[snow,snow,ice,snow][n],ice]
    for k,(a,b) in enumerate(zip([0]+bands,bands+[pi])): patch(k,a,b,colors[k])
    for i in range(6):
        t=i*tau/6-.31
        # Each identical sixth makes the 16-frame cycle seamless.
        for j in range(3):
            c=bands[0 if not j else 1]
            if j==2 and n<2: continue
            if j==1 and n==0: continue
            for a in range(5):
                base=t+a*tau/30
                seam([point(u,c+.045*cos(6*u+2*c)+(.075 if j!=2 else -.058),.006)
                      for u in [base+k*.03 for k in range(5)]],.011 if j!=2 else .008,
                     [vanilla if not n else ice,blue if n>1 else ice,vanilla][j],shell)
        # A little embroidered snow star on the growing mantle.
        c=(bands[0]+bands[1])/2
        b=c+.045*cos(6*t+c*2)
        if n:
            for axis in range(3):
                a=axis*pi/3
                d=.076+.012*n
                seam([point(t+q*cos(a)/sin(b),b+q*sin(a),.017) for q in [-d,0,d]],.014 if n<3 else .019,blue if n<3 else cyan,shell)
            if n==3:
                for part in range(6):
                    a=part*pi/3
                    for side in (-1,1):
                        dx=.068*cos(a)
                        dy=.068*sin(a)
                        seam([point(t+(dx+q*cos(a+side*.98))/sin(b),b+dy+q*sin(a+side*.98),.017) for q in (0,.052)],.011,cyan,shell)
            oval(point(t,b,.027),(.037,.037,.037),wheat,shell)
        for dt in [-.22,.22]:
            p=point(t+dt,c-.02,.016)
            oval(p,(.025,)*3,vanilla if n<2 else wheat,shell)
    return shell

for n in range(4):
    for ob in list(sc.objects):
        if ob.type not in {'CAMERA','LIGHT'}: bpy.data.objects.remove(ob,do_unlink=True)
    coat=snowcoat(n)
    face(n)
    sc.render.use_persistent_data=True
    for k in range(2 if preview else 16):
        coat.rotation_euler.z=-k*tau/96
        cam.location=(3,1,6) if preview and k else (0,0,7)
        cam.rotation_euler=Vector((0,0,1)).rotation_difference(cam.location).to_euler()
        sc.render.filepath=os.path.join(folder,('%d-%02d.png'%(n,k)))
        bpy.ops.render.render(write_still=True)
