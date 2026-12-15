// Settings panel: steering mode, tilt sensitivity/invert/centre, camera.
import{cfg,saveCfg}from'../state.js';
import{tilt,askMotion}from'../input.js';

const $=id=>document.getElementById(id);

export function initSettings({onOpen,onClose}){
  const el=$('set');let open=false;
  function sync(){
    document.body.classList.toggle('tilt',cfg.steer==='tilt');
    el.querySelectorAll('[data-steer]').forEach(b=>b.classList.toggle('sel',b.dataset.steer===cfg.steer));
    el.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('sel',+b.dataset.cam===cfg.cam));
    $('lock').value=cfg.lock;$('lockv').textContent=cfg.lock;$('inv').checked=cfg.inv;saveCfg()}
  function showTilt(){if(!open)return;if(tilt.raw!=null)$('tiltdbg').textContent='tilt '+tilt.raw.toFixed(1)+'° → steer '+tilt.steer.toFixed(2);requestAnimationFrame(showTilt)}
  el.addEventListener('click',async e=>{const b=e.target;
    if(b.dataset.steer){cfg.steer=b.dataset.steer;if(cfg.steer==='tilt')await askMotion()}
    if(b.dataset.cam)cfg.cam=+b.dataset.cam;
    if(b.id==='cal'&&tilt.raw!=null)cfg.centre=tilt.raw;
    if(b.id==='close'){el.style.display='none';open=false;onClose()}
    sync()});
  $('lock').addEventListener('input',e=>{cfg.lock=+e.target.value;sync()});
  $('inv').addEventListener('change',e=>{cfg.inv=e.target.checked;sync()});
  $('S').addEventListener('pointerdown',e=>{e.preventDefault();open=true;el.style.display='block';onOpen();sync();showTilt()});
  sync();
}
