// End-of-race results overlay (#end): classification and the player's race stats.
import{portraitTag}from'./portraits.js';
import{fmt}from'../hud.js';
import{team}from'../data/teams.js';
import{createPodium}from'./podium.js';
import{raceRewards,profile,levelSpan}from'../rewards.js';
import{cfg}from'../state.js';
import{raceTime,finishTime,classify,lapsRun,lapGap}from'../penalties.js';
let paidGen=-1,paid=null;
let podium=null,shown=false;
const hex=c=>typeof c==='string'?c:'#'+(+c).toString(16).padStart(6,'0');
export function hideResults(){shown=false;if(podium){podium.dispose();podium=null}}

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const ord=n=>n+(n%10===1&&n%100!==11?'st':n%10===2&&n%100!==12?'nd':n%10===3&&n%100!==13?'rd':'th');
export function showResults(R){
  const p=R.player,T=R.track;
  // finished cars by time, the rest by distance; gaps of running cars estimated from the winner's average speed
  const order=classify(R);   // penalties count, also against cars still coming home; retired cars last
  const pos=order.indexOf(p)+1;   // same order as the table, so the title and the table always agree
  const lead=order[0],v=Math.max(1,lead.prog/Math.max(1,R.raceT)),fin=!!p.done;
  const pn=c=>c.pen&&!c.dnf?` <small class="pen">+${c.pen}s</small>`:'';
  const gap=c=>(c.dnf?'DNF':fin?(c===lead?fmt(finishTime(c,R)):lapsRun(lead,R)>lapsRun(c,R)?lapGap(lead,c,R):'+'+(finishTime(c,R)-finishTime(lead,R)).toFixed(3)):c===lead?'Leader':'+'+((lead.prog-c.prog)/v).toFixed(1));
  const fl=R.cars.reduce((m,c)=>c.best!=null&&(!m||c.best<m.best)?c:m,null);    // fastest lap of the race (purple)
  const grid=c=>R.cars.indexOf(c)+1;                                              // cars array is in grid order
  hideResults();shown=true;const gen=R.gen;   // 3D podium with the top three in their liveries behind the panels
  // (retired: no podium, just you and your helmet in a dark garage)
  const out=!!p.dnf,look=c=>{const T=team(c.team);return{helmet:hex(c.helmet),color:T.color,accent:T.accent,team:T.id,num:c.num,nat:c.nat,code:c.code,name:c.name}};
  $('end').classList.toggle('out',out);$('end').classList.toggle('few',R.cars.length<=8);
  // in a Grand Prix weekend both ways out lead back to the weekend
  {const wk=!!R.wk,ft=$('end').querySelector('.rft'),hint=(el,t)=>{el.lastChild.textContent=' '+t};$('tomenu').style.display=wk?'none':'';$('again').textContent=wk?'Continue ›':'Race again ›';const H=ft.querySelectorAll('span');H[0].style.display=wk?'none':'';hint(H[1],wk?'Continue':'Race again')}
  $('r-kick').textContent=p.dnf?'Did not finish':pos===1?'Race winner':pos<=3?'Podium finish':'Race result';
  $('r-title').textContent=p.dnf?'Retired':pos===1?'Victory':pos<=3?`${ord(pos)} place`:`Finished ${ord(pos)}`;
  $('r-title').className=!out&&pos<=3?'gold':'';
  $('r-list-h').textContent=out?'Running order':'Classification';
  $('r-sub').textContent=`${T.info.flag||''} ${T.name} // ${R.laps} laps // ${p.name||p.code}`;
  $('r-count').textContent=out?'when you retired':`${R.cars.length} cars`;
  $('r-list').innerHTML=order.map((c,i)=>{const d=grid(c)-(i+1),tm=team(c.team);
    return`<div class="rrow${c===p?' mine':''}${i<3?' p'+(i+1):''}" style="--i:${i}"><b class="p">${i+1}${d?`<small class="${d>0?'up':'dn'}">${d>0?'▲':'▼'}${Math.abs(d)}</small>`:''}</b>
      <i style="background:${tm.color}"></i><span>${portraitTag(c.code,'fc',`background:${tm.color}`)}${c.num!=null?`<em>${c.num}</em>`:''}${esc(c.code)}${pn(c)}<small>${esc(tm.name)}</small></span>
      <b class="g">${gap(c)}</b><b class="bl${c===fl?' fl':''}">${c.best!=null?fmt(c.best).replace(/^0:/,''):'—'}</b></div>`}).join('');
  // your race: position vs grid, time, best lap, lap chart, best sectors
  const d=grid(p)-pos,laps=p.laps||[],mx=Math.max(...laps,1),mn=Math.min(...laps);
  const SC=['#ff3b3b','#38b6ff','#ffd21f'];
  // rewards: paid once per race (the results can be redrawn), only when the player has finished
  if(paidGen!==R.gen){paidGen=R.gen;paid=p.done?raceRewards(R,pos,fl,cfg.raceLen||5):null}
  // retired: what broke and how far you got, instead of times you never set
  const dm=p.dmg||{},lostN=(p.lost||[]).filter(Boolean).length,pct=x=>Math.round(Math.min(1,x||0)*100);
  const dist=Math.max(0,p.prog)*T.step/1000,total=R.laps*T.pts.length*T.step/1000,frac=Math.min(1,dist/total);
  const dam=[['Front wing',pct(dm.fw)],['Rear wing',pct(dm.rw)],['Floor',pct(dm.fl)],['Suspension',pct(dm.su)]];
  const report=`<div class="rsub">Race distance</div><div class="rdist"><i><u style="width:${(frac*100).toFixed(1)}%"></u></i><p><b>${dist.toFixed(1)} km</b><span>of ${total.toFixed(1)} km</span></p></div>
    <div class="rsub">Damage report</div><div class="rdam">${lostN?`<p class="bad"><span>Wheels</span><b>${lostN} lost</b></p>`:''}${dam.map(([n,v])=>`<p class="${v>=60?'bad':v>=20?'mid':''}"><span>${n}</span><i><u style="width:${v}%"></u></i><b>${v?v+'%':'OK'}</b></p>`).join('')}</div>`;
  // the stewards' decisions about the player, and about drivers who hit the player
  const DC=(R.decisions||[]).filter(d=>d.c===p||(d.o===p&&d.kind!=='none')).sort((x,y)=>(y.sec>0)-(x.sec>0)).slice(0,3).sort((x,y)=>x.lap-y.lap),low=t=>t[0]+t.slice(1).toLowerCase();
  const stew=DC.length?`<div class="rsub">Stewards</div><div class="rstw">${DC.map(d=>`<p class="${d.kind}"><em>L${d.lap}</em><span>${d.c===p?`${low(d.why)}${d.o?` <small>${d.kind==='none'?'with':'on'} ${esc(d.o.code)}</small>`:''}`:`${esc(d.c.code)}: ${low(d.why).toLowerCase()} <small>on you</small>`}</span><b>${d.served?`${d.sec}s served`:d.sec?`+${d.sec}s`:d.kind==='warn'?'Warning':'No action'}</b></p>`).join('')}</div>`:'';
  const W=paid,[l0,l1]=levelSpan(W?W.level:1),lvF=W?Math.min(1,(profile.xp-l0)/(l1-l0)):0;
  const rew=W?`<div class="rsub">Rewards</div><div class="rrew"><div class="rtot"><div><b>+${W.xp}</b><span>XP</span></div><div><b class="cn">+${W.coins}</b><span>Coins</span></div>
      <div class="rlv"><span>Level ${W.level}${W.levelUp?' <em>Level up!</em>':''}</span><i><u style="width:${(lvF*100).toFixed(1)}%"></u></i><small>${profile.xp-l0} / ${l1-l0} XP · ${profile.coins} coins</small></div></div>
      ${W.lines.map(l=>`<p><span>${esc(l.label)}</span><b>+${l.xp} XP</b><b class="cn">+${l.coins}</b></p>`).join('')}</div>`:out?'<p class="rnote">Finish the race to earn XP and coins.</p>':'';
  $('r-stats').innerHTML=`<div class="rph"><h3>Your race</h3><span>${esc(team(p.team).name)}</span></div>
    <div class="rbig"><div class="pos"><b>${p.dnf?'DNF':'P'+pos}</b><p>Started ${ord(grid(p))}<br>${p.dnf?`<span style="color:#ff453a">Retired: ${({wheel:'Wheel lost',suspension:'Suspension failure',impact:'Heavy impact',damage:'Heavy damage',stopped:'Car stopped on track',reversing:'Reversing on track',wrongway:'Driving the wrong way'}[p.dnfWhy]||'Heavy damage').toLowerCase()}</span>`:d>0?`<span style="color:#4cd964">▲ ${d} place${d>1?'s':''} gained</span>`:d<0?`<span style="color:#ff453a">▼ ${-d} place${d<-1?'s':''} lost</span>`:'Held position'}</p>${portraitTag(p.code,'face')}</div>
      ${out?`<div><span>Reached</span><b>Lap ${Math.min(R.laps,Math.max(0,p.lap)+1)}<small>of ${R.laps}</small></b></div><div><span>Top speed</span><b>${Math.round((p.vmax||0)*3.6)}<small>km/h</small></b></div>`:`<div><span>Race time</span><b>${fmt(raceTime(p))}</b>${p.pen?`<small style="color:#ff9f0a">incl. ${p.pen}s penalty</small>`:''}</div><div><span>Best lap</span><b class="${p===fl?'fl':''}">${fmt(p.best)}</b>${p===fl?'<small style="color:#c77dff">Fastest</small>':''}</div>`}</div>${stew}${out?report:''}
    ${laps.length&&!out?`<div class="rsub">Lap times</div>
    <div class="rlaps">${laps.map((t,i)=>`<div class="${t===mn?'best':''}" style="--i:${i};height:${20+70*((t-mn*0.97)/(mx-mn*0.97||1))}%"><em>${fmt(t).replace(/^0:/,'')}</em><span>L${i+1}</span></div>`).join('')}</div>`:''}
    ${!out&&(p.bestSec||[]).some(x=>x!=null)?`<div class="rsub">Best sectors</div>
    <div class="rsecs">${[0,1,2].map(k=>`<div style="--sc:${SC[k]}"><span>S${k+1}</span><b>${p.bestSec&&p.bestSec[k]!=null?p.bestSec[k].toFixed(3):'—'}</b></div>`).join('')}</div>`:''}${rew}`;
  // last, so the 3D view can frame itself between the finished panels
  requestAnimationFrame(()=>{if(gen!==R.gen||!shown)return;const l=$('r-list'),me=l.querySelector('.mine');if(me)l.scrollTop=me.offsetTop-l.offsetTop-l.clientHeight/2;podium=createPodium($('end'),out?[look(p)]:order.filter(c=>!c.dnf).slice(0,3).map(look),{out,venue:T.id,title:`${T.name} Grand Prix`.toUpperCase(),swap:T.adSwap||T.info&&T.info.adSwap})});
}
