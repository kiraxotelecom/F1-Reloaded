// Settings persistence and the race session state machine: idle -> count -> race -> end.
import{handling,fitSetup,SETUP0,mkCar,gridSpot,stepCar,steerSpan,steerMax,latGrip,brakeDecel,WB,collide,suspStep}from'./physics.js';
import{aiControl,targetSpeed,gapTo,assistSteer,effGrip}from'./ai.js';
import{resetFlags,updateFlags,applyCap}from'./raceflags.js';
import{resetPenalties,updatePenalties}from'./penalties.js';
import{pitControl,pickCompound}from'./pit.js';
import{DRIVERS}from'./data/drivers.js';
import{tod}from'./data/tracks.js';
import{team,TEAMS,seatKiraxo}from'./data/teams.js';
import{startForm,stepForm}from'./formation.js';
import{startSession,planSession,judgeSession}from'./session.js';
import{resetWeather,stepWeather,wetAt,weatherCall,bestNow,isSlick,tyreFor}from'./conditions.js';

// control bindings (Phase 5b): two keys per action (KeyboardEvent.key, lower case) and one pad button (Gamepad API index;
// standard layout: 0 A, 2 X (box), 3 Y, 6 LT, 7 RT, 9 Start, 14/15 d-pad left/right). Analog stick X always steers too.
export const BIND_DEFAULTS={key:{gas:['arrowup','w'],brake:['arrowdown','s'],left:['arrowleft','a'],right:['arrowright','d'],cam:['c',''],pause:['escape','p'],restart:['r',''],box:['b',''],boost:['shift',''],overtake:['e',''],tyreL:['[',''],tyreR:[']',''],radio:['t','']},
  pad:{gas:7,brake:6,left:14,right:15,cam:3,pause:9,restart:-1,box:2,boost:5,overtake:4,tyreL:12,tyreR:13,radio:0}};
const CFG_KEY='f1r.cfg';export const CFG_DEFAULTS={v:2,steer:'tilt',lock:25,inv:false,cam:0,centre:0,track:'monza',assist:'high',brakeHelp:'off',sassist:'low',ckh:'mid',line:'full',team:'red_bull',driver:'VER',grid:2,raceLen:5,gpCars:22,aiLevel:'medium',aiAggr:'medium',weather:'dry',wxRnd:false,todRnd:true,voiceOn:true,vEng:0.9,vCom:0.75,vSfx:0.8,vEngine:0.8,vTrack:0.8,vCrowd:0.8,musicOn:true,musicRace:false,vMusic:0.7,mute:false,quality:'auto',
  setup:{...SETUP0,tyre:'mid'},padDz:0.12,padCurve:1.4,binds:BIND_DEFAULTS};
// loadCfg gives cfg.binds its own deep copy: rebinding must never edit BIND_DEFAULTS
function loadCfg(){
  const s=localStorage.getItem(CFG_KEY)||localStorage.getItem('f1cfg'); // f1cfg = pre-Phase-0 key
  try{const c=Object.assign({},CFG_DEFAULTS,JSON.parse(s||'{}'));if(c.v<2&&c.cam===2)c.cam=3;if(c.cam===4)c.cam=0;if(c.assist==='on')c.assist='high';c.setup={tyre:'mid',...fitSetup(c.setup)};const b=c.binds&&c.binds!==BIND_DEFAULTS?c.binds:{};c.binds=structuredClone({key:{...BIND_DEFAULTS.key,...b.key},pad:{...BIND_DEFAULTS.pad,...b.pad}});
  // saves from before Overtake had its own button: E (and nothing else) moves from Boost to Overtake
  if(b.key&&b.key.boost&&!b.key.overtake){c.binds.key.boost=c.binds.key.boost.map(k=>k==='e'?'':k);if(!c.binds.key.boost.some(Boolean))c.binds.key.boost=['shift','']}
  // saves from before the pit stop had a controller button: X, unless it is already used
  if(c.v<3&&c.binds.pad.box===-1&&!Object.values(c.binds.pad).includes(2))c.binds.pad.box=2;c.v=3;
  // saves from before the tyre choice and the radio had their own buttons: whatever the player already uses for something else stays there
  for(const a of['tyreL','tyreR','radio']){if(!(b.pad&&a in b.pad)&&Object.entries(c.binds.pad).some(([k,v])=>k!==a&&v===c.binds.pad[a]))c.binds.pad[a]=-1;
    if(!(b.key&&b.key[a]))c.binds.key[a]=c.binds.key[a].map(q=>Object.entries(c.binds.key).some(([k,v])=>k!==a&&v.includes(q)&&q)?'':q)}
  return c}catch(e){return{...CFG_DEFAULTS,binds:structuredClone(BIND_DEFAULTS)}}
}
export const cfg=loadCfg();tod.v=new URLSearchParams(globalThis.location?.search||'').get('tod')||cfg.tod||'night';
// circuits with more than one time of day, set to Random (cfg.todRnd): each race gets another one than the last
export function rollTod(T){const L=T&&T.times;if(!L||!cfg.todRnd||new URLSearchParams(globalThis.location?.search||'').get('tod'))return;
  const o=L.filter(t=>t!==tod.v);cfg.tod=tod.v=o[Math.random()*o.length|0]||L[0];saveCfg()}
