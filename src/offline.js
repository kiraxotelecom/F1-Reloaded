// The game on the player's device (sw.js keeps what has been loaded). Never on a development address: there it would hide new code
const dev=/^(localhost|[\d.]+|\[.*\]|.*\.local)$/.test(location.hostname)&&!new URLSearchParams(location.search).has('sw');
const lean=!!navigator.connection?.saveData;   // data saver on: keep only what gets loaded anyway
if('serviceWorker'in navigator&&!dev){const first=!navigator.serviceWorker.controller;performance.setResourceTimingBufferSize(3000);
  navigator.serviceWorker.register('sw.js').then(async()=>{const r=await navigator.serviceWorker.ready;
    setTimeout(()=>r.active.postMessage({keep:first?performance.getEntriesByType('resource').map(x=>x.name):[],lean}),first?6000:3000)}).catch(e=>console.warn('offline',e))}
// a race has been loaded: keep what every race needs (all the cars, crews and sounds)
export const keepRace=id=>{const c=navigator.serviceWorker?.controller;if(c&&!dev)c.postMessage({kit:id,lean})};
// no internet: the device says so, or the site does not answer (a phone can show full bars without internet)
export const net={off:navigator.onLine===false};   // what is known now, for places that cannot wait
export async function isOffline(){if(navigator.onLine===false)return net.off=true;const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);
  try{await fetch('files.json',{method:'HEAD',cache:'no-store',signal:c.signal});return net.off=false}catch(e){return net.off=true}finally{clearTimeout(t)}}
if(!dev){isOffline();for(const k of['online','offline'])addEventListener(k,isOffline)}
// is this circuit kept on the device? model: its 3D model, named in its data
export async function hasTrack(info){try{const d=await(await fetch(new URL(`./track/data/${info.data||info.id}.json`,import.meta.url))).json(),C=await caches.open('f1r-files');
  return!d.model||!!await C.match(new URL('../assets/tracks/'+d.model.file,import.meta.url).href,{ignoreSearch:true})}catch(e){return false}}
// for Settings > Offline: the list of this version's files and which are kept. null: saving is not possible here (savedState.why)
export async function savedState(){savedState.why='';if(dev){savedState.why='Works in the published game, not on this test address';return null}
  try{const c=navigator.serviceWorker?.controller,r=c&&await(await caches.open('f1r-meta')).match(new URL('~list',document.baseURI).href);
    if(!r){savedState.why='serviceWorker'in navigator?'Not ready yet. Open this page again in a moment':'This browser cannot save the game';return null}
    const L=await r.json(),have=new Set((await(await caches.open('f1r-files')).keys()).map(q=>q.url));
    return{v:L.v,f:L.f,has:(p,h)=>have.has(new URL(p,document.baseURI).href+'?h='+h)}}catch(e){savedState.why='This browser cannot save the game';return null}}
// one file onto the device; true once it is there
export const saveFile=p=>new Promise(r=>{const c=navigator.serviceWorker?.controller;if(!c)return r(false);const m=new MessageChannel(),t=setTimeout(()=>r(false),120000);m.port1.onmessage=e=>{clearTimeout(t);m.port1.close();r(!!e.data)};c.postMessage({get:p},[m.port2])});
// which version of the game this page is, and whether the site has a newer one. A new one's code is fetched first: true means a restart brings it
const web=async()=>{const r=await fetch('files.json',{cache:'no-store'});return r.ok?(await r.json()).v:''};let mine='';
export async function initVersion(){if(dev&&!location.search.includes('upd'))return;try{const c=navigator.serviceWorker?.controller,r=c&&await(await caches.open('f1r-meta')).match(new URL('~list',document.baseURI).href);mine=r?(await r.json()).v:await web()}catch(e){}}
export const VERSION='K2.0.10';   // in Settings > About: the last number goes up with every publish
export async function newVersion(){if(!mine||navigator.onLine===false)return false;try{const v=await web();if(!v||v===mine)return false}catch(e){return false}
  const c=navigator.serviceWorker?.controller;if(!c)return true;
  return new Promise(r=>{const m=new MessageChannel(),t=setTimeout(()=>r(false),180000);m.port1.onmessage=e=>{clearTimeout(t);m.port1.close();r(!!e.data)};c.postMessage({next:1},[m.port2])})}
