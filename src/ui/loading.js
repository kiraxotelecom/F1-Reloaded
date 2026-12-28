// Loading screen (menu -> race, and race again): the circuit's picture, the race ahead, and the lap drawn as the game loads.
// The page is busy in bursts while it loads: the bar, the rain and the pulse of the dot are transform / opacity animations,
// which the browser keeps running by itself. The lap itself moves on when there is new progress.
import{race,cfg,playerDriver,playerTeam,raceLaps}from'../state.js';
import{lapsOf,current}from'../weekend.js';
import{team}from'../data/teams.js';
import{tod}from'../data/tracks.js';
import{WEATHER}from'../conditions.js';
import{flagSVG}from'./flags.js';
import{esc,surname,clockAt,picsOf,NAMEC,BACKDROP,LEVELS,levelBars}from'./parts.js';

const TYRE={soft:['Soft','#ff2d2d'],mid:['Medium','#ffd21f'],hard:['Hard','#f4f4f4'],inter:['Inter','#2bd14a'],wet:['Wet','#2a8bff']};
const STAGE=[[0,'Building the circuit'],[.1,'Rolling out the cars'],[.5,'Setting the light'],[.65,'Dressing the grandstands'],[.9,'Forming the grid']];
const SECT=['#ff3b3b','#3fb4ff','#ffd21f'],MW=640,MH=330;
let el=null,shown=0,lap=null,raf=0,lastPic='',tipN=0;
const q=s=>el.querySelector(s);

// one short tip that suits the session or the weather. The buttons are the player's own (Settings > Controls)
const KEYS={' ':'Space',arrowup:'↑',arrowdown:'↓',arrowleft:'←',arrowright:'→',control:'Ctrl'},PADS=['A','B','X','Y','LB','RB','LT','RT','Back','Start'];
function tipFor(){
  const btn=a=>{const k=cfg.binds.key[a].find(Boolean),p=PADS[cfg.binds.pad[a]];return(k||p)&&`${k?`<kbd class="key">${esc(KEYS[k]||k[0].toUpperCase()+k.slice(1))}</kbd>`:''}${p?`<kbd class="key pad">${p}</kbd>`:''}`};
  if(gp&&gp.cut)return`Finish in the top ${gp.cut} to go through`;
  if(gp&&gp.type==='quali')return'The fastest lap starts from the front';
  if(cfg.weather==='heavy')return'Heavy rain: brake earlier, the grip is low';
  if(cfg.weather==='light')return'Light rain: be gentle on the throttle out of corners';
  if(gp&&gp.type==='practice')return'Try a setup, then come back to the garage and change it';
  const L=['Brake in a straight line, then turn in'];
  if(!matchMedia('(pointer:coarse)').matches)for(const[a,t]of[['boost','Hold # to use the battery on a straight'],['overtake','Hold # within a second of the car ahead to overtake'],['cam','Press # to change the camera'],['radio','Press # to talk to your engineer']]){const b=btn(a);if(b)L.push(t.replace('#',b))}
  return L[(tipN+++1)%L.length]}

let gp=null;   // a weekend session: {kick, name, day, type, cut, min}
export async function openLoading(info,again,o=null){gp=o;
  if(!el){el=document.createElement('div');el.id='load';document.getElementById('game').appendChild(el)}
  const D=playerDriver(),T=team(playerTeam()),wet=cfg.weather==='light'||cfg.weather==='heavy',timed=gp&&gp.min,L=picsOf(info.id).filter(p=>p[0]!==lastPic),pic=L[Math.random()*L.length|0],at=clockAt(info.id,tod.v);
  shown=0;lap=null;cancelAnimationFrame(raf);
  const fact=(n,v,id='')=>`<div><span>${n}</span><b class="wd"${id?` id="${id}"`:''}>${v}</b></div>`;
  el.style.setProperty('--c',NAMEC[T.id]||'#fff');el.className=wet?'wet':'';
  el.innerHTML=`${BACKDROP}${wet?`<i class="ld-rain${cfg.weather==='heavy'?' hv':''}"></i>`:''}
  <h1 class="dti wd">${esc(gp?gp.kick:again?'Race again':'Race now')}</h1>
  <div class="tin"><p class="tcy wd">${flagSVG(info.flag)}${esc(gp?gp.day:info.country)}, ${at}</p><h2 class="wd">${esc(gp?gp.name:info.name.split('-')[0])}</h2>
   <div class="tfx">${timed?fact('Length',gp.min+' min'):fact('Start','P–','ld-pos')+fact('Length','–','ld-laps')}${fact('Weather',WEATHER[cfg.weather]||'Dry')}${fact('Tyres','–','ld-ty')}${fact('Difficulty',levelBars(cfg.aiLevel)+(LEVELS.find(q=>q[0]===cfg.aiLevel)||LEVELS[1])[1])}</div></div>
  <div class="ld-map"><svg viewBox="0 0 ${MW} ${MH}"></svg><i class="ld-dot"></i></div>
  <div class="ld-drv"><img src="assets/ui/teams/round/${T.id}.webp" alt=""><b class="wd">${D.num}</b><div><small class="wd">${esc(D.name.split(' ')[0])}</small><strong class="wd">${esc(surname(D.name))}</strong><em>${esc(T.name)}</em></div></div>
  <footer><div class="ld-t"><b class="wd"><span id="ld-p">0</span><small>%</small></b><span id="ld-s"></span><p>${tipFor()}</p></div><div class="ld-bar"><i></i></div></footer>`;
  stepLoading(0);el.classList.add('on');fitTitle();addEventListener('resize',fitTitle);
  // the picture is ready before the heavy work starts, but a slow one never holds the race up for long
  if(pic){lastPic=pic[0];const src=`assets/ui/circuits/${pic[0]}.jpg`,m=new Image(),put=()=>{const c=q('.tpc');if(!c)return;c.style.backgroundImage=q('.tbl').style.backgroundImage=`url(${src})`;c.style.setProperty('--px',pic[1]+'%');c.classList.add('on')};
    m.src=src;await Promise.race([m.decode().then(put,()=>{}),new Promise(r=>setTimeout(r,700))])}
  await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));   // on screen before the heavy work starts
}
// a long name shrinks until it stays clear of the picture
function fitTitle(){const h=el&&q('h2'),m=el&&q('.ld-map');if(!h||!m)return;h.style.fontSize='';const w=h.getBoundingClientRect().width,room=m.getBoundingClientRect().width*1.08;if(w>room)h.style.fontSize=parseFloat(getComputedStyle(h).fontSize)*room/w+'px'}

