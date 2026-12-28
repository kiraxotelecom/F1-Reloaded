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
  // on springs and dampers (~2 Hz, just under critical): the body leans in, settles once and comes back, never snaps
  const kk=170,kd=20,ln=c.su?c.su.lean:1;c.dp=c.dp||0;c.dr=c.dr||0;   // soft springs lean more
  c.dpv=(c.dpv||0)+((ln*Math.max(-0.013,Math.min(0.007,(c.ax||0)*0.00028))-c.dp)*kk-(c.dpv||0)*kd)*dt;c.dp+=c.dpv*dt;
  c.drv=(c.drv||0)+((ln*Math.max(-0.013,Math.min(0.013,(c.ay||0)*0.00026))-c.dr)*kk-(c.drv||0)*kd)*dt;c.dr+=c.drv*dt;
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

// the player's setup as small factors on the car; the balanced one (SETUP0) is null: the car as it always was
//  fw, rw (1-11): front and rear wing. Both = grip that grows with speed, and drag. More front than rear = quicker steering and grip off the
//   throttle, less traction out of corners; more rear = the other way round
//  rh (20-52 mm): ride height. Low = the floor sucks the car down (and a little drag), but it hits the kerbs; high = safe on kerbs
//  sus (1-11): soft = grip over kerbs and out of corners, stiff = quicker reactions. A low car on soft springs touches the ground at speed and loses floor suction
//  bb (50-70 %): brake bias. To the front = straighter, longer-lasting stops but less turn-in on the brakes; far from 56 the stopping distance grows
export const SETUP0={fw:6,rw:6,rh:36,sus:6,bb:56};
// saves from before the two wings had their own setting: one wing and an aero balance
export function fitSetup(s){const{wing,aero,...o}=s||{};if(wing!=null&&o.fw==null){const d=((aero??50)-50)*.3,c=v=>Math.max(1,Math.min(11,Math.round(v)));o.fw=c(wing+d);o.rw=c(wing-d)}return{...SETUP0,...o}}
const parts=s=>{const q={...SETUP0,...s},h=(SETUP0.rh-q.rh)/16,k=(q.sus-6)/5;return{f:q.fw-6,r:q.rw-6,h,k,b:q.bb-56,floor:.012*h*(h>0&&k<0?1+.6*k*h:1)}};
export function handling(s){const{f,r,h,k,b,floor}=parts(s);if(!f&&!r&&!h&&!k&&!b)return null;const w=(f+r)/2,a=Math.max(-1.2,Math.min(1.2,(f-r)/6));
  return{gv:.008*w+floor,drag:1+.03*w+.01*h,brk:1-.0011*b*b,trail:1-.007*b,turn:1+.09*a+.05*k,off:1+.011*a,trac:1-.012*a-.008*k,on:1-.011*a,kerb:1-.06*h-.04*k,lean:1-.35*k,wear:2**(.55*k+.45*h),bias:.07*b}}
// how the grip at 260 km/h is shared (% against the balanced car): front wing, rear wing, floor
export function pressing(s){const{f,r,floor}=parts(s),v=72,g=(2*v*v/(v*v+V0)-.2)*100;return{front:.008*f*g,rear:.008*r*g,floor:floor*g}}
const V0=35*35;
// share of the lock that reaches the grip limit at this speed (a little over it): full input asks for this much. Without it a
// key or a half-turned stick at 250 km/h asked for four times the grip, and the car snapped between straight and full turn
export function steerSpan(c,sp,grip=c.gr*tyreGrip(c)*dmgGrip(c)*wheelPenalty(c).grip){return sp<8?1:Math.max(.12,Math.min(1,1.12*Math.atan(latGrip(sp)*grip*WB/(sp*sp))/steerMax(sp)))}

