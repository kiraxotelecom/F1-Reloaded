// Menu, results and (optional) race music. Songs are the player's own files and are never part of the repo:
//  - Settings → Audio → Add songs: kept in this browser only (IndexedDB)
//  - or, when the game is served from your own computer: assets/audio/music/ (gitignored) + tracks.json [{file,name,gain}]
import{cfg}from'./state.js';

const list=[],listeners=[];let cur=-1,el=null,level=0,wants=false,blocked=false;
export const musicList=()=>list.map((t,i)=>({name:t.name,own:t.id!=null,on:i===cur&&wants}));
export const onMusic=f=>listeners.push(f);
const changed=()=>listeners.forEach(f=>f());

const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('f1r-music',1);r.onupgradeneeded=()=>r.result.createObjectStore('tracks',{keyPath:'id',autoIncrement:true});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const tx=async(mode,f)=>{const d=await db();try{return await new Promise((ok,no)=>{const t=d.transaction('tracks',mode),q=f(t.objectStore('tracks'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}};
const push=t=>{if(!list.some(x=>x.name===t.name))list.push(t)};
(async()=>{
  if(!location.hostname.endsWith('github.io'))try{const r=await fetch('assets/audio/music/tracks.json');if(r.ok)for(const t of await r.json())push({name:t.name,gain:t.gain??0.5,src:'assets/audio/music/'+encodeURIComponent(t.file)})}catch(e){}
  try{for(const t of await tx('readonly',s=>s.getAll()))push({id:t.id,name:t.name,gain:t.gain,blob:t.blob})}catch(e){console.warn('music store',e)}
  changed()})();

// title from the ID3v2 tag (TIT2), else the file name
function title(buf,file){try{const b=new Uint8Array(buf),v=new DataView(buf),syn=i=>b[i]<<21|b[i+1]<<14|b[i+2]<<7|b[i+3];
  if(b[0]===73&&b[1]===68&&b[2]===51&&b[3]>=3)for(let i=10,end=Math.min(b.length,10+syn(6));i+10<end;){const id=String.fromCharCode(b[i],b[i+1],b[i+2],b[i+3]),n=b[3]===4?syn(i+4):v.getUint32(i+4);if(!n||!/^[A-Z0-9]{4}$/.test(id))break;
    if(id==='TIT2'){const s=new TextDecoder(['latin1','utf-16','utf-16be','utf-8'][b[i+10]]||'utf-8').decode(b.subarray(i+11,i+10+n)).replace(/\0/g,'').trim();if(s)return s}i+=10+n}}catch(e){}
  return file.replace(/\.[^.]+$/,'')}
// even out loudness: average level brought down to about -16 dB
async function gainOf(buf){const a=await new OfflineAudioContext(1,1,22050).decodeAudioData(buf),d=a.getChannelData(0);let s=0,n=0;for(let i=0;i<d.length;i+=7){s+=d[i]*d[i];n++}
  return Math.min(1,Math.pow(10,(-16-10*Math.log10(s/n+1e-9))/20))}
export async function addSongs(files){let bad=0;
  for(const f of files)try{const buf=await f.arrayBuffer(),name=title(buf,f.name);if(list.some(t=>t.name===name))continue;
    const gain=await gainOf(buf.slice(0)),t={name,gain,blob:new Blob([buf],{type:f.type||'audio/mpeg'})};t.id=await tx('readwrite',s=>s.add(t));push(t);changed()}catch(e){bad++;console.warn('song',f.name,e)}
  return bad}
export async function removeSong(i){const t=list[i];if(!t||t.id==null)return;await tx('readwrite',s=>s.delete(t.id));
  if(i===cur){stop();cur=-1}else if(i<cur)cur--;list.splice(i,1);changed()}

function stop(){if(el){el.pause();if(el.src.startsWith('blob:'))URL.revokeObjectURL(el.src);el.removeAttribute('src');el=null}}
function play(){if(!el)return;const e=el;e.play().then(()=>{blocked=false},()=>{if(e===el)blocked=true})}
export function nextSong(k=1){if(!list.length)return;stop();cur=(cur+k+list.length)%list.length;const t=list[cur];level=0;
  el=new Audio(t.blob?URL.createObjectURL(t.blob):t.src);el.volume=0;const e=el;let failed=false;
  e.addEventListener('ended',()=>e===el&&nextSong());
  e.addEventListener('error',()=>{if(e!==el||failed)return;failed=true;console.warn('song failed',t.name);t.bad=true;if(list.some(x=>!x.bad))nextSong();else stop()});
  if(wants)play();changed()}
// browsers start audio only after a click or key press; a controller button is tried too
export function unlockMusic(){if(blocked&&wants&&el){blocked=false;play()}}
for(const ev of['pointerup','keydown'])addEventListener(ev,unlockMusic,{passive:true});

// every frame: on = music wanted here, k = level for this screen; fades in and out
export function updateMusic(on,k,dt){
  on=on&&!cfg.mute&&cfg.musicOn!==false&&(cfg.vMusic??0.7)>0&&list.some(t=>!t.bad);
  if(on!==wants){wants=on;if(on){if(!el)nextSong(1);else play()}changed()}
  if(!el)return;
  const to=on?k:0;level+=(to-level)*Math.min(1,dt*(on?2:4));
  if(!on&&level<0.01){level=0;if(!el.paused)el.pause()}
  el.volume=Math.max(0,Math.min(1,level*(cfg.vMusic??0.7)*list[cur].gain))}
export const musicState=()=>({name:list[cur]&&list[cur].name,playing:!!el&&!el.paused,time:el?el.currentTime:0,volume:el?el.volume:0,wants,blocked,n:list.length});   // debugging
