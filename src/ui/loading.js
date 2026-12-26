// Loading screen (menu -> race, and race again): the circuit, the race ahead, the real progress.
// The page is busy in bursts while it loads, so everything that moves here is a transform / opacity animation, which the
// browser keeps running by itself.
import{race,cfg,playerDriver,playerTeam}from'../state.js';
import{team}from'../data/teams.js';
import{WEATHER}from'../conditions.js';
import{flagSVG}from'./flags.js';

const TYRE={soft:['Soft','#ff2d2d'],mid:['Medium','#ffd21f'],hard:['Hard','#f4f4f4'],inter:['Inter','#2bd14a'],wet:['Wet','#2a8bff']};
const STAGE=[[0,'Building the circuit'],[.1,'Rolling out the cars'],[.5,'Setting the light'],[.65,'Dressing the grandstands'],[.9,'Forming the grid']];
let el=null,anim=null,shown=0;
const q=s=>el.querySelector(s);

let gp=null;   // a weekend session: {kick, name, min}
export function openLoading(info,again,o=null){gp=o;
  if(!el){el=document.createElement('div');el.id='load';document.getElementById('game').appendChild(el)}
  const D=playerDriver(),T=team(playerTeam()),wet=cfg.weather==='light'||cfg.weather==='heavy',nm=D.name.split(' '),last=nm.pop();
  el.style.setProperty('--tc',T.color);shown=0;
  el.innerHTML=`<div class="ld-bg"><img src="assets/ui/circuits/${info.card||info.data||info.id}.jpg" alt=""></div>${wet?`<i class="ld-rain${cfg.weather==='heavy'?' hv':''}"></i>`:''}<i class="ld-sh${wet?' wet':''}"></i>
  <div class="ld-map"><svg viewBox="0 0 100 100"></svg><i class="ld-run"></i></div>
  <header><span class="ld-k">${gp?gp.kick:again?'Race again':'Quick race'}</span><h1>${info.name}</h1><p>${flagSVG({Italy:'ITA','Great Britain':'GBR',Australia:'AUS',Hungary:'HUN',Germany:'GER',Netherlands:'NED',Belgium:'BEL'}[info.country])}<span>${info.country}</span><span id="ld-km"></span></p></header>
  <div class="ld-st"><div class="ld-pos"><span>${gp&&gp.min?gp.name.replace(/ \d$/,''):'Starting'}</span><b id="ld-pos">${gp&&gp.min?(/\d$/.exec(gp.name)||[''])[0]:'P–'}</b></div><div><span>${gp&&gp.min?'Minutes':'Laps'}</span><b id="ld-laps">–</b></div><div><span>Weather</span><b>${WEATHER[cfg.weather]||'Dry'}</b></div><div><span>Tyres</span><b id="ld-ty"></b></div></div>
  <div class="ld-drv"><em>${D.num}</em><div><small>${nm.join(' ')}</small><b>${last}</b></div><img src="assets/ui/teams/round/${T.id}.webp" alt=""><span>${T.name}</span></div>
  <footer><div class="ld-bar"><i></i></div><div class="ld-t"><span id="ld-s"></span><b id="ld-p">0<small>%</small></b></div></footer>`;
  stepLoading(0);el.classList.remove('out');el.classList.add('on');fitTitle();addEventListener('resize',fitTitle);
  return new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));   // on screen before the heavy work starts
}
// a long circuit name shrinks until it stays clear of the map; one that would get too small goes over two lines
function fitTitle(){const h=el&&q('h1'),m=el&&q('.ld-map');if(!h||!m)return;h.style.cssText='width:max-content';h.textContent=h.textContent.replace(/\s*\n\s*/g,'');
  const room=m.getBoundingClientRect().left-h.getBoundingClientRect().left,fs=parseFloat(getComputedStyle(h).fontSize),fit=()=>Math.min(1,room*.97/h.getBoundingClientRect().width);let k=fit();
  if(k<.62&&/[- ]/.test(h.textContent)){h.textContent=h.textContent.replace(/([- ])(?=[^- ]*$)/,'$1\n');h.style.whiteSpace='pre';k=Math.min(fit(),.66)}
  if(k<1)h.style.fontSize=fs*k+'px'}
// the circuit's data is in and the grid is drawn: outline, distance, where you start
export function loadingRace(){
  if(!el)return;const T=race.track,p=race.player,b=T.bounds,w=b.maxx-b.minx,h=b.maxy-b.miny,s=88/Math.max(w,h),ox=(100-w*s)/2,oy=(100-h*s)/2;
  const X=i=>{const a=T.pts[T.M(i)];return[ox+(a[0]-b.minx)*s,oy+(a[1]-b.miny)*s]},c=T.info.sectors.map(f=>Math.round(f*T.N)),cut=[0,...c,T.N];
  const path=(a,z)=>{let d='';for(let i=a;i<=z;i+=2){const[x,y]=X(i);d+=(d?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)}return d},[x0,y0]=X(0),a=T.ang(0)*180/Math.PI;
  q('.ld-map svg').innerHTML=`<path class="o" d="${path(0,T.N)}Z"/>${[0,1,2].map(k=>`<path class="s s${k}" d="${path(cut[k],cut[k+1])}"/>`).join('')}<g transform="translate(${x0} ${y0}) rotate(${a})"><rect x="-.5" y="-3.4" width="1" height="6.8" fill="#fff"/></g>`;
  const K=[];for(let i=0;i<=120;i++){const[x,y]=X(Math.round(i/120*T.N));K.push({transform:`translate(${x}%,${y}%)`})}
  if(anim)anim.cancel();anim=q('.ld-run').animate(K,{duration:11000,iterations:Infinity});
  q('#ld-km').textContent=(T.total/1000).toFixed(3)+' km';q('#ld-laps').textContent=gp&&gp.min?gp.min:race.laps;
  if(!(gp&&gp.min))q('#ld-pos').textContent='P'+race.slot;const t=TYRE[p.comp]||TYRE.mid;q('#ld-ty').innerHTML=`<i style="--c:${t[1]}"></i>${t[0]}`;
}
export function stepLoading(k){
  if(!el)return;k=Math.max(shown,Math.min(1,k));shown=k;el.style.setProperty('--k',k);
  q('#ld-p').firstChild.nodeValue=Math.round(k*100);q('#ld-s').textContent=STAGE.reduce((a,s)=>k>=s[0]?s[1]:a,'');
}
export function closeLoading(){if(!el)return;removeEventListener('resize',fitTitle);el.classList.add('out');el.classList.remove('on');setTimeout(()=>{if(el.classList.contains('on'))return;if(anim){anim.cancel();anim=null}el.innerHTML=''},700)}
