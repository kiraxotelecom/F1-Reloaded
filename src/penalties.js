// Stewards (player only): time penalties added to the race time, shown as race-control messages in the timing tower.
//  - track limits: all four wheels off the track (past the kerbs) at speed for a moment counts a warning (one per
//    excursion); 3 warnings, the 3rd with the black-and-white flag, then the 4th is a 5 s penalty
//  - overtaking under the VSC / safety car, or in a sector under a local yellow: 5 s (not for passing a car that is
//    crippled, slow or has retired)
//  - causing a collision: running hard into the back of another car: 5 s
import{position}from'./state.js';

export function resetPenalties(R){R.rcMsg=null;for(const c of R.cars){c.pen=0;c.tlWarn=0;c.offT=0;c.onT=0;c.tlCounted=false;c.flagPos=null}}
function rc(R,text,kind){R.rcMsg={text,kind,t:performance.now()}}
function penalise(R,c,sec,why){c.pen=(c.pen||0)+sec;c.penNew={sec,why};rc(R,`${sec} SEC TIME PENALTY · ${why}`,'pen')}

// the ground under both sides' tyres (~0.85 m either side of the car's centre line) is off the track
function allOff(R,p){const T=R.track,G=T&&T.ground;if(!G)return true;
  for(const d of[-0.85,0.85]){const g=G.at(p.idx,p.t||0,(p.s||0)+d,T.step);if(!g||(g.kind!=='g'&&g.kind!=='s'))return false}return true}

export function updatePenalties(R,dt){
  const p=R.player;if(!p||R.state!=='race'||p.done||p.dnf)return;const sp=Math.hypot(p.vx,p.vy);
  // track limits: both sides' wheels off (grass / gravel under them, kerbs count as track) for 0.8 s at speed = one
  // excursion; back on track for 1 s before the next one can count
  if(p.off&&allOff(R,p)&&sp>25&&R.raceT>8&&!R.flag){p.offT+=dt;p.onT=0;
    if(p.offT>0.8&&!p.tlCounted){p.tlCounted=true;p.tlWarn++;
      if(p.tlWarn>=4){p.tlWarn=0;penalise(R,p,5,'TRACK LIMITS')}
      else{rc(R,p.tlWarn>=3?'TRACK LIMITS · BLACK AND WHITE FLAG':`TRACK LIMITS · WARNING ${p.tlWarn} OF 3`,'warn');p.tlNew=p.tlWarn}}}
  else{p.offT=0;p.onT+=dt;if(p.onT>1)p.tlCounted=false}
  // overtaking under a flag: you may not gain places from where you were when it came out
  // (and in a sector under a local yellow: from where you were when you entered it)
  if((R.flag&&R.flag!=='red')||p.yellow){const pos=position(p);if(p.flagPos==null)p.flagPos=pos;
    if(pos<p.flagPos){const passed=R.cars.find(o=>o!==p&&position(o)===pos+1);
      const fair=passed&&(passed.dnf||passed.gone||passed.inPit||Math.hypot(passed.vx,passed.vy)<(R.flag?12:25));
      if(!fair)penalise(R,p,5,R.flag==='sc'?'OVERTAKING UNDER SAFETY CAR':R.flag==='vsc'?'OVERTAKING UNDER VSC':'OVERTAKING UNDER YELLOW');p.flagPos=pos}}
  else p.flagPos=null;
  // causing a collision: physics.js marks the car that was hit from behind (hitBy / hitT)
  for(const o of R.cars){if(o.hitBy===p&&o.hitT!==o.hitSeen){o.hitSeen=o.hitT;penalise(R,p,5,'CAUSING A COLLISION')}}
}
// race time with penalties (results order and gaps)
export const raceTime=c=>c.finT!=null?c.finT+(c.pen||0):null;
