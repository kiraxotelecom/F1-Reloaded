// In-race HUD (Phase 6): DOM panels in the menus' style; only changed values are written. The 2D canvas (#c) is no longer drawn.
// Timing tower (left), lap time + delta (top centre), sectors + minimap (top right), speed / gear / revs cluster (bottom right),
// start lights and race banners (lap, final lap, fastest lap, personal best).
import{position,cfg}from'./state.js';
import{team}from'./data/teams.js';
import{gearInfo}from'./dash.js';
import{targetSpeed}from'./ai.js';
import{mirror,quality,MIRROR_SHAPE}from'./render.js';
const MPATH='M'+MIRROR_SHAPE.map(([x,y])=>`${(x*1000).toFixed(1)} ${(y*200).toFixed(1)}`).join(' L')+' Z';
import{flagSVG}from'./ui/flags.js';

export function fmt(t){if(t==null)return'--:--.---';const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(3)}
const fs=t=>t==null?'--.---':t.toFixed(3);
const LEDC=['#2bd14a','#2bd14a','#2bd14a','#2bd14a','#2bd14a','#ff2d2d','#ff2d2d','#ff2d2d','#ff2d2d','#ff2d2d','#3d7bff','#3d7bff','#3d7bff','#3d7bff','#3d7bff'];
const ARC='M16 162 V78 A58 58 0 0 1 74 20 H330';   // rev strip: up the left side, round the corner, along the top
const TYRE={soft:['#ff2d2d','Soft'],mid:['#ffd21f','Medium'],hard:['#f4f4f4','Hard'],inter:['#2bd14a','Inter'],wet:['#2a8bff','Wet']};
let el=null,raceGen=-1,lastTower=0,lastLap=-1,lastBest=null,bannerT=0,mapFor=null,mapPath=null,mapX=null,mapY=null;
const set=(e,v)=>{if(e.__v!==v){e.__v=v;e.textContent=v}};
const cls=(e,c,on)=>{if(e.classList.contains(c)!==!!on)e.classList.toggle(c,!!on)};

