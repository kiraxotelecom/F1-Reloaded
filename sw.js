// F1 Reloaded on the player's device: what has been loaded once is kept, so that the game opens and races without internet.
// files.json (tools/offline_list.py, made before every publish) names every file of the game with a fingerprint of its content.
// A file is kept under its fingerprint: a new version fetches only what has changed, and old and new never mix.
// This web address is shared with other games: only the caches called f1r-… are ours, never touch another one.
const FILES='f1r-files',META='f1r-meta',ROOT=new URL('./',self.location).href;
// menu pictures (another driver greets on every visit) and the day sky, wanted at any circuit: kept from the first visit on
const BASE=/^assets\/(ui\/(home|drivers|cars_studio|garage|teams|fonts|icon)\/|sky\/kloofendal)/;
// what any race needs, whichever teams come up: kept once the player has raced
const KIT=/^assets\/(cars\/|crew\/(?!crew_v[34]|crew\.)|audio\/(crash|crowd|engine|fireworks|pit|podium)\/|drivers\/(incar_v2|podium)\.glb|drivers\/v2_livery\/|drivers\/v3\/(slots|incar|decals|suit|logo|wordmark|sponsor|boots))/;
const isCode=p=>!p.startsWith('assets/');   // page, scripts and circuit data: kept complete, always one version
const keyOf=(p,h)=>ROOT+p+'?h='+h,wait=ms=>new Promise(r=>setTimeout(r,ms));
const files=()=>caches.open(FILES),meta=()=>caches.open(META);
async function read(k){const r=await (await meta()).match(ROOT+'~'+k);return r?r.json():null}
async function write(k,v){try{await (await meta()).put(ROOT+'~'+k,new Response(JSON.stringify(v)))}catch(e){}}
let list=null;const current=async()=>list||(list=await read('list'));

self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil((async()=>{if(!await read('list')){const N=await latest(20000);if(N)await write('list',N.l)}})())});
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));

// the list on the web; null without internet. at: when the site was last published
async function latest(ms){if(self.navigator.onLine===false)return null;const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
  try{const r=await fetch(ROOT+'files.json',{cache:'no-cache',signal:c.signal});return r.ok?{l:await r.json(),at:r.headers.get('last-modified')||''}:null}catch(e){return null}finally{clearTimeout(t)}}

async function print(buf){const h=new TextEncoder().encode('blob '+buf.byteLength+'\0'),a=new Uint8Array(h.length+buf.byteLength);a.set(h);a.set(new Uint8Array(buf),h.length);   // the way git does it
  return[...new Uint8Array(await crypto.subtle.digest('SHA-1',a))].slice(0,6).map(x=>x.toString(16).padStart(2,'0')).join('')}
// which versions of a file are kept, listed once: searching the cache for every file is slow when it holds a thousand
let idx=null;const index=()=>idx||(idx=(async()=>{const m=new Map();for(const q of await(await files()).keys()){const p=q.url.slice(ROOT.length).split('?')[0];m.set(p,[...m.get(p)||[],q.url])}return m})());
async function kept(C,p,k,tidy){const m=await index(),o=(m.get(p)||[]).filter(u=>u!==k);if(tidy)for(const u of o)await C.delete(u);m.set(p,tidy?[k]:[...o,k])}
// keep a file, if it is the one the list means. tidy: older versions of it go
async function store(p,h,res,tidy=true){try{const type=res.headers.get('content-type')||'application/octet-stream',buf=await res.arrayBuffer();if(await print(buf)!==h)return false;
    const C=await files(),k=keyOf(p,h);await C.put(k,new Response(buf,{headers:{'content-type':type,'content-length':String(buf.byteLength)}}));await kept(C,p,k,tidy);return true}catch(e){return false}}
const busy=new Map();   // one download of a file at a time
function grab(p,h,tidy){const k=keyOf(p,h);if(!busy.has(k))busy.set(k,(async()=>{for(const cache of['no-cache','reload']){const r=await fetch(ROOT+p,{cache});if(r.ok&&await store(p,h,r,tidy))return true}return false})().catch(()=>false).finally(()=>busy.delete(k)));return busy.get(k)}
async function fetchAll(L,paths,tidy,n=6){const C=await files(),have=new Set((await C.keys()).map(q=>q.url)),Q=paths.filter(p=>L.f[p]&&!have.has(keyOf(p,L.f[p][0])));let ok=true;
  await Promise.all(Array.from({length:n},async()=>{while(Q.length){const p=Q.shift();if(!await grab(p,L.f[p][0],tidy))ok=false}}));return ok}
const code=L=>Object.keys(L.f).filter(isCode);

// a new version is used once all its code is here; what it no longer has goes. A changed picture or model stays until its new one has come
async function use(L){list=L;idx=null;await write('list',L);await write('next',null);await write('whole',L.v);
  const C=await files();for(const q of await C.keys()){const u=new URL(q.url),p=u.href.slice(ROOT.length).split('?')[0],e=L.f[p];if(!e||(isCode(p)&&q.url!==keyOf(p,e[0])))await C.delete(q)}}

