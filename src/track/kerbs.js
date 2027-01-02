// Kerbs of the model circuits, built at F1 size where the model only has a flat painted strip:
//  - a ramp from the road edge up to 6 cm with a rounded shoulder, cross ribs you can see and feel, on a concrete edge
//  - red / white blocks painted on concrete: worn on the ribs, chipped, black with rubber where the cars run
//  - a green painted strip behind the exit kerbs, yellow sausage kerbs behind the chicane apexes
// T.__kerb(x,z) gives the kerb under a tyre: {h: height over the road edge, w: metres in from the edge, s: on a sausage}
import * as THREE from 'three';
import{fineEdge}from'./reshape.js';
import{follow}from'./lines.js';

const PROF=[[0,0],[.07,.010],[.30,.022],[.62,.042],[.95,.057],[1.16,.060],[1.30,.050],[1.38,.018],[1.42,-.03]],W=1.42,ROW=.105,RIB=.42,RH=.024;
// a kerb begins and ends in a point (along a drawn line)
const wide=(a,len)=>{const f=Math.max(0,Math.min(1,Math.min(a,len-a)/7));return .05+.95*f*(1.15-.15*f)};
const ribAt=a=>{const f=(a/RIB)-Math.floor(a/RIB);return f<.62?f/.62:1-(f-.62)/.38},ribW=w=>Math.max(0,Math.min(1,(w-.12)/.22,(1.24-w)/.14));
const profile=w=>{for(let k=1;k<PROF.length;k++)if(w<=PROF[k][0]){const[a,b]=PROF[k-1],[c,d]=PROF[k];return b+(d-b)*(w-a)/(c-a)}return 0};
const SAUS={w:.44,h:.115,len:2.1,gap:.32,off:1.56};

// the inner edges of the model's strips as smooth curves in the world: [{side, a0, pts:[[x,y,z]...] every ROW metres, nx.. }]
function edges(T,meshes,attrs,snap){
  const v=new THREE.Vector3(),by={'-1':[],'1':[]};
  for(const m of meshes){attrs(T,m);const pos=m.geometry.attributes.position,trk=m.geometry.attributes.trk.array;m.updateMatrixWorld(true);
    for(let k=0;k<pos.count;k++){v.fromBufferAttribute(pos,k).applyMatrix4(m.matrixWorld);const lat=trk[k*4+1];by[lat<0?-1:1].push([trk[k*4],Math.abs(lat),v.x,v.y,v.z])}}
  const out=[];
  for(const sd of[-1,1]){const L=by[sd].sort((a,b)=>a[0]-b[0]),runs=[];for(const p of L){const r=runs[runs.length-1];if(r&&p[0]-r[r.length-1][0]<14)r.push(p);else runs.push([p])}
    for(const r of runs){const a0=r[0][0],a1=r[r.length-1][0];if(a1-a0<6)continue;
      // the road-side vertices: nearer the road than the middle of the strip around them
      const inner=r.filter(p=>{let lo=1e9,hi=-1e9;for(const q of r)if(Math.abs(q[0]-p[0])<3.2){lo=Math.min(lo,q[1]);hi=Math.max(hi,q[1])}return p[1]<(lo+hi)/2+.02});
      if(inner.length<4)continue;
      // smooth: local straight-line fit over ~2.4 m
      const fit=a=>{const B=2.4;let s0=0,s1=0,s2=0;const y=[0,0,0],z=[0,0,0];for(const p of inner){const d=p[0]-a;if(Math.abs(d)>14)continue;const k=Math.exp(-d*d/(2*B*B))+1e-7;s0+=k;s1+=k*d;s2+=k*d*d;for(let i=0;i<3;i++){y[i]+=k*p[2+i];z[i]+=k*d*p[2+i]}}
        const D=s0*s2-s1*s1;return Math.abs(D)<1e-6?y.map(q=>q/s0):y.map((q,i)=>(s2*q-s1*z[i])/D)};
      const c=[];for(let a=a0;a<a1;a+=.8)c.push(fit(a));c.push(fit(a1));
      // even spacing along the real curve
      const pts=[c[0]];let left=ROW;for(let i=1;i<c.length;i++){let p=c[i-1];const q=c[i];let d=Math.hypot(q[0]-p[0],q[2]-p[2]);while(d>=left){const f=left/d;p=p.map((u,k)=>u+(q[k]-u)*f);pts.push(p);d-=left;left=ROW}left-=d}
      if(pts.length<40)continue;
      const n=pts.map((p,i)=>{const a=pts[Math.max(0,i-6)],b=pts[Math.min(pts.length-1,i+6)],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;return[-dz/l*sd,dx/l*sd,dx/l,dz/l]});   // outwards, along
      if(snap)pts.forEach((p,i)=>{const q=snap(p[0],p[2],sd);if(!q)return;const f=Math.max(0,Math.min(1,(Math.abs(q.d-.22)-.35)/.35)),k=(.215-q.d)*(1-f*f*(3-2*f));p[0]+=q.nx*k;p[2]+=q.nz*k;if(f<.5)n[i]=[q.nx,q.nz,-q.nz*sd,q.nx*sd]});   // the foot on the outer edge of the white line
      out.push({sd,a0,a1,pts,n})}}
  return out}

