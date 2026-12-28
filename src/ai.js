// AI drivers. Each one follows the racing line loosely (own line, pace that varies with consistency),
// races the cars around it (overtakes, follows, defends, avoids) and occasionally makes mistakes.
// Personality comes from data/drivers.js (skill, aggr, cons); car performance from data/teams.js (pw, gr).
import{MAXV,WB,GRIP_A,GRIP_B,brakeDecel,driveAccel,steerMax,tyreGrip,frontPush,dmgGrip,wheelPenalty}from'./physics.js';

const GRIP_USE=0.96,CAR_W=2.0,SIDE_GAP=3.0,EDGE=1.6;

// ---------- speed profile along the racing line (per track, per car grip level) ----------
// v = target speed, zone = 0 full throttle, 1 lift/corner, 2 braking (used for the drawn line too)
const profiles=new WeakMap();
// fastest cornering speed at a curvature, and the braking a driver can use while turning that hard (friction circle: full
// brakes in a straight line, trailing off towards the apex)
export function cornerSpeed(k,gr=1){const r=1/Math.max(Math.abs(k),1e-6),b=GRIP_B*gr*GRIP_USE*r;return b>=1?MAXV:Math.min(MAXV,Math.sqrt(GRIP_A*gr*GRIP_USE*r/(1-b)))}
export function brakeAt(v,k,gr=1){const u=Math.min(1,v*v*Math.abs(k)/((GRIP_A+GRIP_B*v*v)*gr*GRIP_USE));return brakeDecel(v)*gr*0.97*Math.max(0.4,Math.sqrt(1-u*u))}
// the grip a car really has now (worn tyres, damage, a flat), in steps of 0.02 so the profiles stay cached
export const effGrip=c=>Math.round(c.gr*tyreGrip(c)*frontPush(c)*dmgGrip(c)*wheelPenalty(c).grip*50)/50;
export function speedProfile(T,gr=1){
  let byGrip=profiles.get(T);if(!byGrip)profiles.set(T,byGrip=new Map());
  const key=gr.toFixed(3);if(byGrip.has(key))return byGrip.get(key);
  const{N,M}=T,{curv,seg}=T.line,v=new Float32Array(N),zone=new Uint8Array(N);
  for(let i=0;i<N;i++)v[i]=cornerSpeed(curv[i],gr);
  const corner=Float32Array.from(v);
  for(let pass=0;pass<2;pass++)for(let k=N-1;k>=0;k--){const j=M(k+1);v[k]=Math.min(v[k],Math.sqrt(v[j]*v[j]+2*brakeAt(v[j],curv[j],gr)*seg[k]))}
  const reach=Float32Array.from(corner);
  for(let pass=0;pass<2;pass++)for(let k=0;k<N;k++){const j=M(k+1);reach[j]=Math.min(reach[j],Math.sqrt(reach[k]*reach[k]+2*Math.max(0.5,driveAccel(reach[k]))*seg[k]))}
  for(let i=0;i<N;i++)zone[i]=v[i]<reach[i]-2?2:corner[i]<MAXV*0.97&&corner[i]<=reach[i]+2?1:0;
  const P={v,zone};byGrip.set(key,P);return P;
}
// lowest target speed over the next few points
export function targetSpeed(T,idx,gr=1){const{v}=speedProfile(T,gr);let m=Infinity;for(let k=0;k<=3;k++)m=Math.min(m,v[T.M(idx+k)]);return m}

// ---------- per-driver state ----------
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296}}
const hash=str=>{let h=2166136261;for(const ch of str)h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0};

export function initBrain(c,T){
  const r=rng(hash(c.code||'AI')+T.N);
  const startLat=c.s-T.line.off[c.idx];
  c.brain={rnd:r,ph1:r()*6.28,ph2:r()*6.28,latOff:startLat,startLat,hold:T.info&&T.info.grid&&T.info.grid.hold||260, // keep grid lane for the first metres, then move onto the line
    noise:1,noiseT:0,mistakeT:0,lastZone:0,pass:null,passT:0,defendT:0};
  c.brain.h0=c.brain.hold;
  c.aggr??=0.7;c.cons??=0.93;
}

