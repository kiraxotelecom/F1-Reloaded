// The two ends of Yas Marina's pit lane, laid anew (the model has the lane lying over the race track, its lines crossing the track's and
// the race kerbs running through both openings): the lane ends at the track's edge, its lines are smooth curves, the race kerb stops where
// cars cross and begins again after it, and a kerb leads along the outside of the lane. Picture and kerb bumps only: driving lines and walls stay.
// The lane's two borders come from the model (data/yas_sites.json pit_ends, world [x, z] every ~4 m). Runs before the kerbs are built.
import * as THREE from 'three';
// sd: the side of the track; from, to: the stretch laid anew; bare: no race kerb; kerb: the guide kerb (all in track samples)
const ENDS=[{k:'entry',sd:1,from:1000,to:1033.2,bare:[1002,1021.7],kerb:[1003.6,1022.4]},
  {k:'exit',sd:-1,from:145.4,to:174,bare:[148.8,171.5],kerb:[148.6,170.6]}];
// signs and paint as at the other circuits, built by pitmouth.js (see tracks.js pit.mouth, Bahrain): PIT and 80 on the road, the line where
// the limit begins and ends with its signs, bars in the wedges beside the lane, a cushion on the nose of the pit wall, exit lights
const MARKS={zones:[[1000,1040],[1108,1124]],wipe:[],dash:[],fill:[],lines:[],kerbs:[],
  bars:[[1022.3,1029.4,[[1022,8.4],[1030,8.45]],[[1022,8.95],[1022.4,9.5],[1024.1,11.1],[1026.1,11.4],[1027.3,10.95],[1028.3,10.4],[1030,10]],1.2],[146.2,148.3,[[146,-12.35],[148.3,-9.45],[149,-8.6]],[[146,-8.35],[149,-8.35]],-1.2]],
  across:[[1030,10.1,17.75],[1117,10.5,18.45]],words:[['PIT',1013.4,7.65,2.1,5],['80',1028.3,14.2,2.6,4.6]],
  signs:[['80',1030,18.62],['80',1030,9.2],['80',1117.2,18.75,1]],cushion:[[1031.75,9.9]],lights:[[1115.6,18.75]]};
const LINE=.16,IN=.24,STEP=.5,KERB=1.5;

// a border as a smooth curve every half metre: corners of the model's pieces rounded over ~5 m
function smooth(P){const R=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/STEP));for(let k=0;k<n;k++)R.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}R.push(P[P.length-1]);
  const n=R.length,W=20,G=[...Array(2*W+1)].map((_,i)=>Math.exp(-((i-W)**2)/(2*(5/STEP)**2)));
  return R.map((_,i)=>{const w=Math.min(W,i,n-1-i);let x=0,z=0,s=0;for(let q=-w;q<=w;q++){const g=G[q+W];x+=R[i+q][0]*g;z+=R[i+q][1]*g;s+=g}return[x/s,z/s]})}

