// Vibration of the game pad (dual rumble) and the phone: kerbs buzz, sausage kerbs and hits thump, grass and gravel shake.
import{pad}from'./input.js';
let next=0,hit=0,was=null;
export function updateFeel(race,now,off){
  const p=race.player;if(off||!p||race.state!=='race'||p.inPit||now<next)return;
  const sp=Math.hypot(p.vx,p.vy);let lo=0,hi=0,ms=95;
  if(sp>4){const k=Math.min(1,.35+sp/70),n=p.kerbOn?(p.kerbOn&5?1:0)+(p.kerbOn&10?1:0):0;
    if(p.kerbSaus){lo=.9;hi=.6}else if(n){lo=.28*k*n;hi=.45*k*n}
    else if(p.surf==='s'){lo=.55*k;hi=.35*k}else if(p.surf==='g'){lo=.3*k;hi=.15*k}}
  // a hit: a tap for a slight contact, up to a long heavy thump
  if(p!==was){was=p;hit=p.impSeq||0}
  if((p.impSeq||0)!==hit){hit=p.impSeq||0;const k=Math.min(1,p.impLast/20);lo=Math.max(lo,.25+.75*k);hi=Math.max(hi,.35+.65*k);ms=90+260*k*k}
  if(lo+hi<.05)return;next=now+(ms>95?ms*.8:70);
  const v=pad.raw&&pad.raw.vibrationActuator;
  if(v&&v.playEffect){try{const r=v.playEffect('dual-rumble',{startDelay:0,duration:ms,strongMagnitude:Math.min(1,lo),weakMagnitude:Math.min(1,hi)});r&&r.catch&&r.catch(()=>{})}catch(e){}}
  else if(!pad.connected&&navigator.vibrate&&matchMedia('(pointer:coarse)').matches&&navigator.userActivation?.hasBeenActive)navigator.vibrate(Math.round((8+22*Math.max(lo,hi))*ms/95))}
