// Stewards: time penalties added to the race time, shown as race-control messages in the timing tower.
//  - track limits (player): all four wheels off the track (past the kerbs) at speed for a moment counts a warning (one per
//    excursion); 3 warnings, the 3rd with the black-and-white flag, then the 4th is a 5 s penalty
//  - overtaking under the VSC / safety car, or in a sector under a local yellow (player): 5 s (not for passing a car that is
//    crippled, slow or has retired)
//  - collisions (every driver): each contact is judged once. Blame comes from who was behind, who was alongside and who moved
//    across in the last moments: a car that was behind and runs into the one ahead carries it, unless that one swerved in
//    front of it on a straight; a car knocked off or into others by a hit is not blamed for it; with no clear fault it is a racing incident. The stewards then watch what it did to the other
//    car for a few seconds: warning (light), 5 s (clear fault), 10 s (ended the other car's race); one step milder on lap 1.
import{contacts}from'./physics.js';
import{speedProfile,gapTo}from'./ai.js';

export function resetPenalties(R){R.rcMsg=null;R.rcQ=[];R.incidents=[];R.decisions=[];R.trkT=-1;contacts.length=0;
  for(const c of R.cars){c.pen=0;c.tlWarn=0;c.offT=0;c.onT=0;c.tlCounted=false;c.flagPos=null;c.trk=[];c.hits=[]}}

// race control messages wait their turn: each stays up at least 2.6 s, those about the player go first, old news is dropped
export function rc(R,text,kind,mine=true){R.rcQ.push({text,kind,mine,at:R.raceT})}
export function pumpMessages(R){const now=performance.now(),Q=R.rcQ;if(!Q.length)return;
  const cur=R.rcMsg;if(cur&&now-cur.t<(cur.mine||!Q.some(m=>m.mine)?2600:900))return;
  for(let i=Q.length-1;i>=0;i--)if(!Q[i].mine&&R.raceT-Q[i].at>12)Q.splice(i,1);
  let k=Q.findIndex(m=>m.mine);if(k<0)k=0;const m=Q.splice(k,1)[0];if(m)R.rcMsg={...m,t:now}}

// every decision is kept for the results screen: {lap, c: who, o: the other car, sec (0 = warning), why, kind}
function decide(R,c,o,sec,why,kind){R.decisions.push({lap:Math.min(R.laps,Math.max(0,c.lap)+1),c,o,sec,why,kind});if(sec)c.pen=(c.pen||0)+sec}
function penalise(R,c,sec,why){decide(R,c,null,sec,why,'pen');rc(R,`${sec} SEC TIME PENALTY · ${why}`,'pen')}

// the ground under both sides' tyres (~0.85 m either side of the car's centre line) is off the track
export function allOff(R,p){const T=R.track,G=T&&T.ground;if(!G)return true;
  for(const d of[-0.85,0.85]){const g=G.at(p.idx,p.t||0,(p.s||0)+d,T.step);if(!g||(g.kind!=='g'&&g.kind!=='s'))return false}return true}

