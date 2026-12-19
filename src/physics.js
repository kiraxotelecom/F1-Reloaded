// Car model. Units: metres, m/s, m/s². x/y = ground plane, z = height, h = heading (rad).
// Arcade bicycle model: steering sets yaw rate, capped by grip (mechanical + downforce).
// surfaces: grip, traction, drag d0 + d1·v (m/s²). Gravel: ~2 g from 300 km/h, crawl out at up to ~75 km/h.
export const SURF={a:{grip:1,trac:1,d0:0,d1:0},k:{grip:1,trac:1,d0:0,d1:0},p:{grip:1,trac:1,d0:0,d1:0},
  g:{grip:0.55,trac:0.7,d0:0.5,d1:0.2},s:{grip:0.45,trac:0.55,d0:1,d1:0.3}};
// visual suspension, stepped with the physics (fixed 120 Hz): the body follows the ground through a spring-damper.
// k stiffness, d damping (d >= 2*sqrt(k): settles once, no bobbing), tilt = max body pitch/roll (rad), tiltRate = how fast tilt follows
export const SUSP={k:60,d:18,tilt:0.035,tiltRate:6};
export function suspStep(c,dt){
  if(c.zs===undefined){c.zs=c.z;c.vz=0;c.zp=c.z;c.ps=0;c.rs=0}
  const gv=(c.z-c.zp)/dt;c.zp=c.z;                                       // ground vertical speed (slopes at speed)
  if(Math.abs(c.z-c.zs)>1.5){c.zs=c.z;c.vz=gv}                          // teleports / big drops: snap
  c.vz+=((c.z-c.zs)*SUSP.k-(c.vz-gv)*SUSP.d)*dt;c.zs+=c.vz*dt;           // damped relative to the ground: no lag on climbs
  if(c.zs<c.z-0.03){c.zs=c.z-0.03;if(c.vz<gv)c.vz=gv}                   // never sink into the ground
  else if(c.zs>c.z+0.12){c.zs=c.z+0.12;if(c.vz>gv)c.vz=gv}
  const lim=SUSP.tilt,tp=Math.max(-lim,Math.min(lim,c.pitch||0)),tr=Math.max(-lim,Math.min(lim,c.roll||0)),a=Math.min(1,dt*SUSP.tiltRate);
  c.ps+=(tp-c.ps)*a;c.rs+=(tr-c.rs)*a;
  // stiff F1 suspension: ~0.5 degree nose dive under braking, a little squat on throttle, roll in corners (smoothed)
  const k=Math.min(1,dt*5);c.dp=(c.dp||0)+(Math.max(-0.009,Math.min(0.005,(c.ax||0)*0.0002))-(c.dp||0))*k;
  c.dr=(c.dr||0)+(Math.max(-0.008,Math.min(0.008,(c.ay||0)*0.00016))-(c.dr||0))*k;
}
export const OVERTAKE=1.1; // 2026 overtake mode: +10% power within 1 s of the car ahead
export const MAXV=92,WB=3.6,CAR_R=2.6,REV_ACC=10,REV_MAX=12; // reverse: 10 m/s², 43 km/h
const POWER=950,TRACTION=13,DRAG=10.33/(92*92); // POWER = W/kg; DRAG makes top speed = MAXV
export const GRIP_A=22,GRIP_B=0.005;            // lateral grip a(v)=A+B·v²: ~2.4 g slow, ~5.5 g at 290 km/h
export const latGrip=v=>GRIP_A+GRIP_B*v*v;
export const brakeDecel=v=>15+0.004*v*v;         // ~4.8 g from 320 km/h
// pw = team engine factor, drag = 1 normally, ~0.72 in another car's slipstream
export const driveAccel=(v,pw=1,drag=1)=>Math.min(TRACTION,POWER*pw/Math.max(v,1))-DRAG*drag*v*v;
export const steerMax=v=>0.35/(1+v/30);         // rad of front-wheel lock at full input

export function mkCar(T,name,color,lane,backM,ai){
  const back=Math.round(backM/T.step),i0=T.M(-back),a=T.ang(i0),p=T.pts[i0],n=T.nrm(i0);
  return{name,color,ai,x:p[0]+n[0]*lane,y:p[1]+n[1]*lane,z:T.elev[i0],h:a,vx:0,vy:0,idx:i0,lap:0,prog:-back,
    laps:[],lapStart:0,best:null,off:false,steer:0,skill:1,done:false,finT:null,pw:1,gr:1,tow:false,s:lane,
    sec:0,secStart:0,cur:[],last:null,bestSec:[null,null,null]};
}

