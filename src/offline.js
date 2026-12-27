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