// ---------- collisions ----------
const LOOK=0.7,WATCH=3.5,SHOVE=1.2,dmgSum=c=>c.dmg?c.dmg.fw+c.dmg.rw+c.dmg.fl+c.dmg.su:0;
// where a car was (lateral position s, distance d) about LOOK seconds ago
const past=(c,now)=>{let r=c.trk[0];for(const q of c.trk)if(q.t<=now-LOOK)r=q;return r||{s:c.s,d:c.prog+(c.t||0)}};
// hit by a car that was behind it or by another one a moment ago (light touches count too)
const shoved=(R,c,not,t=SHOVE)=>c.hits.some(h=>h.o!==not&&R.raceT-h.t<t);
// who caused it: {by, on, why}, or null for a racing incident
function blame(R,k){
  const T=R.track,{a,b}=k,g=gapTo(a,b,T),pa=past(a,R.raceT),pb=past(b,R.raceT);
  const dir=Math.sign(b.s-a.s)||1,ma=(a.s-pa.s)*dir,mb=-(b.s-pb.s)*dir;   // how far each moved towards the other
  const A={c:a,m:ma,spin:k.spinA,v:k.vA,ax:k.axA},B={c:b,m:mb,spin:k.spinB,v:k.vB,ax:k.axB};
  const back=g>=0?A:B,front=g>=0?B:A,to=(x,y,why)=>{
    // pushed into it by someone else a moment ago, or already spinning: not his doing
    if(x.spin>0.5||shoved(R,x.c,y.c))return null;
    return{by:x.c,on:y.c,why}};
  let was=((pb.d-pa.d)%T.N+T.N)%T.N;if(was>T.N/2)was-=T.N;was*=T.step*(g>=0?1:-1);   // how far back the car behind was
  const sideWas=Math.abs(pb.s-pa.s),dist=Math.abs(g),zone=speedProfile(T,1).zone[front.c.idx];
  // nose to tail now, or the car behind was still wholly behind a moment ago: his to avoid
  if(dist>3.2||was>5.3){
    if(front.spin>0.5||front.v<back.v*0.3)return null;                                  // ran into a car that was already in trouble
    const alongside=was<4.4,straight=zone===0&&Math.abs(T.curv[front.c.idx])<0.004;       // turning in with a car behind is no fault
    if(sideWas>1.9&&front.m>1.2&&back.m<front.m*0.5&&(alongside||straight&&front.m>1.8&&back.v-front.v<8))return to(front,back,'MOVING ACROSS');   // the car ahead cut across his nose
    if(front.ax<-14&&zone===0&&front.v>30)return null;                                  // braked hard on a straight: shared
    return to(back,front,zone!==0&&was>4.8&&dist<=3.2?'DIVEBOMB':'CAUSING A COLLISION')}   // divebomb: was never alongside before the corner
  const hi=ma>=mb?A:B,lo=hi===A?B:A;
  if(hi.m>0.6&&hi.m>2.1*Math.max(0,lo.m))return to(hi,lo,hi===front?'MOVING ACROSS':'CAUSING A COLLISION');
  return null}

function open(R,k,forced){
  const{a,b}=k,p=R.player,last=R.incidents.find(i=>(i.a===a&&i.b===b||i.a===b&&i.b===a)&&(!i.done||R.raceT-i.t<8));
  const f=last?null:forced||blame(R,k);
  if(last){last.imp=Math.max(last.imp,k.imp);return}   // still the same crash
  const I={a,b,t:R.raceT,imp:k.imp,f,lap1:Math.max(a.lap,b.lap)<=0,dmg0:f&&f.on===a?k.dmgA:k.dmgB,off:!!forced,spun:false,mine:a===p||b===p,shown:false};
  R.incidents.push(I);if(I.imp>=6||forced)investigate(R,I)}
function investigate(R,I){if(I.shown)return;I.shown=true;const[x,y]=I.f&&I.f.by===I.b?[I.b,I.a]:[I.a,I.b];rc(R,`${x.code} AND ${y.code} · UNDER INVESTIGATION`,'info',I.mine)}
function verdict(R,I){
  I.done=true;const f=I.f,note=()=>{if(I.shown){rc(R,`${I.a.code} AND ${I.b.code} · RACING INCIDENT`,'info',I.mine);if(I.mine)R.decisions.push({lap:Math.min(R.laps,Math.max(0,R.player.lap)+1),c:R.player,o:I.a===R.player?I.b:I.a,sec:0,why:'RACING INCIDENT',kind:'none'})}};
  if(!f)return note();
  const{by,on,why}=f,hurt=dmgSum(on)-I.dmg0;
  let lvl=on.dnf?3:I.imp>=6||hurt>=0.25||I.off||I.spun?2:I.imp>=3.5?1:0;
  if(I.lap1&&lvl&&!(lvl===2&&I.imp>=12))lvl--;                       // first-lap contact is judged more gently
  if(lvl&&R.incidents.some(o=>o!==I&&o.gave&&o.f.by===by&&Math.abs(o.t-I.t)<3))return;   // several cars in one crash: one decision
  if(!lvl)return note();
  I.gave=true;const sec=[0,0,5,10][lvl],text=why==='DIVEBOMB'?'CAUSING A COLLISION':why;
  decide(R,by,on,sec,text,sec?'pen':'warn');
  rc(R,sec?`${by.code} · ${sec} SEC TIME PENALTY · ${text}`:`${by.code} · WARNING · CONTACT WITH ${on.code}`,sec?'pen':'warn',I.mine)}

