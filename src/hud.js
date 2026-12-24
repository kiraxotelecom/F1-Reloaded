// In-race HUD (Phase 6): DOM panels in the menus' style; only changed values are written. The 2D canvas (#c) is no longer drawn.
// Timing tower (left), lap time + delta (top centre), sectors + minimap (top right), speed / gear / revs cluster (bottom right),
// start lights and race banners (lap, final lap, fastest lap, personal best).
import{position,cfg}from'./state.js';
import{team}from'./data/teams.js';
import{gearInfo}from'./dash.js';
import{speedProfile,effGrip}from'./ai.js';
import{mirror,quality,MIRROR_SHAPE,camera,view}from'./render.js';
import * as THREE from 'three';
const _p=new THREE.Vector3();
const MPATH='M'+MIRROR_SHAPE.map(([x,y])=>`${(x*1000).toFixed(1)} ${(y*200).toFixed(1)}`).join(' L')+' Z';
import{flagSVG}from'./ui/flags.js';
import{RED}from'./raceflags.js';
import{raceTime,finishTime,classify}from'./penalties.js';
import{onRadio,radioLevel}from'./voice.js';
import{trackWord}from'./conditions.js';
const PADK=['A','B','X','Y','LB','RB','LT','RT','Back','Start','L-stick','R-stick','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','Home'];

export function fmt(t){if(t==null)return'--:--.---';const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(3)}
const fs=t=>t==null?'--.---':t.toFixed(3);
const LEDC=['#2bd14a','#2bd14a','#2bd14a','#2bd14a','#2bd14a','#ff2d2d','#ff2d2d','#ff2d2d','#ff2d2d','#ff2d2d','#3d7bff','#3d7bff','#3d7bff','#3d7bff','#3d7bff'];
// mini car (own top-view line art, nose up): wings, nose, sidepods, halo, suspension arms; tyres h-t0..3 (FL FR RL RR)
const tyre=(id,x,y,w,h)=>`<g class="ty" id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/>${[1,2,3,4].map(i=>`<path d="M${x+2} ${y+h*i/5}h${w-4}"/>`).join('')}</g>`;
// damage parts: h-dfw front wing, h-dsu suspension arms, h-dfl floor / body, h-drw rear wing (amber / red with damage)
const CAR_SVG=`<g class="cb"><g id="h-dfw"><path d="M20 12h80l-2 9H22z"/><path d="M22 12v10M98 12v10"/></g><path d="M57 21l1.5 30h3l1.5-30"/>
 <g id="h-dsu"><path d="M30 42l22 7M30 52l22 3M90 42l-22 7M90 52l-22 3M32 124l20-2M32 132l20 1M88 124l-20-2M88 132l-20 1"/></g>
 <g id="h-dfl"><path d="M52 50q-1 16-8 26l-5 7v26q4 9 10 15l2 16h18l2-16q6-6 10-15V83l-5-7q-7-10-8-26z"/></g>
 <path d="M60 78v58M48 92q12 5 24 0"/><ellipse cx="60" cy="70" rx="5.5" ry="9"/><path d="M53 64q7-8 14 0"/>
 <g id="h-drw"><path d="M34 146h52v9H34z"/><path d="M36 146v9M84 146v9"/></g></g>
 ${tyre('h-t0',12,30,17,30)}${tyre('h-t1',91,30,17,30)}${tyre('h-t2',10,112,20,36)}${tyre('h-t3',90,112,20,36)}`;
const ARC='M16 162 V78 A58 58 0 0 1 74 20 H330';   // rev strip: up the left side, round the corner, along the top
const TYRE={soft:['#ff2d2d','Soft'],mid:['#ffd21f','Medium'],hard:['#f4f4f4','Hard'],inter:['#2bd14a','Inter'],wet:['#2a8bff','Wet']};
let mapSec=[],mapCut=[],el=null,raceGen=-1,lastTower=0,lastLap=-1,lastBest=null,bannerT=0,mapFor=null,mapPath=null,mapX=null,mapY=null;
const set=(e,v)=>{if(e.__v!==v){e.__v=v;e.textContent=v}};
const cls=(e,c,on)=>{if(e.classList.contains(c)!==!!on)e.classList.toggle(c,!!on)};

