// Race control: Virtual Safety Car and Safety Car.
// Incidents: a car stopped on track (or beached) for a few seconds, or a heavy crash (a big jump in damage).
//  - moderate crash -> VSC: every car limited to ~60 % of its racing-line speed for ~22 s
//  - stopped car / very heavy crash -> SC: the field queues behind the leader (no overtaking, ~14 m gaps) at safety-car
//    pace for at least a lap, then "safety car in this lap" and a green-flag restart
// Each car gets c.flagCap (m/s, or null); state.js turns it into throttle cut + braking for the AI and the player.
import{targetSpeed,gapTo}from'./ai.js';
import{pitLat,pickCompound,laneSpeed}from'./pit.js';
import{wrongTyre}from'./conditions.js';
import{WAY,retire}from'./penalties.js';
import{restartGrid}from'./state.js';

export const FLAG={vsc:{t:22,pace:0.6},sc:{tMin:55,pace:0.52,gap:14},cooldown:40};

export function resetFlags(R){Object.assign(R,{flag:null,flagT:0,flagMsg:null,flagCool:6,flagLap:0,flagEnding:false,sc:null,ylw:[0,0,0],ylwWho:[null,null,null],clearT:-1e9,red:null,redDone:false,restart:false,restartLap:0});
  for(const c of R.cars){c.flagCap=null;c.stillT=0;c.dmgSum=0;c.yellow=false;c.flagged=0}}

const dsum=c=>c.dmg?c.dmg.fw+c.dmg.rw+c.dmg.fl+c.dmg.su:0;
function say(R,title,sub,kind){R.flagMsg={title,sub,kind}}

