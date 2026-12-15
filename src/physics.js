// Car model. Units: metres, m/s, m/s². x/y = ground plane, z = height, h = heading (rad).
// Arcade bicycle model: steering sets yaw rate, capped by grip (mechanical + downforce).
export const MAXV=92,WB=3.6,CAR_R=2.6,REV_ACC=10,REV_MAX=12; // reverse: 10 m/s², 43 km/h
const POWER=950,TRACTION=13,DRAG=10.33/(92*92); // POWER = W/kg; DRAG makes top speed = MAXV
export const GRIP_A=22,GRIP_B=0.005;            // lateral grip a(v)=A+B·v²: ~2.4 g slow, ~5.5 g at 290 km/h
export const latGrip=v=>GRIP_A+GRIP_B*v*v;
export const brakeDecel=v=>15+0.004*v*v;         // ~4.8 g from 320 km/h
export const driveAccel=v=>Math.min(TRACTION,POWER/Math.max(v,1))-DRAG*v*v;
export const steerMax=v=>0.35/(1+v/30);         // rad of front-wheel lock at full input

export function mkCar(T,name,color,lane,backM,ai){
  const back=Math.round(backM/T.step),i0=T.M(-back),a=T.ang(i0),p=T.pts[i0],n=T.nrm(i0);
  return{name,color,ai,x:p[0]+n[0]*lane,y:p[1]+n[1]*lane,z:T.elev[i0],h:a,vx:0,vy:0,idx:i0,lap:0,prog:-back,
    laps:[],lapStart:0,best:null,off:false,steer:0,skill:1,done:false,finT:null,
    sec:0,secStart:0,cur:[],last:null,bestSec:[null,null,null]};
}

// R = race (track, raceT, laps)
export function stepCar(c,dt,steerIn,gas,brake,R){
  const T=R.track,fx=Math.cos(c.h),fy=Math.sin(c.h);
  let vf=c.vx*fx+c.vy*fy,vl=-c.vx*fy+c.vy*fx;
  const sp=Math.abs(vf),grip=c.off?0.55:1;
  // longitudinal
  let a=-DRAG*vf*Math.abs(vf)-Math.sign(vf)*1.5;               // drag + engine braking
  if(gas)a=driveAccel(Math.max(vf,0))*(c.off?0.7:1);
  if(brake)a=vf>0.5?-brakeDecel(sp)*grip:-REV_ACC;              // brake; when stopped, hold brake to reverse
  if(c.off)a-=vf>0?6+0.004*vf*vf:-1.5;                          // grass drag (light in reverse so you can back out)
  vf+=a*dt;if(!gas&&!brake&&Math.abs(vf)<0.3)vf=0;
  vf=Math.max(-REV_MAX,Math.min(MAXV,vf));
  // steering -> yaw rate, limited by available grip
  c.steer+=(steerIn-c.steer)*Math.min(1,dt*10);
  let w=vf*Math.tan(c.steer*steerMax(sp))/WB;
  const wmax=latGrip(sp)*grip/Math.max(sp,1);
  w=Math.max(-wmax,Math.min(wmax,w));
  c.h+=w*dt;
  vl*=Math.exp(-dt*(c.off?3:10));
  const nfx=Math.cos(c.h),nfy=Math.sin(c.h);
  c.vx=nfx*vf-nfy*vl;c.vy=nfy*vf+nfx*vl;
  c.x+=c.vx*dt;c.y+=c.vy*dt;
  // track position
  const pr=T.project(c.x,c.y,c.idx);
  let di=pr.i-c.idx;if(di<-T.N/2)di+=T.N;else if(di>T.N/2)di-=T.N;
  c.idx=pr.i;c.prog+=di;c.z=pr.z;
  c.off=pr.s>pr.wr+0.6||pr.s<-pr.wl-0.6;
  const run=T.elev[pr.i]>1?1.2:(T.pit[pr.i]&&Math.sign(pr.s)===T.pitSide)?T.pitWall-0.2:T.runoff,lim=pr.s>0?pr.wr+run-1:-(pr.wl+run-1);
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

// simple circle push between two cars
export function collide(a,b){
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
  if(d>=CAR_R||d===0||Math.abs(a.z-b.z)>2)return;
  const o=(CAR_R-d)/2,nx=dx/d,ny=dy/d;a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;
  const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
  if(rv<0){a.vx+=nx*rv*.5;a.vy+=ny*rv*.5;b.vx-=nx*rv*.5;b.vy-=ny*rv*.5}
}
