// Track: centreline JSON -> geometry helpers + 3D mesh. Units: metres. Ground plane is (x, y) in
// physics = (x, z) in three.js; elevation is three.js y. nrm(i) points to the RIGHT of travel.
import * as THREE from 'three';
import{trackInfo}from'../data/tracks.js';
import{buildScenery,PIT}from'./scenery.js';
import{reshapeData,reshapeModel}from'./reshape.js';
import{computeLine}from'./line.js';
import{speedProfile,effGrip}from'../ai.js';
import{GLTFLoader}from'../../lib/addons/loaders/GLTFLoader.js';
import{applyRealism}from'./realism.js';
import{sponsorBoards,repaintBillboards}from'./sponsors.js';

const RUNOFF=12,KERB=1.2,KERB_CURV=1/320,WIDTH_MIN=12,WIDTH_TYPICAL=13.5,WIDTH_MAX=16;

// Ground profile (model circuits): every centreline sample has heights + surface letters across the track
// (columns off0 .. off0+(n-1)*step metres, left to right of travel). a asphalt, k kerb, g grass, s gravel, w barrier.
function makeGround(P,N,M,roadL,roadR){ // roadL/R: half-widths of the model's road mesh (always asphalt)
  const n=P.n,hu=P.hu||10,h=Float32Array.from(P.h,v=>v/hu),t=P.t,wallL=new Float32Array(N),wallR=new Float32Array(N),c=n>>1;
  for(let i=0;i<N;i++){let L=-(c+1)*P.step,R=(c+1)*P.step;
    for(let k=c;k>=0;k--)if(t[i*n+k]==='w'){L=P.off0+k*P.step;break}
    for(let k=c;k<n;k++)if(t[i*n+k]==='w'){R=P.off0+k*P.step;break}
    wallL[i]=L;wallR[i]=R}
  const lerp=(H,i,s)=>{const fx=Math.max(0,Math.min(n-1.001,(s-P.off0)/P.step)),k=Math.floor(fx),f=fx-k;return H[i*n+k]*(1-f)+H[i*n+k+1]*f};
  const zAt=(i,s)=>lerp(h,i,s);
  // driving surface: the model's triangles are noisy (every mesh edge is a small step), so smooth the heights
  // along the track over ~10 m (1-2-3-2-1 over 5 m samples, barrier cells left out) and keep within 6 cm of the
  // real surface: hills and crests stay, mesh noise goes. Pitch/bank come from this and are blended across the step.
  // drivable cells can't stick up above the road: per row, fit a line (camber) through the asphalt cells and cap asphalt
  // at +3 cm and kerbs at +5 cm over it (the model has raised markings/sausage kerbs/scan spikes that bounced the car);
  // then the cells inside the road mesh follow a quadratic fit across the row (camber/crown without 2 m kinks)
  for(let i=0;i<N;i++){const lim=Math.max(roadL[i],roadR[i])+4,xs=[],ys=[];
    for(let k=0;k<n;k++){const so=P.off0+k*P.step;if(Math.abs(so)<=lim&&t[i*n+k]==='a'){xs.push(so);ys.push(h[i*n+k])}}
    if(xs.length<3)continue;let A=0,B=0,use=xs.map(()=>true);
    for(let pass=0;pass<3;pass++){let n0=0,sx=0,sy=0,sxx=0,sxy=0;xs.forEach((x,q)=>{if(!use[q])return;n0++;sx+=x;sy+=ys[q];sxx+=x*x;sxy+=x*ys[q]});
      if(n0<2)break;const den=n0*sxx-sx*sx;B=den?(n0*sxy-sx*sy)/den:0;A=(sy-B*sx)/n0;
      const r=xs.map((x,q)=>Math.abs(ys[q]-A-B*x)),med=[...r].sort((a,b)=>a-b)[r.length>>1];use=r.map(v=>v<=Math.max(0.04,2.5*med))}
    for(let k=0;k<n;k++){const so=P.off0+k*P.step,ty=t[i*n+k],inRoad=so>-roadL[i]+0.3&&so<roadR[i]-0.3;
      if(!inRoad&&(Math.abs(so)>lim||(ty!=='a'&&ty!=='k')))continue;   // inside the road mesh every cell is driven as asphalt
      const cap=A+B*so+(ty==='k'?0.05:0.03);if(h[i*n+k]>cap)h[i*n+k]=cap}
    // inside the road mesh: a smooth camber/crown (quadratic least squares) instead of 2 m steps (kinks between cells)
    const q=[];for(let k=0;k<n;k++){const so=P.off0+k*P.step;if(so>-roadL[i]+0.3&&so<roadR[i]-0.3&&t[i*n+k]!=='w')q.push([so,h[i*n+k],k])}
    if(q.length>=4){let S=[0,0,0,0,0],Y=[0,0,0];for(const[x,y]of q){let p=1;for(let e=0;e<5;e++){S[e]+=p;if(e<3)Y[e]+=y*p;p*=x}}
      const M3=[[S[0],S[1],S[2]],[S[1],S[2],S[3]],[S[2],S[3],S[4]]],det=m=>m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]),D=det(M3);
      if(Math.abs(D)>1e-9){const co=[0,1,2].map(c=>det(M3.map((r,ri)=>r.map((v,ci)=>ci===c?Y[ri]:v)))/D);for(const[x,,k]of q)h[i*n+k]=co[0]+co[1]*x+co[2]*x*x}}}
  const hs=new Float32Array(h.length),W=[1,2,3,2,1];
  for(let i=0;i<N;i++)for(let k=0;k<n;k++){const id=i*n+k;if(t[id]==='w'){hs[id]=h[id];continue}
    let a=0,w=0;for(let d=-2;d<=2;d++){const jd=M(i+d)*n+k;if(t[jd]==='w')continue;a+=h[jd]*W[d+2];w+=W[d+2]}
    hs[id]=h[id]+Math.max(-0.06,Math.min(0.06,a/w-h[id]))}
  const zs=(i,s)=>lerp(hs,i,s);
  const slopeAt=(i,s,step)=>(zs(M(i+1),s)-zs(M(i-1),s))/(2*step),bankAt=(i,s)=>(zs(i,s+2)-zs(i,s-2))/4;
  return{raw:P,wallL,wallR,heightAt:(i,s)=>zAt(i,s),
    // height, surface, pitch slope and roll slope at sample i (+t along the step), lateral offset s
    at(i,t0,s,step){const j=M(i+1),a=zs(M(i-1),s),b=zs(i,s),c2=zs(j,s),d=zs(M(i+2),s),u=t0,u2=u*u,u3=u2*u;
      // Catmull-Rom along the track: no kink at every 5 m sample (linear steps buzzed the body at speed)
      const z=0.5*(2*b+(c2-a)*u+(2*a-5*b+4*c2-d)*u2+(3*b-a-3*c2+d)*u3);
      const fx=Math.round(Math.max(0,Math.min(n-1,(s-P.off0)/P.step)));
      const onRoad=s>-roadL[i]+0.3&&s<roadR[i]-0.3,kind=onRoad||t[i*n+fx]==='w'?'a':t[i*n+fx];
      return{z,kind,slope:slopeAt(i,s,step)*(1-t0)+slopeAt(j,s,step)*t0,bank:bankAt(i,s)*(1-t0)+bankAt(j,s)*t0}}};
}