// the safety car is called
function callSC(R,lead,who){const T=R.track;R.flag='sc';R.flagT=0;R.flagLap=lead.lap;R.flagEnding=false;R.sc=T.info.pit?{phase:'wait',u:scPark(T).u,v:0,out:false}:{phase:'track',prog:lead.prog+lead.t+120/T.step,v:Math.hypot(lead.vx,lead.vy)*0.8,out:false};say(R,'Safety car deployed',who?`Incident: ${who.code||who.name}`:'','sc')}
export function updateFlags(R,dt){
  const T=R.track,C=R.cars;if(!T||R.state!=='race')return;
  if(R.flag==null&&R.flagCool>0)R.flagCool-=dt;
  if(!R.flag&&R.sc){stepSafetyCar(R,dt);if(R.sc.gone)R.sc=null}   // after the green: the safety car still drives down the pit lane to park
  const lead=C.reduce((a,c)=>c.prog>a.prog?c:a,C[0]),lastLap=lead.lap>=R.laps-1;
  // ---- incidents ----
  // like race control: a spun, stopped or off car (or a wreck / lost wheel on the circuit) = a local yellow for its
  // sector (yellows()); the neutralisations are kept for real blockages:
  //  - a car stopped ON the track for 5 s = VSC; stopped there 12 s, or two cars stopped in the same place = safety car
  //    (two retired wrecks in one place = VSC)
  //  - a car beached off the track (needs a crane) for 15 s = VSC
  //  - three or more cars stopped / wrecked in the same place = red flag (once a race, not in the last two laps)
  yellows(R,dt);
  let inc=0,who=null;
  for(const c of C){if(c.dnf)c.dnfFlagged=true;
    if(c.done||c.gone||c.ghost||c.inPit)continue;const sp=Math.hypot(c.vx,c.vy);
    c.stillT=sp<3&&R.raceT-(R.goT||0)>6?(c.stillT||0)+dt:0;
    let s=0;if(c.stillT>12&&!c.off)s=2;else if(c.stillT>5&&!c.off)s=1;else if(c.stillT>15)s=1;
    if((c.wrongT||0)>6||(c.revT||0)>9)s=Math.max(s,1);   // reversing or going the wrong way (penalties.js wayward)
    if(c.stillT>WAY.still&&!c.dnf&&R.flag!=='red'){retire(R,c,'stopped');continue}
    if(s<=(c.flagged||0))s=0;if(c.stillT<0.5)c.flagged=0;
    if(s>inc){inc=s;who=c}}
    // two cars in one place: safety car if one of them is stopped on the road; two retired wrecks (cleared in seconds) = VSC
  const B=blockage(R);if(B.n>=2&&B.fresh>=2&&B.on>=1&&R.flag==null&&R.flagCool<=0){const s=B.g.some(c=>!c.dnf&&!c.off)?2:1;if(s>inc){inc=s;who=B.at;for(const c of B.g)c.flagged=2}}
  if(B.n>=3&&!R.redDone&&R.flag!=='red'&&R.flag!=='sc'&&lead.lap<R.laps-2&&T.info.pit){redFlag(R,B.at);return}
  if(inc&&R.flag==null&&R.flagCool<=0){who.flagged=Math.max(who.flagged||0,inc);
    if(inc===2&&!lastLap&&C.length>2)callSC(R,lead,who);
    else{R.flag='vsc';R.flagT=0;R.flagEnding=false;say(R,'Virtual safety car',who?`Incident: ${who.code||who.name}`:'Slow down','sc')}}
  // still there under the VSC: the safety car takes over
  else if(inc===2&&R.flag==='vsc'&&!lastLap&&C.length>2){who.flagged=2;callSC(R,lead,who)}
  // ---- active flag ----
  if(!R.flag){for(const c of C)c.flagCap=null;return}
  R.flagT+=dt;
  if(R.flag==='red'){stepRed(R,dt);return}
  if(R.flag==='vsc'){
    if(!R.flagEnding&&R.flagT>FLAG.vsc.t-5){R.flagEnding=true;say(R,'VSC ending','Get ready','sc')}
    if(R.flagT>FLAG.vsc.t){endFlag(R);return}
    for(const c of C)c.flagCap=c.done||c.dnf?null:Math.max(16,targetSpeed(T,c.idx,c.gr)*FLAG.vsc.pace);
    keepGaps(R,12);return}
  // safety car: queue in race order behind the leader
  const order=C.filter(c=>!c.done&&!c.dnf&&!c.inPit).sort((a,b)=>b.prog-a.prog);
  const lapsDone=lead.lap-R.flagLap;
  const scLed=!R.sc||!T.info.pit||(R.sc.phase==='track'&&R.sc.trackT>40&&(R.sc.prog-lead.prog-(lead.t||0))*T.step<300);
  if(!R.flagEnding&&R.flagT>FLAG.sc.tMin&&(T.info.pit?scLed:lapsDone>=1)){R.flagEnding=true;R.flagEndT=R.flagT;say(R,'Safety car in this lap','Restart soon','sc')}
  // green as the safety car turns into the pit lane (it carries on down the lane and parks: R.sc stays until then)
  if(R.flagEnding&&((R.sc?(R.sc.gone||R.sc.phase==='pitin'):true)&&R.flagT-R.flagEndT>4||R.flagT-R.flagEndT>100)){endFlag(R);return}
  stepSafetyCar(R,dt);
  order.forEach((c,i)=>{const pace=Math.max(14,targetSpeed(T,c.idx,c.gr)*FLAG.sc.pace);
    // the leader follows the safety car (~25 m; ~120 m on its in-lap, when it pulls clear to peel off)
    if(i===0){const S=R.sc;if(S&&S.phase==='track'){const g=(S.prog-(c.prog+(c.t||0)))*T.step,want=S.out?120:25;c.flagCap=Math.max(4,Math.min(pace*(S.out?2:1.6),S.v+(g-want)*0.4))}else c.flagCap=pace;return}
    const a=order[i-1],gap=gapTo(c,a,T),asp=Math.hypot(a.vx,a.vy);
    // close up to ~14 m behind the car ahead, never past it
    c.flagCap=gap<6?Math.max(4,asp-4):Math.min(pace*1.5,Math.max(6,asp+(gap-FLAG.sc.gap)*0.45),safeV(asp,gap,10))});
  for(const c of C)if(c.done)c.flagCap=null;
  keepGaps(R,10);
}
// everyone slows at once under a flag: never close in on the car ahead faster than it can be followed (no pile-ups)
function keepGaps(R,min){const T=R.track,order=R.cars.filter(c=>!c.done&&!c.dnf&&!c.inPit).sort((a,b)=>b.prog-a.prog);
  for(let i=1;i<order.length;i++){const c=order[i],a=order[i-1],g=gapTo(c,a,T);if(g>45||g<-2)continue;
    const asp=Math.hypot(a.vx,a.vy),lim=Math.max(2,Math.min(asp+(g-min)*0.5,safeV(asp,g,min-2)));if(c.flagCap==null||lim<c.flagCap)c.flagCap=lim}}
