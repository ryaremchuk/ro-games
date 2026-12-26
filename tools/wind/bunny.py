# Хмаролап. Original felt toy, authored directly in GLTF space.
from math import sin,cos,pi,sqrt,atan2,asin
import struct,json
from collections import defaultdict
from itertools import chain

def add(a,b):return tuple(i+j for i,j in zip(a,b))
def sub(a,b):return tuple(i-j for i,j in zip(a,b))
def scale(a,k):return tuple(i*k for i in a)
def unit(a):return scale(a,1/max(1e-12,sqrt(sum(x*x for x in a))))
def cross(a,b):
 x,y,z=a; i,j,k=b
 return (y*k-z*j,z*i-x*k,x*j-y*i)
def rot(p,r):
 x,y,z=p;a,b,c=r
 y,z=y*cos(a)-z*sin(a),y*sin(a)+z*cos(a)
 x,z=x*cos(b)+z*sin(b),-x*sin(b)+z*cos(b)
 return (x*cos(c)-y*sin(c),x*sin(c)+y*cos(c),z)
zero=(0,0,0)
locus={}
mesh={}
def part(name,p=zero):
 global group,pivot
 locus[name]=pivot=p
 mesh[name]=group=defaultdict(lambda:([],[],[]))

def point(c,p,n):
 v,g,t=group[c];v.append(sub(p,pivot));g.append(n)
 return len(v)-1

def surface(c,p,r,rx=zero,k=12,m=8,taper=0):
 # Mesh of one soft toy element. Pole points are shared.
 a,b,d=r
 def ring(phi,theta):
  y=sin(phi);x=cos(phi)*cos(theta);z=cos(phi)*sin(theta);s=1-y*taper
  q=(x*a*s,y*b,z*d*s)
  n=unit((x/a/s,(y+taper*(1-y*y)/s)/b,z/d/s))
  return point(c,add(p,rot(q,rx)),rot(n,rx))
 tri=group[c][2]
 lo=ring(-pi/2,0)
 for j in range(1,m):
  row=[ring(-pi/2+j*pi/m,2*pi*i/k) for i in range(k)]
  for i in range(k):
   if j==1: tri.append((lo,row[i-1],row[i]))
   else:tri.extend([(last[i-1],row[i-1],row[i]),(row[i],last[i],last[i-1])])
  last=row
 hi=ring(pi/2,0)
 for i in range(k):tri.append((row[i-1],hi,row[i]))

def ball(c,p,r,rx=zero,k=12,m=8,taper=0):
 if isinstance(r,(int,float)):r=(r,r,r)
 surface(c,p,r,rx,k,m,taper)

def line(c,pts,w,k=6):
 # parallel transport a narrow yarn along a curve
 tri=group[c][2]
 for j,p in enumerate(pts):
  n=unit(sub(pts[min(j+1,len(pts)-1)],pts[max(0,j-1)]))
  if not j:u=(0,0,1) if abs(n[2])<.86 else (1,0,0)
  v=unit(cross(n,u));u=cross(v,n)
  row=[]
  for i in range(k):
   a=2*pi*i/k
   d=add(scale(u,cos(a)),scale(v,sin(a)))
   row.append(point(c,add(p,scale(d,w)),d))
  if j:
   for i in range(k):
    tri.extend([(last[i-1],last[i],row[i]),(row[i],row[i-1],last[i-1])])
  last=row

def hoop(c,pos,rx,ry,w,r=zero,n=24,k=6):
 line(c,[add(pos,rot((rx*cos(t*2*pi/n),ry*sin(t*2*pi/n),0),r)) for t in range(n+1)],w,k)

def seam(c,fn,n=18,w=.006,lo=0,hi=2*pi):
 for i in range(n):
  a=(hi-lo)/n
  line(c,[fn(lo+a*(i+t)) for t in [0,.59]],w,5)
