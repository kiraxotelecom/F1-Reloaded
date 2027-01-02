// Front-end menus (Phase 4): main menu -> driver -> team -> track -> setup -> race.
// DOM screens in #menu; the cars and drivers are studio pictures, the setup screen has a wind tunnel (tunnel.js).
import{WEATHER}from'../conditions.js';
import{padButtons,activePad,padDir,DIR}from'../input.js';
import{focusables as inside,pick,stepRange}from'./nav.js';
import{rollWeather,rollDriver,cfg,saveCfg,playerDriver,playerTeam,swapDriver,seatOf,RACE_LENS,raceLaps}from'../state.js';
import{profile,levelOf,levelSpan}from'../rewards.js';
import{DRIVERS}from'../data/drivers.js';
import{ALL_TEAMS as TEAMS}from'../data/teams.js';
import{TRACKS,trackInfo,tod as timeOf}from'../data/tracks.js';
import{releaseCars}from'../cars.js';
import{net,hasTrack}from'../offline.js';
import{initUpdate}from'./update.js';
import{createSitOut}from'./sitout.js';
import{createTunnel}from'./tunnel.js';
import{effects,EFFECTS}from'../setupfx.js';
import{rotateStart}from'../track/track.js';
import{createTrackMap}from'./trackmap.js';
import * as GP from'../weekend.js';
import{hubHTML,paintHub,paintHeadline,paintNews,paintResult}from'./weekend.js';
import{flagSVG}from'./flags.js';
import{tyreLaps,lapRange}from'../physics.js';
import{LEVELS as LVL,levelBars,BACKDROP,backPictures,clockAt,NAMEC,esc,fmtT,TYRES,GRIP,TYRE_SVG,SLIDERS,PRESETS,slider,moveSlider,presetOf,presets,movePresets,icon,SETUP_DEFAULT,BLUE,VIOLET,GREEN,YELLOW,ORANGE,RED}from'./parts.js';

