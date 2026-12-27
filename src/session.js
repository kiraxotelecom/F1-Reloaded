// Practice and qualifying: the clock, who is on track, timed laps with sectors, deleted laps, the classification and the cut.
// No DOM and no three.js here. R.sess = the session; every car has c.q (its laps and what it is doing):
//   kind: 'garage' | 'out' (out lap) | 'fast' | 'cool' (slow lap between two fast ones) | 'in'
// A lap counts when it began at the line (not in the pit lane) before the flag, was not deleted, and ended at the line.
import{speedProfile,gapTo}from'./ai.js';
import{driveAccel,brakeDecel,MAXV,compoundGrip,contacts}from'./physics.js';
import{putInGarage}from'./pit.js';
import{allOff,rc,pumpMessages}from'./penalties.js';
import{yellows}from'./raceflags.js';
import{bestNow,isSlick}from'./conditions.js';

const rnd=(a,b)=>a+(b-a)*Math.random(),SLOW={out:.84,cool:.78,in:.8};
export const REPAIR=75;   // seconds in the garage after a crash

// ---- how fast a car laps here: driven along the racing line at its driver's pace (also for sessions nobody watches) ----
const aware=c=>Math.max(0,Math.min(1,.6*((c.skill??.95)-.93)/.07+.4*((c.cons??.9)-.86)/.12));
export function lapEstimate(T,c,{comp=c.comp||'mid',wet=0,pace=c.q?c.q.pace:c.pace||1}={}){
  const gr=Math.round(c.gr*compoundGrip(comp,wet)*50)/50,P=speedProfile(T,gr),L=T.line,N=T.N,f=(.6+.4*(c.skill??.95))*(1+.012*(c.aggr??.7))*pace,k2=.985+.025*aware(c);
  let v=70,t=0;const cut=[0,0,0];
  for(let lap=0;lap<2;lap++){t=0;for(let i=0;i<N;i++){let m=1/0;for(let k=0;k<=3;k++)m=Math.min(m,P.v[(i+k)%N]);const w=Math.min(MAXV,m*f*(P.zone[i]?k2:1)),ds=L.seg[i],v0=v;
      if(v<w)v=Math.min(w,Math.sqrt(v*v+2*driveAccel(v,c.pw)*ds));else v=Math.max(w,Math.sqrt(Math.max(4,v*v-2*brakeDecel(v)*gr*ds)));t+=ds/Math.max(3,(v+v0)/2);const s=T.sectorAt(i/N);cut[s]=t}}
  return{t,s:[cut[0],cut[1]-cut[0],cut[2]-cut[1]]}}
// one flying lap of a driver, with the small differences of the day
export function simLap(T,c,o){const e=lapEstimate(T,c,o),k=1.006+(1-(c.cons??.93))*.07*(Math.random()+Math.random()-.5)+rnd(-.001,.002),s=e.s.map(x=>x*k*(1+rnd(-.0015,.0015)));return{t:s[0]+s[1]+s[2],s}}

// ---- a session ----
export function startSession(R,o){
  const T=R.track,S=R.sess={...o,left:o.len,flag:false,over:false,overT:0,ref:0,bestSec:[1/0,1/0,1/0],news:[]};
  Object.assign(R,{state:'race',raceT:0,goT:-100,laps:9999,intro:0,form:null,finished:false,won:false,tyreScale:.8});
  if(R.wx){S.wx={...R.wx,plan:R.wx.plan.slice()};R.wx.plan=[]}   // S.wx: the race's own weather, for a race that starts from the garage
  const seat={};for(const c of R.cars){c.bay=(seat[c.team]=(seat[c.team]??-1)+1)%2?-1:1;
    c.q={kind:'garage',best:null,sec:null,bestSec:[1/0,1/0,1/0],laps:[],clean:false,del:false,offT:0,at:0,runs:0,left:0,pace:c.pace||1,done:false,over:false,repair:0};
    c.laps=[];c.best=null;c.bestSec=[null,null,null];c.er=1;c.stops=0;c.dmgK=c.ai?.6:1;putInGarage(c,R)}
  // the two sides of a garage: the player always has the one on the right as you look in
  const p=R.player;if(p&&p.bay<0)for(const c of R.cars)if(c.team===p.team){c.bay=c===p?1:-1;putInGarage(c,R)}
  S.ref=Math.min(...R.cars.map(c=>lapEstimate(T,c,{wet:R.wx?R.wx.line:0,comp:fast(R)}).t));
  for(const c of R.cars)if(c.ai&&S.type==='prep'){c.q.at=1/0;c.q.done=true}else if(c.ai)c.q.at=S.type==='practice'?rnd(2,Math.min(70,S.len*.12)):rnd(2,Math.max(6,Math.min(50,S.len-S.ref*2.4-25)));
  return S}
