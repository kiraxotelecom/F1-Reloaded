// AI driver: pure-pursuit steering along the racing line + a speed profile that knows where to brake.
// (Overtaking and avoidance come in Phase 3.)
import{MAXV,WB,GRIP_A,GRIP_B,brakeDecel,driveAccel,steerMax}from'./physics.js';

const profiles=new WeakMap(),GRIP_USE=0.92; // keep a little grip in reserve

// per point of the racing line: v = target speed, zone = 0 full throttle, 1 lift/corner, 2 braking
export function speedProfile(T){
  if(profiles.has(T))return profiles.get(T);
  const{N,M}=T,{curv,seg}=T.line,v=new Float32Array(N),zone=new Uint8Array(N);
  for(let i=0;i<N;i++){const r=1/Math.max(Math.abs(curv[i]),1e-6),b=GRIP_USE*GRIP_B*r; // v² = a(v)·r
    v[i]=b>=1?MAXV:Math.min(MAXV,Math.sqrt(GRIP_USE*GRIP_A*r/(1-b)))}
  const corner=Float32Array.from(v);
  for(let pass=0;pass<2;pass++)for(let k=N-1;k>=0;k--){const j=M(k+1);       // braking distance
    v[k]=Math.min(v[k],Math.sqrt(v[j]*v[j]+2*brakeDecel(v[j])*0.85*seg[k]))}
  // speed reachable accelerating out of each corner (ignoring braking) -> braking zone where v is below it
  const reach=Float32Array.from(corner);
  for(let pass=0;pass<2;pass++)for(let k=0;k<N;k++){const j=M(k+1);
    reach[j]=Math.min(reach[j],Math.sqrt(reach[k]*reach[k]+2*Math.max(0.5,driveAccel(reach[k]))*seg[k]))}
  for(let i=0;i<N;i++)zone[i]=v[i]<reach[i]-2?2:corner[i]<MAXV*0.97&&corner[i]<=reach[i]+2?1:0;
  const P={v,zone};profiles.set(T,P);return P;
}

// lowest target speed over the next few points
export function targetSpeed(T,idx){const{v}=speedProfile(T);let m=Infinity;for(let k=0;k<=3;k++)m=Math.min(m,v[T.M(idx+k)]);return m}

export function aiControl(c,T){
  const sp=Math.hypot(c.vx,c.vy);
  const Ld=10+0.4*sp,tp=T.line.pts[T.M(c.idx+Math.round(Ld/T.step))];
  let al=Math.atan2(tp[1]-c.y,tp[0]-c.x)-c.h;while(al>Math.PI)al-=2*Math.PI;while(al<-Math.PI)al+=2*Math.PI;
  const steer=Math.max(-1,Math.min(1,Math.atan(2*Math.sin(al)/Ld*WB)/steerMax(sp)));
  const target=targetSpeed(T,c.idx)*(0.6+0.4*c.skill);
  return{steer,gas:sp<target&&(sp<15||Math.abs(steer)<0.95),brake:sp>target+1.5};
}
