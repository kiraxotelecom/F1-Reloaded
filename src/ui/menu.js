// Front-end menus (Phase 4): main menu -> driver -> team/car -> setup -> track -> race.
// DOM screens in #menu; the driver/car screens share one 3D preview (ui/preview.js), disposed when the menus close.
import{cfg,saveCfg,drivers,saveDrivers}from'../state.js';
import{TEAMS,team}from'../data/teams.js';
import{TRACKS,trackInfo}from'../data/tracks.js';
import{releaseCars}from'../cars.js';
import{createPreview}from'./preview.js';

const $=id=>document.getElementById(id);
const COLOURS=['#f2e91a','#ff8000','#e8002d','#ff5aa8','#7a2ff0','#1e2a55','#2a55ff','#38d7ff','#00d7b6','#1fa34a','#f4f4f4','#8e9093','#111111'];
const TYRES=[{id:'soft',n:'Soft',c:'#e8262f',sets:2},{id:'mid',n:'Medium',c:'#f2d21a',sets:3},{id:'hard',n:'Hard',c:'#f4f4f4',sets:2},
  {id:'inter',n:'Inter',c:'#2bb34a',sets:4},{id:'wet',n:'Wet',c:'#2a7bff',sets:3}];
const SLIDERS=[{k:'wing',n:'Wings',min:1,max:11,lo:'Speed',hi:'Grip',f:v=>v},
  {k:'bb',n:'Brake balance',min:50,max:70,lo:'Rear',hi:'Front',f:v=>v+'% F'},
  {k:'aero',n:'Aero balance',min:40,max:60,lo:'Rear',hi:'Front',f:v=>v+'% F'}];
const QUICK_LAPS=3;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const hd=(title,back=true)=>`<div class="hd">${back?'<button class="back" data-back aria-label="Back">‹</button>':''}<div class="tab">${title}</div><div class="steps"></div></div>`;
const arrows=(id)=>`<button class="arr" data-prev="${id}" aria-label="Previous">‹</button>`;
const arrowsR=(id)=>`<button class="arr" data-next="${id}" aria-label="Next">›</button>`;
const picker=(id,label)=>`<div class="pick">${arrows(id)}<div class="chip" id="${id}"><span>${label}</span></div>${arrowsR(id)}</div>`;