function build(){
  const h=document.createElement('div');h.id='hud';
  h.innerHTML=`<aside class="h-tower" id="h-towr"><div class="h-th"><b>RACE</b><span id="h-trk"></span></div><div class="h-flagb" id="h-flagb"><i>FIA</i><b id="h-flagt"></b></div><div class="h-rcm" id="h-rcm"><i>RACE CONTROL</i><b id="h-rcmt"></b></div><div id="h-rows"></div><div class="h-pitf" id="h-pitf"></div></aside>
  <div class="h-mirror" id="h-mirror"><svg viewBox="0 0 1000 200" preserveAspectRatio="none"><defs><linearGradient id="mgRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aab2bd"/><stop offset=".35" stop-color="#4a5059"/><stop offset="1" stop-color="#23262b"/></linearGradient><linearGradient id="mgBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f35"/><stop offset=".5" stop-color="#131518"/><stop offset="1" stop-color="#090a0c"/></linearGradient><linearGradient id="mgGlass" gradientUnits="userSpaceOnUse" x1="180" y1="0" x2="330" y2="220"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity=".10"/><stop offset=".48" stop-color="#fff" stop-opacity=".04"/><stop offset=".49" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path class="n0" d="${MPATH}"/><path class="n1" d="${MPATH}"/><path class="n2" d="${MPATH}"/></svg></div>
  <div class="h-lapp"><div class="h-lh"><span>LAP</span><b><em id="h-lapn">1</em> / <small id="h-lapt">3</small></b></div>
   <div class="h-sec">${[0,1,2].map(k=>`<div id="h-s${k}"><span>${k+1}</span><b>--.---</b></div>`).join('')}</div>
   <div class="h-lr"><span>Current:</span><b id="h-lt">0:00.000</b></div><div class="h-lr"><span>Best:</span><b id="h-best">--:--.---</b><i id="h-delta"></i></div><b id="h-last" hidden></b><b id="h-pos" hidden></b><b id="h-of" hidden></b><b id="h-lap" hidden></b>
   <div class="h-wx" id="h-wx"><b></b><span></span><i></i></div></div>
  <div class="h-map"><canvas id="h-mapc"></canvas><span id="h-mapn"></span></div>
  <div class="h-dash"><svg class="h-arc" viewBox="0 0 340 170"><defs><mask id="h-am"><path id="h-amp" d="${ARC}" stroke="#fff" stroke-width="20" fill="none" pathLength="1000" stroke-dasharray="0 1000"/></mask></defs>
    <path d="${ARC}" class="a0"/><path d="${ARC}" class="a1" mask="url(#h-am)"/><rect id="h-red" width="5" height="22" rx="1"/></svg>
   <div class="h-read"><div><b id="h-kmh">0</b><span>KM/H</span></div><i></i><div class="h-g"><b id="h-gear">N</b><span id="h-rpm">4000 RPM</span></div></div>
   <div class="h-bars"><div><span>THR</span><i><u id="h-thr"></u></i><em id="h-thrv">0%</em></div><div class="br"><span>BRK</span><i><u id="h-brk"></u></i><em id="h-brkv">0%</em></div></div>
   <div class="h-side"><div class="h-stat" id="h-stat"></div>
    <div class="h-car"><svg viewBox="0 0 120 170">${CAR_SVG}</svg>
     <b class="tp" id="h-tp0" style="left:0;top:24%">100%</b><b class="tp" id="h-tp1" style="right:0;top:24%">100%</b><b class="tp" id="h-tp2" style="left:0;top:70%">100%</b><b class="tp" id="h-tp3" style="right:0;top:70%">100%</b>
     <small id="h-tyre">MEDIUM</small></div></div></div>
  <div class="h-batt" id="h-batt"><div class="bt-cell"><i class="bt-cap"></i><div class="bt-segs">${Array.from({length:10},()=>'<i></i>').join('')}</div><b class="bt-bolt"></b></div>
   <div class="bt-txt"><span class="bt-h">BATTERY</span><b class="bt-pct" id="h-btp">100%</b><em class="bt-mode" id="h-btm">READY</em><small class="bt-keys" id="h-btk"></small></div></div>
  <div class="h-tv" id="h-tv"><div class="tv-bug"><b>Formation lap</b><span id="h-tvc"></span></div>
   <div class="tv-low" id="h-tvl"><em></em><img alt=""><div><small></small><b></b></div></div>
   <button id="h-skip"><kbd class="key">Enter</kbd><kbd class="pad">A</kbd><span>Skip to the start</span></button></div>
  <div class="h-lights" id="h-lights">${[0,1,2,3,4].map(()=>'<div><i></i><i></i></div>').join('')}</div>
  <div class="h-pitsel" id="h-pitsel"><div class="ps-h"><b>BOX</b><span>Choose your tyres</span></div><div class="ps-o" id="h-pso"></div><small><kbd class="key">1</kbd> <kbd class="key">2</kbd> <kbd class="key">3</kbd> <kbd class="key">4</kbd> <kbd class="key">5</kbd><kbd class="pad">D-pad ↑ ↓</kbd> choose, or click · until the car stops in the box</small></div>
  <div class="h-radio" id="h-radio"><div class="hr-top"><div class="hr-who"><b id="h-rname"></b><span>RADIO</span></div><img id="h-rlogo" alt=""></div>
   <div class="hr-num" id="h-rnum"></div><canvas id="h-rwave" width="300" height="48"></canvas><p id="h-rtext"></p></div>
  <div class="h-banner" id="h-banner"><b></b><span></span></div><div class="h-tags" id="h-tags"></div>
  <div class="h-chq" id="h-chq"><canvas id="h-chqf" width="400" height="300"></canvas>
   <div class="cq-body"><div class="cq-k"><b>CHEQUERED FLAG</b><em id="h-chqt"></em></div>
    <div class="cq-main"><b class="cq-pos" id="h-chqp"></b><div class="cq-drv"><span id="h-chqn"></span><small><i></i><em id="h-chqm"></em></small></div></div>
    <div class="cq-row"><div><span>Race time</span><b id="h-chqs"></b></div><div><span id="h-chqgl">Gap</span><b id="h-chqg"></b></div><div><span>Best lap</span><b id="h-chqb"></b></div></div></div></div>`;
  document.getElementById('game').appendChild(h);
  el={};h.querySelectorAll('[id]').forEach(n=>el[n.id.replace('h-','')]=n);el.dash=h.querySelector('.h-dash');
  el.lightsDots=[...h.querySelectorAll('.h-lights>div')];el.amp=h.querySelector('#h-amp');
  el.arcPath=h.querySelector('.h-arc .a0');el.arcL=el.arcPath.getTotalLength();el.red=h.querySelector('#h-red');
}
function banner(title,sub,kind){const b=el.banner;b.querySelector('b').textContent=title;b.querySelector('span').textContent=sub||'';b.className='h-banner on '+(kind||'');bannerT=performance.now()}