// a place on the grid, backM metres behind the finish line (negative: ahead of it), exact between the 5 m track samples
export function gridSpot(T,lane,backM){const u=-backM/T.step,i=Math.floor(u),f=u-i,a=T.M(i),b=T.M(i+1),p=T.pts[a],q=T.pts[b],n=T.nrm(a);
  return{x:p[0]+(q[0]-p[0])*f+n[0]*lane,y:p[1]+(q[1]-p[1])*f+n[1]*lane,z:T.elev[a]+(T.elev[b]-T.elev[a])*f,h:T.ang(a),idx:a,t:f,prog:i}}
export function mkCar(T,name,color,lane,backM,ai){
  const S=gridSpot(T,lane,backM);
  return{name,color,ai,...S,vx:0,vy:0,lap:0,
    laps:[],lapStart:0,best:null,off:false,steer:0,skill:1,done:false,finT:null,pw:1,gr:1,tow:false,s:lane,
    sec:0,secStart:0,cur:[],last:null,bestSec:[null,null,null],
    tw:[1,1,1,1],comp:'mid',dmg:{fw:0,rw:0,fl:0,su:0},spin:0,impact:0,flat:[0,0,0,0],lost:[0,0,0,0]};   // flat / lost wheel per corner   // tyres FL FR RL RR (1 = new); damage 0..1
}

