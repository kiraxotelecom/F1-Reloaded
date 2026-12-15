// Procedural buildings: pit building + pit lane, tiered grandstands with crowd and roof, billboards.
// Everything is merged per material, so the whole set costs a handful of draw calls.
import * as THREE from 'three';
import{mergeGeometries}from'../../lib/addons/utils/BufferGeometryUtils.js';

export const PIT={from:-64,to:16,side:-1,wall:2.4,lane:[3.5,15.5],face:16,depth:22,height:10};

let seed=1;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

function canvasTex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
}
const TEAM=['#1e41ff','#00a19c','#dc0000','#ff8000','#006f62','#0090ff','#005aff','#b6babd','#00e701','#c8102e','#ffd700'];
let texCache=null;
function textures(){
  if(texCache)return texCache;seed=99;
  const crowd=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#2b2f36';g.fillRect(0,0,w,h);
    const shirts=['#e8e8e8','#d62828','#f77f00','#fcbf49','#1d3557','#457b9d','#2a9d8f','#111','#ff8000','#00a19c','#1e41ff'];
    for(let r=0;r<8;r++)for(let k=0;k<26;k++){if(rnd()<0.12)continue;const x=k*w/26+rnd()*3,y=r*h/8+6;
      g.fillStyle=shirts[(rnd()*shirts.length)|0];g.fillRect(x,y+9,7,14);
      g.fillStyle=['#f1c27d','#c68642','#8d5524','#e0ac69'][(rnd()*4)|0];g.beginPath();g.arc(x+3.5,y+5,3.6,0,7);g.fill()}});
  const garage=canvasTex(512,256,(g,w,h)=>{
    g.fillStyle='#d9dde2';g.fillRect(0,0,w,h);
    g.fillStyle='#14263b';g.fillRect(0,10,w,100);                                     // upper glazing
    for(let x=0;x<w;x+=32){g.fillStyle='#e6ebf0';g.fillRect(x,10,3,100);
      const gr=g.createLinearGradient(x,10,x+32,110);gr.addColorStop(0,'rgba(140,190,230,.35)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x+3,10,29,100)}
    for(let k=0;k<2;k++){const x=k*w/2;
      g.fillStyle=TEAM[(rnd()*TEAM.length)|0];g.fillRect(x+12,124,w/2-24,16);           // team colour band
      g.fillStyle='#202428';g.fillRect(x+16,144,w/2-32,h-144);                           // garage opening
      g.fillStyle='#3b4148';g.fillRect(x+16,h-26,w/2-32,26);
      g.fillStyle='#8a929b';for(let y=150;y<h-30;y+=12)g.fillRect(x+16,y,w/2-32,1)}});
  const board=canvasTex(512,64,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);g.fillStyle='#111';g.font='bold 40px Arial';g.textBaseline='middle';
    g.fillText('F1 RELOADED',18,h/2+2);g.fillRect(300,14,4,36);g.font='bold 26px Arial';g.fillText('RACE WEEKEND',318,h/2+2)});
  return texCache={crowd,garage,board};
}

