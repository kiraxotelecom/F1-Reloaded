// Front-end menus (Phase 4): main menu -> driver -> team -> track -> setup -> race.
// DOM screens in #menu; the main/driver/team screens share one 3D preview (ui/preview.js), disposed when the menus close.
import{WEATHER,LONG}from'../conditions.js';
import{padButtons}from'../input.js';
import{cfg,saveCfg,playerDriver,playerTeam,swapDriver,seatOf,RACE_LENS,raceLaps,AI_LEVELS,AI_AGGR}from'../state.js';
import{profile,levelOf}from'../rewards.js';
import{DRIVERS}from'../data/drivers.js';
import{TEAMS}from'../data/teams.js';
import{TRACKS,trackInfo,tod as timeOf}from'../data/tracks.js';
import{releaseCars}from'../cars.js';
import{createPreview}from'./preview.js';
import{rotateStart}from'../track/track.js';

const $=id=>document.getElementById(id);
const TYRES=[{id:'soft',n:'Soft',k:'S',c:'#ff2d2d',sets:2,grip:95,dur:40,d:'Maximum grip, wears fast.'},
  {id:'mid',n:'Medium',k:'M',c:'#ffd21f',sets:3,grip:82,dur:65,d:'Balanced grip and life. The safe choice.'},
  {id:'hard',n:'Hard',k:'H',c:'#f4f4f4',sets:2,grip:70,dur:90,d:'Lasts the longest, slow to warm up.'},
  {id:'inter',n:'Inter',k:'I',c:'#2bd14a',sets:4,grip:60,dur:70,d:'For a damp track or light rain.'},
  {id:'wet',n:'Wet',k:'W',c:'#2a8bff',sets:3,grip:45,dur:80,d:'Heavy rain only. Slow on a dry track.'}];
const cool=()=>cfg.weather==='heavy'?10:cfg.weather==='light'?7:0;   // rain cools the air (and the road, to near the air)
const SLIDERS=[{k:'wing',n:'Wings',min:1,max:11,lo:'Speed',hi:'Grip',f:v=>v},
  {k:'bb',n:'Brake bias',min:50,max:70,lo:'Rear',hi:'Front',f:v=>v+'%'},
  {k:'aero',n:'Aero balance',min:40,max:60,lo:'Rear',hi:'Front',f:v=>v+'%'}];
const SETUP_DEFAULT={wing:6,bb:56,aero:50};
const PRESETS=[{id:'bal',n:'Balanced',v:{wing:6,bb:56,aero:50}},{id:'df',n:'High downforce',v:{wing:10,bb:57,aero:52}},{id:'ld',n:'Low drag',v:{wing:2,bb:55,aero:48}}];
// own tyre drawing: rubber, compound band in --c, rim with spokes
const TYRE_SVG=`<svg class="tysvg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="#121316"/><circle cx="50" cy="50" r="47" fill="none" stroke="#2a2c31" stroke-width="2"/>
 <circle cx="50" cy="50" r="36" fill="none" stroke="var(--c)" stroke-width="5"/><circle cx="50" cy="50" r="27" fill="#1d1f24" stroke="#3a3d44" stroke-width="1.5"/>
 ${[0,1,2,3,4,5,6,7].map(i=>{const a=i*Math.PI/4;return`<line x1="${50+Math.cos(a)*9}" y1="${50+Math.sin(a)*9}" x2="${50+Math.cos(a)*25}" y2="${50+Math.sin(a)*25}" stroke="#4a4e57" stroke-width="3"/>`}).join('')}
 <circle cx="50" cy="50" r="8" fill="#2b2e35" stroke="var(--c)" stroke-width="1.5"/><path d="M14 30a40 40 0 0 1 22-18" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="3" stroke-linecap="round"/></svg>`;
// race cameras (cfg.cam 0..4); thumbnails are real in-game shots (assets/ui/cams/cam<n>.jpg, cockpit at low height)
const CAMS=[{n:'Chase'},{n:'Far chase'},{n:'T-cam'},{n:'Cockpit'}];   // the wheel cam is for replays / TV mode
const AIR={albert_park:22,suzuka:20,bahrain:28,silverstone:19,spa:17,hungaroring:29,zandvoort:20,monza:27,marina_bay:30,cota:26,yas_marina:27};
// circuit screen extras: official turn count, region (tabs), street circuit flag, one-line description (our own words)
const CIRCUIT={
  albert_park:{t:14,r:'asia',st:1,i:'Fast, flowing lakeside layout on temporary roads around Albert Park in Melbourne.'},
  suzuka:{t:18,r:'asia',i:'Figure-of-eight classic: the Esses demand rhythm and 130R rewards pure commitment.'},
  bahrain:{t:15,r:'me',i:'Desert circuit round the Sakhir tower: big stops, long straights and hard work for the rear tyres, by day or under the lights.'},
  silverstone:{t:18,r:'eu',i:'High-speed former airfield; Maggotts and Becketts is one of the fastest sequences of the year.'},
  spa:{t:19,r:'eu',i:'The longest lap of the year through the Ardennes: Eau Rouge, big climbs and changeable weather.'},
  hungaroring:{t:14,r:'eu',i:'Tight and twisty with few straights: overtaking is hard and track position is everything.'},
  zandvoort:{t:14,r:'eu',i:'Narrow rollercoaster through the seaside dunes, with steeply banked corners.'},
  monza:{t:11,r:'eu',i:'The Temple of Speed: low downforce, long straights and heavy braking into the chicanes.'},
  marina_bay:{t:19,r:'asia',st:1,i:'The night race on the streets of Singapore, under the big wheel: walls everywhere, heat and humidity.'},
  cota:{t:20,r:'am',i:'Steep uphill Turn 1 and a fast, sweeping first sector in Austin, Texas.'},
  yas_marina:{t:16,r:'me',i:'Season finale round the marina and under the hotel: two long straights and a slow last sector, by day or under the lights.'},
  nurburgring:{t:15,r:'eu',i:'Modern Grand Prix circuit in the Eifel hills: wide, cool and often wet.'},
  sepang:{t:15,r:'asia',i:'Wide and fast with two long straights, tropical heat and sudden rain.'}};
const REGIONS=[['all','All circuits'],['eu','Europe'],['am','Americas'],['asia','Asia & Pacific'],['me','Middle East'],['st','Street circuits']];
const inRegion=(t,r)=>r==='all'||(r==='st'?!!(CIRCUIT[t.id]||{}).st:(CIRCUIT[t.id]||{}).r===r);
// corners from the centreline: smoothed curvature over +-20 m; a corner = a run tighter than ~180 m radius that turns > 20 deg.
// Canvas y points south (z = -north), so a positive heading change is a right-hander. Flat-out share = radius > 280 m (estimate).
function analyse(d){const P=d.pts,n=P.length,step=d.length/n,W=4,h=new Float32Array(n),k=new Float32Array(n);
  for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n];h[i]=Math.atan2(b[1]-a[1],b[0]-a[0])}
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
  for(let i=0;i<n;i++)k[i]=wrap(h[(i+W)%n]-h[(i-W+n)%n])/(2*W*step);
  const sg=new Int8Array(n);let flat=0;for(let i=0;i<n;i++){sg[i]=Math.abs(k[i])>1/180?Math.sign(k[i]):0;if(Math.abs(k[i])<1/280)flat++}
  // pass 1: bridge short straight gaps (< 40 m) inside one corner (same direction on both sides)
  for(let i=0;i<n;i++)if(sg[i]&&!sg[(i+1)%n]){let g=1;while(g<9&&!sg[(i+g)%n])g++;if(g<9&&sg[(i+g)%n]===sg[i])for(let q=1;q<g;q++)sg[(i+q)%n]=sg[i]}
  // pass 2: cut runs of one direction, starting on a straight so no run is split by the lap wrap
  let st=0;while(st<n&&sg[st])st++;const turns=[];
  for(let j=0;j<n;){const i=(st+j)%n;if(!sg[i]){j++;continue}const s0=sg[i];let tot=0,pk=i,pv=0;
    while(j<n&&sg[(st+j)%n]===s0){const ii=(st+j)%n;tot+=k[ii]*step;if(Math.abs(k[ii])>pv){pv=Math.abs(k[ii]);pk=ii}j++}
    if(Math.abs(tot)>0.35)turns.push({i:pk,dir:s0})}
  turns.sort((a,b)=>a.i-b.i);
  return{turns,left:turns.filter(t=>t.dir<0).length,right:turns.filter(t=>t.dir>0).length,flat:Math.round(flat/n*100)}}