function build(){
  const h=document.createElement('div');h.id='hud';
  h.innerHTML=`<aside class="h-tower"><div class="h-th"><b>RACE</b><span id="h-trk"></span></div><div id="h-rows"></div></aside>
  <div class="h-mirror" id="h-mirror"><svg viewBox="0 0 1000 200" preserveAspectRatio="none"><path class="mf1" d="${MPATH}"/><path class="mf2" d="${MPATH}"/></svg></div>
  <div class="h-lapp"><div class="h-lh"><b id="h-lap">LAP 1/3</b><span class="h-pp"><b id="h-pos">P1</b><small id="h-of">/2</small></span><span id="h-delta"></span></div>
   <div class="h-sec">${[0,1,2].map(k=>`<div id="h-s${k}"><span>${k+1}</span><b>--.---</b></div>`).join('')}</div>
   <div class="h-lr"><span>Current</span><b id="h-lt">0:00.000</b></div><div class="h-lr"><span>Best</span><b id="h-best">--:--.---</b></div><div class="h-lr dim"><span>Last</span><b id="h-last">--:--.---</b></div></div>
  <div class="h-map"><canvas id="h-mapc"></canvas><span id="h-mapn"></span></div>
  <div class="h-dash"><svg class="h-arc" viewBox="0 0 340 170"><defs><mask id="h-am"><path id="h-amp" d="${ARC}" stroke="#fff" stroke-width="20" fill="none" pathLength="1000" stroke-dasharray="0 1000"/></mask></defs>
    <path d="${ARC}" class="a0"/><path d="${ARC}" class="a1" mask="url(#h-am)"/><rect id="h-red" width="5" height="22" rx="1"/></svg>
   <div class="h-read"><div><b id="h-kmh">0</b><span>KM/H</span></div><i></i><div class="h-g"><b id="h-gear">N</b><span id="h-rpm">4000 RPM</span></div></div>
   <div class="h-bars"><div><span>THR</span><i><u id="h-thr"></u></i><em id="h-thrv">0%</em></div><div class="br"><span>BRK</span><i><u id="h-brk"></u></i><em id="h-brkv">0%</em></div></div>
   <div class="h-side"><div class="h-stat" id="h-stat"></div>
    <div class="h-car"><svg viewBox="0 0 120 150"><g class="body"><path d="M60 8 L66 30 L70 62 L84 70 L84 104 L72 112 L70 136 L50 136 L48 112 L36 104 L36 70 L50 62 L54 30 Z"/><path d="M34 8 H86 M30 140 H90"/><ellipse cx="60" cy="80" rx="7" ry="11"/></g>
     <rect class="ty" id="h-t0" x="20" y="34" width="14" height="26" rx="3"/><rect class="ty" id="h-t1" x="86" y="34" width="14" height="26" rx="3"/>
     <rect class="ty" id="h-t2" x="18" y="98" width="16" height="30" rx="3"/><rect class="ty" id="h-t3" x="86" y="98" width="16" height="30" rx="3"/></svg>
     <b class="tp" style="left:0;top:22%">100%</b><b class="tp" style="right:0;top:22%">100%</b><b class="tp" style="left:0;top:66%">100%</b><b class="tp" style="right:0;top:66%">100%</b>
     <small id="h-tyre">MEDIUM</small></div></div></div>
  <div class="h-lights" id="h-lights">${[0,1,2,3,4].map(()=>'<div><i></i><i></i></div>').join('')}</div>
  <div class="h-banner" id="h-banner"><b></b><span></span></div>`;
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
    mapPath=new Path2D();T.pts.forEach((q,i)=>i?mapPath.lineTo(mapX(q[0]),mapY(q[1])):mapPath.moveTo(mapX(q[0]),mapY(q[1])));mapPath.closePath()}
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.lineJoin='round';
  g.strokeStyle='rgba(0,0,0,.55)';g.lineWidth=11;g.stroke(mapPath);g.strokeStyle='#f2f3f5';g.lineWidth=5;g.stroke(mapPath);g.strokeStyle='rgba(30,32,38,.9)';g.lineWidth=1.6;g.stroke(mapPath);
  const s0=T.pts[0];g.fillStyle='#fff';g.fillRect(mapX(s0[0])-1.5,mapY(s0[1])-5,3,10);
  for(const car of[...R.cars].reverse()){const me=car===R.player;g.fillStyle=me?'#fff':team(car.team).color;g.beginPath();g.arc(mapX(car.x),mapY(car.y),me?7:5,0,7);g.fill();
    if(me){g.strokeStyle='#e10600';g.lineWidth=2;g.stroke()}else{g.strokeStyle='rgba(0,0,0,.6)';g.lineWidth=1;g.stroke()}}
}