// weather left to chance (cfg.wxRnd): rolled for each race, dry most often, never the same twice running
export function rollWeather(){if(!cfg.wxRnd)return;const was=cfg.weather||'dry';let w;
  do{const r=Math.random();w=r<.4?'dry':r<.6?'light':r<.78?'heavy':'mixed'}while(w===was);cfg.weather=w;saveCfg()}
// race length: a share of the real Grand Prix distance (Monza 53 laps: 5% = 3, 15% = 8, 35% = 19, 50% = 27, 75% = 40, 100% = 53)
export const RACE_LENS=[5,15,35,50,75,100];
// AI: difficulty = pace (share of the racing-line speed), aggression = how eagerly they attack and how often they err
export const AI_LEVELS={easy:{pace:0.88,n:'Easy'},medium:{pace:0.92,n:'Medium'},hard:{pace:0.96,n:'Hard'},expert:{pace:1,n:'Expert'}};
export const AI_AGGR={low:{k:0.45,n:'Low'},medium:{k:0.8,n:'Medium'},high:{k:1.15,n:'High'}};
export const raceLaps=(info,pct=cfg.raceLen)=>Math.max(1,Math.round(((info&&info.laps)||20)*(RACE_LENS.includes(pct)?pct:5)/100));
// a race weekend sets some choices of its own (circuit, weather, time, cars): held = the player's own ones, which stay the saved ones
let held=null;
export function holdCfg(o){held??={};for(const k in o){if(!(k in held))held[k]=cfg[k];cfg[k]=o[k]}}
export function releaseCfg(){if(held)Object.assign(cfg,held);held=null}
export const saveCfg=()=>localStorage.setItem(CFG_KEY,JSON.stringify(held?{...cfg,...held}:cfg));

// human drivers, one per slot (slot 1 = 2-player, later)
const DRV_KEY='f1r.drivers',DRV_DEFAULTS=[{name:'Player 1',code:'KIR',helmet:'#f2e91a',suit:'#f4f4f4'},{name:'Player 2',code:'PL2',helmet:'#38d7ff',suit:'#f4f4f4'}];
export const drivers=(()=>{let s=[];try{s=JSON.parse(localStorage.getItem(DRV_KEY)||'[]')}catch(e){}return DRV_DEFAULTS.map((d,i)=>({...d,...s[i]}))})();
export const saveDrivers=()=>localStorage.setItem(DRV_KEY,JSON.stringify(drivers));

export const race={track:null,state:'idle',cars:[],player:null,cdown:0,raceT:0,laps:3,finished:false,autoBrake:false,gen:0};