const lineLat=(T,i)=>T.line.off[i];
// curvature to drive (+ = right) so the car is `lat` metres off the racing line Ld metres from here
function lineCurv(T,c,lat,Ld,sp){
  const{off,curv,h}=T.line,i=c.idx,j=T.M(i+1),t=c.t||0,here=c.s-(off[i]+(off[j]-off[i])*t),u=t+sp*0.11/T.step,k=T.M(i+Math.floor(u)),f=u%1;
  let dh=h[j]-h[i];if(dh>Math.PI)dh-=2*Math.PI;else if(dh<-Math.PI)dh+=2*Math.PI;let th=c.h-h[i]-dh*t;while(th>Math.PI)th-=2*Math.PI;while(th<-Math.PI)th+=2*Math.PI;
  return curv[k]+(curv[T.M(k+1)]-curv[k])*f+2*(lat-here-Math.sin(th)*Ld)/(Ld*Ld)}
// signed track distance from a to b (+ = b ahead), handles laps
export function gapTo(a,b,T){let d=(((b.prog+(b.t||0))-(a.prog+(a.t||0)))%T.N+T.N)%T.N;if(d>T.N/2)d-=T.N;return d*T.step}
// is there room for a car at absolute lateral position lat near index i (track edges + other cars)
function roomAt(T,i,lat,cars,self,gapLo,gapHi){
  if(lat<-(T.wl[i]-EDGE)||lat>T.wr[i]-EDGE)return false;
  for(const o of cars){if(o===self)continue;const g=gapTo(self,o,T);if(g<gapLo||g>gapHi)continue;if(Math.abs(o.s-lat)<CAR_W+0.4)return false}
  return true;
}

