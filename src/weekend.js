// A Grand Prix weekend: which sessions there are, their weather and time of day, the knockout, the grid, results and saving.
// No DOM here (the screens are ui/weekend.js). One weekend is kept in localStorage, saved after every session.
import{DRIVERS}from'./data/drivers.js';
import{TEAMS,team}from'./data/teams.js';
import{trackInfo,tod}from'./data/tracks.js';
import{cfg,seatOf,playerDriver,playerTeam,raceLaps,holdCfg,releaseCfg,AI_LEVELS,AI_AGGR,gridDrivers,syncGrid}from'./state.js';
import{simSession,sessionResult}from'./session.js';
import{classify,raceTime}from'./penalties.js';
import{fitSetup}from'./physics.js';

const KEY='f1r.gp',V=1,M=60;
export const SPRINTS=['marina_bay','vegas'];   // circuits with a sprint weekend: Singapore as in the real 2026 calendar, Las Vegas by the user's choice
// Q2 and Q3 start with those who are still in: 22 -> 16 -> 10
const P=(id,name,day)=>({id,name,day,type:'practice',len:9*M,cut:0}),QF=(id,name,day,len,cut,from)=>({id,name,day,type:'quali',len:len*M,cut,from});
const FORMAT={
  normal:[P('FP1','Free practice','Friday'),QF('Q1','Qualifying 1','Saturday',10,16),QF('Q2','Qualifying 2','Saturday',8,10,'Q1'),QF('Q3','Qualifying 3','Saturday',6,0,'Q2'),{id:'R',name:'Race',day:'Sunday',type:'race'}],
  sprint:[P('FP1','Free practice','Friday'),QF('SQ1','Sprint qualifying 1','Friday',8,16),QF('SQ2','Sprint qualifying 2','Friday',6,10,'SQ1'),QF('SQ3','Sprint qualifying 3','Friday',5,0,'SQ2'),{id:'S',name:'Sprint',day:'Saturday',type:'race',sprint:true},
    QF('Q1','Qualifying 1','Saturday',10,16),QF('Q2','Qualifying 2','Saturday',8,10,'Q1'),QF('Q3','Qualifying 3','Saturday',6,0,'Q2'),{id:'R',name:'Race',day:'Sunday',type:'race'}]};
// how many go on from Qualifying 1 and 2, by the number of cars in the weekend
export const FIELDS=[10,16,22];const CUTS={10:[7,5],16:[12,8],22:[16,10]},made={};
const formatOf=(id,n=22)=>made[id+n]??=FORMAT[SPRINTS.includes(id)?'sprint':'normal'].map(s=>s.type==='quali'?{...s,cut:/1/.test(s.id)?CUTS[n][0]:/2/.test(s.id)?CUTS[n][1]:0}:s);
export const GP_NAME={monza:'Italian Grand Prix',spa:'Belgian Grand Prix',bahrain:'Bahrain Grand Prix',marina_bay:'Singapore Grand Prix',yas_marina:'Abu Dhabi Grand Prix',mara_de_aris:'Uganda Grand Prix',interlagos:'São Paulo Grand Prix',mexico:'Mexico City Grand Prix',vegas:'Las Vegas Grand Prix'};

let W=null;try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.v===V&&trackInfo(s.track)&&!trackInfo(s.track).soon&&DRIVERS.some(d=>d.code===s.driver)){W=s;W.setup={tyre:'mid',...fitSetup(W.setup)};
  // weekends saved when there were two or three practice sessions
  for(const[id,i]of[['FP3',2],['FP2',1]])if(W.plan.some(p=>p.id===id)){W.plan=W.plan.filter(p=>p.id!==id);delete W.res[id];if(W.at>i)W.at--}}}catch(e){}
export const weekend=()=>W;
export const save=()=>{try{W?localStorage.setItem(KEY,JSON.stringify(W)):localStorage.removeItem(KEY)}catch(e){}};
// the choices of the menus come back once a session is left
export function release(){releaseCfg();tod.v=cfg.tod||tod.v}
export function dropWeekend(){releaseCfg();W=null;save()}