// Kiraxo takes a real team's place while the player is one of its drivers or sits in its car (cfg.sitOut: that team)
export const kiraxoIn=()=>playerDriver().team==='kiraxo'||playerTeam()==='kiraxo';
export function syncGrid(){const me=playerTeam();const home=playerDriver().team;let out=cfg.sitOut||'cadillac';if(out===me||out===home)out=['cadillac','haas','audi'].find(t=>t!==me&&t!==home);seatKiraxo(kiraxoIn()?out:null)}
// the 22 who can be on this grid
export function gridDrivers(){syncGrid();return DRIVERS.filter(d=>TEAMS.some(t=>t.id===seatOf(d)))}
// AI line-up for a grid of n cars (incl. the player): one per team first, then team-mates; the player's own driver is left out
// the grid driver the player races as (cfg.driver); falls back to the first driver of cfg.team
export const playerDriver=()=>DRIVERS.find(d=>d.code===cfg.driver)||DRIVERS.find(d=>d.team===cfg.team)||DRIVERS[0];
// cars and drivers: real teams, or (cfg.mix) any driver in any car: the second driver of that team then takes the player's old
// seat, so the grid keeps two cars per team
export const playerTeam=()=>cfg.mix&&DRIVERS.some(d=>d.team===cfg.team)?cfg.team:playerDriver().team;
export const swapDriver=()=>playerTeam()===playerDriver().team?null:DRIVERS.filter(d=>d.team===playerTeam()).at(-1);
export const seatOf=d=>d===playerDriver()?playerTeam():d===swapDriver()?playerDriver().team:d.team;
// the game opens with a different driver and car each time (the player can still pick another before racing)
export function rollDriver(){const pick=(L,not)=>{const o=L.filter(q=>q!==not);return o[Math.random()*o.length|0]};const d=pick(DRIVERS,playerDriver());
  cfg.driver=d.code;cfg.team=cfg.mix?pick([...new Set(DRIVERS.map(q=>q.team))],cfg.team):d.team;saveCfg()}
function aiLineup(n,skip){
  // a new order every race, so the rival (and pole) is somebody else each time
  const first=[],second=[],seen=new Set(),all=gridDrivers().map(d=>[Math.random()+(d.code===race.rival?1:0),d]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]);
  for(const d of all)if(d.code!==skip){const t=seatOf(d),q={...d,team:t};(seen.has(t)?second:(seen.add(t),first)).push(q)}
  const out=[...first,...second].slice(0,Math.max(0,n-1));race.rival=out[0]&&out[0].code;return out;
}