// Solid barriers (model circuits): 2D line segments [x1,z1,x2,z2,baseY,topY,...] in a 10 m grid for fast lookups
function makeWalls(flat){
  const seg=Float32Array.from(flat),grid=new Map(),C=10,key=(gx,gz)=>gx*100003+gz;
  for(let k=0;k<seg.length;k+=6){
    const x0=Math.floor(Math.min(seg[k],seg[k+2])/C),x1=Math.floor(Math.max(seg[k],seg[k+2])/C),z0=Math.floor(Math.min(seg[k+1],seg[k+3])/C),z1=Math.floor(Math.max(seg[k+1],seg[k+3])/C);
    for(let gx=x0;gx<=x1;gx++)for(let gz=z0;gz<=z1;gz++){const id=key(gx,gz);let a=grid.get(id);if(!a)grid.set(id,a=[]);a.push(k)}}
  // deepest contact of a circle (x,z,r) at height y with any segment standing at that level: {nx,nz,depth}
  function contact(x,z,r,y){
    let best=null;const gx0=Math.floor((x-r)/C),gx1=Math.floor((x+r)/C),gz0=Math.floor((z-r)/C),gz1=Math.floor((z+r)/C),seen=new Set();
    for(let gx=gx0;gx<=gx1;gx++)for(let gz=gz0;gz<=gz1;gz++){const a=grid.get(key(gx,gz));if(!a)continue;
      for(const k of a){if(seen.has(k))continue;seen.add(k);if(seg[k+5]<y+0.3||seg[k+4]>y+2.5)continue; // wall must stand at the car's level and rise above it
        const ax=seg[k],az=seg[k+1],bx=seg[k+2],bz=seg[k+3],dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz||1;
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/L2)),px=ax+dx*t,pz=az+dz*t,ex=x-px,ez=z-pz,d=Math.hypot(ex,ez);
        if(d<r&&(!best||r-d>best.depth))best=d>1e-4?{nx:ex/d,nz:ez/d,depth:r-d}:{nx:-dz/Math.sqrt(L2),nz:dx/Math.sqrt(L2),depth:r}}}
    return best;
  }
  // distance along a ray (x,z)+(dx,dz)*d, d<=maxd, to the first segment standing at height y (base below y+1, top above y+0.3)
  function rayDist(x,z,dx,dz,maxd,y){
    let best=maxd;const seen=new Set();
    for(let d=0;d<=maxd+C;d+=C/2){const gx=Math.floor((x+dx*d)/C),gz=Math.floor((z+dz*d)/C);
      for(let ox=-1;ox<=1;ox++)for(let oz=-1;oz<=1;oz++){const a=grid.get(key(gx+ox,gz+oz));if(!a)continue;
        for(const k of a){if(seen.has(k))continue;seen.add(k);if(seg[k+5]<y+0.3||seg[k+4]>y+1)continue;
          const ax=seg[k],az=seg[k+1],ex=seg[k+2]-ax,ez=seg[k+3]-az,den=dx*ez-dz*ex;if(Math.abs(den)<1e-9)continue;
          const t=((ax-x)*ez-(az-z)*ex)/den,u=((ax-x)*dz-(az-z)*dx)/den;if(t>0&&t<best&&u>=0&&u<=1)best=t}}
      if(d>best)break}
    return best;
  }
  return{count:seg.length/6,contact,rayDist};
}