def dash(c,fn,n=18,w=.006,lo=0,hi=2*pi):
 for i in range(n):
  a=(hi-lo)/n
  p=fn(lo+a*i);q=fn(lo+a*(i+.6))
  v=sub(q,p);r=sqrt(sum(j*j for j in v))*.64
  ball(c,scale(add(p,q),.5),(r,w,w),(0,-asin(unit(v)[2]),atan2(v[1],v[0])),6,4)
gold='F78A21';cream='FFE3A6';nose='FFA15D';cocoa='482031';pink='FF6960';green='14B4A9';blue='075877';honey='FFB22F';ivory='FFF6D6';sky='54EEEE';bright='FFF079';teal='108075'
body=(0,.606,0)
part('CloudPaws')
ball(gold,body,(.452,.52,.407),k=48,m=32,taper=.122)
# Single relaxed continuous seam running along side of stuffed body.
for f in [-1,1]:
 def stitch(t):
  x,y,z=cos(t)*.943,sin(t)*.943,f*.332
  return (x*.452*(1-.122*y),.606+y*.521,z*.407*(1-.122*y))
 dash(cream,stitch,35,.0078)
# Mode A follows the reference smile and cream button. Mode B is slightly wider,
# with a cinnamon-coloured nose and a softer, lower smile.
import os
trial=os.environ.get('STYLE','A')
A=trial=='A'
cocoa='572518'
berry='822D1C' if A else '742919'
pink='FF7160'
def torso(x,y,d=0):
 h=(y-.606)/.52
 return (x,y,-.407*sqrt(max(0,(1-h*h)*(1-.122*h)**2-(x/.452)**2))-d)
face=(0,.708,-.363)
faceRot=(.214,0,0)
patch='FFE6C2'
ball(patch,face,(.266,.161,.087),faceRot,k=40,m=24)
def f(x,y,d=0):
 return add(face,rot((x,y,-.087*sqrt(max(.001,1-(x/.266)**2-(y/.161)**2))-d),faceRot))
dash(ivory,lambda a:f(.233*cos(a),.144*sin(a),.001),23,.0054)
def panel(c,half,top,low,depth):
 mesh=group[c][2]
 def node(t,r):
  x=half*t; y=low(t)+(top(t)-low(t))*r
  n=rot(unit((.087*x/.266**2,.087*y/.161**2,-sqrt(max(.001,1-(x/.266)**2-(y/.161)**2)))),faceRot)
  return point(c,f(x,y,depth+.001*sin(pi*r)),n)
 for i in range(41):
  row=[node(sin((i/20-1)*pi*.5),j/6) for j in range(7)]
  if i:
   for j in range(6):mesh.extend([(prev[j],prev[j+1],row[j]),(row[j],prev[j+1],row[j+1])])
  prev=row

# A curved tucked smile with gently rounded cheeks and no outline.
if A:
 width=.063
 top=lambda t: .011+.018*t*t+.021*sqrt(max(0,1-t**8))
 low=lambda t: .009+.018*t*t-.082*sqrt(max(0,1-abs(t)**2.48))
else:
 width=.069
 top=lambda t: .006+.018*t*t+.018*sqrt(max(0,1-t**8))
 low=lambda t: .004+.018*t*t-.072*sqrt(max(0,1-abs(t)**2.4))
panel(berry,width,top,low,.0028)
# The visible tongue ends just below mid-opening on both sides.
q=.815 if A else .794
panel(pink,width*q,lambda t: low(q)+.003+(.028 if A else .021)*sqrt(max(0,1-t*t)),
      lambda t:low(t*q)+.002,.0056)

if A:
 ball('F1C495',f(0,.073,.001),(.021,.011,.008),(.58,0,0),k=14,m=8)
else:
 ball('9E5730',f(0,.065,.001),(.015,.01,.009),(.54,0,0),k=14,m=8)
 ball(cream,f(.004,.069,.01),(.004,.002,.002),(.38,0,0),k=8,m=4)
