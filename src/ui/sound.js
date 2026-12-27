// All sound on or off (cfg.mute): the speaker buttons ([data-mute]: home screen, settings; [data-snd]: On and Off in Settings > Audio) and the M key, in the menus and in the race.
// The volumes in Settings > Audio stay as they are; sfx.js, voice.js and music.js read cfg.mute.
import{cfg,saveCfg}from'../state.js';
const ICON=m=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>${m?'<path d="m16 9.5 5 5m0-5-5 5"/>':'<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11"/>'}</svg>`;
export function paintSound(){document.querySelectorAll('[data-mute]').forEach(b=>{b.innerHTML=ICON(cfg.mute);
  b.classList.toggle('off',!!cfg.mute);b.setAttribute('aria-label',cfg.mute?'Turn sound on':'Turn sound off');b.title=(cfg.mute?'Turn sound on':'Turn sound off')+' (M)'});document.querySelectorAll('[data-snd]').forEach(b=>b.classList.toggle('sel',(b.dataset.snd==='1')!==!!cfg.mute))}
let note=null,noteT=0;
function toggleSound(){cfg.mute=!cfg.mute;saveCfg();paintSound();dispatchEvent(new Event('mute'));
  if([...document.querySelectorAll('[data-mute]')].some(b=>b.offsetParent))return;   // a speaker button in view shows it already
  if(!note){note=document.createElement('div');note.id='snd';note.setAttribute('role','status');document.body.append(note)}
  note.innerHTML=ICON(cfg.mute)+(cfg.mute?'Sound off':'Sound on');note.classList.add('on');clearTimeout(noteT);noteT=setTimeout(()=>note.classList.remove('on'),1300)}
addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-mute],[data-snd]');if(b&&(b.dataset.snd==null||(b.dataset.snd==='0')!==!!cfg.mute))toggleSound()});
addEventListener('keydown',e=>{const t=e.target;if(e.key.toLowerCase()!=='m'||e.repeat||e.metaKey||e.ctrlKey||e.altKey||window.bindCapture||(t.tagName==='INPUT'&&!/^(range|checkbox)$/.test(t.type)))return;
  if(Object.values(cfg.binds.key).some(k=>k.includes('m')))return;   // the player has given M to something else
  toggleSound()});