// the fastest a car may go and still stop (at a gentle 6 m/s²) short of the car ahead if that car stops dead
function safeV(asp,gap,min){return Math.sqrt(Math.max(0,asp*asp+2*6*(gap-min)))}
function endFlag(R){const was=R.flag;R.flag=null;if(!(R.sc&&R.sc.phase==='pitin'))R.sc=null;R.flagCool=FLAG.cooldown;for(const c of R.cars)c.flagCap=null;
  say(R,'Green flag',was==='sc'?'Racing resumes':'VSC over','grn')}

// the safety car itself: drives the track centre at safety-car pace (a little quicker than the field's limit so the
// queue closes up behind it); at 'in this lap' it pulls away and leaves at the pit entry. R.sc: prog (track steps), v
// the safety car. With a pit lane (info.pit): it waits at the end of the pit lane and is released as the leader comes
// round, drives down the exit lane at the limiter and joins ahead of the leader; at 'in this lap' it turns into the pit
// entry, drives down the pit lane at the limiter and parks at the end of the box row. Track positions are 'u': track
// samples unwrapped past the line (as in info.pit.path).
// where it stands when it isn't out: past the last box, beside the fast lane (no box and no exiting car needs that spot)
export const scPark=T=>{const I=T.info.pit;return{u:I.box.to+5,lat:I.box.lat-1.6*Math.sign(I.box.lat)}};
const _e=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const outLat=T=>{const P=scPark(T);return u=>P.lat+(pitLat(T,u)-P.lat)*_e((u-P.u)/11)},inLat=T=>{const P=scPark(T);return u=>pitLat(T,u)+(P.lat-pitLat(T,u))*_e((u-P.u+5.5)/5.2)};
export function parkSafetyCar(T,S){const P=scPark(T);S.v=0;place(S,T,P.u,P.lat);return S}
function stepSafetyCar(R,dt){const S=R.sc,T=R.track;if(!S)return;const I=T.info.pit;
  if(R.flagEnding)S.out=true;
  if(S.phase==='wait'){const lead=R.cars.filter(c=>!c.done&&!c.dnf&&!c.inPit).reduce((a,c)=>c.prog>a.prog?c:a,R.cars[0]);
    const merge=I.limit[1]+8,lu=lead.idx+(lead.t||0),d=((merge-lu)%T.N+T.N)%T.N,X=T.pitExit;   // samples until the leader reaches the merge
    // released so it joins just ahead of the leader
    if(d*T.step<Math.max(480,Math.hypot(lead.vx,lead.vy)*(X?X.time+10:12)))S.phase='exit';place(S,T,S.u,scPark(T).lat);return}
  if(S.phase==='exit'&&T.pitExit&&(S.d!=null||S.u>=I.exitAt)){const X=T.pitExit;if(S.d==null){const q=X.near(S.x,S.y);S.d=q.d;S.off=q.off}
    const q0=X.at(S.d);S.v+=Math.max(-14*dt,Math.min(8*dt,Math.min(55,q0.v)-S.v));S.d+=S.v*dt;S.off*=Math.exp(-dt*1.5);const q=X.at(S.d);S.x=q.x-Math.sin(q.h)*S.off;S.y=q.y+Math.cos(q.h)*S.off;S.h=q.h;S.z=q.z;S.inPit=true;
    const pr=T.project(S.x,S.y,S.idx);S.idx=pr.i;if(S.d>=X.len-.5){S.phase='track';S.prog=pr.i+pr.t;while(S.prog<R.cars.reduce((a,c)=>c.done||c.dnf?a:Math.max(a,c.prog),-1e9)-T.N/2)S.prog+=T.N;S.lat=pr.s;S.z=null;S.inPit=false;S.trackT=0}return}
  if(S.phase==='exit'){const want=S.u<I.limit[1]?laneSpeed(T,S.u):55;S.v+=Math.max(-14*dt,Math.min(8*dt,want-S.v));S.u+=S.v*dt/T.step;
    place(S,T,S.u,outLat(T));S.inPit=S.u<I.limit[1];if(S.u>I.path[I.path.length-1][0]){S.phase='track';S.prog=S.u;S.inPit=false;S.trackT=0}return}
  if(S.phase==='pitin'){const want=S.u>=I.limit[0]?I.speed:Math.max(I.speed,Math.sqrt(I.speed*I.speed+2*12*Math.max(0,(I.limit[0]-S.u)*T.step)));
    const left=(scPark(T).u-S.u)*T.step;S.v+=Math.max(-14*dt,Math.min(8*dt,Math.min(want,Math.sqrt(Math.max(0,2*5*left))+.3)-S.v));S.u+=S.v*dt/T.step;{const L=inLat(T),q=S.in0;place(S,T,S.u,q?u=>L(u)-q[1]*Math.max(0,1-(u-q[0])/10)**2:L)}S.inPit=true;
    if(left<.1)S.gone=true;return}   // parked past the end of the box row
  // on the track: safety-car pace; leaving, a little quicker, then into the pit entry
  // in-lap ('in this lap'): only a little quicker than safety-car pace, so the leader is still close when it peels off
  const i=T.M(Math.floor(S.prog)),want=S.out?Math.max(18,targetSpeed(T,i,1)*0.66):Math.max(16,targetSpeed(T,i,1)*0.56);S.trackT=(S.trackT||0)+dt;
  S.v+=Math.max(-14*dt,Math.min(9*dt,want-S.v));S.prog+=S.v*dt/T.step;
  if(S.out&&I){const e=I.path[0][0],k=((S.prog-e)%T.N+T.N)%T.N;if(k<2){S.phase='pitin';S.u=e+k;if(T.pitExit){const l=pitLat(T,S.u);S.in0=[S.u,l-(S.lat||0)];return}place(S,T,S.u,pitLat(T,S.u));return}}
  if(S.lat)S.lat*=Math.exp(-dt*.7);place(S,T,S.prog,S.lat||0);
  // circuits without a pit lane: leave down the old pit-entry line and disappear
  const pe=!I&&T.info&&T.info.pitEntry&&T.info.pitEntry.path;
  if(S.out&&pe){const k=((S.prog-pe[0][0])%T.N+T.N)%T.N,span=pe[pe.length-1][0]-pe[0][0],n=T.nrm(i);
    if(k<=span+12){let lat=pe[pe.length-1][1];for(let j=0;j<pe.length-1;j++){const a0=pe[j][0]-pe[0][0],a1=pe[j+1][0]-pe[0][0];if(k<=a1){lat=pe[j][1]+(pe[j+1][1]-pe[j][1])*Math.max(0,(k-a0)/(a1-a0));break}}
      S.x+=n[0]*lat;S.y+=n[1]*lat;S.inPit=true;if(k>span+10)S.gone=true}}
}
function place(S,T,u,lat){let turn=0;if(typeof lat==='function'){turn=Math.atan((lat(u+.4)-lat(u-.4))/(.8*T.step));lat=lat(u)}
  const i=T.M(Math.floor(u)),f=u-Math.floor(u),a=T.pts[i],b=T.pts[T.M(i+1)];let n=T.nrm(i);
  if(T.pitExit){const m=T.nrm(T.M(i+1)),x=n[0]+(m[0]-n[0])*f,y=n[1]+(m[1]-n[1])*f,l=Math.hypot(x,y);n=[x/l,y/l]}   // the pit entry here lies far outside a corner: no steps from one 5 m piece to the next
  S.x=a[0]+(b[0]-a[0])*f+n[0]*lat;S.y=a[1]+(b[1]-a[1])*f+n[1]*lat;S.h=T.ang(i)+turn;S.idx=i}
