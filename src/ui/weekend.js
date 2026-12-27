// Grand Prix screens. In the menus: the weekend (timetable) and a session's result. Over the live picture (#gpo): the garage, with
// the car setup and tyres between runs, and the starting grid. The rules are in weekend.js, the sessions in session.js.
import * as GP from '../weekend.js';
import{race,cfg,saveCfg,wingOf}from'../state.js';
import{setupFx,effects,EFFECTS}from'../setupfx.js';
import{handling}from'../physics.js';
import{bestNow,isSlick,WEATHER}from'../conditions.js';
import{order,release,canStart}from'../session.js';
import{DRIVERS}from'../data/drivers.js';
import{team}from'../data/teams.js';
import{trackInfo}from'../data/tracks.js';
import{portraitTag}from'./portraits.js';
import{photo,camera,mirror}from'../render.js';
import * as THREE from 'three';
import{focusables,pick,stepRange}from'./nav.js';
import{esc,fmtT,surname,ord,TYRES,TYRE_SVG,SLIDERS,PRESETS,slider,moveSlider,presets,movePresets,skyIcon,SETUP_DEFAULT}from'./parts.js';

const $=id=>document.getElementById(id),drv=c=>DRIVERS.find(d=>d.code===c)||{name:c,code:c},logo=t=>`assets/ui/teams/round/${t}.webp`;
const card=id=>{const T=trackInfo(id);return`assets/ui/circuits/${T.card||T.data||T.id}.jpg`};
const tyreN=k=>(TYRES.find(t=>t.id===k)||TYRES[1]).n;
const gapT=(q,L,i)=>q.dnf?'Out':q.time!=null?(i?(q.laps<L[0].laps?`+${L[0].laps-q.laps} lap${L[0].laps-q.laps>1?'s':''}`:'+'+q.gap.toFixed(3)):fmtT(q.time)):q.t==null?'No time':i&&L[0].t!=null?'+'+(q.t-L[0].t).toFixed(3):fmtT(q.t);
const row=(q,i,L,me)=>`<div class="wo${q.code===me?' mine':''}"><b>${i+1}</b><i style="background:${team(q.team).color}"></i><img src="${logo(q.team)}" alt=""><span>${esc(surname(drv(q.code).name))}</span><em class="${q.dnf?'out':''}">${gapT(q,L,i)}</em></div>`;
// what a session is about, in one line
const goal=s=>{const nx=s.id.replace(/\d/,d=>+d+1);return s.type==='practice'?'Learn the circuit and try setups':s.type==='race'?s.sprint?'A short race for the start of the weekend':'The Grand Prix':s.cut?`Finish in the top ${s.cut} to reach ${nx}`:s.id==='SQ3'?'The fastest lap takes sprint pole':'The fastest lap takes pole position'};
const field=(s,w)=>{const n=GP.carsIn(s,w);return`${n} cars${s.cut?`, ${n-s.cut} go out`:''}`};
const label=s=>s.id==='R'?'Race':s.id==='S'?'Sprint':s.type==='practice'?'Practice':s.id;

export const hubHTML=(hd,hint)=>`<section class="scr fs" id="m-gp"><div class="wbg dim" id="gp-bg"></div><div class="shd">${hd('<span id="gp-t"></span>','')}</div><div id="gp-b"></div>${hint}</section>
<section class="scr fs" id="m-gpr"><div class="wbg dim" id="gr-bg"></div><div class="shd">${hd('<span id="gr-t"></span>','')}</div><div id="gr-b"></div>${hint}</section>`;

