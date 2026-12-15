// AI driver: pure-pursuit steering on the centreline + a speed profile that knows where to brake.
// (Racing line, overtaking and avoidance come in Phase 3.)
import{MAXV,WB,GRIP_A,GRIP_B,brakeDecel,steerMax}from'./physics.js';

const profiles=new WeakMap(),GRIP_USE=0.92; // AI keeps a little grip in reserve
// max speed at each point: corner limit (v² = a(v)·r), then a backward pass for braking distance
export function speedProfile(T){
  if(profiles.has(T))return profiles.get(T);
  const{N,M,curv,step}=T,v=new Float32Array(N);
  for(let i=0;i<N;i++){const r=1/Math.max(Math.abs(curv[i]),1e-6),b=GRIP_B*r;
    v[i]=b>=1?MAXV:Math.min(MAXV,Math.sqrt(GRIP_USE*GRIP_A*r/(1-GRIP_USE*b)))}
  for(let pass=0;pass<2;pass++)for(let k=N-1;k>=0;k--){const i=k,j=M(k+1);
    v[i]=Math.min(v[i],Math.sqrt(v[j]*v[j]+2*brakeDecel(v[j])*0.85*step))}
  profiles.set(T,v);return v;
}

export function aiControl(c,T){
  const prof=speedProfile(T),sp=Math.hypot(c.vx,c.vy);
  const Ld=10+0.4*sp,ti=T.M(c.idx+Math.round(Ld/T.step)),tp=T.pts[ti];
  let al=Math.atan2(tp[1]-c.y,tp[0]-c.x)-c.h;while(al>Math.PI)al-=2*Math.PI;while(al<-Math.PI)al+=2*Math.PI;
  const delta=Math.atan(2*Math.sin(al)/Ld*WB);
  const steer=Math.max(-1,Math.min(1,delta/steerMax(sp)));
  let pv=Infinity;for(let k=0;k<=3;k++)pv=Math.min(pv,prof[T.M(c.idx+k)]);
  const target=pv*(0.6+0.4*c.skill);
  return{steer,gas:sp<target&&Math.abs(steer)<0.95,brake:sp>target+1.5};
}
