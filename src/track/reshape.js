// data/monza_edges.json: the painted white lines measured round the lap (p = the middle of the road, metres; cm: c = how far that
// lies from the scan's centreline, l / r = half-widths). The centreline moves there, so it no longer bends where side roads join.
// Changes to the shape of Monza's scanned model: the pit wall, pit lane and pit building stand closer to the grid, and the old
// oval's road that ran beside the way out of the Parabolica is grass. The same rules move the physics data and the picture.
import * as THREE from 'three';
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
export const RESHAPE={monza:{
  shift:{by:6,from:[1086,1106],to:[1166,1202],a:6.4,b:16,far:[170,330]},   // metres; track samples (past the line: 1166+); a..b is squeezed, all beyond b moves
  oval:{from:960,to:1116,edge:[[960,-9],[1030,-9],[1036,-6.4],[1044,-5.16],[1112,-5.16],[1116,-5.4]]}},
  // Mara's paving in front of the garages climbed up to 40 cm above their floors and stopped short of the doors: level with the floor, right up to it
  mara_de_aris:{apron:{mesh:'paving',from:[1041,1045],to:[1087.4,1091.5],z:[1,4.3],up:.055,door:4.42}}};   // samples; z = metres from the box centre
const at=(E,u)=>{if(u<=E[0][0])return E[0][1];for(let k=1;k<E.length;k++)if(u<=E[k][0]){const[a,p]=E[k-1],[b,q]=E[k];return p+(q-p)*(u-a)/(b-a)}return E[E.length-1][1]};

// lateral place -> new lateral place at sample u, and back
export function shiftOf(id){const S=RESHAPE[id]&&RESHAPE[id].shift;if(!S)return null;const amt=u=>S.by*smooth(...S.from,u)*(1-smooth(...S.to,u));
  const fwd=(u,l)=>{const s=amt(u);return!s||l<=S.a?l:l<S.b?l-s*(l-S.a)/(S.b-S.a):l-s*(1-smooth(...S.far,l))},
    inv=(u,l)=>{const s=amt(u);return!s||l<=S.a?l:l<S.b-s?S.a+(l-S.a)*(S.b-S.a)/(S.b-S.a-s):l+s};
  return{fwd,inv,from:S.from[0],to:S.to[1],far:S.far[1]}}
// world point -> [sample (unwrapped), lateral] near samples i0..i1 of the centreline
function placer(pts,i0,i1){const N=pts.length,L=[];for(let i=i0;i<i1;i++){const a=pts[i%N],b=pts[(i+1)%N],dx=b[0]-a[0],dz=b[1]-a[1];L.push([a[0],a[1],dx,dz,dx*dx+dz*dz])}
  const x0=Math.min(...L.map(s=>s[0])),x1=Math.max(...L.map(s=>s[0])),z0=Math.min(...L.map(s=>s[1])),z1=Math.max(...L.map(s=>s[1]));
  const f=(x,z)=>{let best=1e18,r=null;for(let k=0;k<L.length;k++){const s=L[k],px=x-s[0],pz=z-s[1],t=(px*s[2]+pz*s[3])/s[4],c=Math.max(0,Math.min(1,t)),ex=px-s[2]*c,ez=pz-s[3]*c,d=ex*ex+ez*ez;
      if(d<best){best=d;const q=Math.sqrt(s[4]);r=[i0+k+c,(-px*s[3]+pz*s[2])/q,-s[3]/q,s[2]/q,t]}}
    return(r[0]<=i0&&r[4]<0)||(r[0]>=i1&&r[4]>1)?null:r};
  f.near=(x,z,m)=>x>x0-m&&x<x1+m&&z>z0-m&&z<z1+m;return f}

