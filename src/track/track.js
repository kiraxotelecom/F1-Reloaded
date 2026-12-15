// Track: centreline data -> sampled points, curvature, normals; plus the 3D mesh. Units: metres.
import * as THREE from 'three';

export async function loadTrack(id){
  const res=await fetch(new URL(`./data/${id}.json`,import.meta.url));
  if(!res.ok)throw new Error('track '+id+': '+res.status);
  return buildTrack(await res.json());
}

export function buildTrack(d){
  const CP=d.cp,S=d.samples||40,TW=d.width,pts=[];
  // closed Catmull-Rom through the control points
  for(let i=0,n=CP.length;i<n;i++){const p0=CP[(i+n-1)%n],p1=CP[i],p2=CP[(i+1)%n],p3=CP[(i+2)%n];
    for(let s=0;s<S;s++){const t=s/S,t2=t*t,t3=t2*t;
      pts.push([0,1].map(k=>0.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3)))}}
  const N=pts.length,M=i=>(i%N+N)%N;
  const seg=[];let total=0;
  for(let i=0;i<N;i++){const a=pts[i],b=pts[(i+1)%N];seg.push(Math.hypot(b[0]-a[0],b[1]-a[1]));total+=seg[i]}
  const ang=i=>{const a=pts[M(i)],b=pts[M(i+1)];return Math.atan2(b[1]-a[1],b[0]-a[0])};
  const nrm=i=>{const a=ang(i);return[-Math.sin(a),Math.cos(a)]};
  const curv=pts.map((_,i)=>{let d=ang(i+3)-ang(i);while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return Math.abs(d)/(seg[i]*3)});
  const bounds={minx:Infinity,miny:Infinity,maxx:-Infinity,maxy:-Infinity};
  for(const p of pts){bounds.minx=Math.min(bounds.minx,p[0]);bounds.maxx=Math.max(bounds.maxx,p[0]);bounds.miny=Math.min(bounds.miny,p[1]);bounds.maxy=Math.max(bounds.maxy,p[1])}
  // nearest centreline point, searched around the last known index
  function nearest(x,y,idx){let best=Infinity,bi=idx;
    for(let k=-25;k<=25;k++){const i=M(idx+k),dx=x-pts[i][0],dy=y-pts[i][1],dd=dx*dx+dy*dy;if(dd<best){best=dd;bi=i}}
    return[bi,Math.sqrt(best)]}
  return{id:d.id,name:d.name,TW,pts,N,M,seg,total,ang,nrm,curv,bounds,nearest};
}

export function buildTrackMesh(T,scene){
  const{pts,N,TW,nrm,ang,bounds}=T,group=new THREE.Group();
  const grass=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.MeshLambertMaterial({color:0x2f6b36}));
  grass.rotation.x=-Math.PI/2;grass.position.set((bounds.minx+bounds.maxx)/2,-0.05,(bounds.miny+bounds.maxy)/2);group.add(grass);
  function ribbon(o0,o1,y,colorFn){
    const pos=[],col=[],idx=[],nor=[];let v=0;
    for(let i=0;i<N;i++){const j=(i+1)%N,n0=nrm(i),n1=nrm(j),c=new THREE.Color(colorFn(i)),p=pts[i],q=pts[j];
      for(const[pp,nn,o]of[[p,n0,o0],[p,n0,o1],[q,n1,o0],[q,n1,o1]]){pos.push(pp[0]+nn[0]*o,y,pp[1]+nn[1]*o);col.push(c.r,c.g,c.b);nor.push(0,-1,0)}
      idx.push(v,v+1,v+2,v+1,v+3,v+2,v,v+2,v+1,v+1,v+2,v+3);v+=4}
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(idx);
    group.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})))}
  const h=TW/2;
  ribbon(-h,h,0.02,()=>0x3a3f48);                                   // asphalt
  ribbon(-h-1,-h,0.025,i=>i%4<2?0xd3302f:0xf0f0f0);                   // kerbs
  ribbon(h,h+1,0.025,i=>i%4<2?0xd3302f:0xf0f0f0);
  ribbon(-h-7,-h-1,0.01,()=>0x56a05a);ribbon(h+1,h+7,0.01,()=>0x56a05a); // verges
  ribbon(-h+0.3,-h+0.6,0.03,()=>0xffffff);ribbon(h-0.6,h-0.3,0.03,()=>0xffffff); // edge lines
  // barriers, light poles, grandstands
  const bw=h+7.2,dm=new THREE.Object3D();
  const barrier=new THREE.InstancedMesh(new THREE.BoxGeometry(1.4,1,0.3),new THREE.MeshLambertMaterial({color:0xffffff}),N*2);
  const poles=new THREE.InstancedMesh(new THREE.BoxGeometry(0.3,6,0.3),new THREE.MeshLambertMaterial({color:0x888888}),N);
  const stands=new THREE.InstancedMesh(new THREE.BoxGeometry(6,2.6,2.4),new THREE.MeshLambertMaterial({color:0xc83a3a}),N);
  let bi=0,pi=0,si=0;
  const place=(x,y,z,a)=>{dm.position.set(x,y,z);dm.rotation.set(0,-a,0);dm.updateMatrix();return dm.matrix};
  for(let i=0;i<N;i++){const p=pts[i],n=nrm(i),a=ang(i);
    if(i%2===0)for(const sd of[-1,1]){barrier.setMatrixAt(bi,place(p[0]+n[0]*bw*sd,0.5,p[1]+n[1]*bw*sd,a));barrier.setColorAt(bi++,new THREE.Color(i%8<4?0xd3302f:0xffffff))}
    if(i%14===0)poles.setMatrixAt(pi++,place(p[0]+n[0]*(bw+1.4),3,p[1]+n[1]*(bw+1.4),a));
    if(i%22===5){const sd=(i/22|0)%2?1:-1;stands.setMatrixAt(si++,place(p[0]+n[0]*(bw+6)*sd,1.3,p[1]+n[1]*(bw+6)*sd,a));stands.setColorAt(si-1,new THREE.Color([0xc83a3a,0x2a6cc8,0xf2e91a,0x0aa64c][si%4]))}}
  barrier.count=bi;poles.count=pi;stands.count=si;group.add(barrier,poles,stands);
  // start line + gantry
  {const p=pts[0],a=ang(0),n=nrm(0),dark=new THREE.MeshLambertMaterial({color:0x222a38});
    const line=new THREE.Mesh(new THREE.PlaneGeometry(1,TW),new THREE.MeshBasicMaterial({color:0xffffff}));
    line.rotation.order='YXZ';line.rotation.set(-Math.PI/2,-a,0);line.position.set(p[0],0.04,p[1]);group.add(line);
    const g=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.6,TW+3),dark);g.position.set(p[0],5.8,p[1]);g.rotation.y=-a;group.add(g);
    for(const sd of[-1,1]){const l=new THREE.Mesh(new THREE.BoxGeometry(0.6,5.8,0.6),dark);l.position.set(p[0]+n[0]*(h+1.4)*sd,2.9,p[1]+n[1]*(h+1.4)*sd);group.add(l)}}
  scene.add(group);return group;
}
