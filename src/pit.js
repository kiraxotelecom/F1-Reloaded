// Pit stops. A car that has asked to box (c.boxReq) is taken over at the pit entry and driven down the pit lane:
// limiter on (80 km/h), stop in its team's box, new tyres (and a new front wing when it's broken), back out to the exit.
// The pit lane is described by the circuit (info.pit): a path of [track sample (unwrapped past the line), lateral m]
// points, the box row, and where the speed limit starts / ends.
import{COMPOUND,WB,steerMax,latGrip,tyreGrip,dmgGrip,wheelPenalty}from'./physics.js';
import{tyreFor,weatherCall}from'./conditions.js';
import{TEAMS}from'./data/teams.js';

const unwrap=(T,i,from)=>{let u=i;while(u<from-T.N/2)u+=T.N;return u};
// speed in the lane. info.pit.free (Interlagos): the lane runs on past the end of the limit, [track sample, m/s] from there; braked for in time
export function laneSpeed(T,u,g=1){   // g: grip there is (rain, worn tyres), 1 = dry
  const I=T.info.pit;let v=I.speed;if(!I.free||u<I.free[0][0])return v;
  for(const[a,w]of I.free)if(u>=a)v=w*Math.sqrt(g);for(const[a,w]of I.free)if(a>u)v=Math.min(v,Math.sqrt(w*w*g+2*7*g*(a-u)*T.step));return v}
// lateral offset of the pit lane at a (fractional) track position
export function pitLat(T,u){const P=T.info.pit.path;if(u<=P[0][0])return P[0][1];
  for(let k=0;k<P.length-1;k++){const[a,la]=P[k],[b,lb]=P[k+1];if(u<=b)return la+(lb-la)*(u-a)/(b-a)}return P[P.length-1][1]}

// info.pit.smooth (Spa, whose lane opens in the middle of a bend): the way in as a line on the ground, a point every half metre.
// The car follows it by distance: across a bend the samples of the track lie far apart, and steering by them cut the corner
function laneIn(T){if(T.__laneIn)return T.__laneIn;const I=T.info.pit,R=[],L=[];for(let u=I.path[0][0];u<=I.limit[0]+16;u+=.05){const i=Math.floor(u),f=u-i,l=pitLat(T,u),A=T.pts[T.M(i)],B=T.pts[T.M(i+1)],n=T.nrm(i),m=T.nrm(i+1);
    R.push([A[0]+(B[0]-A[0])*f+(n[0]+(m[0]-n[0])*f)*l,A[1]+(B[1]-A[1])*f+(n[1]+(m[1]-n[1])*f)*l])}
  let left=0;L.push(R[0]);for(let k=1;k<R.length;k++){let a=R[k-1];const b=R[k];let d=Math.hypot(b[0]-a[0],b[1]-a[1]);while(left+d>=.5){const q=(.5-left)/d;a=[a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q];L.push(a);d=Math.hypot(b[0]-a[0],b[1]-a[1]);left=0}left+=d}
  const h=L.map((_,k)=>{const a=L[Math.max(0,k-1)],b=L[Math.min(L.length-1,k+1)];return Math.atan2(b[1]-a[1],b[0]-a[0])});
  const r=h.map((_,k)=>{const a=Math.max(0,k-5),b=Math.min(h.length-1,k+5),d=h[b]-h[a];return(b-a)*.5/Math.max(1e-3,Math.abs(Math.atan2(Math.sin(d),Math.cos(d))))});return T.__laneIn={L,h,r}}
// where a car is on it: k the nearest point, off metres to the right of it, dh how far it points away from it
function onLaneIn(T,c){const{L,h}=laneIn(T);let k=0,d=1e18;for(let i=0;i<L.length;i++){const e=(L[i][0]-c.x)**2+(L[i][1]-c.y)**2;if(e<d){d=e;k=i}}
  let dh=c.h-h[k];dh=Math.atan2(Math.sin(dh),Math.cos(dh));return{k,off:(c.y-L[k][1])*Math.cos(h[k])-(c.x-L[k][0])*Math.sin(h[k]),dh}}