// ---- the weekend ----
export function paintHub(){const w=GP.weekend();if(!w)return;const F=GP.format(),s=GP.current(),T=trackInfo(w.track),long=F.length>7;
  $('gp-bg').style.backgroundImage=`url(${card(w.track)})`;$('gp-t').textContent=GP.gpName();
  const tl=F.map((q,i)=>{const r=w.res[q.id],k=GP.skyOf(q.id),me=r&&GP.placeIn(q.id),mine=me?r[me-1]:null,nx=q===s;
    const a=r?(me?mine.sim?`P${me}, simulated`:mine.dnf?'Retired':`P${me}`:'Not in'):nx?`Next: ${q.type==='race'?GP.lapsOf(q)+' laps':GP.minutes(q)+' min'}`:q.type==='race'?GP.lapsOf(q)+' laps':GP.minutes(q)+' minutes',b=r?(mine&&!mine.dnf&&!long?fmtT(q.type==='race'?mine.t:mine.t):''):long?'':field(q,w);
    return`<button class="${r?'done':nx?'next':''}" ${r?`data-gpres="${q.id}"`:nx?'data-gpgo':'disabled'}><b>${label(q)}</b>${skyIcon(k.wx,k.tod)}<span>${a}${b?`<br>${b}`:''}</span></button>`}).join('');
  const last=[...F].reverse().find(q=>w.res[q.id]),L=last?w.res[last.id]:null,k=GP.skyOf(s?s.id:'R'),raceNext=s&&s.type==='race',G=raceNext?GP.gridFor(s):null;
  const cutAt=last&&last.cut||0,list=raceNext&&!(last&&last.type==='race'&&!s.sprint&&false)?G.map((c,i)=>({code:c,team:c===w.driver?w.team:teamOf(c,w),t:GP.timeOf(c,s)})):L;
  const std=list?`<section class="std${list.length>16?' full':''}"><h3>${raceNext?(s.sprint?'Sprint grid':'Starting grid'):s?`After ${label(last)}`:'Result'}</h3>${list.map((q,i)=>(cutAt&&!raceNext&&i===cutAt?'<div class="cutl"></div>':'')+(raceNext?row(q,0,[q],w.driver).replace('<b>1</b>',`<b>${i+1}</b>`):row(q,i,list,w.driver))).join('')}</section>`
    :`<section class="std"><h3>This weekend</h3><p class="empty">${F.length>7?'Friday: one practice and sprint qualifying. Saturday: the sprint and qualifying. Sunday: the Grand Prix.':'One free practice to find a setup, then qualifying in three parts, then the race.'}</p><p class="empty">Any session can be skipped: your time is then worked out from your car and your driver.</p><p class="empty">The weekend is saved after every session.</p></section>`;
  const me=s&&!GP.amIn(s)?0:1,fin=!s&&GP.placeIn('R'),fr=fin&&w.res.R[fin-1];
  $('gp-b').innerHTML=`<div class="tl${long?' long':''}">${tl}</div><section class="ph" style="background-image:url(${card(w.track)})"><div><span><h2>${s?esc(s.name):fr.dnf?'Retired':fin===1?'Victory':`Finished ${ord(fin)}`}</h2><p>${s?goal(s):`${esc(surname(drv(w.driver).name))} at ${esc(T.name)}`}</p></span><em>${s?`${s.day} ${({late:'evening',dusk:'at dusk',night:'night'})[k.tod]||'afternoon'}<br>${WEATHER[k.wx]||'Dry'}`:`${GP.lapsOf(F[F.length-1])} laps`}</em></div></section>${std}
    <div class="wft">${s?`<button class="gbtn lft" data-gpnew id="gp-new">New weekend<small>Leaves this one</small></button>${s.type==='race'?'':`<button class="gbtn sp" data-gpskip>Skip session<small>Your time is simulated</small></button>`}<button class="bigc" data-cont data-gpgo>${s.type==='race'?s.sprint?'Start sprint':'Start race':s.type==='practice'?'Practice':'Drive '+s.id} ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>To the garage</small></button>`
      :`<button class="gbtn sp" data-back>Main menu</button><button class="bigc" data-cont data-gpnew data-sure>New weekend ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Choose a circuit</small></button>`}</div>`}
const teamOf=(c,w)=>{for(const k in w.res){const q=w.res[k].find(q=>q.code===c);if(q)return q.team}return drv(c).team};

