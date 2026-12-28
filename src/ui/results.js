// The end of a race (#end). Finished: the podium ceremony with the names of the three, then the result over it.
// Retired: your race with the damage, or (T) the running order when you retired.
import{fmt}from'../hud.js';
import{team}from'../data/teams.js';
import{createPodium,prepPodium}from'./podium.js';
import{raceRewards,profile,levelOf,levelSpan}from'../rewards.js';
import{cfg}from'../state.js';
import{raceTime,finishTime,classify,lapsRun,lapGap}from'../penalties.js';
import{esc,surname,ord,NAMEC}from'./parts.js';
import*as GP from'../weekend.js';
import{podiumSound}from'../sfx.js';   // the ceremony runs to its end before the result comes up (Enter: at once)
let paidGen=-1,paid=null,podium=null,shown=false,timer=0,view='',retired=null;
const $=id=>document.getElementById(id),hex=c=>typeof c==='string'?c:'#'+(+c).toString(16).padStart(6,'0');
const WHY={wheel:'Wheel lost',suspension:'Suspension failure',impact:'Heavy impact',damage:'Heavy damage',stopped:'Car stopped on track',reversing:'Reversing on track',wrongway:'Driving the wrong way'};
export function hideResults(){shown=false;view='';retired=null;clearInterval(timer);if(podium){podium.dispose();podium=null}podiumSound('end')}
// the ceremony is over: the result. True when it was still running
export function skipPodium(){if(!shown||view!=='pod')return false;clearInterval(timer);view='res';podiumSound('low');$('end').classList.remove('pod');$('r-keys').innerHTML=keys(view);if(document.body.classList.contains('pad'))$('again').focus({preventScroll:true});return true}
// retired: your race <-> the running order
export function toggleOrder(){if(!shown||!retired)return;const had=$('end').contains(document.activeElement);view=view==='ord'?'dnf':'ord';paintRetired();if(had||document.body.classList.contains('pad'))$('again').focus({preventScroll:true})}

let wk=false;
const hint=(k,p,t,id)=>`<${id?`button class="hkb" id="${id}"`:'b'}><kbd class="key">${k}</kbd><kbd class="pad ${p.toLowerCase()}">${p}</kbd><span>${t}</span></${id?'button':'b'}>`;
const keys=v=>v==='pod'?hint('Enter','A','Skip','r-skip'):hint('Enter','A',wk?'Continue':'Race again')+(v==='dnf'?hint('T','X','Running order'):v==='ord'?hint('T','X','Your race'):'')+(wk?'':hint('Esc','B','Main menu','tomenu'));
const go=()=>`<button class="dgo" id="again">${wk?'Continue':'Race again'} <span>›</span></button>`;
const long=t=>t>=3600?`${Math.floor(t/3600)}:${String(Math.floor(t%3600/60)).padStart(2,'0')}:${(t%60).toFixed(3).padStart(6,'0')}`:fmt(t);
const logo=c=>`assets/ui/teams/round/${c.team}.webp`,plural=(n,w)=>`${n} ${w}${n===1?'':'s'}`;