// under a flag: cut the throttle and brake down to the car's cap
export function applyCap(c,ctl){
  if(c.flagCap==null)return ctl;const sp=Math.hypot(c.vx,c.vy),over=sp-c.flagCap;
  if(over<=0){if(over>-1.5&&ctl.gas)return{...ctl,gas:Math.min(ctl.gas===true?1:+ctl.gas,0.35)};return ctl}
  return{steer:ctl.steer,gas:0,brake:Math.max(ctl.brake===true?1:+ctl.brake||0,Math.min(1,over/5))};
}

// ---- local yellow flags ----
// R.ylw[k] = seconds the yellow in sector k stays out (held 4 s after the last incident car there has gone);
// R.ylwWho[k] = the car that brought it out; R.clearT = race time of the last 'track cleared'. Each car gets c.yellow
// (it is in a yellow sector: no overtaking, the AI lifts a little).
export const sectorOf=(T,i)=>{const f=i/T.N,s=(T.info&&T.info.sectors)||[0.33,0.66];return f<s[0]?0:f<s[1]?1:2};
export function yellows(R,dt){const T=R.track,hot=[null,null,null];
  // under the VSC / safety car / red flag the whole lap is neutralised: no local yellows (and no 'track cleared')
  if(R.flag){R.ylw.fill(0);R.ylwWho.fill(null);for(const c of R.cars)c.yellow=false;return}
  // (not in the first seconds after a start or restart: cars are still getting away)
  if(R.raceT-(R.goT||0)>6)for(const c of R.cars){if(c.gone||c.inPit||c.pit||c.done||c.fade>=1)continue;const sp=Math.hypot(c.vx,c.vy);
    // spun: pointing more than ~100 degrees away from the direction of the track
    let da=c.h-T.ang(c.idx);while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;
    const lostN=c.lost?c.lost.reduce((a,b)=>a+b,0):0,debris=lostN>(c.ylwLost||0);c.ylwLost=lostN;if(debris)c.debrisT=R.raceT;
    const inc=c.dnf||sp<6||Math.abs(da)>1.75||(c.off&&sp<22)||R.raceT-(c.debrisT??-1e9)<8;
    if(inc){const k=sectorOf(T,c.idx);if(!hot[k])hot[k]=c}}
  const was=R.ylw.some(v=>v>0);
  for(let k=0;k<3;k++){if(hot[k]){if(!(R.ylw[k]>0))R.ylwWho[k]=hot[k];R.ylw[k]=4}else R.ylw[k]=Math.max(0,R.ylw[k]-dt);if(!(R.ylw[k]>0))R.ylwWho[k]=null}
  const now=R.ylw.some(v=>v>0);if(was&&!now)R.clearT=R.raceT;
  for(const c of R.cars)c.yellow=!R.flag&&R.ylw[sectorOf(T,c.idx)]>0}