// the edge lines as curves, SUB points to a sample: [{p: middle, n: to the right, w: half-width, i, f}]
export function fineEdge(T,SUB=4){const{N,M}=T,L=[],R=[],out=[],cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  for(let i=0;i<N;i++){const p=T.pts[i],q=T.nrm(i),z=T.nrm(M(i-1)),n=[(q[0]+z[0])/2,(q[1]+z[1])/2];L.push([p[0]-n[0]*T.edge.l[i],p[1]-n[1]*T.edge.l[i]]);R.push([p[0]+n[0]*T.edge.r[i],p[1]+n[1]*T.edge.r[i]])}
  for(let i=0;i<N;i++)for(let k=0;k<SUB;k++){const f=k/SUB,c=Q=>[0,1].map(j=>cr(Q[M(i-1)][j],Q[i][j],Q[M(i+1)][j],Q[M(i+2)][j],f)),a=c(L),b=c(R),w=Math.hypot(b[0]-a[0],b[1]-a[1])/2;out.push({p:[(a[0]+b[0])/2,(a[1]+b[1])/2],n:[(b[0]-a[0])/2/w,(b[1]-a[1])/2/w],w,i,f})}
  return out}
// the centreline in the middle of the painted road; heights and ground follow
function centred(d){const E=d.edges;if(!E||E.n!==d.pts.length)return d;const N=E.n,P=d.prof,n=P.n,c=E.c.map(v=>v/100),h=P.h.slice(),t=[...P.t],pts=[],elev=[];
  for(let i=0;i<N;i++){const at=l=>{const f=Math.max(0,Math.min(n-1.001,(l-P.off0)/P.step)),k=Math.floor(f);return P.h[i*n+k]*(1-f+k)+P.h[i*n+k+1]*(f-k)};
    pts.push(E.p[i]);elev.push(d.elev[i]+(at(c[i])-at(0))/(P.hu||10));
    if(c[i])for(let q=0;q<n;q++){const l=P.off0+q*P.step+c[i];h[i*n+q]=Math.round(at(l));t[i*n+q]=P.t[i*n+Math.max(0,Math.min(n-1,Math.round((l-P.off0)/P.step)))]}}
  return{...d,pts,elev,wl:E.l.map(v=>v/100),wr:E.r.map(v=>v/100),prof:{...P,h,t:t.join('')}}}

export function reshapeData(d){const W=shiftOf(d.id),O=(RESHAPE[d.id]||{}).oval;if(!W||!d.prof)return d;d=centred(d);const N=d.pts.length,P=d.prof,n=P.n,h=P.h.slice(),t=[...P.t],walls=(d.walls||[]).slice();
  for(let u=W.from;u<=W.to;u++){const i=u%N;for(let q=0;q<n;q++){const f=Math.max(0,Math.min(n-1.001,(W.inv(u,P.off0+q*P.step)-P.off0)/P.step)),k=Math.floor(f),e=f-k;h[i*n+q]=Math.round(P.h[i*n+k]*(1-e)+P.h[i*n+k+1]*e);t[i*n+q]=P.t[i*n+Math.round(f)]}}
  // a thin wall must not fall between two cells of the narrower rows
  for(let u=W.from;u<=W.to;u++){const i=u%N;for(let q=0;q<n;q++)if(P.t[i*n+q]==='w'){const k=Math.round((W.fwd(u,P.off0+q*P.step)-P.off0)/P.step);if(k>=0&&k<n)t[i*n+k]='w'}}
  for(let u=O.from;u<=O.to;u++)for(let q=0;q<n;q++){const l=P.off0+q*P.step,o=(u%N)*n+q;if(l<at(O.edge,u)&&(t[o]==='a'||t[o]==='k'))t[o]='g'}
  const pl=placer(d.pts,W.from,W.to);for(let k=0;k<walls.length;k+=6)for(const j of[0,2]){const x=walls[k+j],z=walls[k+j+1];if(!pl.near(x,z,W.far))continue;const r=pl(x,z);if(!r||r[1]<=0||r[1]>W.far)continue;const m=W.fwd(r[0],r[1])-r[1];walls[k+j]=x+r[2]*m;walls[k+j+1]=z+r[3]*m}
  return{...d,prof:{...P,h,t:t.join('')},walls}}

