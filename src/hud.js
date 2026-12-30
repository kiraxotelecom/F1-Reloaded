// In-race HUD in the style of the 2026 F1 broadcast: near-black panels, twin red bars, wide heavy lettering, colour only as accent.
// DOM panels; only changed values are written. Positions (left), map (bottom left), lap times and sectors (top right), team radio,
// battery, speed / gear / revs with the mini car (bottom right), start lights and race banners.
import{position,cfg}from'./state.js';
import{team}from'./data/teams.js';
import{gearInfo}from'./dash.js';
import{speedProfile,effGrip,gapTo}from'./ai.js';
import{mirror,quality,MIRROR_SHAPE,camera,view}from'./render.js';
import * as THREE from 'three';
const _p=new THREE.Vector3();
const MPATH='M'+MIRROR_SHAPE.map(([x,y])=>`${(x*640).toFixed(1)} ${(y*136).toFixed(1)}`).join(' L')+' Z';
import{flagSVG}from'./ui/flags.js';
import{surname}from'./ui/parts.js';
import{RED}from'./raceflags.js';
import{raceTime,finishTime,classify,lapsRun,lapGap}from'./penalties.js';
import{onRadio,radioLevel}from'./voice.js';
import{trackWord}from'./conditions.js';
import{order as qOrder}from'./session.js';
const PADK=['A','B','X','Y','LB','RB','LT','RT','Back','Start','L-stick','R-stick','D-pad ↑','D-pad ↓','D-pad ←','D-pad →','Home'];

export function fmt(t){if(t==null)return'--:--.---';const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(3)}
const fs=t=>t==null?'--.---':t.toFixed(3);
const LEDC=['#2bd14a','#2bd14a','#2bd14a','#2bd14a','#2bd14a','#ff2d2d','#ff2d2d','#ff2d2d','#ff2d2d','#ff2d2d','#3d7bff','#3d7bff','#3d7bff','#3d7bff','#3d7bff'];
// team colours bright enough for the dark panels and the map
const TC={kiraxo:'#19c8b4',red_bull:'#3d7bdc',racing_bulls:'#7c9bff',mercedes:'#27f4d2',ferrari:'#f5203c',mclaren:'#ff8000',aston_martin:'#24a57c',alpine:'#12a5e6',williams:'#2a7bff',haas:'#c3c7cb',audi:'#ff3a26',cadillac:'#b9bcc6'},tcol=t=>TC[t]||team(t).color;
// mini car: one green car for everyone; each part and each tyre goes from green through yellow, orange and maroon to red with its
// damage or wear (0..1), and is black once it is lost or flat
const STOPS=[[0,[46,222,92]],[.25,[255,222,38]],[.45,[255,138,20]],[.65,[150,20,48]],[.85,[255,30,44]],[1.01,[255,30,44]]];
const wearCol=(v,lift)=>{let i=0;while(STOPS[i+1][0]<=v)i++;const[a,A]=STOPS[i],[b,B]=STOPS[i+1],t=(v-a)/(b-a),k=lift?Math.max(0,1-Math.abs(v-.64)/.13)*.38:0,L=[255,154,168];   // lift: maroon is too dark for small text
  return`rgb(${A.map((q,n)=>{const c=q+(B[n]-q)*t;return Math.round(c+(L[n]-c)*k)})})`};
// half of the car from above, nose to the right, centre line y = 150.5; the other half is its mirror image
const HALF={su:'<path class="s" d="M462 128L518 84M500 130L518 84M548 133L530 84M150 120L112 88M190 108L122 88"/>',
 fl:'<path class="p" d="M155 150V66L318 67L372 64L446 41V112L440 150Z"/><path class="l" d="M170 82h22M170 74h22M384 66L440 98M446 100V150"/>',
 fw:'<path class="p" d="M566 41H640L647 76L668 138L668 143L630 139L588 137L590 78L566 76Z"/><path class="l" d="M604 78L606 137M622 77L632 138M638 76L652 139M566 76H647"/>',
 body:'<path class="p b" d="M126 150.5V124L176 119L200 98C228 78 280 63 330 63C364 63 390 70 398 86L404 118L455 127L560 134L662 140Q669 145 669 150.5Z"/><path class="l" d="M200 118C250 104 330 108 392 116M398 86C384 96 372 112 366 130M455 127L470 150M560 134V150"/>',
 rw:'<path class="p" d="M35 82H99V150.5H35Z"/><path class="l" d="M52 82V150M68 82V150M35 90H99"/>'};
const TYBOX=[[485,36,80,46],[485,219,80,46],[73,34,82,52],[73,215,82,52]];   // FL FR RL RR
const CAR_SVG=`<svg viewBox="-6 14 313 716"><defs><linearGradient id="mcv" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="241"><stop offset="0" stop-opacity=".42"/><stop offset=".5" stop-color="#5dff8c" stop-opacity=".22"/><stop offset="1" stop-opacity=".42"/></linearGradient></defs><g transform="translate(0 706) rotate(-90)">
 ${['su','fl','fw','body','rw'].map(k=>`<g id="h-d${k}">${HALF[k]}<g transform="translate(0 301) scale(1 -1)">${HALF[k]}</g></g>`).join('')}
 <path d="M126 177V124L176 119L200 98C228 78 280 63 330 63C364 63 390 70 398 86L404 118L560 134L662 140Q676 150.5 662 161L560 167L404 183L398 215C390 231 364 238 330 238C280 238 228 223 200 203L176 182Z" fill="url(#mcv)"/><path d="M176 150.5H296" stroke="#0a2d16" stroke-width="5"/>
 <path d="M292 124C330 112 378 122 398 150.5C378 179 330 189 292 177" fill="#07180d" fill-opacity=".75" stroke="#b9ffcd" stroke-width="6"/><path d="M398 150.5H420" stroke="#b9ffcd" stroke-width="6"/><circle cx="330" cy="150.5" r="17" fill="#dcffe6"/><path d="M336 139a12 12 0 0 1 0 23z" fill="#07180d"/>
 ${TYBOX.map(([x,y,w,h],i)=>`<g id="h-t${i}"><rect class="p t" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><path class="l" d="${[.2,.4,.6,.8].map(k=>`M${x+w*k} ${y+5}v${h-10}`).join('')}"/></g>`).join('')}</g></svg>`;