// cars stopped on the circuit (or wrecked and not yet recovered), grouped by place: the biggest group (n cars, `on` of
// them on the track itself) and a car in it
function blockage(R){const T=R.track;if(R.raceT-(R.goT||0)<3)return{n:0,fresh:0,on:0,at:null,g:[]};
  const L=R.cars.filter(c=>!c.gone&&!c.inPit&&!c.pit&&!c.done&&((c.dnf&&c!==R.player)||(c.stillT||0)>1.5));
  let best={n:0,fresh:0,on:0,at:null,g:[]};
  for(const a of L){const g=L.filter(b=>Math.abs(gapTo(a,b,T))<120);
    if(g.length>best.n)best={n:g.length,fresh:g.filter(b=>(b.flagged||0)<2).length,on:g.filter(b=>!b.off).length,at:a,g}}
  return best}

// ---- red flag ----
// The race is suspended: every car slows (~50 % of racing pace, no overtaking) for a few seconds while race control
// shows the red flag, then the field is put back on the grid in race order (same lap, lapped cars stay lapped), new
// tyres allowed, and the race restarts from a standing start (state.js restartGrid; the race clock stops meanwhile).
export const RED={pace:0.5,show:8};
export function redFlag(R,who){
  R.flag='red';R.flagT=0;R.flagEnding=false;R.redDone=true;R.sc=null;R.ylw=[0,0,0];
  R.red={order:R.cars.filter(c=>!c.gone&&!c.dnf&&!c.done).sort((a,b)=>b.prog-a.prog)};
  say(R,'Red flag',who?`Incident: ${who.code||who.name}`:'Session suspended','red');return true}
function stepRed(R,dt){const T=R.track,C=R.cars;
  for(const c of C)c.flagCap=c.done||c.dnf||c.gone||c.inPit?null:Math.max(12,targetSpeed(T,c.idx,c.gr)*RED.pace);
  keepGaps(R,12);
  if(R.flagT<RED.show)return;
  const order=R.red.order.filter(c=>!c.dnf&&!c.gone);
  // new tyres (a planned stop that was coming up is taken now, its compound fitted) and a fixed front wing
  for(const c of order){
    if(c.plan&&c.plan.stops.length){const done=(c.lap+(c.prog%T.N)/T.N)/R.laps,nx=c.plan.stops[0];if(done>=nx[0]-0.25){c.comp=nx[1];c.plan.stops.shift()}}
    if(wrongTyre(R,c))c.comp=pickCompound(R,c);   // tyres for the weather
    c.tw=[1,1,1,1];c.flat=[0,0,0,0];if(c.dmg&&c.dmg.fw>=0.25)c.dmg.fw=0}
  R.red=null;R.flag=null;R.flagT=0;R.flagCool=FLAG.cooldown;R.restartLap=Math.min(R.laps,Math.max(...order.map(c=>c.lap))+1);
  for(const c of C)c.flagCap=null;
  restartGrid(R,order)}