export async function loadTrack(id){
  const info=trackInfo(id)||{id,name:id,sectors:[1/3,2/3]},res=await fetch(new URL(`./data/${info.data||id}.json`,import.meta.url));   // info.data: another file name than the id
  if(!res.ok)throw new Error('track '+id+': '+res.status);
  const d=await res.json();
  if(info.edges)d.edges=await fetch(new URL(`./data/${id}_edges.json`,import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null);   // the painted edge lines, measured
  if(info.line)d.line=await fetch(new URL(`./data/${id}_line.json`,import.meta.url)).then(r=>r.ok?r.json():null).catch(()=>null);   // optimised racing line (tools/race_line.mjs)
  return buildTrack(rotateStart(d,info.startAt),info);
}
// the lap starts at the circuit's own painted start line (info.startAt metres along the data's index 0): every
// per-sample array is rotated so index 0 sits on that line (timing, grid, start gantry all follow)
export function rotateStart(d,startAt){
  if(!startAt||!d)return d;const N=d.pts.length,k=((Math.round(startAt/d.step)%N)+N)%N;if(!k)return d;
  const rot=a=>a.slice(k).concat(a.slice(0,k));for(const f of['pts','wl','wr','elev'])if(d[f])d[f]=rot(d[f]);
  if(d.prof){const n=d.prof.n,h=d.prof.h,t=d.prof.t;d.prof.h=h.slice(k*n).concat(h.slice(0,k*n));d.prof.t=t.slice(k*n)+t.slice(0,k*n)}
  return d;
}

const wrapA=d=>{while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};

export function buildTrack(d,info){
  d=reshapeData(d);   // Monza: pit side closer to the grid, the old oval's road gone (reshape.js)
  const pts=d.pts,N=pts.length,M=i=>(i%N+N)%N,step=d.step;
  const elev=d.elev||new Array(N).fill(0);
  // Widen: some surveyed widths stop at the white lines (Suzuka/Monza/Spa ~9 m typical). Scale each track so its
  // typical width is WIDTH_TYPICAL and nowhere is narrower than WIDTH_MIN; already-wide parts keep their width.
  const tot=d.wl.map((l,i)=>l+d.wr[i]),med=tot.slice().sort((a,b)=>a-b)[N>>1],k=d.measured?1:Math.max(1,WIDTH_TYPICAL/med); // model tracks: real road width
  const wl=[],wr=[];
  for(let i=0;i<N;i++){const w=tot[i],nw=Math.max(WIDTH_MIN,Math.min(w*k,Math.max(w,WIDTH_MAX))),f=nw/w;wl.push(d.wl[i]*f);wr.push(d.wr[i]*f)}
  const seg=[];let total=0;
  for(let i=0;i<N;i++){const a=pts[i],b=pts[(i+1)%N];seg.push(Math.hypot(b[0]-a[0],b[1]-a[1]));total+=seg[i]}
  const angs=pts.map((_,i)=>{const a=pts[i],b=pts[(i+1)%N];return Math.atan2(b[1]-a[1],b[0]-a[0])});
  const ang=i=>angs[M(i)];
  const nrm=i=>{const a=ang(i);return[-Math.sin(a),Math.cos(a)]};
  // signed curvature (+ = right turn), smoothed over ±3 samples
  const raw=pts.map((_,i)=>wrapA(ang(i+2)-ang(i-2))/(4*step));
  const curv=raw.map((_,i)=>{let s=0;for(let k=-3;k<=3;k++)s+=raw[M(i+k)];return s/7});
  const bounds={minx:Infinity,miny:Infinity,maxx:-Infinity,maxy:-Infinity};
  for(const p of pts){bounds.minx=Math.min(bounds.minx,p[0]);bounds.maxx=Math.max(bounds.maxx,p[0]);bounds.miny=Math.min(bounds.miny,p[1]);bounds.maxy=Math.max(bounds.maxy,p[1])}
  // project a ground point onto the centreline near index idx (keeps cars on their own layer at crossings)
  function project(x,y,idx){
    let best=Infinity,bi=idx;
    for(let k=-25;k<=25;k++){const i=M(idx+k),dx=x-pts[i][0],dy=y-pts[i][1],dd=dx*dx+dy*dy;if(dd<best){best=dd;bi=i}}
    const fa=ang(bi);if((x-pts[bi][0])*Math.cos(fa)+(y-pts[bi][1])*Math.sin(fa)<0)bi=M(bi-1);
    const p=pts[bi],a=ang(bi),rx=x-p[0],ry=y-p[1],j=M(bi+1);
    const t=Math.max(0,Math.min(1,(rx*Math.cos(a)+ry*Math.sin(a))/seg[bi]));
    const lerp=(A)=>A[bi]+(A[j]-A[bi])*t;
    return{i:bi,t,s:-rx*Math.sin(a)+ry*Math.cos(a),z:lerp(elev),wl:lerp(wl),wr:lerp(wr)};
  }
  // kerbs on corners (also counts as track in physics)
  const kerb=pts.map((_,i)=>{let m=0;for(let k=-4;k<=4;k++)m=Math.max(m,Math.abs(curv[M(i+k)]));return m>KERB_CURV});
  const sectorAt=f=>f<info.sectors[0]?0:f<info.sectors[1]?1:2;
  const pit=new Uint8Array(N);for(let k=PIT.from;k<PIT.to;k++)pit[M(k)]=1; // pit building beside the main straight
  const T={kerbPaths:d.kerbPaths,kerb,kerbW:KERB,pit,pitSide:PIT.side,pitWall:PIT.wall,id:d.id,name:info.name,info,step,TW:12,pts,N,M,seg,total,ang,nrm,curv,wl,wr,elev,bounds,project,sectorAt,runoff:RUNOFF,model:d.model||null};
  if(d.walls&&d.walls.length)T.walls=makeWalls(d.walls);
  T.wide=d.prof&&d.prof.n>45?-d.prof.off0-1:39;   // how far from the centre line a car can get (the scanned ground ends there)
  if(d.prof&&MODEL_PAVE[d.id]){const P=d.prof,t=P.t.split('');T.pave=[];
    for(const z of MODEL_PAVE[d.id]){const edges=[];T.pave.push({z,edges});
      for(let m=z.from;m<=z.to+0.01;m+=step){const i=M(Math.round(m/step));let r=z.r,l=z.l;
        if(z.surf==='p'){   // run-off: only up to where the pit lane's asphalt or the pit wall starts in this row (follows its shape)
          let q=0;for(;q<P.n;q++){const off=P.off0+q*P.step;if(off<z.l)continue;const ch=t[i*P.n+q];if(ch!=='a'&&ch!=='k'){l=Math.max(z.l,off-P.step/2);break}}   // start where the track's asphalt ends
          r=z.r;for(;q<P.n;q++){const off=P.off0+q*P.step;if(off>z.r+2)break;const ch=t[i*P.n+q];if(ch==='a'||ch==='w'){r=off-P.step/2;break}}}
        edges.push([l,r]);
        for(let q=0;q<P.n;q++){const off=P.off0+q*P.step,ch=t[i*P.n+q];
          if(off>=l-0.5&&off<=r+0.5&&ch!=='w'&&!(z.surf==='p'&&(ch==='a'||ch==='k')))t[i*P.n+q]=z.surf||'a'}}}
    P.t=t.join('')}
  if(d.prof){T.ground=makeGround(d.prof,N,M,d.wl,d.wr);
    // drivable half-widths from the scan: asphalt/kerb continuing out from the centre (1-cell gaps allowed)
    const P=d.prof,n=P.n,c=n>>1,ext=(i,dir)=>{let k=c,gap=0;
      for(let q=c+dir;q>=0&&q<n;q+=dir){const ch=P.t[i*n+q];if(ch==='a'||ch==='k'){k=q;gap=0}else if(++gap>1||ch==='w')break}
      return Math.abs(k-c)*P.step+P.step/2};
    // and never past a solid barrier (thin walls between the track and a pit exit don't show in the 2 m scan)
    const wallAt=(i,dir,m)=>{if(!T.walls)return m;const q=nrm(i);let d=m;   // also half-way to each neighbour: thin posts stand between samples
      for(const j of[M(i-1),i,M(i+1)]){const a=pts[i],b=pts[j],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;d=Math.min(d,T.walls.rayDist(x,z,q[0]*dir,q[1]*dir,d,elev[i]))}
      return d-0.9};   // room for the car body at an angle
    const OV=info.over??2,L=[],R=[];for(let i=0;i<N;i++){if(d.edges){L.push(Math.max(3.5,wallAt(i,-1,wl[i])));R.push(Math.max(3.5,wallAt(i,1,wr[i])));continue}L.push(Math.max(3.5,wallAt(i,-1,Math.min(wl[i]+OV,ext(i,-1)))));R.push(Math.max(3.5,wallAt(i,1,Math.min(wr[i]+OV,ext(i,1)))))}
    const L0=L.slice(),R0=R.slice();
    for(let p=0;p<3;p++)for(let i=0;i<N;i++){wl[i]=(L[M(i-1)]+2*L[i]+L[M(i+1)])/4;wr[i]=(R[M(i-1)]+2*R[i]+R[M(i+1)])/4;L[i]=wl[i];R[i]=wr[i]}
    for(let i=0;i<N;i++){wl[i]=Math.min(wl[i],L0[i]);wr[i]=Math.min(wr[i],R0[i])}}   // smoothing must not widen past a barrier
  // per-circuit width caps (info.caps: [{from,to,l?,r?}] in sample indices): e.g. Monza's pit entry is not race track
  for(const c of info.caps||[])for(let i=c.from;i<=c.to;i++){const k=M(i);if(c.l!=null)wl[k]=Math.min(wl[k],c.l);if(c.r!=null)wr[k]=Math.min(wr[k],c.r)}
  // pit entry (info.pitEntry.path: [sample, lateral] points, + = right): the track ends at that line, the pit approach is beyond it
  const PE=info.pitEntry&&info.pitEntry.path;if(PE)for(let q=0;q<PE.length-1;q++){const[a0,l0]=PE[q],[a1,l1]=PE[q+1];for(let i=a0;i<=a1;i++){const k=M(i),lat=l0+(l1-l0)*(i-a0)/(a1-a0);wr[k]=Math.min(wr[k],Math.max(0.6,lat-0.4))}}
  if(d.crowd)T.crowd=d.crowd;if(d.pitExit)T.pitExit=exitLane(d.pitExit,info.pit);
  if(d.edges)T.edge={l:d.edges.fl||d.wl,r:d.edges.fr||d.wr,ol:d.wl.slice(),or:d.wr.slice(),kerbs:d.edges.kerbs,c:d.edges.c.map(v=>v/100)};   // l, r: the white line as drawn; ol, or: how far the model's tarmac goes
  T.line=computeLine(T,d.line);
  return T;
}

// a pit exit that leaves the track's side (Yas Marina: a tunnel under the road): points [x, z, height] every 2 m, with the
// speed a car can do at each (d: metres along it)
function exitLane(P,I){const n=P.length,L=[0],v=[];for(let k=1;k<n;k++)L.push(L[k-1]+Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1]));
  const hd=k=>{const a=P[Math.max(0,k-2)],b=P[Math.min(n-1,k+2)];return Math.atan2(b[1]-a[1],b[0]-a[0])};let deep=0;for(let k=0;k<n;k++)if(P[k][2]<-1)deep=k;if(I&&I.slow)deep=I.slow/2;
  for(let k=0;k<n;k++){const a=Math.max(0,k-3),b=Math.min(n-1,k+3),c=Math.abs(wrapA(hd(b)-hd(a)))/(L[b]-L[a]);v.push(Math.min(k<deep?I.speed:70,Math.sqrt(12/Math.max(c,1e-4))))}
  for(let k=1;k<n;k++)v[k]=Math.min(v[k],Math.sqrt(v[k-1]**2+2*8*(L[k]-L[k-1])));for(let k=n-2;k>=0;k--)v[k]=Math.min(v[k],Math.sqrt(v[k+1]**2+2*8*(L[k+1]-L[k])));
  let time=0;for(let k=1;k<n;k++)time+=2*(L[k]-L[k-1])/(v[k]+v[k-1]);
  const at=d=>{d=Math.max(0,Math.min(L[n-1]-.01,d));let k=0,e=n-1;while(e-k>1){const m=(k+e)>>1;L[m]<=d?k=m:e=m}const f=(d-L[k])/(L[k+1]-L[k]),A=P[k],B=P[k+1],h0=hd(k),mix=q=>A[q]+(B[q]-A[q])*f;return{x:mix(0),y:mix(1),z:mix(2),h:h0+wrapA(hd(k+1)-h0)*f,v:v[k]+(v[k+1]-v[k])*f,slope:(B[2]-A[2])/(L[k+1]-L[k])}};
  return{len:L[n-1],time,at,near(x,y){let b=0,bd=1e9;for(let k=0;k<Math.min(n,40);k++){const q=(P[k][0]-x)**2+(P[k][1]-y)**2;if(q<bd){bd=q;b=k}}const p=at(L[b]),dx=x-p.x,dy=y-p.y;return{d:L[b]+dx*Math.cos(p.h)+dy*Math.sin(p.h),off:-dx*Math.sin(p.h)+dy*Math.cos(p.h)}}}}