// R = race (track, raceT, laps)
export function stepCar(c,dt,steerIn,gas,brake,R){
  const T=R.track,fx=Math.cos(c.h),fy=Math.sin(c.h);
  let vf=c.vx*fx+c.vy*fy,vl=-c.vx*fy+c.vy*fx;
  const sp=Math.abs(vf),S=SURF[c.surf]||(c.off?SURF.g:SURF.a),WP=wheelPenalty(c),H=c.su,grip=H?S.grip*c.gr*tyreGrip(c)*dmgGrip(c)*WP.grip*(1+H.gv*(2*vf*vf/(vf*vf+V0)-.2))*(c.surf==='k'?H.kerb:1):S.grip*c.gr*tyreGrip(c)*dmgGrip(c)*WP.grip,dragF=H?(c.tow?0.72:1)*H.drag:c.tow?0.72:1;
  // longitudinal
  let a=-DRAG*dragF*vf*Math.abs(vf)-Math.sign(vf)*1.5;         // drag + engine braking
  const gv=gas===true?1:Math.max(0,Math.min(1,+gas||0));          // gas: true = full, 0..1 = analog (gamepad trigger)
  if(gv)a+=(driveAccel(Math.max(vf,0),c.pw*(c.boost?(c.boostK||OVERTAKE):1)*(1-0.07*(c.dmg?c.dmg.fl:0)),dragF*(1+0.06*(c.dmg?c.dmg.rw:0)))*S.trac*(H?H.trac:1)*(0.85+0.15*Math.min(c.tw?c.tw[2]:1,c.tw?c.tw[3]:1))*(1-.1*(c.slide||0))-a)*gv;
  const bk=brake===true?1:+brake||0;                            // brake: true = full, 0..1 = partial (auto-braking)
  if(bk)a=vf>0.5?Math.min(a,-brakeDecel(sp)*(H?grip*H.brk:grip)*bk):bk>=1?-REV_ACC:a; // when stopped, hold brake to reverse
  if(S.d1)a-=vf>0?S.d0+S.d1*vf:-S.d0;                          // grass / gravel drag (light in reverse so you can back out)
  vf+=a*dt;if(!gv&&!bk&&Math.abs(vf)<0.3)vf=0;
  if(vf>WP.vmax)vf=Math.max(WP.vmax,vf-12*dt);   // a flat / missing wheel: the car can't go faster than this
  vf=Math.max(-REV_MAX,Math.min(MAXV*1.08,vf));
  // steering -> yaw rate, limited by available grip
  if(c===R.player){   // the player's hands: they start, build up and stop gently, never swing past where they are going, and at speed
    // turn only as far as the tyres can use (steerSpan). Straightening up is a little quicker than turning in
    const lk=steerSpan(c,sp,grip),to=Math.max(-lk,Math.min(lk,steerIn)),k=(Math.abs(to)<Math.abs(c.steer)||to*c.steer<0?15:12.5)*(H?H.turn:1);
    c.sv=((c.sv||0)+(to-c.steer)*k*k*dt)/(1+2*k*dt);c.steer+=c.sv*dt}
  else c.steer+=(steerIn-c.steer)*Math.min(1,dt*10);
  let w=vf*Math.tan((c.steer+(c.dmg?c.dmg.su*0.05*(c.dmgSide||1):0)+WP.pull)*steerMax(sp))/WB;   // bent suspension pulls to one side
  const wmax=latGrip(sp)*frontPush(c)*(H?grip*(bk?H.trail*H.off:gv?H.on:H.off):grip)/Math.max(sp,1);
  // c.load: cornering demand / grip (>1 = the tyres are past the limit and scrubbing); sfx.js uses it for the squeal
  c.load=Math.abs(w)/Math.max(wmax,1e-3);
  if(c===R.player){const x=c.load;w=Math.sign(w)*wmax*(x<.84?x:.84+.16*Math.tanh((x-.84)/.16))}   // the tyres run out of grip softly, not at a sharp edge
  else w=Math.max(-wmax,Math.min(wmax,w));
  // worn rears: on the throttle in a corner the tail steps out (c.slip: how far the nose points in, radians) and the car gives up some
  // of its turning until the throttle is eased. c.aid (state.js): milder with the steering assist
  {const r=c.tw&&!bk&&sp>8?clamp01((.6-(c.tw[2]+c.tw[3])/2)/.5):0,q=r?r*gv*clamp01((c.load-.55)/.4)*Math.max(.2,clamp01((75-sp)/40))*(c.aid??1):0,was=c.slip||0;
    if(q||was){let n=was+(Math.sign(w)*q*SLIP-was)*Math.min(1,dt*6);if(!q&&Math.abs(n)<1e-4)n=0;c.slip=n;c.h+=n-was;c.slide=Math.abs(n)/SLIP;w*=1-.12*c.slide}}
  c.h+=w*dt;c.ax=a;c.ay=w*vf;   // accelerations for the body's dive / roll
  if(c.spin){c.h+=c.spin*dt;c.spin*=Math.exp(-dt*(c.off?1.6:Math.abs(c.spin)<.35?6:2.6));if(Math.abs(c.spin)<0.02)c.spin=0}   // yaw kick from a contact
  wearTyres(c,dt,sp,Math.abs(w*vf)/Math.max(1,latGrip(sp)*grip),bk,gv,S,R);
  {const out=-(c.slip||0)*vf;vl=out+(vl-out)*Math.exp(-dt*(c.off?3:10))}
  const nfx=Math.cos(c.h),nfy=Math.sin(c.h);
  c.vx=nfx*vf-nfy*vl;c.vy=nfy*vf+nfx*vl;
  c.x+=c.vx*dt;c.y+=c.vy*dt;
  // track position
  const pr=T.project(c.x,c.y,c.idx);
  let di=pr.i-c.idx;if(di<-T.N/2)di+=T.N;else if(di>T.N/2)di-=T.N;
  c.idx=pr.i;c.prog+=di;c.z=pr.z;c.s=pr.s;c.t=pr.t; // t = fraction along the current 5 m step
  if(T.ground){ // model circuits: real ground height, surface and barriers
    const g=T.ground.at(pr.i,pr.t,pr.s,T.step);c.z=g.z;c.surf=g.kind;c.pitch=Math.atan(g.slope);c.roll=-Math.atan(g.bank);c.off=g.kind==='g'||g.kind==='s'}
  if(c.inPit){c.off=false;c.surf='p'}   // pit lane: its own asphalt, beyond the track's barrier line
  // sausage kerbs behind the chicane apexes: riding one costs a little speed
  if(T.__kerb&&!c.inPit&&(c.surf==='g'||c.surf==='k')&&sp>8){const n=T.nrm(pr.i),o=pr.s>0?.8:-.8,q=T.__kerb(c.x+n[0]*o,c.y+n[1]*o);if(q&&q.s){const k=Math.exp(-dt*.35*(H?1+4*(1-H.kerb):1));c.vx*=k;c.vy*=k}}
  const kb=T.kerb&&T.kerb[pr.i]?T.kerbW:0;  // kerbs count as track
  if(!T.ground){c.off=pr.s>pr.wr+kb+0.6||pr.s<-pr.wl-kb-0.6;c.surf=c.off?'g':'a'}
  const run=T.elev[pr.i]>1?1.2:(T.pit[pr.i]&&Math.sign(pr.s)===T.pitSide)?T.pitWall-0.2:T.runoff;
  const lim=T.walls?(pr.s>0?T.wide:-T.wide):T.ground?(pr.s>0?T.ground.wallR[pr.i]-1.1:T.ground.wallL[pr.i]+1.1):pr.s>0?pr.wr+run-1:-(pr.wl+run-1);
  if(T.walls&&!c.inPit)hitWalls(c,T.walls);
  if(!c.inPit&&Math.abs(pr.s)>Math.abs(lim)){ // barrier: push back, kill outward speed, scrub
    const n=T.nrm(pr.i),over=pr.s-lim;c.x-=n[0]*over;c.y-=n[1]*over;
    const vn=c.vx*n[0]+c.vy*n[1];if(vn*Math.sign(pr.s)>0){c.vx-=n[0]*vn;c.vy-=n[1]*vn;c.scrape={lon:0,lat:(n[0]*-Math.sin(c.h)+n[1]*Math.cos(c.h))*Math.sign(pr.s)>0?1:-1};
      const fx2=Math.cos(c.h),fy2=Math.sin(c.h),head=Math.abs(n[0]*fx2+n[1]*fy2);if(Math.abs(vn)>3.5)c.lastWallImp=Math.abs(vn);{const q=Math.sign(pr.s);addDamage(c,Math.abs(vn),head>0.5?2:0,q,(n[0]*fx2+n[1]*fy2)*q,(n[1]*fx2-n[0]*fy2)*q)}}   // nose-first into the barrier: front wing
    c.vx*=0.97;c.vy*=0.97}
  c.wetHere=R.wetAt?R.wetAt(R,c):0;   // conditions.js
  // sectors and laps
  const lapNo=Math.floor(c.prog/T.N),frac=c.prog/T.N-lapNo,sec=c.prog<0?0:T.sectorAt(frac);
  if(sec===c.sec+1){c.cur[c.sec]=R.raceT-c.secStart;c.secStart=R.raceT;c.sec=sec}
  if(lapNo>c.lap&&lapNo>=1){
    const lt=R.raceT-c.lapStart;c.cur[2]=R.raceT-c.secStart;
    c.laps.push(lt);(c.lapPos??=[]).push(1+R.cars.filter(o=>o!==c&&o.prog>c.prog).length);if(c.best===null||lt<c.best)c.best=lt;
    for(let k=0;k<3;k++)if(c.cur[k]!=null&&(c.bestSec[k]===null||c.cur[k]<c.bestSec[k]))c.bestSec[k]=c.cur[k];
    c.last=c.cur;c.cur=[];c.sec=0;c.secStart=R.raceT;c.lapStart=R.raceT;c.lap=lapNo;
    if((c.lap>=R.laps||R.won)&&!c.done){c.done=true;c.finT=R.raceT;R.won=true}}   // once the winner is home, a lapped car finishes as it next crosses the line
  return vf;
}