const ICON={
  quick:'<path d="M5 21V4h12l-2 4 2 4H5"/>',
  gp:'<path d="M8 4h8v4a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 12v4M8 20h8M10 16h4v4h-4z"/>',
  champ:'<path d="M3 20h18M5 20v-6h4v6M10 20V8h4v12M15 20v-8h4v8"/>',
  fp:'<circle cx="12" cy="13" r="7"/><path d="M12 13V9M10 3h4M12 3v3"/>',
  set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  mp:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 4.5"/>'};
const HINT=sw=>`<div class="mhint"><span><kbd class="key">Q</kbd><kbd class="key">E</kbd><kbd class="pad">LB</kbd><kbd class="pad">RB</kbd>${sw}</span><span><kbd class="key">←</kbd><kbd class="key">→</kbd><kbd class="pad">✥</kbd>Navigate</span><span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Select</span><span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd>Back</span><span class="ponly"><kbd class="pad">Start</kbd>Continue</span><span class="r">F1 Reloaded · fan-made prototype</span></div>`;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const svg=k=>`<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
const hd=(title,sub,right='<div class="me"></div>')=>`<div class="hd"><button class="back" data-back aria-label="Back"></button>
  <div class="ttl"><h1>${title}</h1><p>${sub}</p></div><div class="hr">${right}</div></div>`;
// real teams, or any driver in any car
const MIXB='<button class="mixb" data-mix></button>';
// main-menu entry: index, title, line shown when focused, optional tag (SOON / LOCKED)
const mi=(i,title,sub,attr,tag='',cls='')=>`<button class="mi ${cls}" style="--i:${i}" ${attr}><i>0${i+1}</i><b>${title}</b>${tag?`<em>${tag}</em>`:'<span></span>'}<small>${sub}</small></button>`;
const stat=(n,v)=>`<div class="st"><span>${n}</span><i><u style="width:${v}%"></u></i><b>${v}</b></div>`;
const logo=id=>`assets/ui/teams/${id}.jpg`; // cropped from the players' own team-grid image
const rating=v=>Math.round(60+(v-0.94)/0.06*39); // team pw/gr 0.94..1.00 -> 60..99

// driver badge (top right of every menu screen): helmet, number, name, then level and coins (rewards.js)
const meHTML=d=>`<i style="background:#${(+d.helmet).toString(16).padStart(6,'0')}"></i><div><b>#${d.num} ${esc(d.code)}</b><span>${esc(d.name)}</span></div><div class="mewal"><b>LV ${levelOf(profile.xp)}</b><span><em>●</em> ${profile.coins.toLocaleString()}</span></div>`;
export function initMenu({onStart,onSettings}){
  const root=$('menu');
  root.innerHTML=`
<section class="scr" id="m-main"><div class="mbg" id="pv-main"><div class="spin" id="h-load">Loading</div></div><div class="mscrim"></div>
 <header class="mtop"><div class="logo"><img class="mk" src="assets/ui/logo.jpg" alt="F1"><span>RELOADED</span></div>
  <div class="hr"><div class="me"></div><button class="gear" data-settings aria-label="Settings">${svg('set')}</button></div></header>
 <nav class="mnav" aria-label="Main menu"><div class="mlbl">Race hub</div>
  ${mi(0,'Quick Race',`${cfg.raceLen||5}% race distance · pick your driver, car and circuit`,'data-go="quick"')}
  ${mi(1,'Career','Sign with a team and build your legacy','data-soon="Career"','Soon')}
  ${mi(2,'Grand Prix','Practice, qualifying and race on one circuit','data-soon="Grand Prix"','Soon')}
  ${mi(3,'Championship','A full season, points and standings','data-soon="Championship"','Soon')}
  ${mi(4,'Free Practice','Unlimited laps to learn the track','data-soon="Free Practice"','Soon')}
  ${mi(5,'2-Player','Split-screen racing comes later','data-locked','Locked','off')}
  ${mi(6,'Settings','Controls, camera, graphics and assists','data-settings')}
 </nav>
 <button class="mcont" data-now id="h-cont"><i class="tc"></i><img id="h-logo" alt=""><div class="cx"><span>Continue</span><b id="h-what"></b><small id="h-sub"></small></div><div class="go">Race now</div></button>
 <div class="mcap" id="h-cap"></div>
 <div class="mhint"><span><kbd class="key">↑</kbd><kbd class="key">↓</kbd><kbd class="pad">✥</kbd>Navigate</span><span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Select</span><span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd>Back</span>
  <span class="r">F1 Reloaded · fan-made prototype</span></div>
 <div class="toast" id="m-toast"></div></section>
<section class="scr fs" id="m-driver"><div class="mbg" id="pv-driver"></div><div class="mscrim"></div>
 <div class="shd">${hd('Driver selection','Quick race // <b>Select your driver</b> // 2026 grid <em id="d-count"></em>'+MIXB)}</div>
 <aside class="gpanel" id="d-info"></aside>
 <div class="sft"><div class="strip" id="d-strip"></div><button class="bigc" data-cont>Continue ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Confirm</small></button></div>
 ${HINT('Switch driver')}</section>
<section class="scr fs" id="m-team"><div class="mbg" id="pv-car"><div class="spin" id="t-load">Loading car</div></div><div class="mscrim"></div>
 <div class="shd">${hd('Team selection','Quick race // <b>Choose your car</b> // 2026 grid <em id="t-count"></em>'+MIXB)}</div>
 <aside class="gpanel" id="t-info"></aside>
 <div class="rot"><i></i>Drag to rotate · scroll to zoom</div>
 <div class="sft"><div class="strip" id="t-strip"></div><button class="bigc" data-cont>Continue ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Confirm</small></button></div>
 ${HINT('Switch team')}</section>
<section class="scr fs" id="m-track"><div class="mbg kbg"><div class="kphoto" id="k-ph0"></div><div class="kphoto" id="k-ph1"></div><div class="kwm" id="k-wm"></div></div><div class="mscrim"></div>
 <div class="shd">${hd('Circuit selection','Quick race // <b>Select track</b> // 2026 calendar <em id="k-count"></em>')}</div>
 <aside class="gpanel" id="k-info"></aside>
 <div class="kcfg" id="k-cfg"></div>
 <div class="ktabs" id="k-tabs"><kbd class="key">Z</kbd><kbd class="pad">LT</kbd>${REGIONS.map(([id,n])=>`<button data-reg="${id}"${id==='all'?' class="on"':''}>${n}</button>`).join('')}<kbd class="key">C</kbd><kbd class="pad">RT</kbd></div>
 <button class="krand" data-rand title="Pick the weather and the time of day by chance"><i>⚄</i>Random weather &amp; time</button>
 <div class="kmap"><canvas id="k-map"></canvas></div>
 <div class="kelev"><canvas id="k-elev"></canvas><span id="k-elev-l"></span></div>
 <div class="sft"><div class="strip" id="k-strip"></div><button class="bigc" data-cont id="k-go">Continue ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Confirm</small></button></div>
 ${HINT('Switch circuit')}</section>
<section class="scr fs" id="m-setup"><div class="mbg" id="pv-setup"><div class="spin" id="s-load">Loading car</div></div><div class="mscrim"></div>
 <div class="shd">${hd('Race setup','Quick race // <b>Tyres, camera &amp; car setup</b> <em id="s-where"></em>')}</div>
 <div class="sp-left"><section class="gpanel sp-ty"><div class="sph"><h3>Tyres</h3><span>Choose your starting compound · Q / E</span></div>
  <div class="tyres2">${TYRES.map(t=>`<button class="ty2" data-tyre="${t.id}" style="--c:${t.c}">${TYRE_SVG}<b>${t.n}</b><small>${t.k==='I'?'Intermediate':t.k==='W'?'Full wet':'Slick'} · ×${t.sets}</small></button>`).join('')}</div>
  <div class="tydet" id="s-tdesc"></div></section>
 <section class="gpanel sp-race"><div class="sph"><h3>Race</h3><span>Length, field, rivals and weather</span></div><div class="rsets" id="s-race"></div></section></div>
 <div class="sp-row"><section class="gpanel sp-cam"><div class="sph"><h3>Camera</h3><span>Your race view</span></div>
   <div class="cams">${CAMS.map((c,i)=>`<button class="cam" data-cam="${i}"><img src="assets/ui/cams/cam${i}.jpg${i===2?'?v=2':''}" alt="" loading="lazy" decoding="async"><b>${c.n}</b></button>`).join('')}</div></section>
  <section class="gpanel sp-car"><div class="sph"><h3>Car setup</h3><span>Preset</span><div class="presets">${PRESETS.map(p=>`<button data-preset="${p.id}">${p.n}</button>`).join('')}<button data-preset="custom" tabindex="-1">Custom</button></div></div>
   <div class="spbody"><div class="sls">${SLIDERS.map(s=>`<label class="sl2"><span>${s.n}<i>${s.lo} ↔ ${s.hi}</i></span><input type="range" id="s-${s.k}" min="${s.min}" max="${s.max}" step="1"><em id="s-${s.k}v"></em></label>`).join('')}</div>
    <div class="spbp"><div class="ctop"><img id="s-top" alt=""></div><small>Setup is saved · handling effects come in a later update</small></div></div></section></div>
 <div class="scond"><div class="sc-c" id="s-cond"></div><div class="sc-tip" id="s-tip"></div>
  <button class="gbtn sres" data-reset>Reset</button><button class="bigc" data-cont>Start race ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Lights out</small></button></div>
 ${HINT('Switch tyre')}</section>
<div class="busy" id="m-busy"></div>`;

  const S=cfg.setup;
  const drv=()=>playerDriver();
  let cur=null,pv=null,toastT=0,mapTok=0;
  const teamIdx=()=>Math.max(0,TEAMS.findIndex(t=>t.id===playerTeam()));
  let trackIdx=Math.max(0,TRACKS.findIndex(t=>t.id===cfg.track&&!t.soon));
  const FLOW=['main','driver','team','track','setup'];
  const preview=()=>pv||(pv=createPreview());
  const team=()=>TEAMS[teamIdx()];

  function show(name){
    if(pv)pv.pause();
    root.querySelectorAll('.scr').forEach(s=>s.classList.toggle('on',s.id==='m-'+name));cur=name;
    const P=drv();root.querySelectorAll('.me').forEach(el=>el.innerHTML=meHTML(P));
    if(name==='main'){const t=trackInfo(cfg.track),T=team(),[first,...rest]=P.name.split(' ');
      $('h-what').textContent=t?t.name:T.name;$('h-sub').textContent=`${T.name} ${T.car} · ${t?raceLaps(t):''} laps · ${t?t.country:''}`;$('h-logo').src=logo(T.id);
      $('h-cont').style.setProperty('--tc',T.color);
      const cap=$('h-cap');cap.style.setProperty('--tc',T.color);cap.innerHTML=`<span>${esc(first)}</span><b><em>${P.num}</em>${esc(rest.join(' '))}</b><small>${esc(T.name)} · ${esc(T.car)}</small>`;
      cap.style.animation='none';cap.offsetWidth;cap.style.animation='';
      preview().colours({helmet:hex(P.helmet),color:T.color,accent:T.accent,team:T.id,code:P.code});showCar('pv-main','h-load','hero');
      requestAnimationFrame(()=>focusFirst())}
    else requestAnimationFrame(()=>{const s=root.querySelector('.scr.on .sel')||root.querySelector('.scr.on [data-cont]');if(s&&document.activeElement===document.body)s.focus({preventScroll:true})});
    if(name==='driver'){paintDriver(true)}
    if(name==='team'){paintTeam();showCar('pv-car','t-load','team')}
    if(name==='track')showTrack(true);
    if(name==='setup'){paintSetup();showCar('pv-setup','s-load','setup')}
  }
  function showCar(host,load,view){const T=team();$(load).style.display='block';
    if(view==='team'||view==='setup'){const P=drv();preview().colours({helmet:hex(P.helmet),color:T.color,accent:T.accent,team:T.id,num:P.num,code:P.code})}
    const P=drv();preview().showCar($(host),T.id,{helmet:P.helmet,suit:T.color,code:P.code,arms:true},ok=>{if(team()===T)$(load).style.display=ok?'none':'block'},view)}
  // driver
  // driver: pick a real 2026 grid driver (custom drivers come with multiplayer); the team follows the driver
  const hex=c=>'#'+(+c).toString(16).padStart(6,'0');
  const r100=v=>Math.round(Math.max(40,Math.min(99,v)));
  $('d-strip').innerHTML=DRIVERS.map(d=>{const T=TEAMS.find(t=>t.id===d.team);const sur=d.name.split(' ').slice(1).join(' ');
    return`<button class="dc" data-drv="${d.code}" data-n="${d.num}" style="--tc:${T.color};--i:${DRIVERS.indexOf(d)}"><em>${d.num}</em><div><b>${esc(sur)}</b><small>${esc(T.name)}</small></div></button>`}).join('');
  // radar: 4 axes (pace, racecraft, consistency, car), drawn as SVG; the polygon morphs between drivers (CSS transition on points isn't
  // supported, so the values ease in JS)
  // radar: N axes drawn as SVG (id = which radar); the polygon eases between values in JS
  const radars={};
  function radarSVG(id,ax){const n=ax.length,pt=(i,r)=>{const a=-Math.PI/2+i*2*Math.PI/n;return[100+Math.cos(a)*r,75+Math.sin(a)*r]};
    const ring=k=>ax.map((_,i)=>pt(i,60*k).join(',')).join(' ');
    return`<svg viewBox="0 0 200 150">${[1,.75,.5,.25].map(k=>`<polygon points="${ring(k)}" fill="none" stroke="rgba(255,255,255,${k===1?.25:.1})"/>`).join('')}
      ${ax.map((_,i)=>`<line x1="100" y1="75" x2="${pt(i,60)[0]}" y2="${pt(i,60)[1]}" stroke="rgba(255,255,255,.1)"/>`).join('')}
      <polygon id="${id}-poly" fill="rgba(225,6,0,.28)" stroke="#ff3b2a" stroke-width="2" style="filter:drop-shadow(0 0 6px rgba(255,40,20,.8))"/><g id="${id}-dots"></g>
      ${ax.map((t,i)=>{const[x,y]=pt(i,76);return`<text x="${x}" y="${y+4}" text-anchor="middle">${t}</text>`}).join('')}</svg>`}
  function radarTo(id,vals){const R=radars[id]||(radars[id]={now:vals.map(()=>0),raf:0});cancelAnimationFrame(R.raf);const from=R.now.slice(),t0=performance.now(),n=vals.length;
    const step=now=>{const k=Math.min(1,(now-t0)/500),e=1-Math.pow(1-k,3);R.now=from.map((f,i)=>f+(vals[i]-f)*e);
      const pts=R.now.map((v,i)=>{const a=-Math.PI/2+i*2*Math.PI/n,r=60*Math.max(0,(v-40)/59);return[100+Math.cos(a)*r,75+Math.sin(a)*r]});
      const p=$(id+'-poly');if(!p)return;p.setAttribute('points',pts.map(q=>q.join(',')).join(' '));
      $(id+'-dots').innerHTML=pts.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="#fff" style="filter:drop-shadow(0 0 4px #ff3b2a)"/>`).join('');
      if(k<1)R.raf=requestAnimationFrame(step)};R.raf=requestAnimationFrame(step)}
  // numbers count up when the driver changes
  function countUp(root){root.querySelectorAll('[data-to]').forEach(el=>{const to=+el.dataset.to,from=+(el.dataset.from||0),t0=performance.now();
    const step=now=>{const k=Math.min(1,(now-t0)/550),e=1-Math.pow(1-k,3);el.textContent=Math.round(from+(to-from)*e);if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)})}
  let lastStats=null;
  function paintDriver(load){paintMix();const d=drv(),T=team(),[first,...rest]=d.name.split(' ');
    const pace=r100(60+(d.skill-0.9)/0.1*39),craft=r100(60+d.aggr*39),cons=r100(60+d.cons*39),car=Math.round((rating(T.pw)+rating(T.gr))/2),ovr=Math.round((pace*2+craft+cons)/4);
    const prev=lastStats||{pace:0,craft:0,cons:0,car:0,ovr:0};lastStats={pace,craft,cons,car,ovr};
    const bar=(n,k,v)=>`<div class="gbar"><span>${n}</span><b data-to="${v}" data-from="${prev[k]}">${prev[k]}</b><i><u style="width:${prev[k]}%" data-w="${v}"></u></i></div>`;
    const idx=DRIVERS.findIndex(x=>x.code===d.code);
    $('d-count').textContent=`${String(idx+1).padStart(2,'0')} / ${DRIVERS.length}`;
    $('d-info').innerHTML=`<div class="gname"><span>${esc(first)}</span><b>${esc(rest.join(' '))}</b></div>
      <div class="gteam"><img src="${logo(T.id)}" alt=""><div><b>#${d.num}</b> · ${esc(T.name)}</div></div><div class="gsep"></div>
      <div class="grow"><div class="govr"><b data-to="${ovr}" data-from="${prev.ovr}">${prev.ovr}</b><span>OVR</span><small>Driver rating</small></div><div class="gradar">${radarSVG('d-r',['PAC','RAC','CON','CAR'])}</div></div>
      <div class="gsep"></div><div class="gbars">${bar('Pace','pace',pace)}${bar('Racecraft','craft',craft)}${bar('Consistency','cons',cons)}${bar('Car','car',car)}</div>
      <div class="gsep"></div><div class="gfoot"><span><i style="background:${T.color}"></i>${esc(T.name)}</span><span>${esc(T.car)}</span><span>#${d.num} · ${esc(d.code)}</span><span>2026 grid</span></div>`;
    const info=$('d-info');info.style.animation='none';info.offsetWidth;info.style.animation='';
    requestAnimationFrame(()=>{info.querySelectorAll('[data-w]').forEach(u=>u.style.width=u.dataset.w+'%');countUp(info)});
    radarTo('d-r',[pace,craft,cons,car]);
    root.querySelectorAll('[data-drv]').forEach(b=>b.classList.toggle('sel',b.dataset.drv===d.code));
    const sb=root.querySelector(`[data-drv="${d.code}"]`);sb&&sb.scrollIntoView({inline:'center',block:'nearest'});
    root.querySelectorAll('.me').forEach(el=>el.innerHTML=meHTML(d));
    const c={helmet:hex(d.helmet),color:T.color,accent:T.accent,team:T.id,num:d.num,code:d.code};if(load)preview().showDriver($('pv-driver'),c);else pv&&pv.colours(c)}
  function selectDriver(code){if(code===cfg.driver)return;cfg.driver=code;if(!cfg.mix)cfg.team=DRIVERS.find(d=>d.code===code).team;saveCfg();paintDriver(false)}
  function cycleDriver(k){const i=DRIVERS.findIndex(x=>x.code===cfg.driver),n=DRIVERS[(i+k+DRIVERS.length)%DRIVERS.length];
    selectDriver(n.code);const b=root.querySelector(`[data-drv="${n.code}"]`);b&&b.focus({preventScroll:true})}
  // live preview: keyboard / gamepad focus on a driver card selects it after a short settle (holding an arrow skims through)
  let focusT=0;const previewFocus=b=>{if(!b)return;clearTimeout(focusT);
    if(b.dataset.drv&&cur==='driver')focusT=setTimeout(()=>selectDriver(b.dataset.drv),140);
    else if(b.dataset.team&&cur==='team')focusT=setTimeout(()=>selectTeam(b.dataset.team),320);   // car GLBs load: wait for the skim to settle
    else if(b.dataset.tk!=null&&cur==='track')focusT=setTimeout(()=>selectTrack(+b.dataset.tk),200)};
  root.addEventListener('focusin',e=>previewFocus(e.target.closest('[data-drv],[data-team],[data-tk]')));
  // team
  $('t-strip').innerHTML=TEAMS.map((t,i)=>`<button class="dc tcd" data-team="${t.id}" style="--tc:${t.color};--i:${i}" aria-label="${esc(t.name)}"><img src="${logo(t.id)}" alt="" loading="lazy" decoding="async"><div><b>${esc(t.name)}</b><small>${esc(t.car.replace(/ \(.*\)/,''))}</small></div></button>`).join('');
  let lastTeam=null;
  function paintTeam(){paintMix();const T=team(),pw=rating(T.pw),gr=rating(T.gr),ds=DRIVERS.filter(d=>seatOf(d)===T.id);
    const pace=Math.round(ds.reduce((a,d)=>a+r100(60+(d.skill-0.9)/0.1*39),0)/Math.max(1,ds.length)),ovr=Math.round((pw+gr)/2);
    const prev=lastTeam||{pw:0,gr:0,pace:0,ovr:0};lastTeam={pw,gr,pace,ovr};
    const bar=(n,k,v)=>`<div class="gbar"><span>${n}</span><b data-to="${v}" data-from="${prev[k]}">${prev[k]}</b><i><u style="width:${prev[k]}%" data-w="${v}"></u></i></div>`;
    const idx=TEAMS.indexOf(T);$('t-count').textContent=`${String(idx+1).padStart(2,'0')} / ${TEAMS.length}`;
    $('t-info').innerHTML=`<img class="glogo" src="${logo(T.id)}" alt=""><div class="gname"><span>2026 challenger</span><b>${esc(T.name)}</b></div>
      <div class="gteam"><div><b>${esc(T.car.replace(/ \(.*\)/,''))}</b>${/\(/.test(T.car)?` <small>${esc(T.car.match(/\((.*)\)/)[1])}</small>`:''}</div></div><div class="gsep"></div>
      <div class="grow"><div class="govr"><b data-to="${ovr}" data-from="${prev.ovr}">${prev.ovr}</b><span>OVR</span><small>Car rating</small></div><div class="gradar">${radarSVG('t-r',['PWR','GRP','DRV'])}</div></div>
      <div class="gsep"></div><div class="gbars">${bar('Power','pw',pw)}${bar('Grip','gr',gr)}${bar('Driver pace','pace',pace)}</div>
      <div class="gsep"></div><div class="glineup">${ds.map(d=>`<div><em style="--hc:${hex(d.helmet)}">${d.num}</em><span>${esc(d.name.split(' ')[0])}<b>${esc(d.name.split(' ').slice(1).join(' '))}</b></span></div>`).join('')}</div>
      <div class="gsep"></div><div class="gblue"><div><span>Chassis</span><b>${esc(T.car.replace(/ \(.*\)/,''))}</b><span>Livery</span><p><i style="background:${T.color}"></i><i style="background:${T.accent}"></i></p></div><div class="ctop"><img src="assets/ui/cars_top/${T.id}.png" alt=""></div></div>`;
    const info=$('t-info');info.style.animation='none';info.offsetWidth;info.style.animation='';
    requestAnimationFrame(()=>{info.querySelectorAll('[data-w]').forEach(u=>u.style.width=u.dataset.w+'%');countUp(info)});
    radarTo('t-r',[pw,gr,pace]);
    root.querySelectorAll('[data-team]').forEach(b=>b.classList.toggle('sel',b.dataset.team===T.id));
    const s=root.querySelector(`[data-team="${T.id}"]`);s&&s.scrollIntoView({inline:'center',block:'nearest'})}
  // the switch on both screens, with who changes seats
  function paintMix(){const s=swapDriver(),sn=d=>esc(d.name.split(' ').slice(1).join(' '));root.querySelectorAll('[data-mix]').forEach(b=>{b.classList.toggle('on',!!cfg.mix);
    b.innerHTML=`<b>Real teams</b><b>Mix</b><span>${!cfg.mix?'Drivers race for their own team':s?`${sn(drv())} swaps seats with ${sn(s)}`:'Any driver in any car'}</span>`})}
  root.querySelectorAll('[data-mix]').forEach(b=>b.onclick=()=>{cfg.mix=!cfg.mix;cfg.team=drv().team;saveCfg();if(cur==='team'){paintTeam();showCar('pv-car','t-load','team')}else paintDriver(false)});
  function selectTeam(id){if(id===playerTeam())return;cfg.team=id;if(!cfg.mix&&drv().team!==id)cfg.driver=DRIVERS.find(d=>d.team===id).code;saveCfg();paintTeam();showCar('pv-car','t-load','team')}
  function cycleTeam(k){const i=TEAMS.findIndex(t=>t.id===cfg.team),n=TEAMS[(i+k+TEAMS.length)%TEAMS.length];selectTeam(n.id);
    const b=root.querySelector(`[data-team="${n.id}"]`);b&&b.focus({preventScroll:true})}
  // track
  const maps=new Map();
  const mapData=id=>maps.get(id)||(maps.set(id,fetch(new URL(`../track/data/${trackInfo(id)?.data||id}.json`,import.meta.url)).then(r=>r.ok?r.json():null).then(d=>rotateStart(d,trackInfo(id)?.startAt)).then(d=>d&&{pts:d.pts,length:d.length,elev:d.elev,model:!!d.model}).catch(()=>null)),maps.get(id));
  // draw a centreline into a canvas (fit with padding); sectors = colour S1/S2/S3 with a glow
  function drawMap(c,d,{pad=8,lw=2,sectors=null,glow=false}={}){
    const dpr=Math.min(devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight,x=c.getContext('2d');if(!w||!h)return;
    c.width=w*dpr;c.height=h*dpr;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);if(!d)return;
    let a=1/0,b=1/0,A=-1/0,B=-1/0;for(const[px,py]of d.pts){a=Math.min(a,px);b=Math.min(b,py);A=Math.max(A,px);B=Math.max(B,py)}
    const s=Math.min((w-2*pad)/(A-a),(h-2*pad)/(B-b)),ox=(w-(A-a)*s)/2,oy=(h-(B-b)*s)/2,X=p=>ox+(p[0]-a)*s,Y=p=>oy+(p[1]-b)*s,n=d.pts.length;
    x.lineJoin=x.lineCap='round';
    const path=(i0,i1)=>{x.beginPath();for(let i=i0;i<=i1;i++){const p=d.pts[i%n];i===i0?x.moveTo(X(p),Y(p)):x.lineTo(X(p),Y(p))}};
    if(!sectors){path(0,n);x.strokeStyle='#e8e8ec';x.lineWidth=lw;x.stroke();return}
    path(0,n);x.strokeStyle='#000';x.lineWidth=lw+5;x.stroke();
    const cut=[0,Math.round(sectors[0]*n),Math.round(sectors[1]*n),n],col=['#ff3b3b','#38b6ff','#ffd21f'];
    for(let k=0;k<3;k++){path(cut[k],cut[k+1]);x.strokeStyle=col[k];x.lineWidth=lw;if(glow){x.shadowColor=col[k];x.shadowBlur=12}x.stroke();x.shadowBlur=0}
    const p0=d.pts[0],p1=d.pts[3];x.save();x.translate(X(p0),Y(p0));x.rotate(Math.atan2(Y(p1)-Y(p0),X(p1)-X(p0)));
    for(let i=0;i<4;i++){x.fillStyle=i%2?'#000':'#fff';x.fillRect(-3,-10+i*5,6,5)}x.restore()}
  function buildTrackStrip(){$('k-strip').innerHTML=TRACKS.map((t,i)=>`<button class="dc kcd${t.soon?' soon':''}" data-tk="${i}" style="--tc:#2c313c;--i:${i}"${t.soon?' data-soonk':''}><canvas></canvas><div><em class="rnd">Round ${String(i+1).padStart(2,'0')}</em><b>${t.flag} ${esc(t.name.replace('Circuit of the Americas','COTA'))}</b><small id="k-len-${t.id}">${t.soon?'Coming soon':'&nbsp;'}</small></div></button>`).join('');
    TRACKS.forEach((t,i)=>{if(t.soon)return;mapData(t.id).then(d=>{const b=root.querySelector(`[data-tk="${i}"]`);if(!b||!d)return;drawMap(b.querySelector('canvas'),d,{pad:4,lw:1.8});$('k-len-'+t.id).textContent=(d.length/1000).toFixed(3)+' km'})})}
  let stripBuilt=false;
  // ---- circuit hero: neon sector map that draws itself in, a car dot lapping it (with trail), sector + start markers, and an
  // elevation profile with a synced cursor. One rAF loop while the circuit screen is open; the finished map is cached to a canvas.
  const SEC=['#ff3b3b','#38b6ff','#ffd21f'];let K=null,kRaf=0;
  function kSetup(d,T){const c=$('k-map'),e=$('k-elev'),dpr=Math.min(devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight,ew=e.clientWidth,eh=e.clientHeight;if(!w||!h)return;
    c.width=w*dpr;c.height=h*dpr;e.width=ew*dpr;e.height=eh*dpr;
    // rotate the layout to the angle that fills the box best (like a broadcast track map)
    const pad=44;let best=null;
    for(let deg=0;deg<180;deg+=6){const r=deg*Math.PI/180,c0=Math.cos(r),s0=Math.sin(r);let a=1/0,b=1/0,A=-1/0,B=-1/0;
      for(const[px,py]of d.pts){const x=px*c0-py*s0,y=px*s0+py*c0;if(x<a)a=x;if(y<b)b=y;if(x>A)A=x;if(y>B)B=y}
      const sc=Math.min((w-2*pad)/(A-a),(h-2*pad)/(B-b));if(!best||sc>best.sc*1.03)best={sc,c0,s0,a,b,A,B}}
    const{sc,c0,s0,a,b,A,B}=best,ox=(w-(A-a)*sc)/2,oy=(h-(B-b)*sc)/2,n=d.pts.length;
    const P=d.pts.map(([px,py])=>[ox+(px*c0-py*s0-a)*sc,oy+(px*s0+py*c0-b)*sc]),cut=[0,Math.round(T.sectors[0]*n),Math.round(T.sectors[1]*n),n];
    K={d,T,P,n,cut,w,h,ew,eh,dpr,t0:performance.now(),base:null,ebase:null,lap:Math.max(9,d.length/520)};
    if(!kRaf)kRaf=requestAnimationFrame(kFrame)}
  function kPath(x,P,i0,i1){x.beginPath();for(let i=i0;i<=i1;i++){const p=P[i%P.length];i===i0?x.moveTo(p[0],p[1]):x.lineTo(p[0],p[1])}}
  function kDrawMap(x,k){const{P,n,cut,w,h}=K;x.clearRect(0,0,w,h);x.lineJoin=x.lineCap='round';
    kPath(x,P,0,n);x.strokeStyle='rgba(255,255,255,.07)';x.lineWidth=18;x.stroke();x.strokeStyle='rgba(0,0,0,.85)';x.lineWidth=9;x.stroke();
    const upto=Math.floor(n*k);
    for(let s=0;s<3;s++){const i1=Math.min(cut[s+1],upto);if(i1<=cut[s])continue;kPath(x,P,cut[s],i1);
      x.strokeStyle=SEC[s];x.shadowColor=SEC[s];x.shadowBlur=22;x.lineWidth=5;x.stroke();x.shadowBlur=0;x.lineWidth=1.6;x.strokeStyle='rgba(255,255,255,.85)';x.stroke()}
    if(k<1)return;
    // corner apex markers (detected from the centreline; unnumbered, the official numbering differs here and there)
    const an=K.d.an||(K.d.an=analyse(K.d));for(const t of an.turns){const p=P[t.i],q=P[(t.i+2)%n],ang=Math.atan2(q[1]-p[1],q[0]-p[0])-t.dir*Math.PI/2,ox=Math.cos(ang)*14,oy=Math.sin(ang)*14;
      x.fillStyle='rgba(255,255,255,.9)';x.beginPath();x.arc(p[0]+ox,p[1]+oy,2.6,0,7);x.fill();x.strokeStyle='rgba(255,255,255,.25)';x.lineWidth=1;x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(p[0]+ox,p[1]+oy);x.stroke()}
    // sector boundaries + labels, start/finish chequer
    for(let s=0;s<3;s++){const i=cut[s]%n,p=P[i],q=P[(i+3)%n],ang=Math.atan2(q[1]-p[1],q[0]-p[0]);x.save();x.translate(p[0],p[1]);x.rotate(ang);
      if(s===0){for(let j=0;j<6;j++){x.fillStyle=j%2?'#000':'#fff';x.fillRect(-4,-15+j*5,8,5)}}else{x.fillStyle=SEC[s];x.fillRect(-2,-13,4,26)}x.restore();
      const lx=p[0]+Math.cos(ang-Math.PI/2)*30,ly=p[1]+Math.sin(ang-Math.PI/2)*30;
      x.font='800 13px -apple-system,Segoe UI,Arial';x.textAlign='center';x.textBaseline='middle';x.fillStyle='rgba(8,9,12,.85)';x.beginPath();x.roundRect(lx-17,ly-11,34,22,4);x.fill();
      x.strokeStyle=SEC[s];x.lineWidth=1.5;x.stroke();x.fillStyle='#fff';x.fillText('S'+(s+1),lx,ly+1)}}
  function kDrawElev(x){const{d,n,cut,ew,eh}=K,el=d.elev;x.clearRect(0,0,ew,eh);if(!el||!el.length)return;
    let lo=1/0,hi=-1/0;for(const v of el){lo=Math.min(lo,v);hi=Math.max(hi,v)}const rg=Math.max(4,hi-lo),X=i=>i/(n-1)*ew,Y=v=>eh-8-(v-lo)/rg*(eh-22);
    const gr=x.createLinearGradient(0,0,0,eh);gr.addColorStop(0,'rgba(225,6,0,.35)');gr.addColorStop(1,'rgba(225,6,0,0)');
    x.beginPath();x.moveTo(0,eh);for(let i=0;i<n;i++)x.lineTo(X(i),Y(el[i]));x.lineTo(ew,eh);x.closePath();x.fillStyle=gr;x.fill();
    for(let s=0;s<3;s++){x.beginPath();for(let i=cut[s];i<Math.min(n,cut[s+1]+1);i++){i===cut[s]?x.moveTo(X(i),Y(el[i])):x.lineTo(X(i),Y(el[i]))}x.strokeStyle=SEC[s];x.lineWidth=2;x.shadowColor=SEC[s];x.shadowBlur=8;x.stroke();x.shadowBlur=0}
    $('k-elev-l').textContent=`Elevation · ${Math.round(hi-lo)} m change`;K.Y=Y;K.X=X}
  function kFrame(now){kRaf=cur==='track'&&K?requestAnimationFrame(kFrame):0;if(!K)return;const c=$('k-map'),x=c.getContext('2d'),e=$('k-elev'),y=e.getContext('2d');
    x.setTransform(K.dpr,0,0,K.dpr,0,0);y.setTransform(K.dpr,0,0,K.dpr,0,0);
    const k=Math.min(1,(now-K.t0)/1100),ek=1-Math.pow(1-k,3);
    if(k<1){kDrawMap(x,ek);kDrawElev(y);return}
    if(!K.base){kDrawMap(x,1);K.base=document.createElement('canvas');K.base.width=c.width;K.base.height=c.height;K.base.getContext('2d').drawImage(c,0,0);
      kDrawElev(y);K.ebase=document.createElement('canvas');K.ebase.width=e.width;K.ebase.height=e.height;K.ebase.getContext('2d').drawImage(e,0,0)}
    x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,c.width,c.height);x.drawImage(K.base,0,0);y.setTransform(1,0,0,1,0,0);y.clearRect(0,0,e.width,e.height);y.drawImage(K.ebase,0,0);
    x.setTransform(K.dpr,0,0,K.dpr,0,0);y.setTransform(K.dpr,0,0,K.dpr,0,0);
    // car dot: one lap every K.lap seconds, with a fading trail
    const f=((now-K.t0)/1000/K.lap)%1,i=Math.floor(f*K.n),P=K.P;
    for(let t=1;t<40;t++){const a=P[(i-t+K.n)%K.n],b=P[(i-t+1+K.n)%K.n];x.strokeStyle=`rgba(255,255,255,${(1-t/40)*0.8})`;x.lineWidth=4*(1-t/40)+1;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke()}
    const p=P[i],g=x.createRadialGradient(p[0],p[1],0,p[0],p[1],16);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.3,'rgba(255,80,60,.8)');g.addColorStop(1,'rgba(255,40,20,0)');
    x.fillStyle=g;x.beginPath();x.arc(p[0],p[1],16,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(p[0],p[1],4,0,7);x.fill();
    if(K.Y&&K.d.elev){const ex=K.X(i),ey=K.Y(K.d.elev[i]);y.strokeStyle='rgba(255,255,255,.5)';y.lineWidth=1;y.beginPath();y.moveTo(ex,0);y.lineTo(ex,K.eh);y.stroke();
      y.fillStyle='#fff';y.shadowColor='#ff3b2a';y.shadowBlur=10;y.beginPath();y.arc(ex,ey,4,0,7);y.fill();y.shadowBlur=0}}
  async function showTrack(scroll){if(!stripBuilt){stripBuilt=true;buildTrackStrip()}
    const T=TRACKS[trackIdx],my=++mapTok,e=T.env,rnd=!!(T.times&&cfg.todRnd),air=(AIR[T.id]??24)-cool(),tod=e.label||(e.night?'Night':e.sun[1]<12?'Sunset':e.sun[1]>45?'Midday':'Afternoon'),trk=air+(cool()?2:e.sun[1]>20?12:4);
    root.querySelectorAll('[data-tk]').forEach(b=>b.classList.toggle('sel',+b.dataset.tk===trackIdx));
    if(scroll){const s=root.querySelector(`[data-tk="${trackIdx}"]`);s&&s.scrollIntoView({inline:'center',block:'nearest'})}
    $('k-go').disabled=!!T.soon;$('k-count').textContent=`${String(trackIdx+1).padStart(2,'0')} / ${TRACKS.length}`;$('k-wm').textContent=T.country;
    const C=CIRCUIT[T.id]||{};let an=null;
    const info=d=>{an=d?(d.an||(d.an=analyse(d))):null;const len=d?d.length:0,el=d&&d.elev?Math.round(Math.max(...d.elev)-Math.min(...d.elev)):null,sl=[T.sectors[0],T.sectors[1]-T.sectors[0],1-T.sectors[1]];
      return`<div class="gname"><span>Round ${String(trackIdx+1).padStart(2,'0')} · ${esc(T.country)}</span><b>${esc(T.name)}</b></div>
      <div class="gteam"><span style="font-size:calc(30*var(--u))">${T.flag}</span><div><b>${esc(T.country)}</b> · 2026 calendar</div></div><div class="gsep"></div>
      <div class="kstats"><div><span>Length</span><b>${len?(len/1000).toFixed(3):'–'}<small> km</small></b></div><div><span>Grand Prix</span><b>${T.laps}<small> laps</small></b></div>
       <div><span>Race distance</span><b>${len?(len*T.laps/1000).toFixed(1):'–'}<small> km</small></b></div><div><span>This race</span><b>${raceLaps(T)}<small> laps</small></b></div>
       <div><span>Elevation</span><b>${el!=null?el:'–'}<small> m</small></b></div><div><span>Turns</span><b>${C.t||'–'}</b></div>
       <div><span>Flat-out (est.)</span><b>${an?an.flat:'–'}<small> %</small></b></div><div><span>Type</span><b>${C.st?'Street':'Permanent'}</b></div><div><span>Session</span><b>${rnd?'Random':tod}</b></div></div>
      <div class="gsep"></div><div class="ksec">${sl.map((f,i)=>`<div style="--sc:${SEC[i]};flex:${f}"><i></i><span>S${i+1}</span><b>${len?(f*len/1000).toFixed(2)+' km':''}</b></div>`).join('')}</div>
      ${C.i?`<p class="kinfo">${esc(C.i)}</p>`:''}${T.soon?'<div class="soon">Coming soon</div>':''}`};
    $('k-info').innerHTML=info(null);
    $('k-cfg').innerHTML=[[rnd?'⚄':e.night?'☾':'☀','Time of day',rnd?'Random':tod,T.times&&'data-tod'],['☁','Weather',WEATHER[cfg.weather]||'Dry','data-wx'],['🌡','Air',air+'°C'],['▦','Track',trk+'°C'],['⚑','Grid',Math.max(2,cfg.grid||2)+' cars'],['⟳','Race length',`${cfg.raceLen||5}% · ${raceLaps(T)} laps`,'data-rlen'],['◎','AI difficulty',(AI_LEVELS[cfg.aiLevel]||AI_LEVELS.medium).n,'data-ailv'],['⚔','AI aggression',(AI_AGGR[cfg.aiAggr]||AI_AGGR.medium).n,'data-aiag']]
      .map(([ic,l,v,a])=>`<div${a?` ${a} class="krlen" title="Click to change"`:''}><i>${ic}</i><span>${l}</span><b>${v}</b></div>`).join('');
    const cyc=(sel,key,list)=>{const t=$('k-cfg').querySelector(sel);if(t)t.onclick=()=>{const k=Object.keys(list),i=k.indexOf(cfg[key]);cfg[key]=k[(i+1)%k.length];saveCfg();showTrack(false)}};
    cyc('[data-ailv]','aiLevel',AI_LEVELS);cyc('[data-aiag]','aiAggr',AI_AGGR);
    {const t=$('k-cfg').querySelector('[data-wx]');if(t)t.onclick=()=>{const k=Object.keys(WEATHER);setWeather(k[(k.indexOf(cfg.weather||'dry')+1)%k.length]);showTrack(false)}}
    // circuits raced by day or by night: click changes it
    {const t=$('k-cfg').querySelector('[data-tod]');if(t)t.onclick=()=>{const L=T.times,i=cfg.todRnd?0:L.indexOf(timeOf.v)+1;cfg.todRnd=i>=L.length;if(!cfg.todRnd)cfg.tod=timeOf.v=L[i];saveCfg();showTrack(false)}}
    // race length: click cycles 5 / 15 / 35 / 50 / 75 / 100 % of the real Grand Prix
    const rl=$('k-cfg').querySelector('[data-rlen]');if(rl)rl.onclick=()=>{const i=RACE_LENS.indexOf(cfg.raceLen);cfg.raceLen=RACE_LENS[(i+1)%RACE_LENS.length];saveCfg();showTrack(false)};
    const pnl=$('k-info');pnl.style.animation='none';pnl.offsetWidth;pnl.style.animation='';
    if(T.soon){K=null;kPhoto(null);const c=$('k-map');c.getContext('2d').clearRect(0,0,c.width,c.height);const ee=$('k-elev');ee.getContext('2d').clearRect(0,0,ee.width,ee.height);$('k-elev-l').textContent='';return}
    const d=await mapData(T.id);if(my!==mapTok||!d)return;
    cfg.track=T.id;saveCfg();$('k-info').innerHTML=info(d);kSetup(d,T);kPhoto(d.model?T.card||T.data||T.id:null)}
  // aerial backdrop rendered from the circuit's own model (tools/render_circuit_card.py); two layers cross-fade
  let phA=0,phId=null;
  function kPhoto(id){if(id===phId)return;phId=id;const show=url=>{const nx=$('k-ph'+(phA^1)),cu=$('k-ph'+phA);if(url)nx.style.backgroundImage=`url(${url})`;
      nx.classList.toggle('on',!!url);cu.classList.remove('on');phA^=1};
    if(!id)return show(null);const url=`assets/ui/circuits/${id}.jpg`,im=new Image();im.onload=()=>{if(phId===id)show(url)};im.onerror=()=>{if(phId===id)show(null)};im.src=url}
  new ResizeObserver(()=>{if(K&&cur==='track')kSetup(K.d,K.T)}).observe($('k-map').parentNode);
  let region='all';
  function setRegion(r){region=r;root.querySelectorAll('[data-reg]').forEach(b=>b.classList.toggle('on',b.dataset.reg===r));
    root.querySelectorAll('[data-tk]').forEach(b=>b.style.display=inRegion(TRACKS[+b.dataset.tk],r)?'':'none');
    if(!inRegion(TRACKS[trackIdx],r)){const i=TRACKS.findIndex(t=>inRegion(t,r)&&!t.soon);if(i>=0)selectTrack(i)}
    const s=root.querySelector(`[data-tk="${trackIdx}"]`);s&&s.scrollIntoView({inline:'center',block:'nearest'})}
  function cycleRegion(k){const i=REGIONS.findIndex(r=>r[0]===region);setRegion(REGIONS[(i+k+REGIONS.length)%REGIONS.length][0])}
  function selectTrack(i){if(i===trackIdx)return;trackIdx=i;showTrack(false)}
  function setWeather(v){cfg.weather=v;const wetT=S.tyre==='inter'||S.tyre==='wet';if(v==='light')S.tyre='inter';else if(v==='heavy')S.tyre='wet';else if(wetT)S.tyre='mid';saveCfg()}
  // weather and time of day by chance: dry most often, never the same pair twice running
  function randomDay(){const T=TRACKS[trackIdx],L=T.times,was=(cfg.weather||'dry')+(L?timeOf.v:'');let w,t;
    do{const r=Math.random();w=r<.4?'dry':r<.6?'light':r<.78?'heavy':'mixed';t=L?L[Math.random()*L.length|0]:null}while(w+(t||'')===was);
    if(t){cfg.tod=timeOf.v=t;cfg.todRnd=false}setWeather(w);showTrack(false);const b=$('k-cfg');b.classList.remove('roll');b.offsetWidth;b.classList.add('roll')}
  function cycleTrack(k){let i=trackIdx;do{i=(i+k+TRACKS.length)%TRACKS.length}while(!inRegion(TRACKS[i],region)&&i!==trackIdx);selectTrack(i);const b=root.querySelector(`[data-tk="${i}"]`);b&&b.focus({preventScroll:true})}
  // setup
  // race settings (setup screen): length, number of cars, AI difficulty / aggression, weather
  const GRIDS=[2,6,10,16,22];   // 22 = the full field (11 teams x 2)
  function paintRace(){const t=trackInfo(cfg.track),seg=(k,cur,opts)=>`<div class="rs"><span>${k}</span><div class="seg2">${opts.map(([v,l,sub,dis])=>`<button ${dis?'disabled title="Coming soon"':''} data-rs="${k}" data-v="${v}" class="${String(v)===String(cur)?'sel':''}">${l}${sub?`<small>${sub}</small>`:''}</button>`).join('')}</div></div>`;
    $('s-race').innerHTML=seg('Race length',cfg.raceLen||5,RACE_LENS.map(p=>[p,p+'%',t?raceLaps(t,p)+' laps':'']))
      +seg('Cars',Math.max(2,cfg.grid||2),GRIDS.map(n=>[n,n,n===2?'you + 1':n===22?'full grid':'']))
      +seg('AI difficulty',cfg.aiLevel||'medium',Object.entries(AI_LEVELS).map(([k,v])=>[k,v.n]))
      +seg('AI aggression',cfg.aiAggr||'medium',Object.entries(AI_AGGR).map(([k,v])=>[k,v.n]))
      +seg('Weather',cfg.weather||'dry',[['dry','Dry'],['light','Light rain',(cfg.raceLen||5)>=LONG?'may dry out':'all race'],['heavy','Heavy rain',(cfg.raceLen||5)>=LONG?'may dry out':'all race'],['mixed','Changeable',(cfg.raceLen||5)>=LONG?'changes in the race':'luck of the day']])}
  function paintSetup(){paintRace();for(const s of SLIDERS){const el=$('s-'+s.k);el.value=S[s.k];el.style.setProperty('--p',(S[s.k]-s.min)/(s.max-s.min)*100+'%');$('s-'+s.k+'v').textContent=s.f(S[s.k])}
    root.querySelectorAll('[data-tyre]').forEach(b=>b.classList.toggle('sel',b.dataset.tyre===S.tyre));
    root.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('sel',+b.dataset.cam===cfg.cam));
    const pr=PRESETS.find(p=>SLIDERS.every(s=>p.v[s.k]===S[s.k]));root.querySelectorAll('[data-preset]').forEach(b=>b.classList.toggle('sel',b.dataset.preset===(pr?pr.id:'custom')));
    const ty=TYRES.find(t=>t.id===S.tyre)||TYRES[1],t=trackInfo(cfg.track),air=(AIR[cfg.track]??24)-cool(),trk=t?air+(cool()?2:t.env.sun[1]>20?12:4):air;
    $('s-tdesc').innerHTML=`<div class="tyd1"><b style="color:${ty.c}">${ty.n}</b><p>${ty.d}</p></div>
      <div class="tyd2">${[['Grip',ty.grip],['Durability',ty.dur]].map(([n,v])=>`<div class="gbar"><span>${n}</span><b>${v}</b><i><u style="width:${v}%;--bc:${ty.c}"></u></i></div>`).join('')}</div>
      <div class="tyd3"><span>Sets</span><b>×${ty.sets}</b><span>Track</span><b>${trk}°C</b></div>`;
    $('s-where').textContent=t?`// ${t.name}`:'';const top=$('s-top');top.src=`assets/ui/cars_top/${team().id}.png`;
    $('s-cond').innerHTML=t?`<div><i>${cool()?'☂':cfg.weather==='mixed'?'☁':t.env.night?'☾':'☀'}</i><span>Weather</span><b>${WEATHER[cfg.weather]||'Dry'}</b></div><div><i>▦</i><span>Track</span><b>${trk}°C</b></div><div><i>🌡</i><span>Air</span><b>${air}°C</b></div>
      <div class="scm"><canvas id="s-map"></canvas><span>${t.flag} ${esc(t.country)}</span><b>${esc(t.name)}</b></div>`:'';
    $('s-tip').textContent=tyreTip(ty.id);
    if(t)mapData(t.id).then(d=>{const c=$('s-map');if(c&&d)drawMap(c,d,{pad:3,lw:2})})}
  function tyreTip(k){const w=cfg.weather||'dry',best={light:'inter',heavy:'wet'}[w];
    if(w==='mixed')return'Changeable weather: if this tyre is wrong for the start, the team fits the right one.';
    if(best&&k!==best)return`${best==='inter'?'Intermediates':'Full wets'} are clearly quicker in ${best==='inter'?'light':'heavy'} rain. This choice costs seconds a lap.`;
    if(best)return best==='inter'?'Intermediates: the tyre for light rain.':'Full wets: the tyre for heavy rain.';
    return{soft:'Soft tyres: quickest for a lap, but they fade fast. Plan a stop.',hard:'Hard tyres: slower for a lap, built to last. Best for a short race without a stop.',mid:'Medium tyres: the safe all-rounder.'}[k]||'Rain tyre: slow on a dry track, and it overheats.'}
  function cycleTyre(k){const i=TYRES.findIndex(t=>t.id===S.tyre);S.tyre=TYRES[(i+k+TYRES.length)%TYRES.length].id;saveCfg();paintSetup();const b=root.querySelector(`[data-tyre="${S.tyre}"]`);b&&b.focus({preventScroll:true})}
  for(const s of SLIDERS)$('s-'+s.k).addEventListener('input',e=>{S[s.k]=+e.target.value;saveCfg();paintSetup()});

  function toast(t){const el=$('m-toast');el.textContent=t;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),1800)}
  async function start(id){busy('Loading '+trackInfo(id).name+'…');try{await onStart(id)}finally{busy('')}}
  root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const ds=b.dataset;
    if(ds.go==='quick')show('driver');
    if(ds.soon)toast(ds.soon+' – coming soon');
    if(ds.settings!=null){onSettings();requestAnimationFrame(()=>{const c=$('close');c&&c.focus()})}
    if(ds.locked!=null)toast('2-Player – coming later');
    if(ds.now!=null)start(cfg.track);
    if(ds.back!=null)show(FLOW[Math.max(0,FLOW.indexOf(cur)-1)]);
    if(ds.drv)selectDriver(ds.drv);
    if(ds.team)selectTeam(ds.team);
    if(ds.tk!=null)selectTrack(+ds.tk);
    if(ds.reg)setRegion(ds.reg);
    if(ds.rand!=null)randomDay();
    const step=ds.prev?-1:ds.next?1:0,what=ds.prev||ds.next;
    if(ds.tyre){S.tyre=ds.tyre;saveCfg();paintSetup()}
    if(ds.reset!=null){Object.assign(S,SETUP_DEFAULT);saveCfg();paintSetup()}
    if(ds.cam!=null&&cur==='setup'){cfg.cam=+ds.cam;saveCfg();paintSetup()}
    if(ds.rs&&cur==='setup'){const v=ds.v;({'Race length':()=>cfg.raceLen=+v,'Cars':()=>cfg.grid=+v,'AI difficulty':()=>cfg.aiLevel=v,'AI aggression':()=>cfg.aiAggr=v,
      'Weather':()=>setWeather(v)})[ds.rs]?.();saveCfg();paintSetup()}
    if(ds.preset&&ds.preset!=='custom'){Object.assign(S,PRESETS.find(p=>p.id===ds.preset).v);saveCfg();paintSetup()}
    if(ds.cont!=null){if(cur==='setup')start(cfg.track);else show(FLOW[FLOW.indexOf(cur)+1])}});
  // ---- keyboard + gamepad navigation: arrows / d-pad / left stick move focus spatially, Enter / A select, Esc / B back ----
  const setOpen=()=>$('set').style.display==='block';
  const scope=()=>setOpen()?$('set'):root.querySelector('.scr.on');
  const focusables=()=>{const s=scope();return s?[...s.querySelectorAll('button:not([disabled]),input')].filter(b=>b.offsetParent!==null):[]};
  function focusFirst(){const s=root.querySelector('#m-main .mi.on,#m-main .mcont.on')||root.querySelector('#m-main .mi');if(!s)return;s.classList.add('on');s.focus({preventScroll:true})}
  function move(dx,dy){const els=focusables();if(!els.length)return;let a=document.activeElement;
    if(!els.includes(a)){a=scope().querySelector('.mi.on,.mcont.on,.sel');if(!a||!els.includes(a)){els[0].focus();mark(els[0]);return}}
    const r=a.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let best=null,bd=1/0;
    for(const e of els){if(e===a)continue;const q=e.getBoundingClientRect(),x=q.left+q.width/2-cx,y=q.top+q.height/2-cy,along=dx?x*dx:y*dy;
      if(along<=4)continue;const d=along+(dx?Math.abs(y):Math.abs(x))*2.5;if(d<bd){bd=d;best=e}}
    if(best){best.focus();mark(best);previewFocus(best);best.scrollIntoView({block:'nearest',inline:'nearest'})}}
  function back(){if(setOpen()){$('close').click();focusFirst();return}if(cur&&cur!=='main')show(FLOW[Math.max(0,FLOW.indexOf(cur)-1)])}
  // one remembered selection on the main list: hover and keyboard focus are the same state
  function mark(b){if(!b||!b.matches('.mi,.mcont'))return;root.querySelectorAll('.mi.on,.mcont.on').forEach(x=>x!==b&&x.classList.remove('on'));b.classList.add('on')}
  root.addEventListener('focusin',e=>mark(e.target.closest('.mi,.mcont')));
  root.addEventListener('pointerover',e=>{const b=e.target.closest('.mi,.mcont');if(b&&!b.classList.contains('on')){b.focus({preventScroll:true});mark(b)}});
  const DIRS={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  addEventListener('keydown',e=>{if(!root.classList.contains('on')||$('m-busy').classList.contains('on')||window.bindCapture)return;document.body.classList.remove('pad');
    const a=document.activeElement;
    if(DIRS[e.key]){if(a&&a.type==='range'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return;e.preventDefault();move(...DIRS[e.key])}   // ←/→ on a slider change its value
    else if((e.key==='z'||e.key==='c')&&cur==='track'&&!setOpen()){cycleRegion(e.key==='c'?1:-1)}
    else if((e.key==='q'||e.key==='e')&&(cur==='driver'||cur==='team'||cur==='track'||cur==='setup')&&!setOpen()){({driver:cycleDriver,team:cycleTeam,track:cycleTrack,setup:cycleTyre})[cur](e.key==='e'?1:-1)}
    else if(e.key==='Escape'||(e.key==='Backspace'&&a.tagName!=='INPUT')){e.preventDefault();back()}});
  // gamepad: polled only while the menus are open
  let padRaf=0,padHeld='',padNext=0,padBtn=[];
  function pollPad(now){padRaf=requestAnimationFrame(pollPad);const gp=[...(navigator.getGamepads?navigator.getGamepads():[])].find(g=>g&&g.connected);if(!gp)return;
    const B_=padButtons(gp),b=i=>!!B_[i],ax=gp.axes[0]||0,ay=gp.axes[1]||0;
    if(window.bindCapture||(!root.classList.contains('on')&&!setOpen())){padHeld='';padBtn=[b(0),b(1),b(4),b(5),b(6),b(7),b(9)];return}   // racing: the race reads the pad
    const dir=b(12)||ay<-0.55?'u':b(13)||ay>0.55?'d':b(14)||ax<-0.55?'l':b(15)||ax>0.55?'r':'';
    if(dir){document.body.classList.add('pad');
      if(dir!==padHeld||now>=padNext){if(scope()&&document.activeElement&&document.activeElement.type==='range'&&(dir==='l'||dir==='r')){const s=document.activeElement;dir==='r'?s.stepUp():s.stepDown();s.dispatchEvent(new Event('input',{bubbles:true}))}
        else move(...{u:[0,-1],d:[0,1],l:[-1,0],r:[1,0]}[dir]);padNext=now+(dir===padHeld?110:380)}}
    padHeld=dir;
    const A=b(0),B=b(1),LB=b(4),RB=b(5),LT=b(6),RT=b(7);
    if(cur==='track'&&!setOpen()){if(LT&&!padBtn[4])cycleRegion(-1);if(RT&&!padBtn[5])cycleRegion(1)}
    if((LB&&!padBtn[2])||(RB&&!padBtn[3]))document.body.classList.add('pad');
    if(setOpen()&&window.settingsTab){if(LB&&!padBtn[2])window.settingsTab(-1);if(RB&&!padBtn[3])window.settingsTab(1)}
    if((cur==='driver'||cur==='team'||cur==='track'||cur==='setup')&&!setOpen()){const cy=({driver:cycleDriver,team:cycleTeam,track:cycleTrack,setup:cycleTyre})[cur];if(LB&&!padBtn[2])cy(-1);if(RB&&!padBtn[3])cy(1)}
    if(A&&!padBtn[0]&&!$('m-busy').classList.contains('on')){document.body.classList.add('pad');const f=document.activeElement;if(f&&f!==document.body&&focusables().includes(f))f.click();else move(0,1)}
    // Start = the screen's Continue / Start race button
    if(b(9)&&!padBtn[6]&&!setOpen()&&cur!=='main'&&!$('m-busy').classList.contains('on')){const c=root.querySelector('.scr.on [data-cont]');c&&c.click()}
    if(B&&!padBtn[1]){document.body.classList.add('pad');back()}
    padBtn=[A,B,LB,RB,LT,RT,b(9)]}
  // team showroom: drag the garage to turn the car, wheel to zoom
  {const el=$('pv-car');let lx=null;
    el.addEventListener('pointerdown',e=>{if(!pv)return;lx=e.clientX;el.setPointerCapture(e.pointerId);el.classList.add('drag');pv.grab(true)});
    el.addEventListener('pointermove',e=>{if(lx==null||!pv)return;pv.drag(e.clientX-lx);lx=e.clientX});
    const up=()=>{if(lx==null)return;lx=null;el.classList.remove('drag');pv&&pv.grab(false)};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
    el.addEventListener('wheel',e=>{if(!pv)return;e.preventDefault();pv.zoomBy(e.deltaY)},{passive:false})}
  function busy(t){const el=$('m-busy');el.textContent=t;el.classList.toggle('on',!!t);pv&&pv.hold(!!t)}

  return{
    open(name='main'){root.classList.add('on');show(name);if(!padRaf)padRaf=requestAnimationFrame(pollPad)},
    close(){root.classList.remove('on');cur=null;if(pv){pv.dispose();pv=null}releaseCars([cfg.team])},
    get isOpen(){return root.classList.contains('on')}
  };
}
