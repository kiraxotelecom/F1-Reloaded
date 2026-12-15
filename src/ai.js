// AI driver: aims at a point ahead on the centreline, sets speed from upcoming curvature.
import{MAXV}from'./physics.js';

const LAT_ACC=52; // m/s² usable lateral grip

export function aiControl(c,T){
  const sp=Math.hypot(c.vx,c.vy),look=Math.floor(8+sp/1.8),tp=T.pts[T.M(c.idx+look)];
  let want=Math.atan2(tp[1]-c.y,tp[0]-c.x)-c.h;
  while(want>Math.PI)want-=2*Math.PI;while(want<-Math.PI)want+=2*Math.PI;
  const steer=Math.max(-1,Math.min(1,want*2.2));
  let kmax=0;for(let k=0;k<look*2.2;k+=2)kmax=Math.max(kmax,T.curv[T.M(c.idx+k)]);
  const vc=Math.min(MAXV*c.skill,Math.sqrt(Math.max(0.1,1/Math.max(kmax,1e-4))*LAT_ACC)*c.skill); // v = sqrt(a·r)
  return{steer,gas:sp<vc,brake:sp>vc*1.08};
}