// solid barriers: the car is two circles (front/rear axle, ~its width). A glancing touch slides along and scrubs
// a little speed; a square hit stops the car hard. c.impact = speed into the wall (m/s), for damage later.
// --- tyres ---------------------------------------------------------------------------------------------------------
// wear per tyre from cornering load (outside tyres more), braking (fronts) and traction (rears), more on kerbs, grass and gravel;
// medium: ~40 % left after ~30 Monza laps of race pace. Grip falls gently, then a cliff below 25 %.
// life: laps to the cliff (20 % left) over a full-length Grand Prix at race pace. The race length you pick scales it:
// a soft that lasts 23 laps of a full race lasts ~4 laps of a 5 % race (R.tyreScale = chosen share ^ 0.6, state.js)
// wet: share of that grip left as the road gets wetter (0 dry, 0.5 light rain, 1 soaked). Quickest at Monza: slicks up to
// ~0.23, inters to ~0.7, full wets above
const SLICK_WET=[[0,1],[0.15,0.885],[0.5,0.596],[1,0.404]];
export const COMPOUND={soft:{life:23,grip:1.04,wet:SLICK_WET},mid:{life:33,grip:1,wet:SLICK_WET},hard:{life:45,grip:0.97,wet:SLICK_WET},
  inter:{life:30,grip:0.88,wet:[[0,1],[0.15,0.989],[0.5,0.909],[1,0.682]]},wet:{life:40,grip:0.8,wet:[[0,1],[0.15,0.988],[0.5,0.925],[1,0.875]]}};