// squeezed off without touching: alongside, the other car came across until there was no track left
function forcedOff(R){const T=R.track;for(const v of R.cars){
  if(!v.off||v.dnf||v.done||v.gone||v.inPit||v.pit||v.sqz>R.raceT-6)continue;const sp=Math.hypot(v.vx,v.vy);if(sp<20||(v.spin||0)>0.3)continue;
  for(const o of R.cars){if(o===v||o.dnf||o.done||o.gone||o.inPit||o.pit)continue;const lat=v.s-o.s;if(Math.abs(lat)>3||Math.abs(gapTo(v,o,T))>3)continue;
    const dir=Math.sign(lat),room=(dir>0?T.wr[o.idx]-o.s:T.wl[o.idx]+o.s)-1,q=past(o,R.raceT),pv=past(v,R.raceT);
    if(room<1.7&&(o.s-q.s)*dir>1.1&&(v.s-pv.s)*dir>-0.2&&!allOffWas(v)&&allOff(R,v)){v.sqz=R.raceT;
      open(R,{a:o,b:v,imp:0,dmgA:dmgSum(o),dmgB:dmgSum(v)},{by:o,on:v,why:'FORCING A CAR OFF THE TRACK'});break}}}}
const allOffWas=c=>c.trk.length&&c.trk[0].off;   // was already off about a second ago: went there by himself

function stewards(R){
  if(R.raceT-R.trkT>=0.1){R.trkT=R.raceT;for(const c of R.cars){if(c.gone)continue;c.trk.push({t:R.raceT,s:c.s||0,d:c.prog+(c.t||0),off:!!c.off});if(c.trk.length>11)c.trk.shift()}forcedOff(R)}
  // first every hit of this moment, so a car pushed into the next one is known as pushed: the struck car only (the one ahead; side by side: both)
  for(const{a,b}of contacts){const g=gapTo(a,b,R.track);for(const[x,y,d]of[[a,b,g],[b,a,-g]])if(d<3.2){x.hits.push({o:y,t:R.raceT});if(x.hits.length>6)x.hits.shift()}}
  for(const k of contacts){const{a,b}=k;
    if(k.imp<2.5||k.dnfA||k.dnfB||a.done||b.done||a.inPit||b.inPit||a.pit||b.pit)continue;open(R,k)}
  contacts.length=0;
  for(const I of R.incidents){if(I.done)continue;const on=I.f&&I.f.on;
    if(on){if(Math.abs(on.spin||0)>1)I.spun=true;if(on.off&&R.raceT-I.t<2&&allOff(R,on))I.off=true;if(on.dnf||I.spun||I.off)investigate(R,I)}
    if(R.raceT-I.t>WATCH||R.finished)verdict(R,I)}}   // the flag settles whatever is still open

// a car left standing, reversing for long or driven the wrong way: a warning, then the flags (raceflags.js), then retired
export const WAY={still:30,rev:15,wrong:14};
export function retire(R,c,why){c.dnf=true;c.dnfWhy=why;rc(R,`${c.code} RETIRED · ${{stopped:'CAR STOPPED',reversing:'REVERSING ON TRACK',wrongway:'WRONG WAY'}[why]}`,'pen',c===R.player)}
function wayward(R,p,dt,sp){
  if(p.inPit||p.pit||R.flag==='red'||R.raceT-(R.goT||0)<6){p.wrongT=p.revT=0;p.wayMsg=null;return}
  const a=R.track.ang(p.idx),vf=p.vx*Math.cos(p.h)+p.vy*Math.sin(p.h),along=p.vx*Math.cos(a)+p.vy*Math.sin(a);
  const rev=vf<-1,wrong=vf>3&&along<-.5*sp;   // backing out of a barrier is fine for a while; both timers run down once you drive on
  p.revT=Math.max(0,(p.revT||0)+(rev?dt:sp>3?-2*dt:0));p.wrongT=Math.max(0,(p.wrongT||0)+(wrong?dt:sp>3&&!rev?-2*dt:0));
  const why=p.wrongT>WAY.wrong?'wrongway':p.revT>WAY.rev?'reversing':null;if(why){retire(R,p,why);return}
  const m=p.wrongT>1.2?'WRONG WAY · TURN AROUND':p.revT>6?'REVERSING TOO LONG · DRIVE ON':(p.stillT||0)>4?'CAR STOPPED · DRIVE ON OR RETIRE':null;
  if(m&&m!==p.wayMsg)rc(R,m,'warn');if(m||(p.wrongT<=0&&p.revT<=0))p.wayMsg=m}
