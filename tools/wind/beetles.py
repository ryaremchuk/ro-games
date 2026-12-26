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
red='EE363A';dawn='FFB834';indigo='383158';plum='2D2038';milk='FFF6CE';rose='FF8C79'
lime='ACDB49';leaf='398747';mint='59C452';poppy='F25A32'
def face(w,h,d,y,z,skin,dark,wide):
 ball((0,y,z),(w,h,d),skin,18,12)
 def uv(x,t,b=0):
  return (x,y+t,z-d*sqrt(max(0,1-(x/w)**2-(t/h)**2))-b)
 for i in [-1,1]:
  x=w*.443*i;a=.374*i
  if wide:ball(uv(x,.017),(.087,.098,.047),milk,11,8,a)
  X=x-.008*i
  ball(uv(X,.021,.039 if wide else .009),(.066,.082,.03),plum,12,8,a)
  ball(uv(X-.014,.049,.065 if wide else .037),(.022,.022,.016),milk,8,5)
  ball(uv(X+.016,.006,.07 if wide else .039),(.009,.009,.009),milk,6,4)
  ball(uv(i*w*.685,-.065,.0),(.067,.032,.026),rose,10,6,i*.65)
 tube([uv(x*.159,-.132+.162*x*x,.007) for x in [t-.5 for t in seq(10)]],.012,milk if dark else plum,6)
 for i in [-1,1]:ball(uv(i*.0795,-.0915,.007),(.013,.013,.013),milk if dark else plum,6,4)
def lady():
 global part
 begin()
 ball((0,.309,.165),(.48,.207,.54),indigo,16,8)
 part='head'
 pivots[part]=(0,.405,-.28)
 face(.375,.296,.334,.408,-.435,indigo,True,True)
 for i in [-1,1]:
  part="head"
  tube([(i*(.153+.158*t),.634+.288*t,-.488-.088*t*t) for t in seq(4)],.025,plum)
  ball((i*.311,.922,-.576),(.058,.06,.058),dawn,9,6)
  ball((i*.199,.72,-.502),(.035,.036,.035),dawn,7,4)
  for j in range(3):
   x=[.43,.528,.454][j]
   z=[-.324,.068,.426][j]
   part='leg'+str(j)+('R' if i>0 else 'L')
   pivots[part]=(i*.306,.276,z)
   tube([(i*.306,.276,z),(i*x,.215,z+.018),(i*x,.064,z)],.038,plum)
   ball((i*x,.066,z-.01),(.077,.066,.093),indigo,9,6)
   ball((i*x,.126,z),(.062,.024,.063),dawn,8,4)
  part='right' if i>0 else 'left'
  pivots[part]=(i*.019,.826,.138)
  def wing(a,t,o=0):
   x=sin(a)*cos(t)*(.534+o)+.016
   y=.356+cos(a)*cos(t)*(.508+o)
   z=.146+sin(t)*(.593+o)
   return (i*x,y,z)
  def section(t):
   return [wing(.01+1.631*u,t) for u in seq(12)]+[wing(1.655,t,-.052),wing(.003,t,-.055)]
  rings([section(-pi/2+pi*t) for t in seq(18)],red,i>0,True)
  for a,t,r in [(.478,-.52,.148),(.498,.398,.193),(1.134,-.083,.218),(1.111,.759,.156)]:
   rings([[wing(a+cos(tau*j/12)*r*f/cos(t),t+sin(tau*j/12)*r*f,o) for j in range(12)] for f,o in [(1,-.013),(.99,.006),(.764,.013),(.04,.016)]],plum,i>0,True)
  dash(lambda t:wing(.105,-.848+t*2.132,.005),12,.009,milk)
  dash(lambda t:wing(1.568,-.767+t*1.975,.004),12,.009,milk)
 export('lady')
def cater():
 global part
 begin()
 face(.395,.289,.311,.479,-.465,lime,False,False)
 seg=[(-.308,.291,.264),(-.038,.392,.241),(.201,.466,.236),(.399,.324,.213),(.56,.225,.168),(.706,.242,.11)]
 for j,(z,y,r) in enumerate(seg):
  part='segment'+str(j)
  pivots[part]=(0,y,z)
  ball((0,y,z),(1.413*r,r,r),mint if j%2==0 else lime,13,9)
  for i in [-1,1]:
   ball((i*r*1.375,y,.0+z),(.021,.054,.055),leaf if j%2 else lime,8,5)
   if j<4:
    dash(lambda t:(i*r*1.411*cos(.434+t*1.09),y+r*sin(.434+t*1.09),z),4,.009,milk)
 part='body'
 # Leaf bonnet
 def cap(t,a):
  x=.502*t
  k=max(0,1-t*t)**.7
  v=sin(a)*.283*k
  y=.818+.105*t-.119*t*t-.119*abs(sin(a))*k+.024*cos(a)*k
  return (x,y,-.43+v+.049*t)
 rings([[cap(t*2-1,tau*i/16) for i in range(16)] for t in seq(16)],leaf,False,True)
 tube([add(cap(-.931+1.902*t,0),(0,.001,0)) for t in seq(16)],.012,lime)
 for i in [-1,1]:
  for j in range(4):
   tube([add(cap(-.647+j*.339+.248*t,i*1.28*t),(0,.006,0)) for t in seq(4)],.008,lime,5)
  tube([(i*(.218+.183*t),.649+.237*t,-.606-.089*t) for t in seq(5)],.024,leaf)
  ball((i*.4,.886,-.695),(.057,.059,.058),poppy,9,6)
  for a in range(5):
   x=.386+.064*cos(a*tau/5);y=.777+.064*sin(a*tau/5)
   if i==1:ball((x,y,-.533),(.044,.044,.038),milk,8,5)
 ball((.386,.777,-.579),(.048,.048,.035),dawn,8,5)
 for i in [-1,1]:
  for j in [0,1,3,4]:
   z,y,r=seg[j]
   x=i*(r*1.236+.058)
   part='segment'+str(j)
   tube([(i*r*.827,y,z),(x,.098,z)],.043,leaf,6)
   part='left' if i==-1 else 'right'
   pivots[part]=(i*.348,.125,.014)
   ball((x,.063,z-.027),(.095,.063,.106),poppy,10,6)
   ball((x,.106,z),(.074,.058,.066),poppy,8,5)
   ball((x,.141,z),(.078,.025,.08),dawn,8,4)
   part='body'
 export('caterpillar')
lady()
cater()
