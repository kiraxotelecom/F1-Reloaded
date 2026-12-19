// Settings panel: steering mode, tilt sensitivity/invert/centre, camera, quality, assists, credits. Team and track are picked in the menus.
import{cfg,saveCfg}from'../state.js';
import{tilt,askMotion,readPad,pad}from'../input.js';
import{TEAMS}from'../data/teams.js';

const $=id=>document.getElementById(id);

export function initSettings({onOpen,onClose,onQuality,onQuit}){
  const el=$('set');let open=false;
  const seen=new Set();
  $('credits').innerHTML=TEAMS.filter(t=>t.credit&&!seen.has(t.credit.url)&&seen.add(t.credit.url)).map(t=>`<p>${t.name} car: <a href="${t.credit.url}" target="_blank" rel="noopener">“${t.credit.title}”</a> by <a href="${t.credit.authorUrl}" target="_blank" rel="noopener">${t.credit.author}</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>`).join('')
    +'<p>Car models modified: split into parts, simplified, textures compressed/baked. Williams uses a recoloured W17. Team names and liveries are trademarks of their owners.</p>';
  function sync(){
    document.body.classList.toggle('tilt',cfg.steer==='tilt');
    el.querySelectorAll('[data-steer]').forEach(b=>b.classList.toggle('sel',b.dataset.steer===cfg.steer));
    el.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('sel',+b.dataset.cam===cfg.cam));
    el.querySelectorAll('[data-ckh]').forEach(b=>b.classList.toggle('sel',b.dataset.ckh===cfg.ckh));
    el.querySelectorAll('[data-quality]').forEach(b=>b.classList.toggle('sel',b.dataset.quality===cfg.quality));
    el.querySelectorAll('[data-assist]').forEach(b=>b.classList.toggle('sel',b.dataset.assist===cfg.assist));
    el.querySelectorAll('[data-sassist]').forEach(b=>b.classList.toggle('sel',b.dataset.sassist===cfg.sassist));
    el.querySelectorAll('[data-line]').forEach(b=>b.classList.toggle('sel',b.dataset.line===cfg.line));
    $('lock').value=cfg.lock;$('lock').style.setProperty('--p',(cfg.lock-10)/35*100+'%');$('lockv').textContent=cfg.lock;$('inv').checked=cfg.inv;saveCfg()}
  // section tabs: click, Tab / Shift+Tab, or LB / RB (menu.js gamepad poll calls settingsTab)
  const TABS=['aids','controls','camera','graphics','about'];
  function tab(id){el.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===id));el.querySelectorAll('.st-pg').forEach(p=>p.classList.toggle('on',p.dataset.pg===id));el.querySelector('.st-body').scrollTop=0}
  function step(k){const i=TABS.indexOf(el.querySelector('[data-tab].on').dataset.tab);tab(TABS[(i+k+TABS.length)%TABS.length])}
  window.settingsTab=step;
  addEventListener('keydown',e=>{if(!open)return;if(e.key==='Tab'){e.preventDefault();step(e.shiftKey?-1:1)}
    else if(e.key==='Escape'&&!document.getElementById('menu').classList.contains('on')){e.preventDefault();$('close').click()}});
  function showTilt(){if(!open)return;if(tilt.raw!=null)$('tiltdbg').textContent='tilt '+tilt.raw.toFixed(1)+'° → steer '+tilt.steer.toFixed(2);
    // live controller test: name, steer (centred bar), throttle, brake
    readPad();$('padname').textContent=pad.connected?`${pad.id.replace(/\(.*?\)/g,'').trim()||'Gamepad'} · ${pad.std?'standard layout':'generic layout'}`:'No controller found. Plug it in and press any button.';
    const st=$('pv-s');st.style.left=(pad.steer<0?50+pad.steer*50:50)+'%';st.style.width=Math.abs(pad.steer)*50+'%';
    $('pv-g').style.width=pad.gas*100+'%';$('pv-b').style.width=pad.brake*100+'%';requestAnimationFrame(showTilt)}
  el.addEventListener('click',async e=>{const b=e.target.closest('button')||e.target;
    if(b.dataset.tab){tab(b.dataset.tab);return}
    if(b.dataset.steer){cfg.steer=b.dataset.steer;if(cfg.steer==='tilt')await askMotion()}
    if(b.dataset.cam)cfg.cam=+b.dataset.cam;
    if(b.dataset.ckh){cfg.ckh=b.dataset.ckh;cfg.cam=3}
    if(b.dataset.assist)cfg.assist=b.dataset.assist;
    if(b.dataset.sassist)cfg.sassist=b.dataset.sassist;
    if(b.dataset.quality){cfg.quality=b.dataset.quality;onQuality&&onQuality(cfg.quality)}
    if(b.dataset.line)cfg.line=b.dataset.line;
    if(b.id==='cal'&&tilt.raw!=null)cfg.centre=tilt.raw;
    if(b.id==='close'||b.id==='quit'){el.style.display='none';open=false;onClose();if(b.id==='quit')onQuit()}
    sync()});
  $('lock').addEventListener('input',e=>{cfg.lock=+e.target.value;sync()});
  $('inv').addEventListener('change',e=>{cfg.inv=e.target.checked;sync()});
  function show(inRace){open=true;el.style.display='block';$('close').textContent=inRace?'Back to race':'Back';$('quit').style.display=inRace?'':'none';onOpen(inRace);sync();showTilt()}
  $('S').addEventListener('pointerdown',e=>{e.preventDefault();show(true)});
  sync();
  return{open:show};
}