const fast=R=>{const k=R.wx?bestNow(R.wx.line):'mid';return isSlick(k)?'soft':k};
// can a car still start a lap before the flag if it leaves now?
export const canStart=R=>R.sess.left>R.sess.ref*1.3+4;

// leave the garage: new tyres, everything repaired
export function release(c,R,comp){const q=c.q;if(!c.pit||c.pit.phase!=='garage'||R.raceT<q.repair)return false;
  freshen(c);c.comp=comp||c.comp;c.go=true;q.kind='out';q.clean=false;q.del=false;q.runs++;c.er=1;return true}
function freshen(c){c.tw=[1,1,1,1];c.flat=[0,0,0,0];c.lost=[0,0,0,0];c.dmg={fw:0,rw:0,fl:0,su:0}}
// back in the garage at once (a crash, a car that is stuck, or the player's own wish)
export function toGarage(c,R,repair=0){if(repair&&c.dnf)c.q.crash=c.dnfWhy||'impact';   // for the news
  Object.assign(c,{dnf:false,dnfWhy:null,dnfT:0,dnfShown:false,ghost:false,fading:false,fade:0,gone:false,go:false,giveWay:null,launch:null,air:null,zs:undefined,wrongT:0,revT:0});freshen(c);putInGarage(c,R);
  const q=c.q;q.kind='garage';q.clean=false;q.del=false;q.repair=repair?R.raceT+repair:0;if(c.ai)rest(c,R,repair)}

export function order(R){return[...R.cars].sort((a,b)=>(a.q.best??1e9)-(b.q.best??1e9)||(a.q.bestAt??0)-(b.q.bestAt??0)||R.cars.indexOf(a)-R.cars.indexOf(b))}
function record(c,R,t,s){const S=R.sess,q=c.q;q.laps.push({t,s,at:R.raceT});for(let k=0;k<3;k++){q.bestSec[k]=Math.min(q.bestSec[k],s[k]);S.bestSec[k]=Math.min(S.bestSec[k],s[k])}
  const first=order(R)[0];if(q.best==null||t<q.best){q.best=t;q.sec=s;q.bestAt=R.raceT;const pos=order(R).indexOf(c)+1;c.q.pos=pos;S.news.push({c,t,pos,at:R.raceT,top:pos===1&&first!==c});if(S.news.length>8)S.news.shift()}}

// a computer car's plan for its next run
function rest(c,R,extra=0){const S=R.sess,q=c.q,r=S.ref*1.02,L=S.left-extra;q.at=1/0;
  if(L<r*1.3+6)return void(q.done=true);
  if(S.type==='practice'){q.at=R.raceT+extra+rnd(22,65);return}
  // qualifying: the last run is timed to start its lap shortly before the flag, on the quickest track
  const last=S.len-r*1.3-rnd(8,38);q.at=Math.max(R.raceT+extra+rnd(14,24),last)}
function goOut(c,R){const S=R.sess,q=c.q;q.left=S.type==='practice'?1+(Math.random()*3|0):1;const W=R.wx?R.wx.line:0,k=bestNow(W);
  release(c,R,isSlick(k)?S.type==='practice'?['soft','mid','hard'][Math.random()*3|0]:'soft':k)}