// ---- the result of a session ----
export function paintResult(id,after){const w=GP.weekend();if(!w)return;const s=GP.format().find(q=>q.id===id),L=w.res[id],R=s.type==='race',b=[0,1,2].map(k=>Math.min(...L.map(q=>q.s?q.s[k]:1/0))),i=L.findIndex(q=>q.code===w.driver),m=L[i],cut=s.cut||0,nx=GP.current();
  $('gr-bg').style.backgroundImage=`url(${card(w.track)})`;$('gr-t').textContent=s.name+' result';
  // purple: the quickest of all, green: that driver's own best, plain: slower than another of their laps
  const sec=(q,k)=>q.s?`<s class="${q.s[k]===b[k]?'p':q.pb&&q.pb[k]?'g':'y'}">${q.s[k].toFixed(3)}</s>`:'<s class="y">–</s>';
  const rows=L.map((q,j)=>`${cut&&j===cut?`<div class="qcut">Knocked out</div>`:''}<div class="qr${q===m?' myq':''}${cut&&j>=cut?' ko2':''}"><b>${j+1}</b><i style="background:${team(q.team).color}"></i><img src="${logo(q.team)}" alt=""><span>${esc(surname(drv(q.code).name))}</span>${R?`<s class="y">${q.laps} laps</s><s class="y">${q.stops} stop${q.stops===1?'':'s'}</s><s class="${q.t===Math.min(...L.map(x=>x.t||1/0))?'p':'y'}">${q.t?fmtT(q.t):'–'}</s>`:[0,1,2].map(k=>sec(q,k)).join('')}<em class="${q.dnf?'out':''}">${R?gapT(q,L,j):fmtT(q.t)}</em><em class="g2">${R?q.pen?`+${q.pen} s pen.`:'':j&&q.t!=null&&L[0].t!=null?'+'+(q.t-L[0].t).toFixed(3):''}</em></div>`).join('');
  let me='';if(m){const mate=L.find(q=>q!==m&&q.team===m.team),d=x=>(x>0?'+':'−')+Math.abs(x).toFixed(3),kv=(a,v,c='')=>`<div class="wkv"><span>${a}</span><b class="${c}">${v}</b></div>`,next=id.replace(/\d/,x=>+x+1);
    const line=R?(m.dnf?'Did not finish':i<3?'On the podium':`${ord(i+1)} at the flag`):!cut?(s.type==='practice'?(m.sim?'Simulated session':`${m.laps} lap${m.laps===1?'':'s'}`):i?`Starts ${ord(i+1)}`:'Pole position'):i<cut?`Through to ${next}${m.t&&L[cut]&&L[cut].t?`, ${(L[cut].t-m.t).toFixed(3)} s inside the cut`:''}`:`Out${m.t&&L[cut-1].t?`, ${(m.t-L[cut-1].t).toFixed(3)} s short`:''}. Starts ${ord(i+1)}`;
    me=`<section class="qme" style="--tc:${team(m.team).color}">${portraitTag(m.code,'fc2')}<b>P${i+1}</b><div><h2>${esc(surname(drv(m.code).name))}</h2><p class="go2"${(cut&&i>=cut)||m.dnf?' style="color:#ff8b7d"':''}>${line}</p>${R?kv('Race time',gapT(m,L,i))+kv('Best lap',fmtT(m.t))+kv('Pit stops',m.stops):kv('Best lap',fmtT(m.t))+(m.t&&i?kv('To the fastest',d(m.t-L[0].t)):'')+(mate&&m.t&&mate.t?kv('To '+esc(surname(drv(mate.code).name)),d(m.t-mate.t)):'')+(m.del?kv(`Deleted lap${m.del>1?'s':''}`,`${m.del}, track limits`,'del'):'')}</div></section>`}
  $('gr-b').innerHTML=`<div class="qt">${rows}</div>${me}<div class="wft">${after&&!GP.isOver(GP.weekend())?`<button class="gbtn sp" data-gpquit>Save and quit<small>Carry on later</small></button>`:''}<button class="bigc" data-cont data-gphub>${after?'Continue':'Back'} ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>${after&&nx?label(nx)+' is next':'The weekend'}</small></button></div>`}