const cumOf=T=>{if(T.__cum)return T.__cum;const c=[0];for(let i=1;i<T.N;i++)c.push(c[i-1]+T.seg[i-1]);return c};
// kerbs along a drawn white line (T.edge): [side, from, to] in track samples, the foot right behind the line
function alongLine(T,opt){const FE=fineEdge(T),L=FE.length,SUB=L/T.N,cum=cumOf(T);return opt.along.map(([sd,u0,u1])=>{const c=[];
    for(let q=Math.round(u0*SUB);q<=u1*SUB;q++){const{p,n,w,i,f}=FE[(q+L)%L],l=(w+.068)*sd;c.push([p[0]+n[0]*l,T.elev[i]+(T.elev[T.M(i+1)]-T.elev[i])*f,p[1]+n[1]*l])}
    const pts=[c[0]];let left=ROW;for(let i=1;i<c.length;i++){let p=c[i-1];const q=c[i];let d=Math.hypot(q[0]-p[0],q[2]-p[2]);while(d>=left){const f=left/d;p=p.map((u,k)=>u+(q[k]-u)*f);pts.push(p);d-=left;left=ROW}left-=d}
    const n=pts.map((p,i)=>{const a=pts[Math.max(0,i-12)],b=pts[Math.min(pts.length-1,i+12)],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;return[-dz/l*sd,dx/l*sd,dx/l,dz/l]});
    // the foot stands on the tarmac
    const y=pts.map((p,i)=>{const q=n[i];for(const d of[-.16,-.3,-.5]){const b=opt.top0(p[0]+q[0]*d,p[2]+q[1]*d,p[1]);if(b!=null)return b}return p[1]}),Y=even(y,9);
    pts.forEach((p,i)=>p[1]=Y[i]);const at=u=>cum[T.M(Math.round(u))];return{sd,a0:at(u0),a1:at(u1),pts,n}})}
// kerbs given as curves of their own in the circuit's data (kerbPaths): both sides of the island between road and pit lane.
// side: which way it rises, 1 = to the right of its direction. They begin and end in a point
const free=T=>(T.kerbPaths||[]).map(({side,u,p})=>{const c=[];for(let i=0;i<p.length;i+=3)c.push(p.slice(i,i+3));
  const pts=[c[0]];let left=ROW;for(let i=1;i<c.length;i++){let a=c[i-1];const q=c[i];let d=Math.hypot(q[0]-a[0],q[2]-a[2]);while(d>=left){const f=left/d;a=a.map((v,k)=>v+(q[k]-v)*f);pts.push(a);d-=left;left=ROW}left-=d}
  const n=pts.map((_,i)=>{const a=pts[Math.max(0,i-10)],b=pts[Math.min(pts.length-1,i+10)],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;return[-dz/l*side,dx/l*side,dx/l,dz/l]}),cum=cumOf(T);
  return{sd:side,a0:cum[T.M(Math.round(u[0]))],a1:cum[T.M(Math.round(u[1]))],pts,n,point:true}});