for side in [-1,1]:
 c=torso(.263*side,.763,.003)
 ball('FFA15D',c,(.041,.018,.009),(.30,-side*.706,-side*.08),k=16,m=8)

for side,tag in [(-1,'L'),(1,'R')]:
 part('eye'+tag,torso(side*(.14 if A else .148),.88,.039))
 e=locus['eye'+tag]
 r=(.452,-side*.41,0)
 ball(cocoa,e,(.066,.076,.053) if A else (.065,.075,.053),r,22,14)
 ball('FFF8E6',add(e,rot((.009,.027,-.049),r)),.021,k=12,m=8)
 part('ear'+tag,(side*.126,1.029,0))
 p=(side*.176,1.164,.012)
 r=(-.077,-side*.081,-side*.353)
 # Ears curve into a recessed velvet lining on front with a rounded outer roll.
 def loc(t):return add(p,rot(t,r))
 def ear(a,t,z):
  y=.245*t*sin(a)
  x=.145*t*cos(a)*(1+.115*y/.245)+.013*side*(y/.245)**2
  return loc((x,y,z-.013*(y/.245)**2))
 rings=[(.0,-.068),(.26,-.07),(.47,-.074),(.565,-.076),(.605,-.075),(.639,-.076),
        (.68,-.078),(.741,-.079),(.818,-.071),(.914,-.054),(.987,-.023),(1,0),
        (.972,.023),(.926,.045),(.827,.064),(.754,.074),(.635,.086),(.414,.098),(.275,.103),(.0,.106)]
 for j in range(len(rings)):
  c=nose if j<6 else gold


  t,z=rings[j]
  # Parameterization follows contour in the x-y plane.
  def make(a,t,z,j,c):
   def pt(h):
    t,z=rings[min(max(j+h,0),len(rings)-1)]
    return ear(a,t,z)
   n=unit(cross(sub(ear(a+.01,max(t,.001),z),ear(a-.01,max(t,.001),z)),sub(pt(1),pt(-1))))
   return point(c,ear(a,t,z),n)
  def ringRow(j,c):
   t,z=rings[j]
   return [make(a*2*pi/24,t,z,j,c) for a in range(24)] if t else [point(c,ear(0,0,z),rot((0,0,1 if j else -1),r))]*24
  row=ringRow(j,c)
  if j:
   if j==6:prev=ringRow(5,c)
   for i in range(24):
    if j>1:group[c][2].append((prev[i-1],prev[i],row[i]))
    if j<len(rings)-1:group[c][2].append((row[i],row[i-1],prev[i-1]))
  prev=row
 for f in [-1,1]:
  dash(cream,lambda a:ear(a,.767,-.08 if f==-1 else .075),17,.0068)

 part('arm'+tag,(side*.381,.498,0))
 p=(side*.43,.402,-.059)
 r=(.305,0,side*.349)
 ball(gold,p,(.102,.159,.114),r,k=20,m=14,taper=.115)
 dash(cream,lambda t:add(p,rot((.097*cos(t)*(1-.11*sin(t)),.151*sin(t),.037),r)),13,.0056)
 for a in [-1,1]:
  # tiny indents on the front paw
  pts=[]
  for j in range(6):
   x=.028*a;y=-.098-j*.009
   z=-.114*(1-.11*y/.159)*sqrt(max(0,1-(x/.102)**2-(y/.159)**2))
   pts.append(add(p,rot((x,y,z),r)))
  line(cream,pts,.0033,5)

 part('foot'+tag,(side*.178,.137,0))
 p=(side*.18,.096,-.055);r=(0,-side*.149,0)
 ball(gold,p,(.155,.096,.228),r,k=24,m=14,taper=.041)
 dash(cream,lambda t:add(p,rot((.155*cos(t),-.016,.228*sin(t)),r)),19,.0056)
 for a in [-1,1]:
  pts=[]
  for j in range(7):
   x=.041*a;t=j*.159
   y=.096*.958*sin(t)
   z=-.228*.962*cos(t)*(1-.041*y/.096)
   pts.append(add(p,rot((x,y,z),r)))
  line(cream,pts,.0044,6)
 ball(cream,add(p,rot((0,-.086,.018),r)),(.067,.009,.076),r,k=12,m=6)
 for a in [-1,0,1]:
  ball(cream,add(p,rot((a*.055,-.078,-.103+abs(a)*.023),r)),(.021,.008,.024),r,k=8,m=6)