// R = race (track, raceT, laps)
export function stepCar(c,dt,steerIn,gas,brake,R){
  const T=R.track,fx=Math.cos(c.h),fy=Math.sin(c.h);
  let vf=c.vx*fx+c.vy*fy,vl=-c.vx*fy+c.vy*fx;
  const sp=Math.abs(vf),S=SURF[c.surf]||(c.off?SURF.g:SURF.a),grip=S.grip*c.gr,dragF=c.tow?0.72:1;
  // longitudinal
  let a=-DRAG*dragF*vf*Math.abs(vf)-Math.sign(vf)*1.5;         // drag + engine braking
  const gv=gas===true?1:Math.max(0,Math.min(1,+gas||0));          // gas: true = full, 0..1 = analog (gamepad trigger)
  if(gv)a+=(driveAccel(Math.max(vf,0),c.pw*(c.boost?OVERTAKE:1),dragF)*S.trac-a)*gv;
  const bk=brake===true?1:+brake||0;                            // brake: true = full, 0..1 = partial (auto-braking)
  if(bk)a=vf>0.5?Math.min(a,-brakeDecel(sp)*grip*bk):bk>=1?-REV_ACC:a; // when stopped, hold brake to reverse
  if(S.d1)a-=vf>0?S.d0+S.d1*vf:-S.d0;                          // grass / gravel drag (light in reverse so you can back out)
  vf+=a*dt;if(!gv&&!bk&&Math.abs(vf)<0.3)vf=0;
  vf=Math.max(-REV_MAX,Math.min(MAXV*1.08,vf));
  // steering -> yaw rate, limited by available grip
  if(c===R.player){   // player: rate-limited like turning a real wheel (keys no longer snap to full lock); back to centre faster
    const d=steerIn-c.steer,back=Math.abs(steerIn)<Math.abs(c.steer)||steerIn*c.steer<0,mx=(back?5.5:2.6)*dt;
    c.steer+=Math.max(-mx,Math.min(mx,d*Math.min(1,dt*14)))}
  else c.steer+=(steerIn-c.steer)*Math.min(1,dt*10);
  let w=vf*Math.tan(c.steer*steerMax(sp))/WB;
  const wmax=latGrip(sp)*grip/Math.max(sp,1);
  w=Math.max(-wmax,Math.min(wmax,w));
  c.h+=w*dt;c.ax=a;c.ay=w*vf;   // accelerations for the body's dive / roll
  vl*=Math.exp(-dt*(c.off?3:10));
  const nfx=Math.cos(c.h),nfy=Math.sin(c.h);
  c.vx=nfx*vf-nfy*vl;c.vy=nfy*vf+nfx*vl;
  c.x+=c.vx*dt;c.y+=c.vy*dt;
  // track position
  const pr=T.project(c.x,c.y,c.idx);
  let di=pr.i-c.idx;if(di<-T.N/2)di+=T.N;else if(di>T.N/2)di-=T.N;
  c.idx=pr.i;c.prog+=di;c.z=pr.z;c.s=pr.s;c.t=pr.t; // t = fraction along the current 5 m step
  if(T.ground){ // model circuits: real ground height, surface and barriers
    const g=T.ground.at(pr.i,pr.t,pr.s,T.step);c.z=g.z;c.surf=g.kind;c.pitch=Math.atan(g.slope);c.roll=-Math.atan(g.bank);c.off=g.kind==='g'||g.kind==='s'}
  const kb=T.kerb&&T.kerb[pr.i]?T.kerbW:0;  // kerbs count as track
  if(!T.ground){c.off=pr.s>pr.wr+kb+0.6||pr.s<-pr.wl-kb-0.6;c.surf=c.off?'g':'a'}
  const run=T.elev[pr.i]>1?1.2:(T.pit[pr.i]&&Math.sign(pr.s)===T.pitSide)?T.pitWall-0.2:T.runoff;
  const lim=T.walls?(pr.s>0?39:-39):T.ground?(pr.s>0?T.ground.wallR[pr.i]-1.1:T.ground.wallL[pr.i]+1.1):pr.s>0?pr.wr+run-1:-(pr.wl+run-1);
  if(T.walls)hitWalls(c,T.walls);
  if(Math.abs(pr.s)>Math.abs(lim)){ // barrier: push back, kill outward speed, scrub
    const n=T.nrm(pr.i),over=pr.s-lim;c.x-=n[0]*over;c.y-=n[1]*over;
    const vn=c.vx*n[0]+c.vy*n[1];if(vn*Math.sign(pr.s)>0){c.vx-=n[0]*vn;c.vy-=n[1]*vn}
    c.vx*=0.97;c.vy*=0.97}
  // sectors and laps
  const lapNo=Math.floor(c.prog/T.N),frac=c.prog/T.N-lapNo,sec=c.prog<0?0:T.sectorAt(frac);
  if(sec===c.sec+1){c.cur[c.sec]=R.raceT-c.secStart;c.secStart=R.raceT;c.sec=sec}
  if(lapNo>c.lap&&lapNo>=1){
    const lt=R.raceT-c.lapStart;c.cur[2]=R.raceT-c.secStart;
    c.laps.push(lt);if(c.best===null||lt<c.best)c.best=lt;
    for(let k=0;k<3;k++)if(c.cur[k]!=null&&(c.bestSec[k]===null||c.cur[k]<c.bestSec[k]))c.bestSec[k]=c.cur[k];
    c.last=c.cur;c.cur=[];c.sec=0;c.secStart=R.raceT;c.lapStart=R.raceT;c.lap=lapNo;
    if(c.lap>=R.laps&&!c.done){c.done=true;c.finT=R.raceT}}
  return vf;
}