function levelApron(T,root,A){const B=T.info.pit.box.lat,v=new THREE.Vector3(),pl=placer(T.pts,A.from[0]-2,A.to[1]+2);root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isMesh||o.name!==A.mesh)return;const P=o.geometry.attributes.position,F=o.geometry.attributes.normal.clone(),out=new Float32Array(P.count*3),inv=o.matrixWorld.clone().invert(),up=new THREE.Vector3(0,1,0).transformDirection(inv);
    for(let k=0;k<P.count;k++){v.fromBufferAttribute(P,k);const l=v.toArray();v.applyMatrix4(o.matrixWorld);const r=pl(v.x,v.z),z=r?r[1]-B:-99,w=r&&z>A.z[0]&&z<A.z[1]?smooth(...A.from,r[0])*(1-smooth(...A.to,r[0])):0;
      if(w){const i=Math.floor(r[0]),y=T.ground.at(T.M(i),r[0]-i,B,T.step).z+A.up,m=z>3.5?(A.door-z)*w:0;v.x+=r[2]*m;v.z+=r[3]*m;v.y+=(y-v.y)*w;v.applyMatrix4(inv).toArray(l);v.fromBufferAttribute(F,k).lerp(up,w).normalize();F.setXYZ(k,v.x,v.y,v.z)}
      out.set(l,k*3)}
    o.geometry=o.geometry.clone();o.geometry.setAttribute('position',new THREE.BufferAttribute(out,3));o.geometry.setAttribute('normal',F);o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere()})}

export function reshapeModel(T,root){const A=(RESHAPE[T.id]||{}).apron;if(A)levelApron(T,root,A);const W=shiftOf(T.id),O=(RESHAPE[T.id]||{}).oval;if(!W)return;root.updateMatrixWorld(true);const pl=placer(T.pts,W.from,W.to),v=new THREE.Vector3(),seen=new Map(),box=new THREE.Box3();
  root.traverse(o=>{if(!o.isMesh)return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);const c=box.getCenter(new THREE.Vector3()),s=box.getSize(new THREE.Vector3());if(!pl.near(c.x,c.z,W.far+Math.max(s.x,s.z)/2))return;
    const Q=g.attributes.position,out=new Float32Array(Q.count*3),inv=o.matrixWorld.clone().invert();let moved=0;
    for(let k=0;k<Q.count;k++){v.fromBufferAttribute(Q,k);const lx=v.x,ly=v.y,lz=v.z;v.applyMatrix4(o.matrixWorld);const r=pl.near(v.x,v.z,W.far)?pl(v.x,v.z):null,m=r&&r[1]>0&&r[1]<W.far?W.fwd(r[0],r[1])-r[1]:0;
      if(m){v.x+=r[2]*m;v.z+=r[3]*m;v.applyMatrix4(inv);out[k*3]=v.x;out[k*3+1]=v.y;out[k*3+2]=v.z;moved++}else{out[k*3]=lx;out[k*3+1]=ly;out[k*3+2]=lz}}
    if(moved){o.geometry=g.clone();o.geometry.setAttribute('position',new THREE.BufferAttribute(out,3));o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere()}});
  if(O)ovalToGrass(T,root,O);
  // the model's broken strip of concrete along the inside of the long right-handers: plain turf, so the white line has grass right behind it
  let turf=null;const old=[];root.traverse(o=>{if(!o.isMesh||!o.material)return;if(o.material.name==='logoansa')turf||=o.material;else if(o.material.name==='logoansa_83')old.push(o)});if(turf)for(const o of old)o.material=turf}

