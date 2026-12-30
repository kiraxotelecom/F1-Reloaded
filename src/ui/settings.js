// Settings panel: steering mode, tilt sensitivity/invert/centre, camera, quality, assists, credits. Team and track are picked in the menus.
import{VERSION}from'../offline.js';
import{cfg,saveCfg,race,BIND_DEFAULTS,CFG_DEFAULTS}from'../state.js';
import{tilt,askMotion,readPad,pad}from'../input.js';
import{musicList,onMusic,addSongs,removeSong,nextSong}from'../music.js';
import{ALL_TEAMS as TEAMS}from'../data/teams.js';
import{paintSound}from'./sound.js';
import{initOffline,showOffline}from'./offline.js';

const $=id=>document.getElementById(id);

export function initSettings({onOpen,onClose,onQuality,onQuit,onRestart}){
  const el=$('set');let open=false;
  const seen=new Set();
  $('credits').innerHTML=TEAMS.filter(t=>t.credit&&!seen.has(t.credit.url)&&seen.add(t.credit.url)).map(t=>`<p>${t.name} car: <a href="${t.credit.url}" target="_blank" rel="noopener">“${t.credit.title}”</a> by <a href="${t.credit.authorUrl}" target="_blank" rel="noopener">${t.credit.author}</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>`).join('')
    +'<p>Car models modified: split into parts, simplified, textures compressed/baked. Williams uses a recoloured W17. Team names and liveries are trademarks of their owners.</p>'
    +'<p>Monza sky: <a href="https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky" target="_blank" rel="noopener">“Kloofendal 48d Partly Cloudy (Pure Sky)”</a> by Greg Zaal, Poly Haven, CC0.</p>';
  function sync(){
    document.body.classList.toggle('tilt',cfg.steer==='tilt');
    el.querySelectorAll('[data-steer]').forEach(b=>b.classList.toggle('sel',b.dataset.steer===cfg.steer));
    el.querySelectorAll('[data-voice]').forEach(b=>b.classList.toggle('sel',(b.dataset.voice==='1')===(cfg.voiceOn!==false)));$('vEng').value=Math.round((cfg.vEng??0.9)*100);$('vCom').value=Math.round((cfg.vCom??0.75)*100);$('vSfx').value=Math.round((cfg.vSfx??0.8)*100);for(const k of['vEngine','vTrack','vCrowd'])$(k).value=Math.round((cfg[k]??0.8)*100);
    el.querySelectorAll('[data-music]').forEach(b=>b.classList.toggle('sel',b.dataset.music===(cfg.musicOn===false?'off':cfg.musicRace?'all':'menu')));$('vMusic').value=Math.round((cfg.vMusic??0.7)*100);
    el.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('sel',+b.dataset.cam===cfg.cam));
    el.querySelectorAll('[data-ckh]').forEach(b=>b.classList.toggle('sel',b.dataset.ckh===cfg.ckh));
    el.querySelectorAll('[data-quality]').forEach(b=>b.classList.toggle('sel',b.dataset.quality===cfg.quality));
    el.querySelectorAll('[data-assist]').forEach(b=>b.classList.toggle('sel',b.dataset.assist===cfg.assist));
    el.querySelectorAll('[data-bhelp]').forEach(b=>b.classList.toggle('sel',b.dataset.bhelp===cfg.brakeHelp));
    el.querySelectorAll('[data-sassist]').forEach(b=>b.classList.toggle('sel',b.dataset.sassist===cfg.sassist));
    el.querySelectorAll('[data-line]').forEach(b=>b.classList.toggle('sel',b.dataset.line===cfg.line));
    $('padDz').value=Math.round(cfg.padDz*100);$('dzv').textContent=Math.round(cfg.padDz*100)+'%';
    $('padCurve').value=Math.round(cfg.padCurve*10);$('crv').textContent=cfg.padCurve<=1.05?'1.0':cfg.padCurve.toFixed(1);
    $('lock').value=cfg.lock;$('lockv').textContent=cfg.lock+'°';$('inv').checked=cfg.inv;
    el.querySelectorAll('.srng').forEach(i=>{i.style.setProperty('--p',(i.value-i.min)/(i.max-i.min)*100+'%');const e=i.nextElementSibling;if(!e.id)e.textContent=i.value});paintSound();saveCfg()}
  // section tabs: click, Tab / Shift+Tab, or LB / RB (menu.js gamepad poll calls settingsTab)
  const TABS=['aids','controls','camera','graphics','audio','offline','about'];initOffline(el.querySelector('[data-pg=offline]'));
  function tab(id){if(id==='controls'){readPad();paintBinds()}el.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===id));el.querySelectorAll('.st-pg').forEach(p=>p.classList.toggle('on',p.dataset.pg===id));el.querySelector('.st-body').scrollTop=0;if(id==='offline')showOffline();if(id==='about')paintVersion()}
  // its day is that of the last news
  async function paintVersion(){$('abVer').textContent=VERSION;try{const n=await(await fetch('news.json')).json();$('abDate').textContent=n[0].date}catch(e){}}
  function step(k){const i=TABS.indexOf(el.querySelector('[data-tab].on').dataset.tab);const id=TABS[(i+k+TABS.length)%TABS.length];tab(id);el.querySelector(`[data-tab="${id}"]`).focus({preventScroll:true})}
  window.settingsTab=step;
  addEventListener('keydown',e=>{if(!open||window.bindCapture)return;if(e.key==='Tab'){e.preventDefault();step(e.shiftKey?-1:1)}
    else if(e.key==='Escape'&&!window.bindCapture&&!document.getElementById('menu').classList.contains('on')){e.preventDefault();$('close').click()}});
  function showTilt(){if(!open)return;if(tilt.raw!=null)$('tiltdbg').textContent='tilt '+tilt.raw.toFixed(1)+'° → steer '+tilt.steer.toFixed(2);
    // live controller test: name, steer (centred bar), throttle, brake
    readPad();$('padname').textContent=pad.connected?`${pad.id.replace(/\(.*?\)/g,'').trim()||'Gamepad'} · ${pad.std?'standard layout':'generic layout'}`:'No controller found. Plug it in and press any button';
    const st=$('pv-s');st.style.left=(pad.steer<0?50+pad.steer*50:50)+'%';st.style.width=Math.abs(pad.steer)*50+'%';
    $('pv-g').style.width=pad.gas*100+'%';$('pv-b').style.width=pad.brake*100+'%';requestAnimationFrame(showTilt)}
  el.addEventListener('click',async e=>{const b=e.target.closest('button')||e.target;
    if(b.dataset.tab){tab(b.dataset.tab);return}
    if(b.dataset.steer){cfg.steer=b.dataset.steer;if(cfg.steer==='tilt')await askMotion()}
    if(b.dataset.cam)cfg.cam=+b.dataset.cam;
    if(b.dataset.ckh){cfg.ckh=b.dataset.ckh;cfg.cam=3}
    if(b.dataset.assist)cfg.assist=b.dataset.assist;
    if(b.dataset.bhelp)cfg.brakeHelp=b.dataset.bhelp;
    if(b.dataset.sassist)cfg.sassist=b.dataset.sassist;
    if(b.dataset.quality){cfg.quality=b.dataset.quality;onQuality&&onQuality(cfg.quality)}
    if(b.dataset.line)cfg.line=b.dataset.line;
    if(b.dataset.voice)cfg.voiceOn=b.dataset.voice==='1';
    if(b.dataset.music){cfg.musicOn=b.dataset.music!=='off';cfg.musicRace=b.dataset.music==='all'}
    if(b.id==='musAdd'){if(navigator.userActivation&&!navigator.userActivation.isActive)$('musMsg').textContent='The browser only opens files with the mouse or the keyboard.';else $('musFile').click()}if(b.id==='musNext')nextSong();if(b.dataset.rmsong)removeSong(+b.dataset.rmsong);
    if(b.id==='cal'&&tilt.raw!=null)cfg.centre=tilt.raw;
    if(b.id==='close'||b.id==='quit'||b.id==='restart'){el.style.display='none';open=false;onClose();if(b.id==='close'&&from&&from.isConnected&&from.offsetParent)from.focus({preventScroll:true});if(b.id==='quit')onQuit();if(b.id==='restart'&&onRestart)onRestart()}
    sync()});
  $('lock').addEventListener('input',e=>{cfg.lock=+e.target.value;sync()});
  $('vEng').addEventListener('input',e=>{cfg.vEng=+e.target.value/100;sync()});$('vCom').addEventListener('input',e=>{cfg.vCom=+e.target.value/100;sync()});$('vSfx').addEventListener('input',e=>{cfg.vSfx=+e.target.value/100;sync()});
  for(const k of['vEngine','vTrack','vCrowd'])$(k).addEventListener('input',e=>{cfg[k]=+e.target.value/100;sync()});
  $('vMusic').addEventListener('input',e=>{cfg.vMusic=+e.target.value/100;sync()});
  // the player's own songs (music.js): stored in this browser only
  const songs=()=>{const L=musicList(),x=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');$('musNext').style.display=L.length>1?'':'none';
    $('musList').innerHTML=L.map((t,i)=>`<p class="${t.on?'on':''}"><span>${t.on?'♪ ':''}${x(t.name)}</span>${t.own?`<button data-rmsong="${i}">Remove</button>`:''}</p>`).join('')||'<p><span>No songs yet.</span></p>'};
  onMusic(songs);songs();
  $('musFile').addEventListener('change',async e=>{const f=[...e.target.files];e.target.value='';$('musMsg').textContent='Adding…';const bad=await addSongs(f);$('musMsg').textContent=bad?`${bad} file${bad>1?'s':''} could not be read as audio.`:''});
  $('padDz').addEventListener('input',e=>{cfg.padDz=+e.target.value/100;sync()});
  $('padCurve').addEventListener('input',e=>{cfg.padCurve=+e.target.value/10;sync()});
  // ---- key / button rebinding (Phase 5b). Two keys + one pad button per action; a key already used elsewhere is swapped.
  const ACTIONS=[['gas','Throttle'],['brake','Brake'],['left','Steer left'],['right','Steer right'],['cam','Change camera'],['pause','Pause / settings'],['restart','Restart race'],['box','Box (pit stop)'],['tyreL','Pit stop: previous tyre'],['tyreR','Pit stop: next tyre'],['boost','Boost (battery, hold)'],['overtake','Overtake (within 1 s, hold)'],['radio','Talk to the engineer']];
  const KEYN={' ':'Space',arrowup:'↑',arrowdown:'↓',arrowleft:'←',arrowright:'→',escape:'Esc',enter:'Enter',shift:'Shift',control:'Ctrl',alt:'Alt',tab:'Tab'};
  const PADN=['A','B','X','Y','LB','RB','LT','RT','Back','Start','L-stick','R-stick','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','Home'];
  const keyName=k=>k?KEYN[k]||(k.length===1?k.toUpperCase():k[0].toUpperCase()+k.slice(1)):'—';
  const padName=i=>i<0?'—':pad.std||!pad.connected?PADN[i]||'Button '+(i+1):'Button '+(i+1);
  function paintBinds(){$('binds').innerHTML='<span class="bh">Action</span><span class="bh">Key 1</span><span class="bh">Key 2</span><span class="bh">Controller</span>'+
    ACTIONS.map(([a,n])=>`<span class="ba">${n}</span>`+[0,1].map(i=>{const k=cfg.binds.key[a][i];return`<button data-bk="${a}:${i}" class="${k?'':'none'}">${keyName(k)}</button>`}).join('')+
      `<button data-bp="${a}" class="pad${cfg.binds.pad[a]<0?' none':''}">${padName(cfg.binds.pad[a])}</button>`).join('')}
  let cap=null;
  function endCap(flash){setTimeout(()=>{if(!cap)window.bindCapture=false},60);const el=cap&&cap.el;cap=null;paintBinds();saveCfg();
    if(flash&&el){const n=$('binds').querySelector(`[data-${el.dataset.bk?'bk':'bp'}="${el.dataset.bk||el.dataset.bp}"]`);if(n){n.classList.add('flash');setTimeout(()=>n.classList.remove('flash'),600);n.focus({preventScroll:true})}}}
  function startCap(el){if(cap)endCap(false);cap={el,t0:performance.now(),held:new Set()};window.bindCapture=true;el.classList.add('wait');
    if(el.dataset.bk){el.textContent='Press a key…';readPad();const h=pad.btn[1];let was=h;const b=()=>{if(!cap||cap.el!==el)return;readPad();if(pad.btn[1]&&!was)return endCap(false);was=pad.btn[1];requestAnimationFrame(b)};b()}else{el.textContent='Press a button…';readPad();if(pad.raw)pad.raw.buttons.forEach((b,i)=>b.pressed&&cap.held.add(i));requestAnimationFrame(padCap)}}
  function setKey(a,i,k){const K=cfg.binds.key,old=K[a][i];
    for(const b in K)for(let j=0;j<2;j++)if(K[b][j]===k&&!(b===a&&j===i))K[b][j]=old;   // swap with the slot that had it
    K[a][i]=k}
  function setPad(a,btn){const P=cfg.binds.pad,old=P[a];for(const b in P)if(b!==a&&P[b]===btn)P[b]=old;P[a]=btn}
  addEventListener('keydown',e=>{if(!cap||!cap.el.dataset.bk)return;e.preventDefault();e.stopImmediatePropagation();const[a,i]=cap.el.dataset.bk.split(':'),k=e.key.toLowerCase();
    if(k==='escape')return endCap(false);setKey(a,+i,k==='backspace'||k==='delete'?'':k);endCap(true)},true);
  function padCap(){if(!cap||!cap.el.dataset.bp)return;readPad();const gp=pad.raw;
    if(performance.now()-cap.t0>8000)return endCap(false);
    if(gp)for(let i=0;i<gp.buttons.length;i++){const p=gp.buttons[i].pressed;if(!p){cap.held.delete(i);continue}if(!cap.held.has(i)){setPad(cap.el.dataset.bp,i);return endCap(true)}}
    requestAnimationFrame(padCap)}
  el.addEventListener('click',e=>{const b=e.target.closest('[data-bk],[data-bp]');if(b){e.stopPropagation();startCap(b)}},true);
  $('bindReset').addEventListener('click',()=>{cfg.binds=structuredClone(BIND_DEFAULTS);cfg.padDz=0.12;cfg.padCurve=1.4;sync();paintBinds()});
  // audio only: switches and volumes; the player's own songs stay
  $('audReset').addEventListener('click',()=>{for(const k of['voiceOn','vEng','vCom','vSfx','vEngine','vTrack','vCrowd','musicOn','musicRace','vMusic','mute'])cfg[k]=CFG_DEFAULTS[k];sync();dispatchEvent(new Event('mute'))});
  paintBinds();
  $('inv').addEventListener('change',e=>{cfg.inv=e.target.checked;sync()});
  let from=null;
  function show(inRace,grid){from=document.activeElement;open=true;el.style.display='block';const wk=inRace&&race.wk,ses=inRace&&race.sess;$('st-w').textContent=inRace?ses&&!ses.free?'Session paused':'Race paused':'';$('st-b').textContent=$('close').textContent=ses&&ses.free?'Back to the garage':ses?'Keep driving':grid?'Back to the grid':inRace?'Back to race':'Back';$('quit').textContent=wk?'Back to the weekend':'Quit to menu';$('restart').textContent=ses?'To the garage':'Restart race';$('quit').style.display=inRace?'':'none';$('restart').style.display=inRace&&!grid&&!(ses&&ses.free)?'':'none';onOpen(inRace);sync();showTilt();if(inRace)$('close').focus({preventScroll:true})}
  $('S').addEventListener('pointerdown',e=>{e.preventDefault();show(true)});
  sync();
  return{open:show};
}
