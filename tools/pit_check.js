// Checks a circuit's pit entry and exit. Run by pit_check.html inside the game's own page, so it tests what the player sees and drives on.
// 22 cars all stop once; where their wheels cross the edge of the track is the opening, and the kerbs, lines and tarmac are checked there.
import * as THREE from 'three';
const R=await import('/src/render.js'),Q=await import('/src/track/track.js'),S=await import('/src/state.js'),AI=await import('/src/ai.js'),{pitLat}=await import('/src/pit.js');
const breathe=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=r;c.port2.postMessage(0)});
const WHEELS=[[1.7,.9],[1.7,-.9],[-1.8,.9],[-1.8,-.9]];

// every triangle near the given points, sorted into 4 m squares once, so thousands of questions about them are quick
function surfaces(list,pts){const K=4,cells=new Map(),key=(i,j)=>i*100003+j;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
  for(const p of pts){const i=Math.floor(p[0]/K),j=Math.floor(p[2]/K);x0=Math.min(x0,i-1);x1=Math.max(x1,i+1);z0=Math.min(z0,j-1);z1=Math.max(z1,j+1);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)if(!cells.has(key(i+a,j+b)))cells.set(key(i+a,j+b),[])}
  const v=new THREE.Vector3(),M=new THREE.Matrix4(),cx=(x0+x1+1)*K/2,cz=(z0+z1+1)*K/2,far=Math.hypot(x1-x0+1,z1-z0+1)*K/2;
  for(const o of list){const g=o.geometry,P=g.attributes.position;if(!P)continue;if(!g.boundingSphere)g.computeBoundingSphere();const ix=g.index,n=ix?ix.count:P.count;
    for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){M.copy(o.matrixWorld);if(o.isInstancedMesh){const I=new THREE.Matrix4();o.getMatrixAt(k,I);M.multiply(I)}
      v.copy(g.boundingSphere.center).applyMatrix4(M);if(Math.hypot(v.x-cx,v.z-cz)>g.boundingSphere.radius*M.getMaxScaleOnAxis()+far)continue;
      const X=new Float32Array(P.count*3);for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(M);X[i*3]=v.x;X[i*3+1]=v.y;X[i*3+2]=v.z}
      const groups=Array.isArray(o.material)?g.groups:[{start:0,count:n,materialIndex:-1}];
      for(const G of groups){const m=G.materialIndex<0?o.material:o.material[G.materialIndex];if(!m)continue;for(let t=G.start;t+2<Math.min(n,G.start+G.count);t+=3){const a=(ix?ix.getX(t):t)*3,b=(ix?ix.getX(t+1):t+1)*3,c=(ix?ix.getX(t+2):t+2)*3;
        const i0=Math.max(x0,Math.floor(Math.min(X[a],X[b],X[c])/K)),i1=Math.min(x1,Math.floor(Math.max(X[a],X[b],X[c])/K)),j0=Math.max(z0,Math.floor(Math.min(X[a+2],X[b+2],X[c+2])/K)),j1=Math.min(z1,Math.floor(Math.max(X[a+2],X[b+2],X[c+2])/K));if(i0>i1||j0>j1)continue;let T=null;
        for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const q=cells.get(key(i,j));if(!q)continue;q.push(T||(T=tri(o,m,X,a,b,c)))}}}}}
  return{near:(x,z)=>cells.get(key(Math.floor(x/K),Math.floor(z/K)))||[]}}
function tri(o,m,X,a,b,c){const A=new THREE.Vector3(X[a],X[a+1],X[a+2]),B=new THREE.Vector3(X[b],X[b+1],X[b+2]),C=new THREE.Vector3(X[c],X[c+1],X[c+2]),d=(B.z-C.z)*(A.x-C.x)+(C.x-B.x)*(A.z-C.z);
  return{o,m,a:A,b:B,c:C,y(x,z){if(Math.abs(d)<1e-9)return null;const p=((B.z-C.z)*(x-C.x)+(C.x-B.x)*(z-C.z))/d,q=((C.z-A.z)*(x-C.x)+(A.x-C.x)*(z-C.z))/d,r=1-p-q;return p<-1e-4||q<-1e-4||r<-1e-4?null:p*A.y+q*B.y+r*C.y}}}