// ---------- mesh ----------
const COL={asphalt:0x3a3f48,line:0xffffff,kerbR:0xd3302f,kerbW:0xf0f0f0,grass:0x56a05a,runoff:0x7a7e86,concrete:0x9a9a98,deck:0x6d6d6b};

// Per-circuit tables, keyed by track id then material name (names as in assets/tracks/<id>.glb; gltf-transform's dedup
// can merge identical materials under one name, e.g. Spa's asph.001 is drawn as asph-grv.001).
// per-model material tweaks
const MODEL_TWEAKS={suzuka:{'282_94':{visible:false},      // white haze overlay (made the asphalt look patchy/smoothed)
  '282_28':{opacity:0.3},                                  // tyre/skid marks: subtle rubber, not dirt
  '282_69':{roughness:0.92,metalness:0},'282_64':{roughness:0.92,metalness:0}},  // matte asphalt (no sun glare)
  spa:{'asph-grv.001':{roughness:0.92,metalness:0},'asph_new.001':{roughness:0.92,metalness:0}},
  silverstone:{'asphalt.001':{roughness:0.92,metalness:0}},
  bahrain:{'Material_41.001_71':{roughness:0.92,metalness:0}},
  cota:Object.fromEntries(['roada','roada_drs','roadlinewhite','roadpit','roadpitb','roadpitlane','offtracka'].map(n=>[n,{roughness:0.92,metalness:0,color:new THREE.Color(0x5c5c5c)}])),
  marina_bay:{'11001Mtl_14':{roughness:0.92,metalness:0}},
  sepang:{'Sepang691Mtl_22':{roughness:0.92,metalness:0}},nurburgring:{'Object6521Mtl.002':{roughness:0.92,metalness:0}}};   // its asphalt texture is a light detail map
// removed where they lie on the road: grass-blade cards (all), and flat pieces of the merged atlas (a dark shadow band
// on the start straight); upright pieces (trees) stay
const MODEL_OFF_ROAD={suzuka:[{name:'282_92'},{name:'282_93'},{name:'Merged_materials',flatOnly:true}],cota:[{name:'grassc'}],sepang:[{name:'Sepang691Mtl_0',flatOnly:true}]};   // Sepang: terrain grass lying over the road at T5
const MODEL_GRASS={suzuka:'282_60',spa:'GRASS.001',silverstone:'grass.001',monza:'logoansa',bahrain:'Bahrainv3001791Mtl_7',cota:'grassa',marina_bay:'11001Mtl_95',sepang:'Sepang691Mtl_0',nurburgring:'Object6921Mtl.002'};   // texture for the fallback ground grid
// Places where the model's road is missing or covered by a grass skin: paved with the model's own asphalt, and
// counted as asphalt in physics. from/to = metres from the start line, l/r = offsets from the centreline (+ = right).
// surf 'p' = paved run-off: asphalt grip but outside the racing width; tint darkens it.
const MODEL_PAVE={suzuka:[{from:-28,to:102,l:-3.5,r:4.7,mat:'282_69'},
  {from:-155,to:130,l:4.6,r:21,surf:'p',skin:['282_62','282_60','Merged_materials']}],
  monza:[[690,765,-1],[1920,2005,-1],[2330,2420,-1],[2630,2730,-1],[3855,3965,1],[4900,5165,-1]].map(([from,to,s])=>({from,to,l:s<0?-9:3.5,r:s<0?-3.5:9,surf:'p',paint:s}))};   // the green run-off at the corner exits (painted by monza.js); suzuka: grass between the track and the pit lane / pit wall                 // terrain material reused for the hole-filling skirt

// Model circuits (3D model of the real venue, physics data traced from its road by tools/model_track.py):
// the glTF is used as-is (game coords = its coords), lifted so the lowest road point is y = 0.
async function buildModelTrack(T,scene,onStep=()=>{}){
  const tick=async k=>{onStep(k);await new Promise(r=>setTimeout(r,0))};   // loading screen
  const group=new THREE.Group();
  const g=await new Promise((res,rej)=>new GLTFLoader().load('assets/tracks/'+T.model.file,res,undefined,rej));
  const m=g.scene;m.position.y=T.model.y;
  m.traverse(o=>{if(o.isMesh&&o.material){const ms=Array.isArray(o.material)?o.material:[o.material];
    for(const mt of ms){if(mt.map)mt.map.anisotropy=4;if(mt.transparent){mt.depthWrite=false;mt.forceSinglePass=true;   // keep the artist's blending (road overlays are soft see-through layers); one draw, not back+front
        mt.polygonOffset=true;mt.polygonOffsetFactor=-1;mt.polygonOffsetUnits=-4}   // decals lie 1-3 cm over the road: quantized positions would let the road poke through
      const tw=(MODEL_TWEAKS[T.id]||{})[mt.name];if(tw)Object.assign(mt,tw)}}});
  reshapeModel(T,m);await tick(.25);repaintBillboards(T.id,m,T);await tick(.4);
  clearOverRoad(T,m,MODEL_OFF_ROAD[T.id]);
  for(const pv of T.pave||[])if(!pv.z.paint)group.add(pv.z.skin?reskin(T,m,pv):paveStrip(T,m,pv.z,pv.edges));
  group.add(m);await tick(.55);
  group.userData.realism=await applyRealism(T,m).catch(e=>{console.warn('realism',e);return null});   // Phase 4e surfaces (per circuit)
  if(T.ground&&!T.model.whole){const gg=groundGrid(T,m);group.userData.realism?.ground(gg.material);group.add(gg)}
  if(!T.model.whole){const b=T.bounds,size=Math.max(b.maxx-b.minx,b.maxy-b.miny)+6000;
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshLambertMaterial({color:T.info.env?.ground??0x4f6b34}));
  ground.rotation.x=-Math.PI/2;ground.position.set((b.minx+b.maxx)/2,-40,(b.miny+b.maxy)/2);group.add(ground)}
  await tick(.9);group.userData.line=buildLineMeshes(T);group.add(group.userData.line.full,group.userData.line.corners);
  if(!T.model.whole)group.add(sponsorBoards(T,{model:true}));   // whole models have their own boards
  scene.add(group);return group;
}

// Remove triangles of the given materials whose centre lies on the drivable road (+1 m), e.g. grass cards
// the model scattered over the asphalt. Other copies of those materials (off the road) stay.
// Run-off areas: the model's own grass triangles inside the area become dark tarmac (exact shapes, no blocks)
let tarmacTex=null;
function tarmacTexture(){if(tarmacTex)return tarmacTex;const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  g.fillStyle='#4a4c4f';g.fillRect(0,0,256,256);
  for(let k=0;k<9000;k++){const v=60+Math.random()*40|0;g.fillStyle=`rgba(${v},${v},${v+2},${0.25+Math.random()*0.4})`;g.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*1.5,1+Math.random()*1.5)}
  tarmacTex=new THREE.CanvasTexture(c);tarmacTex.wrapS=tarmacTex.wrapT=THREE.RepeatWrapping;tarmacTex.colorSpace=THREE.SRGBColorSpace;tarmacTex.anisotropy=4;return tarmacTex}
