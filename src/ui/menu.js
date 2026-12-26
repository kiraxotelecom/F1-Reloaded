// Front-end menus (Phase 4): main menu -> driver -> team -> track -> setup -> race.
// DOM screens in #menu; the main/driver/team screens share one 3D preview (ui/preview.js), disposed when the menus close.
import{WEATHER}from'../conditions.js';
import{padButtons}from'../input.js';
import{cfg,saveCfg,playerDriver,playerTeam,swapDriver,seatOf,RACE_LENS,raceLaps}from'../state.js';
import{profile,levelOf}from'../rewards.js';
import{DRIVERS}from'../data/drivers.js';
import{TEAMS}from'../data/teams.js';
import{TRACKS,trackInfo,tod as timeOf}from'../data/tracks.js';
import{releaseCars}from'../cars.js';
import{createPreview}from'./preview.js';
import{rotateStart}from'../track/track.js';
import{createTrackMap}from'./trackmap.js';
import * as GP from'../weekend.js';
import{hubHTML,paintHub,paintResult}from'./weekend.js';
import{esc,fmtT,TYRES,TYRE_SVG,SLIDERS,PRESETS,slider,moveSlider,icon,TOD,choices,ring,gridPic,steps,chevrons,pct,BLUE,VIOLET,GREEN,YELLOW,ORANGE,RED}from'./parts.js';