// grid: ?grid=N overrides cfg.grid (2 = you + 1 rival). You start from a random slot, a different one each time (?slot=N: that one).
export const INTRO=6;   // seconds of grid fly-over before the start lights, where a circuit has no formation lap (formation.js)
// again: race again (the short formation lap)
// w (a race weekend, weekend.js): {order: driver codes from pole, laps, sess: a practice / qualifying session instead of a race}
// how far the wings stand from the usual angle (render.js turns them)
export const wingOf=s=>({f:((s&&s.fw)??6)-6,r:((s&&s.rw)??6)-6});   // how far each wing stands from the balanced car
export function resetRace(track=race.track,again=false,w=null){syncGrid();race.wk=w&&w.free?null:w;race.sess=null;   // w.free: Race now, set up in the garage first; not a weekend
  const q=+new URLSearchParams(location.search).get('grid');
  const n=w&&w.order?w.order.length:Math.max(2,Math.min(22,q||cfg.grid||2)),ai=aiLineup(n,playerDriver().code),slots=[];
  const entries=ai.map(d=>({d,ai:true}));
  const qs=+new URLSearchParams(location.search).get('slot');let slot;
  do slot=qs?Math.min(n,qs):1+(Math.random()*n|0);while(!qs&&n>2&&slot===race.slot);
  if(w&&w.order){const me=playerDriver().code;entries.length=0;for(const code of w.order)entries.push(code===me?{ai:false}:{d:(d=>({...d,team:seatOf(d)}))(DRIVERS.find(d=>d.code===code)),ai:true});slot=w.order.indexOf(me)+1}
  else entries.splice(slot-1,0,{ai:false});race.slot=slot;
  const cars=entries.map((e,k)=>{
    // grid slots: the circuit's own painted boxes when known (info.grid: centre of slot 1 behind the line, gap between
    // consecutive slots, lane offset, pole side), else 8 m apart, alternating 2.8 m either side
    const G=track.info&&track.info.grid,lane=G?(k%2?-1:1)*G.side*G.lane:(k%2?2.8:-2.8),back=G?G.first+k*G.gap-(G.line||0):8+k*8;
    if(!e.ai){const c=mkCar(track,'YOU','#f2e91a',lane,back,false),D=playerDriver(),T=team(playerTeam());Object.assign(c,{code:D.code,nat:D.nat,name:D.name,team:T.id,pw:T.pw,gr:T.gr,helmet:D.helmet,suit:T.color,num:D.num,wg:wingOf(cfg.setup),comp:(cfg.setup&&cfg.setup.tyre)||'mid',dmgK:1,su:handling(cfg.setup)});return c}
    const c=mkCar(track,e.d.code,team(e.d.team).color,lane,back,true),T=team(e.d.team);
    Object.assign(c,{code:e.d.code,nat:e.d.nat,name:e.d.name,team:e.d.team,pw:T.pw,gr:T.gr,helmet:e.d.helmet,num:e.d.num,skill:e.d.skill,cons:e.d.cons,
      aggr:Math.min(1,(e.d.aggr??0.7)*(AI_AGGR[cfg.aiAggr]||AI_AGGR.medium).k),pace:(AI_LEVELS[cfg.aiLevel]||AI_LEVELS.medium).pace});
    if(track.info&&track.info.pit){c.plan=teamPlan(c);c.comp=c.plan.start}
    return c});
  const player=cars.find(c=>!c.ai);
  Object.assign(race,{track,player,cars,state:'count',...(()=>{const c=5+0.6+Math.random()*1.6;return{cdown:c,cd0:c}})(),intro:INTRO,raceT:0,goT:0,won:false,laps:(w&&w.laps)||raceLaps(track.info),finished:false,gen:race.gen+1});
  race.tyreScale=Math.min(1,race.laps/Math.max(1,(track.info&&track.info.laps)||race.laps))**0.6;   // tyre life follows the race length, gentler in short races (3 laps: soft lasts 4, medium 5.7, hard 7.7)
  race.pits=!!(track.info&&track.info.pit);   // pit stops exist here: tyres can wear through (punctures)
  resetFlags(race);resetPenalties(race);
  // weather: a wet race starts on the tyre that suits it (the AI always; the player's own choice stands, except when the
  // weather was left to chance and the choice is wrong for the day)
  resetWeather(race,cfg.weather||'dry',cfg.raceLen);race.wetAt=wetAt;if(w&&w.wx)race.wx=w.wx;   // w.wx: the weather that was there in the garage
  {const tyre=w&&w.tyre,w0=race.wx.line,fit=bestNow(w0);for(const c of cars){c.wetHere=w0;if(!c.ai&&tyre){c.comp=tyre;continue}if(isSlick(fit)?isSlick(c.comp):c.comp===fit)continue;if(c.ai||cfg.weather==='mixed'||cfg.wxRnd){c.comp=isSlick(fit)?'mid':fit;if(c.plan)c.plan.stops=[]}}}
  for(const k in mateIdx)delete mateIdx[k];
  if(w&&w.sess){startSession(race,w.sess);return}
  race.form=startForm(race,again);
}

// team race strategies: starting tyre and when to stop (fractions of race distance), on new tyres of which compound.
// Each team leans one way; team-mates often split; every stop lap moves a little.
const PLANS={
  mh:{start:'mid',stops:[[0.40,'hard']]},      // one stop: medium -> hard
  sh:{start:'soft',stops:[[0.30,'hard']]},     // one stop, aggressive start: soft -> hard
  hm:{start:'hard',stops:[[0.58,'mid']]},      // one stop, long first stint: hard -> medium
  sms:{start:'soft',stops:[[0.30,'mid'],[0.64,'soft']]}};   // two stops
const TEAM_PLAN={kiraxo:['mh','hm'],red_bull:['mh','sh'],racing_bulls:['sms','mh'],mercedes:['mh','hm'],ferrari:['sh','mh'],mclaren:['mh','mh'],aston_martin:['hm','mh'],alpine:['sms','hm'],williams:['hm','sh'],haas:['hm','sms'],audi:['mh','hm'],cadillac:['hm','sms']};
const mateIdx={};
function teamPlan(c){const k=mateIdx[c.team]=(mateIdx[c.team]??-1)+1,opts=TEAM_PLAN[c.team]||['mh','hm'],P=PLANS[opts[k%opts.length]];
  return{name:opts[k%opts.length],start:P.start,stops:P.stops.map(([at,comp])=>[Math.max(0.15,Math.min(0.85,at+(Math.random()-0.5)*0.08)),comp])}}