function reskin(T,model,{z,edges:E}){
  // widest extent of the neighbouring rows: one short row (stray wall/asphalt cell) must not leave a gap
  const edges=E.map((_,k)=>{let l=1e9,r=-1e9;for(let j=Math.max(0,k-2);j<=Math.min(E.length-1,k+2);j++){l=Math.min(l,E[j][0]);r=Math.max(r,E[j][1])}return[l,r]});
  model.updateMatrixWorld(true);const L=T.N*T.step,skin=new Set(z.skin),out=[],v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],e1=new THREE.Vector3(),e2=new THREE.Vector3();
  let bx0=1e9,bx1=-1e9,bz0=1e9,bz1=-1e9;for(let m=z.from;m<=z.to;m+=T.step){const p=T.pts[T.M(Math.round(m/T.step))];bx0=Math.min(bx0,p[0]);bx1=Math.max(bx1,p[0]);bz0=Math.min(bz0,p[1]);bz1=Math.max(bz1,p[1])}
  bx0-=30;bx1+=30;bz0-=30;bz1+=30;let hint=T.M(Math.round(z.from/T.step));
  const edgeAt=mm=>{const f=(mm-z.from)/T.step,k=Math.max(0,Math.min(edges.length-1,Math.floor(f))),k1=Math.min(edges.length-1,k+1),u=Math.max(0,Math.min(1,f-k));
    return[edges[k][0]+(edges[k1][0]-edges[k][0])*u,edges[k][1]+(edges[k1][1]-edges[k][1])*u]};
  model.traverse(o=>{if(!o.isMesh||!o.geometry.index)return;const mats=[].concat(o.material),geo=o.geometry,idx=geo.index,pos=geo.attributes.position;
    const groups=geo.groups.length?geo.groups:[{start:0,count:idx.count,materialIndex:0}];let n=0;
    for(const g of groups){if(!skin.has(mats[g.materialIndex]?.name))continue;
      for(let t=g.start;t<g.start+g.count;t+=3){if(idx.getX(t)===idx.getX(t+1))continue;
        for(let k=0;k<3;k++)v[k].fromBufferAttribute(pos,idx.getX(t+k)).applyMatrix4(o.matrixWorld);
        const cx=(v[0].x+v[1].x+v[2].x)/3,cz=(v[0].z+v[1].z+v[2].z)/3;if(cx<bx0||cx>bx1||cz<bz0||cz>bz1)continue;
        e1.subVectors(v[1],v[0]);e2.subVectors(v[2],v[0]);e1.cross(e2);if(Math.abs(e1.y)<0.9*e1.length())continue;   // flat ground only
        let best=1e18,bi=hint;for(let k=-40;k<=40;k++){const i=T.M(hint+k),p=T.pts[i],d=(p[0]-cx)**2+(p[1]-cz)**2;if(d<best){best=d;bi=i}}
        if(best>900)for(let i=0;i<T.N;i++){const p=T.pts[i],d=(p[0]-cx)**2+(p[1]-cz)**2;if(d<best){best=d;bi=i}}
        hint=bi;let mm=bi*T.step;if(mm>L/2)mm-=L;if(mm<z.from-3||mm>z.to+3)continue;
        const pr=T.project(cx,cz,bi),[el,er]=edgeAt(mm);if(pr.s<el-1.5||pr.s>er+1.5)continue;
        for(let k=0;k<3;k++)out.push(v[k].x,v[k].y+0.02,v[k].z);
        const a=idx.getX(t);idx.setX(t+1,a);idx.setX(t+2,a);n++}}
    if(n)idx.needsUpdate=true});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));
  const uv=[];for(let k=0;k<out.length;k+=3)uv.push(out[k]/6,out[k+2]/6);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({map:tarmacTexture(),roughness:0.92,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const mesh=new THREE.Mesh(g,mat);mesh.name='runoff_tarmac';mesh.receiveShadow=true;mesh.userData.tris=out.length/9;
  // under-layer 8 cm below the ground: hidden by the model, shows only through holes in it (instead of the fallback grass)
  const cols=6,P=[],U=[],I=[];let rows=0;
  for(let k=0;k<edges.length;k++,rows++){const m=z.from+k*T.step,i=T.M(Math.round(m/T.step)),p=T.pts[i],n=T.nrm(i),[el,er]=edges[k];
    for(let c=0;c<=cols;c++){const off=el-1.5+(er-el+3)*c/cols,h=T.ground.at(i,0,Math.max(-40,Math.min(40,off)),T.step).z-0.08,x=p[0]+n[0]*off,zz=p[1]+n[1]*off;P.push(x,h,zz);U.push(x/6,zz/6)}}
  for(let r=0;r<rows-1;r++)for(let c=0;c<cols;c++){const a=r*(cols+1)+c,b2=a+cols+1;I.push(a,b2,a+1,a+1,b2,b2+1)}
  const ug=new THREE.BufferGeometry();ug.setAttribute('position',new THREE.Float32BufferAttribute(P,3));ug.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));ug.setIndex(I);ug.computeVertexNormals();
  const under=new THREE.Mesh(ug,new THREE.MeshStandardMaterial({map:tarmacTexture(),roughness:0.92,metalness:0,side:THREE.DoubleSide}));under.name='runoff_under';
  const grp=new THREE.Group();grp.add(mesh,under);return grp}