# Scarf and fluffy tail
part('bodytail')
tail=(0,.281,.352)
ball(cream,tail,(.115,.113,.113),k=22,m=12)
# Stuffed cloud silhouette. Five sewn lobes.
for j in range(6):
 a=j*pi/3+.31
 ball(cream,add(tail,(.073*cos(a),.071*sin(a),-.005)),(.059,.059,.083),k=14,m=8)
dash(honey,lambda a:add(tail,(.092*cos(a),.089*sin(a),.069)),14,.0052)
ball(ivory,add(tail,(-.014,.026,.103)),(.018,.009,.006),(-.24,-.15,.52),k=8,m=4)
ball(ivory,add(tail,(.006,.044,.103)),(.006,.006,.005),k=8,m=4)
# Two layers of folded turquoise cloth tied at back.
def scarf(a,y,w):
 h=(y-.606)/.52
 r=sqrt(1-h*h)*(1-.122*h)
 return ((.452*r+w)*cos(a),y+.012*sin(a*2+.84),(.407*r+w)*sin(a))
for row,c in [(.465,teal),(.493,green)]:
 line(c,[scarf(2*pi*j/64,row,.009) for j in range(-1,66)],.031,10)
seam(cream,lambda a:scarf(a,.494,.04),42,.0035)
ball(green,(-.253,.483,.364),(.077,.072,.072),k=20,m=14)
ball(teal,(-.253,.483,.364),(.044,.076,.078),(0,0,-.29),k=14,m=8)
part('ribbon',(-.25,.488,.366))
for j in [0,1]:
 def pos(t,v,d):
  x=-.251-t*(.437 if not j else .336)
  y=.485+.042*sin(t*6)-t*(.018+.153*j)
  z=.371+.041*sin(t*4)+.023*(1-j)
  h=.047+.016*t
  return (x,y+h*v,z+.012*d)
 def section(i,c):
  t=i/24
  return [point(c,pos(t,cos(a*pi/6),sin(a*pi/6)),unit((0,.012*cos(a*pi/6),.05*sin(a*pi/6)))) for a in range(12)]
 for i in range(24):
  c=honey if i in [18,19,22] else green
  prev=section(i,c);row=section(i+1,c)
  for u in range(12):
   group[c][2].extend([(prev[u-1],row[u-1],row[u]),(prev[u],prev[u-1],row[u])])
 center=point(c,pos(1,0,0),(-1,0,0))
 for u in range(12):
  group[c][2].append((center,row[u],row[u-1]))
# Backpack. Curved shoulder straps, piping, compass and turning pinwheel
part('satchel')
for side in [-1,1]:
 pts=[(side*x,y,z) for x,y,z in [(.12,.688,.405),(.243,.713,.32),(.368,.681,.223),(.423,.625,.123),(.438,.542,.061),(.421,.475,.058)]]
 line(blue,pts,.032,8)
 line(honey,[(x,y+.026,z) for x,y,z in pts],.008)
 ball(honey,(side*.315,.706,.301),(.035,.032,.017),(0,side*.723,0))
ball(blue,(0,.737,.354),(.208,.197,.112),k=28,m=18)

ball(honey,(0,.86,.38),(.153,.057,.091),k=30,m=16)
hoop(blue,(0,.908,.336),.065,.039,.016,n=20)
for side in [-1,1]:
 ball(honey,(side*.125,.875,.433),.016,k=8,m=6)
