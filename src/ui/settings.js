// Settings panel: steering mode, tilt sensitivity/invert/centre, camera, track (temporary picker until Phase 4 menus).
import{cfg,saveCfg}from'../state.js';
import{tilt,askMotion}from'../input.js';
import{TRACKS}from'../data/tracks.js';
import{TEAMS}from'../data/teams.js';

const $=id=>document.getElementById(id);

export function initSettings({onOpen,onClose,onTrack,onTeam,onQuality}){
  const el=$('set');let open=false;
  $('teams').innerHTML=TEAMS.map(t=>`<button data-team="${t.id}"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${t.color};margin-right:6px"></span>${t.name}</button>`).join('');
  const seen=new Set();
  $('credits').innerHTML=TEAMS.filter(t=>t.credit&&!seen.has(t.credit.url)&&seen.add(t.credit.url)).map(t=>`<p>${t.name} car: <a href="${t.credit.url}" target="_blank" rel="noopener">“${t.credit.title}”</a> by <a href="${t.credit.authorUrl}" target="_blank" rel="noopener">${t.credit.author}</a>, <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</p>`).join('')
    +'<p>Car models modified: split into parts, simplified, textures compressed/baked. Williams uses a recoloured W17. Team names and liveries are trademarks of their owners.</p>';
  $('tracks').innerHTML=TRACKS.map(t=>`<button data-track="${t.id}"${t.soon?' disabled title="coming soon"':''}>${t.flag} ${t.name}</button>`).join('');
  function sync(){
    document.body.classList.toggle('tilt',cfg.steer==='tilt');
    el.querySelectorAll('[data-steer]').forEach(b=>b.classList.toggle('sel',b.dataset.steer===cfg.steer));
    el.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('sel',+b.dataset.cam===cfg.cam));
    el.querySelectorAll('[data-ckh]').forEach(b=>b.classList.toggle('sel',b.dataset.ckh===cfg.ckh));
    el.querySelectorAll('[data-quality]').forEach(b=>b.classList.toggle('sel',b.dataset.quality===cfg.quality));
    el.querySelectorAll('[data-assist]').forEach(b=>b.classList.toggle('sel',b.dataset.assist===cfg.assist));
    el.querySelectorAll('[data-sassist]').forEach(b=>b.classList.toggle('sel',b.dataset.sassist===cfg.sassist));
    el.querySelectorAll('[data-line]').forEach(b=>b.classList.toggle('sel',b.dataset.line===cfg.line));
    el.querySelectorAll('[data-track]').forEach(b=>b.classList.toggle('sel',b.dataset.track===cfg.track));
    el.querySelectorAll('[data-team]').forEach(b=>b.classList.toggle('sel',b.dataset.team===cfg.team));
    $('lock').value=cfg.lock;$('lockv').textContent=cfg.lock;$('inv').checked=cfg.inv;saveCfg()}
  function showTilt(){if(!open)return;if(tilt.raw!=null)$('tiltdbg').textContent='tilt '+tilt.raw.toFixed(1)+'° → steer '+tilt.steer.toFixed(2);requestAnimationFrame(showTilt)}
  el.addEventListener('click',async e=>{const b=e.target;
    if(b.dataset.steer){cfg.steer=b.dataset.steer;if(cfg.steer==='tilt')await askMotion()}
    if(b.dataset.cam)cfg.cam=+b.dataset.cam;
    if(b.dataset.ckh){cfg.ckh=b.dataset.ckh;cfg.cam=3}
    if(b.dataset.assist)cfg.assist=b.dataset.assist;
    if(b.dataset.sassist)cfg.sassist=b.dataset.sassist;
    if(b.dataset.quality){cfg.quality=b.dataset.quality;onQuality&&onQuality(cfg.quality)}
    const tb=b.closest&&b.closest('[data-team]');if(tb&&tb.dataset.team!==cfg.team){cfg.team=tb.dataset.team;sync();onTeam()}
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
