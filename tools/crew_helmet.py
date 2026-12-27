# usage: python3 tools/crew_helmet.py assets/crew/crew_v4.bin assets/crew/crew_v5.bin mask.ppm   (crew_v4.bin comes from tools/pit_crew.py; mask.ppm becomes assets/crew/helmet_m.webp, lossless; the paint is tools/crew_helmet_paint.js)
# the pit crew's helmet: shell, chin bar, visor, spoiler and vents from one radial surface; replaces the old one in crew_v4.bin -> crew_v5.bin, and writes the shared mask (visor, height, dark)
import numpy as np,struct,json,sys
SRC,OUT,MASK=sys.argv[1:4]
C=np.array([.047,1.715,0.])
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
G=lambda x,w:np.exp(-(x/w)**2)
def sdbox(x,y,cx,cy,hx,hy,r):
    qx=np.abs(x-cx)-hx+r;qy=np.abs(y-cy)-hy+r;return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
def port(t,p):   # signed distance in degrees to the visor's edge (inside < 0)
    a=np.abs(t);return sdbox(a*np.cos(np.radians(p*.6)),p-(4.2+.0009*np.minimum(a,90)**2*.9-2.0*ss(55,95,a)),0,0,91,17.5-3.2*ss(40,92,a),13)
def slats(t,p):   # mouth vent: three slots; side vents: slanted
    a=np.abs(t);m=np.minimum.reduce([sdbox(a,p,0,y,15-abs(i-1)*2,1.7,1.6) for i,y in enumerate((-23.5,-28.5,-33.5))]);s=np.minimum.reduce([sdbox(a-.55*(p+27),p,x,-26.5,1.9,5.5-.6*k,1.8) for k,x in enumerate((31,38,45))]);return np.minimum(m,s)
def crown(t,p):a=np.abs(t);return np.minimum(sdbox((a-24)*np.cos(np.radians(p))*1.0,p,0,45,4.2,2.0,1.9),sdbox((a-150)*np.cos(np.radians(p)),p,0,40,5.0,2.0,1.9))
def spoil(t,p):b=180-np.abs(t);return (1-ss(40,62,b)),p
def rad(t,p):
    T,F=np.radians(t),np.radians(p);dx=np.cos(F)*np.cos(T);dy=np.sin(F);dz=np.cos(F)*np.sin(T);n=2.3
    a=np.where(dx>0,.156,.153);b=np.where(dy>0,.147,.165);r=(np.abs(dx/a)**n+np.abs(dy/b)**n+np.abs(dz/.127)**n)**(-1/n);A=np.abs(t)
    r=r+.017*G(p+30,15)*(1-ss(30,70,A))            # chin bar
    r=r-.010*ss(-14,-40,p)*ss(60,100,A)             # drawn in under the ears
    r=r-.005*G(p+18,8)*ss(50,80,A)*(1-ss(110,140,A)) # cheek line
    d=port(t,p);r=r+.0055*(1-ss(-2.2,-.2,d))-.0022*G(d-1.2,1.0)+.0035*G(d-4.2,2.4)*ss(5,12,p)   # visor stands proud, groove, brow
    w,_=spoil(t,p);r=r+w*(.0125*ss(36,19,p)*ss(12.5,16.5,p)+.003*ss(60,30,p)*ss(12,22,p))   # rear spoiler with a sharp lower edge
    r=r-.0045*(1-ss(-1.2,.4,slats(t,p)))-.004*(1-ss(-1.2,.6,crown(t,p)))
    return r
def pt(t,p,k=1.):
    r=rad(t,p)*k;T,F=np.radians(t),np.radians(p);return np.stack([C[0]+r*np.cos(F)*np.cos(T),C[1]+r*np.sin(F),r*np.cos(F)*np.sin(T)],-1)
def nrm(t,p):
    e=.9;pp=np.clip(p,-89,88.5);a=pt(t+e,pp)-pt(t-e,pp);b=pt(t,pp+e)-pt(t,pp-e);n=np.cross(a,b);n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-12;d=pt(t,pp)-C;s=np.sign((n*d).sum(-1,keepdims=True));return n*s