// ==== over the live picture ====
let box=null,mode=null,cb={},was={},runAt=null,tick=0,sig='';
export const gpo={get on(){return mode},get intro(){return!!intro},fast:false};
// one setting of the car changed in the garage: on the car, on the slider and in the effects panel
const setSet=(k,v)=>{const s=SLIDERS.find(q=>q.k===k),W=GP.weekend();W.setup[k]=cfg.setup[k]=v;applySetup();setupFx.touch(k);moveSlider(box,s,v,was[k]!=null&&was[k]!==v?'was '+s.f(was[k]):'')};
const setDone=()=>{movePresets(box,GP.weekend().setup);paintFx();const p=race.player;if(p)p.wingT=performance.now();GP.save()};
function el(){if(!box){box=document.createElement('div');box.id='gpo';$('game').appendChild(box);
  box.addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;setSet(k,+e.target.value);setDone()});
  box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;if(d.gty)pickTyre(d.gty);const pr=PRESETS.find(q=>q.id===d.preset);if(pr){for(const s of SLIDERS)if(cfg.setup[s.k]!==pr.v[s.k])setSet(s.k,pr.v[s.k]);setDone()}if(d.leave!=null)leave();if(d.endses!=null)cb.end&&cb.end();if(d.ff!=null){gpo.fast=!gpo.fast;sig=''}if(d.start!=null)cb.start&&cb.start();if(d.quit!=null)cb.quit&&cb.quit();if(d.togrid!=null)cb.grid&&cb.grid();if(d.skipi!=null)endIntro();
    if(d.aid){cfg[d.aid]=d.v;saveCfg();box.querySelectorAll(`[data-aid="${d.aid}"]`).forEach(x=>x.classList.toggle('sel',x.dataset.v===d.v))}})}
  return box}
const applySetup=()=>{const p=race.player;if(p){p.su=handling(cfg.setup);p.wg=wingOf(cfg.setup)}};
function show(m){if(mode===m)return;mode=m;el().classList.toggle('on',!!m);document.body.classList.toggle('gpo',!!m);if(!m){gpo.fast=false;photo.cam=null;intro=null;setupFx.clear();box.innerHTML='';mirror.on=mirrorWas}else mirrorWas=mirror.on}
let mirrorWas=true,intro=null;
export function closeOverlay(){show(null);runAt=null;was={}}
export function setHandlers(h){cb=h}

// ---- the garage ----
const RUN=()=>{const W=GP.weekend();return W.runs||(W.runs=[])};
function pickTyre(k){const p=race.player;if(!p)return;if(mode==='grid'||(p.pit&&p.pit.phase==='garage'))p.comp=k;cfg.setup.tyre=GP.weekend().setup.tyre=k;GP.save();sig='';box.querySelectorAll('[data-gty]').forEach(b=>b.classList.toggle('sel',b.dataset.gty===k))}
function leave(){const p=race.player,S=race.sess;if(!p||!S||p.go||!canStart(race))return;if(release(p,race,p.comp)){runAt={at:race.raceT,setup:{...cfg.setup},comp:p.comp,n:p.q.laps.length};gpo.fast=false;sig=''}}
// a run has ended: the best lap of it, with the setup that drove it
function closeRun(){const p=race.player;if(!runAt||!p)return;const L=p.q.laps.slice(runAt.n).filter(l=>!l.del),t=L.length?Math.min(...L.map(l=>l.t)):null;was=Object.fromEntries(SLIDERS.map(s=>[s.k,runAt.setup[s.k]]));
  RUN().push({s:race.sess.id,wing:runAt.setup.fw+'/'+runAt.setup.rw,comp:runAt.comp,t});if(RUN().length>12)RUN().shift();GP.save();runAt=null}
const clock=t=>{t=Math.max(0,Math.ceil(t));return`${t/60|0}:${String(t%60).padStart(2,'0')}`};
// the player's driving aids, the same as in the settings
const AIDS=[['assist','Braking assist',[['off','Off'],['low','Low'],['medium','Medium'],['high','High']]],['sassist','Steering assist',[['off','Off'],['low','Low'],['medium','Medium'],['high','High']]],['line','Racing line',[['off','Off'],['corners','Corners'],['full','Full']]]];
const aids=()=>AIDS.map(([k,n,L])=>`<div class="aid"><span>${n}</span><div>${L.map(([v,l])=>`<button data-aid="${k}" data-v="${v}" class="${cfg[k]===v?'sel':''}">${l}</button>`).join('')}</div></div>`).join('');
// what the setup does to the car, against the last run (or the balanced car)
function paintFx(){const n=box.querySelector('.gfx');if(!n)return;const pw=race.player.pw,a=effects(was.fw!=null?was:SETUP_DEFAULT,pw),b=effects(cfg.setup,pw);
  n.innerHTML=`<h4>Effect on the car<small>${was.fw!=null?'against your last run':'against the balanced setup'}</small></h4>`+EFFECTS.map(([k,l,un,span])=>{const d=b[k]-a[k],z=Math.abs(d)<.05,w=Math.min(50,Math.abs(d)/span*50);return`<div class="ef"><span>${l}</span><i><u class="${d<0?'dn':''}" style="width:${z?0:w}%;${d<0?'right':'left'}:50%"></u></i><b class="${z?'':d<0?'dn':'up'}">${z?'Same':(d>0?'+':'−')+Math.abs(d).toFixed(1)+un}</b></div>`}).join('')}
