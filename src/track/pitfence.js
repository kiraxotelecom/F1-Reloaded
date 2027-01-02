// The mesh fence on the wall between the grid and the pit lane: steel panels on paired posts whose tops curve towards the track.
// tracks.js pit.fence = {from,to (samples), in: metres behind the face of the wall, base: height where the mesh starts, drop: [sample, metres] height of the wall's foot over the middle of the track}
import * as THREE from'three';
const H=3.75,BEND=.62,PANEL=3.7,GAP=.32;
// side view of a post: height, reach towards the track
const CURVE=[[0,0],[2.55,0],[2.95,.07],[3.3,.22],[3.56,.41],[H,BEND]];

function mesh(){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,512,512);g.strokeStyle='#e6e6e6';g.lineWidth=2;
  const n=32,cw=512/n;for(let k=-40;k<n+40;k++)for(const q of[1,-1]){g.beginPath();g.moveTo(k*cw,0);g.lineTo(k*cw+q*512,512);g.stroke()}
  g.fillStyle='#fff';for(const y of[0,250,506])g.fillRect(0,y,512,6);for(const x of[0,506])g.fillRect(x,0,6,512);
  const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t}

export function buildPitFence(T){const F=T.info.pit&&T.info.pit.fence;if(!F||!T.walls)return null;
  const sd=Math.sign(T.info.pit.box.lat)||-1,pos=[],uv=[],idx=[],pp=[],pn=[],pi=[];
  const drop=u=>{const L=F.drop;if(!L)return 0;let k=0;while(k<L.length-2&&u>L[k+1][0])k++;const[a,p]=L[k],[b,q]=L[k+1];return p+(q-p)*Math.max(0,Math.min(1,(u-a)/(b-a)))};   // the road leans in a bend: the foot of the wall lies lower or higher than the middle of the track
  const at=u=>{const f=u-Math.floor(u),i=T.M(Math.floor(u)),j=T.M(i+1),a=T.pts[i],b=T.pts[j],n=T.nrm(i),m=T.nrm(j),x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f;let nx=(n[0]+(m[0]-n[0])*f)*sd,nz=(n[1]+(m[1]-n[1])*f)*sd;const L=Math.hypot(nx,nz);nx/=L;nz/=L;
    const y=T.elev[i]+(T.elev[j]-T.elev[i])*f+drop(u);let d=T.walls.rayDist(x,z,nx,nz,40,y+.5);return{x,z,y,nx,nz,d}};
  // the face of the wall every half sample; a stray reading takes the middle one of its neighbours
  const S=[];for(let u=F.from;u<=F.to+1e-6;u+=.5)S.push(at(u));const D=S.map((q,i)=>S.slice(Math.max(0,i-3),i+4).map(r=>r.d).sort((a,b)=>a-b)),mid=D.map(a=>a[a.length>>1]);
  const P=u=>{const q=at(u),k=(u-F.from)*2,i=Math.max(0,Math.min(mid.length-1,Math.floor(k))),j=Math.min(mid.length-1,i+1),l=mid[i]+(mid[j]-mid[i])*(k-i)+(F.in||0);return(h,r)=>[q.x+q.nx*(l-r),q.y+h,q.z+q.nz*(l-r)]};
  const bar=(a,b,w)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A).normalize(),u=new THREE.Vector3(d.y>.9?1:0,d.y>.9?0:1,0).cross(d).normalize(),v=d.clone().cross(u),n0=pp.length/3,N=5;
    for(let k=0;k<N;k++){const t=k/N*Math.PI*2,e=u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v,Math.sin(t));for(const q of[A,B]){pp.push(q.x+e.x*w,q.y+e.y*w,q.z+e.z*w);pn.push(e.x,e.y,e.z)}}
    for(let k=0;k<N;k++){const a0=n0+k*2,b0=n0+(k+1)%N*2;pi.push(a0,b0,a0+1,a0+1,b0,b0+1)}};
  const base=F.base??1,du=PANEL/T.step,gap=GAP/T.step;
  for(let u=F.from;u+du<=F.to;u+=du+gap){const a=P(u),b=P(u+du),C=[[base,0],...CURVE.filter(q=>q[0]>base)];
    for(const q of[a,b]){bar(q(base-(F.foot??.15),0),q(CURVE[1][0],0),.034);for(let k=1;k<CURVE.length-1;k++)bar(q(...CURVE[k]),q(...CURVE[k+1]),.034)}
    bar(a(base+.04,0),b(base+.04,0),.02);bar(a(H,BEND),b(H,BEND),.02);
    let v=0;const len=C.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-C[i][0],q[1]-C[i][1]),0);
    for(let k=0;k<C.length-1;k++){const n=pos.length/3,v1=v+Math.hypot(C[k+1][0]-C[k][0],C[k+1][1]-C[k][1])/len;pos.push(...a(...C[k]),...b(...C[k]),...b(...C[k+1]),...a(...C[k+1]));uv.push(0,v,1,v,1,v1,0,v1);idx.push(n,n+1,n+2,n,n+2,n+3);v=v1}}
  const g=new THREE.Group();g.name='pit-fence';const own=[],geo=(p,i,extra)=>{const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(p,3));q.setIndex(i);extra(q);own.push(q);return q};
  const map=mesh(),wire=new THREE.MeshStandardMaterial({name:'fence',color:0x8d9499,alphaMap:map,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,roughness:.7,metalness:.1}),steel=new THREE.MeshStandardMaterial({name:'pit_fence_post',color:0x6f767b,roughness:.6,metalness:.25});own.push(map,wire,steel);
  const m=new THREE.Mesh(geo(pos,idx,q=>{q.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));q.computeVertexNormals()}),wire),s=new THREE.Mesh(geo(pp,pi,q=>q.setAttribute('normal',new THREE.Float32BufferAttribute(pn,3))),steel);
  m.renderOrder=2;m.userData.shadowSet=s.userData.shadowSet=true;s.castShadow=false;s.receiveShadow=true;g.add(m,s);return{group:g,dispose(){own.forEach(o=>o.dispose())}}}