function paveStrip(T,model,z,edges){
  let src=null;model.traverse(o=>{if(!src&&o.isMesh)for(const mm of[].concat(o.material))if(mm.name===z.mat)src=mm});
  const mat=src?src.clone():new THREE.MeshStandardMaterial({color:0x55585c,roughness:0.92});
  if(z.tint)mat.color=new THREE.Color(z.tint);
  mat.polygonOffset=true;mat.polygonOffsetFactor=-2;mat.polygonOffsetUnits=-2;
  if(mat.map){mat.map=mat.map.clone();mat.map.wrapS=mat.map.wrapT=THREE.RepeatWrapping;mat.map.repeat.set(1,1);mat.map.offset.set(0,0);mat.map.needsUpdate=true}
  const cols=8,pos=[],uv=[],ind=[];let rows=0,along=0;
  for(let m=z.from;m<=z.to+0.01;m+=T.step,rows++){const i=T.M(Math.round(m/T.step)),p=T.pts[i],n=T.nrm(i);
    const[el,er]=edges&&edges[rows]?edges[rows]:[z.l,z.r];
    for(let c=0;c<=cols;c++){const off=el+(er-el)*c/cols;
      const h=T.ground?T.ground.at(i,0,off,T.step).z:T.elev[i];
      pos.push(p[0]+n[0]*off,h+(z.lift||0.025),p[1]+n[1]*off);uv.push(0.3+0.4*c/cols,along/12)/* road textures span edge line to edge line across u: plain middle only */}
    along+=T.step}
  for(let r=0;r<rows-1;r++)for(let c=0;c<cols;c++){const a=r*(cols+1)+c,b=a+cols+1;ind.push(a,b,a+1,a+1,b,b+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,mat);mesh.receiveShadow=true;mesh.name='pave';return mesh}

function clearOverRoad(T,root,rules){
  if(!rules||!rules.length)return;
  root.updateMatrixWorld(true);   // quantized models carry their scale in node transforms: world matrices must be current
  const v=new THREE.Vector3(),v1=new THREE.Vector3(),v2=new THREE.Vector3(),byName=Object.fromEntries(rules.map(r=>[r.name,r]));
  root.traverse(o=>{if(!o.isMesh||!o.geometry.index)return;const mats=[].concat(o.material),geo=o.geometry,idx=geo.index,pos=geo.attributes.position;
    const groups=geo.groups.length?geo.groups:[{start:0,count:idx.count,materialIndex:0}];let n=0,hint=0;
    for(const g of groups){const rule=byName[mats[g.materialIndex]?.name];if(!rule)continue;
      for(let t=g.start;t<g.start+g.count;t+=3){
        if(rule.flatOnly){v.fromBufferAttribute(pos,idx.getX(t)).applyMatrix4(o.matrixWorld);v1.fromBufferAttribute(pos,idx.getX(t+1)).applyMatrix4(o.matrixWorld).sub(v);v2.fromBufferAttribute(pos,idx.getX(t+2)).applyMatrix4(o.matrixWorld).sub(v);
          v1.cross(v2);if(Math.abs(v1.y)<0.9*v1.length())continue}
        // test corners, edge midpoints and centre: big (simplified) triangles can reach over the road from beside it
        const P=[];for(let k=0;k<3;k++){v.fromBufferAttribute(pos,idx.getX(t+k)).applyMatrix4(o.matrixWorld);P.push([v.x,v.z])}
        // flat ground skins: only remove triangles centred on the road (the ground beside it has nothing underneath)
        if(rule.flatOnly)P.splice(0,3,[(P[0][0]+P[1][0]+P[2][0])/3,(P[0][1]+P[1][1]+P[2][1])/3]);else P.push([(P[0][0]+P[1][0])/2,(P[0][1]+P[1][1])/2],[(P[1][0]+P[2][0])/2,(P[1][1]+P[2][1])/2],[(P[2][0]+P[0][0])/2,(P[2][1]+P[0][1])/2],[(P[0][0]+P[1][0]+P[2][0])/3,(P[0][1]+P[1][1]+P[2][1])/3]);
        let hit=false;
        for(const[cx,cz]of P){
          let best=1e18,bi=hint;for(let k=-40;k<=40;k++){const i=T.M(hint+k),p=T.pts[i],d=(p[0]-cx)**2+(p[1]-cz)**2;if(d<best){best=d;bi=i}}
          if(best>2500)for(let i=0;i<T.N;i+=3){const p=T.pts[i],d=(p[0]-cx)**2+(p[1]-cz)**2;if(d<best){best=d;bi=i}}
          hint=bi;if(best>2500)continue;const pr=T.project(cx,cz,bi);
          const mg=rule.flatOnly?-0.5:1;if(pr.s>-pr.wl-mg&&pr.s<pr.wr+mg){hit=true;break}}
        if(hit){const a=idx.getX(t);idx.setX(t+1,a);idx.setX(t+2,a);n++}}}   // collapse the triangle
    if(n)idx.needsUpdate=true});
}

// Some model circuits have gaps in their terrain near the track. A 10 m ground grid fills them, textured like the
// model's grass. Each grid point takes the LOWEST ground height of every track section near it (minus 0.8 m), so it
// always stays below every road - where sections cross or run side by side it can never hang over the other one.
function groundGrid(T,model){
  const{N,pts,nrm,bounds:b}=T,G=T.ground,C=20,pad=60,grass=MODEL_GRASS[T.id];
  let mat=null;if(grass)model.traverse(o=>{if(!mat&&o.isMesh)for(const mm of[].concat(o.material))if(mm.name===grass)mat=mm});
  const BK=40,buckets=new Map(),bk=(x,z)=>Math.floor(x/BK)*100003+Math.floor(z/BK);
  for(let i=0;i<N;i+=2){const k=bk(pts[i][0],pts[i][1]);let a=buckets.get(k);if(!a)buckets.set(k,a=[]);a.push(i)}
  const x0=b.minx-pad,z0=b.miny-pad,nx=Math.ceil((b.maxx-b.minx+2*pad)/C)+1,nz=Math.ceil((b.maxy-b.miny+2*pad)/C)+1;
  const H=new Float32Array(nx*nz).fill(NaN);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*C,z=z0+j*C;let h=Infinity,road=Infinity;
    for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){const a=buckets.get(bk(x+dx*BK,z+dz*BK));if(!a)continue;
      for(const k of a){const p=pts[k],q=nrm(k),rx=x-p[0],rz=z-p[1],s=rx*q[0]+rz*q[1],along=Math.abs(rx*q[1]-rz*q[0]);
        if(along>6||Math.abs(s)>70)continue;h=Math.min(h,G.heightAt(k,Math.max(-40,Math.min(40,s))));road=Math.min(road,T.elev[k])}}
    if(h<Infinity)H[j*nx+i]=Math.min(h-0.8,road-1)}   // never above (nearest road - 1 m): it can't cover the track
  // fill points far from the track with their neighbours' heights (a few passes), then the lowest road height
  let lo=Infinity;for(const v of H)if(v===v)lo=Math.min(lo,v);
  for(let pass=0;pass<12;pass++){let changed=false;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const id=j*nx+i;if(H[id]===H[id])continue;
    let s=0,n=0;for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1]]){const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=nx||jj>=nz)continue;const v=H[jj*nx+ii];if(v===v){s+=v;n++}}
    if(n){H[id]=Math.min(s/n,lo+20);changed=true}}if(!changed)break}
  for(let k=0;k<H.length;k++)if(H[k]!==H[k])H[k]=lo-2;
  const pos=[],uv=[],idx=[];
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*C,z=z0+j*C;pos.push(x,H[j*nx+i],z);uv.push(x/8,z/8)}
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b2=a+1,c=a+nx,d=c+1;idx.push(a,c,b2,b2,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  const mtl=new THREE.MeshLambertMaterial({color:mat?0xffffff:(T.info.env?.ground??0x4f6b34)});
  if(mat&&mat.map){mtl.map=mat.map.clone();mtl.map.wrapS=mtl.map.wrapT=THREE.RepeatWrapping;mtl.map.needsUpdate=true}
  return new THREE.Mesh(g,mtl);
}