// tyres for the rest of the race: the softest compound that lasts (to the cliff) the laps that are left
export function pickCompound(R,c){const wx=(R.wx&&weatherCall(R,c))||tyreFor(R,c);if(wx!=='mid')return wx;const left=Math.max(1,R.laps-c.lap-(c.prog%R.track.N)/R.track.N),k0=R.wx&&R.wx.mode!=='dry'?0.65:0.95;   // a race with rain has stops enough: fit slicks that go to the end
  
  for(const k of['soft','mid','hard'])if(COMPOUND[k].life*(R.tyreScale||1)*k0>=left)return k;return 'hard'}

// the side of the track the pit lane is on: 1 right, -1 left (Marina Bay)
export const pitSide=T=>Math.sign(T.info.pit.box.lat);
export function boxOf(T,c){const B=T.info.pit.box,i=Math.max(0,TEAMS.findIndex(t=>t.id===c.team));return B.from+(B.to-B.from)*(i+0.5)/TEAMS.length}

// The box: the car leaves the fast lane PARK_IN metres before its garage and stops in its box in front of the garage,
// parallel to the lane (info.pit.box.lat); after the stop it pulls forward back into the fast lane (PULL_OUT metres)
// and drives to the exit. Both moves are scripted (pose set directly along a curve): too tight for the car physics.
const PARK_IN=17,TURN=0,PULL_OUT=17;
function laneAt(T,u){const i0=Math.floor(u),f=u-i0,i=T.M(i0),a=T.pts[i],b=T.pts[T.M(i0+1)];return{x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f,n:T.nrm(i),h:T.ang(i)}}
// box-local (metres along the lane from the box, metres lateral) -> world point + lane heading
function W(T,bu,al,lat){const F=laneAt(T,bu+al/T.step);return{x:F.x+F.n[0]*lat,y:F.y+F.n[1]*lat,h:F.h}}
// where (and facing which way) a car stops in the box at track position bu
export function boxPose(T,bu){const w=W(T,bu,0,T.info.pit.box.lat);return{x:w.x,y:w.y,h:w.h+TURN}}
// cubic curve in box-local coordinates with an arc-length table
function curve(P){const pts=[],L=[0];for(let k=0;k<=40;k++){const t=k/40,m=1-t,b=[m*m*m,3*m*m*t,3*m*t*t,t*t*t];
    pts.push([b[0]*P[0][0]+b[1]*P[1][0]+b[2]*P[2][0]+b[3]*P[3][0],b[0]*P[0][1]+b[1]*P[1][1]+b[2]*P[2][1]+b[3]*P[3][1]]);
    if(k)L.push(L[k-1]+Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]))}
  return{pts,L,len:L[40]}}
function along(C,d){d=Math.max(0,Math.min(C.len,d));let k=1;while(k<40&&C.L[k]<d)k++;const f=(d-C.L[k-1])/Math.max(1e-6,C.L[k]-C.L[k-1]),a=C.pts[k-1],b=C.pts[k];
  return{al:a[0]+(b[0]-a[0])*f,lat:a[1]+(b[1]-a[1])*f,dir:Math.atan2(b[1]-a[1],b[0]-a[0])}}
// put the car on the curve: world pose, velocity, track position (as stepCar would)
function setPose(c,T,bu,q,heading,v){const w=W(T,bu,q.al,q.lat),h=w.h+heading;c.x=w.x;c.y=w.y;c.h=h;c.vx=Math.cos(h)*v;c.vy=Math.sin(h)*v;c.steer=0;
  const pr=T.project(c.x,c.y,c.idx);let di=pr.i-c.idx;if(di<-T.N/2)di+=T.N;else if(di>T.N/2)di-=T.N;
  c.idx=pr.i;c.prog+=di;c.s=pr.s;c.t=pr.t;c.z=T.ground?T.ground.at(pr.i,pr.t,pr.s,T.step).z:pr.z;c.surf='p';c.off=false}
// the penalty has been served at the stop: no longer added to the race time, and the sign in the tower goes
function servePenalty(R,c,sec){c.pen=Math.max(0,(c.pen||0)-sec);let k=sec;for(const d of R.decisions||[])if(d.c===c&&d.sec&&!d.served&&k>0){d.served=true;k-=d.sec}
  if(R.rcQ)R.rcQ.push({text:`${c.code} · ${sec} SEC PENALTY SERVED`,kind:'info',mine:c===R.player,at:R.raceT})}