export function compoundGrip(k,w=0){const C=COMPOUND[k]||COMPOUND.mid;if(w<=0)return C.grip;const t=C.wet;
  for(let i=1;i<t.length;i++)if(w<=t[i][0]){const[a,x]=t[i-1],[b,y]=t[i];return C.grip*(x+(y-x)*(w-a)/(b-a))}return C.grip*t[t.length-1][1]}
// rain tyres overheat on a dry line; slicks barely wear on a wet road
const wetWear=(k,w)=>k==='inter'?1+2*Math.max(0,1-w/0.25):k==='wet'?1+2.5*Math.max(0,1-w/0.5):1-0.5*w;
// how long a new set lasts in a race of so many laps on this circuit: [laps driven hard, laps at race pace], to the point where the grip
// drops away. info.wear = how kind the circuit is to its tyres, measured over long runs of 22 cars; w: how wet the road is
export function tyreLaps(k,info,laps,w=0){const full=info&&info.laps||laps,hi=(COMPOUND[k]||COMPOUND.mid).life*(info&&info.wear||.88)*Math.min(1,laps/Math.max(1,full))**0.6/Math.max(1,wetWear(k,w));return[hi*.84,hi]}
export function lapRange(k,info,laps,w=0){const[a,b]=tyreLaps(k,info,laps,w),z=Math.max(1,Math.round(b)),y=Math.max(1,Math.min(z,Math.floor(a)));return y===z?z===1?'1 lap':z+' laps':`${y}–${z} laps`}
const LOAD_AVG=0.6;   // the average wear load over a Monza lap at race pace (load formula below)
// what each wheel stands on, looked up every 4th step: kerbs cost 4 times the road, less for soft and high cars, more for stiff and low ones
// (handling().wear); grass and gravel tear at the tread: a second there costs as much as so many metres of road
const KERB_WEAR=4,LOOSE={g:500,s:1000},WHEELS=[[1.7,-.8],[1.7,.8],[-1.8,-.8],[-1.8,.8]];
function treads(c,T){const W=c.under||(c.under=['a','a','a','a']);if(c.inPit||c.air){W.fill('a');return W}
  if((c.underN=(c.underN||0)+1)%4!==1)return W;
  if(c.surf==='a'&&c.s<T.wr[c.idx]-2.6&&c.s>2.6-T.wl[c.idx])return W.fill('a');   // well inside the white lines
  const f=Math.cos(c.h),n=Math.sin(c.h),q=T.nrm(c.idx);
  for(let i=0;i<4;i++){const[a,b]=WHEELS[i],x=f*a-n*b,y=n*a+f*b,k=T.__kerb&&T.__kerb(c.x+x,c.y+y);
    if(k&&k.h>.004){W[i]='k';continue}
    const s=(c.s||0)+x*q[0]+y*q[1],u=(c.t||0)+(x*q[1]-y*q[0])/T.step,e=Math.floor(u);W[i]=T.ground?T.ground.at(T.M(c.idx+e),u-e,s,T.step).kind:c.off?'g':'a'}
  return W}
