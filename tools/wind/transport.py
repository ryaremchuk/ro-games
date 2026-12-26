# Cloud Paws #8 | Air and Ocean | metre scale in GLTF Y up; front = -Z
from math import cos,sin,pi,exp,sqrt,hypot,tau
from collections import defaultdict
import json,struct
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def scale(a,k):return tuple(x*k for x in a)
def mix(a,b,k):return add(a,scale(sub(b,a),k))
def cross(a,b):return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])
def unit(a):return scale(a,1/(hypot(*a) or 1))
def seq(n):return [i/n for i in range(n+1)]
def polar(a,r,y,z=0):return(r*sin(a),y,z-r*cos(a))
def lut(A,t):
 t=max(0,min(1,t))*(len(A)-1)
 i=min(int(t),len(A)-2)
 x=t-i
 p,a,b,q=A[max(i-1,0)],A[i],A[i+1],A[min(i+2,len(A)-1)]
 return add(mix(a,b,x*x*(3-2*x)),scale(sub(scale(sub(b,p),1-x),scale(sub(q,a),x)),.5*x*(1-x)))
sea='147DA7';deep='10658F';aqua='80DECF';ivory='FFEDBB';amber='F5AB34'
petrol='145377';black='281E39';pink='FA856D';berry='CF3342';wine='93344A'
jade='139B99';tan='AC6135';bark='653951';white='FFFDEA';terra='DA7840'
def begin():
 global meshes,pivots,part
 meshes=defaultdict(lambda:defaultdict(lambda:[[],[],[]]))
 pivots={};part='body'
def geom(P,F,c):
 ve,nn,ff=meshes[part][c]
 b=len(ve)
 nl=[(0,0,0)]*len(P)
 for i,j,k in F:
  n=cross(sub(P[j],P[i]),sub(P[k],P[i]))
  if hypot(*n)<1e-10:continue
  for a in (i,j,k):nl[a]=add(nl[a],n)
  ff.extend([b+i,b+j,b+k])
 ve.extend(P);nn.extend(unit(q) if hypot(*q)>0 else (0,1,0) for q in nl)