function paintGarage(){const prep=race.sess.type==='prep';const p=race.player,S=race.sess,W=GP.weekend(),k=bestNow(race.wx?race.wx.line:0),best=isSlick(k)?'soft':k,R=RUN().slice(-3),N=RUN().length;
  el().innerHTML=`<div class="gtop"></div><div class="gtt"></div><section class="gset"><h3>Car setup</h3>${presets(cfg.setup)}${SLIDERS.map(s=>slider(s,cfg.setup[s.k],'g',was[s.k]!=null&&was[s.k]!==cfg.setup[s.k]?'was '+s.f(was[s.k]):'')).join('')}
    <hr><h4>Tyres</h4><div class="tyres2">${TYRES.map(t=>`<button class="ty2${p.comp===t.id?' sel':''}" data-gty="${t.id}" style="--c:${t.c}">${TYRE_SVG}<b>${t.n}</b><small>${t.id===best?'Best today':t.s}</small></button>`).join('')}</div>
    <hr><h4>Driving aids</h4>${aids()}</section>
    <section class="gleft"><div class="gfx"></div>${R.length&&!prep?`<div class="gruns"><h4>Your runs</h4>${R.map((r,i)=>{const q=R[i-1]||RUN()[N-R.length-1],d=q&&q.t&&r.t?r.t-q.t:null;return`<div class="grun"><span>${r.s}</span><span>Wings ${r.wing}, ${tyreN(r.comp).toLowerCase()}</span><b>${r.t?fmtT(r.t):'No time'}</b><em${d>0?' style="color:#ff9f6a"':''}>${d==null?'':(d<=0?'−':'+')+Math.abs(d).toFixed(3)}</em></div>`}).join('')}</div>`:''}<p class="gmsg"></p></section><div class="qb">${prep?`<button class="gbtn" data-quit>Save and quit<small>Carry on later from here</small></button><button class="bigc" data-togrid>To the grid ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Setup done</small></button></div>`:`<button class="gbtn" data-ff>Faster clock<small>Four times the speed</small></button><button class="gbtn" data-endses>End session<small>${p.q.best?'Keep your best lap':'Without a lap time'}</small></button><button class="bigc" data-leave>Leave the garage ›<small></small></button></div>`}`;paintFx();
  requestAnimationFrame(()=>{const b=box.querySelector('[data-leave],[data-togrid]');b&&b.focus({preventScroll:true})})}
let early=0;   // the pictures of the grid introduction are fetched while the player is still in the garage
function prepFrame(){if(early!==race.gen){early=race.gen;for(let r=Math.ceil(race.cars.length/2)-1;r>=0;r--)fetchRow(r)}const p=race.player,s=GP.current(),i=race.cars.indexOf(p),k=bestNow(race.wx?race.wx.line:0),key='prep'+p.comp;if(key===sig)return;sig=key;
  box.querySelector('.gtop').innerHTML=`<div><span>${esc(GP.gpName())}</span><b>${s.sprint?'Sprint':'Race'}</b></div><div><span>You start</span><b>P${i+1}</b></div><div><span>Distance</span><b>${GP.lapsOf(s)} laps</b></div><div><span>Weather</span><b>${WEATHER[GP.skyOf(s.id).wx]||'Dry'}</b></div>`;
  box.querySelector('.gtt').innerHTML=race.cars.map((c,j)=>j<8||Math.abs(j-i)<2?row({code:c.code,team:c.team,t:GP.timeOf(c.code,s)},j,[{t:null}],p.code):'').join('');
  box.querySelector('.gmsg').textContent=isSlick(p.comp)!==isSlick(k)?isSlick(p.comp)?'The track is wet: these tyres will slide.':'The track is dry: rain tyres overheat.':''}