function wearTyres(c,dt,sp,lat,bk,gv,S,R){
  if(!c.tw||sp<2)return;const C=COMPOUND[c.comp]||COMPOUND.mid,turn=Math.sign(c.steer||0);
  const lifeM=C.life*(R.tyreScale||1)*(R.track.total||5000),k=sp*dt*0.8/lifeM/LOAD_AVG*wetWear(c.comp,c.wetHere||0),W=treads(c,R.track),kerb=1+(KERB_WEAR-1)*(c.su?c.su.wear:1),loose=dt*.8/lifeM*Math.min(1,sp/25),bias=c.su?c.su.bias:0;   // bias: brakes set to the front wear the fronts, set to the rear the rears

  for(let i=0;i<4;i++){const front=i<2,right=i%2===1,outside=turn>0?!right:turn<0?right:false;
    const load=0.25+lat*(outside?1.15:0.55)+(front?bk*0.9*(1+bias):gv*0.45-Math.max(-.6,Math.min(.2,bk*.9*bias)));const more=W[i]==='k'?k*load*(kerb-1):loose*(LOOSE[W[i]]||0);c.tw[i]=Math.max(0,c.tw[i]-k*load-more);if(more)c.scuff=(c.scuff||0)+more/4;
    if(R.pits&&c.flat&&!c.flat[i]&&c.tw[i]<0.03){c.flat[i]=1;c.wheelNew={w:i,lost:false}}}   // worn through: puncture (once pit stops exist)
}
export function tyreGrip(c){
  return c.tw?compoundGrip(c.comp,c.wetHere)*(axleGrip(c,0)+axleGrip(c,2))/2:1}