// the same between two cars where they really are: on the inside of a bend the way is shorter than along the centre line
function gapIn(a,b,T){const g=gapTo(a,b,T);if(Math.abs(g)>45)return g;return g*Math.max(.45,Math.min(1.3,1-T.curv[T.M(a.idx+(g/T.step/2|0))]*(a.s+b.s)/2))}
export function aiControl(c,T,cars,dt){
  cars=cars.filter(o=>o===c||!(o.ghost||o.gone));   // dissolving cars are not there for anyone
  if(!c.brain)initBrain(c,T);
  // the grip the car really has now (worn tyres, damage, a flat): brake for corners on that, not on new tyres
  const gr=effGrip(c);
  const B=c.brain,i=c.idx,sp=Math.hypot(c.vx,c.vy),{zone}=speedProfile(T,gr);
  // awareness 0..1 from the driver's rating (skill + consistency): how far ahead he reads the cars around him,
  // how well he judges gaps, and how much speed he carries through corners
  const aw=c.aw??=Math.max(0,Math.min(1,0.6*((c.skill??0.95)-0.93)/0.07+0.4*((c.cons??0.9)-0.86)/0.12));
  // personal line: low-frequency wobble around the racing line, bigger for less consistent drivers
  const amp=0.25+(1-c.cons)*3.2;
  let want=amp*Math.sin(c.prog*0.013+B.ph1)+amp*0.5*Math.sin(c.prog*0.031+B.ph2);
  if(B.hold>0){B.hold-=sp*dt;const k=Math.max(0,Math.min(1,B.hold/(T.info&&T.info.grid&&T.info.grid.hold?B.h0*.8:160)));want=B.startLat*k+want*(1-k)}
  let capV=Infinity;

  // ---- traffic ----
  let blocker=null,bGap=Infinity;const side=[];
  for(const o of cars){if(o===c)continue;
    const g=gapIn(c,o,T),dl=o.s-c.s;
    if(g>0&&g<bGap&&Math.abs(dl)<(zone[i]&&g>5.2?SIDE_GAP+0.4:CAR_W+0.4)){blocker=o;bGap=g}
    if(Math.abs(g)<6.5&&Math.abs(dl)<SIDE_GAP+0.3)side.push(o);                  // alongside
  }
  // a wrecked / crawling car ahead (crash, spin, stopped): steer around it with room to spare, and brake if there is none
  for(const o of cars){if(o===c||o.gone)continue;const g=gapIn(c,o,T),ov=Math.hypot(o.vx,o.vy);
    if(g>0&&g<70+sp*0.8&&ov<Math.max(8,sp*0.45)&&Math.abs(o.s-c.s)<CAR_W+2.2){
      const away=(o.s>=lineLat(T,i)+B.latOff?-1:1),lane=o.s+away*(CAR_W+2.4);
      const fits=lane<T.wr[i]-EDGE+1&&lane>-(T.wl[i]-EDGE+1);
      if(fits)want=lane-lineLat(T,i);else capV=Math.min(capV,Math.max(4,ov+(g-12)*0.35));
      if(g<25)capV=Math.min(capV,Math.max(ov+6,g*0.9));B.pass=null}}
  // anticipate (straights and corners alike): where will every car near me be over the next couple of seconds, along and across
  // the track? If we would touch: go to a free side while there is time, and slow down as much as the gap needs, early and
  // gently rather than late. A human is harder to read, so he gets more room.
  const drift=o=>{const k=o.idx,a=T.ang(k);let d=o.h-a;return Math.hypot(o.vx,o.vy)*Math.sin(d)};   // speed across the track (+ = right)
  {const H=1.5+0.7*aw,bk=brakeDecel(sp)*gr,mv=Math.max(-3,Math.min(3,(B.lane??c.s)-c.s));
    for(const o of cars){if(o===c||o.gone)continue;const g=gapIn(c,o,T);if(g<-7||g>30+sp*1.6)continue;
      const ov=Math.hypot(o.vx,o.vy),man=!o.ai,oa=Math.min(0,o.ax||0),od=drift(o),pad=man?.55:.15;let at=null;
      for(let k=0;k<=8;k++){const t=H*k/8,ob=Math.min(t,man?1.1:.7),gg=g+(ov-sp)*t+oa*ob*(t-ob/2),lat=o.s-c.s+Math.max(-3.5,Math.min(3.5,od*Math.min(t,.9)))-mv*Math.min(1,t/1.1);
        if(gg<5.7+pad&&gg>-5.6&&Math.abs(lat)<CAR_W+.3+pad){at=t;break}if(gg<-5.6)break}
      if(at==null)continue;
      if(g>3){ // he is ahead
        const vEnd=Math.max(0,ov+oa*(man?.8:.5)),room=Math.max(0,g-6.4-(man?2.5:1)-sp*.06),b=bk*(at<.7?.95:.7);
        capV=Math.min(capV,Math.sqrt(vEnd*vEnd+2*b*room));
        // slow car and time to go round it: take the side with more road
        if(!B.pass&&sp-ov>4&&zone[i]!==2){const s0=o.s<=(T.wr[i]-T.wl[i])/2?1:-1;for(const q of[s0,-s0]){const lat=o.s+q*(SIDE_GAP+pad);if(roomAt(T,T.M(i+Math.round(g/T.step)),lat,cars,c,-9,g+14)){want=lat-lineLat(T,i);break}}}
        if(B.pass&&B.pass.car===o&&at<.6)B.pass=null}
      else{const away=Math.sign(c.s-o.s)||(c.code<o.code?1:-1);want+=away*(0.9+0.6*aw+pad);   // alongside: give room, the one behind also lifts
        if(g>-2.5)capV=Math.min(capV,Math.max(ov-2,sp-3))}}}
  // boxing this lap: move over to the pit-entry side well before the entry (not a late swerve across the track)
  const PI=T.info&&T.info.pit;if(c.boxReq&&PI){const e=PI.smooth?PI.take:PI.path[0][0];let d=e-i;if(d<0)d+=T.N;
    if(d<45){const side=PI.side||Math.sign(PI.path[0][1])||1,lane=side>0?T.wr[i]-1.8:-(T.wl[i]-1.8);want=lane-lineLat(T,i);B.pass=null}}
  // practice and qualifying (session.js): out of the way of a car on a fast lap
  if(c.giveWay!=null){want=c.giveWay-lineLat(T,i);B.pass=null}
  // under a safety car / VSC: single file, no passing and no defending
  // a local yellow in this sector: no passing either (and a lift, below)
  const flagOn=c.flagCap!=null||!!c.yellow;if(flagOn)B.pass=null;
  if(B.pass){ // committed to a pass: hold the chosen side until clear
    const o=B.pass.car,g=gapIn(c,o,T);B.passT-=dt;
    if(g<-7||B.passT<=0||g>60)B.pass=null;
    else want=o.s+B.pass.side*SIDE_GAP-lineLat(T,i);
  }
  if(blocker&&!B.pass){
    const ov=Math.hypot(blocker.vx,blocker.vy),closing=sp-ov;
    const follow=10+(0.36-0.08*aw+(blocker.ai?0:.12))*sp;              // nose-to-tail gap when stuck behind: ~0.5 s (rookie) .. ~0.4 s (best)
    if(bGap<follow+8+Math.max(0,closing)*2){
      // try to pass: faster (or towed) and brave enough; inside of the next corner first
      let curvAhead=0;for(let k=4;k<40;k+=4)curvAhead+=T.curv[T.M(i+k)];
      const inside=curvAhead>0?1:-1,eager=(0.25+0.75*c.aggr)*dt*2.5;
      if(!flagOn&&(closing>0.6||c.tow||sp>ov-0.5&&zone[i]===0)&&B.rnd()<eager){
        for(const side of[inside,-inside]){const lat=blocker.s+side*SIDE_GAP;
          if(roomAt(T,T.M(i+Math.round(bGap/T.step)),lat,cars,c,-8,bGap+12)){B.pass={car:blocker,side};B.passT=5;break}}
      }
      if(!B.pass)capV=ov+Math.max(-6,(bGap-follow)*0.6);  // no way past (yet): follow at a safe gap
    }
  }
  // never drive into the back of anyone: if the car ahead in this lane would be reached in under ~1.3 s, slow to its
  // speed (also mid-pass, until actually alongside)
  if(blocker){const ov=Math.hypot(blocker.vx,blocker.vy),closing=sp-ov;
    if(closing>0&&bGap/closing<1.1+0.5*aw+0.4*(1-c.aggr))capV=Math.min(capV,ov-1.5);
    if(bGap<8)capV=Math.min(capV,ov-3);
    // through corners and into braking zones everyone is on the same line at the limit: keep a car's length of air
    if(zone[i]||zone[T.M(i+Math.round(sp*0.5/T.step))])capV=Math.min(capV,ov+(bGap-8-0.06*sp)*0.5)
    // he may brake as hard as I can: only as fast as would still stop behind him
    {const b=brakeDecel(sp)*gr*0.85;capV=Math.min(capV,Math.sqrt(Math.max(4,ov*ov+2*b*(bGap-6.2-0.12*sp))))}}
  // defend: one move toward the inside when attacked on a straight (not once they're alongside)
  B.defendT-=dt;
  if(!flagOn&&!B.pass&&B.defendT<=0&&zone[i]===0&&!side.length)for(const o of cars){if(o===c)continue;const g=gapIn(c,o,T);
    if(g<-8&&g>-25&&Math.abs(o.s-c.s)>1&&Math.hypot(o.vx,o.vy)>sp+1&&B.rnd()<c.aggr*dt*1.5){
      let curvAhead=0;for(let k=4;k<60;k+=4)curvAhead+=T.curv[T.M(i+k)];
      want=(curvAhead>0?1:-1)*2.2;B.defendT=8;break}}

  // side by side: hold a lane at least SIDE_GAP from every car alongside (both cars do this, so nobody squeezes)
  for(const o of side){const away=Math.sign(c.s-o.s)||(c.code<o.code?1:-1),edge=o.s+away*SIDE_GAP-lineLat(T,i);
    want=away>0?Math.max(want,edge):Math.min(want,edge);
    // no room left before the track edge: the car further back yields
    const lane=lineLat(T,i)+want;
    if((lane>T.wr[i]-EDGE||lane<-(T.wl[i]-EDGE))&&gapIn(c,o,T)>-1){capV=Math.min(capV,Math.hypot(o.vx,o.vy)-3);if(B.pass&&B.pass.car===o)B.pass=null}
    // into a braking zone or corner side by side: the car that is further back gives way instead of squeezing
    const go=gapIn(c,o,T);if(zone[i]!==0&&go>0&&go<6&&Math.abs(o.s-c.s)<SIDE_GAP+0.4){capV=Math.min(capV,Math.hypot(o.vx,o.vy)-4);if(B.pass&&B.pass.car===o)B.pass=null}
    // a pass that would move across into a car alongside is abandoned
    if(B.pass&&B.pass.car!==o&&Math.sign(o.s-c.s)===B.pass.side&&Math.abs(o.s-c.s)<SIDE_GAP+0.3)B.pass=null}
  // look over the shoulder: the lanes left free by the cars beside me, those about to arrive there, and those I am about to reach.
  // I never move across into them, here or at the point I steer for (the racing line swings over in a corner)
  let lo=-Infinity,hi=Infinity,loC=null,hiC=null;
  for(const o of cars){if(o===c||o.gone)continue;const g=gapIn(c,o,T),dv=Math.hypot(o.vx,o.vy)-sp,ds=o.s-c.s;
    if(g<-7.5-Math.max(0,dv)*1.1||g>7.5+Math.max(0,-dv)*.9||Math.abs(ds)<1.2||Math.abs(ds)>11)continue;
    const room=SIDE_GAP+(o.ai?0:.4),at=o.s+Math.max(-1.5,Math.min(1.5,drift(o)*.35));if(ds>0){if(at-room<hi){hi=at-room;hiC=o}}else if(at+room>lo){lo=at+room;loC=o}}
  {const base=lineLat(T,i);if(hi<Infinity)want=Math.min(want,Math.max(hi,c.s-.6)-base);if(lo>-Infinity)want=Math.max(want,Math.min(lo,c.s+.6)-base);
    // boxed in on both sides, or against the edge of the road: the one further back lifts
    const L=Math.max(lo,-(T.wl[i]-EDGE)),H=Math.min(hi,T.wr[i]-EDGE);if(H<L){const q=[loC,hiC].filter(o=>o&&gapIn(c,o,T)>-.5);if(q.length){capV=Math.min(capV,Math.min(...q.map(o=>Math.hypot(o.vx,o.vy)))-3);B.pass=null}}}
  // ---- steering toward the (offset) line ----
  const rate=(1.6+1.4*c.aggr)*dt;B.latOff+=Math.max(-rate,Math.min(rate,want-B.latOff));
  const Ld=10+0.4*sp,j=T.M(i+Math.round(Ld/T.step));
  let absLat=Math.max(-(T.wl[j]-EDGE),Math.min(T.wr[j]-EDGE,lineLat(T,j)+B.latOff));
  // leave room at the point we steer toward, not just here: into a corner the racing line swings across, and following
  // it would chop a car that is overlapping us (it keeps its own lane)
  for(const o of side){const away=Math.sign(c.s-o.s)||(c.code<o.code?1:-1);absLat=away>0?Math.max(absLat,o.s+SIDE_GAP-0.3):Math.min(absLat,o.s-SIDE_GAP+0.3)}
  if(hi<Infinity&&lo>-Infinity&&hi<lo)absLat=(hi+lo)/2;else absLat=Math.max(lo,Math.min(hi,absLat));
  absLat=Math.max(-(T.wl[j]-1),Math.min(T.wr[j]-1,absLat));
  // boxing where the lane opens right behind a kerb (info.pit.keep: [from, to, metres off the edge on the pit side]): the wheels stay off that kerb
  if(c.boxReq&&PI&&PI.keep){const[a,b,m]=PI.keep;if(j>=a&&j<=b)absLat=PI.box.lat>0?Math.min(absLat,T.wr[j]-m):Math.max(absLat,m-T.wl[j])}
  // rejoining from off the track: stay out until the cars coming along the edge have gone by (not for one that is out there too: a
  // queue leaving the pits would wait for each other)
  if(c.s>T.wr[i]-0.5||c.s<-(T.wl[i]-0.5)){const edge=c.s>0?T.wr[i]:-T.wl[i];
    for(const o of cars){if(o===c||o.gone)continue;const g=gapIn(c,o,T);if(g>-30&&g<10&&Math.abs(o.s-edge)<4.5&&Math.abs(o.s)<Math.abs(edge)+.3){
      // but not into the barrier where the room out there ends (the end of a pit exit): move in now, and lift for the car alongside
      let D=1e9;if(T.walls)for(let k=3;k*T.step<150;k+=3){const n=T.M(i+k),p=T.pts[n],q=T.nrm(n),z=Math.sign(c.s),r=T.walls.rayDist(p[0],p[1],q[0]*z,q[1]*z,Math.abs(c.s)+1.8,T.elev[n]+.5);if(r!=null&&r<Math.abs(c.s)+1.7){D=k*T.step;break}}
      if(D<150)capV=Math.min(capV,15+Math.sqrt(20*Math.max(1,D-15)));else absLat=c.s>0?Math.max(absLat,c.s):Math.min(absLat,c.s);break}}}
  B.lane=absLat;
  // steer along the line's own bend (a little ahead, for the steering lag) plus a correction towards the wanted lane: the car
  // stays on the line through a corner instead of cutting across it to a far-away point
  const steer=Math.max(-1,Math.min(1,Math.atan(lineCurv(T,c,absLat-lineLat(T,j),Ld,sp)*WB)/steerMax(sp)));

  // ---- pace: skill, corner-to-corner variation, mistakes, off-line penalty ----
  B.noiseT-=dt;if(B.noiseT<=0){B.noiseT=2+B.rnd()*3;B.noise=1+(B.rnd()-0.5)*(1-c.cons)*0.09}
  if(zone[i]===2&&B.lastZone!==2&&bGap>45&&B.rnd()<(1-c.cons)*0.3*(0.5+c.aggr))B.mistakeT=1.1; // braked too late (not right behind someone)
  B.lastZone=zone[i];B.mistakeT-=dt;
  let target=targetSpeed(T,i,gr)*(0.6+0.4*c.skill)*B.noise*(1+0.012*c.aggr)*(c.pace||1);   // difficulty
  if(zone[i]!==0)target*=(1-0.05*Math.min(1,Math.abs(B.latOff)/4))*(0.985+0.025*aw);   // corner craft
  if(B.mistakeT>0)target*=1.07;
  if(c.yellow)target*=0.92;
  // running close behind someone into a braking zone: brake a touch earlier than on a clear track
  if(blocker&&bGap<30&&zone[T.M(i+Math.round(sp*0.6/T.step))]===2)target*=0.95+0.02*aw;
  // nose against the barrier or another car after a tangle: back up for a moment, turning the nose down the road, then drive on
  {let dh=c.h-T.ang(i);dh=Math.atan2(Math.sin(dh),Math.cos(dh));const st=c.stillT||0,fx=Math.cos(c.h),fy=Math.sin(c.h);
    if(B.revT>0||(st>2&&(Math.abs(dh)>.5||st>4.5)&&!(B.revWait>0))){
      const clear=!cars.some(o=>{if(o===c||o.gone)return false;const X=(o.x-c.x)*fx+(o.y-c.y)*fy,Y=(o.y-c.y)*fx-(o.x-c.x)*fy;return X<-1.5&&X>-7.5&&Math.abs(Y)<2.2});
      if(!(B.revT>0)){B.revT=clear?1.7+Math.min(1,Math.abs(dh)):0;B.revWait=2+B.rnd()*2}
      B.revT-=dt;if(B.revT>0&&clear)return{steer:Math.max(-1,Math.min(1,dh*3)),gas:false,brake:true}}
    else if(B.revWait>0)B.revWait-=dt}
  // sorting out a jam: when nearly stopped, only a car really in front of my nose holds me; everyone else is let be and I creep on.
  // (Without this, cars side by side in a tight corner each waited for the other, for good.)
  if(sp<7&&capV<6){const fx=Math.cos(c.h),fy=Math.sin(c.h);let held=false;
    for(const o of cars){if(o===c||o.gone)continue;const X=(o.x-c.x)*fx+(o.y-c.y)*fy,Y=(o.y-c.y)*fx-(o.x-c.x)*fy;if(X>1.5&&X<8.5&&Math.abs(Y)<2.3){held=true;break}}
    if(!held||(c.stillT||0)>6)capV=held?3:6}
  target=Math.min(target,capV);
  // running out of road (exiting a corner wide, still turning): lift until the car is pointing down the road again
  const nearEdge=c.s<-(T.wl[i]-1.4)||c.s>T.wr[i]-1.4,outward=Math.sign(c.s)!==Math.sign(steer)&&Math.abs(steer)>0.35;
  return{steer,gas:sp<target&&(sp<15||Math.abs(steer)<0.95)&&!(nearEdge&&outward&&sp>20),brake:sp>target+(capV<Infinity&&target===capV?0.3:1.5)?(sp<6?.95:true):false};   // never full brake when nearly stopped: that is reverse gear
}