const $=id=>document.getElementById(id);
const cool=()=>cfg.weather==='heavy'?10:cfg.weather==='light'?7:0;   // rain cools the air (and the road, to near the air)
const AIR={bahrain:28,spa:17,monza:27,marina_bay:30,yas_marina:27,mara_de_aris:26,interlagos:25,mexico:23,vegas:14};
const TURNS={bahrain:15,spa:19,monza:11,marina_bay:19,yas_marina:16,mara_de_aris:18,interlagos:15,mexico:17,vegas:17};   // official numbers
const ICON={
  quick:'<path d="M5 21V4h12l-2 4 2 4H5"/>',
  gp:'<path d="M8 4h8v4a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 12v4M8 20h8M10 16h4v4h-4z"/>',
  champ:'<path d="M3 20h18M5 20v-6h4v6M10 20V8h4v12M15 20v-8h4v8"/>',
  fp:'<circle cx="12" cy="13" r="7"/><path d="M12 13V9M10 3h4M12 3v3"/>',
  set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  mp:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 4.5"/>'};
const svg=k=>`<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
// real teams, or any driver in any car
const stat=(n,v)=>`<div class="st"><span>${n}</span><i><u style="width:${v}%"></u></i><b>${v}</b></div>`;
const logo=id=>`assets/ui/teams/${id}.jpg`; // cropped from the players' own team-grid image
const rating=v=>Math.round(60+(v-0.94)/0.06*39); // team pw/gr 0.94..1.00 -> 60..99

export function initMenu({onStart,onSettings,onSession,onSkip,onLeaveWeekend}){
  const root=$('menu');
  root.innerHTML=`
<section class="scr" id="m-main"><div class="hbg"></div><div class="hbg"></div><div class="hsc"></div><i class="hbar"></i><i class="hbar r"></i><i class="hbar b"></i><i class="hbar b r"></i>
 <div class="logo"><img class="mk" src="assets/ui/logo.jpg" alt="F1"><span>RELOADED</span></div>
 <div class="hme"><div class="hlv" id="h-lv"></div><button class="gear spk" data-mute></button></div>
 <nav class="hm" aria-label="Main menu">
  <button class="hb" data-now style="--i:0"><b>Race now</b><small class="always" id="h-sub"></small><span class="hph"><u class="sl"></u><u class="sl"></u></span></button>
  <button class="hb" data-go="gp" style="--i:1"><b>Grand Prix</b><small id="h-gp"></small><span class="hph"><u class="sl"></u><u class="sl"></u></span></button>
  <button class="hb" data-settings style="--i:2"><b>Settings</b><small>Controls, driving aids, picture and sound</small></button></nav>
 <p class="hsn">Career, Championship and 2-Player come later</p>
 <div class="hky"><kbd class="key">↑</kbd><kbd class="key">↓</kbd><kbd class="pad">✥</kbd><span>Move</span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd><span>Select</span></div>
 <div class="hnm" id="h-cap"></div></section>
<section class="scr" id="m-driver"><div class="dbg"></div><div class="dbg"></div>
 <div class="dcl"></div><div class="dst"><div class="dno" id="d-no"></div><div class="dsw"></div><div class="dpc"></div></div>
 <div class="dsc"></div><i class="hbar"></i><i class="hbar r"></i>
 <h1 class="dti wd">Choose your driver</h1><span class="dlv wd" id="d-lv"></span>
 <div class="did" id="d-info"></div>
 <button class="dgo wd" data-cont>Continue <span>›</span></button>
 <div class="dg" id="d-strip"></div>
 <div class="hky"><kbd class="key">←</kbd><kbd class="key">→</kbd><kbd class="pad">✥</kbd><span>Change driver</span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd><span>Continue</span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd><span>Back</span></div>
 <button class="dmx"></button></section>
<section class="scr" id="m-team"><div class="dbg"></div><div class="dbg"></div><div class="dcl"></div>
 <div class="dst"><div class="cnm wd" id="t-car"></div><canvas class="cpc" id="t-spin" width="1440" height="774"></canvas></div>
 <div class="dsc"></div><i class="hbar"></i><i class="hbar r"></i>
 <h1 class="dti wd">Choose your car</h1><span class="dlv wd" id="t-lv"></span>
 <div class="did" id="t-info"></div>
 <button class="dgo wd" data-cont>Continue <span>›</span></button>
 <div class="dg" id="t-strip"></div>
 <div class="hky"><kbd class="key">←</kbd><kbd class="key">→</kbd><kbd class="pad">✥</kbd><span>Change car</span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd><span>Continue</span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd><span>Back</span><kbd class="key tc">Drag</kbd><kbd class="pad tc">R</kbd><span class="tc">Turn the car</span></div>
 <button class="dmx"></button></section>
<section class="scr" id="m-track">${BACKDROP}
 <h1 class="dti wd" id="k-ttl"></h1><span class="dlv wd" id="k-lv"></span>
 <div class="tin" id="k-info"></div><canvas class="tmp" id="k-map"></canvas>
 <div class="tow" id="k-cfg"></div><div class="tsm" id="k-strip"></div>
 <div class="nwx"><button class="nwd" data-pilot id="k-drv"></button><button class="nwr" data-roll>${icon('random')}Randomize</button></div>
 <button class="dgo wd" data-cont id="k-go"></button>
 <div class="hky"><kbd class="key">←</kbd><kbd class="key">→</kbd><kbd class="pad">✥</kbd><span>Change circuit</span><b class="tkg"><kbd class="key">T</kbd><kbd class="pad">X</kbd><span>Start time</span><kbd class="key">W</kbd><kbd class="pad">Y</kbd><span>Weather</span></b><b class="tkn"><kbd class="key">R</kbd><kbd class="pad">X</kbd><span>Randomize</span><kbd class="key">D</kbd><kbd class="pad">Y</kbd><span>Driver</span></b><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd><span>Select</span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd><span>Back</span></div></section>
<section class="scr" id="m-setup">
 <div class="dst"><div class="sgr"><i></i><s></s></div><div class="cnm wd" id="s-big"></div><i class="spc" id="s-pic"></i><canvas class="swt" id="s-air" width="1220" height="716"></canvas>
  <div class="stg f"><b class="wd" id="s-tf"></b>Front grip</div><div class="stg r"><b class="wd" id="s-tr"></b>Rear grip</div><div class="stg u">Floor suction<b class="wd" id="s-tu"></b></div></div>
 <div class="dsc"></div><i class="hbar"></i><i class="hbar r"></i>
 <h1 class="dti wd" id="s-ttl"></h1><div class="stp" id="s-steps"></div>
 <section class="spn" data-st="0" id="s-race"></section><section class="spn" data-st="1" id="s-ty"></section><section class="spn" data-st="2" id="s-car"></section>
 <div class="sfo" id="s-foot"></div>
 <button class="dgo wd" data-cont id="s-go"></button>
 <div class="hky"><kbd class="key">↑</kbd><kbd class="key">↓</kbd><kbd class="key">←</kbd><kbd class="key">→</kbd><kbd class="pad">✥</kbd><span>Change</span><kbd class="key">Q</kbd><kbd class="key">E</kbd><kbd class="pad">LB</kbd><kbd class="pad">RB</kbd><span>Step</span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd><span>Continue</span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd><span>Back</span></div></section>
${hubHTML()}
<div class="busy" id="m-busy"></div>`;

  const S=cfg.setup;
  const drv=()=>playerDriver();
  let cur=null,mapTok=0;
  // the pictures of Grand Prix and Race now take turns, in a new order every time; during a weekend its circuit comes first
  const GPPICS=['monza','garage','marina_bay','pit','spa','yas_marina','bahrain','mara_de_aris','interlagos','mexico',...(TRACKS.some(t=>t.id==='vegas')?['vegas']:[])],pics={gp:[],now:[]};let gpT=0;
  const gpNext=()=>{if(cur==='main'&&$('menu').classList.contains('on')&&!document.hidden)for(const[k,sel]of[['gp','[data-go=gp]'],['now','[data-now]']]){const Q=pics[k],P=k==='gp'?GPPICS:GPPICS.filter(p=>p!=='garage'&&p!=='pit');
    if(Q.length<2)Q.push(...P.filter(p=>p!==Q[0]).sort(()=>Math.random()-.5));
    const src=`assets/ui/home/gp_${Q.shift()}_e.jpg`,i=new Image();i.onload=()=>{const L=root.querySelectorAll(`#m-main ${sel} u.sl`),n=L[0].classList.contains('on')?1:0;L[n].style.backgroundImage=`url(${src})`;L[n].classList.add('on');L[1-n].classList.remove('on')};i.src=src}};
  function gpShow(){const w=GP.weekend();if(w&&GPPICS.includes(w.track))pics.gp=[w.track];clearInterval(gpT);gpT=setInterval(gpNext,6000);setTimeout(gpNext,30)}
  // the studio picture of the player's driver; without one, the driver alone
  let heroOf='';
  function hero(code){if(heroOf===code)return;heroOf=code;const go=(src,cut,no)=>{const i=new Image();i.onload=()=>{if(heroOf!==code)return;const L=root.querySelectorAll('.hbg'),n=L[0].classList.contains('on')?1:0;L[n].style.backgroundImage=`url(${src})`;L[n].classList.toggle('cut',cut);L[n].classList.add('on');L[1-n].classList.remove('on')};i.onerror=()=>no&&no();i.src=src};
    go(`assets/ui/home/hero/${code}.webp`,false,()=>go(`assets/ui/drivers/full/${code}.webp`,true))}
  const teamIdx=()=>Math.max(0,TEAMS.findIndex(t=>t.id===playerTeam()));
  let trackIdx=Math.max(0,TRACKS.findIndex(t=>t.id===cfg.track&&!t.soon));
  const flow=()=>gp?['main','driver','team','track','setup']:['main','track','driver','team'];   // Race now: one screen, from which the driver and the car can be changed; the car's setup is in the garage
  let gp=false,step=0,sure=0,after=null;   // gp: choosing for a Grand Prix weekend; step: 0 race, 1 tyres, 2 car
  const team=()=>TEAMS[teamIdx()];

  // the corner: level, coins and how far it is to the next level
  const COIN='<svg viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="14" fill="#e8a90c" stroke="#ffe27a" stroke-width="1.6"/><circle cx="15" cy="15" r="9.6" fill="#ffd21f"/><path d="M12 20 15 10h4L16 20z" fill="#9a6a00"/></svg>',num=n=>Math.round(n).toLocaleString('en-US');
  function paintLevel(c,plate=c){const l=levelOf(profile.xp),[a,b]=levelSpan(l),e=$('h-lv');e.style.setProperty('--c',c);e.style.setProperty('--p',plate);   // plate: a darker one where the team's colour is too pale under white letters
    e.title=`${num(b-profile.xp)} XP to level ${l+1}`;e.innerHTML=`<div class="n"><small>Level</small><b class="wd">${l}</b></div><div class="r"><p>${COIN}<strong class="wd" aria-label="${num(profile.coins)} coins">${profile.coins<1e6?num(profile.coins):(Math.floor(profile.coins/1e4)/100).toFixed(2)+'M'}</strong></p><u><i style="width:${Math.max(0,Math.min(100,(profile.xp-a)/(b-a)*100))}%"></i></u></div>`}
  // the driver of the home screen, his car and his name. He changes after 5 minutes at the latest: at once when the player comes back
  // to it later than that, or while it is open. The time starts again when the player picks a driver
  const DRV_EVERY=3e5;let drvAt=performance.now(),drvOf='';
  function paintMe(){const P=drv();if(P.code!==drvOf){drvOf=P.code;drvAt=performance.now()}
    const T=TEAMS.find(t=>t.id===P.team)||team(),[first,...rest]=P.name.split(' ');
      paintLevel(NAMEC[T.id]||T.color,{racing_bulls:'#7d9bee',cadillac:'#666e78'}[T.id]);$('h-sub').textContent='A random race, or one of your own choice';
      const cap=$('h-cap');cap.style.setProperty('--tc',NAMEC[T.id]||T.color);cap.innerHTML=`<b class="wd">${P.num}</b><div><small class="wd">${esc(first)}</small><strong class="wd">${esc(rest.join(' '))}</strong></div>`;
      cap.style.animation='none';cap.offsetWidth;cap.style.animation='';hero(P.code)}
  setInterval(()=>{if(cur!=='main'||document.hidden||!root.classList.contains('on')||performance.now()-drvAt<DRV_EVERY)return;
    drvAt=performance.now();rollDriver();const i=new Image();i.onload=i.onerror=()=>{if(cur==='main')paintMe()};i.src=`assets/ui/home/hero/${drv().code}.webp`},2000);
  function show(name,arg){
    root.querySelectorAll('[data-mode]').forEach(e=>e.textContent=gp?'Grand Prix':'Race now');
    if(name!=='setup')tunnel.stop();
    root.querySelectorAll('.scr').forEach(s=>s.classList.toggle('on',s.id==='m-'+name));cur=name;
    if(name==='main'){if(drv().code===drvOf&&performance.now()-drvAt>DRV_EVERY)rollDriver();paintMe();
      gpShow();
      {const w=GP.weekend(),s=w&&GP.current();$('h-gp').textContent=s?`Next: ${s.id==='R'?'the race':s.id==='S'?'the sprint':s.type==='practice'?'practice':s.id} at the ${GP.gpName()}`:'A whole weekend: practice, qualifying and the race'}
      requestAnimationFrame(()=>focusFirst())}
    else requestAnimationFrame(()=>{const s=root.querySelector(gp?':is(#m-driver,#m-team,#m-track,#m-gpn).on .sel':':is(#m-driver,#m-team).on .sel')||root.querySelector('.scr.on [data-cont]');if(s&&(document.activeElement===document.body||!document.activeElement.offsetParent))s.focus({preventScroll:true})});
    if(name==='driver'){paintDriver(true)}
    if(name==='team'){paintTeam()}
    if(name==='track')showTrack(true);
    if(name==='setup'){step=0;fitTyre();openSetup()}
    if(name==='gp'){sure=0;showHub()}else clearInterval(newsT);
    if(name==='gpn')showNews(newsAt,true);
    if(name==='gpr'){after=!!arg&&arg[0]!=='=';paintResult(String(arg).replace('=',''),after,'Level '+levelOf(profile.xp))}
    if(name!=='track'){kPics.stop();if(tmap)tmap.map.stop()}if(name!=='gp'){gPics.stop();if(gmap)gmap.map.stop()}
  }
  // driver
  // driver: pick a real 2026 grid driver (custom drivers come with multiplayer); the team follows the driver
  const r100=v=>Math.round(Math.max(40,Math.min(99,v)));
  $('d-strip').innerHTML=DRIVERS.map((d,i)=>`<button class="dt${DRIVERS[i+1]&&DRIVERS[i+1].team===d.team?'':' e'}" data-drv="${d.code}" style="--k:${NAMEC[d.team]||TEAMS.find(t=>t.id===d.team).color}" aria-label="${esc(d.name)}"><i style="background-image:url(assets/ui/drivers/full/${d.code}.webp)"></i><s></s></button>`).join('');
  // numbers count up when the driver changes
  function countUp(root){root.querySelectorAll('[data-to]').forEach(el=>{const to=+el.dataset.to,from=+(el.dataset.from||0),t0=performance.now();
    const step=now=>{const k=Math.min(1,(now-t0)/550),e=1-Math.pow(1-k,3);el.textContent=Math.round(from+(to-from)*e);if(k<1)requestAnimationFrame(step)};requestAnimationFrame(step)})}
  let lastStats=null;
  // the ratings of a driver, his overall score and the grid average; the meters run from 60 to 100, so differences show
  const rate=d=>{const pace=r100(60+(d.skill-0.9)/0.1*39),craft=r100(60+d.aggr*39),cons=r100(60+d.cons*39);return{pace,craft,cons,ovr:Math.round((pace*2+craft+cons)/4)}};
  const RATES=DRIVERS.map(rate),meter=v=>Math.max(4,Math.min(100,(v-60)/40*100)),meanOf=k=>RATES.reduce((a,q)=>a+q[k],0)/RATES.length;
  const fitName=(h,w)=>{const f=w*parseFloat(getComputedStyle(h).fontSize)/98/h.scrollWidth;if(f<1)h.style.fontSize=`calc(${98*f}*var(--u))`};
  const backdrop=(sec,id)=>{const L=sec.querySelectorAll('.dbg'),n=L[0].classList.contains('on')?1:0;L[n].style.backgroundImage=`url(assets/ui/home/bg/${id}.webp)`;L[n].classList.add('on');L[1-n].classList.remove('on')};
  function paintDriver(load){paintMix();const d=drv(),T=team(),[first,...rest]=d.name.split(' '),k=NAMEC[T.id]||T.color,sec=$('m-driver');
    const S=rate(d),prev=lastStats||{pace:60,craft:60,cons:60,ovr:60};lastStats=S;
    sec.style.setProperty('--c',k);$('d-lv').textContent='Level '+levelOf(profile.xp);
    $('d-info').innerHTML=`<small class="wd">${esc(first)}</small><h2 class="wd">${esc(rest.join(' '))}</h2><div class="dtm"><img src="assets/ui/teams/round/${T.id}.webp" alt="">${flagSVG(d.nat)}<span>${esc(T.name)}</span></div>
      <div class="drc"><div class="dov"><span>Overall</span><b class="wd" data-to="${S.ovr}" data-from="${prev.ovr}">${prev.ovr}</b></div>
      <div class="drt">${[['Pace','pace'],['Racecraft','craft'],['Consistency','cons']].map(([n,q])=>`<div><span>${n}</span><b class="wd" data-to="${S[q]}" data-from="${prev[q]}">${prev[q]}</b><u><i style="width:${meter(prev[q])}%" data-w="${meter(S[q])}"></i></u><s style="left:${meter(meanOf(q))}%"></s></div>`).join('')}<p><s></s>Grid average</p></div></div>`;
    const info=$('d-info');fitName(info.querySelector('h2'),625);
    requestAnimationFrame(()=>{info.querySelectorAll('[data-w]').forEach(u=>u.style.width=u.dataset.w+'%');countUp(info)});
    const no=$('d-no');no.classList.toggle('one',d.num<10);no.innerHTML=`<b>${d.num}</b>`;no.style.fontSize='';const nw=no.firstChild.offsetWidth/parseFloat(getComputedStyle(no).fontSize)*640;if(nw>1040)no.style.fontSize=`calc(${640*1040/nw}*var(--u))`;   // wide numbers stay clear of the name

    const src=`url(assets/ui/drivers/big/${d.code}.webp)`,P=sec.querySelector('.dpc'),W=sec.querySelector('.dsw');P.style.backgroundImage=src;W.style.backgroundImage=src;
    if(!load)for(const e of[P,W,no,info])e.getAnimations().forEach(q=>{q.cancel();q.play()});
    backdrop(sec,T.id);
    const i=DRIVERS.indexOf(d);for(const j of[i+1,i-1]){const q=DRIVERS[(j+DRIVERS.length)%DRIVERS.length];new Image().src=`assets/ui/drivers/big/${q.code}.webp`}
    root.querySelectorAll('[data-drv]').forEach(b=>b.classList.toggle('sel',b.dataset.drv===d.code))}
  function selectDriver(code){if(code===cfg.driver)return;cfg.driver=code;if(!cfg.mix)cfg.team=DRIVERS.find(d=>d.code===code).team;saveCfg();paintDriver(false)}
  function cycleDriver(k){const i=DRIVERS.findIndex(x=>x.code===cfg.driver),n=DRIVERS[(i+k+DRIVERS.length)%DRIVERS.length];
    selectDriver(n.code);const b=root.querySelector(`[data-drv="${n.code}"]`);b&&b.focus({preventScroll:true})}
  // live preview: keyboard / gamepad focus on a driver card selects it after a short settle (holding an arrow skims through)
  let focusT=0;const previewFocus=b=>{if(!b)return;clearTimeout(focusT);
    if(b.dataset.drv&&cur==='driver')focusT=setTimeout(()=>selectDriver(b.dataset.drv),140);
    else if(b.dataset.team&&cur==='team')focusT=setTimeout(()=>selectTeam(b.dataset.team),320);   // car GLBs load: wait for the skim to settle
    else if(b.dataset.tk!=null&&cur==='track')focusT=setTimeout(()=>selectTrack(+b.dataset.tk),200);
    else if(b.dataset.story!=null&&cur==='gpn')focusT=setTimeout(()=>{if(+b.dataset.story!==newsAt)showNews(+b.dataset.story)},140)};
  root.addEventListener('focusin',e=>previewFocus(e.target.closest('[data-drv],[data-team],[data-tk],[data-story]')));
  // team
  $('t-strip').innerHTML=TEAMS.map(t=>`<button class="dt ct" data-team="${t.id}" style="--k:${NAMEC[t.id]||t.color}" aria-label="${esc(t.name)}"><i style="background-image:url(assets/ui/cars_studio/${t.id}_s.webp)"></i><img src="assets/ui/teams/round/${t.id}.webp" alt=""><s></s></button>`).join('');
  // the car's ratings: a rev counter for the overall score, three light columns for the rest; white marks are the grid average
  const rateCar=T=>{const pw=rating(T.pw),gr=rating(T.gr),ds=DRIVERS.filter(d=>seatOf(d)===T.id);return{pw,gr,pace:Math.round(ds.reduce((a,d)=>a+rate(d).pace,0)/Math.max(1,ds.length)),ovr:Math.round((pw+gr)/2)}};
  const ARC='M33.4 170A100 100 0 1 1 206.6 170';let lastTeam=null;
  function paintTeam(){paintMix();const T=team(),S=rateCar(T),all=TEAMS.map(rateCar),mean=k=>all.reduce((a,q)=>a+q[k],0)/all.length,prev=lastTeam||{pw:60,gr:60,pace:60,ovr:60},sec=$('m-team'),info=$('t-info');lastTeam=S;
    const num=k=>`<b class="wd" data-to="${S[k]}" data-from="${prev[k]}">${prev[k]}</b>`,ds=DRIVERS.filter(d=>seatOf(d)===T.id);
    sec.style.setProperty('--c',NAMEC[T.id]||T.color);$('t-lv').textContent='Level '+levelOf(profile.xp);
    info.innerHTML=`<img class="cbg" src="assets/ui/teams/round/${T.id}.webp" alt=""><h2 class="wd">${esc(T.name)}</h2><div class="cdr">${ds.map(d=>{const[f,...r]=d.name.split(' ');return`<div><u><i style="background-image:url(assets/ui/drivers/big/${d.code}.webp)"></i></u><p><b class="wd">${d.num}</b><small>${esc(f)}</small><strong>${esc(r.join(' '))}</strong></p></div>`}).join('')}</div>
      <div class="crt"><div class="cdl"><svg viewBox="0 0 240 240"><defs><mask id="t-seg"><path d="${ARC}" fill="none" stroke="#fff" stroke-width="30" stroke-dasharray="9.6 4.36"/></mask></defs><g mask="url(#t-seg)" fill="none" stroke-width="20"><path d="${ARC}" stroke="rgba(255,255,255,.15)"/><path class="on" d="${ARC}" pathLength="100" style="stroke-dasharray:${meter(prev.ovr)} 200" data-arc="${meter(S.ovr)}"/></g>
        <path d="M120 8v24" stroke="#fff" stroke-width="3.5" transform="rotate(${-120+2.4*meter(mean('ovr'))} 120 120)"/></svg>${num('ovr')}<span>Overall</span></div>
      ${[['Power','pw'],['Grip','gr'],['Pace','pace']].map(([n,k])=>`<div class="ccl">${num(k)}<u><i style="height:${meter(prev[k])}%" data-h="${meter(S[k])}"></i></u><s style="--at:${meter(mean(k))/100}"></s><span>${n}</span></div>`).join('')}</div>`;
    fitName(info.querySelector('h2'),580);
    requestAnimationFrame(()=>{info.querySelectorAll('[data-arc]').forEach(p=>p.style.strokeDasharray=p.dataset.arc+' 200');info.querySelectorAll('[data-h]').forEach(u=>u.style.height=u.dataset.h+'%');countUp(info)});
    const nm=$('t-car');nm.innerHTML=`<b>${esc(T.car.replace(/ \(.*\)/,''))}</b>`;nm.style.fontSize='';{const px=parseFloat(getComputedStyle(nm).fontSize)/300,w=nm.firstChild.offsetWidth/px;nm.style.fontSize=`calc(${Math.min(400,300*1120/w)}*var(--u))`}
    for(const e of[nm,info,$('t-spin')])e.getAnimations().forEach(q=>{q.cancel();q.play()});
    backdrop(sec,T.id);spin.set(T.id);
    root.querySelectorAll('[data-team]').forEach(b=>b.classList.toggle('sel',b.dataset.team===T.id))}
  // the car can be turned: 36 studio pictures, one every 10 degrees, fetched once the player stays on a car
  const spin=(()=>{const cv=$('t-spin'),g=cv.getContext('2d');let id='',pics=[],at=0,to=0,raf=0,wait=0,shown=null;
    const load=(src,i,own)=>{const m=new Image();m.onload=()=>{if(own!==id)return;pics[i]=m;if(i===0||pics.filter(Boolean).length>1)draw(i===0&&!shown)};m.src=src};
    function draw(force){const n=36,q=((Math.round(at)%n)+n)%n;let best=null;for(let k=0;k<=18&&!best;k++)best=pics[(q+k)%n]||pics[(q-k+n)%n];if(!best||best===shown&&!force)return;shown=best;
      const f=pics.indexOf(best),side=Math.sin((f-3)*Math.PI/18)**2,far=Math.max(0,side-.25)/.75,k=1-.25*far,W=cv.width,H=cv.height;   // side-on the car is longest: it stands a little further away
      g.clearRect(0,0,W,H);g.drawImage(best,W*(.47*(1-k)-.055*far),H*.72*(1-k),H*k*best.width/best.height,H*k)}
    function step(){raf=0;at+=(to-at)*.22;if(Math.abs(to-at)<.02)at=to;draw();if(at!==to)raf=requestAnimationFrame(step)}
    function rest(){clearTimeout(wait);const own=id;for(let i=1;i<36;i++)if(!pics[i])load(`assets/ui/cars_spin/${own}/${String(i).padStart(2,'0')}.webp`,i,own)}
    let asked='';const need=()=>{if(asked!==id){asked=id;rest()}};
    return{set(t){if(t===id)return;id=t;pics=[];shown=null;at=to=0;asked='';load(`assets/ui/cars_studio/${t}.webp`,0,t);clearTimeout(wait);wait=setTimeout(need,900)},
      by(px){need();to+=px/30;if(!raf)raf=requestAnimationFrame(step)},drop(){id='';pics=[];shown=null;clearTimeout(wait)}}})();
  // the switch on both screens, with who changes seats
  function paintMix(){const s=swapDriver(),sn=d=>esc(d.name.split(' ').slice(1).join(' '));root.querySelectorAll('.dmx').forEach(b=>{b.classList.toggle('any',!!cfg.mix);b.setAttribute('aria-label',cfg.mix?'Car: any team':'Car: own team');
    if(!b.firstChild)b.innerHTML=`<em></em><span class="msw"><i></i><b><img alt="">Own team</b><b><u>${TEAMS.map(t=>`<s style="background:${NAMEC[t.id]||t.color}"></s>`).join('')}</u>Any team</b></span>`;
    b.querySelector('img').src=`assets/ui/teams/round/${drv().team}.webp`;b.querySelector('em').textContent=cfg.mix&&s?`${sn(drv())} swaps seats with ${sn(s)}`:'Choose car from'})}
  root.querySelectorAll('.dmx').forEach(b=>b.onclick=()=>{cfg.mix=!cfg.mix;cfg.team=drv().team;saveCfg();if(cur==='team')paintTeam();else paintDriver(false)});
  function selectTeam(id){if(id===playerTeam())return;cfg.team=id;if(!cfg.mix&&drv().team!==id)cfg.driver=DRIVERS.find(d=>d.team===id).code;saveCfg();paintTeam()}
  function cycleTeam(k){const i=TEAMS.findIndex(t=>t.id===cfg.team),n=TEAMS[(i+k+TEAMS.length)%TEAMS.length];selectTeam(n.id);
    const b=root.querySelector(`[data-team="${n.id}"]`);b&&b.focus({preventScroll:true})}
  // track
  const maps=new Map();
  const mapData=id=>maps.get(id)||(maps.set(id,fetch(new URL(`../track/data/${trackInfo(id)?.data||id}.json`,import.meta.url)).then(r=>r.ok?r.json():null).then(d=>rotateStart(d,trackInfo(id)?.startAt)).then(d=>d&&{pts:d.pts,length:d.length,elev:d.elev,model:!!d.model}).catch(()=>null)),maps.get(id));
  // ---- the circuit screen: the circuit in 3D (trackmap.js) and its facts, start time and weather, small pictures of all circuits ----
  $('k-strip').innerHTML=TRACKS.map((t,i)=>`<button data-tk="${i}" aria-label="${esc(t.name)}" style="background-image:url(assets/ui/circuits/${t.data||t.id}_epic.jpg)"><i>${t.flag}</i></button>`).join('');
  const kPics=backPictures($('m-track')),gPics=backPictures($('m-gp'));
  let tmap=null,gmap=null,drop='';   // drop: the list that is open, tod or wx
  const WXL=[['random','Random'],['dry','Dry'],['light','Light rain'],['heavy','Heavy rain'],['mixed','Changing']];
  const AGG=[['low','Low',GREEN],['medium','Medium',YELLOW],['high','High',RED]],GRIDS=[2,6,10,16,22];   // 22 = the full field (11 teams x 2)
  const dot=c=>`<em class="tdo" style="--k:${c}"></em>`;
  const timesOf=T=>T.times?[...T.times.map(t=>[t,clockAt(T.id,t)]),['random','Random']]:[['day',clockAt(T.id)]],timeNow=T=>!T.times?'day':cfg.todRnd?'random':T.times.includes(timeOf.v)?timeOf.v:T.times[0],wxNow=()=>cfg.wxRnd?'random':cfg.weather||'dry';
  const bigName=(el,w)=>{const h=el.querySelector('h2'),f=w*parseFloat(getComputedStyle(h).fontSize)/98/h.offsetWidth;if(f<1)h.style.fontSize=`calc(${98*f}*var(--u))`};
  // what can be chosen under the circuit: [key, name, choices, the one chosen, its picture]. Race now has the race's own choices too
  const sky=v=>icon(v==='dry'?'day':v),choices=()=>{const T=TRACKS[trackIdx];return[['tod','Start time',timesOf(T),timeNow(T),sky],['wx','Weather',WXL,wxNow(),sky],...gp?[]:[
    ['lvl','Difficulty',LVL,cfg.aiLevel||'medium',levelBars],['agg','Aggression',AGG,cfg.aiAggr||'medium',v=>dot((AGG.find(q=>q[0]===v)||AGG[1])[2])],
    ['cars','Cars',GRIDS.map(n=>[n,n+' cars']),GRIDS.includes(cfg.grid)?cfg.grid:2,()=>''],['len','Race length',RACE_LENS.map(p=>[p,raceLaps(T,p)+' laps']),cfg.raceLen||5,()=>'']]]};
  const choose=(k,v)=>{({tod:setTime,wx:setWeather,lvl:v=>cfg.aiLevel=v,agg:v=>cfg.aiAggr=v,cars:v=>cfg.grid=+v,len:v=>cfg.raceLen=+v})[k](v);if(!gp&&(k==='tod'||k==='wx'))cfg.nowOwn=true;saveCfg()};
  function paintSky(){const it=(k,name,L,v,ic)=>{const[,n]=L.find(q=>q[0]===v)||L[0],one=L.length<2;
      return`<div>${drop===k?`<div class="tpo">${L.map(([o,l])=>`<button data-${k}="${o}" class="${o===v?'on':''}">${ic(o)}${l}</button>`).join('')}</div>`:''}<span>${name}</span><button class="tdr" data-drop="${k}" ${one?'disabled':''} aria-label="${name}: ${n}" aria-expanded="${drop===k}">${ic(v)}${n}${one?'':'<i></i>'}</button></div>`};
    $('k-cfg').innerHTML=choices().map((c,i)=>(i===2?'<hr>':'')+it(...c)).join('')}
  function setDrop(k){if(k==='tod'&&!TRACKS[trackIdx].times)return;const was=drop;drop=drop===k?'':k;paintSky();refocus(drop?`[data-${drop}].on`:`[data-drop="${was}"]`)}
  function setTime(v){const L=TRACKS[trackIdx].times;if(!L)return;cfg.todRnd=v==='random';if(!cfg.todRnd)cfg.tod=timeOf.v=v;else if(!L.includes(timeOf.v))timeOf.v=L[0];saveCfg()}
  // the wheel over start time or weather goes through the choices
  $('k-cfg').addEventListener('wheel',e=>{const b=e.target.closest('#k-cfg>div'),d=b&&b.querySelector('[data-drop]');if(!d||d.disabled)return;e.preventDefault();const now=performance.now();if(now-(setDrop.t||0)<140||Math.abs(e.deltaY)<2)return;setDrop.t=now;
    const k=d.dataset.drop,[,,L,v]=choices().find(c=>c[0]===k),i=Math.max(0,Math.min(L.length-1,L.findIndex(q=>q[0]===v)+Math.sign(e.deltaY)));if(L[i][0]!==v){choose(k,L[i][0]);paintSky()}},{passive:false});
  async function drawMap(cv,T,get,on){const d=await mapData(T.id);if(!d||!on())return d;maps.get(T.id).done=d;const m=get();if(m.of!==T.id){m.of=T.id;m.map.set(d,T)}else m.map.wake();return d}
  async function showTrack(){const T=TRACKS[trackIdx],my=++mapTok,d0=maps.get(T.id)&&maps.get(T.id).done;drop='';
    root.querySelectorAll('[data-tk]').forEach(b=>b.classList.toggle('sel',+b.dataset.tk===trackIdx));$('k-lv').textContent='Level '+levelOf(profile.xp);kPics.show(T.id);
    $('m-track').classList.toggle('now',!gp);$('k-ttl').textContent=gp?'Choose your circuit':'Race now';$('k-go').innerHTML=`${gp?'Continue':'Start race'} <span>›</span>`;{const D=drv(),q=TEAMS[teamIdx()];$('k-drv').innerHTML=`<img src="assets/ui/teams/round/${q.id}.webp" alt=""><span><b class="wd">${esc(D.name)}</b><small>${esc(q.name)}. Change ›</small></span>`}
    if(cfg.track!==T.id){cfg.track=T.id;saveCfg()}
    const km=d=>d?(d.length/1000).toFixed(3)+' km':'–';
    $('k-info').innerHTML=`<p class="tcy wd">${flagSVG(T.flag)}${esc(T.id==='bahrain'?'Sakhir':T.country)}</p><h2 class="wd">${esc(T.name.replace(/-.*/,''))}</h2><div class="tfx"><div><span>Length</span><b class="wd" id="k-km">${km(d0)}</b></div><div><span>Turns</span><b class="wd">${TURNS[T.id]||'–'}</b></div><div><span>Grand Prix</span><b class="wd">${T.laps} laps</b></div></div>`;
    bigName($('k-info'),690);paintSky();
    const d=await drawMap($('k-map'),T,()=>tmap??={map:createTrackMap($('k-map'),{active:()=>cur==='track'&&!setOpen()})},()=>my===mapTok&&cur==='track');if(d&&my===mapTok&&$('k-km'))$('k-km').textContent=km(d)}
  // the weekend, with the circuit drawn before the first session, and its news changing by itself
  let newsAt=0,newsT=0;
  function showHub(){const w=GP.weekend();if(!w)return;gPics.show(w.track);newsAt=0;paintHub('Level '+levelOf(profile.xp));bigName($('gp-b'),760);
    clearInterval(newsT);newsT=setInterval(()=>{if(cur!=='gp'||document.hidden)return;newsAt=paintHeadline(newsAt+1)},6000);
    if(!$('gp-map').hidden)drawMap($('gp-map'),trackInfo(w.track),()=>gmap??={map:createTrackMap($('gp-map'),{active:()=>cur==='gp'&&!setOpen()})},()=>cur==='gp')}
  function showNews(i,load){newsAt=paintNews(i,load,'Level '+levelOf(profile.xp))}
  function cycleNews(k){const n=root.querySelectorAll('#gn-s button').length;if(!n)return;showNews((newsAt+k+n)%n);refocus(`[data-story="${newsAt}"]`)}
  function selectTrack(i){if(i===trackIdx)return;trackIdx=i;if(!gp)cfg.nowOwn=true;showTrack(false)}
  // Race now, Randomize: another circuit than the last one, a time of day and the weather. Difficulty, cars and length stay the player's
  async function roll(){let o=TRACKS.filter(t=>!t.soon);if(net.off){const k=await Promise.all(o.map(hasTrack)),h=o.filter((t,i)=>k[i]);if(h.length)o=h}   // without internet: the circuits kept on the device
    if(o.length>1)o=o.filter(t=>t.id!==cfg.lastNow);const T=o[Math.random()*o.length|0];cfg.lastNow=T.id;cfg.nowOwn=false;trackIdx=TRACKS.indexOf(T);
    if(T.times)setTime(T.times[Math.random()*T.times.length|0]);cfg.wxRnd=true;rollWeather();setWeather(cfg.weather)}
  function setWeather(v){cfg.wxRnd=v==='random';if(cfg.wxRnd)v='dry';cfg.weather=v;const wetT=S.tyre==='inter'||S.tyre==='wet';if(v==='light')S.tyre='inter';else if(v==='heavy')S.tyre='wet';else if(wetT)S.tyre='mid';saveCfg()}
  function cycleTrack(k){const i=(trackIdx+k+TRACKS.length)%TRACKS.length;selectTrack(i);const b=root.querySelector(`[data-tk="${i}"]`);b&&b.focus({preventScroll:true})}
  // setup
  // race settings (setup screen): length, number of cars, AI difficulty / aggression, weather
  // ---- setup in three steps: race, tyres, car. One colour per thing, the car shows the part a slider changes ----
  const lapT=t=>({bahrain:98,spa:110,monza:85,marina_bay:101,yas_marina:93,mara_de_aris:98,interlagos:77,mexico:83,vegas:98})[t.id]||95;   // a lap of the medium rivals, s
  const mins=(t,p)=>Math.max(1,Math.round((raceLaps(t,p)*lapT(t)+25)/60))+' min';
  const bestTyre=()=>cfg.wxRnd||cfg.weather==='mixed'?'mid':{light:'inter',heavy:'wet'}[cfg.weather]||((cfg.raceLen||5)<=5?'soft':'mid');
  function fitTyre(){const w=cfg.weather,rainT=S.tyre==='inter'||S.tyre==='wet';if(!cfg.wxRnd&&w==='dry'&&rainT){S.tyre='mid';saveCfg()}}
  // the car of the setup screen: in the studio for the race and the tyres, in the wind tunnel for its own settings
  const tunnel=createTunnel($('s-air'));
  const seg=(name,list,cur)=>`<div class="sgm">${list.map(([v,l,c])=>`<button data-rs="${name}" data-v="${v}" class="${String(v)===String(cur)?'on':''}" style="--k:${c}">${l}</button>`).join('')}</div>`;
  function openSetup(){const T=team();$('m-setup').style.setProperty('--c',NAMEC[T.id]||T.color);$('s-pic').style.backgroundImage=`url(assets/ui/cars_studio/${T.id}.webp)`;tunnel.set(T.id);big='';paintSetup()}
  // the large word behind the car
  let big='';function bigWord(w,c){const nm=$('s-big');nm.style.color=c||'';if(w===big)return;big=w;if(!w){nm.textContent='';return}nm.innerHTML=`<b>${esc(w)}</b>`;nm.style.fontSize='';const px=parseFloat(getComputedStyle(nm).fontSize)/300,wd=nm.firstChild.offsetWidth/px;if(wd)nm.style.fontSize=`calc(${Math.min(330,300*1040/wd)}*var(--u))`;nm.getAnimations().forEach(q=>{q.cancel();q.play()})}
  const pcent=v=>Math.abs(v)<.05?'0%':(v>0?'+':'−')+Math.abs(v).toFixed(1)+'%';
  function paintSetup(){const t=trackInfo(cfg.track),T=[gp?'Weekend':'Race','Tyres','Car'],sec=$('m-setup'),len=cfg.raceLen||5;
    $('s-ttl').textContent=gp?'Weekend setup':'Race setup';sec.dataset.step=step;
    $('s-steps').innerHTML=T.map((n,i)=>gp||i!==1?`<button class="${i===step?'on':''}" data-step="${i}">${n}</button>`:'').join('');
    root.querySelectorAll('#m-setup .spn').forEach(e=>e.classList.toggle('off',+e.dataset.st!==step));
    const H=(n,x)=>`<h4>${n}</h4>${x}`,cell=(n,v,to,c)=>`<${to?'button data-jump="'+to+'"':'div'} class="sfc"><span>${n}</span><b class="wd"${c?` style="color:${c}"`:''}>${esc(v)}</b></${to?'button':'div'}>`;
    if(step===0){const lv=LVL.find(q=>q[0]===(cfg.aiLevel||'medium'))||LVL[1],n=gp?GP.FIELDS.includes(cfg.gpCars)?cfg.gpCars:22:Math.max(2,cfg.grid||2);
      $('s-race').innerHTML=H('Race length',seg('len',RACE_LENS.map(p=>[p,gp?raceLaps(t,p)+(p===RACE_LENS[0]?' laps':''):p+'%',BLUE]),len))+H('Cars',seg(gp?'gpn':'cars',(gp?GP.FIELDS:GRIDS).map(q=>[q,q,VIOLET]),n))
        +H('Difficulty',seg('level',LVL,lv[0]))+H('Aggression',seg('aggr',AGG,cfg.aiAggr||'medium'));
      bigWord('');
      $('s-foot').innerHTML=(gp?cell('Circuit',t.name,'track')+cell('Weather',cfg.wxRnd?'Random':WEATHER[cfg.weather]||'Dry','track'):'')+cell('About',mins(t,len))+cell('Grid',n+' cars')+cell('Difficulty',lv[1],'',lv[2])}
    if(step===1){const b=bestTyre(),w=cfg.wxRnd||cfg.weather==='mixed'?'dry':cfg.weather||'dry',O=[...TYRES].sort((x,y)=>(y.id===b)-(x.id===b)||GRIP[w][y.id]-GRIP[w][x.id]),n=raceLaps(t,len),wet={light:.5,heavy:1}[w]||0,mt=(n,k)=>`<span class="mt">${n}<u><i style="width:${k}%"></i></u></span>`,q=TYRES.find(x=>x.id===S.tyre)||TYRES[1];
      $('s-ty').innerHTML=H(`Your tyres for the race start<small>Race: ${n} lap${n>1?'s':''}</small>`,`<div class="t5">${O.map(q=>`<button class="${S.tyre===q.id?'on':''}" data-tyre="${q.id}" style="--k:${q.c};--c:${q.c}">${TYRE_SVG}<div><b>${q.n}${q.id===b?'<mark>Best today</mark>':''}</b><small>${q.d}</small></div>${mt('Grip today',GRIP[w][q.id])}${mt(lapRange(q.id,t,n,wet),Math.min(100,tyreLaps(q.id,t,n,wet)[1]/n*100))}</button>`).join('')}</div>`);
      bigWord(q.n,q.c);$('s-foot').innerHTML=cell('Circuit',t.name,'track')+cell('Weather',cfg.wxRnd?'Random':WEATHER[cfg.weather]||'Dry','track')+(cfg.wxRnd||cfg.weather==='mixed'?'<p>If this tyre is wrong for the day,<br>the team fits the right one.</p>':'')}
    if(step===2){const id=presetOf(S),E=$('s-car');
      if(!E.firstChild||E.dataset.k!==id){E.dataset.k=id;const f=document.activeElement&&document.activeElement.id;E.innerHTML=presets(S)+SLIDERS.map(s=>slider(s,S[s.k],'s')).join('');if(f&&f.startsWith('s-')&&$(f))$(f).focus({preventScroll:true})}
      else{for(const s of SLIDERS)moveSlider(E,s,S[s.k]);movePresets(E,S)}
      const P=tunnel.go(S,inHand()),pw=team().pw,a=effects(SETUP_DEFAULT,pw),e=effects(S,pw);$('s-tf').textContent=pcent(P.front);$('s-tr').textContent=pcent(P.rear);$('s-tu').textContent=pcent(P.floor);
      if(!$('s-foot').querySelector('.sgz'))$('s-foot').innerHTML=EFFECTS.map(([k,n])=>`<div class="sgz" data-e="${k}"><span>${n}</span><b class="wd"></b><u><i></i></u></div>`).join('');
      for(const[k,,un,span]of EFFECTS){const d=e[k]-a[k],z=Math.abs(d)<.05,c=$('s-foot').querySelector(`[data-e="${k}"]`),w=z?0:Math.min(50,Math.abs(d)/(span*1.6)*50),i=c.querySelector('i');c.querySelector('b').innerHTML=k==='top'?`${Math.round(e.top)}<small>km/h</small>`:pcent(d);i.style.width=w+'%';i.style.left=(d<0?50-w:50)+'%';i.className=d<0?'dn':''}
      tunnel.start()}else tunnel.stop();
    $('s-go').innerHTML=`${step<2?T[gp?step+1:2]:gp?'Start weekend':'Done'} <span>›</span>`}
  // the part of the car a setting changes lights up while it is in hand
  const inHand=()=>{const a=document.activeElement,g=a&&a.closest&&a.closest('#s-car [data-sl]');return g?g.dataset.sl:null};
  $('s-car').addEventListener('pointerover',e=>{const g=e.target.closest('[data-sl]');tunnel.light(g?g.dataset.sl:inHand())});$('s-car').addEventListener('pointerleave',()=>tunnel.light(inHand()));for(const n of['focusin','focusout'])$('s-car').addEventListener(n,()=>requestAnimationFrame(()=>tunnel.light(inHand())));
  $('s-car').addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;S[k]=+e.target.value;saveCfg();paintSetup()});
  function setStep(n){if(!gp&&n===1)n=step?0:2;step=Math.max(0,Math.min(2,n));paintSetup();$('s-go').focus({preventScroll:true})}
  let starting=false;   // a second press while the race loads does nothing
  async function start(id){if(starting)return;starting=true;busy('Loading '+trackInfo(id).name+'…');try{await onStart(id)}finally{starting=false;busy('')}}
  root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b&&drop&&cur==='track')setDrop(drop);if(!b||b.disabled)return;const ds=b.dataset;
    if(ds.go==='gp'){gp=true;show(GP.weekend()&&!GP.isOver()?'gp':'driver')}
    if(ds.settings!=null){onSettings();requestAnimationFrame(()=>{const c=$('close');c&&c.focus()})}
    if(ds.now!=null){gp=false;if(!cfg.nowOwn)await roll();else trackIdx=Math.max(0,TRACKS.findIndex(t=>t.id===cfg.track&&!t.soon));if(cur==='main')show('track')}   // Race now: another race every time, until the player makes one
    if(ds.back!=null)back();
    if(ds.drv)selectDriver(ds.drv);
    if(ds.team)selectTeam(ds.team);
    if(ds.tk!=null)selectTrack(+ds.tk);
    {const k=cur==='track'&&['tod','wx','lvl','agg','cars','len'].find(k=>ds[k]);if(k){choose(k,ds[k]);setDrop(k);if(k==='cars')sit.ask(cfg.grid===22,()=>refocus('[data-drop="cars"]'),true);return}}
    if(ds.drop)setDrop(ds.drop);else if(drop){drop='';if(cur==='track')paintSky()}
    if(ds.roll!=null){await roll();if(cur==='track')showTrack()}
    if(ds.pilot!=null)show('driver');
    if(ds.news!=null)show('gpn');
    if(ds.story)showNews(+ds.story);
    if(ds.step)setStep(+ds.step);
    if(ds.jump){if(ds.jump==='0')setStep(0);else show(ds.jump)}
    if(ds.gpnew!=null){if(ds.sure==null&&!sure){sure=1;b.querySelector('span').textContent='Sure? This weekend is deleted';return}GP.dropWeekend();onLeaveWeekend();gp=true;show('driver');return}
    if(ds.gpgo!=null){busy('Loading '+trackInfo(GP.weekend().track).name+'…');try{await onSession()}finally{busy('')}return}
    if(ds.gpskip!=null){b.disabled=true;b.textContent='Working out the times…';onSkip()}
    if(ds.gpres)show('gpr','='+ds.gpres);
    if(ds.gphub!=null){show('gp');return}
    if(ds.gpquit!=null){onLeaveWeekend();show('main')}
    if(ds.tyre){S.tyre=ds.tyre;saveCfg();paintSetup();refocus(`[data-tyre="${ds.tyre}"]`)}
    if(ds.rs&&cur==='setup'){const v=ds.v;({len:()=>cfg.raceLen=+v,cars:()=>cfg.grid=+v,gpn:()=>cfg.gpCars=+v,level:()=>cfg.aiLevel=v,aggr:()=>cfg.aiAggr=v})[ds.rs]?.();saveCfg();paintSetup();const re=()=>refocus(`[data-rs="${ds.rs}"][data-v="${v}"]`);re();if(ds.rs==='cars')sit.ask(cfg.grid===22,re,true)}
    if(ds.preset&&ds.preset!=='custom'){Object.assign(S,PRESETS.find(p=>p.id===ds.preset).v);saveCfg();paintSetup();refocus(`[data-preset="${ds.preset}"]`)}
    if(ds.cont!=null&&ds.gpgo==null&&ds.gpnew==null){if(cur==='track'&&!gp){const T=TRACKS[trackIdx];if(T.times&&!T.times.includes(timeOf.v))timeOf.v=T.times[0];sit.ask(cfg.grid===22,()=>start(T.id));return}
      if(cur==='setup'){if(step<2)setStep(step+1);else if(gp){sit.ask((GP.FIELDS.includes(cfg.gpCars)?cfg.gpCars:22)===22,()=>{GP.newWeekend(cfg.track);show('gp')},true)}else show('main')}
      else{const to=flow()[flow().indexOf(cur)+1]||'track';sit.ask(!gp&&cfg.grid===22,()=>show(to))}}});
  const sit=createSitOut(root);
  const refocus=q=>{const e=root.querySelector('.scr.on '+q);e&&e.focus({preventScroll:true})};
  // ---- keyboard + gamepad navigation: arrows / d-pad / left stick move focus spatially, Enter / A select, Esc / B back ----
  const setOpen=()=>$('set').style.display==='block';
  const scope=()=>setOpen()?$('set'):sit.on?sit.box:news.on?news.box:drop&&cur==='track'&&$('k-cfg').querySelector('.tpo')||root.querySelector('.scr.on');
  const focusables=()=>inside(scope());
  function focusFirst(){const s=root.querySelector('#m-main .hb.on')||root.querySelector(GP.weekend()?'#m-main [data-go=gp]':'#m-main .hb');if(!s)return;s.classList.add('on');s.focus({preventScroll:true})}
  function move(dx,dy){const els=focusables();if(!els.length)return;let a=document.activeElement;
    if(!els.includes(a)){a=['.go','.hb.on','.sel','[data-cont]','.on'].map(q=>scope().querySelector(q)).find(e=>els.includes(e))||els[0];a.focus({preventScroll:true});mark(a);return}
    if(dy&&a.dataset.scroll!=null){const p=a.closest('.st-body'),t=p.scrollTop;p.scrollTop+=dy*130;if(p.scrollTop!==t)return}   // a page of text: up / down reads it
    if(a.closest('.strip'))a.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    let best=pick(els,a,dx,dy);if(best&&best.matches('.dt,.tsm button,.tnt button')&&!a.matches('.dt,.tsm button,.tnt button'))best=root.querySelector('.scr.on :is(.dt,.tsm button,.tnt button).sel')||best;
    // setup: into a row of choices means to the one chosen; along the row chooses
    {const row=best&&!setOpen()&&best.closest('#m-setup .sgm,#m-setup .t5,#m-setup .pre'),same=row&&row.contains(a);if(row&&!same)best=row.querySelector('.on')||best;else if(same&&!row.matches('.pre')){best.click();return}}
      // back to the row: to the driver or car chosen, not the nearest one
    if(best){best.focus({preventScroll:true});mark(best);previewFocus(best);best.scrollIntoView({block:'nearest',inline:'nearest'})}}
  function back(){if(setOpen()){$('close').click();return}if(sit.on)return sit.close();if(news.on)return news.close();if(!cur||cur==='main')return;if(cur==='setup'&&step>0){setStep(step-1);return}if(drop&&cur==='track'){setDrop(drop);return}if(cur==='gpr'||cur==='gpn'){show('gp');return}if(cur==='gp'){onLeaveWeekend();show('main');return}show(flow()[Math.max(0,flow().indexOf(cur)-1)])}
  const news=initUpdate(root,$('m-main'));   // update notice, What's new
  // one remembered selection on the main list: hover and keyboard focus are the same state
  function mark(b){if(!b||!b.matches('.hb'))return;root.querySelectorAll('.hb.on').forEach(x=>x!==b&&x.classList.remove('on'));b.classList.add('on')}
  root.addEventListener('focusin',e=>mark(e.target.closest('.hb')));
  root.addEventListener('pointerover',e=>{const b=e.target.closest('.hb');if(b&&!b.classList.contains('on')){b.focus({preventScroll:true});mark(b)}});
  const DIRS={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  // one key (or a button of the gamepad) for the small things of a screen
  const NOWKEYS={r:'[data-roll]',d:'[data-pilot]','#2':'[data-roll]','#3':'[data-pilot]'},KEYS={get track(){return gp?this.gpTrack:NOWKEYS},gpTrack:{t:'[data-drop=tod]',w:'[data-drop=wx]','#2':'[data-drop=tod]','#3':'[data-drop=wx]'},gp:{s:'[data-gpskip]',p:'[data-news]',n:'[data-gpnew]','#2':'[data-gpskip]','#3':'[data-news]'}},press=q=>{const b=root.querySelector('.scr.on '+q);if(b&&!b.disabled)b.click()};
  // Enter (A) on the driver, team or circuit that is already chosen goes on to the next screen
  const goOn=f=>{const c=f&&f.matches&&f.matches('[data-drv].sel,[data-team].sel,[data-tk].sel,#m-setup [data-rs].on,#m-setup [data-tyre].on,#m-setup [data-preset].on,#m-setup input')&&root.querySelector('.scr.on [data-cont]');if(c)c.click();return!!c};
  addEventListener('keydown',e=>{if(sit.on&&(e.key==='q'||e.key==='e'||KEYS[cur]&&KEYS[cur][e.key.toLowerCase()]))return;if(!root.classList.contains('on')&&setOpen()&&DIRS[e.key]&&!window.bindCapture){if(!(document.activeElement.type==='range'&&/Left|Right/.test(e.key))){e.preventDefault();move(...DIRS[e.key])}return}   // the settings during a race
    if(!root.classList.contains('on')||$('m-busy').classList.contains('on')||window.bindCapture)return;document.body.classList.remove('pad');
    const a=document.activeElement;
    if(DIRS[e.key]){if(a&&a.type==='range'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return;e.preventDefault();move(...DIRS[e.key])}   // ←/→ on a slider change its value
    else if(e.key==='Enter'&&!setOpen()&&a&&a.matches('[data-drv],[data-team],[data-tk],#m-setup [data-rs],#m-setup [data-tyre],#m-setup [data-preset],#m-setup input')&&(e.repeat||goOn(a)))e.preventDefault();
    else if(!setOpen()&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat&&KEYS[cur]&&KEYS[cur][e.key.toLowerCase()])press(KEYS[cur][e.key.toLowerCase()]);
    else if((e.key==='q'||e.key==='e')&&cur==='gpn')cycleNews(e.key==='e'?1:-1);
    else if((e.key==='q'||e.key==='e')&&(cur==='driver'||cur==='team'||cur==='track'||cur==='setup')&&!setOpen()){({driver:cycleDriver,team:cycleTeam,track:cycleTrack,setup:k=>setStep(step+k)})[cur](e.key==='e'?1:-1)}
    else if(e.key==='Escape'||(e.key==='Backspace'&&a.tagName!=='INPUT')){e.preventDefault();back()}});
  // gamepad: polled only while the menus are open
  let padRaf=0,padHeld='',padNext=0,padBtn=[];
  function pollPad(now){padRaf=requestAnimationFrame(pollPad);const gp=activePad();if(!gp)return;
    const B_=padButtons(gp),b=i=>!!B_[i],busyNow=$('m-busy').classList.contains('on');
    if(window.bindCapture||(!root.classList.contains('on')&&!setOpen())){padHeld='';padBtn=[b(0),b(1),b(4),b(5),b(6),b(7),b(9),b(2),b(3)];turn(0);return}   // racing: the race reads the pad
    const dir=busyNow?'':padDir(gp,B_);
    if(dir){document.body.classList.add('pad');
      if(dir!==padHeld||now>=padNext){if(scope()&&document.activeElement&&document.activeElement.type==='range'&&(dir==='l'||dir==='r')){stepRange(document.activeElement,dir==='r'?1:-1)}
        else move(...DIR[dir]);padNext=now+(dir===padHeld?110:380)}}
    padHeld=dir;
    // right stick: turns the car on the team screen, scrolls the settings
    {const dz=v=>Math.abs(v||0)<.2?0:v,rx=gp.mapping==='standard'?dz(gp.axes[2]):0,ry=gp.mapping==='standard'?dz(gp.axes[3]):0;turn(cur==='team'&&!setOpen()?rx:0);if(ry&&setOpen())$('set').querySelector('.st-body').scrollTop+=ry*16}
    const A=b(0),B=b(1),LB=b(4),RB=b(5),LT=b(6),RT=b(7);
    if((LB&&!padBtn[2])||(RB&&!padBtn[3]))document.body.classList.add('pad');
    if(setOpen()&&window.settingsTab){if(LB&&!padBtn[2])window.settingsTab(-1);if(RB&&!padBtn[3])window.settingsTab(1)}
    if((cur==='driver'||cur==='team'||cur==='track'||cur==='setup')&&!setOpen()&&!busyNow&&!sit.on){const cy=({driver:cycleDriver,team:cycleTeam,track:cycleTrack,setup:k=>setStep(step+k)})[cur];if(LB&&!padBtn[2])cy(-1);if(RB&&!padBtn[3])cy(1)}
    if(cur==='gpn'&&!setOpen()){if(LB&&!padBtn[2])cycleNews(-1);if(RB&&!padBtn[3])cycleNews(1)}
    if(KEYS[cur]&&!setOpen()&&!busyNow&&!sit.on)for(const[i,k]of[[2,'#2'],[3,'#3']])if(b(i)&&!padBtn[i+5]){document.body.classList.add('pad');press(KEYS[cur][k])}
    if(A&&!padBtn[0]&&!busyNow){document.body.classList.add('pad');const f=document.activeElement;if(f&&f!==document.body&&focusables().includes(f)){if(setOpen()||!goOn(f))f.click()}else move(0,1)}
    // Start = the screen's Continue / Start race button
    if(b(9)&&!padBtn[6]&&setOpen()&&root.classList.contains('on'))back();
    else if(b(9)&&!padBtn[6]&&!setOpen()&&cur!=='main'&&!busyNow){const c=sit.on?sit.box.querySelector('.go'):root.querySelector('.scr.on [data-cont]');c&&c.click()}
    if(B&&!padBtn[1]&&!busyNow){document.body.classList.add('pad');back()}
    padBtn=[A,B,LB,RB,LT,RT,b(9),b(2),b(3)]}
  function turn(v){if(v)spin.by(v*9)}
  // car screen: drag the car to turn it
  {const el=$('t-spin');let lx=null;
    el.addEventListener('pointerdown',e=>{lx=e.clientX;el.setPointerCapture(e.pointerId);el.classList.add('drag')});
    el.addEventListener('pointermove',e=>{if(lx==null)return;spin.by((e.clientX-lx)*1080/innerHeight);lx=e.clientX});
    const up=()=>{lx=null;el.classList.remove('drag')};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
  function busy(t){const el=$('m-busy');el.textContent=t;el.classList.toggle('on',!!t)}

  return{
    open(name='main',arg){root.classList.add('on');gp=name!=='main';show(name,arg);if(!padRaf)padRaf=requestAnimationFrame(pollPad)},
    close(){root.classList.remove('on');cur=null;if(tmap)tmap.map.stop();if(gmap)gmap.map.stop();kPics.stop();gPics.stop();spin.drop();tunnel.stop();releaseCars([cfg.team])},
    get isOpen(){return root.classList.contains('on')}
  };
}
