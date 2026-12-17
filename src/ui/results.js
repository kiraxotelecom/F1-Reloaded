// End-of-race results overlay (#end): classification and the player's race stats.
import{fmt}from'../hud.js';
import{team}from'../data/teams.js';
import{createPodium}from'./podium.js';
let podium=null;
const hex=c=>typeof c==='string'?c:'#'+(+c).toString(16).padStart(6,'0');
export function hideResults(){if(podium){podium.dispose();podium=null}}

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export function showResults(R){
  const p=R.player,T=R.track,pos=p.finPos||1;
  // finished cars by time, the rest by distance; gaps of running cars estimated from the winner's average speed
  const order=[...R.cars].sort((a,b)=>a.done&&b.done?a.finT-b.finT:a.done?-1:b.done?1:b.prog-a.prog);
  const lead=order[0],v=lead.done&&lead.finT?R.laps*T.pts.length/lead.finT:1;
  const gap=c=>c===lead?fmt(c.finT):c.done?'+'+(c.finT-lead.finT).toFixed(3)+'s':'+'+((lead.prog-c.prog)/v+Math.max(0,R.raceT-lead.finT)).toFixed(1)+'s';
  hideResults();   // 3D podium with the top three in their liveries behind the panels
  podium=createPodium($('end'),order.slice(0,3).map(c=>{const T=team(c.team);return{helmet:hex(c.helmet),color:T.color,accent:T.accent,team:T.id}}));
  $('r-title').textContent=pos===1?'Victory!':pos<=3?'Podium! P'+pos:'Finished P'+pos;
  $('r-title').className=pos<=3?'':'plain';
  $('r-sub').textContent=`${T.info.flag||''} ${T.name} // ${R.laps} laps // ${p.name||p.code}`;
  $('r-list').innerHTML=order.slice(0,8).map((c,i)=>`<div class="rrow${c===p?' mine':''}"><b class="p">P${i+1}</b><i style="background:${team(c.team).color}"></i>
    <span>${esc(c.code)}<small>${esc(team(c.team).name)}</small></span><em>${gap(c)}</em></div>`).join('');
  $('r-stats').innerHTML=`<h3 style="margin:0 0 6px;font-size:13px;text-transform:uppercase">Your race</h3>
    <div class="kv"><span>Race time</span><b>${fmt(p.finT)}</b></div><div class="kv"><span>Best lap</span><b>${fmt(p.best)}</b></div>
    <div class="kv"><span>Car</span><b>${esc(team(p.team).name)}</b></div><div class="kv"><span>Grid</span><b>${R.cars.length} cars</b></div>`;
}