// after the chequered flag: keep driving the racing line at ~110 km/h (not a dead stop on the track for others to hit)
// AI pit strategy: box when the tyres are near the cliff (if there's racing left), on a flat, or with the front wing broken
function aiStrategy(c,R){if(c.boxReq||c.pit||!R.track.info.pit)return;const lapsLeft=R.laps-c.lap;if(lapsLeft<1)return;
  // the planned stop (brought forward a little when a safety car makes it cheap)
  const done=(c.lap+(c.prog%R.track.N)/R.track.N)/R.laps,nx=c.plan&&c.plan.stops[0];
  const box=k=>{c.boxReq=true;c.nextComp=k;if(c.plan)c.plan.stops=c.plan.stops.filter(s=>s[0]>done+0.18)};
  // the weather first: each driver takes the call in their own time, so they don't all come in on the same lap
  if((c.wxT=(c.wxT||0)-1/120)<=0){c.wxT=1;const k=weatherCall(R,c,c.wxEdge??=-0.06+0.15*Math.random());if(!k)c.wxWait=null;else if(c.wxWait==null)c.wxWait=Math.random()*70;else if((c.wxWait-=1)<=0){c.wxWait=null;box(pickCompound(R,c));if(c.plan)c.plan.stops=[];return}}
  const damp=R.wx&&(R.wx.line>0.15||!isSlick(c.comp));
  if(!damp&&nx&&(done>=nx[0]||(R.flag&&done>=nx[0]-0.12))){box(nx[1]);return}
  const w=c.tw?Math.min(...c.tw):1,flat=c.flat&&c.flat.some(Boolean),wing=c.dmg&&c.dmg.fw>=0.5;
  if(c.wornAt==null)c.wornAt=0.2+0.12*Math.random();   // each driver's own call on when the tyres are done
  // worn rain tyres with the rain about to stop: nurse them until the road is ready for slicks
  const hold=!isSlick(c.comp)&&w>0.12&&R.wx.line>0.28&&isSlick(tyreFor(R,c));
  if((w<c.wornAt&&!hold&&(lapsLeft>1||w<0.1))||flat||wing)box(!damp&&nx&&nx[0]-done<0.25?nx[1]:pickCompound(R,c))}
function coolDown(c,R){const u=aiControl(c,R.track,R.cars,1/120),sp=Math.hypot(c.vx,c.vy);
  return sp>30?{steer:u.steer,gas:0,brake:Math.max(sp>34?0.4:0,+u.brake||0)}:{steer:u.steer,gas:u.gas&&sp<28?0.5:0,brake:u.brake?0.5:0}}
