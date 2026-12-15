// Settings panel: steering mode, tilt sensitivity/invert/centre, camera, track (temporary picker until Phase 4 menus).
import{cfg,saveCfg}from'../state.js';
import{tilt,askMotion}from'../input.js';
import{TRACKS}from'../data/tracks.js';

const $=id=>document.getElementById(id);

export function initSettings({onOpen,onClose,onTrack}){
  const el=$('set');let open=false;
  $('tracks').innerHTML=TRACKS.map(t=>`<button data-track="${t.id}"${t.soon?' disabled title="coming soon"':''}>${t.flag} ${t.name}</button>`).join('');
  function sync(){
    document.body.classList.toggle('tilt',cfg.steer==='tilt');
    el.querySelectorAll('[data-steer]').forEach(b=>b.classList.toggle('sel',b.dataset.steer===cfg.steer));
    el.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('sel',+b.dataset.cam===cfg.cam));
    el.querySelectorAll('[data-assist]').forEach(b=>b.classList.toggle('sel',b.dataset.assist===cfg.assist));
    el.querySelectorAll('[data-line]').forEach(b=>b.classList.toggle('sel',b.dataset.line===cfg.line));
    el.querySelectorAll('[data-track]').forEach(b=>b.classList.toggle('sel',b.dataset.track===cfg.track));
    $('lock').value=cfg.lock;$('lockv').textContent=cfg.lock;$('inv').checked=cfg.inv;saveCfg()}
  function showTilt(){if(!open)return;if(tilt.raw!=null)$('tiltdbg').textContent='tilt '+tilt.raw.toFixed(1)+'° → steer '+tilt.steer.toFixed(2);requestAnimationFrame(showTilt)}
  el.addEventListener('click',async e=>{const b=e.target;
    if(b.dataset.steer){cfg.steer=b.dataset.steer;if(cfg.steer==='tilt')await askMotion()}
    if(b.dataset.cam)cfg.cam=+b.dataset.cam;
    if(b.dataset.assist)cfg.assist=b.dataset.assist;
    if(b.dataset.line)cfg.line=b.dataset.line;
    if(b.dataset.track&&b.dataset.track!==cfg.track){cfg.track=b.dataset.track;sync();el.style.display='none';open=false;await onTrack(cfg.track);onClose()}
    if(b.id==='cal'&&tilt.raw!=null)cfg.centre=tilt.raw;
    if(b.id==='close'){el.style.display='none';open=false;onClose()}
    sync()});
  $('lock').addEventListener('input',e=>{cfg.lock=+e.target.value;sync()});
  $('inv').addEventListener('change',e=>{cfg.inv=e.target.checked;sync()});
  $('S').addEventListener('pointerdown',e=>{e.preventDefault();open=true;el.style.display='block';onOpen();sync();showTilt()});
  sync();
}