// the old road's triangles, cut along the track's new edge, become part of the turf
function ovalToGrass(T,root,O){let turf=null;const ROAD=/_(7[79]|8[0-68]|9[345])$/,pl=placer(T.pts,O.from,O.to),v=new THREE.Vector3(),pos=[];root.traverse(o=>{if(!turf&&o.isMesh&&o.material&&o.material.name==='logoansa')turf=o.material});if(!turf)return;
  root.traverse(o=>{if(!o.isMesh||!o.geometry.index||!o.material||!ROAD.test(o.material.name)||/_82$/.test(o.material.name))return;const g=o.geometry,I=g.index.array,A=g.attributes,names=Object.keys(A),keep=[],add=[],n0=A.position.count,wp=[],F=new Float32Array(n0).fill(NaN);let cut=0,next=n0;
    const f=k=>{if(F[k]===F[k])return F[k];v.fromBufferAttribute(A.position,k).applyMatrix4(o.matrixWorld);wp[k]=[v.x,v.y,v.z];if(!pl.near(v.x,v.z,75))return F[k]=1;const r=pl(v.x,v.z);return F[k]=!r||r[1]<-75||v.y-T.elev[T.M(Math.floor(r[0]))]>2.5?1:r[1]-at(O.edge,r[0])};
    const mk=(a,b,t)=>{add.push([a,b,t]);const A0=wp[a],B0=wp[b];wp[next]=A0.map((x,i)=>x+(B0[i]-x)*t);return next++};
    for(let k=0;k<I.length;k+=3){const T3=[I[k],I[k+1],I[k+2]],d=T3.map(f);if(d.every(x=>x>=0)){keep.push(...T3);continue}cut++;
      const on=[],off=[];for(let j=0;j<3;j++){const a=T3[j],b=T3[(j+1)%3],p=d[j],q=d[(j+1)%3];(p>=0?on:off).push(a);if(p>=0!==q>=0){const m=mk(a,b,p/(p-q));on.push(m);off.push(m)}}
      for(let j=1;j+1<on.length;j++)keep.push(on[0],on[j],on[j+1]);for(let j=1;j+1<off.length;j++)for(const q of[off[0],off[j],off[j+1]])pos.push(...wp[q])}
    if(!cut)return;const G=new THREE.BufferGeometry();
    for(const nm of names){const S=A[nm],z=S.itemSize,D=new Float32Array((n0+add.length)*z),get=(k,c)=>S[['getX','getY','getZ','getW'][c]](k);for(let k=0;k<n0;k++)for(let c=0;c<z;c++)D[k*z+c]=get(k,c);add.forEach(([a,b,t],k)=>{for(let c=0;c<z;c++)D[(n0+k)*z+c]=D[a*z+c]+(D[b*z+c]-D[a*z+c])*t});G.setAttribute(nm,new THREE.BufferAttribute(D,z))}
    G.setIndex(keep);o.geometry=G});
  // scraps of the turf mesh that hang in the air over the track (a cable drawn as grass)
  root.traverse(o=>{if(!o.isMesh||o.material!==turf||!o.geometry.index)return;const Q=o.geometry.attributes.position,hi=new Uint8Array(Q.count);let any=0;
    for(let k=0;k<Q.count;k++){v.fromBufferAttribute(Q,k).applyMatrix4(o.matrixWorld);let b=4900,e=null;for(let i=0;i<T.N;i+=5){const p=T.pts[i],d=(p[0]-v.x)**2+(p[1]-v.z)**2;if(d<b){b=d;e=T.elev[i]}}if(e!=null&&v.y-e>6)any=hi[k]=1}
    if(any){const I=o.geometry.index.array,K=[];for(let k=0;k<I.length;k+=3)if(!hi[I[k]]&&!hi[I[k+1]]&&!hi[I[k+2]])K.push(I[k],I[k+1],I[k+2]);o.geometry=o.geometry.clone();o.geometry.setIndex(K)}});
  if(!pos.length)return;const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));G.setIndex([...Array(pos.length/3).keys()]);G.computeVertexNormals();
  const N=G.attributes.normal;for(let k=0;k<N.count;k++)if(N.getY(k)<0)N.setXYZ(k,-N.getX(k),-N.getY(k),-N.getZ(k));
  const m=new THREE.Mesh(G,turf);m.name='old_oval';m.applyMatrix4(root.matrixWorld.clone().invert());root.add(m);T.__oval=pos.length/9}
