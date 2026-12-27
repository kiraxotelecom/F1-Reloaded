// The podium's files (drivers, crowd, pictures) are fetched while the race is still on, a file at a time, so the ceremony starts
// at once after the flag: first what every podium needs, then the drivers who are near the front.
import{fetchDriver}from'./livery.js';
import{PODIUM}from'./podiums.js';
import{KIT}from'../pitcrew.js';
const CREW='assets/crew/',done=new Set(),queue=[];let busy=false,next=0,gen=-1;
const pic=u=>new Promise(r=>{const i=new Image();i.onload=i.onerror=r;i.src=u}),file=u=>fetch(u,{priority:'low'}).then(r=>r.arrayBuffer());
const want=(k,f)=>{if(!done.has(k)){done.add(k);queue.push([k,f])}};
async function work(){if(busy)return;busy=true;while(queue.length){const[k,f]=queue.shift();try{await f()}catch(e){done.delete(k)}}busy=false}
const team=id=>want('t'+id,async()=>{await pic(`${CREW}crew_${KIT[id]}.webp`);await pic(`${CREW}helmet_${id}.webp`)});
export function readyPodium(R,now){if(now<next)return;next=now+3000;const p=R.player;if(R.gen!==gen){gen=R.gen;queue.length=0}
  if(R.state!=='race'||R.sess||R.form||!p||p.dnf||R.raceT<15)return;
  const id=R.track.info.id;if(PODIUM[id]&&PODIUM[id].plate)want('v'+id,()=>pic(`assets/ui/podium/${id}.jpg`));
  want('crew',async()=>{await file(CREW+'crew_v5.bin');for(const n of['helmet_m','crew_n','crew_skin'])await pic(`${CREW}${n}.webp`)});
  const L=R.cars.filter(c=>!c.dnf&&!c.gone).sort((a,b)=>b.prog-a.prog),far=L[0]?L[0].prog/R.track.N/R.laps:0;
  if(far>.35&&done.size<40)for(const c of L.slice(0,far>.8?4:3)){want('d'+c.code,()=>fetchDriver(c.code));team(c.team)}
  work()}