// at the line: what now?
function next(c,R,t){const S=R.sess,q=c.q,r=S.ref*1.03;
  if(S.flag){q.kind='in';q.over=true}
  else if(q.kind==='out'||q.kind==='cool')q.kind='fast';
  else if(q.kind==='fast'&&S.type!=='practice'&&t>(q.est??=lapEstimate(R.track,c,{pace:q.pace,wet:R.wx?R.wx.line:0}).t)*1.03&&S.left>r*1.25&&(q.again=(q.again||0)+1)<3){q.kind='cool';q.left=1}   // spoilt by traffic: once more
  else if(q.kind==='fast'){q.left--;if(q.left>0)q.kind='fast';else if(S.left>r*2.75+30||S.left<r*1.2+3)q.kind='in';else if(S.type==='practice')q.kind='in';else{q.kind='cool';q.left=1}}
  if(q.kind==='in')c.boxReq=true}

function line(c,R){   // the car has just crossed the line
  const S=R.sess,q=c.q,t=c.laps.pop(),s=c.last||[];
  if(q.clean&&t>20&&s.length===3&&s.every(x=>x>0))record(c,R,t,[...s]);
  else if(q.del){q.laps.push({t,s:[...s],at:R.raceT,del:true})}
  c.best=q.best;c.bestSec=q.bestSec.map(x=>x===1/0?null:x);
  if(q.del||!q.clean)c.last=null;
  const slow=c.ai&&q.kind==='in',lane=c.inPit;   // the line can lie in the pit lane too: still the out lap (or the in lap)
  if(lane){if(S.flag&&q.kind!=='garage')q.over=true}
  else if(c.ai)next(c,R,t);else if(S.flag)q.over=true;
  if(!c.ai&&!lane)q.kind=S.flag?'in':'fast';
  q.clean=!c.inPit&&!S.flag&&!slow&&q.kind==='fast';q.del=false;q.offT=0;q.wasLap=c.lap}

// before the cars move: plans, pace and good manners
export function planSession(R,dt){
  const S=R.sess,T=R.track;S.left=Math.max(0,S.len-R.raceT);
  if(S.left<=0&&!S.flag){S.flag=true;for(const c of R.cars)if(!c.q.clean){c.q.over=true;if(c.ai&&!c.inPit)c.boxReq=true}rc(R,'CHEQUERED FLAG · SESSION OVER','info')}
  for(const c of R.cars){const q=c.q,ph=c.pit&&c.pit.phase;
    if(ph==='garage'){if(q.kind!=='garage'&&!c.go){q.kind='garage';if(c.ai)rest(c,R)}
      if(c.ai&&!c.go&&!q.done&&!S.flag&&R.raceT>=q.at){if(canStart(R))goOut(c,R);else q.done=true}
      if(c.go&&S.flag){c.go=false;q.kind='garage'}continue}
    if(!c.ai)continue;
    if(q.kind!=='garage'&&!c.pit&&S.flag&&!q.clean&&!c.boxReq)c.boxReq=true;
    let k=q.kind==='fast'?1:SLOW[q.kind]||.8;c.giveWay=null;
    if(!c.pit&&q.kind!=='fast'){
      const sp=Math.hypot(c.vx,c.vy);let gap=1/0,ahead=1/0;
      for(const o of R.cars){if(o===c||o.gone||o.ghost||o.inPit)continue;const g=gapTo(c,o,T);if(o.q.clean&&g<4&&g>-160&&-g<Math.hypot(o.vx,o.vy)*3.2)gap=Math.min(gap,-g);if(g>0&&g<ahead)ahead=g}
      const frac=(c.prog/T.N)%1;
      if(gap<1/0){const i=T.M(c.idx+Math.round(sp*.6/T.step)),off=T.line.off[i];c.giveWay=off>(T.wr[i]-T.wl[i])/2?-(T.wl[i]-1.9):T.wr[i]-1.9;k*=gap<70?.72:.88}   // a car on a fast lap behind: off the line and slower
      else if(q.kind!=='in'&&frac>.5&&frac<.985&&ahead<(frac>.8?230:150)&&S.left>40+(1-frac)*S.ref*1.5)k*=frac>.8?.58:.75}   // space for the own lap
    c.pace=q.pace*k}}