export function updatePenalties(R,dt){
  const p=R.player;if(!p)return;
  if(R.state==='race'||R.state==='end'){
    if(R.state==='race')stewards(R);else{contacts.length=0;for(const I of R.incidents)if(!I.done)verdict(R,I)}
    pumpMessages(R);if(R.finished&&p.done)p.finPos=classify(R).indexOf(p)+1}
  if(R.state!=='race'||p.done||p.dnf)return;const sp=Math.hypot(p.vx,p.vy);
  wayward(R,p,dt,sp);if(p.dnf)return;
  // track limits: both sides' wheels off (grass / gravel under them, kerbs count as track) for 0.8 s at speed = one
  // excursion; back on track for 1 s before the next one can count
  if(p.off&&allOff(R,p)&&sp>25&&R.raceT>8&&!R.flag){if(!p.offT&&shoved(R,p,null,2.5))p.tlCounted=true;p.offT+=dt;p.onT=0;   // knocked off by another car: not his excursion
    if(p.offT>0.8&&!p.tlCounted){p.tlCounted=true;p.tlWarn++;
      if(p.tlWarn>=4){p.tlWarn=0;penalise(R,p,5,'TRACK LIMITS')}
      else{rc(R,p.tlWarn>=3?'TRACK LIMITS · BLACK AND WHITE FLAG':`TRACK LIMITS · WARNING ${p.tlWarn} OF 3`,'warn');p.tlNew=p.tlWarn}}}
  else{p.offT=0;p.onT+=dt;if(p.onT>1)p.tlCounted=false}
  // overtaking under a flag (or in a sector under a local yellow): the cars ahead when it came out (or when you entered the
  // sector) must stay ahead. Each one passed is judged by itself: retired, in the pits or crawling is fair
  if((R.flag&&R.flag!=='red')||p.yellow){const A=p.flagPos||(p.flagPos=new Set());let foul=false;
    for(const o of R.cars){if(o===p)continue;
      if(o.prog>p.prog)A.add(o);
      else if(o.prog<p.prog&&A.delete(o)&&!(o.dnf||o.done||o.gone||o.ghost||o.inPit||o.pit||p.inPit||p.pit||Math.hypot(o.vx,o.vy)<(R.flag?12:25)))foul=true}
    if(foul)penalise(R,p,5,R.flag==='sc'?'OVERTAKING UNDER SAFETY CAR':R.flag==='vsc'?'OVERTAKING UNDER VSC':'OVERTAKING UNDER YELLOW')}
  else p.flagPos=null;
}
// race time with penalties (results order and gaps)
export const raceTime=c=>c.finT!=null?c.finT+(c.pen||0):null;
// laps a car is (or will be) classified with: after the winner is home every car stops at the line it reaches next
export const lapsRun=(c,R)=>c.done?Math.min(R.laps,c.lap):R.won?Math.min(R.laps,Math.max(0,c.lap)+1):R.laps;
export const lapGap=(a,c,R)=>{const n=lapsRun(a,R)-lapsRun(c,R);return`+${n} lap${n>1?'s':''}`};
// a car still on the road when the player finishes: its finish time from its own average speed so far
export const finishTime=(c,R)=>c.done&&c.finT!=null?raceTime(c):R.raceT+Math.max(0,lapsRun(c,R)*R.track.pts.length-c.prog)/Math.max(0.5,c.prog/Math.max(1,R.raceT))+(c.pen||0);
// the classification: finished = by laps, then time with penalties (so a penalty can cost a place to a car still coming home);
// player retired = the running order at that moment; retired cars last, by distance
export function classify(R){const fin=R.player.done;
  return[...R.cars].sort((a,b)=>(a.dnf?1:0)-(b.dnf?1:0)||(a.dnf?b.prog-a.prog:fin?lapsRun(b,R)-lapsRun(a,R)||finishTime(a,R)-finishTime(b,R):a.done&&b.done?lapsRun(b,R)-lapsRun(a,R)||raceTime(a)-raceTime(b):a.done?-1:b.done?1:b.prog-a.prog))}