const PARTN={fw:['Front','wing'],rw:['Rear','wing'],su:['Wheel','arms'],fl:['Floor','']};
const ARC='M16 162 V78 A58 58 0 0 1 74 20 H330';   // rev strip: up the left side, round the corner, along the top
const TYRE={soft:['#ff2d2d','Soft'],mid:['#ffd21f','Medium'],hard:['#f4f4f4','Hard'],inter:['#2bd14a','Inter'],wet:['#2a8bff','Wet']};
let mapSec=[],mapTags=[],mapTurns=[],el=null,raceGen=-1,lastTower=0,lastLap=-1,lastBest=null,bannerT=0,mapFor=null,mapPath=null,mapX=null,mapY=null;
const set=(e,v)=>{if(e.__v!==v){e.__v=v;e.textContent=v}};
const cls=(e,c,on)=>{if(e.classList.contains(c)!==!!on)e.classList.toggle(c,!!on)};

function build(){
  const h=document.createElement('div');h.id='hud';
  h.innerHTML=`<aside class="h-tower" id="h-towr"><div class="h-th"><i class="tw2"></i><b id="h-kind"></b><span id="h-trk"></span></div><div class="h-flagb" id="h-flagb"><i>FIA</i><b id="h-flagt"></b></div><div class="h-rcm" id="h-rcm"><i>RACE CONTROL</i><b id="h-rcmt"></b></div><div id="h-rows"></div><div class="h-pitf" id="h-pitf"></div></aside>
  <div class="h-mirror" id="h-mirror"><svg viewBox="0 0 640 136"><defs><linearGradient id="mgR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b4f5a"/><stop offset=".12" stop-color="#1c1d25"/><stop offset=".85" stop-color="#0d0d14"/><stop offset="1" stop-color="#2a2c35"/></linearGradient><linearGradient id="mgS" x1=".1" y1="0" x2=".32" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity=".13"/><stop offset=".62" stop-color="#fff" stop-opacity=".05"/><stop offset=".625" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="mgV" cx=".5" cy=".5" r=".62"><stop offset=".62" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></radialGradient><mask id="mgO" maskUnits="userSpaceOnUse" x="-20" y="-20" width="680" height="176"><rect x="-20" y="-20" width="680" height="176" fill="#fff"/><path d="${MPATH}" fill="#000"/></mask></defs>
   <path d="${MPATH}" fill="url(#mgV)"/><path d="${MPATH}" fill="url(#mgS)"/><g mask="url(#mgO)" fill="none" stroke-linejoin="round"><path d="${MPATH}" stroke="#7d828e" stroke-opacity=".55" stroke-width="15"/><path d="${MPATH}" stroke="url(#mgR)" stroke-width="13"/></g><path d="${MPATH}" fill="none" stroke="#000" stroke-opacity=".8" stroke-width="2.5"/></svg></div>
  <div class="h-lapp"><div class="h-lh"><b><u id="h-lapw">LAP</u> <u id="h-lapn">1</u></b><span id="h-lname"></span><i></i></div>
   <div class="h-now"><b id="h-lt">0:00.000</b><i id="h-delta"></i></div>
   <div class="h-sec">${[0,1,2].map(k=>`<div id="h-s${k}"><span>Sector ${k+1}</span><b>--.---</b></div>`).join('')}</div>
   <div class="h-lr hl"><span>Last lap</span><b id="h-last">--:--.---</b></div><div class="h-lr"><span>Best lap</span><b id="h-best">--:--.---</b></div><div class="h-lr qln"><span id="h-needl"></span><b id="h-need"></b></div>
   <div class="h-wx" id="h-wx"><b></b><span></span><i></i></div></div>
  <div class="h-map"><canvas id="h-mapc"></canvas></div>
  <div class="h-dash"><svg class="h-arc" viewBox="0 0 340 170"><defs><mask id="h-am"><path id="h-amp" d="${ARC}" stroke="#fff" stroke-width="20" fill="none" pathLength="1000" stroke-dasharray="0 1000"/></mask></defs>
    <path d="${ARC}" class="a0"/><path d="${ARC}" class="a1" mask="url(#h-am)"/><rect id="h-red" width="5" height="22" rx="1"/></svg>
   <div class="h-read"><div><b id="h-kmh">0</b><span>KM/H</span></div><i></i><div class="h-g"><b id="h-gear">N</b><span id="h-rpm">4000 RPM</span></div></div>
   <div class="h-bars"><div><span>THR</span><i><u id="h-thr"></u></i><em id="h-thrv">0%</em></div><div class="br"><span>BRK</span><i><u id="h-brk"></u></i><em id="h-brkv">0%</em></div></div>
   <div class="h-car">${CAR_SVG}${[0,1,2,3].map(i=>`<b class="tp t${i}" id="h-tp${i}">100%</b>`).join('')}
     <div class="mc-ty" id="h-tyre"></div><div class="mc-dm" id="h-dm"></div></div></div>
  <div class="h-batt" id="h-batt"><div class="bt-h"><i class="tw2"></i><b>BATTERY</b><span class="h-stat" id="h-stat"></span></div>
   <div class="bt-row"><b class="bt-pct"><u id="h-btp">100</u>%</b><div class="bt-segs">${'<i></i>'.repeat(20)}</div></div>
   <div class="bt-md"><div id="h-mb"><kbd></kbd><b>BOOST</b><span></span></div><div id="h-mo"><kbd></kbd><b>OVERTAKE</b><span></span></div></div></div>
  <div class="h-tv" id="h-tv"><div class="tv-bug"><b>Formation lap</b><span id="h-tvc"></span></div>
   <div class="tv-low" id="h-tvl"><em></em><img alt=""><div><small></small><b></b></div></div>
   <button id="h-skip"><kbd class="key">Enter</kbd><kbd class="pad">A</kbd><span>Skip to the start</span></button></div>
  <div class="h-lights" id="h-lights">${[0,1,2,3,4].map(()=>'<div><i></i><i></i></div>').join('')}</div>
  <div class="h-pitsel" id="h-pitsel"><div class="ps-h"><b>BOX</b><span>Choose your tyres</span></div><div class="ps-o" id="h-pso"></div><small id="h-psh"></small></div>
  <div class="h-radio" id="h-radio"><div class="hr-top"><i class="hr-bg" id="h-rbg"></i><div class="hr-lv" id="h-rwave">${'<i></i>'.repeat(15)}</div><div class="hr-who"><b id="h-rname"></b><span>RADIO</span></div><div class="hr-num" id="h-rnum"><s></s><u></u></div><img id="h-rlogo" alt=""></div>
   <div class="hr-tx"><p id="h-rtext"></p><p class="d" id="h-rrep"></p></div></div>
  <div class="h-banner" id="h-banner"><b></b><span></span></div><div class="h-tags" id="h-tags"></div>`;
  document.getElementById('game').appendChild(h);
  el={};h.querySelectorAll('[id]').forEach(n=>el[n.id.replace('h-','')]=n);el.dash=h.querySelector('.h-dash');
  el.lightsDots=[...h.querySelectorAll('.h-lights>div')];el.amp=h.querySelector('#h-amp');
  el.arcPath=h.querySelector('.h-arc .a0');el.arcL=el.arcPath.getTotalLength();el.red=h.querySelector('#h-red');
}
function banner(title,sub,kind){const b=el.banner;b.querySelector('b').textContent=title;b.querySelector('span').textContent=sub||'';b.className='h-banner on '+(kind||'');bannerT=performance.now()}