function garageFrame(){if(race.sess.type==='prep')return prepFrame();const p=race.player,S=race.sess,O=order(race),pos=O.indexOf(p)+1,q=p.q,rep=Math.ceil(q.repair-race.raceT),open=canStart(race)&&!S.flag;
  const key=[Math.ceil(S.left),pos,q.best,p.comp,p.go,rep>0?rep:0,open,gpo.fast,O.map(c=>c.code+(c.inPit?1:0)).join('')].join('|');if(key===sig)return;sig=key;
  box.querySelector('.gtop').innerHTML=`<div><span>${esc(S.name)}</span><b>${S.flag?'Over':clock(S.left)}</b></div><div><span>Position</span><b>${q.best?'P'+pos:'–'}</b></div><div><span>Your best</span><b>${q.best?fmtT(q.best):'No time'}</b></div>${S.cut&&O[S.cut-1].q.best?`<div><span>To go through</span><b>${fmtT(O[S.cut-1].q.best)}</b></div>`:''}`;
  // who is quickest now: the top, the cut and you
  const shown=new Set([0,1,2,3,4]);if(S.cut)for(let i=S.cut-2;i<S.cut+2;i++)shown.add(i);for(let i=pos-2;i<=pos;i++)shown.add(i);const L=O.map(c=>({code:c.code,team:c.team,t:c.q.best}));
  box.querySelector('.gtt').innerHTML=O.map((c,i)=>shown.has(i)?(S.cut&&S.cut===i?'<div class="cutl"></div>':'')+row(L[i],i,L,p.code):'').join('');
  const b=box.querySelector('[data-leave]');b.disabled=p.go||rep>0||!open;b.innerHTML=p.go?'Leaving ›<small>The crew finishes the car</small>':rep>0?`Repairs ${clock(rep)}<small>The crew mends the car</small>`:!open?`${S.flag?'Session over':'No time left'}<small>For another lap</small>`:`Leave the garage ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Out lap on ${({soft:'softs',mid:'mediums',hard:'hards',inter:'inters',wet:'wets'})[p.comp]}</small>`;
  box.querySelector('[data-ff]').classList.toggle('on',gpo.fast);
  const w=race.wx?race.wx.line:0,slick=isSlick(p.comp),need=bestNow(w);box.querySelector('.gmsg').textContent=S.flag?'The session is over. The last cars finish their laps.':rep>0?'Heavy damage. The crew needs a moment.':slick!==isSlick(need)?slick?'The track is wet: these tyres will slide.':'The track is dry: rain tyres overheat.':''}

// ---- the starting grid ----
const _v=new THREE.Vector3();
function paintGrid(){const p=race.player,s=GP.current(),k=bestNow(race.wx?race.wx.line:0),best=isSlick(k)?(GP.weekend().len<=5?'soft':'mid'):k,r=(c,i)=>{const t=GP.timeOf(c.code,s);return`<div class="${c===p?'myr':''}"><b>${i+1}</b>${portraitTag(c.code,'gf',`--tc:${team(c.team).color}`)}<span>${esc(surname(c.name))}</span><img src="${logo(c.team)}" alt=""><em>${t?fmtT(t):'No time'}</em></div>`};
  el().innerHTML=`<div class="gshade"></div><div class="gttl"><h1>${s.sprint?'Sprint grid':'Starting grid'}</h1><p>${esc(GP.gpName())}, ${race.laps} laps</p></div>
    <div class="gord"><div>${race.cars.map((c,i)=>i%2?'':r(c,i)).join('')}</div><div>${race.cars.map((c,i)=>i%2?r(c,i):'').join('')}</div></div>
    ${race.cars.slice(0,4).map((c,i)=>`<div class="gtag${c===p?' myr':''}" data-i="${i}"><b style="background:${c===p?'#a30400':team(c.team).color}">${i+1}</b>${portraitTag(c.code,'gf',`--tc:${team(c.team).color}`)}<span>${esc(surname(c.name))}</span><img src="${logo(c.team)}" alt=""></div>`).join('')}
    <div class="gty"><span>Your tyres</span>${TYRES.map(t=>`<button class="${p.comp===t.id?'sel':''}" data-gty="${t.id}" style="--c:${t.c}">${TYRE_SVG}${t.n}${t.id===best?'<small>Best</small>':''}</button>`).join('')}</div>
    <div class="qb"><button class="gbtn" data-quit>Save and quit<small>Carry on later from here</small></button><button class="bigc" data-start>To the race ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Formation lap first</small></button></div>`;
  requestAnimationFrame(()=>{const b=box.querySelector('[data-start]');b&&b.focus({preventScroll:true})})}