bot=lambda t:-44+7*ss(40,140,np.abs(t))
def shell(cols,rows):
    t=np.array(cols,float);V=[];N=[];U=[];K=[]
    R=[(f,1.,0) for f in rows]+[(1.0,.955,1),(.94,.80,1)]
    for f,k,dk in R:
        p=90-(90-bot(t))*f if not dk else bot(t)-(2 if k>.9 else -6);V.append(pt(t,np.minimum(p,89.5),k));n=nrm(t,p)
        if dk:n=np.tile([0,-1.,0],(len(t),1))*(.8 if k>.9 else 1)+n*(.3 if k>.9 else -.4);n/=np.linalg.norm(n,axis=1,keepdims=True)
        N.append(n);U.append(np.stack([(180-t)/360,(90-p)/150],-1));K.append(np.full(len(t),5 if dk and k<.9 else 3))
    m=len(t);I=[]
    for j in range(len(R)-1):
        for i in range(m-1):a,b,c,d=j*m+i,j*m+i+1,(j+1)*m+i,(j+1)*m+i+1;I+=[(a,b,c),(b,d,c)] if j else [(b,d,c)]
    return np.concatenate(V),np.concatenate(N),np.concatenate(U),np.concatenate(K),np.array(I)
def lathe(c,ax,prof,n,part):   # small round parts: prof = (along, radius)
    ax=np.array(ax,float);ax/=np.linalg.norm(ax);u=np.cross(ax,[0,1,.1]);u/=np.linalg.norm(u);v=np.cross(ax,u);V=[];N=[];I=[];q=len(prof)
    for j,(h,r) in enumerate(prof):
        h0,r0=prof[max(0,j-1)];h1,r1=prof[min(q-1,j+1)];s=np.array([r0-r1,h1-h0],float)*1.;s/=np.hypot(*s)+1e-9
        for i in range(n+1):a=2*np.pi*i/n;d=u*np.cos(a)+v*np.sin(a);V.append(c+ax*h+d*r);w=d*abs(s[1])+ax*(s[0] if s[0] else 0);N.append(w/(np.linalg.norm(w)+1e-9))
    for j in range(q-1):
        for i in range(n):a,b,cc,d=j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i,(j+1)*(n+1)+i+1;I+=[(a,b,cc),(b,d,cc)]
    return np.array(V),np.array(N),np.zeros((len(V),2)),np.full(len(V),part),np.array(I)
def tube(P,r,n,part):
    P=np.array(P,float);V=[];N=[];I=[]
    for j in range(len(P)):
        d=P[min(j+1,len(P)-1)]-P[max(j-1,0)];d/=np.linalg.norm(d);u=np.cross(d,[0,.3,1]);u/=np.linalg.norm(u);v=np.cross(d,u)
        for i in range(n):a=2*np.pi*i/n;w=u*np.cos(a)+v*np.sin(a);V.append(P[j]+w*r);N.append(w)
    for j in range(len(P)-1):
        for i in range(n):a,b=j*n+i,j*n+(i+1)%n;I+=[(a,b,a+n),(b,b+n,a+n)]
    return np.array(V),np.array(N),np.zeros((len(V),2)),np.full(len(V),part),np.array(I)
def join(L):
    o=0;R=[[],[],[],[],[]]
    for a in L:
        for k in range(4):R[k].append(a[k])
        R[4].append(a[4]+o);o+=len(a[0])
    V,N,U,K,I=[np.concatenate(x) for x in R];q=V[I];fn=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);flip=(fn*N[I].sum(1)).sum(1)<0;I[flip]=I[flip][:,::-1];return V,N,U,K,I
def dens(lo,hi,n,f):x=np.linspace(lo,hi,4000);w=np.cumsum(f(x));w=(w-w[0])/(w[-1]-w[0]);return np.interp(np.linspace(0,1,n),w,x)
half=dens(0,180,33,lambda x:1+1.0*G(x-88,10)+.5*G(x-15,5)+.4*G(x-38,12)+.7*G(x-130,16));cols=np.concatenate([-half[::-1],half[1:]])
fr=lambda p:(90-p)/(90+44)
rows=[fr(p) for p in np.sort(dens(-44,89.6,44,lambda x:.55+1.6*G(x-22,5)+1.5*G(x+13,4)+.8*G(x+28,8)+.9*G(x-12,4)))[::-1]]
hi=[shell(cols,rows)]
for s in(-1,1):   # visor pivots and the ear intercom
    c=pt(np.array([93.*s]),np.array([4.5]))[0];ax=nrm(np.array([93.*s]),np.array([4.5]))[0];hi.append(lathe(c-ax*.004,ax,[(0,.0175),(.0085,.0170),(.0100,.0150),(.0100,.0085),(.0085,.0075),(.0085,.0001)],18,13))
