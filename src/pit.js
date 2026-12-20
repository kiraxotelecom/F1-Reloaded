// Pit stops. A car that has asked to box (c.boxReq) is taken over at the pit entry and driven down the pit lane:
// limiter on (80 km/h), stop in its team's box, new tyres (and a new front wing when it's broken), back out to the exit.
// The pit lane is described by the circuit (info.pit): a path of [track sample (unwrapped past the line), lateral m]
// points, the box row, and where the speed limit starts / ends.
import{COMPOUND}from'./physics.js';
import{TEAMS}from'./data/teams.js';

const unwrap=(T,i,from)=>{let u=i;while(u<from-T.N/2)u+=T.N;return u};
// lateral offset of the pit lane at a (fractional) track position
export function pitLat(T,u){const P=T.info.pit.path;if(u<=P[0][0])return P[0][1];
  for(let k=0;k<P.length-1;k++){const[a,la]=P[k],[b,lb]=P[k+1];if(u<=b)return la+(lb-la)*(u-a)/(b-a)}return P[P.length-1][1]}

// tyres for the rest of the race: the softest compound that lasts (to the cliff) the laps that are left
export function pickCompound(R,c){const left=Math.max(1,R.laps-c.lap-(c.prog%R.track.N)/R.track.N);
  for(const k of['soft','mid','hard'])if(COMPOUND[k].life*(R.tyreScale||1)*0.95>=left)return k;return 'hard'}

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
const busy=(R,c,bu)=>R.cars.some(o=>o!==c&&o.pit&&o.pit.boxU===bu&&(o.pit.phase==='park'||o.pit.phase==='box'||o.pit.phase==='pull'));

// called every physics step for each car; returns controls when the pit has the car, else null ({script:true}: the
// pit placed the car itself this step - no physics step for it)
export function pitControl(c,R,dt){
  const T=R.track,I=T.info.pit;if(!I)return null;
  const sp=Math.hypot(c.vx,c.vy),u=unwrap(T,c.idx+(c.t||0),I.path[0][0]);
  if(!c.pit){   // take the car in at the entry if it asked to box
    // anywhere in the pit lane (the player drove in, called or not): the lane takes the car - to its box if it can still
    // stop there, else straight through and out
    const last=I.path[I.path.length-1][0],inLane=u>=I.path[0][0]&&u<last&&pitLat(T,u)>=3.5&&Math.abs((c.s||0)-pitLat(T,u))<4;
    if(!c.done&&!c.dnf&&((c.boxReq&&u>=I.path[0][0]-1&&u<I.path[0][0]+2)||(inLane&&(c.boxReq||!c.ai)))){
      const bu=boxOf(T,c);c.pit={phase:u<bu-PARK_IN/T.step-0.5?'in':'out',boxU:bu};c.inPit=true;c.boxReq=false;
      if(!c.nextComp)c.nextComp=pickCompound(R,c)}
    else return null}
  const P=c.pit,box=P.boxU,lim=I.limit;
  // ---- scripted: park nose-in at the garage / stopped / reverse out ----
  if(P.phase==='park'){const rem=P.C.len-P.d;P.v=Math.max(2,Math.min(P.v-1.5*dt,Math.sqrt(2*5*rem)));P.d+=P.v*dt;
    const q=along(P.C,P.d);setPose(c,T,box,q,q.dir,rem>0.05?P.v:0);
    if(P.d>=P.C.len-0.02){P.phase='box';P.t=0;P.dur=2.1+(c.dmg&&c.dmg.fw>=0.25?4:0)+Math.random()*0.5}
    return{script:true}}
  if(P.phase==='box'){P.t+=dt;setPose(c,T,box,along(P.C,P.C.len),TURN,0);
    // safe release: wait while a car is coming down the lane close behind where we'll reverse to
    const traffic=R.cars.some(o=>o!==c&&o.pit&&o.pit.boxU!==box&&(o.pit.phase==='in'||o.pit.phase==='out')&&Math.hypot(o.vx,o.vy)>1.5&&(()=>{const uo=unwrap(T,o.idx+(o.t||0),I.path[0][0]);return uo<box+1&&uo>box-6})());
    if(P.t>=P.dur&&!traffic){// the stop: tyres, a new front wing
      const was=c.comp;c.comp=c.nextComp||pickCompound(R,c);
      // pit-stop notice for the timing tower
      R.pitFeed={code:c.code,team:c.team,from:was,to:c.comp,dur:P.t,t:performance.now()};c.tw=[1,1,1,1];c.flat=[0,0,0,0];if(c.dmg&&c.dmg.fw>=0.25)c.dmg.fw=0;
      c.stops=(c.stops||0)+1;c.pitDone={t:P.t,comp:c.comp};
      const P3=[0,I.box.lat],L=pitLat(T,box+PULL_OUT/T.step);
      P.phase='pull';P.R=curve([P3,[7,P3[1]],[PULL_OUT-7,L],[PULL_OUT,L]]);P.d=0;P.v=0}
    return{script:true}}
  if(P.phase==='pull'){P.v=Math.min(P.v+7*dt,14);P.d+=P.v*dt;
    const q=along(P.R,P.d);setPose(c,T,box,q,q.dir,P.v);
    if(P.d>=P.R.len-0.02)P.phase='out'   // back in the fast lane, moving: the lane drives it to the exit
    return{script:true}}
  // ---- driven: down the fast lane to the box (or out to the exit) ----
  const Ld=Math.max(6,sp*0.6)/T.step,ua=u+Ld,lat=pitLat(T,ua);
  const k=T.M(Math.round(ua)),q=T.pts[k],n=T.nrm(k),tx=q[0]+n[0]*lat,ty=q[1]+n[1]*lat;
  let al=Math.atan2(ty-c.y,tx-c.x)-c.h;while(al>Math.PI)al-=2*Math.PI;while(al<-Math.PI)al+=2*Math.PI;
  const steer=Math.max(-1,Math.min(1,al*2.2));
  // speed: limiter between the lines, walking pace to turn into the box, racing speed outside
  let want=80;const inLimit=u>=lim[0]&&u<=lim[1];if(inLimit)want=I.speed;
  else if(u<lim[0])want=Math.min(want,Math.sqrt(I.speed*I.speed+2*14*Math.max(0,(lim[0]-u)*T.step-4)));   // down to the limit by the line
  if(P.phase==='in'){const u0=box-PARK_IN/T.step,toU0=(u0-u)*T.step,held=busy(R,c,box);   // team-mate still in the box: wait in the lane
    want=Math.min(want,Math.sqrt((held?0:110)+2*8*Math.max(0,toU0-(held?1:0))));
    if(toU0<=0.3&&!held){P.phase='park';P.d=0;P.v=Math.max(2,Math.min(11,sp));
      const a0=(u-box)*T.step,l0=c.s||lat,P3=[0,I.box.lat];
      P.C=curve([[a0,l0],[a0+7,l0],[-7,P3[1]],P3]);return pitControl(c,R,dt)}}
  // past the exit line: racing again (an out lap in the timing tower until the car next crosses the line)
  if(P.phase==='out'&&u>lim[1]+2){c.pit=null;c.inPit=false;c.nextComp=null;c.outLap=c.lap}
  return{steer,gas:sp<want-0.5?(want>30?true:0.6):0,brake:sp>want+0.8?Math.min(1,(sp-want)/6):0};
}
