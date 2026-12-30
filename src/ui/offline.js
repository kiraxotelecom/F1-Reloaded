// Settings > Offline: the player downloads the whole game, or single circuits, and can race without internet.
// The files go through sw.js, a few at a time, also during a race. What was asked for is remembered: it goes on at the next visit.
import{TRACKS}from'../data/tracks.js';
import{net,isOffline,savedState,saveFile}from'../offline.js';
const KEY='f1r.offline',T=TRACKS.filter(t=>!t.soon),BASE='base',MB=n=>Math.max(1,Math.round(n/1e6));
const ID=T.map(t=>[t.id,new RegExp(`^assets/(tracks|ui/circuits|ui/podium)/${t.id.split('_')[0]}[._]`)]);
const groupOf=p=>{const g=ID.find(([,re])=>re.test(p));return g?g[0]:BASE};
let W={want:[],pause:false};try{W=Object.assign(W,JSON.parse(localStorage[KEY]||'{}'))}catch(e){}
const save=()=>{try{localStorage[KEY]=JSON.stringify(W)}catch(e){}};
let G=null,running=false,note='',root=null,ver='';   // G: per group its size, what is saved, and the files still missing
async function look(){const s=await savedState();if(!s){G=null;return}ver=s.v;const N={};for(const g of[BASE,...T.map(t=>t.id)])N[g]={all:0,got:0,miss:[]};
  for(const[p,f]of Object.entries(s.f)){const g=N[groupOf(p)],n=f[2]||f[1];g.all+=n;if(s.has(p,f[0]))g.got+=n;else g.miss.push([p,n,f[1]])}
  for(const g in N)N[g].miss.sort((a,b)=>b[0].startsWith('src/')-a[0].startsWith('src/'));G=N}
const full=g=>!G[g].miss.length,wanted=()=>[BASE,...T.map(t=>t.id)].filter(g=>W.want.includes(g)&&!full(g)),wait=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){if(running)return;running=true;note='';
  try{await look();if(!G)return;paint();const bad=new Map();
    const need=wanted().flatMap(g=>G[g].miss).reduce((a,m)=>a+m[2],0),e=await navigator.storage?.estimate?.().catch(()=>null);
    if(need&&e&&e.quota&&e.quota-e.usage<need*1.05){W.pause=true;save();note=`Not enough free space. ${MB(need)} MB are needed`;return}
    const worker=async()=>{while(!W.pause){const g=wanted().find(x=>G[x].miss.some(m=>!m.on&&!((bad.get(m[0])||0)>2)));if(!g)return;
        const m=G[g].miss.find(m=>!m.on&&!((bad.get(m[0])||0)>2));m.on=true;const ok=await saveFile(m[0]);m.on=false;
        if(ok){G[g].got+=m[1];G[g].miss.splice(G[g].miss.indexOf(m),1);if(net.off)net.off=false}
        else if(await isOffline()){paint();while(!W.pause&&await isOffline())await wait(5000)}
        else{bad.set(m[0],(bad.get(m[0])||0)+1);await wait(800)}
        paint()}};
    await Promise.all([worker(),worker(),worker()]);
    if(!W.pause&&wanted().length)note='Some files did not come through. Try again a little later'}
  finally{running=false;paint();if(!W.pause&&!note&&G&&wanted().length)run()}}   // asked for more in the last moment
function ask(ids){for(const g of[BASE,...ids])if(!W.want.includes(g))W.want.push(g);W.pause=false;save();navigator.storage?.persist?.().catch(()=>{});run()}
const put=(e,k,v)=>{if(e[k]!==v)e[k]=v};
function paint(){if(!root||!root.classList.contains('on'))return;const q=s=>root.querySelector(s),btn=q('.ofb');
  if(!G){put(q('#of-t'),'textContent','Play without internet');put(q('#of-s'),'textContent',savedState.why);btn.hidden=true;q('.ofp').hidden=true;put(q('#of-g'),'textContent','');for(const b of root.querySelectorAll('[data-of]')){b.className='';b.disabled=true;b.querySelector('span').textContent='';b.querySelector('i').style.visibility='hidden'}return}
  const all=Object.keys(G),W1=wanted(),busy=running&&!W.pause,sum=(L,k)=>L.reduce((a,g)=>a+G[g][k],0),left=all.reduce((a,g)=>a+G[g].all-G[g].got,0);
  const asked=all.filter(g=>W.want.includes(g)),tot=sum(asked,'all'),got=sum(asked,'got'),act=W1.length&&(busy||W.pause),done=all.every(full);
  put(q('#of-t'),'textContent',done?'Ready without internet':busy?net.off?'Waiting for internet':'Downloading':W1.length&&W.pause?'Paused':'Play without internet');
  put(q('#of-s'),'textContent',note||(done?'The whole game is saved on this device. Updates come by themselves':act?`${MB(got)} of ${MB(tot)} MB. ${busy?net.off?'It goes on by itself':'You can keep playing meanwhile':'Continue whenever you like'}`:'Download once and race anywhere. After that, only updates need internet'));
  const bar=q('.ofp');bar.hidden=!act;bar.style.setProperty('--p',tot?got/tot*100+'%':'0%');
  btn.hidden=done;btn.dataset.do=busy?'pause':act?'go':'all';put(btn,'textContent',busy?'Pause':act?'Continue':`Download all, ${MB(left)} MB`);
  const say=(g,wait)=>full(g)?'Saved':G[g].miss.some(m=>m.on)?`${Math.round(G[g].got/1e6)} of ${MB(G[g].all)} MB`:wait&&act?'Waiting':MB(G[g].all-G[g].got)+' MB';
  put(q('#of-g'),'textContent',say(BASE,W.want.includes(BASE)));
  for(const b of root.querySelectorAll('[data-of]')){const g=b.dataset.of,on=!full(g)&&G[g].miss.some(m=>m.on),i=b.querySelector('i');b.disabled=false;put(b,'className',full(g)?'ok':on?'go':'');put(b.querySelector('span'),'textContent',say(g,W.want.includes(g)));
    i.style.visibility=on?'':'hidden';i.style.setProperty('--p',G[g].got/G[g].all*100+'%')}}
export function initOffline(page){root=page;const esc=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
  root.innerHTML=`<div class="srow"><div class="sl"><b id="of-t"></b><span id="of-s"></span><div class="ofp" hidden></div></div><button class="ofb" hidden></button></div>
<div class="srow"><div class="sl"><b>Game files</b><span>Cars, drivers, sounds and menus. Needed for every circuit</span></div><span class="ofs" id="of-g"></span></div>
<div class="ofc">${T.map(t=>`<button data-of="${t.id}"><img src="assets/ui/home/gp_${t.id}_e.jpg" alt="" loading="lazy"><i></i><div class="c"><b>${esc(t.name)}</b><span></span></div></button>`).join('')}</div>`;
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!G)return;const d=b.dataset;
    if(d.of){if(!full(d.of)||!full(BASE))ask([d.of])}
    else if(d.do==='pause'){W.pause=true;save();paint()}
    else if(d.do==='go')ask([]);else if(d.do==='all')ask(T.map(t=>t.id))});
  // asked for earlier and not complete, or an update brought new files: go on by itself
  setTimeout(()=>{if(W.want.length&&!W.pause)run()},12000)}
export async function showOffline(){if(!running)await look();paint()}
