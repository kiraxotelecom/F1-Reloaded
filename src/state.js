// Settings persistence and the race session state machine: idle -> count -> race -> end.
import{mkCar,stepCar,collide}from'./physics.js';
import{aiControl,targetSpeed}from'./ai.js';

const CFG_KEY='f1r.cfg',CFG_DEFAULTS={v:2,steer:'tilt',lock:25,inv:false,cam:0,centre:0,track:'suzuka',assist:'on',line:'full'};
function loadCfg(){
  const s=localStorage.getItem(CFG_KEY)||localStorage.getItem('f1cfg'); // f1cfg = pre-Phase-0 key
  try{const c=Object.assign({},CFG_DEFAULTS,JSON.parse(s||'{}'));if(c.v<2&&c.cam===2)c.cam=3;c.v=2;return c}catch(e){return{...CFG_DEFAULTS}}
}
export const cfg=loadCfg();
export const saveCfg=()=>localStorage.setItem(CFG_KEY,JSON.stringify(cfg));

export const race={track:null,state:'idle',cars:[],player:null,rival:null,cdown:0,raceT:0,laps:3,finished:false,autoBrake:false};

export function resetRace(track=race.track){
  const p=mkCar(track,'YOU','#f2e91a',-2.8,8,false),r=mkCar(track,'AI','#e82536',2.8,16,true);
  r.skill=0.9;
  Object.assign(race,{track,player:p,rival:r,cars:[p,r],state:'count',cdown:3.2,raceT:0,laps:3,finished:false});
}

export function updateRace(dt,ctl){
  const R=race;
  if(R.state==='idle')return;
  if(R.state==='count'){R.cdown-=dt;if(R.cdown<=0){R.state='race';R.raceT=0}return}
  R.raceT+=dt;
  const p=R.player,r=R.rival;
  let{steer,gas,brake}=ctl;
  if(p.done){gas=0;brake=1;steer=0}
  // braking assist: brake for the next corner if the player is too fast for it
  R.autoBrake=false;
  if(cfg.assist==='on'&&!p.done&&!p.off){const sp=Math.hypot(p.vx,p.vy);
    if(sp>targetSpeed(R.track,p.idx)+1.5){brake=true;gas=false;R.autoBrake=true}}
  stepCar(p,dt,steer,gas,brake,R);
  const ai=r.done?{steer:0,gas:0,brake:1}:aiControl(r,R.track);
  stepCar(r,dt,ai.steer,ai.gas,ai.brake,R);
  collide(p,r);
  if(p.done&&!R.finished){R.finished=true;R.state='end'}
}

export const position=c=>1+race.cars.filter(o=>o!==c&&o.prog>c.prog).length;