// ---- the garage (practice and qualifying) ----
// The car rests in one of its team's two bays, nose to the lane. It drives straight out and turns into the lane; coming back it
// stops in front of the garage and the crew push it backwards into its bay. Lengths in metres: al along the lane, z into the garage.
const BAY=3.55,DEEP=8.7,ROUT=6.8,RIN=4.6,AXLE=1.72,OUT=.6;
export const GARAGE={bay:BAY,deep:DEEP};
const bayAl=(T,c)=>(c.bay||1)*BAY*pitSide(T);
function route(P){const L=[0],D=[];for(let k=1;k<P.length;k++)L.push(L[k-1]+Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1]));
  for(let k=0;k<P.length;k++){const a=P[Math.max(0,k-1)],b=P[Math.min(P.length-1,k+1)];D.push(Math.atan2(b[1]-a[1],b[0]-a[0]))}return{pts:P,L,D,len:L[P.length-1]}}
function onRoute(C,d){d=Math.max(0,Math.min(C.len,d));let k=1;while(k<C.L.length-1&&C.L[k]<d)k++;const f=(d-C.L[k-1])/Math.max(1e-6,C.L[k]-C.L[k-1]),a=C.pts[k-1],b=C.pts[k];
  return{al:a[0]+(b[0]-a[0])*f,lat:a[1]+(b[1]-a[1])*f,dir:C.D[k-1]+(C.D[k]-C.D[k-1])*f}}
// from the bay, straight out, then a quarter turn of radius r onto the lane at lateral position `lat`
function wayOut(T,c,lat,r){const S=pitSide(T),B=T.info.pit.box.lat,a=bayAl(T,c),z0=B+S*DEEP,z1=lat+S*r,P=[];
  for(let k=0;k<=12;k++)P.push([a,z0+(z1-z0)*k/12]);for(let k=1;k<=24;k++){const q=k/24*Math.PI/2;P.push([a+r*(1-Math.cos(q)),z1-S*r*Math.sin(q)])}
  return route(P)}
// from the bay to where the car stops when it comes in, in front of its own garage (pushed along it backwards). The bay further along
// the lane: the crew swing the tail round the front wheels; the other one: a tight turn. Both stay clear of the neighbours
const parkAt=(T,c)=>{const a=bayAl(T,c);return a>0?{al:a-AXLE,lat:T.info.pit.box.lat-pitSide(T)*OUT}:{al:a+RIN,lat:T.info.pit.box.lat}};
function wayIn(T,c){const S=pitSide(T),B=T.info.pit.box.lat,a=bayAl(T,c);if(a<=0)return wayOut(T,c,B,RIN);
  const z=B-S*OUT,P=[],L=[0],D=[],n=12,m=24,z0=B+S*DEEP,z1=z+S*AXLE;for(let k=0;k<=n;k++){P.push([a,z0+(z1-z0)*k/n]);D.push(-S*Math.PI/2)}
  for(let k=1;k<=m;k++){const q=k/m*Math.PI/2;P.push([a-AXLE*Math.sin(q),z+S*AXLE*Math.cos(q)]);D.push(-S*(Math.PI/2-q))}
  for(let k=1;k<P.length;k++)L.push(L[k-1]+(k<=n?Math.abs(z1-z0)/n:Math.PI/2/m*2.7));return{pts:P,L,D,len:L[P.length-1]}}
// the garage floor is a little above the lane; c.floor: the height the car stands at in there (render.js), null outside
function garageZ(c,T,q){const B=T.info.pit.box.lat,z=(q.lat-B)*pitSide(T);if(z<.6){c.floor=null;return}
  const i=T.M(Math.round(c.pit.boxU)),g=c.pit.gz??=T.__surfY?.(T.pts[i][0]+T.nrm(i)[0]*B,T.pts[i][1]+T.nrm(i)[1]*B,T.elev[i])??(T.ground?T.ground.at(i,0,B,T.step).z:T.elev[i]);
  const k=Math.min(1,(z-.6)/3.6);c.floor=g+.072*k*k*(3-2*k);c.z=c.floor}