export async function buildTrackMesh(T,scene,onStep){
  if(T.model)return buildModelTrack(T,scene,onStep);
  const{pts,N,M,nrm,ang,curv,wl,wr,elev,bounds,step}=T,group=new THREE.Group();
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const kerb=T.kerb;
  const bridge=i=>elev[i]>1;
  const P=(i,o,dy=0)=>{const p=pts[i],n=nrm(i);return[p[0]+n[0]*o,elev[i]+dy,p[1]+n[1]*o]};
  // one merged geometry per ~200 m chunk -> frustum culling skips chunks behind the camera
  const CH=40;
  for(let c0=0;c0<N;c0+=CH){
    const pos=[],col=[],tmp=new THREE.Color();
    const quad=(a,b,c,d,hex)=>{pos.push(...a,...b,...c,...b,...d,...c);tmp.set(hex);for(let k=0;k<6;k++)col.push(tmp.r,tmp.g,tmp.b)};
    // flat strip from offset o0 to o1 (functions of index) at height dy
    const strip=(i,o0,o1,dy,hex)=>{const j=M(i+1);quad(P(i,o0(i),dy),P(i,o1(i),dy),P(j,o0(j),dy),P(j,o1(j),dy),hex)};
    const wall=(i,o,y0,y1,hex)=>{const j=M(i+1);quad(P(i,o(i),y0),P(i,o(i),y1),P(j,o(j),y0),P(j,o(j),y1),hex)};
    for(let i=c0;i<Math.min(N,c0+CH);i++){
      const L=k=>-wl[k],R=k=>wr[k];
      strip(i,L,R,0.02,COL.asphalt);
      strip(i,k=>-wl[k]+0.3,k=>-wl[k]+0.55,0.03,COL.line);strip(i,k=>wr[k]-0.55,k=>wr[k]-0.3,0.03,COL.line);
      const kc=(i>>1)%2?COL.kerbR:COL.kerbW,ke=kerb[i]?KERB:0;
      if(ke){strip(i,k=>-wl[k]-KERB,L,0.03,kc);strip(i,R,k=>wr[k]+KERB,0.03,kc)}
      if(bridge(i)){ // deck, side walls and underside
        strip(i,k=>-wl[k]-1,L,0.01,COL.deck);strip(i,R,k=>wr[k]+1,0.01,COL.deck);
        strip(i,k=>-wl[k]-1,k=>wr[k]+1,-0.9,COL.deck);
        wall(i,k=>-wl[k]-1,-0.9,1,COL.concrete);wall(i,k=>wr[k]+1,-0.9,1,COL.concrete);
      }else{
        const rc=kerb[i]?COL.runoff:COL.grass;
        if(T.pit[i])strip(i,k=>-wl[k]-PIT.wall,k=>-wl[k]-ke,0.01,COL.grass);
        else strip(i,k=>-wl[k]-RUNOFF,k=>-wl[k]-ke,0.01,rc);strip(i,k=>wr[k]+ke,k=>wr[k]+RUNOFF,0.01,rc);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    g.computeVertexNormals();g.computeBoundingSphere();
    group.add(new THREE.Mesh(g,mat));
  }
  // ground
  const cx=(bounds.minx+bounds.maxx)/2,cz=(bounds.miny+bounds.maxy)/2,size=Math.max(bounds.maxx-bounds.minx,bounds.maxy-bounds.miny)+3000;
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshLambertMaterial({color:0x2f6b36}));
  ground.rotation.x=-Math.PI/2;ground.position.set(cx,-0.05,cz);group.add(ground);
  // instanced scenery
  const dm=new THREE.Object3D(),C=new THREE.Color();
  const place=(x,y,z,a,sx=1,sy=1,sz=1)=>{dm.position.set(x,y,z);dm.rotation.set(0,-a,0);dm.scale.set(sx,sy,sz);dm.updateMatrix();return dm.matrix};
  const lam=c=>new THREE.MeshLambertMaterial({color:c});
  const barrier=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,0.4),lam(0xffffff),N*2);
  let bi=0;
  for(let i=0;i<N;i++)for(const sd of[-1,1]){if(T.pit[i]&&sd===PIT.side)continue;const o=sd*((sd<0?wl[i]:wr[i])+(bridge(i)?1.2:RUNOFF)),p=P(i,o,0.5),a=ang(i);
    barrier.setMatrixAt(bi,place(p[0],p[1],p[2],a,step*1.02,1,1));barrier.setColorAt(bi++,C.set(i%8<4?0xd3302f:0xffffff))}
  barrier.count=bi;group.add(barrier);
  const poles=new THREE.InstancedMesh(new THREE.BoxGeometry(0.3,7,0.3),lam(0x888888),Math.ceil(N/14)*2);
  let pi=0;for(let i=0;i<N;i+=14){if(bridge(i))continue;for(const sd of[-1,1]){if(T.pit[i]&&sd===PIT.side)continue;const p=P(i,sd*((sd<0?wl[i]:wr[i])+RUNOFF+1.5),3.5);poles.setMatrixAt(pi++,place(p[0],p[1],p[2],0))}}
  poles.count=pi;group.add(poles);
  const{group:sc,keepOut}=buildScenery(T,{RUNOFF,bridge,P});group.add(sc);
  group.userData.line=buildLineMeshes(T);group.add(group.userData.line.full,group.userData.line.corners);
  group.add(sponsorBoards(T,{model:false,RUNOFF}));
  // trees: seeded random, kept clear of the track; round broadleaf crowns + some pines, varied size and colour
  let seed=1234567;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const trunk=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22,0.35,3,6),lam(0x5a4632),700);
  const crownGeo=new THREE.IcosahedronGeometry(3,1);crownGeo.scale(1,0.85,1);
  const crown=new THREE.InstancedMesh(crownGeo,new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true}),700);
  const leaf=[0x2f5d2a,0x3b6b2f,0x4a7a35,0x2a4f2c,0x56803a,0x355e33];
  let ti=0;
  for(let n=0;n<4000&&ti<700;n++){const i=Math.floor(rnd()*N),sd=rnd()<0.5?-1:1,o=sd*((sd<0?wl[i]:wr[i])+RUNOFF+6+rnd()*70),p=P(i,o);
    let ok=true;for(let k=0;k<N;k+=3){const q=pts[k];if((q[0]-p[0])**2+(q[1]-p[2])**2<(RUNOFF+16)**2){ok=false;break}}
    for(const[x,z,r]of keepOut)if((x-p[0])**2+(z-p[2])**2<r*r){ok=false;break}
    if(!ok)continue;const s=0.8+rnd()*0.6;
    const tall=rnd()<0.3,sy=tall?1.7:1;   // some tall, narrow trees (poplar / pine silhouettes)
    trunk.setMatrixAt(ti,place(p[0],1.5*s,p[2],0,s,s,s));
    crown.setMatrixAt(ti,place(p[0],(3+2.6*sy)*s,p[2],rnd()*6,s*(tall?0.6:1)*(0.9+rnd()*0.3),s*sy,s*(tall?0.6:1)*(0.9+rnd()*0.3)));
    crown.setColorAt(ti++,new THREE.Color(leaf[(rnd()*leaf.length)|0]).multiplyScalar(0.85+rnd()*0.3))}
  trunk.count=crown.count=ti;group.add(trunk,crown);
  // start line + gantry
  {const a=ang(0),dark=lam(0x222a38),w=wl[0]+wr[0],mid=(wr[0]-wl[0])/2,p=P(0,mid,0.035);
    const line=new THREE.Mesh(new THREE.PlaneGeometry(1,w),new THREE.MeshBasicMaterial({color:0xffffff}));
    line.rotation.order='YXZ';line.rotation.set(-Math.PI/2,-a,0);line.position.set(...p);group.add(line);
    const g=new THREE.Mesh(new THREE.BoxGeometry(0.8,0.8,w+4),dark);g.position.set(p[0],7,p[2]);g.rotation.y=-a;group.add(g);
    for(const sd of[-1,1]){const q=P(0,sd<0?-wl[0]-2:wr[0]+2,3.5),l=new THREE.Mesh(new THREE.BoxGeometry(0.8,7,0.8),dark);l.position.set(...q);group.add(l)}}
  scene.add(group);return group;
}