export function updateRace(dt,ctl){
  const R=race;
  if(R.state==='idle')return;
  if(R.state==='count'){if(R.form)stepForm(R,dt,ctl);for(const c of R.cars)suspStep(c,dt);if(R.form)return;   // the formation lap (formation.js), then the lights
    if(R.intro>0){R.intro-=dt;if(ctl&&ctl.gas>0.5)R.intro=0;return}   // grid fly-over before the lights; throttle skips it
    R.cdown-=dt;if(R.cdown<=0){R.state='race';if(!R.restart)R.raceT=0;R.restart=false;R.goT=R.raceT}return}
  R.raceT+=dt;if(R.sess)planSession(R,dt);
  const p=R.player;
  let{steer,gas,brake}=ctl;
  if(p.done){const u=coolDown(p,R);steer=u.steer;gas=u.gas;brake=u.brake}   // after the flag: a slow cool-down lap, driven for you
  if(p.dnf){gas=0;brake=0.5;steer=0}   // retired: the car rolls to a stop
  // stop called where the pit lane opens in the middle of a corner (info.pit.hand, Spa's Bus Stop): the car is driven for the player
  // from just before the braking zone, so it doesn't have to be threaded through the chicane first
  const H=R.track.info.pit,was=p.handed;p.handed=!!(H&&H.hand&&p.boxReq&&!p.pit&&!p.done&&!p.dnf&&p.idx>=H.hand&&p.idx<(H.take??H.path[0][0])+1&&Math.abs(p.s||0)<9);
  if(p.handed){if(!was){p.brain=null;p.skill=.98;p.cons=.99;p.aggr=.2;p.pace=.98}const u=aiControl(p,R.track,R.cars,dt);if(!was)p.brain.hold=0;steer=u.steer;gas=u.gas;brake=u.brake}
  // braking assist: brake for the next corner if the player is too fast for it
  R.autoBrake=false;
  if(!p.done&&!p.pit&&!p.handed){const b=extraBrake(p,R.track,cfg.brakeHelp==='on',autoBrake(p,R.track,cfg.assist));if(b){gas=false;const own=brake===true?1:+brake||0;if(b.brake>own){brake=b.brake;R.autoBrake=true}}}
  // heading for the pits (stop called, or turning into the entry lane): the steering assist steps aside so it doesn't
  // pull you back to the racing line; driving into the entry lane calls the stop for you
  const PI=R.track.info.pit;let toPit=false;
  if(PI&&!p.pit&&!p.done&&!p.dnf){const e=PI.take??PI.path[0][0];let d=e-p.idx;if(d>R.track.N/2)d-=R.track.N;if(d<-R.track.N/2)d+=R.track.N;
    toPit=p.boxReq&&d>-2&&d<10;   // only after Parabolica: the last ~50 m before the pit takes over
    // on the pit's side around the entry (turning in or about to): the assist leaves the steering to you
    if(d<=0&&d>-60&&(p.s||0)*Math.sign(PI.box.lat)>2)toPit=true}
  if(p.pit||p.handed)toPit=true;
  if(!p.done&&!p.dnf){const k=steerSpan(p,Math.hypot(p.vx,p.vy));   // full input = the most the tyres can use at this speed
    p.aid={low:.75,medium:.5,high:.3}[cfg.sassist]??1;   // the steering assist also calms a loose rear (physics.js)
    if(!p.handed)steer=!toPit&&cfg.sassist&&cfg.sassist!=='off'?assistSteer(p,R.track,steer,cfg.sassist,dt,k):steer*k}
  slipstream(R);
  // battery deploy, two buttons (the player's own call):
  //  - Boost: hold anywhere on the lap, +8 % power, a full battery lasts ~10 s
  //  - Overtake: hold within ~1 s of the car ahead, +12 % power, drains faster (~7 s from full)
  // no deploy under the VSC / safety car / red flag; recharged under braking (and a little off the throttle). p.boostMode = 'boost' / 'ot' / null for the battery meter;
  // p.otTry = Overtake held out of range, p.erEmpty = a button held with a flat battery
  {if(p.er==null)p.er=1;const sp=Math.hypot(p.vx,p.vy),close=p.boost,er0=p.er;   // slipstream() set boost = within ~1 s of the car ahead
    p.otAvail=close&&sp>30;const ok=!p.done&&!p.dnf&&!p.pit&&!R.flag&&gas&&sp>8,want=ctl.boost||ctl.overtake;
    p.boostMode=ok&&p.er>0.01?(ctl.overtake&&p.otAvail?'ot':ctl.boost?'boost':null):null;
    p.boost=!!p.boostMode;p.boostK=p.boostMode==='ot'?1.12:1.08;p.otTry=!!(ctl.overtake&&!p.otAvail&&!ctl.boost);p.erEmpty=!!(want&&p.er<=0.01);
    if(p.boost)p.er=Math.max(0,p.er-dt/(p.boostMode==='ot'?7:10));
    else if(brake)p.er=Math.min(1,p.er+dt*(brake===true?1:+brake)*0.12);else if(!gas)p.er=Math.min(1,p.er+dt*0.04);
    p.erRate=(p.er-er0)/dt}
  if(!p.done&&p.flagCap!=null)({gas,brake}=applyCap(p,{steer,gas,brake}));   // VSC / SC speed limit
  const ppc=pitControl(p,R,dt);if(ppc&&!ppc.script){steer=ppc.steer;gas=ppc.gas;brake=ppc.brake}   // the pit lane drives the car
  if(R.state==='race'&&!p.done)p.vmax=Math.max(p.vmax||0,Math.hypot(p.vx,p.vy));   // top speed, for the results
  p.gasIn=gas===true?1:+gas||0;p.brakeIn=brake===true?1:+brake||0;   // for the HUD pedal bars
  if(!(ppc&&ppc.script))stepCar(p,dt,steer,gas,brake,R);   // parking / reversing in the box: placed by the pit
  for(const c of R.cars){if(!c.ai)continue;
    if(c.gone)continue;
    // retired AI: coasts to a stop towards the edge, then is recovered (taken off the circuit) a few seconds later
    if(!c.done&&!c.dnf&&!R.sess)aiStrategy(c,R);
    const u=pitControl(c,R,dt)||(c.done?coolDown(c,R):c.dnf?{steer:Math.sign(c.s||1)*0.35*(Math.hypot(c.vx,c.vy)>3?1:0),gas:0,brake:0.45}:applyCap(c,aiControl(c,R.track,R.cars,dt)));if(!u.script)stepCar(c,dt,u.steer,u.gas,u.brake,R);
    // retired / finished AI cars dissolve away: no longer solid (nobody can hit them), fade out, then leave the circuit
    if(c.dnf&&!c.ghost){c.ghost=true;c.dnfT=0}
    if(c.dnf){c.dnfT+=dt;if(!c.fading&&(Math.hypot(c.vx,c.vy)<2||c.dnfT>3))c.fading=true}
    if(c.done&&!c.ghost){c.doneT=(c.doneT||0)+dt;if(c.doneT>3){c.ghost=true;c.fading=true}}
    if(c.fading){c.fade=Math.min(1,(c.fade||0)+dt/1.5);if(c.fade>=1){c.gone=true;c.x=c.y=1e6;c.vx=c.vy=0}}}
  // collisions (none between dissolving cars, and none between two cars both in the pit lane: they keep to their lanes)
  const C=R.cars;for(let i=0;i<C.length;i++)if(!C[i].gone&&!C[i].ghost)for(let j=i+1;j<C.length;j++)if(!C[j].gone&&!C[j].ghost&&!(C[i].inPit&&C[j].inPit)&&Math.abs(C[i].z-C[j].z)<1.5)collide(C[i],C[j]);
  for(const c of C)if(!c.gone)suspStep(c,dt);
  if(R.sess){judgeSession(R,dt);stepWeather(R,dt);return}
  updateFlags(R,dt);updatePenalties(R,dt);stepWeather(R,dt);
  // the player retired: the race ends for you a few seconds later
  if(p.dnf&&!R.finished){p.dnfPos??=position(p);p.dnfT=(p.dnfT||0)+dt;if(p.dnfT>4){R.finished=true;p.finPos=null;R.state='end'}}
  if(p.done&&!R.finished){R.finished=true;p.finPos=position(p);R.state='end'}
}

