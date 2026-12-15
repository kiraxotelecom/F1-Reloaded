// Settings persistence and the race session state machine: idle -> count -> race -> end.
import{mkCar,stepCar,collide}from'./physics.js';
import{aiControl,targetSpeed}from'./ai.js';
import{DRIVERS}from'./data/drivers.js';
import{team}from'./data/teams.js';

const CFG_KEY='f1r.cfg',CFG_DEFAULTS={v:2,steer:'tilt',lock:25,inv:false,cam:0,centre:0,track:'suzuka',assist:'on',line:'full',team:'red_bull',grid:2};
function loadCfg(){
  const s=localStorage.getItem(CFG_KEY)||localStorage.getItem('f1cfg'); // f1cfg = pre-Phase-0 key
  try{const c=Object.assign({},CFG_DEFAULTS,JSON.parse(s||'{}'));if(c.v<2&&c.cam===2)c.cam=3;c.v=2;return c}catch(e){return{...CFG_DEFAULTS}}
}
export const cfg=loadCfg();
export const saveCfg=()=>localStorage.setItem(CFG_KEY,JSON.stringify(cfg));

export const race={track:null,state:'idle',cars:[],player:null,cdown:0,raceT:0,laps:3,finished:false,autoBrake:false,gen:0};

// AI line-up for a grid of n cars (incl. the player): one per team first, then team-mates
function aiLineup(n){
  const first=[],second=[],seen=new Set();
  for(const d of DRIVERS)(seen.has(d.team)?second:(seen.add(d.team),first)).push(d);
  return[...first,...second].slice(0,Math.max(0,n-1));
}

// grid: ?grid=N overrides cfg.grid (2 = you + 1 rival). With more cars you start at the back (no AI avoidance until Phase 3).
export function resetRace(track=race.track){
  const q=+new URLSearchParams(location.search).get('grid');
  const n=Math.max(2,Math.min(24,q||cfg.grid||2)),ai=aiLineup(n),slots=[];
  const playerBack=n>2;
  const entries=ai.map(d=>({d,ai:true}));
  if(playerBack)entries.push({ai:false});else entries.unshift({ai:false});
  const cars=entries.map((e,k)=>{
    const lane=k%2?2.8:-2.8,back=8+k*8;
    if(!e.ai){const c=mkCar(track,'YOU','#f2e91a',lane,back,false);Object.assign(c,{code:'KIR',team:cfg.team,helmet:0xf2e91a,num:1});return c}
    const c=mkCar(track,e.d.code,team(e.d.team).color,lane,back,true);
    Object.assign(c,{code:e.d.code,team:e.d.team,helmet:e.d.helmet,num:e.d.num,skill:n===2?0.9:e.d.skill});return c});
  const player=cars.find(c=>!c.ai);
  Object.assign(race,{track,player,cars,state:'count',cdown:3.2,raceT:0,laps:3,finished:false,gen:race.gen+1});
}

export function updateRace(dt,ctl){
  const R=race;
  if(R.state==='idle')return;
  if(R.state==='count'){R.cdown-=dt;if(R.cdown<=0){R.state='race';R.raceT=0}return}
  R.raceT+=dt;
  const p=R.player;
  let{steer,gas,brake}=ctl;
  if(p.done){gas=0;brake=1;steer=0}
  // braking assist: brake for the next corner if the player is too fast for it
  R.autoBrake=false;
  if(cfg.assist==='on'&&!p.done&&!p.off){const sp=Math.hypot(p.vx,p.vy);
    if(sp>targetSpeed(R.track,p.idx)+1.5){brake=true;gas=false;R.autoBrake=true}}
  stepCar(p,dt,steer,gas,brake,R);
  for(const c of R.cars){if(!c.ai)continue;
    const u=c.done?{steer:0,gas:0,brake:1}:aiControl(c,R.track);stepCar(c,dt,u.steer,u.gas,u.brake,R)}
  const C=R.cars;for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++)collide(C[i],C[j]);
  if(p.done&&!R.finished){R.finished=true;p.finPos=position(p);R.state='end'}
}

export const position=c=>1+race.cars.filter(o=>o!==c&&o.prog>c.prog).length;