def rings(A,c,rev=False,cap=False):
 n=len(A[0]);v=sum(A,[]);f=[]
 for i in range(len(A)-1):
  for j in range(n):
   a=i*n+j;b=i*n+(j+1)%n
   f.extend([(a,b,b+n),(a,b+n,a+n)])
 if cap:
  a=len(v)-n
  for i in range(1,n-1):f.extend([(0,i+1,i),(a,a+i,a+i+1)])
 if rev:f=[t[::-1] for t in f]
 if callable(c):
  for col in set(c(i) for i in range(n)):geom(v,[a for i,a in enumerate(f) if c(i//2%n)==col],col)
 else:geom(v,f,c)
def tube(P,r,c,n=6):
 A=[]
 if len(P)<2:return
 f=unit(sub(P[1],P[0]))
 a=(0,1,0) if abs(f[1])<.91 else (1,0,0)
 for i,p in enumerate(P):
  f=unit(sub(P[min(i+1,len(P)-1)],P[max(0,i-1)]))
  b=unit(cross(f,a));a=cross(b,f)
  A.append([add(p,add(scale(a,r*cos(t)),scale(b,r*sin(t)))) for t in [tau*j/n for j in range(n)]])
 rings(A,c,cap=True)
def ball(p,s,c,n=12,m=8,rot=0):
 a,b,d=s
 rings([[add(p,(a*sin(t)*cos(u)*cos(rot)-d*sin(t)*sin(u)*sin(rot),b*cos(t),a*sin(t)*cos(u)*sin(rot)+d*sin(t)*sin(u)*cos(rot))) for u in [tau*i/n for i in range(n)]] for t in [pi*i/m for i in range(m+1)]],c,False)
def dash(f,n,r=.014,c=ivory,fill=.58):
 for i in range(n):tube([f((i+.10)/n),f((i+.1+fill)/n)],r,c,5)
def lathe(L,c,n=32):
 rings([[polar(tau*i/n,r,h,z) for i in range(n)] for r,h,z in L],c,True,True)
def donut(f,r,c,n=42,m=6):tube([f(t*tau) for t in seq(n)],r,c,m)
def badge(a,r,y,k,c):
 # puffy star
 v=[polar(a,r+k*.28,y),polar(a,r-.01,y)]
 f=[]
 for i in range(10):
  b=tau*i/10;R=k*(1 if i%2==0 else .55)
  v.append(add(polar(a,r,y),(R*sin(b)*cos(a),R*cos(b),R*sin(b)*sin(a))))
  f+=[(0,i+2,(i+1)%10+2),(1,(i+1)%10+2,i+2)]
 geom(v,f,c)
def export(name):
 gl={'asset':{'version':'2.0','generator':'Felt Fleet'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[]}
 data=bytearray()
 def buf(P):
  idx=type(P[0])==int
  off=len(data)
  if idx:data.extend(struct.pack('<%dH'%len(P),*P))
  else:
   for v in P:data.extend(struct.pack('<3f',*v))
  gl['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(data)-off,'target':34963 if idx else 34962})
  while len(data)%4:data.append(0)
  acc={'type':'SCALAR' if idx else 'VEC3','componentType':5123 if idx else 5126,'count':len(P),'bufferView':len(gl['bufferViews'])-1}
  if not idx:acc.update(min=list(map(min,zip(*P))),max=list(map(max,zip(*P))))
  gl['accessors'].append(acc);return len(gl['accessors'])-1
 cs=[];tri=0;calls=0
 for node,M in meshes.items():
  pos=pivots.get(node,(0,0,0))
  gl['scenes'][0]['nodes'].append(len(gl['nodes']))
  gl['nodes'].append({'name':node,'mesh':len(gl['meshes']),'translation':pos})
  pr=[]
  for c,(V,N,I) in M.items():
   if name=="balloon":
    def turn(A):return [(x*cos(pi/12)+z*sin(pi/12),y,z*cos(pi/12)-x*sin(pi/12)) for x,y,z in A]
    V,N=turn(V),turn(N)
   if c not in cs:
    cs.append(c)
    gl['materials'].append({'name':'Felt_'+c,'pbrMetallicRoughness':{'baseColorFactor':[(int(c[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1],'metallicFactor':0,'roughnessFactor':.84}})
   tri+=len(I)//3;calls+=1
   pr.append({'attributes':{'POSITION':buf([sub(p,pos) for p in V]),'NORMAL':buf(N)},'indices':buf(I),'material':cs.index(c)})
  gl['meshes'].append({'name':node,'primitives':pr})
 gl['buffers']=[{'byteLength':len(data)}]
 g=json.dumps(gl,separators=(',',':')).encode()
 while len(g)%4:g+=b' '
 print(name,tri,'tris',calls,'calls',len(g)+len(data)+28,'bytes')
 with open(name+'.glb','wb') as z:z.write(struct.pack('<4s4I',b'glTF',2,len(g)+len(data)+28,len(g),0x4e4f534a)+g+struct.pack('<II',len(data),0x004E4942)+data)
def whale():
 global part
 begin()
 # z, y, lateral, vertical radii
 A=[(-1.91,-1.095,0,0),(-1.876,-1.093,.346,.27),(-1.76,-1.09,.719,.531),(-1.53,-1.087,1,.747),(-1.19,-1.08,1.18,.883),(-.71,-1.064,1.272,.97),(-.18,-1.05,1.295,.967),(.39,-1.092,1.22,.881),(.91,-1.143,1.02,.685),(1.31,-1.157,.77,.485),(1.64,-1.09,.49,.325),(1.92,-.983,.32,.246),(2.17,-.845,.216,.205),(2.29,-.78,.01,.01)]
 def skin(t,a,h=0):
  z,y,w,v=lut(A,t)
  return ((w+h)*cos(a),y+(v+h)*sin(a),z)
 rings([[skin(t,tau*i/36) for i in range(36)] for t in seq(42)],lambda i:sea if i<18 else aqua)
 def face(x,y):
  l,h=0,.36
  for i in range(16):
   t=(l+h)/2;z,cy,w,v=lut(A,t)
   if (x/w)**2+((y-cy)/v)**2>1:l=t
   else:h=t
  return (x,y,z)
 for d in [-1,1]:
  eye=face(.68*d,-.927)
  ball(eye,(.103,.145,.068),black,16,12,.43*d)
  ball(add(eye,(.019*d-.023,.047,-.056)),(.032,.035,.021),white,10,7)
  ball(add(eye,(.048*d,-.044,-.044)),(.012,.016,.013),ivory,8,5)
  ball(face(.838*d,-1.089),(.127,.048,.039),pink,14,7,.623*d)
  tube([add(face(d*(.54+.214*t),-1.014+.008*sin(pi*t)+.338), (0,0,-.012)) for t in seq(6)],.016,petrol)
  for j in range(3):
   ball(face((.486+j*.132)*d,-.502-.047*j),(.041,.041,.041),ivory,8,5)
  for j in range(4):
   u=.068+.028*j
   ball(skin(.541+u,.41+.102*sin(25*u) if d==1 else pi-.41-.102*sin(25*u)),(.043,.043,.043),ivory,8,5)
  dash(lambda t:skin(.245+t*.668,.053 if d==1 else pi-.053,.009),24,.012,ivory)
  for j in range(2):
   tube([skin(.23+.44*t,(-.37-j*.35) if d==1 else pi+.37+j*.35,.003) for t in seq(24)],.009,'5FC7C9')
 tube([add(face(.84*(t-.5),-1.148+.099*(t*2-1)**2),(0,0,-.007)) for t in seq(22)],.023,black,8)
 for d in [-1,1]:ball(face(.418*d,-1.049),(.028,.026,.028),black,8,6)
 # saddle
 def sd(a,h=0,r=.84):
  return (r*sin(a),-.094-.25*(r*sin(a))**2-.064*(r*cos(a))**2+.016*r*cos(a)+.064*max(0,cos(a))*min(1,max(0,(r-.56)/.23))+h,-r*cos(a))
 rings([[sd(tau*i/40,h,r) for i in range(40)] for r,h in [(.84,-.127),(.88,-.038),(.843,.005),(.56,.04),(.31,.06),(.001,.062)]],berry,True,True)
 donut(lambda a:sd(a,-.03,.88),.029,amber)
 dash(lambda t:sd(t*tau,.021,.774),32,.012)
 ball((0,-.063,0),(.585,.069,.564),amber,22,10)
 for d in [-1,1]:
  part='finL' if d==-1 else 'finR'
  pivots[part]=(1.114*d,-1.056,-.112)
  Q=[(1.024,-1.047,-.18,.064,.155),(1.278,-1.081,-.1,.137,.307),(1.676,-.971,.105,.159,.401),(1.984,-.791,.28,.111,.257),(2.177,-.62,.366,.068,.128),(2.239,-.534,.416,0,0)]
  def fin(t,a):
   x,y,z,h,b=lut(Q,t)
   return (x*d,y+h*cos(a),z+b*sin(a))
  rings([[fin(t,tau*i/18) for i in range(18)] for t in seq(18)],lambda i:sea if i<5 or i>=13 else deep,d<0)
  dash(lambda t:add(fin(t*.624+.243,-.91),(0,.003,-.004)),9,.011)
 part='tail'
 pivots[part]=(0,-.92,1.99)
 for d in [-1,1]:
  Q=[(-.116,-.83,2.246,.066,.203),(.134,-.762,2.328,.128,.343),(.46,-.598,2.497,.14,.405),(.71,-.433,2.608,.113,.304),(.929,-.254,2.699,.064,.181),(1.002,-.136,2.808,0,0)]
  def fluke(t,a):
   x,y,z,h,w=lut(Q,t)
   return (d*x,y+h*cos(a),z+w*sin(a))
  rings([[fluke(t,tau*i/16) for i in range(16)] for t in seq(17)],lambda i:sea if i<4 or i>=12 else deep,d<0)
  dash(lambda t:add(fluke(t*.674+.212,-.96),(0,.005,-.007)),10,.012)
 export('whale')
whale()

def balloon():
 begin()
 # Padded lobes, gently pear-shaped. Top is sealed by stuffed cap.
 meridian=[(.441,2.17),(.559,2.397),(.887,2.728),(1.285,3.124),(1.65,3.57),(1.906,4.111),(1.966,4.635),(1.89,5.187),(1.626,5.638),(1.199,5.964),(.681,6.154),(.306,6.202),(0,6.214)]
 def point(a,t,h=0):
  r,y=lut(meridian,t)
  return polar(a,r*(1+.068*abs(sin(6*a))**.65)+h,y)
 rings([[point(tau*i/96,t) for i in range(96)] for t in seq(24)],lambda i:ivory if (i//8)%2 else berry,True)
 for j in range(12):
  a=tau*j/12
  # embroidered edge
  tube([point(a,t,.011) for t in seq(22)],.021,amber if j%2 else wine,5)
  dash(lambda t:point(a+.058,.177+.658*t,.016),16,.0128,ivory if not j%2 else terra)
  # line of golden scallops with a charm
  def swag(t,h=0):return point(a+t*pi/6,.448-.082*sin(t*pi),h)
  tube([swag(t,.024) for t in seq(10)],.026,amber,6)
  charm=a+pi/12
  r,y=lut(meridian,.367)
  r*=1.068
  ball(polar(charm,r+.044,y),(.071,.071,.071),jade,7,5)
  badge(charm,r-.048,y-.188,.148,berry if j%2 else ivory)
  # downward guy ropes with chunky golden couplers
  base=polar(a,.923,.414)
  elbow=polar(a,1.651,3.441)
  tube([base,elbow,point(a,.448,.032)],.023,bark,7)
  for f in [.04,.903]:
   p=mix(base,elbow,f)
   ball(p,(.043,.079,.043),amber,7,4)
  p=point(a,.448,.045)
  ball(p,(.09,.102,.09),amber,8,6)
 # ribbon, cap and medallions
 donut(lambda a:point(a,.521,.026),.045,jade,96)
 for i in range(12):
  a=(i+.5)*tau/12
  ball(point(a,.521,.049),(.084,.084,.078),ivory if i%2==0 else berry,8,5)
  if i%2==0:badge(a,2.096,4.804,.256,amber)
 lathe([(.46,2.145,0),(.472,2.25,0),(.591,2.422,0)],wine)
 donut(lambda a:polar(a,.479,2.19),.05,amber,28)
 donut(lambda a:polar(a,.592,2.398),.038,jade,32)
 ball((0,2.174,0),(.378,.074,.378),'FFE995',16,7)
 ball((0,6.185,0),(.551,.141,.551),jade,18,7)
 ball((0,6.324,0),(.165,.102,.165),amber,14,7)
 # Low woven gondola with padded top rail and contrasting lining
 lathe([(.735,-.18,0),(.826,-.089,0),(.914,.357,0),(.935,.393,0),(.911,.424,0),(.84,.416,0),(.824,.363,0),(.748,.041,0),(.714,0,0)],tan)
 ball((0,-.033,0),(.773,.034,.773),berry,22,7)
 for i in range(6):
  y=-.075+i*.072
  donut(lambda a:polar(a,.826+.0145*i+.016*sin(a*18+pi*i),y),.042,terra if i%2==0 else tan,72,5)
 for i in range(36):
  a=tau*i/36
  tube([polar(a,.807,-.113),polar(a,.914,.363)],.026,amber,5)
 donut(lambda a:polar(a,.831,-.111),.032,bark,36)
 donut(lambda a:polar(a,.884,.393),.065,jade,42,8)
 dash(lambda t:polar(t*tau,.948,.393),36,.012,ivory)
 for i in range(12):
  a=tau*i/12
  ball(polar(a,.944,.4),(.064,.063,.064),amber,8,5)
  if i%2:continue
  # tied canvas ballast
  tube([polar(a,.942,.406),polar(a,1.021,.283)],.026,bark,6)
  ball(polar(a,1,.104),(.132,.171,.132),ivory,9,7)
  ball(polar(a,1.009,.292),(.09,.061,.09),ivory,9,5)
  ball(polar(a,1.008,.244),(.098,.032,.098),berry,9,5)
  badge(a,1.128,.106,.08,terra)
 export('balloon')
balloon()