const even=(a,r)=>a.map((_,i)=>{let t=0,m=0;for(let k=Math.max(0,i-r);k<=Math.min(a.length-1,i+r);k++){t+=a[k];m++}return t/m});
// how much each column of the profile has to be raised to stay over the turf or tarmac behind the line: [column][row]
function rises(e,cols,len,opt){const L=cols.map(([w,h])=>{if(w<.05||w>1.4)return e.pts.map(()=>0);
    const r=e.pts.map((p,i)=>{const a=i*ROW,q=e.n[i],l=w*wide(a,len),tp=Math.min(1,a/1.6,(len-a)/1.6);let k=0;for(const o of[-.13,0,.13])for(const f of[opt.turfY,opt.top0]){const g=f(p[0]+q[0]*Math.max(.05,l+o),p[2]+q[1]*Math.max(.05,l+o),p[1]);if(g!=null&&Math.abs(g-p[1])<.5)k=Math.max(k,g+Math.min(.035,.01+w*.1)-p[1]-.012-h*tp)}return k});
    return even(r.map((_,i)=>{let m=0;for(let k=Math.max(0,i-9);k<=Math.min(r.length-1,i+9);k++)m=Math.max(m,r[k]);return m}),9)});
  for(let c=1;c<L.length;c++)if(cols[c][0]<=1.4)for(let i=0;i<L[c].length;i++)L[c][i]=Math.max(L[c][i],L[c-1][i]);else L[c]=L[c-1];return L}

const strip=()=>({pos:[],kp:[],td:[],kt:[],idx:[]});
function geo(S){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(S.pos,3));g.setAttribute('kp',new THREE.Float32BufferAttribute(S.kp,4));g.setIndex(S.idx);g.computeVertexNormals();return g}