// grandstand in local space: x along the track [0,L], y up, z away from the track
function standGeometry(L){
  const steps=7,sd=1.5,sh=0.85,y0=1.6,D=steps*sd,top=y0+steps*sh,roof=top+3.2;
  const seats=[],frame=[];
  const quad=(arr,a,b,c,d,uv)=>arr.push({a,b,c,d,uv});
  for(let k=0;k<steps;k++){const z0=k*sd,z1=z0+sd,y=y0+k*sh;
    quad(seats,[0,y,z0],[L,y,z0],[0,y+sh,z0],[L,y+sh,z0],[0,k/steps,L/6,(k+1)/steps]);          // riser (crowd)
    quad(seats,[0,y+sh,z0],[L,y+sh,z0],[0,y+sh,z1],[L,y+sh,z1],[0,k/steps,L/6,(k+0.3)/steps])}  // tread
  quad(frame,[0,0,0],[L,0,0],[0,y0,0],[L,y0,0]);                    // front wall
  quad(frame,[0,0,D],[L,0,D],[0,roof,D],[L,roof,D]);                // back wall
  quad(frame,[0,roof,-1.5],[L,roof,-1.5],[0,roof,D],[L,roof,D]);    // roof
  quad(frame,[0,roof+0.4,-1.5],[L,roof+0.4,-1.5],[0,roof+0.4,D],[L,roof+0.4,D]);
  quad(frame,[0,roof,-1.5],[L,roof,-1.5],[0,roof+0.4,-1.5],[L,roof+0.4,-1.5]);
  for(const x of[0,L]){quad(frame,[x,0,0],[x,0,D],[x,top,0],[x,roof,D])}                       // side walls
  for(let x=0;x<=L;x+=Math.max(8,L/4))for(const z of[-1.2]){const w=0.25;                     // roof pillars
    quad(frame,[x-w,0,z],[x+w,0,z],[x-w,roof,z],[x+w,roof,z]);quad(frame,[x,0,z-w],[x,0,z+w],[x,roof,z-w],[x,roof,z+w])}
  return{seats:toGeo(seats),frame:toGeo(frame,0x9aa3ad)};
}
function toGeo(quads,hex){
  const pos=[],uv=[],col=[],c=new THREE.Color(hex||0xffffff);
  for(const q of quads){pos.push(...q.a,...q.b,...q.c,...q.b,...q.d,...q.c);
    const[u0,v0,u1,v1]=q.uv||[0,0,1,1];uv.push(u0,v0,u1,v0,u0,v1,u1,v0,u1,v1,u0,v1);for(let k=0;k<6;k++)col.push(c.r,c.g,c.b)}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;
}