// the map: sectors in red, blue and yellow as on the broadcast, their names beside the road, the number of the next corner, the cars
const SCOL=['#ff2436','#2f9dff','#ffe21f'],MF='"Reloaded UI",system-ui,sans-serif';
function minimap(R){
  const c=el.mapc,T=R.track,dpr=Math.min(devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;const k=Math.max(w/420,.58);
  if(mapFor!==T||c.width!==Math.round(w*dpr)){mapFor=T;c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);const b=T.bounds,px=30*k,py=30*k,s=Math.min((w-2*px)/(b.maxx-b.minx),(h-2*py)/(b.maxy-b.miny));
    const ox=(w-(b.maxx-b.minx)*s)/2,oy=(h-(b.maxy-b.miny)*s)/2;mapX=x=>ox+(x-b.minx)*s;mapY=y=>oy+(y-b.miny)*s;
    const n=T.pts.length,Q=T.pts.map(q=>[mapX(q[0]),mapY(q[1])]),cut=[0,Math.round(T.info.sectors[0]*n),Math.round(T.info.sectors[1]*n),n];
    mapPath=new Path2D();Q.forEach((q,i)=>i?mapPath.lineTo(...q):mapPath.moveTo(...q));mapPath.closePath();
    mapSec=[0,1,2].map(j=>{const P=new Path2D();for(let i=cut[j];i<=cut[j+1];i++){const q=Q[i%n];i===cut[j]?P.moveTo(...q):P.lineTo(...q)}return P});
    // a label's place: beside its piece of road, clear of the road and of the other labels
    const free=(x,y,bw,bh)=>{let m=1e9;for(let i=0;i<n;i+=3){const q=Q[i];m=Math.min(m,Math.hypot(Math.max(0,Math.abs(q[0]-x)-bw/2),Math.max(0,Math.abs(q[1]-y)-bh/2)))}return m},in2=(x,y,bw,bh)=>x>bw/2&&x<w-bw/2&&y>bh/2&&y<h-bh/2;
    const side=(i,d)=>{const a=Q[(i-3+n)%n],b2=Q[(i+3)%n],l=Math.hypot(b2[0]-a[0],b2[1]-a[1])||1;return[Q[i][0]-(b2[1]-a[1])/l*d,Q[i][1]+(b2[0]-a[0])/l*d]};
    const bw=86*k,bh=22*k;mapTags=[];for(let j=0;j<3;j++){let best=null,bs=-1e9;const L=cut[j+1]-cut[j];for(let f=.12;f<=.88;f+=.04)for(const sg of[1,-1])for(let d=16*k;d<=74*k;d+=7*k){const i=(cut[j]+Math.round(L*f))%n,[x,y]=side(i,sg*d);if(!in2(x,y,bw,bh))continue;
        const g=free(x,y,bw,bh);let sc=Math.min(g,11*k)*6-d-Math.abs(f-.5)*22*k;for(const t of mapTags)if(Math.abs(t[0]-x)<bw+4*k&&Math.abs(t[1]-y)<bh+4*k)sc-=900*k;if(sc>bs){bs=sc;best=[x,y]}}
      if(best)mapTags.push([...best,j])}
    const tw=22*k,th=20*k;mapTurns=(T.info.turns||[]).map((i,q)=>{let best=null,bs=-1e9;for(const sg of[1,-1])for(let d=18*k;d<=46*k;d+=4*k){const[x,y]=side(i%n,sg*d);if(!in2(x,y,tw,th))continue;let sc=Math.min(free(x,y,tw,th),8*k)*6-d;for(const t of mapTags)if(Math.abs(t[0]-x)<(bw+tw)/2&&Math.abs(t[1]-y)<(bh+th)/2)sc-=300*k;if(sc>bs){bs=sc;best=[x,y]}}return best&&{i,n:q+1,x:best[0],y:best[1]}}).filter(Boolean)}
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.lineJoin='round';
  const txt=(s,x,y,px,col)=>{g.font=`900 ${px}px ${MF}`;if('fontStretch'in g)g.fontStretch='extra-expanded';g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.fillText(s,x,y+px*.06)};
  g.strokeStyle='#0c0c15';g.lineWidth=13*k;g.stroke(mapPath);
  // race control on the map: under a flag the sectors lose their colours, so yellow can only mean danger. A sector under a local
  // yellow flashes, the whole lap is yellow under the VSC / safety car and red under a red flag
  const fAll=R.flag==='red'?'#ff2a1f':R.flag?'#ffd21f':null,ys=!!(R.ylw&&R.ylw.some(v=>v>0)),fl=(performance.now()/380|0)%2;
  mapSec.forEach((P,j)=>{const y=fAll||(R.ylw&&R.ylw[j]>0?'#ffd21f':null);g.strokeStyle=y?(fAll||fl?y:'#5d5312'):ys?'#c9ccd6':SCOL[j];g.lineWidth=(y?8:5)*k;g.stroke(P)});
  const s0=T.pts[0],s1=T.pts[2],a0=Math.atan2(mapY(s1[1])-mapY(s0[1]),mapX(s1[0])-mapX(s0[0]));g.save();g.translate(mapX(s0[0]),mapY(s0[1]));g.rotate(a0);g.fillStyle='#fff';g.fillRect(-2*k,-10*k,4*k,20*k);g.restore();
  for(const[x,y,j]of mapTags){g.fillStyle='#0c0c15';g.fillRect(x-43*k,y-11*k,86*k,22*k);txt('SECTOR '+(j+1),x,y,12*k,R.ylw&&R.ylw[j]>0?'#ffd21f':ys||fAll?'#fff':SCOL[j])}
  const p=R.player,N=T.N;let nx=null,nd=1e9;for(const t of mapTurns){const d=((t.i-(p.idx||0))%N+N)%N;if(d<nd){nd=d;nx=t}}
  if(nx&&!p.pit){g.fillStyle='#ea0a14';g.fillRect(nx.x-11*k,nx.y-10*k,22*k,20*k);txt(String(nx.n),nx.x,nx.y,13*k,'#fff')}
  for(const car of[...R.cars].reverse()){const me=car===p;if(me)continue;g.fillStyle=tcol(car.team);g.beginPath();g.arc(mapX(car.x),mapY(car.y),5.5*k,0,7);g.fill();g.strokeStyle='#0c0c15';g.lineWidth=1.6*k;g.stroke();
    // the car that brought out a yellow: a yellow ring
    if(R.ylwWho&&R.ylwWho.includes(car)&&!car.gone){g.beginPath();g.arc(mapX(car.x),mapY(car.y),9.5*k,0,7);g.strokeStyle='#ffd21f';g.lineWidth=2.5*k;g.stroke()}}
  g.beginPath();g.arc(mapX(p.x),mapY(p.y),9*k,0,7);g.fillStyle='#fff';g.fill();g.strokeStyle='#ea0a14';g.lineWidth=4*k;g.stroke();
}

