// Race control: Virtual Safety Car and Safety Car.
// Incidents: a car stopped on track (or beached) for a few seconds, or a heavy crash (a big jump in damage).
//  - moderate crash -> VSC: every car limited to ~60 % of its racing-line speed for ~22 s
//  - stopped car / very heavy crash -> SC: the field queues behind the leader (no overtaking, ~14 m gaps) at safety-car
//    pace for at least a lap, then "safety car in this lap" and a green-flag restart
// Each car gets c.flagCap (m/s, or null); state.js turns it into throttle cut + braking for the AI and the player.
import{targetSpeed,gapTo}from'./ai.js';

export const FLAG={vsc:{t:22,pace:0.6},sc:{tMin:55,pace:0.52,gap:14},cooldown:40};

export function resetFlags(R){Object.assign(R,{flag:null,flagT:0,flagMsg:null,flagCool:6,flagLap:0,flagEnding:false});
  for(const c of R.cars){c.flagCap=null;c.stillT=0;c.dmgSum=0}}

const dsum=c=>c.dmg?c.dmg.fw+c.dmg.rw+c.dmg.fl+c.dmg.su:0;
function say(R,title,sub,kind){R.flagMsg={title,sub,kind}}

export function updateFlags(R,dt){
  const T=R.track,C=R.cars;if(!T||R.state!=='race')return;
  if(R.flag==null&&R.flagCool>0)R.flagCool-=dt;
  const lead=C.reduce((a,c)=>c.prog>a.prog?c:a,C[0]),lastLap=lead.lap>=R.laps-1;
  // ---- incidents ----
  let inc=0,who=null;
  for(const c of C){if(c.done)continue;const sp=Math.hypot(c.vx,c.vy),d=dsum(c),jump=d-(c.dmgSum||0);c.dmgSum=d;
    c.stillT=sp<4&&R.raceT>6?(c.stillT||0)+dt:0;
    let s=0;if(c.stillT>3.5)s=2;else if(jump>=0.9)s=2;else if(jump>=0.45)s=1;
    if(s>inc){inc=s;who=c}}
  if(inc&&R.flag==null&&R.flagCool<=0){
    if(inc===2&&!lastLap&&C.length>2){R.flag='sc';R.flagT=0;R.flagLap=lead.lap;R.flagEnding=false;say(R,'Safety car deployed',who?`Incident: ${who.code||who.name}`:'','sc')}
    else{R.flag='vsc';R.flagT=0;R.flagEnding=false;say(R,'Virtual safety car',who?`Incident: ${who.code||who.name}`:'Slow down','sc')}}
  // ---- active flag ----
  if(!R.flag){for(const c of C)c.flagCap=null;return}
  R.flagT+=dt;
  if(R.flag==='vsc'){
    if(!R.flagEnding&&R.flagT>FLAG.vsc.t-5){R.flagEnding=true;say(R,'VSC ending','Get ready','sc')}
    if(R.flagT>FLAG.vsc.t){endFlag(R);return}
    for(const c of C)c.flagCap=c.done?null:Math.max(16,targetSpeed(T,c.idx,c.gr)*FLAG.vsc.pace);
    keepGaps(R,12);return}
  // safety car: queue in race order behind the leader
  const order=C.filter(c=>!c.done).sort((a,b)=>b.prog-a.prog);
  const lapsDone=lead.lap-R.flagLap;
  if(!R.flagEnding&&R.flagT>FLAG.sc.tMin&&lapsDone>=1){R.flagEnding=true;R.flagEndT=R.flagT;say(R,'Safety car in this lap','Restart soon','sc')}
  if(R.flagEnding&&R.flagT-R.flagEndT>12){endFlag(R);return}
  order.forEach((c,i)=>{const pace=Math.max(14,targetSpeed(T,c.idx,c.gr)*FLAG.sc.pace);
    if(i===0){c.flagCap=pace;return}
    const a=order[i-1],gap=gapTo(c,a,T),asp=Math.hypot(a.vx,a.vy);
    // close up to ~14 m behind the car ahead, never past it
    c.flagCap=gap<6?Math.max(4,asp-4):Math.min(pace*1.5,Math.max(6,asp+(gap-FLAG.sc.gap)*0.45))});
  for(const c of C)if(c.done)c.flagCap=null;
  keepGaps(R,10);
}
// everyone slows at once under a flag: never close in on the car ahead faster than it can be followed (no pile-ups)
function keepGaps(R,min){const T=R.track,order=R.cars.filter(c=>!c.done).sort((a,b)=>b.prog-a.prog);
  for(let i=1;i<order.length;i++){const c=order[i],a=order[i-1],g=gapTo(c,a,T);if(g>45||g<-2)continue;
    const asp=Math.hypot(a.vx,a.vy),lim=Math.max(2,asp+(g-min)*0.5);if(c.flagCap==null||lim<c.flagCap)c.flagCap=lim}}
function endFlag(R){const was=R.flag;R.flag=null;R.flagCool=FLAG.cooldown;for(const c of R.cars)c.flagCap=null;
  say(R,'Green flag',was==='sc'?'Racing resumes':'VSC over','grn')}

// under a flag: cut the throttle and brake down to the car's cap
export function applyCap(c,ctl){
  if(c.flagCap==null)return ctl;const sp=Math.hypot(c.vx,c.vy),over=sp-c.flagCap;
  if(over<=0){if(over>-1.5&&ctl.gas)return{...ctl,gas:Math.min(ctl.gas===true?1:+ctl.gas,0.35)};return ctl}
  return{steer:ctl.steer,gas:0,brake:Math.max(ctl.brake===true?1:+ctl.brake||0,Math.min(0.85,over/10))};
}