// returns {group, keepOut:[[x,z,r]...]} – keepOut circles stop trees growing inside buildings
export function buildScenery(T,{RUNOFF,bridge,P}){
  const{N,M,ang,curv,wl,wr,elev,step}=T,group=new THREE.Group(),keepOut=[],tex=textures();
  const seatsG=[],frameG=[],m4=new THREE.Matrix4(),flip=new THREE.Matrix4().makeScale(1,1,-1);
  // ---- grandstands ----
  const addStand=(i,sd,L)=>{if(bridge(i))return;const o=sd*((sd<0?wl[i]:wr[i])+RUNOFF+3),p=P(i,o),a=ang(i);
    const{seats,frame}=standGeometry(L);
    m4.makeRotationY(-a).setPosition(p[0],p[1],p[2]);if(sd<0)m4.multiply(flip);
    m4.multiply(new THREE.Matrix4().makeTranslation(-L/2,0,0));
    seats.applyMatrix4(m4);frame.applyMatrix4(m4);seatsG.push(seats);frameG.push(frame);
    const n=T.nrm(i);keepOut.push([p[0]+n[0]*sd*6,p[2]+n[1]*sd*6,L/2+10])};
  for(let i=-36;i<=12;i+=12)addStand(M(i),1,step*11.6);                          // main straight, opposite the pits
  for(let i=0,last=-99;i<N;i++){if(Math.abs(curv[i])>1/70&&i-last>30){addStand(i,curv[i]>0?-1:1,40);last=i}}
  // ---- pit building, pit lane and pit wall (left of the main straight) ----
  const garPos=[],garUv=[],strPos=[],strCol=[],c=new THREE.Color();
  const sq=(arr,a,b,cc,d)=>arr.push(...a,...b,...cc,...b,...d,...cc);
  const colq=(hex)=>{c.set(hex);for(let k=0;k<6;k++)strCol.push(c.r,c.g,c.b)};
  let u=0;
  for(let k=PIT.from;k<PIT.to;k++){const i=M(k),j=M(k+1),o=x=>(q=>-(wl[q]+x));
    const f=o(PIT.face),b=o(PIT.face+PIT.depth),H=PIT.height,du=T.seg[i]/24;
    sq(garPos,P(i,f(i)),P(j,f(j)),P(i,f(i),H),P(j,f(j),H));garUv.push(u,0,u+du,0,u,1,u+du,0,u+du,1,u,1);u+=du;
    sq(strPos,P(i,f(i),H),P(j,f(j),H),P(i,b(i),H),P(j,b(j),H));colq(0xb7bcc2);                                  // roof
    sq(strPos,P(i,f(i),H),P(j,f(j),H),P(i,f(i),H+1),P(j,f(j),H+1));colq(0xffffff);                              // parapet
    sq(strPos,P(i,b(i)),P(j,b(j)),P(i,b(i),H),P(j,b(j),H));colq(0x8d949c);                                      // back
    sq(strPos,P(i,o(PIT.lane[0])(i),0.025),P(j,o(PIT.lane[0])(j),0.025),P(i,o(PIT.lane[1])(i),0.025),P(j,o(PIT.lane[1])(j),0.025));colq(0x34383f); // pit lane
    sq(strPos,P(i,o(PIT.lane[1])(i),0.026),P(j,o(PIT.lane[1])(j),0.026),P(i,f(i),0.026),P(j,f(j),0.026));colq(0x6f747b);  // apron
    sq(strPos,P(i,o(PIT.wall)(i)),P(j,o(PIT.wall)(j)),P(i,o(PIT.wall)(i),1.3),P(j,o(PIT.wall)(j),1.3));colq(k%6<3?0xd8d8d8:0x2a6cc8); // pit wall
    if(k%10===0){const p=P(i,f(i)-PIT.depth/2);keepOut.push([p[0],p[2],40])}}
  for(const k of[PIT.from,PIT.to]){const i=M(k),f=-(wl[i]+PIT.face),b=-(wl[i]+PIT.face+PIT.depth);                 // end walls
    sq(strPos,P(i,f),P(i,b),P(i,f,PIT.height),P(i,b,PIT.height));colq(0x8d949c)}
  const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(garPos,3));gg.setAttribute('uv',new THREE.Float32BufferAttribute(garUv,2));gg.computeVertexNormals();
  group.add(new THREE.Mesh(gg,new THREE.MeshLambertMaterial({map:tex.garage,side:THREE.DoubleSide})));
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(strPos,3));sg.setAttribute('color',new THREE.Float32BufferAttribute(strCol,3));sg.computeVertexNormals();
  frameG.push(sg);
  // ---- merge ----
  const crowdMat=new THREE.MeshLambertMaterial({map:tex.crowd,side:THREE.DoubleSide});
  const frameMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  if(seatsG.length){for(const g of seatsG)g.deleteAttribute('color');group.add(new THREE.Mesh(mergeGeometries(seatsG),crowdMat))}
  for(const g of frameG)if(!g.attributes.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  group.add(new THREE.Mesh(mergeGeometries(frameG),frameMat));
  // ---- billboards on the barriers along straights ----
  const bb=new THREE.InstancedMesh(new THREE.PlaneGeometry(12,1.3),new THREE.MeshLambertMaterial({map:tex.board,side:THREE.DoubleSide}),400);
  const dm=new THREE.Object3D(),bc=new THREE.Color();let bi=0;
  for(let i=0;i<N&&bi<400;i+=8){if(Math.abs(curv[i])>1/600||bridge(i))continue;const k=((i-M(PIT.from))%N+N)%N;
    for(const sd of[-1,1]){if(sd===PIT.side&&k<PIT.to-PIT.from)continue;if(((i/8)|0)%2!==(sd>0?0:1))continue;
      const p=P(i,sd*((sd<0?wl[i]:wr[i])+RUNOFF-0.3),1.75);dm.position.set(...p);dm.rotation.set(0,-ang(i)+(sd>0?Math.PI:0),0);dm.updateMatrix();
      bb.setMatrixAt(bi,dm.matrix);bb.setColorAt(bi++,bc.set(TEAM[(i*7+(sd>0?3:0))%TEAM.length]))}}
  bb.count=bi;group.add(bb);
  return{group,keepOut};
}