// ---- a new weekend, with the choices of the menus (circuit, weather, time, length, rivals, driver and car) ----
const pick=L=>L[Math.random()*L.length|0];
export function newWeekend(id){releaseCfg();const n=FIELDS.includes(cfg.gpCars)?cfg.gpCars:22,T=trackInfo(id),F=formatOf(id,n),times=T.times||[null],day={};
  // the sky: chosen weather for qualifying and the race; practice can be anything near it. Random: every day its own
  const mood=cfg.wxRnd?null:cfg.weather||'dry',roll=race=>{if(mood==='mixed')return race?'mixed':pick(['dry','light','dry']);if(mood)return race||Math.random()<.7?mood:mood==='dry'?pick(['dry','dry','light']):pick(['dry','light']);const r=Math.random();return r<.55?'dry':r<.75?'light':r<.86?'heavy':race?'mixed':'dry'};
  const tods=cfg.todRnd?null:cfg.tod&&times.includes(cfg.tod)?cfg.tod:times[0];
  W={v:V,track:id,at:0,driver:playerDriver().code,team:playerTeam(),mix:!!cfg.mix,sitOut:cfg.sitOut,len:cfg.raceLen||5,level:cfg.aiLevel,aggr:cfg.aiAggr,n,field:fieldOf(n),setup:{...cfg.setup},res:{},best:null,runs:[],
    plan:F.map((s,i)=>{const k=s.type==='practice'?s.id:s.day+s.type+(s.sprint?'S':'')+(s.id[0]);   // Q1 to Q3 share one sky, so the circuit need not be loaded again
      const q=day[k]??={wx:roll(s.type!=='practice'),tod:s.type==='practice'&&!tods?pick(times):tods||pick(times)};const g=T.gpTod;return{id:s.id,...q,...(g?{tod:s.id==='R'?g.race:g.other}:{})}})};   // gpTod: a circuit's own hours, Las Vegas qualifies at dusk and races at night
  save();return W}
// fewer than 22 cars: the player, then one driver of every other team, then team-mates
function fieldOf(n){const G=gridDrivers(),me=playerDriver().code;if(n>=G.length)return G.map(d=>d.code);const L=[me],seen=new Set([playerTeam()]),D=G.filter(d=>d.code!==me).map(d=>[Math.random(),d]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]);
  for(const d of D){const t=seatOf(d);if(L.length<n&&!seen.has(t)){seen.add(t);L.push(d.code)}}for(const d of D)if(L.length<n&&!L.includes(d.code))L.push(d.code);return DRIVERS.map(d=>d.code).filter(c=>L.includes(c))}
export const format=(w=W)=>formatOf(w.track,w.n||22);
export const current=(w=W)=>format(w)[w.at]||null;
export const isOver=(w=W)=>w.at>=format(w).length;
export const skyOf=(id,w=W)=>w.plan.find(p=>p.id===id)||w.plan[0];
export const gpName=(w=W)=>GP_NAME[w.track]||trackInfo(w.track).name;
export const lapsOf=(s,w=W)=>{const n=raceLaps(trackInfo(w.track),w.len);return s.sprint?Math.max(2,Math.round(n/3)):n};
export const minutes=s=>Math.round(s.len/M);

// the player's choices while a weekend is on; the saved Quick Race choices stay as they are
export function applyCfg(s=current()){if(!W)return;const k=skyOf(s?s.id:'R');holdCfg({sitOut:W.sitOut||cfg.sitOut,track:W.track,driver:W.driver,team:W.team,mix:W.mix,raceLen:W.len,aiLevel:W.level,aiAggr:W.aggr,weather:k.wx,wxRnd:false,todRnd:false,setup:W.setup,grid:W.n||22});if(k.tod){holdCfg({tod:k.tod});tod.v=k.tod}}