export function yasPit(T,root,D){const own=[],v=new THREE.Vector3(),N=T.N;root.updateMatrixWorld(true);
  const mats={};root.traverse(o=>{if(o.isMesh&&/^pit_lane/.test(o.name)&&!Array.isArray(o.material))mats[o.material.name]??=o.material});if(!mats.street||!mats.line)return null;root.traverse(o=>{if(o.isMesh&&o.material.name==='grass')mats.grass??=o.material});
  // world -> [sample, metres from the middle] near an end; and back
  const place=(e,x,z)=>{const c=T.M(Math.round((e.from+e.to)/2)),p=T.pts[c];if((x-p[0])**2+(z-p[1])**2>125**2)return null;const r=T.project(x,z,c);return[r.i+(r.t||0),r.s]};
  const at=(u,l)=>{const i=Math.floor(u),f=u-i,a=T.pts[T.M(i)],b=T.pts[T.M(i+1)],n=T.nrm(T.M(i)),m=T.nrm(T.M(i+1));return[a[0]+(b[0]-a[0])*f+(n[0]+(m[0]-n[0])*f)*l,a[1]+(b[1]-a[1])*f+(n[1]+(m[1]-n[1])*f)*l]};
  const paint=(e,u)=>{const A=e.sd>0?T.paint.r:T.paint.l,i=Math.floor(u),f=u-i;return A[T.M(i)]*(1-f)+A[T.M(i+1)]*f};
  // drop the triangles of a mesh that `cut` names (by its middle); the points go too when `pts` is set, as the kerbs are built from the points
  const trim=(o,cut,pts)=>{const g=o.geometry,P=g.attributes.position,ix=g.index&&g.index.array;if(!ix)return;const keep=[],W=[];for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);W.push([v.x,v.y,v.z])}
    for(let t=0;t<ix.length;t+=3){const a=W[ix[t]],b=W[ix[t+1]],c=W[ix[t+2]];if(!cut((a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3,(a[1]+b[1]+c[1])/3))keep.push(ix[t],ix[t+1],ix[t+2])}
    if(keep.length===ix.length)return;if(!pts){g.setIndex(keep);return}
    const id=new Map(),src=[],nx=keep.map(i=>{if(!id.has(i)){id.set(i,src.length);src.push(i)}return id.get(i)}),G=new THREE.BufferGeometry();
    for(const k in g.attributes){const A=g.attributes[k],s=A.itemSize,d=new Float32Array(src.length*s);src.forEach((i,q)=>{for(let c=0;c<s;c++)d[q*s+c]=A['get'+'XYZW'[c]](i)});G.setAttribute(k,new THREE.BufferAttribute(d,s))}
    G.setIndex(nx);o.geometry=G;own.push(G)};
  root.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;const m=o.material.name,lane=/^pit_lane/.test(o.name)&&(m==='street'||m==='line');if(!lane&&m!=='kerb'&&m!=='runoff_blue')return;
    if(m==='runoff_blue'){const e=ENDS[0];trim(o,(x,z)=>{const q=place(e,x,z);return q&&q[0]>1001&&q[0]<1004&&q[1]>5.9&&q[1]<8.6});return}
    for(const e of ENDS)trim(o,(x,z,y)=>{const q=y>-.5&&place(e,x,z);if(!q||Math.abs(q[1])>40)return false;return lane?q[0]>e.from&&q[0]<e.to-(e.sd>0?1:.4):q[0]>e.bare[0]&&q[0]<e.bare[1]&&q[1]*e.sd>4&&q[1]*e.sd<10},!lane)});

  const S={street:{p:[],i:[]},line:{p:[],i:[]},grass:{p:[],i:[]}},G=new THREE.Group();G.name='pit_ends';
  // a strip between two rows of points (null: a break), the first row on the left as one drives
  const strip=(k,A,B,y)=>{const s=S[k];let prev=-1;A.forEach((a,i)=>{const b=B[i];if(!a||!b){prev=-1;return}const c=s.p.length/3;s.p.push(a[0],y,a[1],b[0],y,b[1]);if(prev>=0)s.i.push(prev,prev+1,c,prev+1,c+1,c);prev=c})};
  // the pit wall's fence begins where the wall itself does (it stood 10 m further on, behind a wall nobody could see)
  if(T.info.pit){T.info.pit.mouth=MARKS;if(T.info.pit.fence)T.info.pit.fence={...T.info.pit.fence,from:1032}}
  T.kerbPaths=[];
  for(const e of ENDS){const d=D[e.k],C={};
    for(const side of['l','r']){const w=smooth(d[side]);C[side]=w.map(p=>[p,place(e,p[0],p[1])]).filter(q=>q[1])}
    const lat=c=>u=>{const L=C[c];let i=1;while(i<L.length-1&&L[i][1][0]<u)i++;const a=L[i-1][1],b=L[i][1],f=Math.max(0,Math.min(1,(u-a[0])/((b[0]-a[0])||1)));return a[1]+(b[1]-a[1])*f},inn=lat(e.sd>0?'l':'r'),out=lat(e.sd>0?'r':'l');
    // under the guide kerb the lane's tarmac goes on, so no turf or paint shows between the kerb's foot and the line
    const kw=u=>{const f=Math.max(0,Math.min(1,Math.min(u-e.kerb[0],e.kerb[1]-u)*T.step/7));return KERB*.8*f};
    const I=[],O=[];for(let u=e.from-(e.sd<0?2.4:0);u<=e.to+1e-6;u+=.1){const l=Math.max(paint(e,u)-.1,inn(u)*e.sd),r=Math.max(out(u)*e.sd+kw(u),e.sd>0&&u>1002.3&&u<1004?paint(e,u)+.21:0);if(r-l<.02){I.push(null);O.push(null);continue}I.push(at(u,l*e.sd));O.push(at(u,r*e.sd))}
    if(e.sd>0){const A=[],B=[];for(let u=1000.94;u<=1004.06;u+=.05){const l=Math.max(paint(e,u)+.2,out(u)+kw(u)-.03),q=paint(e,u)+1.75;A.push(q-l>.02?at(u,l):null);B.push(at(u,q))}strip('grass',A,B,.012)}
    strip('street',e.sd>0?I:O,e.sd>0?O:I,.01);
    // the lines: beside the lane, never on the race track
    for(const side of['l','r']){const L=C[side],o=side==='l'?1:-1,A=[],B=[];L.forEach(([p,q],i)=>{const a=L[Math.max(0,i-2)][0],b=L[Math.min(L.length-1,i+2)][0],h=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/h*o,nz=(b[0]-a[0])/h*o;
        const x=p[0]+nx*IN,z=p[1]+nz*IN,m=place(e,x+nx*LINE/2,z+nz*LINE/2);if(q[0]<e.from-(e.sd<0?1:0)||q[0]>e.to||!m||m[1]*e.sd<paint(e,m[0])-.1){A.push(null);B.push(null);return}A.push([x,z]);B.push([x+nx*LINE,z+nz*LINE])});
      strip('line',o>0?A:B,o>0?B:A,.025)}
    // the guide kerb, foot right behind the outer line
    const c=C[e.sd>0?'r':'l'].filter(q=>q[1][0]>=e.kerb[0]&&q[1][0]<=e.kerb[1]).map(q=>q[0]);T.kerbPaths.push({side:e.sd,u:e.kerb,p:c.flatMap(p=>[p[0],.012,p[1]])})}
  // where the lane begins as a narrow tip, the lawn would be laid over it (realism.js buildLaid): a kerb too short to be built keeps it off,
  // and the turf beside the tip is laid here
  {const g=new THREE.BufferGeometry(),L=[[1002.76,6],[1003.92,6],[1003.92,8],[1002.76,8]].map(([u,l])=>at(u,l));g.setAttribute('position',new THREE.Float32BufferAttribute(L.flatMap(p=>[p[0],-.01,p[1]]),3));g.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));g.setIndex([0,2,1,0,3,2]);
    let km=null;root.traverse(o=>{if(o.isMesh&&o.material.name==='kerb')km=o.material});if(km){const o=new THREE.Mesh(g,km);o.name='pit_tip';own.push(g);G.add(o)}}
  for(const k in S){if(!mats[k])continue;const s=S[k],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(s.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(s.p.map((_,i)=>i%3===1?1:0),3));
    // seen from above
    const a=s.i,p=s.p;for(let t=0;t<a.length;t+=3){const[i,j,m]=[a[t]*3,a[t+1]*3,a[t+2]*3];if((p[j+2]-p[i+2])*(p[m]-p[i])-(p[j]-p[i])*(p[m+2]-p[i+2])<0){const q=a[t+1];a[t+1]=a[t+2];a[t+2]=q}}
    g.setIndex(a);const o=new THREE.Mesh(g,mats[k]);o.name='pit_ends_'+k;o.castShadow=false;o.receiveShadow=true;own.push(g);G.add(o)}
  root.add(G);return{dispose(){own.forEach(o=>o.dispose())}}}