// slipstream (5-45 m behind, roughly in line -> less drag) and overtake mode (within 1 s of the car ahead -> more power)
// auto-braking (player only): brakes for corners when faster than the racing line's safe speed (the AI's speed profile).
// The player's own brake always wins; while it brakes, the throttle is cut (on a phone GAS is held all the time).
// It tops up a late or light brake of your own. Every level stops the car; they differ in when they step in:
// low: hard corners only (safe speed < 65 m/s = 234 km/h), at the last moment, so late braking stays yours
// medium: every corner, a little earlier; high: early, with a lift first and grip in hand for untidy lines
export const AUTO_BRAKE={low:{hard:65,k:1,add:1.5,soft:2},medium:{hard:Infinity,k:.93,add:.8,soft:3,lift:.5},high:{hard:Infinity,k:.86,add:0,soft:3.5,lift:1.5}};
export function autoBrake(p,T,level){
  const L=AUTO_BRAKE[level];if(!L)return null;   // also on grass: helps rejoin
  const sp=Math.hypot(p.vx,p.vy),wide=T.line?Math.min(.08,.012*Math.max(0,Math.abs(p.s-T.line.off[p.idx])-1.5)):0;   // off the line the corner is tighter
  const v=targetSpeed(T,p.idx,Math.round(effGrip(p)*(L.k-(level==='low'?0:wide))*50)/50);   // on the grip you really have
  if(v>=L.hard)return null;const x=sp-v-L.add;
  return x>0?{brake:Math.min(1,.25+x/L.soft)}:L.lift&&x>-L.lift?{brake:0}:null;
}
// Extra braking help (Settings, off unless the player wants it), on the circuits listed here. The assist above knows the speed for the
// racing line; this looks at the car as it is: if hands that need a moment to react could no longer keep it on the road from here, even
// with firm braking, it brakes now. Works with every level of the assist and without it. b: what the assist asks for
export const EXTRA_BRAKE=['mara_de_aris'];
export function extraBrake(p,T,on,b){
  if(!on||!EXTRA_BRAKE.includes(T.id))return b;const e=T.info.pit&&(T.info.pit.take??T.info.pit.path[0][0]);if(e!=null&&p.idx>e-10&&p.idx<e+60)return b;   // not where the pit lane leaves the road
  if((p.xbN=(p.xbN||0)+1)%4===1)p.xb=runsWide(p,T);   // 30 times a second
  return p.xb>0&&!(b&&b.brake>=p.xb)?{brake:p.xb}:b}