export async function check(id,say=()=>{}){const rows=[],row=(name,ok,text)=>rows.push({name,ok,text});
  say('loading');const T=await Q.loadTrack(id),group=await Q.buildTrackMesh(T,R.scene,()=>{});R.applyEnv(T.info.env);R.resize();
  const N=T.N,P=T.info.pit,at=(u,l,h=0)=>{const i=T.M(Math.floor(u)),j=T.M(i+1),f=u-Math.floor(u),a=T.pts[i],b=T.pts[j],n=T.nrm(i),m=T.nrm(j);return[a[0]+(b[0]-a[0])*f+(n[0]+(m[0]-n[0])*f)*l,T.elev[i]+(T.elev[j]-T.elev[i])*f+h,a[1]+(b[1]-a[1])*f+(n[1]+(m[1]-n[1])*f)*l]};
  const paint=(u,s)=>{const A=s>0?T.paint.r:T.paint.l,i=Math.floor(u),f=u-i;return Math.abs(A[T.M(i)]*(1-f)+A[T.M(i+1)]*f)};
  const near=(u,c)=>{while(u<c-N/2)u+=N;while(u>c+N/2)u-=N;return u};
  const step=T.step,metres=u=>Math.round(u*step);

  // ---- the drive ----
  say('22 cars making a stop');
  Object.assign(S.cfg,{weather:'dry',wxRnd:false});S.resetRace(T,false,null);const G=S.race,me=G.player;Object.assign(G,{form:null,sc:null,intro:0,cdown:.2,laps:6});Object.assign(me,{skill:.93,cons:.95,aggr:.3,pace:.92});
  const take=P.take??P.path[0][0],C=new Map(G.cars.map((c,k)=>[c,{k,in:0,out:0,cells:[],hits:[],worst:0,after:0}])),hurt=c=>c.dmg?Object.values(c.dmg).reduce((a,v)=>a+(typeof v==='number'?v:0),0):0;
  let n=0,t0=performance.now();
  while(G.state!=='end'&&G.raceT<620&&[...C.values()].some(d=>!d.end)){
    let ctl={steer:0,gas:0,brake:0};if(G.state==='race'&&!me.pit&&!me.done&&!me.dnf)ctl={...ctl,...AI.aiControl(me,T,G.cars,1/120)};S.updateRace(1/120,ctl);
    if(++n%4===0)for(const[c,d]of C){if(d.end)continue;if(c.gone||c.dnf){d.end=d.in?'retired near sample '+(d.u|0):'race';continue}   // a crash in the race before the stop says nothing about the pitsd.u=c.idx;
      if(!d.in&&!c.pit){const gap=((take-c.idx)%N+N)%N;if(!c.boxReq&&gap>20&&gap<200&&(c.lap>1||c.lap===1&&d.k%2||c.lap===1&&G.raceT>150))c.boxReq=true;d.d0=hurt(c)}
      if(c.pit&&!d.in)d.in=G.raceT;if(d.in&&!c.pit&&!d.out)d.out=G.raceT;
      if(d.out&&G.raceT-d.out>1.5){d.end='ok';d.worst=hurt(c)-d.d0;continue}
      if(!(d.in||c.boxReq&&((take-c.idx)%N+N)%N<6)||Math.abs((c.z||0)-T.elev[c.idx])>1.5)continue;
      // the wheels over the edge of the track, and any kerb under them; half in and half out is a crossing, a wheel on the line is not
      const w=WHEELS.map(([a,b])=>[c.x+Math.cos(c.h)*a-Math.sin(c.h)*b,c.y+Math.sin(c.h)*a+Math.cos(c.h)*b]),q=w.map(([x,z])=>{const r=T.project(x,z,c.idx),u=r.i+(r.t||0);return{u,s:r.s,o:Math.abs(r.s)-paint(u,r.s)}}),sd=Math.sign(c.s||1),o=q.map(v=>v.o);
      if(Math.min(...o)<.1&&Math.max(...o)>-.1&&Math.abs(c.s)>2){if(Math.min(...o)<-.4&&Math.max(...o)>.4)d.cells.push([(q[0].u+q[2].u)/2,sd,d.stop?1:0]);w.forEach(([x,z],i)=>{const k=T.__kerb&&T.__kerb(x,z);if(k&&k.h>.005)d.hits.push([q[i].u,d.stop?1:0,q[i].o,Math.sign(q[i].s)])})}
      if(c.pit&&Math.hypot(c.vx,c.vy)<.5)d.stop=true}
    if(performance.now()-t0>60){await breathe();t0=performance.now()}}
  const D=[...C.entries()],race=D.filter(([,d])=>d.end==='race'),bad=D.filter(([,d])=>d.end!=='ok'&&d.end!=='race'),dmg=D.filter(([,d])=>d.worst>.03),nam=l=>l.map(([c])=>c.code).join(', ');
  row('All 22 cars stop and rejoin',!bad.length&&race.length<4,bad.length?`${bad.length} did not: `+bad.map(([c,d])=>`${c.code} (${d.end||(d.in?'still in the pits near sample ':'never came in, sample ')+(d.end?'':d.u)})`).join(', '):`${D.length-race.length} in, ${D.length-race.length} out`+(race.length?`; ${nam(race)} crashed in the race before the stop`:''));
  row('No damage in the pits',!dmg.length,dmg.length?nam(dmg):'none');

  // ---- the openings: where the cars were over the edge ----
  const open=[0,1].map(e=>{const c=D.flatMap(([,d])=>d.cells.filter(q=>q[2]===e));if(!c.length)return null;const ref=c[c.length>>1][0],u=c.map(q=>near(q[0],ref)).sort((a,b)=>a-b),sd=c.reduce((a,q)=>a+q[1],0)<0?-1:1;return{a:u[u.length*.04|0],b:u[u.length*.96|0],sd}});
  const label=['Entry','Exit'];
  // what lies on top at a point of the road, by the name of its material
  const vis=[];R.scene.updateMatrixWorld(true);group.traverse(o=>{if(!o.isMesh)return;for(let p=o;p;p=p.parent)if(!p.visible)return;vis.push(o)});
  const nameOf=o=>o.name+' '+(o.material.name||''),flat=vis.filter(o=>!o.isInstancedMesh&&!/fence|\btree|flag|crowd|show|haze|palm|blades/.test(nameOf(o))),solid=vis.filter(o=>!/\btree|flag|crowd|show|haze|blades/.test(nameOf(o)));
  const top=(g,u,l)=>{const p=at(u,l);let best=-1e9,n='nothing';for(const t of g.near(p[0],p[2])){const y=t.y(p[0],p[2]);if(y==null||y>p[1]+1||y<p[1]-.6)continue;const m=t.m,k=y-(m.polygonOffset?m.polygonOffsetFactor*.004:0);if(k>best){best=k;n=t.o.name+'/'+(m.name||'')}}return n};
  const LINE=/line/i,LANE=/pit_lane|service|street/i,seen={};
  // a circuit whose lines and tarmac are painted into one picture (Monza) has no names to go by, so those rows are left to the eye
  const named=id!=='monza',paintRow=(n,ok,t)=>named?row(n,ok,t):rows.push({name:n,ok:null,text:'painted into the road picture, judge by eye'});
  for(const e of[0,1]){const o=open[e];if(!o){row(label[e]+': opening',false,'no car crossed the edge of the track here');continue}say(label[e]+' surfaces');
    const mine=d=>d.hits.filter(q=>q[1]===e&&q[3]===o.sd&&near(q[0],o.a)>o.a-4&&near(q[0],o.a)<o.b+4),deep=Math.max(0,...D.flatMap(([,d])=>mine(d).map(q=>q[2]))),hit=new Set(D.filter(([,d])=>mine(d).length).map(([c])=>c.code)),hu=D.flatMap(([,d])=>mine(d).map(q=>near(q[0],o.a)));
    row(label[e]+': no kerb where cars cross',hit.size<=2,hit.size?`${hit.size} of 22 cars drove over a kerb, samples ${Math.min(...hu).toFixed(0)} to ${Math.max(...hu).toFixed(0)}, up to ${deep.toFixed(1)} m past the line`:`clear for ${metres(o.b-o.a)} m`);
    // the lane leaves the track before the cars do and joins it after them, so the tarmac is looked at a little further than the opening
    const u0=o.a-(e?15:12),u1=o.b+(e?8:15),reach=16,pts=[];for(let u=u0;u<=u1;u+=.5)for(let l=0;l<paint(u,o.sd)+reach;l+=3)pts.push(at(u,l*o.sd));const L=surfaces(flat,pts);let line=0,over=[],stray=[],tot=0,edge={};
    for(let u=u0;u<=u1;u+=.5){const w=paint(u,o.sd),on=u>=o.a&&u<=o.b;if(on){tot++;let ok=false;for(let l=w-.4;l<=w+.41;l+=.05){const n=top(L,u,l*o.sd);edge[n]=(edge[n]||0)+1;ok||=LINE.test(n)}line+=ok}
      const mid=top(L,u,0),r=[.7,1.2,1.7,2.2].map(q=>top(L,u,(w-q)*o.sd));if(r.some(n=>LANE.test(n)&&!LINE.test(n)&&n!==mid))over.push(u);for(let q=.7;q<2.6;q+=.1){const n=top(L,u,(w-q)*o.sd);if(LINE.test(n)&&!/grid/i.test(n)){stray.push(u);break}}}
    seen[e]=edge;
    paintRow(label[e]+': white line on the edge',line/tot>=.2,`${Math.round(100*line/tot)}% of the opening has it`+(line/tot<.9&&line/tot>=.2?' (dashed)':''));
    const span=a=>`samples ${a[0].toFixed(0)} to ${a[a.length-1].toFixed(0)}`;
    paintRow(label[e]+': pit lane does not lie on the track',over.length<4,over.length?span(over):'clear');
    paintRow(label[e]+': no pit line on the track',stray.length<4,stray.length?span(stray):'clear');
    // its length is measured on the ground: where the lane bends away the kerb runs across the samples of the track
    let run=0,best=0,was=null;for(let u=e?u0:o.a-3;u<=(e?o.b:u1);u+=.1){let k=null;for(let l=paint(u,o.sd)+(u<o.a&&!e?.6:2);l<paint(u,o.sd)+reach&&!k;l+=.1){const p=at(u,l*o.sd);if(!(!e&&u<o.a)&&T.__kerb&&T.__kerb(p[0],p[2])||(!e&&u<o.a?/mouth_kerb/:/kerb/i).test(top(L,u,l*o.sd)))k=p}
      if(k){const d=was?Math.hypot(k[0]-was[0],k[2]-was[2]):0;run=d<3?run+d:0}else run=0;was=k;best=Math.max(best,run)}
    const len=Math.round(best);row(label[e]+': guide kerb along the outside',len>=12,len?`${len} m`:'none')}

  // ---- walls that stop a car but cannot be seen, along the pit wall: looked for at the height of a car, a fence above it is not a wall ----
  say('walls');{const sd=Math.sign(P.box.lat),F=P.fence||{from:P.limit[0],to:P.limit[1]},W=[],gone=[];
    for(let u=F.from-10;u<=F.to+18;u+=.5){const w=paint(u,sd),p=at(u,w*sd),q=at(u,(w+1)*sd),dx=q[0]-p[0],dz=q[2]-p[2],d=T.walls.rayDist(p[0],p[2],dx,dz,14,p[1]+.5);if(d<14&&w+d<Math.abs(pitLat(T,near(u,P.path[0][0]+N/2-1))))W.push({u,l:(w+d)*sd,dx,dz,c:at(u,(w+d)*sd)})}
    const L=surfaces(solid,W.map(q=>q.c)),ry=new THREE.Ray(),hit=new THREE.Vector3();
    for(const q of W){const seen=[0,.12,-.12].some(du=>{const c=at(q.u+du,q.l);return[.4,.6].some(h=>{ry.origin.set(c[0]-q.dx*1.3,c[1]+h,c[2]-q.dz*1.3);ry.direction.set(q.dx,0,q.dz).normalize();return L.near(c[0],c[2]).some(t=>ry.intersectTriangle(t.a,t.b,t.c,false,hit)&&hit.distanceTo(ry.origin)<2.6)})});if(!seen)gone.push(q.u)}
    row('No invisible pit wall',gone.length<2,gone.length?`${metres(gone.length*.5)} m cannot be seen, samples ${gone[0]} to ${gone[gone.length-1]}`:'every part can be seen')}

  // ---- the signs a pit lane needs ----
  const names=new Set(vis.map(o=>o.material.name)),miss=[['pit_word','PIT / 80 on the road'],['pit_sign','80 signs'],['pit_cushion','cushion'],['pit_lamp','exit light']].filter(([k])=>!names.has(k)).map(q=>q[1]);
  rows.push({name:'Markings and signs',ok:miss.length?null:true,text:miss.length?'not found: '+miss.join(', '):'all there'});

  // ---- pictures for the eye: smooth curves cannot be judged by numbers ----
  say('pictures');const shots=[],cam=R.camera,snap=(name,pos,look,fov,up)=>{cam.up.set(...(up||[0,1,0]));cam.position.set(...pos);cam.lookAt(...look);cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);R.renderFrame([],[],0,null);R.renderFrame([],[],0,null);shots.push({name,src:R.renderer.domElement.toDataURL('image/jpeg',.86)});cam.up.set(0,1,0)};
  await new Promise(r=>setTimeout(r,2500));
  for(const e of[0,1]){const o=open[e];if(!o)continue;const m=(o.a+o.b)/2,l=(paint(m,o.sd)+2)*o.sd,p=at(m,l),q=at(m+1,l),W=Math.max(40,(o.b-o.a)*step+25);snap(label[e]+' from above',at(m,l,150),p,2*Math.atan(W/2/150)*57.3,[q[0]-p[0],0,q[2]-p[2]]);
    if(e)snap(label[e]+", driver's eye",at(o.a-1,(paint(o.a,o.sd)+2)*o.sd,1.15),at(o.b,(paint(o.b,o.sd)-1)*o.sd,.3),60);else snap(label[e]+", driver's eye",at(o.a-3,(paint(o.a,o.sd)-2.5)*o.sd,1.15),at(o.b,(paint(o.b,o.sd)+1.5)*o.sd,.3),60)}
  return{id,name:T.info.name,rows,shots,open,seen,time:Math.round(G.raceT)}}