export function putInGarage(c,R){const T=R.track,bu=boxOf(T,c),N=T.N,u=((Math.round(bu)%N)+N)%N;
  Object.assign(c,{idx:u,prog:u,lap:0,t:0,vx:0,vy:0,steer:0,sv:0,spin:0,inPit:true,boxReq:false,nextComp:null,brain:null,off:false,surf:'p',stillT:0,sec:0,cur:[],lapStart:R.raceT,secStart:R.raceT,pit:{phase:'garage',boxU:bu,t:0}});
  c.pit.C=wayOut(T,c,pitLat(T,bu+7/T.step),ROUT);c.pit.d=0;c.pit.v=0;garageStep(c,R,0);c.zVis=c.z}
// is there room to drive out: nobody of the team at the door, no car stopping or being pushed next to it, a gap in the lane
function canLeave(c,R){const T=R.track,b=c.pit.boxU,N=T.N;
  return!R.cars.some(o=>{if(o===c||!o.pit||o.gone)return false;const P=o.pit,p=P.phase;if(p==='garage')return false;
    if(p==='leave'){const d=(P.boxU-b)*T.step;return d>-95&&d<24}
    if(p==='park'||p==='stop'||p==='back')return Math.abs(P.boxU-b)*T.step<19;
    const u=unwrap(T,o.idx+(o.t||0),T.info.pit.path[0][0]),d=(u-b)*T.step;if(p==='in'&&P.boxU===b&&d>-60)return true;return d>-110&&d<14})}
function garageStep(c,R,dt){const T=R.track,P=c.pit,b=P.boxU,put=(q,back,v)=>{setPose(c,T,b,q,q.dir,v);garageZ(c,T,q)};P.t+=dt;
  if(P.phase==='garage'){put(onRoute(P.C,0),0,0);c.goT=c.go?(c.goT||0)+dt:0;if(c.go&&c.goT>(c.ai?.2:1.8)&&(!c.crewBusy||c.goT>9)&&canLeave(c,R)){c.go=false;c.crewBusy=false;P.phase='leave';P.d=0;P.v=0;P.t=0}}
  else if(P.phase==='leave'){P.v=Math.min(P.v+(P.d<4?1.6:4.5)*dt,P.d<11?4.5:11);P.d+=P.v*dt;put(onRoute(P.C,P.d),0,P.v);if(P.d>=P.C.len-.02){P.phase='out';c.floor=null}}
  else if(P.phase==='stop'){put(onRoute(P.B,P.B.len),0,0);if(P.t>1.6){P.phase='back';P.d=P.B.len;P.v=0;P.t=0}}
  else{P.v=Math.min(P.v+.7*dt,1.55,Math.sqrt(2*.55*P.d)+.04);P.d-=P.v*dt;put(onRoute(P.B,P.d),1,-P.v);
    if(P.d<=.02){P.phase='garage';P.t=0;P.d=0;P.C=wayOut(T,c,pitLat(T,b+7/T.step),ROUT);c.stops=(c.stops||0)+1}}
  return{script:true}}
const busy=(R,c,bu)=>R.cars.some(o=>o!==c&&o.pit&&o.pit.boxU===bu&&(o.pit.phase==='park'||o.pit.phase==='box'||o.pit.phase==='pull'||o.pit.phase==='stop'||o.pit.phase==='back'||o.pit.phase==='leave'));