export function initMenu({onStart,onSettings}){
  const root=$('menu');
  root.innerHTML=`
<section class="scr" id="m-main"><div class="hd"><div class="logo">F1 <b>RELOADED</b></div></div>
 <div class="tiles">
  <button class="tile hot" data-go="quick"><b>Quick Race</b><small>${QUICK_LAPS} laps · pick car &amp; track</small></button>
  <button class="tile" data-soon="Grand Prix"><b>Grand Prix</b><small>coming in Phase 5</small></button>
  <button class="tile" data-soon="Championship"><b>Championship</b><small>coming in Phase 5</small></button>
  <button class="tile" data-soon="Free Practice"><b>Free Practice</b><small>coming in Phase 5</small></button>
  <button class="tile" data-settings><b>Settings</b><small>controls · camera · assists</small></button>
  <button class="tile off" disabled><b>2-Player</b><small>later</small></button>
 </div><div class="toast" id="m-toast"></div></section>
<section class="scr" id="m-driver">${hd('Driver')}
 <div class="body two"><div class="pvbox" id="pv-driver"></div>
  <div class="form"><div class="row"><label class="fld grow"><small>Name</small><input id="d-name" maxlength="18" autocomplete="off" spellcheck="false"></label>
   <label class="fld code"><small>Code</small><input id="d-code" maxlength="3" autocomplete="off" spellcheck="false"></label></div>
   <div class="row">${picker('d-helmet','Helmet')}${picker('d-suit','Suit')}</div></div></div>
 <button class="cont" data-cont>Continue</button></section>
<section class="scr" id="m-team">${hd('Team')}
 <div class="body"><div class="pvbox full" id="pv-car"><div class="ttab" id="t-name"></div><div class="tinfo" id="t-info"></div><div class="spin" id="t-load">Loading car…</div>
  <button class="arr side l" data-prev="team" aria-label="Previous team">‹</button><button class="arr side r" data-next="team" aria-label="Next team">›</button></div></div>
 <button class="cont" data-cont>Continue</button></section>
<section class="scr" id="m-setup">${hd('Car setup')}
 <div class="body two"><div class="sliders">${SLIDERS.map(s=>`<label class="sl"><span class="sn">${s.n}<em id="s-${s.k}v"></em></span>
   <input type="range" id="s-${s.k}" min="${s.min}" max="${s.max}" step="1"><span class="ends"><i>${s.lo}</i><i>${s.hi}</i></span></label>`).join('')}</div>
  <div class="side-col"><div class="banner" id="s-cond"></div><div class="tyres">${TYRES.map(t=>`<button class="tyre" data-tyre="${t.id}">
   <i style="--c:${t.c}"></i><b>${t.n}</b><small>×${t.sets} sets</small></button>`).join('')}</div><p class="note">Stored with your car · handling effects arrive in a later update</p></div></div>
 <button class="cont" data-cont>Continue</button></section>
<section class="scr" id="m-track">${hd('Track')}
 <div class="body two"><div class="tmap">${arrows('track')}<div class="mapbox"><canvas id="k-map"></canvas></div>${arrowsR('track')}</div>
  <div class="side-col"><div class="ttab" id="k-name"></div><div class="kinfo" id="k-info"></div></div></div>
 <button class="cont" data-cont id="k-go">Start race</button></section>
<div class="busy" id="m-busy"></div>`;

  const D=drivers[0],S=cfg.setup;
  let cur=null,pv=null,teamIdx=Math.max(0,TEAMS.findIndex(t=>t.id===cfg.team)),trackIdx=Math.max(0,TRACKS.findIndex(t=>t.id===cfg.track)),toastT=0,mapTok=0;
  const FLOW=['main','driver','team','setup','track'];
  const preview=()=>pv||(pv=createPreview());

  function show(name){
    if(pv)pv.pause();
    root.querySelectorAll('.scr').forEach(s=>s.classList.toggle('on',s.id==='m-'+name));cur=name;
    const k=FLOW.indexOf(name);root.querySelectorAll('#m-'+name+' .steps').forEach(el=>el.innerHTML=FLOW.slice(1).map((_,i)=>`<i class="${i<k?'done':''}"></i>`).join(''));
    if(name==='driver'){$('d-name').value=D.name;$('d-code').value=D.code;paintDriver();preview().showDriver($('pv-driver'),D.helmet,D.suit)}
    if(name==='team')showTeam();
    if(name==='setup')paintSetup();
    if(name==='track')showTrack();
  }
  // driver
  function paintDriver(){$('d-helmet').style.background=D.helmet;$('d-suit').style.background=D.suit;
    $('d-helmet').classList.toggle('lite',lum(D.helmet)>0.6);$('d-suit').classList.toggle('lite',lum(D.suit)>0.6);pv&&pv.colours(D.helmet,D.suit)}
  const lum=h=>{const n=parseInt(h.slice(1),16);return(0.299*(n>>16)+0.587*(n>>8&255)+0.114*(n&255))/255};
  $('d-name').addEventListener('input',e=>{D.name=e.target.value.trim()||'Player 1';saveDrivers()});
  $('d-code').addEventListener('input',e=>{const v=e.target.value.toUpperCase().replace(/[^A-Z]/g,'').slice(0,3);e.target.value=v;if(v.length===3){D.code=v;saveDrivers()}});
  $('d-code').addEventListener('blur',e=>{e.target.value=D.code});
  // team
  function showTeam(){const T=TEAMS[teamIdx];cfg.team=T.id;saveCfg();
    $('t-name').innerHTML=`<i style="background:${T.color}"></i>${esc(T.name)}`;
    const bar=(n,v)=>`<div class="bar"><span>${n}</span><b><u style="width:${Math.round((v-0.94)/0.06*100)}%"></u></b></div>`;
    $('t-info').innerHTML=`<div class="carname">${esc(T.car)}</div>${bar('Power',T.pw)}${bar('Grip',T.gr)}`;
    $('t-load').style.display='block';
    preview().showCar($('pv-car'),T.id,{helmet:D.helmet,suit:D.suit,arms:true},ok=>{if(TEAMS[teamIdx]===T)$('t-load').style.display=ok?'none':'block'})}
  // setup
  function paintSetup(){for(const s of SLIDERS){$('s-'+s.k).value=S[s.k];$('s-'+s.k+'v').textContent=s.f(S[s.k])}
    root.querySelectorAll('[data-tyre]').forEach(b=>b.classList.toggle('sel',b.dataset.tyre===S.tyre));
    const t=trackInfo(cfg.track);$('s-cond').innerHTML=`<b>DRY</b> · ${t?esc(t.name):''} · air ${t&&t.env.night?24:t&&t.env.sun[1]<12?27:23}°C`}
  for(const s of SLIDERS)$('s-'+s.k).addEventListener('input',e=>{S[s.k]=+e.target.value;$('s-'+s.k+'v').textContent=s.f(S[s.k]);saveCfg()});
  // track
  const maps=new Map();
  const mapData=id=>maps.get(id)||(maps.set(id,fetch(new URL(`../track/data/${id}.json`,import.meta.url)).then(r=>r.ok?r.json():null).then(d=>d&&{pts:d.pts,length:d.length}).catch(()=>null)),maps.get(id));
  async function showTrack(){const T=TRACKS[trackIdx],my=++mapTok;
    $('k-name').innerHTML=`<span class="flag">${T.flag}</span>${esc(T.name)}`;
    $('k-go').disabled=!!T.soon;
    const info=len=>`<div>${esc(T.country)}</div><div class="kv"><span>Length</span><b>${len?(len/1000).toFixed(3)+' km':'–'}</b></div>
      <div class="kv"><span>Quick race</span><b>${QUICK_LAPS} laps</b></div><div class="kv"><span>Grand Prix</span><b>${T.laps} laps</b></div>${T.soon?'<div class="soon">Coming soon</div>':''}`;
    $('k-info').innerHTML=info(null);
    const c=$('k-map'),box=c.parentNode,dpr=Math.min(devicePixelRatio||1,2),w=box.clientWidth,h=box.clientHeight,x=c.getContext('2d');
    c.width=w*dpr;c.height=h*dpr;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
    if(T.soon)return;
    const d=await mapData(T.id);if(my!==mapTok||!d)return;
    cfg.track=T.id;saveCfg();$('k-info').innerHTML=info(d.length);
    let a=1/0,b=1/0,A=-1/0,B=-1/0;for(const[px,py]of d.pts){a=Math.min(a,px);b=Math.min(b,py);A=Math.max(A,px);B=Math.max(B,py)}
    const s=Math.min((w-24)/(A-a),(h-24)/(B-b)),ox=(w-(A-a)*s)/2,oy=(h-(B-b)*s)/2,X=p=>ox+(p[0]-a)*s,Y=p=>oy+(p[1]-b)*s;
    x.lineJoin='round';x.beginPath();d.pts.forEach((p,i)=>i?x.lineTo(X(p),Y(p)):x.moveTo(X(p),Y(p)));x.closePath();
    x.strokeStyle='#000a';x.lineWidth=9;x.stroke();x.strokeStyle='#f4f4f4';x.lineWidth=4;x.stroke();
    const p0=d.pts[0],p1=d.pts[3];const ang=Math.atan2(Y(p1)-Y(p0),X(p1)-X(p0));
    x.save();x.translate(X(p0),Y(p0));x.rotate(ang);x.fillStyle='#d6141e';x.fillRect(-3,-9,6,18);x.restore()}

  function toast(t){const el=$('m-toast');el.textContent=t;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),1800)}
  root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.go==='quick')show('driver');
    if(b.dataset.soon)toast(b.dataset.soon+' – coming in Phase 5');
    if(b.dataset.settings!=null)onSettings();
    if(b.dataset.back!=null)show(FLOW[Math.max(0,FLOW.indexOf(cur)-1)]);
    const step=b.dataset.prev?-1:b.dataset.next?1:0,what=b.dataset.prev||b.dataset.next;
    if(step&&what==='team'){teamIdx=(teamIdx+step+TEAMS.length)%TEAMS.length;showTeam()}
    if(step&&what==='track'){trackIdx=(trackIdx+step+TRACKS.length)%TRACKS.length;showTrack()}
    if(step&&(what==='d-helmet'||what==='d-suit')){const k=what==='d-helmet'?'helmet':'suit',i=COLOURS.indexOf(D[k]);
      D[k]=COLOURS[(i+step+COLOURS.length)%COLOURS.length];saveDrivers();paintDriver()}
    if(b.dataset.tyre){S.tyre=b.dataset.tyre;saveCfg();paintSetup()}
    if(b.dataset.cont!=null){
      if(cur==='track'){const T=TRACKS[trackIdx];if(T.soon)return;cfg.track=T.id;saveCfg();
        busy('Loading '+T.name+'…');try{await onStart(T.id)}finally{busy('')}}
      else show(FLOW[FLOW.indexOf(cur)+1])}});
  root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')e.target.blur()});
  function busy(t){const el=$('m-busy');el.textContent=t;el.classList.toggle('on',!!t)}

  return{
    open(name='main'){root.classList.add('on');show(name)},
    close(){root.classList.remove('on');cur=null;if(pv){pv.dispose();pv=null}releaseCars([cfg.team])},
    get isOpen(){return root.classList.contains('on')}
  };
}