// solid barriers: the car is two circles (front/rear axle, ~its width). A glancing touch slides along and scrubs
// a little speed; a square hit stops the car hard. c.impact = speed into the wall (m/s), for damage later.
export function hitWalls(c,W){
  const fx=Math.cos(c.h),fy=Math.sin(c.h);c.impact=0;
  for(const off of[1.7,-1.6]){
    const hit=W.contact(c.x+fx*off,c.y+fy*off,1.05,c.z);if(!hit)continue;
    c.x+=hit.nx*hit.depth;c.y+=hit.nz*hit.depth;
    const vn=c.vx*hit.nx+c.vy*hit.nz;
    if(vn<0){const imp=-vn;c.impact=Math.max(c.impact,imp);
      c.vx-=1.06*vn*hit.nx;c.vy-=1.06*vn*hit.nz;                   // stop the motion into the wall, very small bounce
      const scrub=Math.max(0.55,1-0.04*imp);c.vx*=scrub;c.vy*=scrub;   // harder hits lose more speed
      if(off>0&&imp>4){const tx=-hit.nz,tz=hit.nx,side=Math.sign(fx*tx+fy*tz)||1;c.h+=(Math.atan2(tz*side,tx*side)-c.h+3*Math.PI)%(2*Math.PI)-Math.PI>0?0.02:-0.02}}
  }
}

// car-shaped contact (5.4 x 2.0 m box in a's frame): push apart along the shallower axis, exchange speed
export const CAR_LEN_C=5.3,CAR_WID_C=1.95;
export function touching(a,b){
  if(Math.abs(a.z-b.z)>2)return null;
  const dx=b.x-a.x,dy=b.y-a.y;if(dx*dx+dy*dy>36)return null;
  const fx=Math.cos(a.h),fy=Math.sin(a.h),lon=dx*fx+dy*fy,lat=-dx*fy+dy*fx;
  const ol=CAR_LEN_C-Math.abs(lon),ow=CAR_WID_C-Math.abs(lat);
  if(ol<=0||ow<=0)return null;
  return ol/CAR_LEN_C<ow/CAR_WID_C?{nx:fx*Math.sign(lon),ny:fy*Math.sign(lon),o:ol}:{nx:-fy*Math.sign(lat),ny:fx*Math.sign(lat),o:ow};
}
export function collide(a,b){
  const t=touching(a,b);if(!t)return;
  const{nx,ny}=t,o=t.o/2;a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;
  const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
  if(rv<0){a.vx+=nx*rv*.5;a.vy+=ny*rv*.5;b.vx-=nx*rv*.5;b.vy-=ny*rv*.5}
}
