// Car model. Units: metres, m/s, m/s². x/y = ground plane, h = heading (rad).
export const MAXV=56,ACC=33,BRK=70,CAR_R=2.6;

export function mkCar(T,name,color,lane,back,ai){
  const i0=T.M(-back),a=T.ang(i0),p=T.pts[i0];
  return{name,color,ai,x:p[0]-Math.sin(a)*lane,y:p[1]+Math.cos(a)*lane,h:a,vx:0,vy:0,idx:i0,lap:0,prog:-back,
    laps:[],lapStart:0,best:null,off:false,steer:0,skill:1,done:false,finT:null};
}

// R = race (track, raceT, laps)
export function stepCar(c,dt,steerIn,gas,brake,R){
  const T=R.track,fx=Math.cos(c.h),fy=Math.sin(c.h);
  let vf=c.vx*fx+c.vy*fy,vl=-c.vx*fy+c.vy*fx;
  const lim=c.off?MAXV*0.35:MAXV;
  if(gas)vf+=ACC*(1-Math.max(0,vf)/lim)*dt*1.6;else vf-=Math.sign(vf)*Math.min(Math.abs(vf),6*dt);
  if(brake)vf-=BRK*dt*(vf>0?1:0.4);
  if(c.off)vf-=Math.sign(vf)*Math.min(Math.abs(vf),(vf>lim?90:18)*dt);
  vf=Math.max(-12,vf);
  // less steering authority at standstill, understeer at high speed
  const sp=Math.abs(vf),auth=Math.min(1,sp/8)/(1+sp/42);
  c.steer+=(steerIn-c.steer)*Math.min(1,dt*10);
  c.h+=c.steer*2.6*auth*Math.sign(vf||1)*dt*1.9;
  vl*=Math.exp(-dt*(c.off?3:7)); // lateral grip
  const nfx=Math.cos(c.h),nfy=Math.sin(c.h);
  c.vx=nfx*vf-nfy*vl;c.vy=nfy*vf+nfx*vl;
  c.x+=c.vx*dt;c.y+=c.vy*dt;
  const[bi,d]=T.nearest(c.x,c.y,c.idx);
  let di=bi-c.idx;if(di<-T.N/2)di+=T.N;else if(di>T.N/2)di-=T.N;
  c.idx=bi;c.prog+=di;
  c.off=d>T.TW/2+0.4;
  const wall=T.TW/2+7; // hard wall beyond the verge
  if(d>wall){const p=T.pts[bi],k=wall/d;c.x=p[0]+(c.x-p[0])*k;c.y=p[1]+(c.y-p[1])*k;c.vx*=0.9;c.vy*=0.9}
  const newLap=Math.floor(c.prog/T.N);
  if(newLap>c.lap&&newLap>=1){const lt=R.raceT-c.lapStart;c.laps.push(lt);if(c.best===null||lt<c.best)c.best=lt;c.lapStart=R.raceT;c.lap=newLap;
    if(c.lap>=R.laps&&!c.done){c.done=true;c.finT=R.raceT}}
  return vf;
}

// simple circle push between two cars
export function collide(a,b){
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
  if(d>=CAR_R||d===0)return;
  const o=(CAR_R-d)/2,nx=dx/d,ny=dy/d;a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;
  const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
  if(rv<0){a.vx+=nx*rv*.5;a.vy+=ny*rv*.5;b.vx-=nx*rv*.5;b.vy-=ny*rv*.5}
}