export const look=c=>{const t=team(c.team);return{helmet:hex(c.helmet),color:t.color,accent:t.accent,team:t.id,num:c.num,nat:c.nat,code:c.code,name:c.name}};
// at the chequered flag: the podium's people get ready while the flag is still on the screen
export function prepResults(R){const p=R.player;if(p&&p.done&&!p.dnf)prepPodium(classify(R).filter(c=>!c.dnf).slice(0,3).map(look))}
export function showResults(R){
  const p=R.player,T=R.track,out=!!p.dnf,order=classify(R),pos=order.indexOf(p)+1,lead=order[0],fin=!!p.done;   // penalties count, also against cars still coming home; retired cars last
  const v=Math.max(1,lead.prog/Math.max(1,R.raceT)),fl=R.cars.reduce((m,c)=>c.best!=null&&(!m||c.best<m.best)?c:m,null),grid=c=>R.cars.indexOf(c)+1;   // fastest lap (purple); the cars are in grid order
  const gap=c=>c.dnf?'Out':fin?c===lead?long(finishTime(c,R)):lapsRun(lead,R)>lapsRun(c,R)?lapGap(lead,c,R):'+'+(finishTime(c,R)-finishTime(lead,R)).toFixed(3):c===lead?'Leader':'+'+((lead.prog-c.prog)/v).toFixed(1);
  const name=c=>esc(surname(c.name||c.code));
  hideResults();shown=true;wk=!!(R.wk&&GP.weekend());const gen=R.gen,s=wk&&GP.current();
  // rewards: paid once per race (the results can be redrawn), only when the player has finished
  if(paidGen!==R.gen){paidGen=R.gen;paid=fin?raceRewards(R,pos,fl,cfg.raceLen||5):null}
  const table=wide=>`<div class="rzr hd2"><b></b><i></i><u></u><span>Driver</span>${wide?'<s>Started</s><s>Stops</s><s>Penalty</s>':''}<em>Best lap</em><em>Gap</em></div>`+order.map((c,i)=>`<div class="rzr${c===p?' me2':c.dnf?' ko':''}" style="--t:${team(c.team).color}"><b>${i+1}</b><i></i><img src="${logo(c)}" alt=""><span>${name(c)}${!wide&&c.pen&&!c.dnf?`<s>+${c.pen} s</s>`:''}</span>${wide?`<s class="n">${grid(c)}</s><s class="n">${c.stops||0}</s><s class="n">${c.pen?`+${c.pen} s`:'–'}</s>`:''}<em>${c.best!=null?`<s class="${c===fl?'p':'n'}">${fmt(c.best)}</s>`:'–'}</em><em class="${c.dnf?'out':'g2'}">${gap(c)}</em></div>`).join('');
  // the stewards' decisions about the player, and about drivers who hit the player
  const stew=(R.decisions||[]).filter(d=>d.kind!=='none'&&(d.c===p||d.o===p)).sort((x,y)=>(y.sec>0)-(x.sec>0)).slice(0,2).sort((x,y)=>x.lap-y.lap).map(d=>[d.c===p?`Lap ${d.lap}, ${d.why.toLowerCase()}`:`${surname(d.c.name||d.c.code)}, ${d.why.toLowerCase()}`,d.served?`${d.sec} s served`:d.sec?`+${d.sec} s`:'Warning']);
  const E=$('end'),title=wk?`${s?s.name:'Race'}, ${GP.gpName()}, ${plural(R.laps,'lap')}`:`Race now, ${T.name}`,head=`<i class="hbar"></i><i class="hbar r"></i><h1 class="dti">${esc(title)}</h1><span class="dlv wd">Level ${levelOf(profile.xp)}</span>`;
  E.style.setProperty('--c',NAMEC[p.team]||team(p.team).color);
  if(out){view='dnf';retired={p,R,T,grid,table,stew,head};paintRetired();return}
  view='pod';E.className=(E.classList.contains('on')?'on ':'')+'pod';
  const top=order.filter(c=>!c.dnf).slice(0,3),P=[grid(p),...(p.lapPos||[])],d=grid(p)-pos,next=order[1],laps=p.laps||[],mn=Math.min(...laps),W=paid,pits=p.pitLog||[],longRace=laps.length>5;
  const lines=[pos===1?next&&!next.dnf?lapsRun(next,R)<lapsRun(p,R)?`${lapGap(p,next,R).slice(1)} ahead of ${name(next)}`:`${(finishTime(next,R)-finishTime(p,R)).toFixed(3)} s ahead of ${name(next)}`:'':lapsRun(lead,R)>lapsRun(p,R)?`${lapGap(lead,p,R).slice(1)} behind ${name(lead)}`:`${(finishTime(p,R)-finishTime(lead,R)).toFixed(3)} s behind ${name(lead)}`,
    d?`Started ${ord(grid(p))}, ${plural(Math.abs(d),'place')} ${d>0?'gained':'lost'}`:`Started ${ord(grid(p))}`].filter(Boolean),xp=W?levelBar(W):'';
  const row=(a,b,k='')=>`<div><span>${esc(a)}</span><b class="${k}">${b}</b></div>`,best=t=>t===mn?p===fl?'p':'':'';
  const rows=[row('Race time',long(raceTime(p)))];
  if(longRace){rows.push(row(`Best lap, lap ${laps.indexOf(mn)+1}`,fmt(mn),best(mn)));if(pits.length)rows.push(row(`Pit stop${pits.length>1?'s':''}, lap ${pits.map(x=>x.lap).join(', ')}`,pits.map(x=>x.t.toFixed(1)).join(' / ')+' s'))}
  else{laps.forEach((t,i)=>rows.push(row(`Lap ${i+1}`,fmt(t),best(t))));if(pits.length)rows.push(row(`Pit stop, lap ${pits.map(x=>x.lap).join(', ')}`,pits.map(x=>x.t.toFixed(1)).join(' / ')+' s'));
    if(rows.length+stew.length<=5)(p.bestSec||[]).forEach((t,k)=>t!=null&&rows.push(row(`Sector ${k+1}`,t.toFixed(3))))}
  for(const[a,b]of stew)rows.push(row(a,b,'pen'));
  E.innerHTML=`<div class="rvig"></div>${head}<i class="rhd"></i><i class="rft"></i><div class="etab rl">${table(false)}</div>
  <div class="mi rr"><h2 class="wd">P${pos}</h2><h3 class="wd">${pos===1?s&&s.sprint?'Sprint winner':'Race winner':pos<=3?'On the podium':`Finished ${ord(pos)}`}</h3><p>${lines.join('<br>')}</p><div class="fl">${rows.join('')}</div>${longRace?charts(P,laps,pits,mn,p===fl,Math.max(40,62-20*stew.length)):''}${xp}</div>
  <div class="low">${top.map((c,i)=>`<div class="l3${i?'':' w'}" style="--c:${NAMEC[c.team]||team(c.team).color}"><b class="wd">${i+1}</b><img src="${logo(c)}" alt=""><div><small class="wd">${esc(String(c.name||'').split(' ')[0])}</small><strong class="wd">${name(c)}</strong><em>${gap(c)}</em></div></div>`).join('')}</div>
  <div class="hky" id="r-keys">${keys(view)}</div><footer class="rbt">${go()}</footer>`;
  // last, so the 3D view can frame itself between the finished panels
  requestAnimationFrame(()=>{if(gen!==R.gen||!shown)return;fit();podiumSound('crowd');podium=createPodium(E,top.map(look),{venue:T.id,title:`${T.name} Grand Prix`.toUpperCase(),swap:T.adSwap||T.info&&T.info.adSwap,cue:k=>{if(view!=='pod'||gen!==R.gen)return;podiumSound(k);if((k==='lift'||k==='finale')&&T.info?.env?.fireworks)podiumSound('fireworks')}});
    // the names: only the driver the camera is on, all three in the wide shots
    const names=[...E.querySelectorAll('.low .l3')];let w=-1;const t0=performance.now();timer=setInterval(()=>{if(!podium)return;if(podium.over()||performance.now()-t0>45000){skipPodium();return}
      const n=podium.who();if(n!==w){w=n;names.forEach((x,i)=>{const on=!n||n===i+1;if(on&&x.style.display==='none')x.animate([{opacity:0,transform:'translateX(-14px)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'});x.style.display=on?'':'none'})}},60)});
}
// XP and coins earned, and how far it is to the next level; the bar fills from where it was before the race
function levelBar(W){const[l0,l1]=levelSpan(W.level),k=x=>(Math.max(0,Math.min(1,(x-l0)/(l1-l0)))*100).toFixed(1)+'%';
  return`<div class="elv"><p><b>Level ${W.level}</b><span>+${W.xp} XP&nbsp;&nbsp; +${W.coins} coins</span></p><i style="--a:${k(profile.xp-W.xp)};--b:${k(profile.xp)}"><u></u></i><small><em>${W.levelUp?'New level':''}</em>${profile.xp-l0} of ${l1-l0} XP</small></div>`}
// a headline or name too long for its column gets smaller
addEventListener('resize',()=>{if(shown)fit()});
function fit(){for(const e of $('end').querySelectorAll('.mi h3')){e.style.fontSize='';const w=e.parentNode.clientWidth;if(e.offsetWidth>w&&w)e.style.fontSize=`${parseFloat(getComputedStyle(e).fontSize)*w/e.offsetWidth}px`}}
// a long race in two small charts: the position after each lap, and the lap times (higher = faster); a dashed line at each stop
function charts(P,laps,pits,mn,purple,h){const w=408,n=laps.length,X=i=>i/n*w,hi=Math.max(...P,2),y=v=>8+(v-1)/(hi-1)*(h-16),q=[...laps].sort((a,b)=>a-b),top=Math.max(q[Math.floor(n*.85)]-mn,.6)*1.15,Y=t=>8+Math.min(1,(t-mn)/top)*(h-16),b=laps.indexOf(mn),L=i=>n>1?i/(n-1)*w:w/2;
  const box=(t,r,x,body)=>`<div class="ect" style="--h:${h}"><div><span>${t}</span><b>${r}</b></div><svg viewBox="0 0 ${w} ${h}">${pits.map(k=>`<line class="st" x1="${x(k)}" x2="${x(k)}" y1="0" y2="${h}"/>`).join('')}${body}</svg></div>`;
  return box('Position',`P${P[0]} to P${P[P.length-1]}`,k=>X(k.lap),`<path d="M0 ${y(P[0])}${P.slice(1).map((v,i)=>`H${X(i+1).toFixed(1)}V${y(v).toFixed(1)}`).join('')}" style="stroke:var(--c);stroke-width:4"/><circle cx="${w}" cy="${y(P[P.length-1])}" r="6" style="fill:var(--c)"/>`)
    +box('Lap times',`${n} laps`,k=>L(k.lap-1),`<path d="${laps.map((t,i)=>(i?'L':'M')+L(i).toFixed(1)+' '+Y(t).toFixed(1)).join('')}" style="stroke:#fff;stroke-width:2.6"/><circle cx="${L(b)}" cy="${Y(mn)}" r="7" fill="${purple?'#d58bff':'#fff'}"/>`)}

function paintRetired(){const{p,R,T,grid,table,stew,head}=retired,E=$('end'),lap=Math.min(R.laps,Math.max(0,p.lap)+1),why=WHY[p.dnfWhy]||'Heavy damage',ordr=view==='ord';
  E.className=(E.classList.contains('on')?'on ':'')+'out'+(ordr?' ord':'');const foot=`<div class="hky" id="r-keys">${keys(view)}</div><footer class="rbt"><button class="lnk" id="r-ord">${ordr?'Your race':'Running order'}</button>${go()}</footer>`;
  if(ordr){E.innerHTML=`<div class="dbg on" style="background-image:url(assets/ui/home/bg/${p.team}.webp)"></div><div class="rzn wd" style="font-size:calc(270*var(--u))">DNF</div><div class="dpc" style="background-image:url(assets/ui/drivers/big/${p.code}.webp)"></div><div class="rvig"></div>${head.replace(/<h1 class="dti">.*?<\/h1>/,`<h1 class="dti">Running order when you retired, ${esc(T.name)}</h1>`)}<div class="rz">${table(true)}</div><div class="rzt" style="z-index:3"><h2 class="wd">Retired</h2><p>${why}, lap ${lap} of ${R.laps}</p></div>${foot}`;return}
  const g=p.dmg||{},pc=x=>Math.round(Math.min(1,x||0)*100),lost=(p.lost||[]).filter(Boolean).length;
  const dam=[...(lost?[['Wheels',100,`${lost} lost`]]:[]),...[['Suspension',pc(g.su)],['Front wing',pc(g.fw)],['Rear wing',pc(g.rw)],['Floor',pc(g.fl)]].sort((a,b)=>b[1]-a[1])];
  E.innerHTML=`<div class="eim off" style="background-image:url(assets/ui/home/hero/${p.code}.webp)"></div><div class="rvig"></div>${head}<div class="tin"><p class="tcy wd">Lap ${lap} of ${R.laps}</p><h2 class="wd">Retired</h2><p class="ewy wd">${why}</p></div>
  <div class="efx">${[['Running','P'+(p.dnfPos||grid(p))],['Started','P'+grid(p)],['Distance',(Math.max(0,p.prog)*T.step/1000).toFixed(1)+' km'],['Top speed',Math.round((p.vmax||0)*3.6)+' km/h']].map(([a,b])=>`<div><span>${a}</span><b class="wd">${b}</b></div>`).join('')}</div>
  <div class="edm"><h4>Damage</h4>${dam.map(([n,v,t])=>`<p style="--p:${v}%;--k:${v>=60?'#ff5a4a':v>=20?'#ffb02e':'#fff'}">${n}<u></u><em>${t||(v?v+'%':'OK')}</em></p>`).join('')}${stew.length?`<h4>Stewards</h4>${stew.map(([a,b])=>`<p class="sw">${esc(a)}<em>${b}</em></p>`).join('')}`:''}</div>${foot}`}