// ---- who takes part, in which order ----
export const allCodes=(w=W)=>w&&w.field||gridDrivers().map(d=>d.code);
export const carsIn=(s,w=W)=>s.from?format(w).find(q=>q.id===s.from).cut:allCodes(w).length;
export function entries(s,w=W){if(s.type==='practice'||!s.from)return allCodes(w);const f=format(w).find(q=>q.id===s.from),r=w.res[s.from];return r?r.slice(0,f.cut).map(q=>q.code):allCodes(w)}
export const amIn=(s,w=W)=>s.type==='race'||entries(s,w).includes(w.driver);
// the grid: Q3, then those out in Q2, then those out in Q1
export function gridFor(s,w=W){const k=s.sprint?'SQ':'Q',out=[];for(const n of[3,2,1])for(const q of w.res[k+n]||[])if(!out.includes(q.code))out.push(q.code);for(const c of allCodes(w))if(!out.includes(c))out.push(c);return out}
export const timeOf=(code,s,w=W)=>{const k=s.sprint?'SQ':'Q';for(const n of[3,2,1]){const q=(w.res[k+n]||[]).find(q=>q.code===code);if(q)return q.t}return null};
// what state.js resetRace needs for a session
export function raceOptions(s=current()){return s.type==='race'?{order:gridFor(s),laps:lapsOf(s),sprint:!!s.sprint,id:s.id}:{order:entries(s),sess:{id:s.id,name:s.name,type:s.type,len:s.len,cut:s.cut}}}

// race day starts in the garage too: the cars stand there while the player sets up his own; then the grid
export const prepOptions=s=>({order:gridFor(s),sess:{id:s.id,name:s.name,type:'prep',len:1e7,cut:0}});

// ---- results ----
function done(id,list){W.res[id]=list;W.at++;
  // sessions the player is no longer in are run on paper, one after the other (finishOut)
  save()}
export function finishSession(R){const s=current(),L=sessionResult(R),me=L.find(q=>q.code===W.driver);if(me&&me.t&&(!W.best||me.t<W.best))W.best=me.t;done(s.id,L);return s}
export function finishRace(R){const s=current(),O=classify(R),lead=O[0];(W.dec??={})[s.id]=R.decisions.filter(d=>d.sec).map(d=>({lap:d.lap,c:d.c.code,o:d.o?d.o.code:null,sec:d.sec,why:d.why}));   // penalties, for the news
  done(s.id,O.map(c=>({code:c.code,team:c.team,t:c.best,time:raceTime(c),laps:c.lap,dnf:!!c.dnf,why:c.dnf?c.dnfWhy||null:null,stops:c.stops||0,pen:c.pen||0,gap:lead?(raceTime(c)??0)-(raceTime(lead)??0):0})));return s}
// a driver as the simulation needs him
export function carOf(code){const d=DRIVERS.find(q=>q.code===code),me=code===W.driver,t=me?W.team:seatOf(d),T=team(t),A=AI_LEVELS[W.level]||AI_LEVELS.medium;
  return{code,team:t,pw:T.pw,gr:T.gr,skill:d.skill,cons:d.cons,aggr:Math.min(1,(d.aggr??.7)*(AI_AGGR[W.aggr]||AI_AGGR.medium).k),pace:A.pace}}
const WET={dry:0,light:.5,heavy:1,mixed:.25};
export function simulate(T,s=current()){const L=simSession(T,entries(s).map(carOf),s,WET[skyOf(s.id).wx]||0);done(s.id,L);return s}
// the player is out: the remaining parts of this qualifying are run without him
export function simulateOthers(T){const ran=[];for(let s=current();s&&s.type==='quali'&&!amIn(s);s=current()){simulate(T,s);ran.push(s.id)}return ran}
export const placeIn=(id,w=W)=>{const r=w.res[id];if(!r)return 0;return r.findIndex(q=>q.code===w.driver)+1};
export const teamsN=TEAMS.length;

// ---- the player's best lap at every circuit (all modes) ----
const BK='f1r.best';let best={};try{best=JSON.parse(localStorage.getItem(BK)||'{}')||{}}catch(e){}
export const bestLap=id=>best[id]||null;
export function noteBest(id,t){if(!id||!(t>20)||(best[id]&&best[id]<=t))return false;best[id]=t;try{localStorage.setItem(BK,JSON.stringify(best))}catch(e){}return true}