// drives on in thought for 2.6 s: .22 s as the wheel stands now, then to the racing line on 85 % of the grip and 80 % of the brakes. How hard to brake, 0-1
function runsWide(p,T){let v=Math.hypot(p.vx,p.vy),x=p.x,y=p.y,h=p.h,i=p.idx,out=0;if(v<14)return 0;const g=effGrip(p),dt=.06,w0=v*Math.tan(p.steer*steerMax(v))/WB;
  for(let t=0;t<2.6&&v>12;t+=dt){const m=latGrip(v)*g*.85/v;let w=w0;
    if(t>=.22){const d=8+.38*v,L=T.line.pts[T.M(i+Math.round(d/T.step))],a=Math.atan2(L[1]-y,L[0]-x)-h;w=2*v*Math.sin(Math.atan2(Math.sin(a),Math.cos(a)))/d;v-=brakeDecel(v)*g*.8*dt}
    h+=Math.max(-m,Math.min(m,w))*dt;x+=Math.cos(h)*v*dt;y+=Math.sin(h)*v*dt;const q=T.project(x,y,i);i=q.i;out=Math.max(out,(q.s>0?q.s-q.wr:-q.s-q.wl)+.4)}
  return out>0?Math.min(1,.4+out*.6):0}
export function slipstream(R){
  const T=R.track,C=R.cars;
  for(const c of C){c.tow=false;const v=Math.hypot(c.vx,c.vy);let ahead=Infinity;
    for(const o of C){if(o===c||o.dnf||o.gone||o.ghost)continue;const d=gapTo(c,o,T);if(d<=0)continue;ahead=Math.min(ahead,d);
      if(d>5&&d<45&&Math.abs(o.s-c.s)<1.6&&v>30)c.tow=true}
    if(v>30&&ahead<v*1.0)c.boost=true;else if(ahead>v*1.3||v<20)c.boost=false}
}

// red-flag restart (raceflags.js): the field back on the grid in the given order, each car on its own lap (behind the
// line, so the lap it is on carries on), then the start lights again; the race clock stays where it stopped
export function restartGrid(R,order){const T=R.track,G=T.info&&T.info.grid;
  for(const c of R.cars)if(c.dnf||c.ghost){c.gone=true;c.x=c.y=1e6;c.vx=c.vy=0}
  order.forEach((c,k)=>{const lane=G?(k%2?-1:1)*G.side*G.lane:(k%2?2.8:-2.8),S=gridSpot(T,lane,G?G.first+k*G.gap-(G.line||0):8+k*8);
    Object.assign(c,{...S,vx:0,vy:0,s:lane,prog:c.lap*T.N+S.prog,steer:0,sv:0,spin:0,
      sec:0,cur:[],secStart:R.raceT,lapStart:R.raceT,pit:null,inPit:false,boxReq:false,nextComp:null,flagCap:null,stillT:0,flagged:0,off:false,yellow:false,flagPos:null,brain:null,er:1});
    if(c.zVis!=null)c.zVis=c.z});
  const cd=5+0.6+Math.random()*1.6;Object.assign(R,{state:'count',intro:0,form:null,cdown:cd,cd0:cd,restart:true,ylw:[0,0,0],ylwWho:[null,null,null],sc:null})}
export const position=c=>1+race.cars.filter(o=>o!==c&&o.prog>c.prog).length;