const $=id=>document.getElementById(id);
const cool=()=>cfg.weather==='heavy'?10:cfg.weather==='light'?7:0;   // rain cools the air (and the road, to near the air)
const AIR={bahrain:28,spa:17,monza:27,marina_bay:30,yas_marina:27};
const TURNS={bahrain:15,spa:19,monza:11,marina_bay:19,yas_marina:16};   // official numbers
const ICON={
  quick:'<path d="M5 21V4h12l-2 4 2 4H5"/>',
  gp:'<path d="M8 4h8v4a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 12v4M8 20h8M10 16h4v4h-4z"/>',
  champ:'<path d="M3 20h18M5 20v-6h4v6M10 20V8h4v12M15 20v-8h4v8"/>',
  fp:'<circle cx="12" cy="13" r="7"/><path d="M12 13V9M10 3h4M12 3v3"/>',
  set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  mp:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 4.5"/>'};
const HINT=sw=>`<div class="mhint">${sw?`<span><kbd class="key">Q</kbd><kbd class="key">E</kbd><kbd class="pad">LB</kbd><kbd class="pad">RB</kbd>${sw}</span>`:''}<span><kbd class="key">←</kbd><kbd class="key">→</kbd><kbd class="pad">✥</kbd>Navigate</span><span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Select</span><span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd>Back</span><span class="ponly"><kbd class="pad">Start</kbd>Continue</span><span class="r">F1 Reloaded · fan-made prototype</span></div>`;
const svg=k=>`<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
const hd=(title,sub,right='<div class="me"></div>')=>`<div class="hd"><button class="back" data-back aria-label="Back"></button>
  <div class="ttl"><h1>${title}</h1><p>${sub}</p></div><div class="hr">${right}</div></div>`;
// real teams, or any driver in any car
const MIXB='<button class="mixb" data-mix></button>';
const stat=(n,v)=>`<div class="st"><span>${n}</span><i><u style="width:${v}%"></u></i><b>${v}</b></div>`;
const logo=id=>`assets/ui/teams/${id}.jpg`; // cropped from the players' own team-grid image
const rating=v=>Math.round(60+(v-0.94)/0.06*39); // team pw/gr 0.94..1.00 -> 60..99

// driver badge (top right of every menu screen): helmet, number, name, then level and coins (rewards.js)
const meHTML=d=>`<i style="background:#${(+d.helmet).toString(16).padStart(6,'0')}"></i><div><b>#${d.num} ${esc(d.code)}</b><span>${esc(d.name)}</span></div><div class="mewal"><b>LV ${levelOf(profile.xp)}</b><span><em>●</em> ${profile.coins.toLocaleString()}</span></div>`;
export function initMenu({onStart,onSettings,onSession,onSkip,onLeaveWeekend}){
  const root=$('menu');
  root.innerHTML=`
<section class="scr" id="m-main"><div class="mbg" id="pv-main"><div class="spin" id="h-load">Loading</div></div><div class="mscrim"></div>
 <header class="mtop"><div class="logo"><img class="mk" src="assets/ui/logo.jpg" alt="F1"><span>RELOADED</span></div>
  <div class="hr"><div class="me"></div><button class="gear" data-settings aria-label="Settings">${svg('set')}</button></div></header>
 <nav class="mm" aria-label="Main menu"><button class="pc" data-go="quick"><u style="background-image:url(assets/ui/home/quick.jpg);background-position:50% 50%"></u><div><b>Quick Race</b><small>Pick a circuit, a car and go</small><em>›</em></div></button>
  <button class="pc" data-go="gp"><u class="sl"></u><u class="sl"></u><div><b>Grand Prix</b><small id="h-gp"></small><em>›</em></div></button>
  <p class="soon"><i>Coming later</i>Career<span>Championship</span><span>2-Player</span></p></nav>
 <button class="mcont" data-now id="h-cont"><i class="tc"></i><img id="h-logo" alt=""><div class="cx"><span>Continue</span><b id="h-what"></b><small id="h-sub"></small></div><div class="go">Race now</div></button>
 <div class="mcap" id="h-cap"></div>
 <div class="mhint"><span><kbd class="key">↑</kbd><kbd class="key">↓</kbd><kbd class="pad">✥</kbd>Navigate</span><span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Select</span><span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd>Back</span>
  <span class="r">F1 Reloaded · fan-made prototype</span></div></section>
<section class="scr fs" id="m-driver"><div class="mbg" id="pv-driver"></div><div class="mscrim"></div>
 <div class="shd">${hd('Driver selection','<span data-mode></span> // <b>Select your driver</b> // 2026 grid <em id="d-count"></em>'+MIXB)}</div>
 <aside class="gpanel" id="d-info"></aside>
 <div class="sft"><div class="strip" id="d-strip"></div><button class="bigc" data-cont>Continue ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Confirm</small></button></div>
 ${HINT('Switch driver')}</section>
<section class="scr fs" id="m-team"><div class="mbg" id="pv-car"><div class="spin" id="t-load">Loading car</div></div><div class="mscrim"></div>
 <div class="shd">${hd('Team selection','<span data-mode></span> // <b>Choose your car</b> // 2026 grid <em id="t-count"></em>'+MIXB)}</div>
 <aside class="gpanel" id="t-info"></aside>
 <div class="rot"><i></i>Drag to rotate · scroll to zoom</div>
 <div class="sft"><div class="strip" id="t-strip"></div><button class="bigc" data-cont>Continue ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Confirm</small></button></div>
 ${HINT('Switch team')}</section>
<section class="scr fs" id="m-track"><div class="wbg dim" id="k-bg"></div><div class="shd">${hd('Choose a circuit','')}</div>
 <div class="k5" id="k-strip"></div>
 <div class="kb"><section class="kp"><canvas class="mp" id="k-map"></canvas><div class="kf" id="k-info"></div></section><section class="kp" id="k-cfg"></section></div>
 <div class="sgo"><button class="bigc" data-cont id="k-go">Continue ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd><span id="k-next">Race setup</span></small></button></div>
 ${HINT('Switch circuit')}</section>
<section class="scr fs" id="m-setup"><div class="mbg" id="pv-setup"><div class="spin" id="s-load">Loading car</div></div><div class="slsh"></div>
 <div class="shd">${hd('<span id="s-ttl">Race setup</span>','')}</div>
 <div class="stp" id="s-steps"></div>
 <section class="spn" data-st="0" id="s-race"></section><section class="spn" data-st="1" id="s-ty"></section><section class="spn" data-st="2" id="s-car"></section>
 <div class="hls" id="s-hl"><div class="hl" data-hl="wing" style="--c:${BLUE};left:44.6%;top:30.2%;width:14.6%;height:11%"><b>Rear wing</b></div><div class="hl" data-hl="wing" style="--c:${BLUE};left:83%;top:47%;width:17.4%;height:19%"><b>Front wing</b></div><div class="hp" data-hl="bb" style="--c:${ORANGE};left:77.2%;top:55.4%"><b>Brakes</b></div><div class="hp" data-hl="aero" style="--c:${VIOLET};left:66%;top:53.5%"><b>Floor</b></div></div>
 <div class="sum" id="s-sum"></div><div class="sgo"><button class="bigc" data-cont id="s-go"></button></div>
 ${HINT('Step')}</section>
${hubHTML(hd,HINT(''))}
<div class="busy" id="m-busy"></div>`;

  const S=cfg.setup;
  const drv=()=>playerDriver();
  let cur=null,pv=null,mapTok=0;
  // the pictures on the Grand Prix card take turns, in a new order every time; during a weekend its circuit comes first
  const GPPICS=['monza','garage','marina_bay','pit','spa','yas_marina','bahrain'];let gpL=[],gpT=0;
  function gpNext(){if(cur!=='main'||!$('menu').classList.contains('on')||document.hidden)return;
    if(gpL.length<2)gpL.push(...GPPICS.filter(k=>k!==gpL[0]).sort(()=>Math.random()-.5));
    const src=`assets/ui/home/gp_${gpL.shift()}.jpg`,i=new Image();i.onload=()=>{const L=root.querySelectorAll('.pc u.sl'),n=L[0].classList.contains('on')?1:0;L[n].style.backgroundImage=`url(${src})`;L[n].classList.add('on');L[1-n].classList.remove('on');new Image().src=`assets/ui/home/gp_${gpL[0]}.jpg`};i.src=src}
  function gpShow(){const w=GP.weekend();if(w&&GPPICS.includes(w.track))gpL=[w.track];else gpL=gpL.slice(0,1);clearInterval(gpT);gpT=setInterval(gpNext,6000);setTimeout(gpNext,30)}
  const teamIdx=()=>Math.max(0,TEAMS.findIndex(t=>t.id===playerTeam()));
  let trackIdx=Math.max(0,TRACKS.findIndex(t=>t.id===cfg.track&&!t.soon));
  const FLOW=['main','driver','team','track','setup'];
  let gp=false,step=0,sure=0,after=null;   // gp: choosing for a Grand Prix weekend; step: 0 race, 1 tyres, 2 car
  const preview=()=>pv||(pv=createPreview());
  const team=()=>TEAMS[teamIdx()];

  function show(name,arg){
    root.querySelectorAll('[data-mode]').forEach(e=>e.textContent=gp?'Grand Prix':'Quick race');
    if(pv)pv.pause();
    root.querySelectorAll('.scr').forEach(s=>s.classList.toggle('on',s.id==='m-'+name));cur=name;
    const W=(name==='gp'||name==='gpr')&&GP.weekend(),P=W?DRIVERS.find(d=>d.code===W.driver)||drv():drv();root.querySelectorAll('.me').forEach(el=>el.innerHTML=meHTML(P));
    if(name==='main'){const t=trackInfo(cfg.track),T=team(),[first,...rest]=P.name.split(' ');
      $('h-what').textContent=t?t.name:T.name;$('h-sub').textContent=`${T.name} ${T.car} · ${t?raceLaps(t):''} laps · ${t?t.country:''}`;$('h-logo').src=logo(T.id);
      $('h-cont').style.setProperty('--tc',T.color);
      const cap=$('h-cap');cap.style.setProperty('--tc',T.color);cap.innerHTML=`<span>${esc(first)}</span><b><em>${P.num}</em>${esc(rest.join(' '))}</b><small>${esc(T.name)} · ${esc(T.car)}</small>`;
      cap.style.animation='none';cap.offsetWidth;cap.style.animation='';
      preview().colours({helmet:hex(P.helmet),color:T.color,accent:T.accent,team:T.id,code:P.code});showCar('pv-main','h-load','hero');
      gpShow();
      {const w=GP.weekend(),s=w&&GP.current();$('h-gp').innerHTML=s?`<mark>${esc(s.id==='R'?'Race':s.id==='S'?'Sprint':s.id)} is next</mark>Carry on at the ${esc(GP.gpName())}`:'A whole weekend: practice, qualifying and the race'}
      requestAnimationFrame(()=>focusFirst())}
    else requestAnimationFrame(()=>{const s=root.querySelector('#m-driver.on .sel,#m-team.on .sel')||root.querySelector('.scr.on [data-cont]');if(s&&(document.activeElement===document.body||!document.activeElement.offsetParent))s.focus({preventScroll:true})});
    if(name==='driver'){paintDriver(true)}
    if(name==='team'){paintTeam();showCar('pv-car','t-load','team')}
    if(name==='track')showTrack(true);
    if(name==='setup'){step=0;fitTyre();paintSetup();showCar('pv-setup','s-load','setup')}
    if(name==='gp'){sure=0;paintHub()}
    if(name==='gpr'){after=!!arg&&arg[0]!=='=';paintResult(String(arg).replace('=',''),after)}
    if(name!=='track'&&tmap)tmap.stop()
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
  // ---- the circuit screen: five picture cards, the circuit in 3D (trackmap.js), time of day and weather ----
  $('k-strip').innerHTML=TRACKS.map((t,i)=>`<button class="kc" data-tk="${i}"><u style="background-image:url(assets/ui/circuits/${t.card||t.data||t.id}.jpg);--p:${t.id==='spa'?50:60}%"></u><div><b>${esc(t.name)}</b><span>${esc(t.id==='bahrain'?'Sakhir':t.country)}</span></div></button>`).join('');
  let tmap=null,mapOf=null;
  const opt=(attr,list,cur)=>list.map(([v,n,k])=>`<button class="ko${String(v)===String(cur)?' on':''}" ${attr}="${v}">${icon(k||v)}${n}</button>`).join('');
  async function showTrack(){const T=TRACKS[trackIdx],my=++mapTok,air=(AIR[T.id]??24)-cool(),trk=air+(cool()?2:T.env.sun[1]>20?12:4),b=GP.bestLap(T.id);
    root.querySelectorAll('[data-tk]').forEach(b=>b.classList.toggle('on',+b.dataset.tk===trackIdx));$('k-bg').style.backgroundImage=`url(assets/ui/circuits/${T.card||T.data||T.id}.jpg)`;
    $('k-next').textContent=gp?'Weekend setup':'Race setup';
    const info=d=>`<div><span>Length</span><b>${d?(d.length/1000).toFixed(3)+' km':'–'}</b></div><div><span>Turns</span><b>${TURNS[T.id]||'–'}</b></div><div><span>Grand Prix</span><b>${T.laps} laps</b></div><div class="bl"><span>Your best lap</span><b>${b?fmtT(b):'No time'}</b></div>`;
    $('k-info').innerHTML=info(maps.get(T.id)&&maps.get(T.id).done);
    $('k-cfg').innerHTML=`<div class="kr"><p>Time of day</p><div>${T.times?opt('data-tod',[...T.times.map(t=>[t,TOD[t]||t]),['random','Random']],cfg.todRnd?'random':T.times.includes(timeOf.v)?timeOf.v:T.times[0]):`<button class="ko on">${icon('day')}Afternoon</button>`}</div></div>
      <div class="kr"><p>Weather</p><div>${opt('data-wx',[['dry','Dry','day'],['light','Light rain'],['heavy','Heavy rain'],['mixed','Changeable'],['random','Random']],cfg.wxRnd?'random':cfg.weather||'dry')}</div></div><p class="kq">${cfg.wxRnd||cfg.todRnd?'Random is new for every race':`Air ${air}°C, track ${trk}°C`}, ${gp?cfg.gpCars||22:Math.max(2,cfg.grid||2)} cars</p>`;
    if(cfg.track!==T.id){cfg.track=T.id;saveCfg()}
    const d=await mapData(T.id);if(my!==mapTok||!d||cur!=='track')return;const P=maps.get(T.id);P.done=d;$('k-info').innerHTML=info(d);
    tmap??=createTrackMap($('k-map'),{active:()=>cur==='track'&&!setOpen()});if(mapOf!==T.id){mapOf=T.id;tmap.set(d,T)}else tmap.wake()}
  function selectTrack(i){if(i===trackIdx)return;trackIdx=i;showTrack(false)}
  function setWeather(v){cfg.wxRnd=v==='random';if(cfg.wxRnd)v='dry';cfg.weather=v;const wetT=S.tyre==='inter'||S.tyre==='wet';if(v==='light')S.tyre='inter';else if(v==='heavy')S.tyre='wet';else if(wetT)S.tyre='mid';saveCfg()}
  function cycleTrack(k){const i=(trackIdx+k+TRACKS.length)%TRACKS.length;selectTrack(i);const b=root.querySelector(`[data-tk="${i}"]`);b&&b.focus({preventScroll:true})}
  // setup
  // race settings (setup screen): length, number of cars, AI difficulty / aggression, weather
  const GRIDS=[2,6,10,16,22];   // 22 = the full field (11 teams x 2)
  // ---- setup in three steps: race, tyres, car. One colour per thing, the car shows the part a slider changes ----
  const lapT=t=>({bahrain:98,spa:110,monza:85,marina_bay:101,yas_marina:93})[t.id]||95;   // a lap of the medium rivals, s
  const mins=(t,p)=>Math.max(1,Math.round((raceLaps(t,p)*lapT(t)+25)/60))+' min';
  const bestTyre=()=>cfg.wxRnd||cfg.weather==='mixed'?'mid':{light:'inter',heavy:'wet'}[cfg.weather]||((cfg.raceLen||5)<=5?'soft':'mid');
  const GRIP={dry:{soft:96,mid:84,hard:72,inter:40,wet:26},light:{soft:36,mid:32,hard:28,inter:88,wet:70},heavy:{soft:16,mid:14,hard:12,inter:58,wet:86}},LIFE={soft:40,mid:65,hard:90,inter:62,wet:74};
  function fitTyre(){const w=cfg.weather,rainT=S.tyre==='inter'||S.tyre==='wet';if(!cfg.wxRnd&&w==='dry'&&rainT){S.tyre='mid';saveCfg()}}
  function paintSetup(){if(pv)pv.tyre(cfg.setup.tyre);const t=trackInfo(cfg.track),T=[gp?'Weekend':'Race','Tyres','Car'];
    $('s-ttl').textContent=gp?'Weekend setup':'Race setup';
    $('s-steps').innerHTML=T.map((n,i)=>`<button class="${i===step?'on':i<step?'ok':''}" data-step="${i}">${i+1}. ${n}</button>`).join('');
    root.querySelectorAll('#m-setup .spn').forEach(e=>e.classList.toggle('off',+e.dataset.st!==step));$('s-hl').classList.toggle('off',step!==2);
    const H=(n,x)=>`<h4>${n}</h4>${x}`;
    if(step===0)$('s-race').innerHTML=H('Race length',choices('len',RACE_LENS.map((p,i)=>[p,raceLaps(t,p)+' laps',mins(t,p),BLUE,ring(p)]),cfg.raceLen||5))
      +H('Cars',gp?choices('gpn',GP.FIELDS.map(n=>[n,n,'',VIOLET,gridPic(n)]),GP.FIELDS.includes(cfg.gpCars)?cfg.gpCars:22):choices('cars',GRIDS.map(n=>[n,n,'',VIOLET,gridPic(n)]),Math.max(2,cfg.grid||2)))
      +H('Rivals',choices('level',[['easy','Easy','',GREEN,steps(1,4),'#06210d'],['medium','Medium','',YELLOW,steps(2,4),'#241c00'],['hard','Hard','',ORANGE,steps(3,4),'#2a1200'],['expert','Expert','',RED,steps(4,4)]],cfg.aiLevel||'medium'))
      +H('How hard they fight',choices('aggr',[['low','Low','',GREEN,chevrons(1),'#06210d'],['medium','Medium','',YELLOW,chevrons(2),'#241c00'],['high','High','',RED,chevrons(3)]],cfg.aiAggr||'medium'));
    if(step===1){const b=bestTyre(),w=cfg.wxRnd||cfg.weather==='mixed'?'dry':cfg.weather||'dry',O=[...TYRES].sort((x,y)=>(y.id===b)-(x.id===b)||GRIP[w][y.id]-GRIP[w][x.id]),mt=(n,k)=>`<span class="mt">${n}<i style="--k:${k}%"></i></span>`;
      $('s-ty').innerHTML=H(gp?'Your tyres for the race start':'Choose your starting tyres',`<div class="t5">${O.map(q=>`<button class="${S.tyre===q.id?'on':''}" data-tyre="${q.id}" style="--c:${q.c}">${TYRE_SVG}<div><b>${q.n}</b>${q.id===b?'<mark>Best today</mark>':''}<small>${q.d}</small></div>${mt('Grip today',GRIP[w][q.id])}${mt('Lasts',LIFE[q.id])}</button>`).join('')}</div>${cfg.wxRnd||cfg.weather==='mixed'?'<p class="gpc">If this tyre is wrong for the day, the team fits the right one.</p>':''}`)}
    if(step===2){const pr=PRESETS.find(p=>SLIDERS.every(s=>p.v[s.k]===S[s.k])),id=pr?pr.id:'custom',tri=v=>`<span class="tri">${SLIDERS.map(s=>`<i style="--k:${pct(s,v[s.k])}%;--c:${s.c}"></i>`).join('')}</span>`;
      if(!$('s-car').firstChild||$('s-car').dataset.k!==id){$('s-car').dataset.k=id;const f=document.activeElement&&document.activeElement.id;$('s-car').innerHTML=H('Ready-made setups',`<div class="sg pre">${[...PRESETS,{id:'custom',n:'Custom',v:S}].map(p=>`<button data-preset="${p.id}" class="${p.id===id?'on':''}">${p.n}${tri(p.v)}</button>`).join('')}</div>`)+SLIDERS.map(s=>slider(s,S[s.k],'s')).join('');if(f&&f.startsWith('s-')&&$(f))$(f).focus({preventScroll:true})}
      else{for(const s of SLIDERS)moveSlider($('s-car'),s,S[s.k]);const c=$('s-car').querySelector('[data-preset=custom] .tri');if(c)c.outerHTML=tri(S)}}
    $('s-sum').innerHTML=[[t.name,'track'],[cfg.todRnd?'Random time':t.times?TOD[t.times.includes(timeOf.v)?timeOf.v:t.times[0]]:'Afternoon','track'],[cfg.wxRnd?'Random weather':WEATHER[cfg.weather]||'Dry','track'],[raceLaps(t)+' laps','0'],[drv().name.split(' ').slice(1).join(' '),'driver']].map(([n,g])=>`<button data-jump="${g}">${esc(n)}</button>`).join('');
    $('s-go').innerHTML=(step<2?`${T[step+1]} ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Next step</small>`:gp?`The weekend ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Practice 1 is first</small>`:`Start race ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Lights out</small>`)}
  // the part of the car a slider changes lights up
  const lit=k=>$('s-hl').querySelectorAll('[data-hl]').forEach(e=>e.classList.toggle('lit',!k||e.dataset.hl===k));lit();
  $('s-car').addEventListener('pointerover',e=>{const g=e.target.closest('[data-sl]');lit(g&&g.dataset.sl)});$('s-car').addEventListener('pointerleave',()=>lit());$('s-car').addEventListener('focusin',e=>{const g=e.target.closest('[data-sl]');lit(g&&g.dataset.sl)});
  $('s-car').addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;S[k]=+e.target.value;saveCfg();paintSetup();lit(k)});
  function setStep(n){step=Math.max(0,Math.min(2,n));paintSetup();$('s-go').focus({preventScroll:true})}
  async function start(id){busy('Loading '+trackInfo(id).name+'…');try{await onStart(id)}finally{busy('')}}
  root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const ds=b.dataset;
    if(ds.go==='quick'){gp=false;show('driver')}
    if(ds.go==='gp'){gp=true;show(GP.weekend()&&!GP.isOver()?'gp':'driver')}
    if(ds.settings!=null){onSettings();requestAnimationFrame(()=>{const c=$('close');c&&c.focus()})}
    if(ds.now!=null)start(cfg.track);
    if(ds.back!=null)back();
    if(ds.drv)selectDriver(ds.drv);
    if(ds.team)selectTeam(ds.team);
    if(ds.tk!=null)selectTrack(+ds.tk);
    if(ds.wx){setWeather(ds.wx);await showTrack();refocus(`[data-wx="${ds.wx}"]`)}
    if(ds.tod){const L=TRACKS[trackIdx].times;cfg.todRnd=ds.tod==='random';if(!cfg.todRnd)cfg.tod=timeOf.v=ds.tod;else if(!L.includes(timeOf.v))timeOf.v=L[0];saveCfg();showTrack();refocus(`[data-tod="${ds.tod}"]`)}
    if(ds.step)setStep(+ds.step);
    if(ds.jump){if(ds.jump==='0')setStep(0);else show(ds.jump)}
    if(ds.gpnew!=null){if(ds.sure==null&&!sure){sure=1;b.innerHTML='Sure?<small>This weekend is deleted</small>';return}GP.dropWeekend();onLeaveWeekend();gp=true;show('driver')}
    if(ds.gpgo!=null){busy('Loading '+trackInfo(GP.weekend().track).name+'…');try{await onSession()}finally{busy('')}return}
    if(ds.gpskip!=null){b.disabled=true;onSkip()}
    if(ds.gpres)show('gpr','='+ds.gpres);
    if(ds.gphub!=null){show('gp');return}
    if(ds.gpquit!=null){onLeaveWeekend();show('main')}
    if(ds.tyre){S.tyre=ds.tyre;saveCfg();paintSetup();refocus(`[data-tyre="${ds.tyre}"]`)}
    if(ds.rs&&cur==='setup'){const v=ds.v;({len:()=>cfg.raceLen=+v,cars:()=>cfg.grid=+v,gpn:()=>cfg.gpCars=+v,level:()=>cfg.aiLevel=v,aggr:()=>cfg.aiAggr=v})[ds.rs]?.();saveCfg();paintSetup();refocus(`[data-rs="${ds.rs}"][data-v="${v}"]`)}
    if(ds.preset&&ds.preset!=='custom'){Object.assign(S,PRESETS.find(p=>p.id===ds.preset).v);saveCfg();paintSetup();refocus(`[data-preset="${ds.preset}"]`)}
    if(ds.cont!=null&&ds.gpgo==null&&ds.gpnew==null){if(cur==='setup'){if(step<2)setStep(step+1);else if(gp){GP.newWeekend(cfg.track);show('gp')}else start(cfg.track)}else show(FLOW[FLOW.indexOf(cur)+1])}});
  const refocus=q=>{const e=root.querySelector('.scr.on '+q);e&&e.focus({preventScroll:true})};
  // ---- keyboard + gamepad navigation: arrows / d-pad / left stick move focus spatially, Enter / A select, Esc / B back ----
  const setOpen=()=>$('set').style.display==='block';
  const scope=()=>setOpen()?$('set'):root.querySelector('.scr.on');
  const focusables=()=>{const s=scope();return s?[...s.querySelectorAll('button:not([disabled]),input')].filter(b=>b.offsetParent!==null):[]};
  function focusFirst(){const s=root.querySelector('#m-main .pc.on,#m-main .mcont.on')||root.querySelector('#m-main .pc');if(!s)return;s.classList.add('on');s.focus({preventScroll:true})}
  function move(dx,dy){const els=focusables();if(!els.length)return;let a=document.activeElement;
    if(!els.includes(a)){a=scope().querySelector('.pc.on,.mcont.on,.sel,.on');if(!a||!els.includes(a)){els[0].focus();mark(els[0]);return}}
    const r=a.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let best=null,bd=1/0;
    for(const e of els){if(e===a)continue;const q=e.getBoundingClientRect(),x=q.left+q.width/2-cx,y=q.top+q.height/2-cy,along=dx?x*dx:y*dy;
      if(along<=4)continue;const d=along+(dx?Math.abs(y):Math.abs(x))*2.5;if(d<bd){bd=d;best=e}}
    if(best){best.focus();mark(best);previewFocus(best);best.scrollIntoView({block:'nearest',inline:'nearest'})}}
  function back(){if(setOpen()){$('close').click();focusFirst();return}if(!cur||cur==='main')return;if(cur==='setup'&&step>0){setStep(step-1);return}if(cur==='gpr'){show('gp');return}if(cur==='gp'){onLeaveWeekend();show('main');return}show(FLOW[Math.max(0,FLOW.indexOf(cur)-1)])}
  // one remembered selection on the main list: hover and keyboard focus are the same state
  function mark(b){if(!b||!b.matches('.pc,.mcont'))return;root.querySelectorAll('.pc.on,.mcont.on').forEach(x=>x!==b&&x.classList.remove('on'));b.classList.add('on')}
  root.addEventListener('focusin',e=>mark(e.target.closest('.pc,.mcont')));
  root.addEventListener('pointerover',e=>{const b=e.target.closest('.pc,.mcont');if(b&&!b.classList.contains('on')){b.focus({preventScroll:true});mark(b)}});
  const DIRS={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  // Enter (A) on the driver, team or circuit that is already chosen goes on to the next screen
  const goOn=f=>{const c=f&&f.matches&&f.matches('[data-drv].sel,[data-team].sel,[data-tk].on')&&root.querySelector('.scr.on [data-cont]');if(c)c.click();return!!c};
  addEventListener('keydown',e=>{if(!root.classList.contains('on')||$('m-busy').classList.contains('on')||window.bindCapture)return;document.body.classList.remove('pad');
    const a=document.activeElement;
    if(DIRS[e.key]){if(a&&a.type==='range'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return;e.preventDefault();move(...DIRS[e.key])}   // ←/→ on a slider change its value
    else if(e.key==='Enter'&&!setOpen()&&a&&a.matches('[data-drv],[data-team],[data-tk]')&&(e.repeat||goOn(a)))e.preventDefault();
    else if((e.key==='q'||e.key==='e')&&(cur==='driver'||cur==='team'||cur==='track'||cur==='setup')&&!setOpen()){({driver:cycleDriver,team:cycleTeam,track:cycleTrack,setup:k=>setStep(step+k)})[cur](e.key==='e'?1:-1)}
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
    if((LB&&!padBtn[2])||(RB&&!padBtn[3]))document.body.classList.add('pad');
    if(setOpen()&&window.settingsTab){if(LB&&!padBtn[2])window.settingsTab(-1);if(RB&&!padBtn[3])window.settingsTab(1)}
    if((cur==='driver'||cur==='team'||cur==='track'||cur==='setup')&&!setOpen()){const cy=({driver:cycleDriver,team:cycleTeam,track:cycleTrack,setup:k=>setStep(step+k)})[cur];if(LB&&!padBtn[2])cy(-1);if(RB&&!padBtn[3])cy(1)}
    if(A&&!padBtn[0]&&!$('m-busy').classList.contains('on')){document.body.classList.add('pad');const f=document.activeElement;if(f&&f!==document.body&&focusables().includes(f)){if(setOpen()||!goOn(f))f.click()}else move(0,1)}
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
    open(name='main',arg){root.classList.add('on');gp=name!=='main';show(name,arg);if(!padRaf)padRaf=requestAnimationFrame(pollPad)},
    close(){root.classList.remove('on');cur=null;if(tmap){tmap.stop();mapOf=null}if(pv){pv.dispose();pv=null}releaseCars([cfg.team])},
    get isOpen(){return root.classList.contains('on')}
  };
}