// Racing line guide: one smooth, soft-edged ribbon on the asphalt along the racing line, with faint arrows pointing the way.
// Live colour: every point compares the car's speed now with the safe speed there (which already includes the braking
// distance), blended green -> yellow -> red, so the red starts where you have to brake and turns green again as you slow
// down. Fades out under the car and in the distance. Corners mode: only braking zones and corners, fading in and out.
function buildLineMeshes(T){
  const{N,M,elev}=T,{pts}=T.line,{v,zone}=speedProfile(T);
  const U={uSp:{value:0},uCar:{value:new THREE.Vector2(1e9,1e9)},uFwd:{value:new THREE.Vector2(1,0)},uCars:{value:Array.from({length:8},()=>new THREE.Vector4(1e9,1e9,1,0))}};
  // centre points every ~1.25 m on a Catmull-Rom curve through the line's 5 m samples (no corners in the ribbon)
  const SUB=4,R=N*SUB,cx=new Float32Array(R),cz=new Float32Array(R),cy=new Float32Array(R),sv=new Float32Array(R),al=new Float32Array(R),Q=i=>(i+R)%R;
  const cr=(a,b,c,d,t)=>0.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  for(let i=0;i<N;i++)for(let k=0;k<SUB;k++){const t=k/SUB,q=i*SUB+k,A=pts[M(i-1)],B=pts[i],C=pts[M(i+1)],D=pts[M(i+2)],j=M(i+1);
    cx[q]=cr(A[0],B[0],C[0],D[0],t);cz[q]=cr(A[1],B[1],C[1],D[1],t);sv[q]=v[i]+(v[j]-v[i])*t;al[q]=q&&(al[q-1]+Math.hypot(cx[q]-cx[q-1],cz[q]-cz[q-1]));
    const e=elev[i]+(elev[j]-elev[i])*t;cy[q]=(T.__surfY&&T.__surfY(cx[q],cz[q],e))??(T.__roadY&&T.__roadY(cx[q],cz[q]))??e}
  // even out the small steps of the road's facets, never below the road
  const up=new Float32Array(R);{const hi=cy.map((_,q)=>Math.max(cy[Q(q-2)],cy[Q(q-1)],cy[q],cy[Q(q+1)],cy[Q(q+2)]));for(let q=0;q<R;q++){let s=0;for(let k=-4;k<=4;k++)s+=hi[Q(q+k)];up[q]=Math.max(cy[Q(q-1)],cy[q],cy[Q(q+1)],s/9)+0.035}}
  // corners mode: 1 in braking zones and corners, eased over ~25 m either side
  const near=new Float32Array(R);{const on=Float32Array.from({length:R},(_,q)=>zone[Math.floor(q/SUB)]?1:0),w=20;let s=0;for(let k=-w;k<=w;k++)s+=on[Q(k)];for(let q=0;q<R;q++){near[q]=s/(2*w+1);s+=on[Q(q+w+1)]-on[Q(q-w)]}}
  const make=onlyCorners=>{const pos=[],side=[],uv=[],vs=[],idx=[];
    for(let q=0;q<=R;q++){const i=Q(q),a=Q(i-1),b=Q(i+1),dx=cx[b]-cx[a],dz=cz[b]-cz[a],L=Math.hypot(dx,dz)||1,y=up[i],f=onlyCorners?Math.min(1,near[i]*2):1,d=q===R?al[R-1]+1.25:al[i];
      for(const w of[-1,1]){pos.push(cx[i],y,cz[i]);side.push(-dz/L*w,dx/L*w);uv.push(w,d,f);vs.push(sv[i])}
      if(q<R&&(f>0||onlyCorners&&near[b]>0)){const o=q*2;idx.push(o,o+2,o+1,o+1,o+2,o+3)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('side',new THREE.Float32BufferAttribute(side,2));
    g.setAttribute('luv',new THREE.Float32BufferAttribute(uv,3));g.setAttribute('sv',new THREE.Float32BufferAttribute(vs,1));g.setIndex(idx);
    const mt=new THREE.ShaderMaterial({uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{}]),transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true,
      vertexShader:`attribute vec2 side;attribute vec3 luv;attribute float sv;uniform vec2 uCar;varying vec3 vL;varying float vSv;varying vec2 vXZ;
        #include <fog_pars_vertex>
        void main(){vL=luv;vSv=sv;vXZ=position.xz;float w=0.48+0.0030*distance(position.xz,uCar)*step(distance(position.xz,uCar),400.0);   // a touch wider far away: stays readable
        vec3 p=position;p.xz+=side*w;vec4 mvPosition=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mvPosition;
        // a little nearer in depth only (3 % of the distance), so the road never shows through. Not more: it would lie over the cars
        vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.0-min(0.03,3.0/max(1.0,-mvPosition.z))),1.0);gl_Position.z=q.z/q.w*gl_Position.w;
        #include <fog_vertex>
        }`,
      fragmentShader:`uniform float uSp;uniform vec2 uCar,uFwd;uniform vec4 uCars[8];varying vec3 vL;varying float vSv;varying vec2 vXZ;
        #include <fog_pars_fragment>
        void main(){float x=abs(vL.x),e=fwidth(vL.x);
          float over=uSp-vSv;vec3 c=mix(vec3(0.02,0.80,0.22),vec3(1.0,0.66,0.02),smoothstep(-9.0,-2.5,over));c=mix(c,vec3(0.95,0.03,0.02),smoothstep(-1.0,3.5,over));
          float body=1.0-smoothstep(0.72-e,1.0,x);                                       // soft edges
          float ph=fract((vL.y+x*0.55)/2.5),pw=fwidth(vL.y)/2.5;                          // arrows every 2.5 m, pointing forward
          float arrow=smoothstep(0.0,0.10+pw,ph)*(1.0-smoothstep(0.52,0.62+pw,ph));arrow=mix(arrow,0.55,smoothstep(0.12,0.45,pw));
          vec2 d=vXZ-uCar;float ahead=dot(d,uFwd),dist=length(d);
          float a=body*mix(0.42,0.86,arrow)*vL.z*smoothstep(2.0,10.0,ahead)*(1.0-smoothstep(150.0,260.0,dist));   // gone under and behind the car, fades far ahead
          for(int i=0;i<8;i++){vec2 q=vXZ-uCars[i].xy;float u=abs(dot(q,uCars[i].zw)),s=abs(dot(q,vec2(-uCars[i].w,uCars[i].z)));a*=max(smoothstep(2.7,4.2,u),smoothstep(0.95,1.5,s));}   // gone under the cars ahead
          if(a<0.01)discard;gl_FragColor=vec4(c*mix(0.92,1.18,arrow),a);
          #include <fog_fragment>
        }`});
    Object.assign(mt.uniforms,U);
    const m=new THREE.Mesh(g,mt);m.renderOrder=1;m.visible=false;m.frustumCulled=false;return m};
  const full=make(false),corners=make(true);let grip=1;
  // in the wet the safe speeds (and so the colours) follow the grip the car has on this road and these tyres
  const regrip=g=>{grip=g;const v=speedProfile(T,g).v;for(const m of[full,corners]){const A=m.geometry.attributes.sv;for(let q=0;q<=R;q++){const i=Q(q),s=Math.floor(i/SUB),t=(i%SUB)/SUB,x=v[s]+(v[M(s+1)]-v[s])*t;A.array[q*2]=A.array[q*2+1]=x}A.needsUpdate=true}};
  return{full,corners,update(p,cars){if(!p)return;
    if(cars){const L=[],f=[Math.cos(p.h),Math.sin(p.h)];for(const c of cars){if(c===p||c.gone)continue;const dx=c.x-p.x,dy=c.y-p.y,d=Math.hypot(dx,dy);if(d<260&&dx*f[0]+dy*f[1]>0)L.push([d,c])}L.sort((a,b)=>a[0]-b[0]);U.uCars.value.forEach((v,i)=>{const c=L[i]&&L[i][1];c?v.set(c.x,c.y,Math.cos(c.h),Math.sin(c.h)):v.set(1e9,1e9,1,0)})}
    const g=p.wetHere>0.02?Math.round(effGrip(p)*25)/25:1;if(g!==grip)regrip(g);U.uSp.value=Math.hypot(p.vx,p.vy);U.uCar.value.set(p.x,p.y);U.uFwd.value.set(Math.cos(p.h),Math.sin(p.h))}};
}

export function unloadTrack(group,scene){
  if(!group)return;
  scene.remove(group);group.userData.realism&&group.userData.realism.dispose();
  group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{m.map&&m.map.dispose();m.dispose()});o.dispose&&o.isInstancedMesh&&o.dispose()});
}