// grip of the front (k 0) or rear (k 2) tyres by their wear: 5 % gone half worn, 11 % at three quarters, 28 % at the end, falling faster from 55 %
function axleGrip(c,k){const x=1-(c.tw[k]+c.tw[k+1])/2,y=Math.max(0,x-.55);return 1-.1*x-.9*y*y}
// fronts more worn than the rears: the car pushes wide
export const frontPush=c=>c.tw?1-.7*Math.max(0,axleGrip(c,2)-axleGrip(c,0)):1;
const clamp01=v=>Math.max(0,Math.min(1,v)),SLIP=.1;   // radians (6 degrees) the tail hangs out when the rears are gone
// --- damage --------------------------------------------------------------------------------------------------------
// fw front wing (front grip), rw rear wing (rear grip, drag), fl floor (downforce / power), su suspension (pulls, grip)
export function dmgGrip(c){const d=c.dmg;return d?1-0.14*d.fw-0.08*d.rw-0.06*d.fl-0.08*d.su:1}
// impact speed (m/s) at a point on the car: lon > 0 front, < 0 rear; lat side. Small knocks do nothing.
export const NO_DMG=7;   // m/s into the wall or the other car (25 km/h)
export function addDamage(c,imp,lon,lat,dx=lon,dz=lat){   // dx, dz: the way from the car to what it hit, on the car (damage.js)
  if(!c.dmg)return;if(imp>1.2&&(!c.hitFx||imp>c.hitFx.imp))c.hitFx={imp,lon,lat};   // debris / sparks (fx.js)
  if(imp<3.5)return;c.impSeq=(c.impSeq||0)+1;c.impLast=imp;   // for the impact sound (sfx.js)
  if(imp<=NO_DMG)return;   // a slight contact is heard and felt, nothing breaks
  if((c.blows??=[]).length<8)c.blows.push({imp,lon:dx===lon&&dz===lat?0:lon,lat:dx===lon&&dz===lat?0:lat,dx,dz});   // where the bodywork shows it
  const d=c.dmg,a=Math.min(0.9,(imp-3.5)*0.055)*Math.min(1,(imp-NO_DMG)/5),k=c.dmgK??1;   // full damage from 12 m/s on
  const was={...d};
  if(lon>1.6){d.fw=Math.min(1,d.fw+a*k);d.su=Math.min(1,d.su+a*0.25*k)}
  else if(lon<-1.6){d.rw=Math.min(1,d.rw+a*0.8*k);d.fl=Math.min(1,d.fl+a*0.3*k)}
  else{d.su=Math.min(1,d.su+a*0.7*k);d.fl=Math.min(1,d.fl+a*0.4*k);c.dmgSide=lat>0?-1:1}
  c.dmgNew=Object.keys(d).find(q=>d[q]>=0.25&&was[q]<0.25)||c.dmgNew;   // for the HUD banner
  // the corner that took the hit: a hard knock can puncture its tyre, a very hard one tears the wheel off
  if(c.flat){const sd=lat||(Math.abs(dz)>.15?dz:0),w=(lon>=0?0:2)+(sd>0?1:sd<0?0:(Math.random()<0.5?1:0));   // a wall: the side that touched it
    if(!c.lost[w]&&imp>17&&Math.random()<0.45){c.lost[w]=1;c.flat[w]=1;c.wheelNew={w,lost:true,imp};c.wheelLostFx=w+1}   // corner + 1 (0 = none)
    else if(!c.flat[w]&&imp>8&&Math.random()<Math.min(0.6,(imp-8)*0.06)){c.flat[w]=1;c.wheelNew={w,lost:false}}}
  // race-ending damage (as in F1, the car can't go on): a wheel torn off, suspension broken, a huge impact
  // (~100 km/h into the barrier or another car), or most of the car wrecked
  const tot=d.fw+d.rw+d.fl+d.su,lostN=c.lost?c.lost.reduce((a,b)=>a+b,0):0;
  if(!c.dnf){const why=lostN?'wheel':d.su>=0.8?'suspension':imp>=28?'impact':tot>=2.6?'damage':null;if(why){c.dnf=true;c.dnfWhy=why}}
}
// flat tyres and lost wheels: grip, a pull towards that side and a top-speed limit (you can still limp back)
export function wheelPenalty(c){
  if(c.dnf&&c.lost&&c.lost.some(Boolean))return{grip:0.35,pull:0,vmax:0};   // sitting on the bare corner: it scrapes to a stop
  if(!c.flat)return{grip:1,pull:0,vmax:Infinity};let grip=1,pull=0,vmax=Infinity;
  for(let i=0;i<4;i++){const side=i%2?1:-1;
    if(c.lost[i]){grip-=0.32;pull+=side*0.09;vmax=Math.min(vmax,26)}
    else if(c.flat[i]){grip-=0.13;pull+=side*0.035;vmax=Math.min(vmax,44)}}
  return{grip:Math.max(0.35,grip),pull,vmax};
}