export function drawHud(ctx,view,R){
  radioFrame(R);pitSelFrame(R);if(el)tvFrame(R);
  ctx.setTransform(1,0,0,1,0,0);if(!ctx.__cleared){ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.__cleared=true}
  if(!el)build();
  const p=R.player,live=R.state==='race'||R.state==='end';
  el.hud=el.hud||document.getElementById('hud');cls(el.hud,'on',!!p&&R.state!=='idle');if(!p)return;
  const now=performance.now();
  if(raceGen!==R.gen){raceGen=R.gen;el.batt.__k=0;lastLap=-1;lastBest=null;mapFor=null;el.banner.className='h-banner'}
  // lap / timing
  const lap=Math.min(p.lap+1,R.laps),SS=R.sess;cls(el.hud,'sess',!!SS);if(SS){const k=(SS.flag?0:Math.ceil(SS.left));set(el.lapn,p.q.best?'P'+(sessOrder(R).indexOf(p)+1):'–');set(el.trk,SS.flag?'FLAG':`${k/60|0}:${String(k%60).padStart(2,'0')}`);set(el.kind,SS.type==='practice'?'FP':SS.id);set(el.lapw,'POS.');const cut=SS.cut&&sessOrder(R)[SS.cut-1];set(el.need,cut?cut.q.best?fmt(cut.q.best):'No time yet':fmt(sessOrder(R)[0].q.best));set(el.needl,cut?'To go through':'Fastest')}
  else{set(el.lapn,String(lap));set(el.kind,R.track.name.split('-')[0].toUpperCase());const n=`${lap}/${R.laps}`;if(el.trk.__v!==n){el.trk.__v=n;el.trk.innerHTML=`<small>LAP</small>${lap}<em>/${R.laps}</em>`}set(el.lapw,'LAP')}
  set(el.lname,surname(p.name||p.code||''));
  const lt=live&&!(SS&&p.inPit)?R.raceT-p.lapStart:0;set(el.lt,fmt(lt));
  const lastT=p.laps&&p.laps.length?p.laps[p.laps.length-1]:null;set(el.last,fmt(lastT));set(el.best,fmt(p.best));
  // mirror frame follows the render rect (render.js)
  const mr=mirror.rect,mon=!!mr&&mirror.on&&!mirror.tv&&quality.level!=='low';if(mr&&el.mirror.__r!==mr){el.mirror.__r=mr;Object.assign(el.mirror.style,{left:mr.x+'px',top:mr.y+'px',width:mr.w+'px',height:mr.h+'px'})}cls(el.mirror,'on',mon);
  // live delta vs best lap at the same point of the lap (sector-based estimate)
  if(p.best!=null&&p.bestSec&&p.bestSec.every(x=>x!=null)){let ref=0;for(let k=0;k<p.sec;k++)ref+=p.bestSec[k];const doneT=p.cur.slice(0,p.sec).reduce((a,b)=>a+(b||0),0);
    const dlt=doneT-ref;set(el.delta,p.sec?((dlt<=0?'−':'+')+Math.abs(dlt).toFixed(3)):'');cls(el.delta,'neg',dlt<=0)}else set(el.delta,'');
  // sectors: purple = best of anyone this race, green = personal best, yellow = slower, grey = running
  const allBest=[0,1,2].map(k=>Math.min(...R.cars.map(c=>c.bestSec&&c.bestSec[k]!=null?c.bestSec[k]:1e9)));
  for(let k=0;k<3;k++){const box=el['s'+k];let t=p.cur[k],st='';
    if(t==null&&k===p.sec&&live&&!(SS&&p.inPit)){t=R.raceT-p.secStart;st='run'}else if(t==null&&p.last){t=p.last[k];st='old'}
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
  const th=p.gasIn||0,bk=p.brakeIn||0;el.thr.style.width=th*100+'%';el.brk.style.width=bk*100+'%';set(el.thrv,Math.round(th*100)+'%');set(el.brkv,Math.round(bk*100)+'%');
  // battery: twenty cells that empty as Boost / Overtake deploy and refill under braking (white while charging, green on Overtake,
  // red when nearly empty), and the two buttons with what each can do now
  {const er=p.er??1,n=Math.ceil(er*20-1e-6),b=el.batt,mode=p.boostMode;if(b.__n!==n){b.__n=n;b.querySelectorAll('.bt-segs i').forEach((s,i)=>cls(s,'on',i<n))}
    set(el.btp,String(Math.round(er*100)));
    const flat=er<=.01,low=er<.12,chg=(p.erRate||0)>.02&&er<1,bc='h-batt'+(mode==='ot'?' m-ot':chg?' m-chg':low?' m-low':'')+(p.erEmpty?' m-empty':'');if(b.className!==bc)b.className=bc;
    let gap=9;if(p.otAvail){const v=Math.max(15,Math.hypot(p.vx,p.vy));for(const o of R.cars)if(o!==p&&!o.dnf&&!o.gone){const d=gapTo(p,o,R.track);if(d>0&&d/v<gap)gap=d/v}if(now-(el.mo.__gt||0)>200){el.mo.__gt=now;el.mo.__g=gap<2?`Gap ${gap.toFixed(1)} s`:'Ready'}}
    const tile=(e,c,t)=>{if(e.className!==c)e.className=c;set(e.lastChild,t)};
    mode==='boost'?tile(el.mb,'use b','In use'):flat?tile(el.mb,'','Empty'):R.flag||p.pit?tile(el.mb,'','Not now'):mode==='ot'?tile(el.mb,'','Ready'):tile(el.mb,'rdy b',low?'Low':'Ready');
    mode==='ot'?tile(el.mo,'use o','In use'):flat?tile(el.mo,'','Empty'):R.flag||p.pit?tile(el.mo,'','Not now'):p.otAvail?tile(el.mo,'rdy o',el.mo.__g||'Ready'):tile(el.mo,p.otTry?'no':'','Not in range');
    // the player's own keys, or the buttons of the controller
    const pd=document.body.classList.contains('pad'),K=pd?[PADK[cfg.binds.pad.boost],PADK[cfg.binds.pad.overtake]]:[cfg.binds.key.boost,cfg.binds.key.overtake].map(a=>{const q=a.find(Boolean);return q&&(KEYN[q]||(q.length===1?q.toUpperCase():q[0].toUpperCase()+q.slice(1)))}),kk=K.join();
    if(b.__k!==kk){b.__k=kk;[el.mb,el.mo].forEach((e,i)=>{e.firstChild.textContent=K[i]||'';e.firstChild.hidden=!K[i]})}}
  // mini car: the compound (changes at a stop), the wear of each tyre and the damage of each part
  const tk=p.comp||(cfg.setup&&cfg.setup.tyre)||'mid';if(el.tyre.__v!==tk){el.tyre.__v=tk;el.tyre.innerHTML=tyreDot(tk)+`<span>${(TYRE[tk]||TYRE.mid)[1]}</span>`}
  const paint=(e,v,out,c)=>{const q=out?'x':Math.round(v*50);if(!e||e.__q===q)return;e.__q=q;e.setAttribute('class',out?'lost':c);e.style.setProperty('--k',out?'#000':wearCol(q/50))};
  paint(el.dbody,0,false,'');
  if(p.tw)for(let i=0;i<4;i++){const v=Math.round(p.tw[i]*100),n=el['tp'+i],L=p.lost&&p.lost[i],F=p.flat&&p.flat[i],w=Math.max(0,Math.min(.99,1-p.tw[i]));set(n,L?'LOST':F?'FLAT':v+'%');
    const c=L||F?'':w<.12?'#fff':wearCol(Math.round(w*50)/50,true);if(n.__c!==c){n.__c=c;n.style.color=c}cls(n,'out',L||F);paint(el['t'+i],w,L||F,'')}
  if(p.dmg){const D=Object.keys(PARTN).map(k=>{const v=p.dmg[k]||0,wing=k==='fw'||k==='rw',gone=wing&&v>=.85;return{k,v,gone,x:gone?1:Math.min(.99,wing?v/.9:v)}});   // a wing comes off at 0.85 (render.js)
    for(const d of D)paint(el['d'+d.k],d.x,d.gone,d.x>=.1?'hit':'');
    const H=D.filter(d=>d.x>=.1).sort((a,b)=>b.x-a.x),t=H[0],key=t?H.map(d=>d.k+(d.gone?'x':Math.round(d.v*100))).join():'ok';
    if(el.dm.__v!==key){el.dm.__v=key;el.dm.className='mc-dm'+(t?'':' ok');el.dm.innerHTML=t?`${PARTN[t.k].filter(Boolean).join('<br>')}<br><b style="color:${t.gone?'#fff':wearCol(t.x,true)}">${t.gone?'Lost':Math.round(t.v*100)+'%'}</b>${H[1]?`<br><em>+${H.length-1} more</em>`:''}`:'No<br>damage'}
    if(p.dmgNew){banner({fw:'Front wing damage',rw:'Rear wing damage',fl:'Floor damage',su:'Suspension damage'}[p.dmgNew],'Car performance reduced','dmg');p.dmgNew=null}}
  // a puncture / lost wheel outranks the part damage from the same hit; retirement outranks both
  if(p.wheelNew){const w=p.wheelNew,cn=['front left','front right','rear left','rear right'][w.w];p.wheelNew=null;banner(w.lost?'Wheel lost':'Puncture',cn,'dmg')}
  if(p.dnf&&!p.dnfShown){p.dnfShown=true;banner('Retired',({wheel:'Wheel lost',suspension:'Suspension failure',impact:'Heavy impact',damage:'Heavy damage',stopped:'Car stopped on track',reversing:'Reversing on track',wrongway:'Driving the wrong way'}[p.dnfWhy]||'Heavy damage'),'fin')}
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
    const cl='h-tower'+(R.sess?' q':'')+(fk?' '+fk:'')+(rcm?' rc-'+rcm.kind:'');if(el.towr.className!==cl)el.towr.className=cl;set(el.flagt,fl);set(el.rcmt,rcm?rcm.text:'')}
  if(p.pitDone&&!p.pitDoneShown){p.pitDoneShown=p.pitDone;banner(`Pit stop · ${p.pitDone.t.toFixed(1)} s`,`${(TYRE[p.pitDone.comp]||TYRE.mid)[1]} tyres${p.pitDone.wing?' + new front wing':''} fitted`,'')}
  if(p.pitDone!==p.pitDoneShown)p.pitDoneShown=null;
  const NM={soft:'Softs',mid:'Mediums',hard:'Hards',inter:'Inters',wet:'Wets'};
  const stat=p.pit&&p.pit.phase==='box'&&p.pit.hold?[`Serving ${p.pit.hold} s penalty · ${Math.ceil(-p.pit.t)}`,'yel']:p.inPit?['Pit limiter · 80 km/h','blu']:p.handed?['Into the pits · your car drives itself','blu']:R.flag==='red'?['Red flag · slow down','red']:p.boxReq?['Box requested · '+(R.sess?'back to the garage':NM[p.nextComp]||'new tyres'),'blu']:R.flag==='sc'?['Safety car','yel']:R.flag==='vsc'?['Virtual safety car','yel']:p.yellow?['Yellow flag · no overtaking','yel']:p.off?['Track limits','yel']:R.sess&&R.sess.flag?['Session over','gry']:R.sess&&p.q.del?['Lap deleted','yel']:R.sess&&p.q.kind==='out'?['Out lap','blu']:R.sess&&p.q.clean?['Timed lap','blu']:R.autoBrake?['Brake assist','red']:p.tow&&!p.boost?['Slipstream','gry']:null;
  set(el.stat,stat?stat[0]:'');{const c='h-stat'+(stat?' on '+stat[1]:'');if(el.stat.className!==c)el.stat.className=c}
  // timing tower (5 Hz)
  if(R.sess){if(now-lastTower>200){lastTower=now;sessTower(R,p)}}
  else if(now-lastTower>200){lastTower=now;const ord=[...R.cars].sort((a,b)=>b.prog-a.prog),lead=ord[0],v=Math.max(30,Math.hypot(lead.vx,lead.vy)),step=R.track.total/R.track.N;
    ord.sort((a,b)=>(a.dnf?1:0)-(b.dnf?1:0));   // retired cars at the bottom
    // every car (F1 TV shows the whole field); compact rows for a big grid
    el.rows.classList.toggle('dense',ord.length>12);
    // status in place of the gap (F1 TV): RET retired, PIT in the pit lane (OUT LAP belongs to practice / qualifying)
    el.rows.innerHTML=ord.map((c,i)=>{const gap=i===0?'Leader':'+'+((lead.prog-c.prog)*step/v).toFixed(1);
      const st=c.dnf?['ret','RET']:c.inPit||c.pit?['pit','PIT']:['',gap];
      return`<div class="${c===p?'you':''}${c.dnf?' ret':''}"><b>${i+1}</b><i style="background:${tcol(c.team)}"></i><img src="assets/ui/teams/round/${c.team}.webp" alt="">${flagSVG(c.nat)}<span>${c.code}</span><em class="${st[0]}">${st[1]}</em>${c.dnf?'<u></u>':tyreDot(c.comp)}${c.pen&&!c.dnf?`<s class="${c.pit&&c.pit.phase==='box'&&c.pit.hold?'srv':''}">+${c.pen}s</s>`:''}</div>`}).join('')
    const f=R.pitFeed&&now-R.pitFeed.t<8000?R.pitFeed:null;const ph=f?`<i>PIT STOP</i><span>${f.code}</span>${tyreDot(f.from)}<em>→</em>${tyreDot(f.to)}<b>${f.dur.toFixed(1)}s</b>`:'';if(el.pitf.__v!==ph){el.pitf.__v=ph;el.pitf.innerHTML=ph}cls(el.pitf,'on',!!f)}
  // start lights: five pairs light up, then all out = go
  const cd=R.state==='count'&&!(R.intro>0);cls(el.lights,'on',cd||(R.state==='race'&&!R.sess&&R.raceT<0.8));
  if(cd){const n=Math.max(0,Math.min(5,Math.floor((R.cd0??5.6)-R.cdown)));el.lightsDots.forEach((d,i)=>cls(d,'lit',i<n&&R.cdown>0))}
  else el.lightsDots.forEach(d=>cls(d,'lit',false));
  // banners
  if(R.state==='race'){if(R.sess)lastLap=p.lap;else if(lastLap!==p.lap){if(lastLap>=0&&p.lap<R.laps)banner(p.lap===R.laps-1?'Final lap':`Lap ${p.lap+1}`,`${R.laps-p.lap} to go`,p.lap===R.laps-1?'fin':'');lastLap=p.lap}
    if(R.sess){const N=R.sess.news;for(const n of N)if(n.c===p&&!n.seen){n.seen=true;banner(n.pos===1?'Fastest lap':`P${n.pos}`,fmt(n.t),n.pos===1?'pur':'grn')}}
    else if(p.best!=null&&p.best!==lastBest){const fastest=R.cars.every(c=>c===p||c.best==null||p.best<=c.best);if(lastBest!==null||p.laps.length===1)banner(fastest?'Fastest lap':'Personal best',fmt(p.best),fastest?'pur':'grn');lastBest=p.best}
  }
  if(R.state==='race'&&!R.sess&&R.raceT<0.05&&R.raceT>0)banner('Lights out','Go!','red');
  if(R.state==='race'&&!R.sess&&el.__st==='count'&&R.raceT>1)banner('Race restart',`Lap ${R.restartLap||''}`,'red');el.__st=R.state;
  if(el.banner.classList.contains('on')&&now-bannerT>2200)el.banner.classList.remove('on');
  // name tags over nearby cars in view: "pos | SURNAME" in team colour (positions from the camera each frame)
  const tags=[];if(live&&!(R.state==='end'&&p.done)){const ord=R.sess?sessOrder(R):[...R.cars].sort((a,b)=>b.prog-a.prog);
    for(const c of R.cars){if(c===p||(R.sess&&(c.inPit||p.inPit)))continue;const d=Math.hypot(c.x-p.x,c.y-p.y);if(d>45)continue;
      _p.set(c.x,(c.zVis??c.z??0)+1.55,c.y).project(camera);if(_p.z>1||_p.z<-1||Math.abs(_p.x)>1.05||Math.abs(_p.y)>1.05)continue;
      tags.push({c,d,x:(_p.x+1)/2*view.W,y:(1-_p.y)/2*view.H,pos:ord.indexOf(c)+1})}
    tags.sort((a,b)=>a.d-b.d).splice(4);
    // no overlaps: nearer tags keep their place, farther ones step up above them
    const placed=[],tw=120*view.W/1920+60,th=24;for(const t of tags){let moved=true;while(moved){moved=false;for(const q of placed)if(Math.abs(q.x-t.x)<tw&&Math.abs(q.y-t.y)<th){t.y=q.y-th;moved=true}}placed.push(t)}}
  const key=tags.map(t=>t.c.code+t.pos).join();if(el.tags.__k!==key){el.tags.__k=key;
    el.tags.innerHTML=tags.map(t=>`<div data-c="${t.c.code}" style="--tc:${team(t.c.team).color}"><b>${t.pos}</b>${(t.c.name||t.c.code).split(' ').slice(-1)[0].toUpperCase()}</div>`).join('')}
  for(const t of tags){const n=el.tags.querySelector(`[data-c="${t.c.code}"]`);if(n){n.style.transform=`translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-100%)`;n.style.opacity=Math.max(0.45,Math.min(1,1.5-t.d/45)).toFixed(2)}}
}