// opt: green false = no painted strip behind, saus false = no sausage kerbs, paths = only the curves in the data (kerbPaths), bank = follows a banked corner across its width
export function buildKerbs(T,srcMeshes,attrs,U,opt={}){
  const OFF=opt.along?0:opt.tri?.03:.22;   // metres it lies over the road edge (Monza: outside the painted white line)
  const E=[...(opt.along?alongLine(T,opt):opt.paths?[]:edges(T,srcMeshes,attrs,opt.snap&&T.paint?follow(T):null)),...free(T)],g=new THREE.Group(),own=[];g.name='kerbs';const mt=kerbMaterial(U,opt.tri,opt.yellow);own.push(mt);
  const cum=cumOf(T),at=a=>{let lo=0,hi=T.N-1;while(lo<hi){const m=(lo+hi+1)>>1;if(cum[m]<=a)lo=m;else hi=m-1}return lo};
  const hash=new Map(),C=2,sausages=[];
  for(const e of E){const N=e.pts.length,S=strip(),len=N*ROW,blk=len/Math.max(2,Math.round(len/(opt.along?1.9:1.1)));
    // corner of this kerb: apex (inside of a real corner) or exit / entry (outside)
    let cur=0;for(let i=at(e.a0);i<=at(e.a1);i++)if(Math.abs(T.curv[i])>Math.abs(cur))cur=T.curv[i];
    const apex=Math.abs(cur)>.0085&&Math.sign(cur)===e.sd,green=!apex&&opt.green!==false;
    const cols=green?[...PROF.slice(0,-1),[1.40,.012],[2.35,.004],[2.42,-.05]]:PROF.slice();if(opt.tri)cols.unshift([-.02,-.11]);if(opt.along)cols[cols.length-1]=[1.42,-.16];const K=cols.length;e.apex=apex;const up=e.up=opt.along?rises(e,cols,len,opt):null;
    for(let i=0;i<N;i++){const p=e.pts[i],q=e.n[i],a=i*ROW,tp=Math.min(1,a/1.6,(len-a)/1.6),tw=opt.along||e.point?wide(a,len):1,rb=ribAt(a);let tilt=0;
      if(opt.bank){const k=T.M(at(e.a0+(e.a1-e.a0)*i/N)),b=T.pts[k],m=T.nrm(k),s=(p[0]-b[0])*m[0]+(p[2]-b[1])*m[1];tilt=T.ground.heightAt(k,s+e.sd)-T.ground.heightAt(k,s)}
      for(let c=0;c<K;c++){const[w,h]=cols[c];const x=p[0]+q[0]*(w*tw-OFF),z=p[2]+q[1]*(w*tw-OFF);   // 22 cm over the road edge: no gap
        S.pos.push(x,p[1]+(up?up[c][i]:tilt*(w*tw-OFF))+.012+(w<W?h+RH*rb*ribW(w):h)*tp-(1-tp)*.012*(w>1.2),z);S.kp.push(a/blk,w,rb,apex?1:0)}
      const key=Math.floor(p[0]/C)+','+Math.floor(p[2]/C);(hash.get(key)||hash.set(key,[]).get(key)).push([p[0],p[2],q[0],q[1],a,len,0,e.point])}
    for(let i=0;i<N-1;i++)for(let c=0;c<K-1;c++){const A=i*K+c,B=A+K;if(e.sd>0)S.idx.push(A,A+1,B,A+1,B+1,B);else S.idx.push(A,B,A+1,A+1,B,B+1)}
    const G=geo(S),nr=G.attributes.normal;let down=0;for(let k=0;k<nr.count;k++)if(nr.getY(k)<0)down++;
    if(down>nr.count/2){const ix=G.index.array;for(let k=0;k<ix.length;k+=3){const t=ix[k+1];ix[k+1]=ix[k+2];ix[k+2]=t}G.computeVertexNormals()}
    const m=new THREE.Mesh(G,mt);m.receiveShadow=true;m.userData.shadowSet=true;g.add(m);own.push(G);
    // yellow sausage kerbs behind the apex of the slow corners (chicanes)
    if(opt.saus!==false&&apex&&Math.abs(cur)>.019){let best=0,bi=N>>1;for(let i=0;i<N;i+=4){const c=Math.abs(T.curv[at(e.a0+(e.a1-e.a0)*i/N)]);if(c>best){best=c;bi=i}}
      const n=4,tot=n*SAUS.len+(n-1)*SAUS.gap;for(let k=0;k<n;k++){const mid=bi+Math.round((-tot/2+k*(SAUS.len+SAUS.gap)+SAUS.len/2)/ROW);if(mid-10<20||mid+10>N-20)continue;sausages.push({e,mid})}}}
  if(sausages.length){const S=strip(),R=9,L=Math.round(SAUS.len/ROW);
    for(const{e,mid}of sausages){const base=S.pos.length/3;for(let r=0;r<=L;r++){const i=mid-(L>>1)+r,p=e.pts[i],q=e.n[i],f=Math.min(1,Math.min(r,L-r)*ROW/.24),end=Math.sqrt(1-(1-f)*(1-f));
        for(let c=0;c<R;c++){const t=Math.PI*c/(R-1),w=SAUS.off+Math.cos(Math.PI-t)*SAUS.w/2*(.55+.45*end);S.pos.push(p[0]+q[0]*(w-OFF),p[1]+(e.up?e.up[e.up.length-1][i]:0)-.02+Math.pow(Math.sin(t),.8)*(SAUS.h+.02)*end,p[2]+q[1]*(w-OFF));S.kp.push(r/L,w,.5,2)}
        (e.saus||=[]).push(i*ROW)}
      for(let r=0;r<L;r++)for(let c=0;c<R-1;c++){const A=base+r*R+c,B=A+R;if(e.sd>0)S.idx.push(A,A+1,B,A+1,B+1,B);else S.idx.push(A,B,A+1,A+1,B,B+1)}
      for(let r=0;r<=L;r++){const i=mid-(L>>1)+r,p=e.pts[i];for(const o of hash.get(Math.floor(p[0]/C)+','+Math.floor(p[2]/C))||[])if(Math.abs(o[4]-i*ROW)<.02&&o[0]===p[0])o[6]=1}}
    const G=geo(S),nr=G.attributes.normal;let down=0;for(let k=0;k<nr.count;k++)if(nr.getY(k)<0)down++;
    if(down>nr.count/2){const ix=G.index.array;for(let k=0;k<ix.length;k+=3){const t=ix[k+1];ix[k+1]=ix[k+2];ix[k+2]=t}G.computeVertexNormals()}
    const m=new THREE.Mesh(G,mt);m.castShadow=m.receiveShadow=true;m.userData.shadowSet=true;m.name='sausage kerbs';g.add(m);own.push(G)}
  const cells=new Map();   // per cell: every kerb piece in it and round it, gathered once (asked thousands of times when grass is planted)
  T.__kerb=(x,z)=>{const gx=Math.floor(x/C),gz=Math.floor(z/C),ck=gx*65536+gz;let b=null,bd=.12,near=cells.get(ck);
    if(near===undefined){near=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)near.push(...hash.get((gx+i)+','+(gz+j))||[]);if(!near.length)near=null;cells.set(ck,near)}
    if(!near)return null;
    for(const o of near){const dx=x-o[0],dz=z-o[1],w=(dx*o[2]+dz*o[3]+OFF)/(opt.along||o[7]?wide(o[4],o[5]):1);if(w<0||w>2)continue;const al=Math.abs(dx*-o[3]+dz*o[2]);if(al<bd){bd=al;b=[w,o]}}
    if(!b)return null;const[w,o]=b,tp=Math.min(1,o[4]/1.6,(o[5]-o[4])/1.6);
    if(w>W){const d=Math.abs(w-SAUS.off)/(SAUS.w/2+.12);return o[6]&&d<1?{h:SAUS.h*Math.sqrt(1-d*d),w,s:1}:null}
    return{h:Math.max(0,(profile(w)+RH*ribAt(o[4])*ribW(w))*tp),w,s:0}};
  return{group:g,edges:E,dispose(){own.forEach(o=>o.dispose())}}}