// first every row is introduced, two drivers at a time, from the back of the grid to the front: a full-screen picture, a half for each
// driver in the team's colours and between them the grid from above, which moves on by one row
const ROW=2900,FULL=c=>`assets/ui/drivers/full/${c}.webp`,own=c=>drv(c.code).team===c.team,TOP=c=>`assets/ui/cars_top/${own(c)?c.code+'.webp':c.team+'.png'}`;
const BACK={racing_bulls:'#1f46d8',audi:'#d8340f',cadillac:'#565d66',haas:'#8b9097',red_bull:'#2b489e'};   // where the team's own colour is too pale or too dark behind the driver
const pics=new Map(),pic=u=>{if(!pics.has(u)){const i=new Image();i.src=u;pics.set(u,i);i.decode&&i.decode().catch(()=>{})}return pics.get(u)};
const rowCars=r=>[race.cars[r*2],race.cars[r*2+1]].filter(Boolean),fetchRow=r=>r>=0&&rowCars(r).forEach(c=>{pic(FULL(c.code));pic(TOP(c))}),rowReady=r=>rowCars(r).every(c=>pic(FULL(c.code)).complete&&pic(TOP(c)).complete);
let tar='';   // the tarmac under the cars, drawn once
function tarmac(){if(tar)return tar;const c=document.createElement('canvas'),W=c.width=378,H=c.height=700,g=c.getContext('2d');g.fillStyle='#1c1e23';g.fillRect(0,0,W,H);for(let i=0;i<26000;i++){const v=20+Math.random()*50|0;g.fillStyle=`rgba(${v},${v},${v+3},.55)`;g.fillRect(Math.random()*W,Math.random()*H,1.6,1.6)}
  for(const x of[70,136,242,308]){const q=g.createLinearGradient(x-20,0,x+20,0);q.addColorStop(0,'transparent');q.addColorStop(.5,'rgba(0,0,0,.42)');q.addColorStop(1,'transparent');g.fillStyle=q;g.fillRect(x-20,0,40,H)}return tar=c.toDataURL('image/jpeg',.85)}
export function openGrid(){show('grid');const n=Math.ceil(race.cars.length/2),s=GP.current(),p=race.cars[0],q=race.cars[1];
  intro={r:n-1,n,t:performance.now(),w:performance.now(),right:q?(q.x-p.x)*Math.sin(p.h)-(q.y-p.y)*Math.cos(p.h)>0:true};for(let r=n-1;r>=0;r--)fetchRow(r);
  el().innerHTML=`<div class="rv"><div class="rvi"><div class="rvh l"></div><div class="rvh r"></div><div class="rvt" style="background-image:url(${tarmac()})"></div><header><h1>${s.sprint?'Sprint grid':'Starting grid'}</h1><p>${esc(GP.gpName())}</p></header><div class="rvn"><b></b><div>${'<i></i>'.repeat(n)}</div></div><button class="rvs" data-skipi><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Skip</button></div></div>`;
  gridShot();overlayFocus()}