// called every physics step for each car; returns controls when the pit has the car, else null ({script:true}: the
// pit placed the car itself this step - no physics step for it)
export function pitControl(c,R,dt){
  const T=R.track,I=T.info.pit;if(!I)return null;
  const sp=Math.hypot(c.vx,c.vy),u=unwrap(T,c.idx+(c.t||0),I.path[0][0]);
  if(!c.pit){   // take the car in at the entry if it asked to box
    // the player, stop called: taken at info.pit.take, once the last corner is finished (AI cars: at the start of the path).
    // the player in the pit lane: taken where the lane is clear of the race track (7 m out) if called; not called, only from
    // info.pit.own, deep in the lane, so running wide out of the last corner is not a pit stop. To its box if the car can
    // still stop there, else straight through and out. Not along the exit
    const at=c.ai&&!I.smooth?I.path[0][0]:I.take??I.path[0][0];
    const inLane=u>=(c.boxReq||c.ai?at:I.own??at)&&u<I.box.to&&Math.abs(pitLat(T,u))>=7&&Math.abs((c.s||0)-pitLat(T,u))<4;
    // info.pit.near: only a car within so many metres of the lane's mouth (one stopped in the run-off opposite stays out)
    const by=I.near==null||Math.abs((c.s||0)-pitLat(T,u))<I.near;
    let take=(c.boxReq&&by&&u>=at-1&&u<at+2)||(inLane&&(c.boxReq||!c.ai));
    // info.pit.smooth: called, from any point of the way in the car can still be steered from; not called, as soon as the whole car is
    // over the track's white line, between the lines of the lane and pointing down it (running wide points along the track)
    if(I.smooth&&!c.done&&!c.dnf){take=false;if(u>=at-1&&u<I.box.to&&(c.boxReq||!c.ai)){const q=onLaneIn(T,c),edge=T.paint.r[T.M(Math.round(u))]+1;
      take=u<I.limit[0]?c.boxReq?u<at+2?Math.abs(q.off)<I.near:Math.abs(q.off)<4&&Math.abs(q.dh)<.6:c.s>edge&&Math.abs(q.off)<3&&Math.abs(q.dh)<.3:inLane}}
    if(!c.done&&!c.dnf&&take){
      const bu=boxOf(T,c),room=(bu-u)*T.step-PARK_IN+(R.sess?parkAt(T,c).al:0);c.pit={phase:room>2.5&&(c.ai||sp*sp<110+2*20*room)?'in':'out',boxU:bu};
      if(!c.ai)c.pit.from={u,ds:(c.s||0)-pitLat(T,u),L:Math.max(6,I.limit[0]-3-u)};   // ease across from where the car is
      if(I.smooth&&u<I.limit[0]){const q=onLaneIn(T,c);c.pit.on={k:q.k,off:q.off}}
c.inPit=true;c.boxReq=false;
      if(!c.nextComp&&!R.sess)c.nextComp=pickCompound(R,c)}
    else return null}
  const P=c.pit,box=P.boxU,lim=I.limit;
  // knocked away from the lane's mouth: the stop is off, it carries on and comes in next lap (it used to drive across a barrier)
  const way=I.smooth&&P.phase!=='tunnel'&&u<lim[0]+8?onLaneIn(T,c):null;
  if(I.near!=null&&c.ai&&P.phase==='in'&&u<lim[0]&&(way?Math.abs(way.off)>I.near:Math.abs((c.s||0)-pitLat(T,u))>I.near+6)){c.pit=null;c.inPit=false;c.boxReq=true;return null}
  if(P.phase==='garage'||P.phase==='leave'||P.phase==='stop'||P.phase==='back')return garageStep(c,R,dt);
  // ---- scripted: park nose-in at the garage / stopped / reverse out ----
  if(P.phase==='park'){const rem=P.C.len-P.d;P.v=Math.max(2,Math.min(P.v-1.5*dt,Math.sqrt(2*5*rem)));P.d+=P.v*dt;
    const q=along(P.C,P.d);setPose(c,T,box,q,q.dir,rem>0.05?P.v:0);
    if(R.sess){if(P.d>=P.C.len-.02){P.phase='stop';P.t=0;P.B=wayIn(T,c)}return{script:true}}
    if(P.d>=P.C.len-0.02){P.phase='box';P.hold=c.pen||0;P.t=-P.hold;   // a time penalty is served first: the crew may not touch the car
      P.dur=2.1+(c.dmg&&c.dmg.fw>=0.25?4:0)+Math.random()*0.5}
    return{script:true}}
  if(P.phase==='box'){P.t+=dt;if(P.hold&&P.t>=0){servePenalty(R,c,P.hold);P.hold=0}setPose(c,T,box,along(P.C,P.C.len),TURN,0);
    // safe release: wait while a car is coming down the lane close behind where we'll reverse to
    const traffic=R.cars.some(o=>o!==c&&o.pit&&o.pit.boxU!==box&&(o.pit.phase==='in'||o.pit.phase==='out')&&Math.hypot(o.vx,o.vy)>1.5&&(()=>{const uo=unwrap(T,o.idx+(o.t||0),I.path[0][0]);return uo<box+1&&uo>box-6})());
    if(P.t>=P.dur&&!traffic){// the stop: tyres, a new front wing
      const was=c.comp;c.comp=c.nextComp||pickCompound(R,c);
      // pit-stop notice for the timing tower
      R.pitFeed={code:c.code,team:c.team,from:was,to:c.comp,dur:P.t,t:performance.now()};c.tw=[1,1,1,1];c.flat=[0,0,0,0];const wing=!!(c.dmg&&c.dmg.fw>=0.25);if(wing)c.dmg.fw=0;
      c.stops=(c.stops||0)+1;(c.pitLog??=[]).push({lap:c.lap+1,t:P.t});c.pitDone={t:P.t,comp:c.comp,wing};
      const P3=[0,I.box.lat],L=pitLat(T,box+PULL_OUT/T.step);
      P.phase='pull';P.R=curve([P3,[7,P3[1]],[PULL_OUT-7,L],[PULL_OUT,L]]);P.d=0;P.v=0}
    return{script:true}}
  if(P.phase==='pull'){P.v=Math.min(P.v+7*dt,14);P.d+=P.v*dt;
    const q=along(P.R,P.d);setPose(c,T,box,q,q.dir,P.v);
    if(P.d>=P.R.len-0.02)P.phase='out'   // back in the fast lane, moving: the lane drives it to the exit
    return{script:true}}
  // ---- a pit exit away from the track (T.pitExit, a tunnel): along its own path until it joins the track ----
  if(P.phase==='out'&&T.pitExit&&u>=I.exitAt){const q=T.pitExit.near(c.x,c.y);P.phase='tunnel';P.d=q.d;P.d0=q.d;P.off=q.off;P.v=sp}
  if(P.phase==='tunnel'){const X=T.pitExit,q0=X.at(P.d);P.v+=Math.max(-14*dt,Math.min(9*dt,q0.v-P.v));P.d+=P.v*dt;const q=X.at(P.d),f=Math.min(1,(P.d-P.d0)/25),k=P.off*(1-f*f*(3-2*f)),h0=c.h;
    c.x=q.x-Math.sin(q.h)*k;c.y=q.y+Math.cos(q.h)*k;let dh=q.h-h0;while(dh>Math.PI)dh-=2*Math.PI;while(dh<-Math.PI)dh+=2*Math.PI;c.h=h0+dh*Math.min(1,dt*12);c.vx=Math.cos(q.h)*P.v;c.vy=Math.sin(q.h)*P.v;c.steer=0;
    const pr=T.project(c.x,c.y,c.idx);let di=pr.i-c.idx;if(di<-T.N/2)di+=T.N;else if(di>T.N/2)di-=T.N;c.idx=pr.i;c.prog+=di;c.s=pr.s;c.t=pr.t;c.z=q.z;c._rp=Math.atan(q.slope);c.pitch=c._rp;c.surf='p';c.off=false;
    if(P.d>=X.len-.5||(!c.ai&&I.give&&u>=I.give)){   // give: the player drives again as soon as the lane opens onto the track
c.pit=null;c.inPit=false;c.nextComp=null}
    return{script:true}}
  // ---- driven: down the fast lane to the box (or out to the exit) ----
  const Ld=Math.max(6,sp*0.6)/T.step,ua=u+Ld,F=P.from,ft=F?Math.min(1,(ua-F.u)/F.L):1,lat=pitLat(T,ua)+(F?F.ds*(1-ft*ft*(3-2*ft)):0);
  const k=T.M(Math.round(ua)),q=T.pts[k],n=T.nrm(k),tx=q[0]+n[0]*lat,ty=q[1]+n[1]*lat;
  let al=Math.atan2(ty-c.y,tx-c.x)-c.h;while(al>Math.PI)al-=2*Math.PI;while(al<-Math.PI)al+=2*Math.PI;
  let steer=Math.max(-1,Math.min(1,al*2.2));
  if(way){const{L,h}=laneIn(T),D=Math.max(5,sp*.42),m=Math.min(L.length-1,way.k+Math.round(D*2)),O=P.on,f=O?Math.min(1,(m-O.k)/70):1,off=O?O.off*(1-f*f*(3-2*f)):0;   // eased onto the line over 35 m
    let a=Math.atan2(L[m][1]+Math.cos(h[m])*off-c.y,L[m][0]-Math.sin(h[m])*off-c.x)-c.h;a=Math.atan2(Math.sin(a),Math.cos(a));steer=Math.max(-1,Math.min(1,Math.atan(2*Math.sin(a)/D*WB)/steerMax(sp)))}
  // speed: limiter between the lines, walking pace to turn into the box, racing speed outside
  const grip=I.free?Math.min(1,c.gr*tyreGrip(c)*dmgGrip(c)*wheelPenalty(c).grip*.85):1;let want=80;const inLimit=u>=lim[0]&&u<=lim[1];if(inLimit)want=laneSpeed(T,u,grip);
  else if(u<lim[0])want=Math.min(want,Math.sqrt(I.speed*I.speed+2*14*grip*Math.max(0,(lim[0]-u)*T.step-4)));   // down to the limit by the line
  // a tight bend in the entry lane (info.pit.bend: from, to, speed): slow enough for it, slower on worn or flat tyres
  if(I.bend&&u<I.bend[1]){const b=I.bend,g=c.flat&&c.flat.some(Boolean)?.72:c.tw&&Math.min(...c.tw)<.1?.85:1,v=b[2]*g;want=Math.min(want,Math.sqrt(v*v+2*11*Math.max(0,(b[0]-u)*T.step)))}
  // the bends of the way in at the grip there is (rain, worn tyres), braked for in time
  if(way){const{r}=laneIn(T),g=c.gr*tyreGrip(c)*dmgGrip(c)*wheelPenalty(c).grip*.8;for(let k=way.k;k<r.length&&k<way.k+90;k++){const v=latGrip(12)*g*r[k];if(v<900)want=Math.min(want,Math.sqrt(v+2*9*g*Math.max(0,(k-way.k)*.5-2)))}}
  if(R.sess)for(const o of R.cars){if(o===c||!o.pit||(o.pit.phase!=='in'&&o.pit.phase!=='out'&&!(o.pit.phase==='park'&&o.pit.d<12)&&!(o.pit.phase==='leave'&&o.pit.d>5)))continue;const g=(unwrap(T,o.idx+(o.t||0),I.path[0][0])-u)*T.step;const ov=Math.hypot(o.vx,o.vy);if(g>0&&g<45)want=Math.min(want,Math.sqrt(ov**2+2*7*Math.max(0,g-8.5)));if(g>0&&g<6.5)want=Math.min(want,Math.max(3,ov-4))}   // a queue for the garages: keep a car's length
  // a race: on the way out in single file. Cars pass through each other in the pit lane, so two that left their boxes together drove
  // inside one another, and knocked each other (and the next one) the moment they were handed back to the track
  if(!R.sess&&P.phase==='out')for(const o of R.cars){if(o===c||o.gone||o.ghost)continue;const q=o.pit,uo=unwrap(T,o.idx+(o.t||0),I.path[0][0]),g=(uo-u)*T.step;if(g<0||g>45||(g===0&&c.code<o.code))continue;
    if(q?!(q.phase==='out'||q.phase==='tunnel'||(q.phase==='pull'&&q.d>6)):!(uo>lim[1]&&Math.abs((o.s||0)-pitLat(T,uo))<4))continue;
    const ov=Math.hypot(o.vx,o.vy);want=Math.min(want,Math.sqrt(ov*ov+2*7*Math.max(0,g-10)));if(g<8)want=Math.min(want,Math.max(3,ov-4))}
  const end=R.sess?parkAt(T,c).al:0;   // where the car stops, metres past the middle of its box
  if(P.phase==='in'){const u0=box+(end-PARK_IN)/T.step,toU0=(u0-u)*T.step,held=busy(R,c,box);   // team-mate still in the box: wait in the lane
    want=Math.min(want,Math.sqrt((held?0:110)+2*8*Math.max(0,toU0-(held?1:0))));
    if(toU0<=0.3&&!held){P.phase='park';P.d=0;P.v=Math.max(2,Math.min(11,sp));
      const a0=(u-box)*T.step,l0=c.s||lat,P3=[end,R.sess?parkAt(T,c).lat:I.box.lat];
      P.C=curve([[a0,l0],[a0+7,l0],[end-7,P3[1]],P3]);return pitControl(c,R,dt)}}
  if(P.phase==='out'&&u>lim[1]+2){c.pit=null;c.inPit=false;c.nextComp=null}   // past the exit line: racing again
  return{steer,gas:sp<want-0.5?(want>30?true:0.6):0,brake:sp>want+0.8?Math.min(1,(sp-want)/6):0};
}