ball(teal,(0,.749,.373),(.207,.178,.117),k=32,m=18)
hoop(honey,(0,.75,.48),.128,.128,.016,n=36,k=8)
ball(blue,(0,.75,.474),(.128,.128,.025),k=28,m=12)
dash(cream,lambda t: (.175*cos(t),.748+.151*sin(t),.439),20,.0055)
part('pinwheel',(0,.75,.498))
for i in range(4):
 a=i*pi/2+.47
 p=add(pivot,rot((.022,.057,.012),(0,0,a)))
 ball(cream if i%2 else green,p,(.029,.053,.011),(0,0,a-.28),14,8,taper=-.425)
ball(honey,add(pivot,(0,0,.015)),(.027,.027,.014),k=14,m=8)

# Shaped waist panels, with tailored seam offset from the main toy.
for other in ['bodytail','satchel']:
 for c,(v,n,f) in mesh.pop(other).items():
  verts,norms,faces=mesh['CloudPaws'][c]
  start=len(verts)
  verts+=v;norms+=n;faces.extend([(a+start,b+start,d+start) for a,b,d in f])
def jacket(c,trim):
 def loc(a,y):
  h=(y-.606)/.52
  w=sqrt(1-h*h)*(1-.122*h)
  return ((.452*w+.013)*cos(a),y,(.407*w+.013)*sin(a))
 for j in range(9):
  y=.261+.02675*j
  h=(y-.606)/.52
  row=[]
  for i in range(32):
   a=2*pi*i/32
   p=loc(a,y)
   n=unit((p[0]/.452**2,h/.52+.22,p[2]/.407**2))
   row.append(point(c,p,n))
  if j:
   for i in range(32):
    group[c][2].extend([(last[i-1],row[i-1],row[i]),(row[i],last[i],last[i-1])])
  last=row
 for y in [.267,.44]:
  line(trim if y<.3 else c,[loc(i*2*pi/36,y) for i in range(37)],.012,6)
 for i in [-1,1]:
  ball(trim,(.098*i,.365,-.379),(.026,.026,.016),k=8,m=6)
# Unlockable flight jacket, silk wings & aviator goggles
part('gearSky')
jacket(blue,honey)
for side in [-1,1]:
 for j in range(3):
  p=(side*(.511-j*.033),.676-j*.072,.288)
  r=(0,0,side*(.441-j*.15))
  ball(blue,p,(.29-j*.033,.084,.033),r,k=14,m=8)
  ball(cream,add(p,(0,.006,.022)),(.282-j*.032,.076,.024),r,k=14,m=8)
  ball(cream,add(p,(0,.006,-.022)),(.282-j*.032,.076,.024),r,k=14,m=8)
 ball(honey,(side*.341,.646,.319),(.056,.062,.019),k=12,m=6)
part('hatSky')
hoop(blue,(0,1.012,0),.252,.219,.055,(pi/2,0,0))
for side in [-1,1]:
 p=(side*.107,1.057,-.229)
 r=(.44,-side*.25,0)
 hoop(honey,p,.101,.083,.018,r,18)
 ball(blue,p,(.101,.089,.019),r,k=16,m=8)
 ball(sky,add(p,rot((-.024,.031,-.021),r)),(.041,.013,.007),(.44,-side*.25,-.483),k=10,m=4)
 ball(honey,(side*.287,1.001,.017),(.042,.073,.077))
ball(honey,(0,1.013,.266),(.054,.041,.019))

# Lantern set. Wings and two starlit feelers
part('gearGlow')
jacket(teal,bright)
for side in [-1,1]:
 for j in [0,1]:
  p=(side*(.413-.013*j),.74-.19*j,.328)
  r=(0,side*.068,side*(.667-j*1.167))
  a=.29-j*.068;d=.132-.022*j
  ball(blue,p,(a,d,.034),r,k=16,m=10)
  for face in [-1,1]:
   ball(sky,add(p,(0,0,.023*face)),(.885*a,.855*d,.023),r,k=14,m=8)
   for i in [-1,0,1]:
    ball(bright,add(p,rot((side*a*.49,d*.42*i,.043*face),r)),.018,k=8,m=6)