// after the cars have moved
export function judgeSession(R,dt){
  const S=R.sess,p=R.player;contacts.length=0;
  for(const c of R.cars){const q=c.q;if(c.gone){if(c.ai)toGarage(c,R,REPAIR);continue}
    if(c.laps.length)line(c,R);
    if(c.inPit){if(q.clean)q.clean=false;q.del=false;if(!c.ai&&c.pit&&c.pit.phase==='in')q.kind='in';c.stillT=0;continue}
    if(!c.ai&&(q.kind==='garage'||(q.kind==='in'&&!S.flag&&!c.boxReq)))q.kind='out';
    const sp=Math.hypot(c.vx,c.vy);c.stillT=sp<3?(c.stillT||0)+dt:0;
    if(q.clean){if(c.off&&sp>18&&allOff(R,c)){q.offT+=dt;if(q.offT>.3){q.clean=false;q.del=true;q.offT=0;if(!c.ai)rc(R,'LAP TIME DELETED · TRACK LIMITS','pen')}}else q.offT=0}
    if(c.ai&&c.stillT>14&&!c.dnf)toGarage(c,R,25);
    if(!c.ai&&c.stillT>25&&!c.dnf){rc(R,'CAR STOPPED · BACK TO THE GARAGE','warn');toGarage(c,R)}}
  if(p&&p.dnf){p.dnfT=(p.dnfT||0)+dt;if(p.dnfT>4)toGarage(p,R,REPAIR)}
  yellows(R,dt);pumpMessages(R);
  if(S.flag&&!S.over){const busy=c=>c.q.clean&&!c.inPit;if(!R.cars.some(busy)){S.overT+=dt;if(S.overT>3.5)S.over=true}else if(p&&!busy(p)){S.waitT=(S.waitT||0)+dt}}}

// end it now: laps under way are finished on paper, and every car does the runs it still had time for
export function settle(R){const S=R.sess,T=R.track,wet=R.wx?R.wx.line:0,comp=fast(R),r=S.ref;
  for(const c of R.cars){const q=c.q,fit=c.q.laps.length?.9:1;let left=S.left;
    if(q.clean&&!c.inPit){const e=simLap(T,c.ai?c:{...c,skill:.95},{comp:c.comp,wet,pace:q.pace}),done=R.raceT-c.lapStart,f=(c.prog/T.N)%1;if(c.ai||f>.97){const t=done+e.t*(1-f),k=t/e.t;if(k<1.06)record(c,R,t,e.s.map(x=>x*k))}left-=r}
    if(!c.ai)continue;
    const n=Math.min(S.type==='practice'?4:2,Math.floor((left+r*.35)/(r*2.6*fit)));for(let i=0;i<n;i++){const e=simLap(T,c,{comp:S.type==='practice'&&i%2?'mid':comp,wet,pace:q.pace});record(c,R,e.t,e.s)}}
  S.left=0;S.flag=S.over=true;return R}

// the classification as plain data (saved with the weekend)
export function sessionResult(R){return order(R).map(c=>({code:c.code,team:c.team,t:c.q.best,s:c.q.sec,pb:c.q.sec&&c.q.sec.map((x,k)=>x<=c.q.bestSec[k]+1e-6?1:0),laps:c.q.laps.filter(l=>!l.auto).length,del:c.q.laps.filter(l=>l.del).length,...(c.q.crash?{crash:c.q.crash}:{})}))}
// a whole session on paper, nothing driven. cars: {code, team, gr, pw, skill, cons, aggr, pace}
export function simSession(T,cars,o,wet=0){const k=bestNow(wet),comp=isSlick(k)?'soft':k,L=cars.map(c=>{let b=null;const n=o.type==='practice'?3:2,S=[1/0,1/0,1/0];for(let i=0;i<n;i++){const e=simLap(T,c,{comp,wet});for(let k=0;k<3;k++)S[k]=Math.min(S[k],e.s[k]);if(!b||e.t<b.t)b=e}return{pb:b.s.map((x,k)=>x<=S[k]?1:0),code:c.code,team:c.team,t:b.t,s:b.s,laps:n*3,del:0,sim:true}});
  return L.sort((a,b)=>a.t-b.t)}
