// The podium's files (drivers, crowd, pictures) are fetched while the race is still on, a file at a time, so the ceremony starts
// at once after the flag: first what every podium needs, then the drivers who are near the front.
import{fetchDriver}from'./livery.js';
import{PODIUM}from'./podiums.js';
import{KIT}from'../pitcrew.js';
import{createPodium}from'./podium.js';
import{look}from'./results.js';
import{warm}from'../render.js';
const CREW='assets/crew/',done=new Set(),queue=[];let busy=false,next=0,gen=-1;
const pic=u=>new Promise(r=>{const i=new Image();i.onload=i.onerror=r;i.src=u}),file=u=>fetch(u,{priority:'low'}).then(r=>r.arrayBuffer());
const want=(k,f)=>{if(!done.has(k)){done.add(k);queue.push([k,f])}};
async function work(){if(busy)return;busy=true;while(queue.length){const[k,f]=queue.shift();try{await f()}catch(e){done.delete(k)}}busy=false}
const team=id=>want('t'+id,async()=>{await pic(`${CREW}crew_${KIT[id]}.webp`);await pic(`${CREW}helmet_${id}.webp`)});
// The podium has its own 3D view, and a browser builds the shaders of one from nothing: up to 10 s, more on Windows. So it is put up once
// per circuit out of sight, with the front of the grid, while the player is in the garage; the browser keeps what
// it built, and the real one starts quickly. Not on the formation lap: the drone flight and the shots after it stuttered
// (contain: the page gives every canvas the whole window; without it the blurred stand lay over the garage)
const rehearsed=new Set(),calm=R=>{const p=R.player;return!!p&&!R.form&&!!R.sess&&R.sess.type==='prep'&&!!p.pit&&p.pit.phase==='garage'};let trial=null;
function rehearse(R){const id=R.track&&R.track.info.id;if(trial||!calm(R)||warm.left||rehearsed.has(id)||!PODIUM[id]||!PODIUM[id].trophy)return;
  const host=document.createElement('div');host.style.cssText='position:fixed;left:-2000px;top:0;width:640px;height:360px;pointer-events:none;overflow:hidden;contain:strict';host.className='pod';document.body.append(host);
  try{trial={t:performance.now(),pod:createPodium(host,R.cars.slice(0,3).map(look),{venue:id,title:R.track.name.toUpperCase(),swap:R.track.info.adSwap})}}catch(e){console.warn('podium rehearsal',e);host.remove();rehearsed.add(id);return}
  // its own clock: it also goes when the player drives off or leaves for the menu
  const tm=setInterval(()=>{const ok=trial.pod.ready();if(!ok&&calm(R)&&R.track.info.id===id&&performance.now()-trial.t<40000)return;clearInterval(tm);if(ok)rehearsed.add(id);trial.pod.dispose();host.remove();trial=null},300)}
export function readyPodium(R,now){if(now<next)return;const p=R.player;next=now+(R.sess&&!trial&&calm(R)?500:3000);rehearse(R);if(R.gen!==gen){gen=R.gen;queue.length=0}
  if(R.state!=='race'||R.sess||R.form||!p||p.dnf||R.raceT<15)return;
  const id=R.track.info.id;if(PODIUM[id]&&PODIUM[id].plate)want('v'+id,()=>pic(`assets/ui/podium/${id}.jpg`));
  want('crew',async()=>{await file(CREW+'crew_v5.bin');for(const n of['helmet_m','crew_n','crew_skin'])await pic(`${CREW}${n}.webp`)});
  const L=R.cars.filter(c=>!c.dnf&&!c.gone).sort((a,b)=>b.prog-a.prog),far=L[0]?L[0].prog/R.track.N/R.laps:0;
  if(far>.35&&done.size<40)for(const c of L.slice(0,far>.8?4:3)){want('d'+c.code,()=>fetchDriver(c.code));team(c.team)}
  work()}