part('hatGlow')
hoop(teal,(0,1.048,0),.211,.19,.042,(pi/2,0,0))
for side in [-1,1]:
 pts=[(side*(.032+.108*t*t),1.066+.457*t,-.123-.083*sin(t*pi)) for t in [i/12 for i in range(13)]]
 line(blue,pts,.014,6)
 ball(bright,pts[-1],.059,k=12,m=8)
 ball(teal,add(pts[-1],(0,-.057,0)),(.045,.022,.044))
for face in [-1,1]:
 for i in range(5):
  a=i*2*pi/5
  ball(cream,(.051*cos(a),1.071+.051*sin(a),.207*face),.032,k=8,m=6)
 ball(bright,(0,1.071,.223*face),.039,k=10,m=6)

# Binary glTF, no runtime dependencies or embedded textures.
doc=dict(asset=dict(version='2.0',generator='Cloud Paws | stitched toy'),scene=0,scenes=[dict(nodes=[])],nodes=[],materials=[],meshes=[],bufferViews=[],accessors=[],buffers=[])
buf=bytearray()
def array(dat,dtype,typ,fmt,target,bounds=False):
 i=len(doc['accessors'])
 while len(buf)%4:buf.append(0)
 raw=struct.pack('<'+fmt*len(dat),*chain.from_iterable(dat))
 doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(raw),target=target))
 buf.extend(raw)
 dims=dict(min=list(map(min,zip(*dat))),max=list(map(max,zip(*dat)))) if bounds else {}
 doc['accessors'].append(dict(bufferView=i,byteOffset=0,componentType=dtype,count=len(dat)*len(dat[0]) if typ=='SCALAR' else len(dat),type=typ,**dims))
 return i
def material(c):
 for i,m in enumerate(doc['materials']):
  if m['name']==c:return i
 col=[(int(c[t:t+2],16)/255)**2.2 for t in [0,2,4]]
 doc['materials'].append(dict(name=c,pbrMetallicRoughness=dict(baseColorFactor=col+[1],roughnessFactor=.88,metallicFactor=0),emissiveFactor=scale(col,.53) if c==bright else [0,0,0]))
 return len(doc['materials'])-1
nt=nc=0
for name,groups in mesh.items():
 idx=len(doc['nodes'])
 doc['nodes'].append(dict(name=name,mesh=idx,translation=locus[name]))
 doc['scenes'][0]['nodes'].append(idx)
 prim=[]
 for c,(v,n,t) in groups.items():
  attrs=dict(POSITION=array(v,5126,'VEC3','fff',34962,True),NORMAL=array(n,5126,'VEC3','fff',34962))
  prim.append(dict(attributes=attrs,indices=array(t,5123,'SCALAR','HHH',34963),material=material(c)))
  nt+=len(t);nc+=1
 print(name,'calls',len(prim),'faces',sum(len(x[2]) for x in groups.values()))
 doc['meshes'].append(dict(name=name+'Mesh',primitives=prim))
while len(buf)%4:buf.append(0)
doc['buffers'].append(dict(byteLength=len(buf)))
j=json.dumps(doc,separators=(',',':')).encode()
while len(j)%4:j+=b' '
with open('bunny.glb','wb') as out:
 out.write(struct.pack('<4sIII4s',b'glTF',2,len(j)+len(buf)+28,len(j),b'JSON'))
 out.write(j)
 out.write(struct.pack('<I4s',len(buf),b'BIN\0'))
 out.write(buf)
print(nt,'triangles,',nc,'total calls inc invisible accessories',len(j)+len(buf)+28,'bytes')