export function drawHud(ctx,view,R){
  ctx.setTransform(1,0,0,1,0,0);if(!ctx.__cleared){ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.__cleared=true}
  if(!el)build();
  const p=R.player,live=R.state==='race'||R.state==='end';
  el.hud=el.hud||document.getElementById('hud');cls(el.hud,'on',!!p&&R.state!=='idle');if(!p)return;
  const now=performance.now();
  if(raceGen!==R.gen){raceGen=R.gen;lastLap=-1;lastBest=null;mapFor=null;el.banner.className='h-banner'}
  // lap / timing
  const lap=Math.min(p.lap+1,R.laps);set(el.lap,`LAP ${lap}/${R.laps}`);set(el.trk,(R.track.info.flag||'')+' '+R.track.name.toUpperCase());
  const lt=live?R.raceT-p.lapStart:0;set(el.lt,fmt(lt));
  const lastT=p.laps&&p.laps.length?p.laps[p.laps.length-1]:null;set(el.last,fmt(lastT));set(el.best,fmt(p.best));
  // mirror frame follows the render rect (render.js)
  const mr=mirror.rect,mon=!!mr&&mirror.on&&quality.level!=='low';if(mr&&el.mirror.__r!==mr){el.mirror.__r=mr;Object.assign(el.mirror.style,{left:mr.x+'px',top:mr.y+'px',width:mr.w+'px',height:mr.h+'px'})}cls(el.mirror,'on',mon);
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
  let guide='g';if(live&&R.track&&p.idx!=null){const v=targetSpeed(R.track,p.idx,p.gr||1),sp=Math.hypot(p.vx,p.vy),k=sp/Math.max(1,v);guide=k>1.02?'r':k>0.9?'y':'g'}
  if(el.dash.__g!==guide){el.dash.__g=guide;el.dash.dataset.guide=guide}
  const pos=position(p);set(el.pos,'P'+pos);set(el.of,'/'+R.cars.length);
  const th=p.gasIn||0,bk=p.brakeIn||0;el.thr.style.width=th*100+'%';el.brk.style.width=bk*100+'%';set(el.thrv,Math.round(th*100)+'%');set(el.brkv,Math.round(bk*100)+'%');
  const ty=TYRE[cfg.setup&&cfg.setup.tyre]||TYRE.mid;if(el.dash.__ty!==ty){el.dash.__ty=ty;el.dash.style.setProperty('--tc',ty[0]);set(el.tyre,ty[1]+' tyres')}
  const stat=p.off?['Track limits','yel']:R.autoBrake?['Brake assist','red']:p.boost?['Overtake','blu']:p.tow?['Slipstream','gry']:null;
  set(el.stat,stat?stat[0]+(stat[1]==='blu'||stat[1]==='gry'?' // active':''):'');el.stat.className='h-stat'+(stat?' on '+stat[1]:'');
  // timing tower (5 Hz)
  if(now-lastTower>200){lastTower=now;const ord=[...R.cars].sort((a,b)=>b.prog-a.prog),lead=ord[0],v=Math.max(30,Math.hypot(lead.vx,lead.vy)),step=R.track.total/R.track.N;
    el.rows.innerHTML=ord.slice(0,12).map((c,i)=>{const gap=i===0?'Leader':'+'+((lead.prog-c.prog)*step/v).toFixed(1);
      return`<div class="${c===p?'you':''}"><b>${i+1}</b><i style="background:${team(c.team).color}"></i><img src="assets/ui/teams/${c.team}.jpg" alt="">${flagSVG(c.nat)}<span>${c.code}</span><em>${gap}</em></div>`}).join('')}
  // start lights: five pairs light up, then all out = go
  const cd=R.state==='count';cls(el.lights,'on',cd||(R.state==='race'&&R.raceT<0.8));
  if(cd){const n=Math.max(0,Math.min(5,Math.ceil((3.2-R.cdown)/0.56)));el.lightsDots.forEach((d,i)=>cls(d,'lit',i<n&&R.cdown>0.25))}
  else el.lightsDots.forEach(d=>cls(d,'lit',false));
  // banners
  if(R.state==='race'){if(lastLap!==p.lap){if(lastLap>=0&&p.lap<R.laps)banner(p.lap===R.laps-1?'Final lap':`Lap ${p.lap+1}`,`${R.laps-p.lap} to go`,p.lap===R.laps-1?'fin':'');lastLap=p.lap}
    if(p.best!=null&&p.best!==lastBest){const fastest=R.cars.every(c=>c===p||c.best==null||p.best<=c.best);if(lastBest!==null||p.laps.length===1)banner(fastest?'Fastest lap':'Personal best',fmt(p.best),fastest?'pur':'grn');lastBest=p.best}
  }
  if(R.state==='race'&&R.raceT<0.05&&R.raceT>0)banner('Lights out','Go!','red');
  if(el.banner.classList.contains('on')&&now-bannerT>2200)el.banner.classList.remove('on');
}