// practice and qualifying: the order by best lap, what each car is doing, and the line of the cut
const sessOrder=R=>{if(R.__soT!==R.raceT||!R.__so||R.__so.length!==R.cars.length){R.__soT=R.raceT;R.__so=qOrder(R)}return R.__so};
function sessTower(R,p){const S=R.sess,O=sessOrder(R),b=O[0].q.best;el.rows.classList.toggle('dense',O.length>12);cls(el.towr,'q',true);
  el.rows.innerHTML=O.map((c,i)=>{const q=c.q,g=q.best==null?q.kind==='fast'&&q.clean?'On a lap':q.kind==='garage'?'Garage':q.kind==='in'?'In lap':'Out lap':i?'+'+(q.best-b).toFixed(3):fmt(b),k=c.pit&&c.pit.phase!=='out'&&c.pit.phase!=='leave'?'pit':q.clean?'f':q.best==null?'o':'';
    return`<div class="${c===p?'you':''}${S.cut===i&&i?' cut':''}${S.cut&&i>=S.cut?' dz':''}"><b>${i+1}</b><i style="background:${tcol(c.team)}"></i><img src="assets/ui/teams/round/${c.team}.webp" alt="">${flagSVG(c.nat)}<span>${c.code}</span><em class="${k}">${k==='pit'&&q.best!=null?'<small>PIT</small> ':''}${g}</em>${tyreDot(c.comp)}</div>`}).join('')}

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
import{lapRange}from'./physics.js';
import{pickCompound}from'./pit.js';
const KEYN={' ':'Space',arrowup:'↑',arrowdown:'↓',arrowleft:'←',arrowright:'→'};
const PS=[['soft','Soft','#ff2d2d'],['mid','Medium','#ffd21f'],['hard','Hard','#f4f4f4'],['inter','Inter','#2bd14a'],['wet','Wet','#2a8bff']];
function pitSelFrame(R){const el2=document.getElementById('h-pitsel');if(!el2||!R.player)return;const p=R.player;
  // a strict boolean: toggle(cls, undefined) flips the class every frame
  const on=!!(!R.sess&&!p.done&&!p.dnf&&(p.boxReq||(p.pit&&p.pit.phase==='in')));if(el2.classList.contains('on')!==on)el2.classList.toggle('on',on);if(!on)return;
  const wet=R.wx?Math.round(R.wx.line*4)/4:0,rec=pickCompound(R,p),B=cfg.binds,key=[wet,p.nextComp||rec,rec,B.pad.tyreL,B.pad.tyreR,B.key.tyreL,B.key.tyreR].join('|');if(el2.__k===key)return;el2.__k=key;
  // the player's own buttons for it (Settings > Controls)
  const kb=[...'12345',...[...B.key.tyreL,...B.key.tyreR].filter(Boolean)].map(k=>`<kbd class="key">${KEYN[k]||(k.length===1?k.toUpperCase():k[0].toUpperCase()+k.slice(1)).replace(/[&<>]/g,c=>'&#'+c.charCodeAt(0)+';')}</kbd>`).join(' '),pb=[B.pad.tyreL,B.pad.tyreR].filter(i=>i>=0).map(i=>`<kbd class="pad">${PADK[i]||'Button '+(i+1)}</kbd>`).join(' ');
  document.getElementById('h-psh').innerHTML=`${kb} ${pb} choose, or click · until the car stops in the box`;
  document.getElementById('h-pso').innerHTML=PS.map(([id,n,col],i)=>`<button data-comp="${id}" class="${(p.nextComp||rec)===id?'sel':''}" style="--c:${col}"><i>${i+1}</i><b>${n}${id===rec?'<mark>Best</mark>':''}</b><small>${lapRange(id,R.track.info,R.laps,wet)}</small></button>`).join('')}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#h-pitsel [data-comp]');if(!b)return;import('./state.js').then(S=>{const p=S.race.player;if(p&&(p.boxReq||(p.pit&&p.pit.phase==='in')))p.nextComp=b.dataset.comp})});