// Las Vegas: red blocks with a white heart or diamond, white blocks with a black spade or club
const CARDS=`{float q=mod(floor(vK.x),4.),x=abs((fract(vK.x)-.5)*1.45),y=vK.y-.56,a=fwidth(vK.y)*.8+.006;bool rd=mod(q,2.)>.5;vec3 W=vec3(.80,.795,.77);float d;
   if(q<.5||q>1.5&&q<2.5)y=-y;   // black suits point away from the track
   float hrt=min(length(vec2(x-.125,y-.07))-.150,max((x+abs(y+.02))*.707-.205,y-.07)),stem=max(x-.035-max(0.,-.16-y)*0.-max(0.,y-.16)*.5,max(.08-y,y-.33));
   if(q<.5)d=min(hrt,stem);else if(q<1.5)d=hrt;else if(q<2.5)d=min(min(length(vec2(x,y+.17))-.135,length(vec2(x-.15,y-.05))-.135),stem);else d=(x*1.35+abs(y))*.6-.20;
   paint=mix(rd?vec3(.60,.010,.010):W,rd?W:vec3(.018,.018,.022),(1.-smoothstep(-a,a,d))*(1.-smoothstep(.10,.30,a)));}`;
function kerbMaterial(U,tri,yel){const m=new THREE.MeshStandardMaterial({roughness:.7,metalness:0,...(tri?{polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-10}:{})});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 kp;varying vec4 vK;varying vec3 vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvK=kp;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D aCol,aNrm;uniform float aAvg,aWet;varying vec4 vK;varying vec3 vWP;float kRough;\nfloat lum(vec3 c){return dot(c,vec3(.3,.59,.11));}')
      .replace('#include <map_fragment>',`
  float n1=lum(texture2D(aCol,vWP.xz/.9).rgb)/aAvg,n2=lum(texture2D(aCol,vWP.xz/3.7+.31).rgb)/aAvg,n3=lum(texture2D(aCol,vWP.xz/17.+.7).rgb)/aAvg;
  float w=vK.y,fw=fwidth(vK.x)*.75+.004,ph=fract(vK.x*.5);
  vec3 conc=vec3(.30,.295,.28)*(.7+.3*n1)*(.75+.25*n2);
  float red=smoothstep(.5-fw,.5+fw,ph)*(1.-smoothstep(1.-fw,1.,ph))+smoothstep(fw,0.,ph);
  vec3 paint=mix(${yel?'vec3(.80,.52,.035)':'vec3(.80,.795,.77)'},${tri?'mix(vec3(.60,.010,.010),vec3(.010,.235,.075),step(1.,mod(floor(vK.x*.5+.25),2.)))':'vec3(.60,.010,.010)'},clamp(red,0.,1.));   // tri: every other block green (Italy)
  ${yel==='brazil'?`{float q=mod(vK.x,3.);vec3 W=vec3(.78,.78,.75),G=vec3(.006,.26,.085),Y=vec3(.86,.60,.018);paint=mix(mix(mix(W,G,smoothstep(1.-fw,1.+fw,q)),Y,smoothstep(2.-fw,2.+fw,q)),W,smoothstep(3.-fw,3.,q));}`:''}
  ${yel==='cards'?CARDS:''}   // Interlagos: white, green, yellow
  // worn: on the rib tops, at random chips, and along the edges of the blocks
  float seam=1.-smoothstep(.0,.018+fw,abs(fract(vK.x+.5)-.5));
  float wear=clamp(smoothstep(1.3,1.7,n1*.3+n2*.75)*.6+smoothstep(.86,1.,vK.z)*.10*n2+seam*.4,0.,1.);
  ${tri?'wear*=.22;':yel?'wear*=.3;':''}if(vK.w>1.5){paint=vec3(.86,.40,.0);wear*=.25;seam=0.;}
  bool gr=w>1.405&&vK.w<.5;if(gr){paint=vec3(.022,.125,.045);wear=smoothstep(1.25,1.8,n1*.4+n2*.65)*.3;}
  vec3 c=mix(paint*(.93+.07*n1),conc,wear);
  // rubber: long black streaks where the tyres ride up, dust and grass stain at the back
  float st=lum(texture2D(aCol,vec2(w*1.7+n3*.1,vK.x*.045)).rgb)/aAvg,st2=lum(texture2D(aCol,vec2(w*.75+.4,vK.x*.012+.2)).rgb)/aAvg;
  float ride=vK.w>1.5?.25:smoothstep(-.1,.25,w)*(1.-smoothstep(.55,1.25,w));
  float rub=clamp(ride*(smoothstep(1.0,1.5,st)*.55+smoothstep(1.05,1.45,st2)*.5+.04),0.,.75)*(vK.w>.5?1.:.8)${tri?'*.42':yel?'*.5':''};
  c=mix(c,vec3(.022,.022,.024),rub);
  float ds=smoothstep(.95,1.42,w)*(gr?.35:.6)*(.45+.55*n2);if(vK.w<1.5)c=mix(c,vec3(.17,.145,.095),clamp(ds,0.,${yel?'.25':'.55'}));
  c*=mix(1.,.55+.45*smoothstep(0.,.55,vK.z),step(w,1.3)*smoothstep(.1,.35,w)*(1.-smoothstep(.05,.22,fwidth(vK.x))));   // dirt sits between the ribs
  c*=1.-.35*aWet;kRough=mix(mix(.62,.9,wear),.5,rub);kRough=mix(kRough,.12,aWet);diffuseColor.rgb=c;`)
      .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>${tri?'\nmaterial.specularColor*=mix(.3,1.,aWet);material.specularF90=mix(.15,1.,aWet);':''}`)   // tri: matt paint, no white sheen against the sun
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=kRough;')
      .replace('#include <normal_fragment_maps>',`{vec3 tn=texture2D(aNrm,vWP.xz/.9).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(tn.x*.5,0.,-tn.y*.5,0.)).xyz);}`)};
  m.customProgramCacheKey=()=>'kerb3'+(tri?'t':yel==='cards'?'c':yel?'y':'');return m}