function minimap(R){
  const c=el.mapc,T=R.track,dpr=Math.min(devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;
  if(mapFor!==T||c.width!==Math.round(w*dpr)){mapFor=T;c.width=w*dpr;c.height=h*dpr;const b=T.bounds,pad=14,s=Math.min((w-2*pad)/(b.maxx-b.minx),(h-2*pad)/(b.maxy-b.miny));
    const ox=(w-(b.maxx-b.minx)*s)/2,oy=(h-(b.maxy-b.miny)*s)/2;mapX=x=>ox+(x-b.minx)*s;mapY=y=>oy+(y-b.miny)*s;
    mapPath=new Path2D();T.pts.forEach((q,i)=>i?mapPath.lineTo(mapX(q[0]),mapY(q[1])):mapPath.moveTo(mapX(q[0]),mapY(q[1])));mapPath.closePath();
    const n=T.pts.length,cut=[0,Math.round(T.info.sectors[0]*n),Math.round(T.info.sectors[1]*n),n];
    mapSec=[0,1,2].map(k=>{const P=new Path2D();for(let i=cut[k];i<=cut[k+1];i++){const q=T.pts[i%n];i===cut[k]?P.moveTo(mapX(q[0]),mapY(q[1])):P.lineTo(mapX(q[0]),mapY(q[1]))}return P});
    mapCut=cut.slice(1,3).map(i=>{const a=T.pts[i%n],b=T.pts[(i+2)%n],ang=Math.atan2(mapY(b[1])-mapY(a[1]),mapX(b[0])-mapX(a[0]));return[mapX(a[0]),mapY(a[1]),ang]})}
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.lineJoin='round';
  g.strokeStyle='rgba(0,0,0,.55)';g.lineWidth=11;g.stroke(mapPath);
  const SC={pur:'#b14cff',grn:'#2bd14a',yel:'#f2c21a',run:'#e9ebef',old:'#9aa1ad','':'#e9ebef'};
  mapSec.forEach((P,k)=>{const st=el['s'+k].__st||'';g.strokeStyle=SC[st]||'#e9ebef';g.lineWidth=5;g.stroke(P)});
  // race control on the map: a sector under a local yellow (flashing yellow, as on the F1 broadcast), the whole lap
  // yellow under the VSC / safety car, red under a red flag
  const fAll=R.flag==='red'?'#ff2a1f':R.flag?'#ffd21f':null,fl=(performance.now()/380|0)%2;
  mapSec.forEach((P,k)=>{const c=fAll||(R.ylw&&R.ylw[k]>0?'#ffd21f':null);if(!c)return;
    g.globalAlpha=fAll?1:fl?1:0.45;g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=11;g.stroke(P);g.strokeStyle=c;g.lineWidth=7;g.stroke(P);g.globalAlpha=1});
  for(const[x,y,a]of mapCut){g.save();g.translate(x,y);g.rotate(a);g.fillStyle='#fff';g.fillRect(-1.2,-7,2.4,14);g.restore()}
  const s0=T.pts[0];g.fillStyle='#fff';g.fillRect(mapX(s0[0])-1.5,mapY(s0[1])-5,3,10);
  for(const car of[...R.cars].reverse()){const me=car===R.player;g.fillStyle=me?'#fff':team(car.team).color;g.beginPath();g.arc(mapX(car.x),mapY(car.y),me?7:5,0,7);g.fill();
    if(me){g.strokeStyle='#e10600';g.lineWidth=2;g.stroke()}else{g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=1;g.stroke()}
    // the car that brought out a yellow: a yellow ring
    if(R.ylwWho&&R.ylwWho.includes(car)&&!car.gone){g.beginPath();g.arc(mapX(car.x),mapY(car.y),9,0,7);g.strokeStyle='#ffd21f';g.lineWidth=2.5;g.stroke()}}
}

export function drawHud(ctx,view,R){
  radioFrame(R);pitSelFrame(R);if(el)tvFrame(R);
  ctx.setTransform(1,0,0,1,0,0);if(!ctx.__cleared){ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.__cleared=true}
  if(!el)build();
  const p=R.player,live=R.state==='race'||R.state==='end';
  el.hud=el.hud||document.getElementById('hud');cls(el.hud,'on',!!p&&R.state!=='idle');if(!p)return;
  const now=performance.now();
  if(raceGen!==R.gen){raceGen=R.gen;el.btk.__v=0;lastLap=-1;lastBest=null;mapFor=null;el.banner.className='h-banner'}
  // lap / timing
  const lap=Math.min(p.lap+1,R.laps);set(el.lapn,String(lap));set(el.lapt,String(R.laps));set(el.trk,(R.track.info.flag||'')+' '+R.track.name.toUpperCase());
  const lt=live?R.raceT-p.lapStart:0;set(el.lt,fmt(lt));
  const lastT=p.laps&&p.laps.length?p.laps[p.laps.length-1]:null;set(el.last,fmt(lastT));set(el.best,fmt(p.best));
  // mirror frame follows the render rect (render.js)
  const mr=mirror.rect,mon=!!mr&&mirror.on&&!mirror.tv&&quality.level!=='low';if(mr&&el.mirror.__r!==mr){el.mirror.__r=mr;Object.assign(el.mirror.style,{left:mr.x+'px',top:mr.y+'px',width:mr.w+'px',height:mr.h+'px'})}cls(el.mirror,'on',mon);
  set(el.mapn,R.track.name.toUpperCase());
  // live delta vs best lap at the same point of the lap (sector-based estimate)
  if(p.best!=null&&p.bestSec&&p.bestSec.every(x=>x!=null)){let ref=0;for(let k=0;k<p.sec;k++)ref+=p.bestSec[k];const doneT=p.cur.slice(0,p.sec).reduce((a,b)=>a+(b||0),0);
    const dlt=doneT-ref;set(el.delta,p.sec?((dlt<=0?'−':'+')+Math.abs(dlt).toFixed(3)):'');cls(el.delta,'neg',dlt<=0)}else set(el.delta,'');
  // sectors: purple = best of anyone this race, green = personal best, yellow = slower, grey = running
  const allBest=[0,1,2].map(k=>Math.min(...R.cars.map(c=>c.bestSec&&c.bestSec[k]!=null?c.bestSec[k]:1e9)));
  for(let k=0;k<3;k++){const box=el['s'+k];let t=p.cur[k],st='';
    if(t==null&&k===p.sec&&live){t=R.raceT-p.secStart;st='run'}else if(t==null&&p.last){t=p.last[k];st='old'}
    if(t!=null&&st!=='run'){st=p.bestSec[k]!=null&&t<=p.bestSec[k]+1e-6?(t<=allBest[k]+1e-6?'pur':'grn'):'yel'}
    set(box.querySelector('b'),fs(t));if(box.__st!==st){box.__st=st;box.className=st}}
  // weather: rain now, the state of the road, and what the radar has coming (only in races that see rain)
  {const W=R.wx,n=document.getElementById('h-wx'),on=!!W&&W.mode!=='dry';cls(n,'on',on);if(on){const nx=W.plan[0],d=nx?Math.ceil(nx.at-(W.lead||0)):99,[a,b,c]=n.children;
    set(a,W.rain>0.7?'Heavy rain':W.rain>0.05?'Light rain':W.cloud>0.4?'Cloudy':'Dry');set(b,'Track '+trackWord(W.line).toLowerCase());
    set(c,d<=3?(nx.rain===0?'Rain ends':nx.rain<W.target?'Rain eases':nx.rain>0.7?'Heavy rain':'Rain')+(d<=1?' within a lap':` in ${d} laps`):'')}}
  minimap(R);
  // cluster
  const kmh=Math.round(Math.hypot(p.vx,p.vy)*3.6),gi=gearInfo(kmh);set(el.kmh,String(kmh));set(el.gear,String(gi.gear));set(el.rpm,gi.rpm+' RPM');
  const rv=Math.round(gi.frac*1000);if(el.amp.__v!==rv){el.amp.__v=rv;el.amp.setAttribute('stroke-dasharray',rv+' 1000');
    // needle rides at the end of the rev fill
    const L=el.arcL,d=Math.max(2,L*gi.frac),pt=el.arcPath.getPointAtLength(d),pn=el.arcPath.getPointAtLength(Math.min(L,d+2));
    el.red.setAttribute('x',pt.x-2.5);el.red.setAttribute('y',pt.y-11);el.red.setAttribute('transform',`rotate(${Math.atan2(pn.y-pt.y,pn.x-pt.x)*180/Math.PI},${pt.x},${pt.y})`)}
  cls(el.dash,'lim',gi.frac>0.97&&(now/90|0)%2);
  // speed guide: current speed against the safe speed for the next few metres (the AI's braking-aware speed profile)
  // green = room to accelerate, yellow = near the limit, red = too fast for what's coming, brake
  // profile zones: 0 straight / accelerating, 1 corner, 2 braking zone (ai.js speedProfile)
  let guide='g';if(live&&R.track&&p.idx!=null){const T=R.track,P=speedProfile(T,p.tw?effGrip(p):(p.gr||1)),sp=Math.hypot(p.vx,p.vy),v=P.v[p.idx];
    const ahead=Math.ceil(sp*0.8/(T.total/T.N));let brakeSoon=false;for(let k=0;k<=ahead&&!brakeSoon;k++)brakeSoon=P.zone[T.M(p.idx+k)]===2;
    guide=sp>v+1.5?'r':brakeSoon||(P.zone[p.idx]===1&&sp>v*0.95)?'y':'g'}
  if(el.dash.__g!==guide){el.dash.__g=guide;el.dash.dataset.guide=guide}
  const pos=position(p);set(el.pos,'P'+pos);set(el.of,'/'+R.cars.length);
  const th=p.gasIn||0,bk=p.brakeIn||0;el.thr.style.width=th*100+'%';el.brk.style.width=bk*100+'%';set(el.thrv,Math.round(th*100)+'%');set(el.brkv,Math.round(bk*100)+'%');
  // battery meter (Monoposto-style): ten cells that empty as Boost / Overtake deploy and refill under braking; the mode
  // label says what the battery is doing: BOOST, OVERTAKE, OVERTAKE READY (within 1 s, button not held), CHARGING, EMPTY
  {const er=p.er??1,n=Math.ceil(er*10-1e-6),b=el.batt;if(b.__n!==n){b.__n=n;b.querySelectorAll('.bt-segs i').forEach((s,i)=>cls(s,'on',i<n))}
    set(el.btp,Math.round(er*100)+'%');
    const m=p.erEmpty?['EMPTY','empty']:p.boostMode==='ot'?['OVERTAKE','ot']:p.boostMode==='boost'?['BOOST','boost']:R.flag?['NO DEPLOY · '+(R.flag==='red'?'RED FLAG':R.flag==='sc'?'SC':'VSC'),'']:p.otTry?['NOT IN RANGE','warn']:p.otAvail&&er>0.05?['OVERTAKE READY','ready']:(p.erRate||0)>0.02&&er<1?['CHARGING','chg']:er<0.15?['LOW','low']:['READY',''];
    set(el.btm,m[0]);const bc='h-batt'+(m[1]?' m-'+m[1]:'');if(b.className!==bc)b.className=bc;
    {const pd=document.body.classList.contains('pad')?2:1;if(el.btk.__v!==pd){el.btk.__v=pd;const K=pd===2?{boost:[PADK[cfg.binds.pad.boost]],overtake:[PADK[cfg.binds.pad.overtake]]}:cfg.binds.key,kn=k=>k?k.length===1?k.toUpperCase():k[0].toUpperCase()+k.slice(1):'';el.btk.innerHTML=`<i>${kn(K.boost.find(Boolean))||'—'}</i> boost <i>${kn(K.overtake.find(Boolean))||'—'}</i> overtake`}}}
  // the compound on the car (changes at a stop)
  const ty=TYRE[p.comp||(cfg.setup&&cfg.setup.tyre)]||TYRE.mid;if(el.dash.__ty!==ty){el.dash.__ty=ty;el.dash.style.setProperty('--tc',ty[0]);set(el.tyre,ty[1]+' tyres')}
  // tyre wear (live %, amber under 60 %, red under 30 %) and damage on the mini car; a banner when a part breaks
  if(p.tw)for(let i=0;i<4;i++){const v=Math.round(p.tw[i]*100),n=el['tp'+i],L=p.lost&&p.lost[i],F=p.flat&&p.flat[i];set(n,L?'LOST':F?'FLAT':v+'%');const cl='tp'+(L||F||v<30?' w2':v<60?' w1':'');if(n.className!==cl)n.className=cl;
    const t=el['t'+i];if(t){const o=L?'0.12':(0.35+0.65*p.tw[i]).toFixed(2);if(t.style.opacity!==o)t.style.opacity=o;const tc=F&&!L?'flat':'';if((t.getAttribute('class')||'').includes('flat')!==!!tc)t.setAttribute('class','ty'+(tc?' flat':''))}}
  if(p.dmg){for(const[k,id]of[['fw','dfw'],['rw','drw'],['fl','dfl'],['su','dsu']]){const v=p.dmg[k],cl=v>=0.6?'d2':v>=0.25?'d1':'';if(el[id]&&el[id].getAttribute('class')!==cl)el[id].setAttribute('class',cl)}
    if(p.dmgNew){banner({fw:'Front wing damage',rw:'Rear wing damage',fl:'Floor damage',su:'Suspension damage'}[p.dmgNew],'Car performance reduced','dmg');p.dmgNew=null}}
  // a puncture / lost wheel outranks the part damage from the same hit; retirement outranks both
  if(p.wheelNew){const w=p.wheelNew,cn=['front left','front right','rear left','rear right'][w.w];p.wheelNew=null;banner(w.lost?'Wheel lost':'Puncture',cn,'dmg')}
  if(p.dnf&&!p.dnfShown){p.dnfShown=true;banner('Retired',({wheel:'Wheel lost',suspension:'Suspension failure',impact:'Heavy impact',damage:'Heavy damage'}[p.dnfWhy]||'Heavy damage'),'fin')}
  // race control lives in the timing tower (F1 TV): yellow 'SAFETY CAR' / 'VIRTUAL SAFETY CAR' block and a yellow frame,
  // then a green 'GREEN FLAG' block for a few seconds after the restart
  if(R.flagMsg){const m=R.flagMsg;R.flagMsg=null;if(/green/i.test(m.title))greenT=performance.now()}
  // local yellows: 'YELLOW FLAG · SECTOR n' (yellow block, no frame), then 'TRACK CLEARED' (green) for a few seconds;
  // red flag: red block and frame
  {const ys=R.ylw?[0,1,2].filter(k=>R.ylw[k]>0):[];let fl='',fk='';
    if(R.flag==='red'){fl=R.flagT>RED.show-3?'RED FLAG · RESTART':'RED FLAG';fk='fl-r'}
    else if(R.restart&&R.state==='count'){fl=`RESTART · LAP ${R.restartLap||''}`;fk='fl-r'}
    else if(R.flag==='sc'){fl=R.flagEnding?'SC ENDING':'SAFETY CAR';fk='fl-y'}
    else if(R.flag==='vsc'){fl=R.flagEnding?'VSC ENDING':'VIRTUAL SAFETY CAR';fk='fl-y'}
    else if(now-greenT<5000){fl='GREEN FLAG';fk='fl-g'}
    else if(ys.length){fl='YELLOW FLAG · SECTOR'+(ys.length>1?'S ':' ')+ys.map(k=>k+1).join(' & ');fk='fl-ly'}
    else if(R.state==='race'&&R.raceT-(R.clearT??-1e9)<4){fl='TRACK CLEARED';fk='fl-g'}
    const rcm=R.rcMsg&&now-R.rcMsg.t<6000?R.rcMsg:null;
    const cl='h-tower'+(fk?' '+fk:'')+(rcm?' rc-'+rcm.kind:'');if(el.towr.className!==cl)el.towr.className=cl;set(el.flagt,fl);set(el.rcmt,rcm?rcm.text:'')}
  if(p.pitDone&&!p.pitDoneShown){p.pitDoneShown=p.pitDone;banner(`Pit stop · ${p.pitDone.t.toFixed(1)} s`,`${(TYRE[p.pitDone.comp]||TYRE.mid)[1]} tyres${p.pitDone.wing?' + new front wing':''} fitted`,'')}
  if(p.pitDone!==p.pitDoneShown)p.pitDoneShown=null;
  const NM={soft:'Softs',mid:'Mediums',hard:'Hards',inter:'Inters',wet:'Wets'};
  const stat=p.pit&&p.pit.phase==='box'&&p.pit.hold?[`Serving ${p.pit.hold} s penalty · ${Math.ceil(-p.pit.t)}`,'yel']:p.inPit?['Pit limiter · 80 km/h','blu']:R.flag==='red'?['Red flag · slow down','red']:p.boxReq?['Box requested · '+(NM[p.nextComp]||'new tyres'),'blu']:R.flag==='sc'?['Safety car','yel']:R.flag==='vsc'?['Virtual safety car','yel']:p.yellow?['Yellow flag · no overtaking','yel']:p.off?['Track limits','yel']:R.autoBrake?['Brake assist','red']:p.boost?[p.boostMode==='ot'?'Overtake':'Boost','blu']:p.tow?['Slipstream','gry']:null;
  set(el.stat,stat?stat[0]+(stat[1]==='blu'||stat[1]==='gry'?' // active':''):'');el.stat.className='h-stat'+(stat?' on '+stat[1]:'');
  // timing tower (5 Hz)
  if(now-lastTower>200){lastTower=now;const ord=[...R.cars].sort((a,b)=>b.prog-a.prog),lead=ord[0],v=Math.max(30,Math.hypot(lead.vx,lead.vy)),step=R.track.total/R.track.N;
    ord.sort((a,b)=>(a.dnf?1:0)-(b.dnf?1:0));   // retired cars at the bottom
    // every car (F1 TV shows the whole field); compact rows for a big grid
    el.rows.classList.toggle('dense',ord.length>12);
    // status in place of the gap (F1 TV): RET retired, PIT in the pit lane (OUT LAP belongs to practice / qualifying)
    el.rows.innerHTML=ord.map((c,i)=>{const gap=i===0?'Leader':'+'+((lead.prog-c.prog)*step/v).toFixed(1);
      const st=c.dnf?['ret','RET']:c.inPit||c.pit?['pit','PIT']:['',gap];
      return`<div class="${c===p?'you':''}${c.dnf?' ret':''}"><b>${i+1}</b><i style="background:${team(c.team).color}"></i><img src="assets/ui/teams/round/${c.team}.webp" alt="">${flagSVG(c.nat)}<span>${c.code}${c.pen&&!c.dnf?`<s class="${c.pit&&c.pit.phase==='box'&&c.pit.hold?'srv':''}">${c.pen}s</s>`:''}</span><em class="${st[0]}">${st[1]}</em>${c.dnf?'<u></u>':tyreDot(c.comp)}</div>`}).join('')
    const f=R.pitFeed&&now-R.pitFeed.t<8000?R.pitFeed:null;const ph=f?`<i>PIT STOP</i><span>${f.code}</span>${tyreDot(f.from)}<em>→</em>${tyreDot(f.to)}<b>${f.dur.toFixed(1)}s</b>`:'';if(el.pitf.__v!==ph){el.pitf.__v=ph;el.pitf.innerHTML=ph}cls(el.pitf,'on',!!f)}
  // start lights: five pairs light up, then all out = go
  const cd=R.state==='count'&&!(R.intro>0);cls(el.lights,'on',cd||(R.state==='race'&&R.raceT<0.8));
  if(cd){const n=Math.max(0,Math.min(5,Math.floor((R.cd0??5.6)-R.cdown)));el.lightsDots.forEach((d,i)=>cls(d,'lit',i<n&&R.cdown>0))}
  else el.lightsDots.forEach(d=>cls(d,'lit',false));
  // banners
  if(R.state==='race'){if(lastLap!==p.lap){if(lastLap>=0&&p.lap<R.laps)banner(p.lap===R.laps-1?'Final lap':`Lap ${p.lap+1}`,`${R.laps-p.lap} to go`,p.lap===R.laps-1?'fin':'');lastLap=p.lap}
    if(p.best!=null&&p.best!==lastBest){const fastest=R.cars.every(c=>c===p||c.best==null||p.best<=c.best);if(lastBest!==null||p.laps.length===1)banner(fastest?'Fastest lap':'Personal best',fmt(p.best),fastest?'pur':'grn');lastBest=p.best}
  }
  if(R.state==='race'&&R.raceT<0.05&&R.raceT>0)banner('Lights out','Go!','red');
  if(R.state==='race'&&el.__st==='count'&&R.raceT>1)banner('Race restart',`Lap ${R.restartLap||''}`,'red');el.__st=R.state;
  if(el.banner.classList.contains('on')&&now-bannerT>2200)el.banner.classList.remove('on');
  // chequered flag when the player finishes (results follow, main.js)
  // chequered flag (F1 TV style) when the player finishes: waving flag, position, driver, race time, gap, best lap
  const fin=R.state==='end'&&p.done;cls(el.chq,'on',fin);
  if(fin){const pos=p.finPos||position(p),T=team(p.team),rt=raceTime(p),win=classify(R)[0];
    if(el.chq.__tc!==T.color){el.chq.__tc=T.color;el.chq.style.setProperty('--tc',T.color)}
    set(el.chqp,'P'+pos);el.chqp.className='cq-pos'+(pos<=3?' p'+pos:'');
    set(el.chqn,(p.name||p.code).split(' ').slice(-1)[0].toUpperCase());set(el.chqm,`${p.num!=null?'#'+p.num+'  ·  ':''}${T.name}`);
    set(el.chqt,`${R.track.name.toUpperCase()} · ${R.laps} LAP${R.laps>1?'S':''}`);
    set(el.chqs,fmt(rt));set(el.chqgl,pos===1?'Result':'Gap');set(el.chqg,pos===1?'WINNER':win&&win!==p?'+'+(rt-finishTime(win,R)).toFixed(3):'—');
    set(el.chqb,fmt(p.best).replace(/^0:/,''));chqFlag(el.chqf,now)}
  // name tags over nearby cars in view: "pos | SURNAME" in team colour (positions from the camera each frame)
  const tags=[];if(live&&!fin){const ord=[...R.cars].sort((a,b)=>b.prog-a.prog);
    for(const c of R.cars){if(c===p)continue;const d=Math.hypot(c.x-p.x,c.y-p.y);if(d>45)continue;
      _p.set(c.x,(c.zVis??c.z??0)+1.55,c.y).project(camera);if(_p.z>1||_p.z<-1||Math.abs(_p.x)>1.05||Math.abs(_p.y)>1.05)continue;
      tags.push({c,d,x:(_p.x+1)/2*view.W,y:(1-_p.y)/2*view.H,pos:ord.indexOf(c)+1})}
    tags.sort((a,b)=>a.d-b.d).splice(4);
    // no overlaps: nearer tags keep their place, farther ones step up above them
    const placed=[],tw=120*view.W/1920+60,th=24;for(const t of tags){let moved=true;while(moved){moved=false;for(const q of placed)if(Math.abs(q.x-t.x)<tw&&Math.abs(q.y-t.y)<th){t.y=q.y-th;moved=true}}placed.push(t)}}
  const key=tags.map(t=>t.c.code+t.pos).join();if(el.tags.__k!==key){el.tags.__k=key;
    el.tags.innerHTML=tags.map(t=>`<div data-c="${t.c.code}" style="--tc:${team(t.c.team).color}"><b>${t.pos}</b>${(t.c.name||t.c.code).split(' ').slice(-1)[0].toUpperCase()}</div>`).join('')}
  for(const t of tags){const n=el.tags.querySelector(`[data-c="${t.c.code}"]`);if(n){n.style.transform=`translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-100%)`;n.style.opacity=Math.max(0.45,Math.min(1,1.5-t.d/45)).toFixed(2)}}
}

// formation lap: the broadcast graphics (formation.js picks the shots); the driving display waits until the lights
let tvCut=null,tvWas=false;
function tvFrame(R){const F=R.player&&R.state==='count'?R.form:null;cls(el.hud||document.getElementById('hud'),'tv',!!F);
  if(!F){if(tvWas){tvWas=false;tvCut=null;if(R.player&&R.state==='count'&&!R.restart)banner(`Starting P${R.slot}`,`${R.track.name} · ${R.laps} lap${R.laps>1?'s':''}`,'')}return}
  tvWas=true;const k=R.gen+':'+F.cut;if(tvCut===k)return;tvCut=k;const s=F.shot,c=F.focus,p=R.player;
  set(el.tvc,s.name||R.track.info.name+' · '+R.laps+' laps');
  const L=el.tvl,[pos,img,box]=L.children,[a,b]=box.children;L.classList.remove('on','me');
  if(F.sc||c){const t=c?team(c.team):null,me=c===p;L.style.setProperty('--tc',t?t.color:'#f2a900');set(pos,c?'P'+(R.cars.indexOf(c)+1):'SC');img.style.display=t?'':'none';if(t)img.src=`assets/ui/teams/round/${c.team}.webp`;
    set(a,F.sc?(s.id==='pitin'||s.id==='scin'?'Into the pits, cars to the grid':F.wet?'Leads the field in the rain':'Follows the field'):me?'You start here':t.name);set(b,F.sc?'Safety car':(c.name||c.code).split(' ').slice(-1)[0]);
    cls(L,'me',me);void L.offsetWidth;L.classList.add('on')}}

// pit stop tyre choice: shown from the box call until the car stops in its box
import{COMPOUND}from'./physics.js';
import{pickCompound}from'./pit.js';
const PS=[['soft','Soft','#ff2d2d'],['mid','Medium','#ffd21f'],['hard','Hard','#f4f4f4'],['inter','Inter','#2bd14a'],['wet','Wet','#2a8bff']];
function pitSelFrame(R){const el2=document.getElementById('h-pitsel');if(!el2||!R.player)return;const p=R.player;
  // a strict boolean: toggle(cls, undefined) flips the class every frame
  const on=!!(!p.done&&!p.dnf&&(p.boxReq||(p.pit&&p.pit.phase==='in')));if(el2.classList.contains('on')!==on)el2.classList.toggle('on',on);if(!on)return;
  const rec=pickCompound(R,p),key=(p.nextComp||rec)+'|'+rec;if(el2.__k===key)return;el2.__k=key;
  document.getElementById('h-pso').innerHTML=PS.map(([id,n,col],i)=>`<button data-comp="${id}" class="${(p.nextComp||rec)===id?'sel':''}" style="--c:${col}"><i>${i+1}</i><b>${n}</b><small>~${Math.max(0.5,COMPOUND[id].life*(R.tyreScale||1)).toFixed(1)} laps${id===rec?' · advised':''}</small></button>`).join('')}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#h-pitsel [data-comp]');if(!b)return;import('./state.js').then(S=>{const p=S.race.player;if(p&&(p.boxReq||(p.pit&&p.pit.phase==='in')))p.nextComp=b.dataset.comp})});
// tyre compound badge (F1 TV): coloured ring with the initial
const TY={soft:['S','#ff2d2d'],mid:['M','#ffd21f'],hard:['H','#f4f4f4'],inter:['I','#3ecf4a'],wet:['W','#2f8cff']};
function tyreDot(k){const t=TY[k]||TY.mid;return`<u class="ty" style="--c:${t[1]}">${t[0]}</u>`}
// team radio panel (right side, as on the F1 broadcast): driver, number, team logo, live waveform and the words
let radio=null,greenT=-1e9;const rwave=[];
onRadio(m=>{radio={...m,until:m.start+m.dur*1000+1400}});
function radioFrame(R){
  const el2=document.getElementById('h-radio');if(!el2)return;const now=performance.now(),on=!!(radio&&now<radio.until&&R.player);
  if(el2.classList.contains('on')!==on)el2.classList.toggle('on',on);if(!on)return;
  const p=R.player,T=team(p.team);
  if(el2.__key!==radio){el2.__key=radio;el2.style.setProperty('--rc',T.color);
    document.getElementById('h-rname').textContent=(p.name||p.code||'').split(' ').slice(-1)[0].toUpperCase();
    document.getElementById('h-rnum').textContent=p.num??'';document.getElementById('h-rlogo').src=`assets/ui/teams/round/${p.team}.webp`;
    document.getElementById('h-rtext').textContent=radio.text?`"${radio.text.toUpperCase()}"`:'';rwave.length=0}
  const cv=document.getElementById('h-rwave'),g=cv.getContext('2d'),talking=now>=radio.start&&now<radio.start+radio.dur*1000;
  let lv=talking?radioLevel():0;
  if(talking&&lv<0.02)lv=0.25+0.55*Math.abs(Math.sin(now*0.013)*Math.sin(now*0.0047+1.3))*(0.6+0.4*Math.random());   // audio still locked: keep it alive
  rwave.push(Math.min(1,lv*1.6));if(rwave.length>75)rwave.shift();
  g.clearRect(0,0,cv.width,cv.height);const H=cv.height,mid=H/2;
  g.fillStyle='rgba(88,180,255,.25)';g.fillRect(0,mid-0.5,cv.width,1);
  for(let k=0;k<rwave.length;k++){const x=cv.width-(rwave.length-k)*4,h=Math.max(2,rwave[k]*(H-4));g.fillStyle=k>rwave.length-4?'#cfe9ff':'#58b4ff';g.fillRect(x,mid-h/2,2.4,h)}
}
// waving chequered flag on a pole (canvas): a 9 x 6 grid of squares, each corner moved by a travelling wave that grows
// away from the pole, lit by the slope of the cloth (folds catch the light, troughs go dark)
function chqFlag(cv,now){const g=cv.getContext('2d'),W=cv.width,H=cv.height,t=now/1000,C=9,Rw=6,x0=58,y0=34,fw=300,fh=190;
  g.clearRect(0,0,W,H);
  const P=(u,v)=>{const a=u*u*0.9+0.1*u,ph=u*7.2-t*6.2+v*0.9,dy=Math.sin(ph)*24*a,dx=-Math.abs(Math.sin(ph*0.5))*14*a-u*u*14;
    return[x0+u*fw+dx,y0+v*fh+dy+u*u*14,Math.cos(ph)*a]};
  const pts=[];for(let j=0;j<=Rw;j++){const r=[];for(let i=0;i<=C;i++)r.push(P(i/C,j/Rw));pts.push(r)}
  // soft shadow of the cloth
  g.save();g.filter='blur(10px)';g.fillStyle='rgba(0,0,0,.35)';g.beginPath();
  for(let i=0;i<=C;i++)g.lineTo(pts[0][i][0]+8,pts[0][i][1]+14);for(let i=C;i>=0;i--)g.lineTo(pts[Rw][i][0]+8,pts[Rw][i][1]+14);g.fill();g.restore();
  for(let j=0;j<Rw;j++)for(let i=0;i<C;i++){const a=pts[j][i],b=pts[j][i+1],c=pts[j+1][i+1],d=pts[j+1][i],sh=(a[2]+b[2]+c[2]+d[2])/4;
    const L=Math.max(0,Math.min(1,0.78+sh*0.5)),wht=(i+j)%2===0,v=wht?Math.round(150+105*L):Math.round(8+40*L);
    g.fillStyle=`rgb(${v},${v},${v+(wht?0:4)})`;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);g.lineTo(d[0],d[1]);g.closePath();g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=0.8;g.stroke()}
  // pole with a cap
  const pg=g.createLinearGradient(x0-12,0,x0+2,0);pg.addColorStop(0,'#5d6169');pg.addColorStop(0.45,'#e9ecf1');pg.addColorStop(1,'#3a3d44');
  g.fillStyle=pg;g.fillRect(x0-11,y0-14,9,H-y0+14);g.beginPath();g.arc(x0-6.5,y0-16,7,0,7);g.fillStyle='#d9dde3';g.fill()}