// tyre compound badge (F1 TV): coloured ring with the initial
const TY={soft:['S','#ff2d2d'],mid:['M','#ffd21f'],hard:['H','#f4f4f4'],inter:['I','#3ecf4a'],wet:['W','#2f8cff']};
function tyreDot(k){const t=TY[k]||TY.mid;return`<u class="ty" style="--c:${t[1]}">${t[0]}</u>`}
// team radio, as on the broadcast: the driver's name and number in the team colour over moving level bars; what the engineer says in
// white and then, as text, the driver's short answer in the team colour
let radio=null,greenT=-1e9;
const REPLY=[[/^eng_box_0[12]$/,'Okay, coming in.'],[/^eng_box_03$/,'Confirmed, coming in.'],[/^eng_box_04$/,'Copy, next lap.'],[/^eng_box_05$/,'Copy, staying out.'],[/^eng_box_07$/,'Great job, guys.'],[/^eng_posup/,'Thank you. Next one.'],[/^eng_posdn/,'Yeah, I will get it back.'],[/^eng_tyre_0[12]$/,'Copy, I feel it.'],[/^eng_tyre_03$/,'Yeah, they are gone.'],[/^eng_tyre_0[56]$/,'Copy, bringing it back.'],[/^eng_drs_0[23]$/,'Copy, going for it.'],[/^eng_push_0[1-3]$/,'Copy, pushing.'],[/^eng_push_06$/,'Copy, last lap.'],[/^eng_(vsc|sc)_01$/,'Copy, slowing down.'],[/^eng_(vsc|sc)_02$/,'Copy, I am ready.'],[/^eng_rain/,'Copy.'],[/^eng_flag/,'Understood.'],[/^eng_dmg_0[1-5]$/,'Yeah, I can feel it.'],[/^eng_dmg_0[67]$/,'Good to hear.'],[/^eng_dnf/,'Sorry, guys.'],[/^eng_win/,'Yes! Thank you, everyone!'],[/^eng_pod/,'Great job, everyone.'],[/^eng_fl_01$/,'Nice. The car feels great.'],[/^eng_fin/,'Thank you, guys.'],[/^eng_(wx|wxf)_/,'Copy.'],[/^eng_ot_0[1236]$/,'Copy, going for it.'],[/^eng_ot_07$/,'I see him.'],[/^eng_batt/,'Copy.'],[/^eng_pit_02$/,'Copy, staying out.'],[/^eng_pit_10$/,'What happened there?'],[/^eng_race_0[23]$/,'On it.'],[/^eng_race_07$/,'All under control.'],[/^eng_pen_0[12349]$/,'Understood.'],[/^eng_pen_0[67]$/,'Good.'],[/^eng_trk/,'Copy.'],[/^eng_ses_03$/,'Copy, pushing.'],[/^eng_ses_04$/,'Nice. The car feels good.'],[/^eng_ses_05$/,'I can find more.'],[/^eng_ses_1[45]$/,'Great job, guys.'],[/^eng_ses_16$/,'Sorry, guys.'],[/^eng_ses_/,'Copy.'],[/^#/,'Copy.']];
onRadio(m=>{if(m.ask&&!m.text){radio={...m,rep:null,at:1/0,until:m.start+6000};return}   // the driver asks; the answer follows
  const id=(m.ids||[])[0]||'',r=!m.ask&&m.text&&m.text.length<=75?(REPLY.find(q=>q[0].test(id))||[])[1]:null,end=m.start+m.dur*1000;radio={...m,rep:r,at:end+350,until:end+(r?2900:1400)}});
function radioFrame(R){if(el)radioBox(el.radio,el,R.player)}
// the radio box, in the race and in the garage (ui/weekend.js). n = the box, e = its parts; idle = what it says while nobody talks (none: hidden)
export function radioBox(n,e,p,idle=null){
  const now=performance.now(),m=radio&&now<radio.until?radio:null,on=!!(p&&(m||idle));cls(n,'on',on);if(!on)return;
  const key=m||idle;
  if(n.__key!==key||n.__p!==p){n.__key=key;n.__p=p;n.style.setProperty('--t',tcol(p.team));set(e.rname,surname(p.name||p.code||'').toUpperCase());
    for(const q of e.rnum.children)set(q,String(p.num??''));e.rlogo.src=`assets/ui/teams/round/${p.team}.webp`;e.rbg.style.backgroundImage=`url(assets/ui/drivers/big/${p.code}.webp)`;
    const t=m?m.text:idle,d=m&&(m.ask||m.rep);set(e.rtext,t?`"${t}"`:'');cls(n,'long',t.length>62);set(e.rrep,d?`"${d}"`:'');cls(n,'ask',!!(m&&m.ask))}
  const said=!!m&&now>=m.at;cls(n,'rep',said&&!!m.rep);
  // level bars: loudest in the middle of the voice, each with its own swing
  const talk=m&&now>=m.start&&now<m.start+m.dur*1000;let lv=!m?0:m.ask&&!m.text&&now<m.start+1000?.4:talk?radioLevel():said&&m.rep&&now<m.at+1300?.4:0;if(talk&&lv<.02)lv=.25+.55*Math.abs(Math.sin(now*.013)*Math.sin(now*.0047+1.3));   // audio still locked: keep it alive
  if(now-(n.__w||0)>70){n.__w=now;[...e.rwave.children].forEach((b,i)=>{b.style.transform=`scaleY(${Math.min(1,.07+lv*(.35+1.1*Math.abs(Math.sin(i*2.4+now*.006*(1+i%3*.35))))).toFixed(2)})`})}
}