function endIntro(){if(!intro)return;intro=null;const v=box.querySelector('.rv');gridShot();paintGrid();if(v){v.classList.add('bye');box.appendChild(v);setTimeout(()=>v.remove(),650)}}
function paintIntro(){const s=GP.current(),k=intro.r*2,L=[race.cars[k],race.cars[k+1]],pole=GP.timeOf(race.cars[0].code,s),v=box.querySelector('.rv');if(!v)return;intro.on=true;
  // the picture before this one stays under it until it is covered
  const put=(host,html,ms)=>{for(const o of[...host.children])if(o.classList.contains('out'))o.remove();else{o.classList.add('out');setTimeout(()=>o.remove(),ms)}host.insertAdjacentHTML('beforeend',html)};
  const half=(c,i)=>{if(!c)return'<div class="rvp none"></div>';const t=GP.timeOf(c.code,s),T=team(c.team),me=c===race.player;return`<div class="rvp" style="--c:${BACK[c.team]||T.color};--d:${i?.16:0}s"><b class="rvb">${k+i+1}</b><img class="rvf" src="${FULL(c.code)}" alt=""><u></u>
    <div class="rvm"><small><img src="${logo(c.team)}" alt="">${esc(T.name)}${me?'<mark>You</mark>':''}</small><h2${surname(c.name).length>9?' class="long"':''}>${esc(surname(c.name))}</h2><i></i><p>${t?fmtT(t):'No time'}<span>${k+i===0?s.sprint?'Sprint pole':'Pole position':t&&pole?'+'+(t-pole).toFixed(3):''}</span></p></div></div>`};
  const l=intro.right?0:1;put(v.querySelector('.rvh.l'),half(L[l],l),900);put(v.querySelector('.rvh.r'),half(L[1-l],1-l),900);
  put(v.querySelector('.rvt'),`<div class="rvg" style="background-image:url(${tarmac()})">${L.map((c,i)=>c?`<div class="rvc ${(i===0)===intro.right?'a':'b'} ${i?'two':'one'}"><s><em>${k+i+1}</em></s><img src="${TOP(c)}" alt=""></div>`:'').join('')}</div>`,900);
  v.querySelector('.rvn b').textContent=intro.r?`Row ${intro.r+1}`:'Front row';v.querySelectorAll('.rvn i').forEach((n,i)=>n.classList.toggle('on',i<intro.n-intro.r))}
// a row starts when its pictures are there (or after a moment without them)
function introFrame(){const now=performance.now();if($('set').style.display==='block'){const d=now-(intro.last||now);intro.t+=d;intro.w+=d;intro.last=now;return}intro.last=now;
  if(!intro.on){if(rowReady(intro.r)||now-intro.w>2500){intro.t=now;paintIntro()}return}
  if(now-intro.t<ROW+(intro.r?0:900))return;if(!intro.r)return endIntro();intro.r--;intro.on=false;intro.w=now}
function gridShot(){const a=race.cars[0];
  photo.cam=c=>{const fx=Math.cos(a.h),fz=Math.sin(a.h),y=a.zVis??a.z,L=(f,s,h)=>[a.x+fx*f-fz*s,y+h,a.y+fz*f+fx*s];c.position.set(...L(15.5,-1.4,4.1));c.lookAt(...L(-10,2.9,.6));c.fov=36}}
function gridFrame(){if(intro)return introFrame();camera.updateMatrixWorld();const W=innerWidth,H=innerHeight,K=[1,.95,.82,.76];box.querySelectorAll('.gtag').forEach(n=>{const i=+n.dataset.i,c=race.cars[i];_v.set(c.x,(c.zVis??c.z)+1.45,c.y).project(camera);n.style.left=(_v.x+1)/2*W+'px';n.style.top=(1-_v.y)/2*H+'px';n.style.transform=`translate(-50%,-100%) scale(${K[i]})`;n.style.transformOrigin='50% 100%';n.style.visibility=Math.abs(_v.x)<1&&_v.z<1?'':'hidden'})}

// every frame of a session: the garage panel opens when the car stands in its garage
export function overlayFrame(){const p=race.player,S=race.sess;if(mode==='grid'){gridFrame();return}
  const g=!!(S&&p&&p.pit&&p.pit.phase==='garage'&&race.state==='race'&&!S.over);
  if(g&&mode!=='garage'){closeRun();show('garage');sig='';paintGarage()}else if(!g&&mode==='garage')show(null);
  if(mode==='garage')garageFrame()}

// keyboard and controller on these panels: up / down moves, left / right changes a slider or moves
const MAIN='[data-leave]:not([disabled]),[data-start],[data-togrid],[data-skipi]';
export function overlayFocus(){const a=document.activeElement;if(mode&&!(a&&box.contains(a))){const b=box.querySelector(MAIN)||focusables(box)[0];b&&b.focus({preventScroll:true})}}
export function overlayMove(dx,dy){if(!mode)return;const E=focusables(box),a=document.activeElement;
  if(!E.includes(a))return overlayFocus();
  if(dx&&a.type==='range')return stepRange(a,dx);
  const b=pick(E,a,dx,dy);if(b)b.focus({preventScroll:true})}
export function overlayOk(){if(!mode)return;const a=document.activeElement;if(a&&box.contains(a)&&a.tagName==='BUTTON'&&!a.disabled)a.click();else overlayFocus()}