c=pt(np.array([-122.]),np.array([-14.]))[0];ax=nrm(np.array([-122.]),np.array([-14.]))[0];hi.append(lathe(c-ax*.003,ax,[(0,.021),(.012,.020),(.015,.017),(.015,.0001)],16,8))
hi.append(tube([c+ax*.012+np.array(d) for d in((0,-.012,0),(-.010,-.035,-.004),(-.018,-.065,.004),(-.012,-.100,.018),(.004,-.130,.034))],.0032,6,8))
lo=[shell(np.linspace(-180,180,19),[fr(p) for p in(89.6,66,46,28,21,12,4,-6,-13,-22,-32,-44)])]
HI,LO=join(hi),join(lo);print('new helmet tris',len(HI[4]),len(LO[4]))
b=open(SRC,'rb').read();n=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+n]);base=4+n;TY={'f4':'<f4','i1':'i1','u1':'u1','u2':'<u2'};blob=b''
for L,r in h['levels'].items():
    A={k:np.frombuffer(b,TY[t],l,base+o).copy() for k,(o,l,t) in r.items()};nv=len(A['part'])
    A={k:(v if k=='index' else v.reshape(nv,-1)) for k,v in A.items()}
    if L[:4]=='crew':
        X=HI if L=='crew0' else LO;keep=~np.isin(A['part'][:,0],(3,4));mp=np.cumsum(keep)-1;I=A['index'].reshape(-1,3);I=mp[I[keep[I].all(1)]];m=len(X[0]);o=keep.sum()
        add={'pos':X[0],'nrm':np.round(X[1]*127),'uv':X[2],'joint':np.tile([5,0,0,0],(m,1)),'weight':np.tile([255,0,0,0],(m,1)),'part':X[3][:,None]}
        for k in add:A[k]=np.concatenate([A[k][keep],add[k].astype(A[k].dtype)])
        A['index']=np.concatenate([I,X[4]+o]).astype('u2').ravel();print(L,'tris',len(A['index'])//3,'verts',o+m)
    q={}
    for k,v in A.items():v=v.ravel();blob+=b'\0'*(-len(blob)%4);q[k]=[len(blob),int(v.size),v.dtype.str[1:]];blob+=v.tobytes()
    h['levels'][L]=q
H=json.dumps(h,separators=(',',':')).encode();H+=b' '*(-(4+len(H))%4);open(OUT,'wb').write(struct.pack('<I',len(H))+H+blob)
# mask: R visor, G height, B dark (vents, gap round the visor)
W_,H_=1024,512;u=(np.arange(W_)+.5)/W_;v=(np.arange(H_)+.5)/H_;t,p=np.meshgrid(180-u*360,90-v*150);d=port(t,p);vis=1-ss(-.5,.5,d);sl=1-ss(-.5,.5,slats(t,p));cr=1-ss(-.5,.6,crown(t,p));w,_=spoil(t,p);und=w*ss(15.5,14,p)*ss(9,12.5,p)
strip=vis*ss(14.8,15.4,p)
g=.5+.22*vis-.34*G(d-1.1,.75)+.12*G(d-3.4,.7)-.34*sl-.3*cr+.06*strip;bk=bot(t);g-=.25*G(p-(bk+5.0),.6)
dark=np.clip(.85*G(d-1.0,.7)+sl+cr+.75*und+ss(1.6,.6,p-bk),0,1)
im=np.stack([vis*(1-strip),np.clip(g,0,1),dark],-1);open(MASK,'wb').write(b'P6 %d %d 255\n'%(W_,H_)+(im*255+.5).astype('u1').tobytes())