// ---- steering assist for the player: aim at a point ahead on a guide lane and blend with the player's input ----
// low: follow the bend in the current lane, keep off the edges; medium: + drift toward the racing line; high: the line
export const STEER_ASSIST={low:{k:0.35,toLine:0},medium:{k:0.55,toLine:0.25},high:{k:0.8,toLine:1.2}};
// k: the share of the lock that full input asks for (physics.js steerSpan). Everything is read between the 5 m track points,
// so the help never comes in steps
export function assistSteer(c,T,input,level,dt,k=1){
  const L=STEER_ASSIST[level],sp=Math.hypot(c.vx,c.vy),own=input*k;
  if(!L||sp<4||(c.vx*Math.cos(c.h)+c.vy*Math.sin(c.h))<0){c.asLat=null;return own}
  const mix=(a,b,f)=>a+(b-a)*f,i=c.idx,t=c.t||0,ll=mix(lineLat(T,i),lineLat(T,T.M(i+1)),t);
  if(c.asLat==null)c.asLat=c.s-ll;
  c.asLat+=((c.s-ll)-c.asLat)*Math.min(1,dt*(1+6*Math.abs(input)));   // the lane follows where the player steers to
  c.asLat-=c.asLat*Math.min(1,dt*L.toLine);                          // and drifts toward the racing line
  const Ld=10+0.4*sp,u=t+Ld/T.step,j=T.M(i+Math.floor(u)),q=T.M(j+1),f=u%1,A=T.line.pts[j],B=T.line.pts[q],n=T.nrm(j),o=T.nrm(q),m=1.5;
  const off=mix(lineLat(T,j),lineLat(T,q),f),lat=Math.max(-(mix(T.wl[j],T.wl[q],f)-m),Math.min(mix(T.wr[j],T.wr[q],f)-m,off+c.asLat))-off;
  const tx=mix(A[0]+n[0]*lat,B[0]+o[0]*lat,f),ty=mix(A[1]+n[1]*lat,B[1]+o[1]*lat,f);
  let al=Math.atan2(ty-c.y,tx-c.x)-c.h;while(al>Math.PI)al-=2*Math.PI;while(al<-Math.PI)al+=2*Math.PI;
  const guide=Math.max(-1,Math.min(1,Math.atan(2*Math.sin(al)/Ld*WB)/steerMax(sp)));
  const w=L.k*(1-0.5*Math.min(1,Math.abs(input)));                   // strong input = the player overrides
  return Math.max(-1,Math.min(1,own+w*(guide-own)))}