let lax=null;   // the site was published without a new list: then the code comes from the web as long as there is internet
async function open(req,e){let L=await current();const next=await read('next');if(next&&await read('nextOk')===next.v){L=next;e.waitUntil(use(next));list=next}
  const N=await latest(3000);
  if(N&&!L)L=list=N.l;
  if(N&&!await read('list'))await write('list',L);   // the first time, or something has emptied our caches
  if(N&&L){const old=await read('at');if(N.l.v!==L.v){lax=false;const ready=(async()=>{await write('next',N.l);if(await fetchAll(N.l,code(N.l),false)){await write('nextOk',N.l.v);return true}return false})();
        e.waitUntil(ready);if(await Promise.race([ready,wait(5000)])){L=list=N.l;e.waitUntil(use(L))}}
      else lax=old===N.at?!!await read('lax'):!!old;
    await write('at',N.at);await write('lax',lax)}
  if(L&&!lax){const h=await (await files()).match(keyOf('index.html',L.f['index.html'][0]));if(h&&(N||await read('whole')===L.v))return h}
  try{return await fetch(req)}catch(x){const h=L&&await (await files()).match(ROOT+'index.html',{ignoreSearch:true});if(h&&await read('whole'))return h;
    return new Response('<!doctype html><meta name=viewport content="width=device-width"><title>F1 Reloaded</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#030304;color:#fff;font:600 18px system-ui;text-align:center"><p>F1 Reloaded is not saved on this device yet.<br>Connect to the internet and open it once more.</p>',{status:503,headers:{'content-type':'text/html; charset=utf-8'}})}}

// sound and film ask for pieces of a file
async function piece(req,res){const m=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||'');if(!m)return res;const b=await res.blob(),n=b.size,s=m[1]?+m[1]:Math.max(0,n-m[2]),t=m[1]&&m[2]?Math.min(+m[2],n-1):n-1;
  if(s>=n)return new Response(null,{status:416,headers:{'content-range':'bytes */'+n}});
  return new Response(b.slice(s,t+1),{status:206,headers:{'content-type':res.headers.get('content-type'),'content-length':String(t-s+1),'content-range':`bytes ${s}-${t}/${n}`,'accept-ranges':'bytes'}})}

async function file(req,p,e){const L=await current(),f=L&&L.f[p];if(!f)return fetch(req);
  const C=await files(),h=f[0],any=async()=>{const r=await C.match(ROOT+p,{ignoreSearch:true});return r?piece(req,r):Response.error()};
  if(lax===null)lax=!!await read('lax');
  if(lax&&isCode(p)){const r=await Promise.race([fetch(ROOT+p,{cache:'no-cache'}).catch(()=>null),wait(6000)]);return r&&r.ok?r:any()}
  const hit=await C.match(keyOf(p,h));if(hit)return piece(req,hit);
  const range=req.headers.get('range');
  if(range&&!/^bytes=0-$/.test(range)){e.waitUntil(grab(p,h));return fetch(req).catch(any)}
  try{const r=await fetch(ROOT+p,{cache:'no-cache'});if(!r.ok)return r;e.waitUntil(store(p,h,r.clone()));
    return range?new Response(r.body,{status:206,headers:{'content-type':r.headers.get('content-type'),'content-length':String(f[1]),'content-range':`bytes 0-${f[1]-1}/${f[1]}`,'accept-ranges':'bytes'}}):r}
  catch(x){return any()}}

self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const u=q.url.split(/[?#]/)[0];if(!u.startsWith(ROOT))return;const p=decodeURI(u.slice(ROOT.length));
  if(q.mode==='navigate'){if(p===''||p==='index.html')e.respondWith(open(q,e));return}
  if(p==='files.json'||p==='sw.js'||q.url.endsWith('news.json?new'))return;   // always from the web
  e.respondWith(file(q,p,e))});

// from the page (src/offline.js). keep: a few seconds after it opened, the files it loaded before this worker was there. kit: a race has been loaded
self.addEventListener('message',e=>{const m=e.data;if(!m)return;
  // the game is open and a new version is out: fetch its code now, so that the restart is quick and sure (src/ui/update.js)
  if(m.next){e.waitUntil((async()=>{const N=await latest(20000),L=await current();let ok=false;if(N&&L&&N.l.v!==L.v){await write('next',N.l);ok=await fetchAll(N.l,code(N.l),false);if(ok)await write('nextOk',N.l.v)}e.ports[0].postMessage(ok)})());return}
  if(m.get){e.waitUntil((async()=>{const L=await current(),f=L&&L.f[m.get];e.ports[0].postMessage(!!f&&(!!await(await files()).match(keyOf(m.get,f[0]))||await grab(m.get,f[0])))})());return}   // Settings > Offline
  e.waitUntil((async()=>{const L=await current();if(!L)return;
  const all=(re,n)=>fetchAll(L,Object.keys(L.f).filter(p=>re.test(p)),true,n);
  if(m.keep){if(await read('whole')!==L.v&&await fetchAll(L,code(L)))await write('whole',L.v);
    await fetchAll(L,m.keep.map(u=>decodeURI(u.split(/[?#]/)[0])).filter(u=>u.startsWith(ROOT)).map(u=>u.slice(ROOT.length)));
    if(m.lean)return;await all(BASE,3);
    const old=[];for(const q of await(await files()).keys()){const p=q.url.slice(ROOT.length).split('?')[0];if(L.f[p]&&q.url!==keyOf(p,L.f[p][0]))old.push(p)}
    await fetchAll(L,old,true,2)}   // changed since they were kept
  if(m.kit)await write('kit',true);if(m.lean)return;
  if(m.kit)await all(new RegExp(`^assets/ui/(circuits|podium)/${m.kit}(_\\d)?\\.jpg$`),2);if(await read('kit'))await all(KIT,2)})())});