// the circuit's data is in and the grid is drawn: the outline of the lap, where you start
// (Race now and race day load the garage first, a session without laps: the length shown is the race's own)
export function loadingRace(){
  if(!el||!q('.ld-map'))return;const T=race.track,p=race.player,b=T.bounds,w=b.maxx-b.minx,h=b.maxy-b.miny,turn=h>w,s=Math.min((MW-24)/(turn?h:w),(MH-24)/(turn?w:h)),P=[];   // a tall circuit lies on its side
  for(let i=0;i<=T.N;i+=2){const a=T.pts[T.M(i)];P.push(turn?[12+(a[1]-b.miny)*s,12+(b.maxx-a[0])*s]:[12+(a[0]-b.minx)*s,12+(a[1]-b.miny)*s])}
  const n=P.length-1,cut=[0,...T.info.sectors.map(f=>Math.round(f*n)),n],line=(a,z)=>P.slice(a,z+1).map((o,i)=>(i?'L':'M')+o[0].toFixed(1)+' '+o[1].toFixed(1)).join('');
  const each=c=>[0,1,2].map(k=>`<path class="${c}" data-k="${k}" pathLength="1" ${c==='w'?'':`stroke="${SECT[k]}"`} d="${line(cut[k],cut[k+1])}"/>`).join('');
  q('.ld-map svg').innerHTML=`<path class="o" d="${line(0,n)}Z"/>${each('g')}${each('c')}${each('w')}`;
  lap={P,n,cut,at:0,paths:[...el.querySelectorAll('.ld-map [data-k]')]};drawLap(0);q('.ld-dot').classList.add('on');roll();
  const put=(id,v)=>{const e=q(id);if(e)e.innerHTML=v},t=TYRE[p.comp]||TYRE.mid;
  put('#ld-pos','P'+race.slot);const far=race.sess?gp?lapsOf(current()):raceLaps(T.info):race.laps;put('#ld-laps',far+(far===1?' lap':' laps'));put('#ld-ty',`<i style="--t:${t[1]}"></i>${t[0]}`);
}
function drawLap(k){const i=k*lap.n,a=Math.floor(i),A=lap.P[a],B=lap.P[Math.min(lap.n,a+1)],f=i-a;
  for(const p of lap.paths){const s=+p.dataset.k,d=Math.max(0,Math.min(1,(i-lap.cut[s])/(lap.cut[s+1]-lap.cut[s])));p.style.strokeDashoffset=1-d;p.style.visibility=d>0?'visible':'hidden'}
  q('.ld-dot').style.transform=`translate(${(A[0]+(B[0]-A[0])*f)/MW*100}%,${(A[1]+(B[1]-A[1])*f)/MH*100}%)`}
function roll(){cancelAnimationFrame(raf);let t0=performance.now();const f=t=>{if(!lap)return;const dt=Math.min(.05,Math.max(0,(t-t0)/1000)),d=shown-lap.at;t0=t;
  lap.at=d<.002?shown:lap.at+d*Math.min(1,dt*(shown===1?9:4));drawLap(lap.at);if(lap.at<shown)raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)}
export function stepLoading(k){
  if(!el||!q('#ld-p'))return;k=Math.max(shown,Math.min(1,k));shown=k;el.style.setProperty('--k',k);
  q('#ld-p').textContent=Math.round(k*100);q('#ld-s').textContent=STAGE.reduce((a,s)=>k>=s[0]?s[1]:a,'');if(lap)roll();
}
// the lap and the bar run to the end while the race fades in
export function closeLoading(){if(!el)return;stepLoading(1);removeEventListener('resize',fitTitle);el.classList.add('out');el.classList.remove('on');setTimeout(()=>{if(el.classList.contains('on'))return;lap=null;cancelAnimationFrame(raf);el.innerHTML=''},700)}