export function hitWalls(c,W){
  const fx=Math.cos(c.h),fy=Math.sin(c.h);c.impact=0;
  const v0=Math.hypot(c.vx,c.vy);
  for(const off of[1.7,-1.6]){
    const hit=W.contact(c.x+fx*off,c.y+fy*off,1.05,c.z);if(!hit)continue;
    c.x+=hit.nx*hit.depth;c.y+=hit.nz*hit.depth;
    const vn=c.vx*hit.nx+c.vy*hit.nz;
    if(v0>6){const lat=-hit.nx*fy+hit.nz*fx>0?-1:1;c.scrape={lon:off,lat};(c.rub??=[0,0])[lat>0?1:0]+=v0/240}   // rubbing along it: sparks and paint (fx.js), metres rubbed (damage.js; two circles, 120 steps a second)
    if(vn<0){const imp=-vn;c.impact=Math.max(c.impact,imp);if(imp>3.5)c.lastWallImp=imp;addDamage(c,imp,off*1.2,0,-(hit.nx*fx+hit.nz*fy),hit.nx*fy-hit.nz*fx);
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
// contacts between cars this step, for the stewards (penalties.js empties it): imp = closing speed (m/s), with each car's state
// from before the hit, as the hit itself can end a race
export const contacts=[];
const dmgSum=c=>c.dmg?c.dmg.fw+c.dmg.rw+c.dmg.fl+c.dmg.su:0;
export function collide(a,b){
  const t=touching(a,b);if(!t)return;
  const{nx,ny}=t,o=t.o/2;a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;
  const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rv>=0)return;
  if(rv<-1.5&&contacts.length<200)contacts.push({a,b,imp:-rv,dnfA:!!a.dnf,dnfB:!!b.dnf,dmgA:dmgSum(a),dmgB:dmgSum(b),spinA:Math.abs(a.spin||0),spinB:Math.abs(b.spin||0),vA:Math.hypot(a.vx,a.vy),vB:Math.hypot(b.vx,b.vy),axA:a.ax||0,axB:b.ax||0});
  // equal masses: normal impulse with a little bounce, sliding friction along the contact, and a yaw kick for hits
  // away from the centre of mass (a rear-quarter tap spins the car)
  const e=0.25,j=-(1+e)*rv/2;a.vx-=nx*j;a.vy-=ny*j;b.vx+=nx*j;b.vy+=ny*j;
  const tx=-ny,ty=nx,rt=(b.vx-a.vx)*tx+(b.vy-a.vy)*ty,f=Math.max(-0.3*j,Math.min(0.3*j,rt/2));a.vx+=tx*f;a.vy+=ty*f;b.vx-=tx*f;b.vy-=ty*f;
  // rubbing wheels only nudges a car, its tyres hold it; from a real knock on (closing at 3 to 9 m/s) it is turned round
  const px=(a.x+b.x)/2,py=(a.y+b.y)/2,kk=Math.max(0,Math.min(1,(-rv-3)/6)),yk=.1+.9*kk*kk*(3-2*kk);
  for(const[c,s]of[[a,-1],[b,1]]){const rx=px-c.x,ry=py-c.y,arm=rx*ny*s-ry*nx*s;   // lever of the impulse about the car's centre
    c.spin=Math.max(-2.2,Math.min(2.2,(c.spin||0)-arm*j*0.12*yk));
    const fx=Math.cos(c.h),fy=Math.sin(c.h);addDamage(c,j*2,rx*fx+ry*fy,-rx*fy+ry*fx)}
  a.contactT=b.contactT=performance.now();a.contactImp=b.contactImp=j*2;   // closing speed (m/s)
  if(j*2>8){const af=Math.cos(a.h)*nx+Math.sin(a.h)*ny,bf=-(Math.cos(b.h)*nx+Math.sin(b.h)*ny);
    // wheel over wheel: only when the front tyre of the car behind meets a rear tyre of the car ahead (offset by about a
    // wheel's width, not nose to gearbox) at a big closing speed does it ride up and get launched - the real mechanism
    if(j*2>18&&!a.inPit&&!b.inPit&&Math.hypot(a.vx,a.vy)>30&&Math.hypot(b.vx,b.vy)>30&&!a.flagCap&&!b.flagCap){const W=(x,y)=>{const fx=Math.cos(y.h),fy=Math.sin(y.h),lat=Math.abs(-(x.x-y.x)*fy+(x.y-y.y)*fx);
        if(lat>0.55&&lat<1.6&&!x.air&&!x.launch&&Math.random()<0.5)x.launch={v:Math.min(8,1+j*0.25),flip:j*2>30&&Math.random()<0.4}};
      if(af>0.7)W(a,b);else if(bf>0.7)W(b,a)}}
}
