// Grand Prix screens. In the menus: the weekend (timetable) and a session's result. Over the live picture (#gpo): the garage, with
// the car setup and tyres between runs, and the starting grid. The rules are in weekend.js, the sessions in session.js.
import * as GP from '../weekend.js';
import{race,cfg,saveCfg,wingOf,raceLaps}from'../state.js';
import{setupFx,effects,EFFECTS}from'../setupfx.js';
import{handling,tyreLaps,lapRange}from'../physics.js';
import{bestNow,isSlick,WEATHER}from'../conditions.js';
import{order,release,canStart}from'../session.js';
import{DRIVERS}from'../data/drivers.js';
import{team}from'../data/teams.js';
import{trackInfo}from'../data/tracks.js';
import{stories}from'../news.js';
import{portraitTag}from'./portraits.js';
import{flagSVG}from'./flags.js';
import{photo,camera,mirror}from'../render.js';
import * as THREE from 'three';
import{focusables,pick,stepRange}from'./nav.js';
import{esc,fmtT,surname,ord,TYRES,GRIP,TYRE_SVG,SLIDERS,PRESETS,slider,moveSlider,presets,movePresets,skyIcon,SETUP_DEFAULT,NAMEC,BACKDROP,clockAt}from'./parts.js';

const $=id=>document.getElementById(id),drv=c=>DRIVERS.find(d=>d.code===c)||{name:c,code:c},logo=t=>`assets/ui/teams/round/${t}.webp`;
const tyreN=k=>(TYRES.find(t=>t.id===k)||TYRES[1]).n;
const gapT=(q,L,i)=>q.dnf?'Out':q.t===0?'':q.time!=null?(i?(q.laps<L[0].laps?`+${L[0].laps-q.laps} lap${L[0].laps-q.laps>1?'s':''}`:'+'+q.gap.toFixed(3)):fmtT(q.time)):q.t==null?'No time':i&&L[0].t!=null?'+'+(q.t-L[0].t).toFixed(3):fmtT(q.t);
// what a session is about, in one line
const goal=s=>{const nx=s.id.replace(/\d/,d=>+d+1);return s.type==='practice'?'Learn the circuit and try setups':s.type==='race'?s.sprint?'A short race for the start of the weekend':'The Grand Prix':s.cut?`Finish in the top ${s.cut} to reach ${nx}`:s.id==='SQ3'?'The fastest lap takes sprint pole':'The fastest lap takes pole position'};
const label=s=>s.id==='R'?'Race':s.id==='S'?'Sprint':s.type==='practice'?'Practice':s.id;

export const hubHTML=()=>`<section class="scr" id="m-gp">${BACKDROP}
 <h1 class="dti wd" id="gp-t"></h1><b class="dlv wd" id="gp-l"></b><div class="tin" id="gp-b"></div><canvas class="tmp" id="gp-map" hidden></canvas><div class="tnr" id="gp-r"></div>
 <button class="tnw" data-news id="gp-n"></button><button class="tsk" id="gp-s"></button><button class="dgo wd" data-cont id="gp-go"></button><div class="twk" id="gp-w"></div>
 <div class="hky"><kbd class="key">←</kbd><kbd class="key">→</kbd><kbd class="pad">✥</kbd><span>Look at a session</span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd><span id="gp-k"></span><b id="gp-ks"><kbd class="key">S</kbd><kbd class="pad">X</kbd><span>Skip</span></b><b id="gp-kn"><kbd class="key">P</kbd><kbd class="pad">Y</kbd><span>News</span></b><button class="hkb" data-gpnew id="gp-new"><kbd class="key">N</kbd><span></span></button><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd><span>Main menu</span></div></section>
<section class="scr" id="m-gpn"><div class="dbg"></div><div class="dbg"></div><div class="tgl2"></div><div class="dst"><div class="dpc" id="gn-d"></div></div><div class="rzs"></div><i class="hbar"></i><i class="hbar r"></i>
 <h1 class="dti wd">Paddock news</h1><b class="dlv wd" id="gn-l"></b><div class="tns" id="gn-b"></div><div class="tnt" id="gn-s"></div><p class="tfi">Quotes are fictional</p>
 <div class="hky"><kbd class="key">←</kbd><kbd class="key">→</kbd><kbd class="pad">✥</kbd><span>Change story</span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd><span>Back to the weekend</span></div></section>
<section class="scr" id="m-gpr"><div class="dbg"></div><div class="dbg"></div><div class="dcl"></div><div class="dst"><div class="rzn wd" id="gr-n"></div><div class="dpc" id="gr-d"></div></div><div class="rzs"></div><i class="hbar"></i><i class="hbar r"></i>
 <h1 class="dti wd" id="gr-t"></h1><b class="dlv wd" id="gr-l"></b><div class="rz" id="gr-b"></div><div class="rzt" id="gr-h"></div>
 <button class="dgo wd" data-cont data-gphub id="gr-go"></button><button class="rzq" data-gpquit id="gr-q">Save and quit</button>
 <div class="hky"><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd><span id="gr-k"></span><kbd class="key">Esc</kbd><kbd class="pad b">B</kbd><span>The weekend</span></div></section>`;

// ---- the weekend ----
export function paintHub(level){const w=GP.weekend();if(!w)return;const F=GP.format(),s=GP.current(),T=trackInfo(w.track),me=w.driver,f=s||F[F.length-1],race=f.type==='race',k=GP.skyOf(f.id),last=[...F].reverse().find(q=>w.res[q.id]);
  $('m-gp').style.setProperty('--c',NAMEC[w.team]||team(w.team).color);$('gp-t').textContent=GP.gpName();$('gp-l').textContent=level;
  // the next session: when, what, what for
  const fin=!s&&GP.placeIn('R'),fr=fin&&w.res.R[fin-1],G=s&&race?GP.gridFor(s):null,st=G?G.indexOf(me)+1:0;
  const head=!s?fr.dnf?'Retired':fin===1?'Victory':`Finished ${ord(fin)}`:s.type==='practice'?'Practice':race?s.name:/^S/.test(s.id)?'Sprint qualifying':'Qualifying';
  const sub=!s?`${surname(drv(me).name)} at ${T.name.replace(/-.*/,'')}`:race?st===1?'You start from pole':`You start ${ord(st)}`:(s.type==='quali'?s.id+': '+goal(s)[0].toLowerCase()+goal(s).slice(1):goal(s));
  $('gp-b').innerHTML=`<p class="tcy wd">${flagSVG(T.flag)}${f.day}, ${clockAt(w.track,k.tod)}</p><h2 class="wd">${esc(head)}</h2><p class="tgo">${esc(sub)}</p><div class="tfx"><div><span>Length</span><b class="wd">${race?GP.lapsOf(f)+' laps':GP.minutes(f)+' min'}</b></div><div><span>Weather</span><b class="wd">${{mixed:'Changing',light:'Light rain',heavy:'Heavy rain'}[k.wx]||'Dry'}</b></div><div><span>Cars</span><b class="wd">${GP.carsIn(f)}</b></div></div>`;
  // the player and those around: the last result, before a race the grid
  const L=G?G.map(c=>({code:c,team:c===me?w.team:teamOf(c,w),t:GP.timeOf(c,s)})):last?w.res[last.id]:null,i=L?L.findIndex(q=>q.code===me):-1,a=L?Math.max(0,Math.min(L.length-5,i-2)):0;$('gp-map').hidden=!!L;
  $('gp-r').innerHTML=L?`<h4>${G?s.sprint?'Sprint grid':'Starting grid':s?`After ${last.type==='race'?'the sprint':last.type==='practice'?'practice':last.id}`:'Race result'}</h4>${L.slice(a,a+5).map((q,j)=>`<p class="${q.code===me?'me3':''}"><b>${a+j+1}</b><img src="${logo(q.team)}" alt=""><span>${esc(surname(drv(q.code).name))}</span><em>${G?q.t?fmtT(q.t):'No time':gapT(q,L,a+j)}</em></p>`).join('')}`:'';
  // the timetable, day by day
  const tile=q=>{const r=w.res[q.id],nx=q===s,p=r&&GP.placeIn(q.id),m=p?r[p-1]:null,y=GP.skyOf(q.id);
    return`<button class="${r?'dn':nx?'nx':''}" ${r?`data-gpres="${q.id}"`:nx?'data-gpgo':'disabled'}><b class="wd">${label(q)}</b><span>${r?m?m.dnf?'Out':'P'+p:'–':q.type==='race'?GP.lapsOf(q)+' laps':GP.minutes(q)+' min'}</span>${r?'':skyIcon(y.wx,y.tod)}</button>`};
  $('gp-w').className='twk'+(F.length>7?' long':'');$('gp-w').innerHTML=[...new Set(F.map(q=>q.day))].map(d=>`<section><h5>${d}</h5>${F.filter(q=>q.day===d).map(tile).join('')}</section>`).join('');
  // the buttons
  const go=$('gp-go'),sk=$('gp-s');for(const n of['data-gpgo','data-gpnew','data-sure'])go.removeAttribute(n);if(s)go.setAttribute('data-gpgo','');else{go.setAttribute('data-gpnew','');go.setAttribute('data-sure','')}
  go.innerHTML=`${!s?'New weekend':race?s.sprint?'Start sprint':'Start race':s.type==='practice'?'Practice':'Drive '+s.id} <span>›</span>`;$('gp-k').textContent=!s?'New weekend':race?'Start':'Drive';
  sk.disabled=false;sk.removeAttribute('data-gpskip');sk.removeAttribute('data-back');sk.hidden=!!s&&race;if(!s){sk.setAttribute('data-back','');sk.textContent='Main menu'}else if(!race){sk.setAttribute('data-gpskip','');sk.textContent='Skip session'}
  $('gp-ks').hidden=!s||race;$('gp-new').hidden=!s;$('gp-new').querySelector('span').textContent='New weekend';paintHeadline(0)}
const colour=t=>NAMEC[t]||team(t).color,face=(q,tag='div')=>`<${tag} class="ths" style="--t:${colour(q.tm)}"><i style="background-image:url(assets/ui/drivers/full/${q.d}.webp)"></i></${tag}>`;
// one headline of the paddock news on the weekend screen; returns which one
export function paintHeadline(n){const S=stories(GP.weekend()),b=$('gp-n');b.hidden=$('gp-kn').hidden=!S.length;if(!S.length)return 0;n%=S.length;const q=S[n];
  b.innerHTML=`${face(q,'span')}<span><small>Paddock news</small><b>${esc(q.h)}</b><u>${S.map((_,i)=>`<i class="${i===n?'on':''}"></i>`).join('')}</u></span>`;b.setAttribute('aria-label','Paddock news: '+q.h);return n}
// the news page
export function paintNews(n,load,level){const S=stories(GP.weekend());if(!S.length)return 0;n=Math.min(n,S.length-1);const q=S[n],sec=$('m-gpn'),B=sec.querySelectorAll('.dbg'),k=B[0].classList.contains('on')?1:0;
  sec.style.setProperty('--c',colour(q.tm));$('gn-l').textContent=level;B[k].style.backgroundImage=`url(assets/ui/home/bg/${q.tm}.webp)`;B[k].classList.add('on');B[1-k].classList.remove('on');$('gn-d').style.backgroundImage=`url(assets/ui/drivers/big/${q.d}.webp)`;
  $('gn-b').innerHTML=`<div class="k"><img src="${logo(q.tm)}" alt="">${esc(q.k)}</div><h2 class="wd">${esc(q.h)}</h2><p>${esc(q.t)}</p><blockquote><p>“${esc(q.q)}”</p><footer>${esc(q.w)}</footer></blockquote>`;
  if(load)$('gn-s').innerHTML=S.map((x,i)=>`<button data-story="${i}">${face(x,'span')}<b>${esc(x.h)}</b></button>`).join('');else for(const e of[$('gn-d'),$('gn-b')])e.getAnimations().forEach(a=>{a.cancel();a.play()});
  $('gn-s').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('sel',i===n));return n}
const teamOf=(c,w)=>{for(const k in w.res){const q=w.res[k].find(q=>q.code===c);if(q)return q.team}return drv(c).team};

// ---- the result of a session ----
export function paintResult(id,after,level=''){const w=GP.weekend();if(!w)return;const s=GP.format().find(q=>q.id===id),L=w.res[id],R=s.type==='race',b=[0,1,2].map(k=>Math.min(...L.map(q=>q.s?q.s[k]:1/0))),i=L.findIndex(q=>q.code===w.driver),m=L[i],cut=s.cut||0,nx=GP.current(),T=trackInfo(w.track);
  const F=m||L[0],D=drv(F.code),sec=$('m-gpr'),name=c=>esc(surname(drv(c).name)),fast=Math.min(...L.map(x=>x.t||1/0));   // the player; the winner when he took no part
  sec.style.setProperty('--c',NAMEC[F.team]||team(F.team).color);$('gr-t').textContent=`${s.name}, ${T.name}`;$('gr-l').textContent=level;
  {const B=sec.querySelectorAll('.dbg'),n=B[0].classList.contains('on')?1:0;B[n].style.backgroundImage=`url(assets/ui/home/bg/${F.team}.webp)`;B[n].classList.add('on');B[1-n].classList.remove('on')}
  $('gr-d').style.backgroundImage=`url(assets/ui/drivers/big/${F.code}.webp)`;
  const no=$('gr-n'),pl=F.dnf?'DNF':'P'+(L.indexOf(F)+1);no.textContent=pl;no.style.fontSize=pl.length>2?`calc(${pl.length>3||F.dnf?270:300}*var(--u))`:'';
  // purple: the quickest of all, green: that driver's own best, yellow: slower than another of their laps
  const st=(q,k)=>q.s?`<s class="${q.s[k]===b[k]?'p':q.pb&&q.pb[k]?'g':''}">${q.s[k].toFixed(3)}</s>`:'<s class="n">–</s>',H=R?['Laps','Stops','Penalty','Best lap','Gap']:['Sector 1','Sector 2','Sector 3','Best lap','Gap'];
  $('gr-b').innerHTML=`<div class="rzr hd2"><b></b><i></i><u></u><span>Driver</span>${H.slice(0,3).map(h=>`<s>${h}</s>`).join('')}<em>${H[3]}</em><em>${H[4]}</em></div>`+L.map((q,j)=>`${cut&&j===cut?'<div class="rzk">Knocked out</div>':''}<div class="rzr${q===m?' me2':''}${(cut&&j>=cut||q.dnf)&&q!==m?' ko':''}" style="--t:${team(q.team).color}"><b>${j+1}</b><i></i><img src="${logo(q.team)}" alt=""><span>${name(q.code)}</span>${R?`<s class="n">${q.laps}</s><s class="n">${q.stops}</s><s class="n">${q.pen?`+${q.pen} s`:'–'}</s><em>${q.t?`<s class="${q.t===fast?'p':'n'}">${fmtT(q.t)}</s>`:'–'}</em><em class="${q.dnf?'out':'g2'}">${gapT(q,L,j)}</em>`
    :`${[0,1,2].map(k=>st(q,k)).join('')}<em>${q.t==null?'No time':fmtT(q.t)}</em><em class="g2">${j&&q.t!=null&&L[0].t!=null?'+'+(q.t-L[0].t).toFixed(3):''}</em>`}</div>`).join('');
  // the headline, and one or two lines below it
  let h,p='',lo=[];const df=x=>Math.abs(x).toFixed(3);
  if(!m){h=R?`${surname(D.name)} wins`:`${surname(D.name)} fastest`}
  else if(R){h=m.dnf?'Retired':i===0?s.sprint?'Sprint winner':'Grand Prix winner':i<3&&!s.sprint?'On the podium':`Finished ${ord(i+1)}`;if(!m.dnf)p=i?m.laps<L[0].laps?gapT(m,L,i):`${df(m.gap)} s behind ${surname(drv(L[0].code).name)}`:L[1]&&!L[1].dnf&&L[1].laps===m.laps?`${df(L[1].gap)} s ahead of ${surname(drv(L[1].code).name)}`:''}
  else if(cut){const C=L[cut],E=L[cut-1];h=i<cut?`Through to ${id.replace(/\d/,x=>+x+1)}`:'Knocked out';p=i<cut?m.t&&C&&C.t?`${df(C.t-m.t)} s inside the cut`:'':`${m.t&&E.t?`${df(m.t-E.t)} s short. `:''}Starts ${ord(i+1)}`}
  else if(s.type==='practice'){h=i?`${ord(i+1)} fastest`:'Fastest of all';p=m.t&&i?`${df(m.t-L[0].t)} s to ${surname(drv(L[0].code).name)}`:''}
  else{h=i?`Starts ${ord(i+1)}`:s.id==='SQ3'?'Sprint pole':'Pole position';p=m.t&&i?`${df(m.t-L[0].t)} s to pole`:''}
  if(m&&!R){const mate=L.find(q=>q!==m&&q.team===m.team);if(mate&&m.t&&mate.t)lo.push(`${df(m.t-mate.t)} s ${m.t<mate.t?'ahead of':'behind'} ${surname(drv(mate.code).name)}`);if(m.sim)lo.push('Simulated session');else if(m.laps!=null)lo.push(`${m.laps} lap${m.laps===1?'':'s'}`);if(m.del)lo.push(`${m.del} lap${m.del>1?'s':''} deleted`)}
  $('gr-h').innerHTML=`<h2 class="wd">${esc(h)}</h2>${p?`<p>${esc(p)}</p>`:''}${lo.length?`<p class="lo">${esc(lo.join('  ·  '))}</p>`:''}`;
  $('gr-go').innerHTML=`${after?'Continue':'Back'} <span>›</span>`;$('gr-k').textContent=after&&nx?`Next: ${label(nx).toLowerCase().replace(/q\d/,x=>x.toUpperCase()).replace(/^s(?=Q)/,'S')}`:after?'Continue':'Back';$('gr-q').hidden=!after||GP.isOver(w)}

// ==== over the live picture ====
let box=null,mode=null,cb={},was={},runAt=null,tick=0,sig='';
export const gpo={get on(){return mode},get intro(){return!!intro},fast:false};
// one setting of the car changed in the garage: on the car, on the slider and in the effects panel
// Race now opens in the garage too, without a weekend: the setup is then the player's own (cfg)
const free=()=>!race.wk,mySetup=()=>free()?cfg.setup:GP.weekend().setup,keepIt=()=>free()?saveCfg():GP.save();
const setSet=(k,v)=>{const s=SLIDERS.find(q=>q.k===k);mySetup()[k]=cfg.setup[k]=v;applySetup();setupFx.touch(k);moveSlider(box,s,v)};
const setDone=()=>{movePresets(box,mySetup());paintFx();const p=race.player;if(p)p.wingT=performance.now();keepIt()};
function el(){if(!box){box=document.createElement('div');box.id='gpo';$('game').appendChild(box);
  box.addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;setSet(k,+e.target.value);setDone()});
  box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;if(d.gty)pickTyre(d.gty);if(d.gtab)setTab(+d.gtab);const pr=PRESETS.find(q=>q.id===d.preset);if(pr){for(const s of SLIDERS)if(cfg.setup[s.k]!==pr.v[s.k])setSet(s.k,pr.v[s.k]);setDone()}if(d.leave!=null)leave();if(d.endses!=null)cb.end&&cb.end();if(d.ff!=null){gpo.fast=!gpo.fast;sig=''}if(d.start!=null)cb.start&&cb.start();if(d.quit!=null)cb.quit&&cb.quit();if(d.togrid!=null)cb.grid&&cb.grid();if(d.skipi!=null)endIntro();
    if(d.aid){cfg[d.aid]=d.v;saveCfg();box.querySelectorAll(`[data-aid="${d.aid}"]`).forEach(x=>x.classList.toggle('on',x.dataset.v===d.v))}})}
  return box}
const applySetup=()=>{const p=race.player;if(p){p.su=handling(cfg.setup);p.wg=wingOf(cfg.setup)}};
function show(m){if(mode===m)return;mode=m;el().classList.toggle('on',!!m);document.body.classList.toggle('gpo',!!m);if(!m){gpo.fast=false;photo.cam=null;intro=null;setupFx.clear();box.innerHTML='';mirror.on=mirrorWas}else mirrorWas=mirror.on}
let mirrorWas=true,intro=null;
export function closeOverlay(){show(null);runAt=null;was={}}
export function setHandlers(h){cb=h}

// ---- the garage ----
const RUN=()=>{if(free())return[];const W=GP.weekend();return W.runs||(W.runs=[])};
function pickTyre(k){const p=race.player;if(!p)return;if(mode==='grid'||(p.pit&&p.pit.phase==='garage'))p.comp=k;if(!free()){cfg.setup.tyre=GP.weekend().setup.tyre=k;GP.save()}sig='';box.querySelectorAll('[data-gty]').forEach(b=>b.classList.toggle(mode==='grid'?'sel':'on',b.dataset.gty===k))}
function leave(){const p=race.player,S=race.sess;if(!p||!S||p.go||!canStart(race))return;if(release(p,race,p.comp)){runAt={at:race.raceT,setup:{...cfg.setup},comp:p.comp,n:p.q.laps.length};gpo.fast=false;sig=''}}
// a run has ended: the best lap of it, with the setup that drove it
function closeRun(){const p=race.player;if(!runAt||!p)return;const L=p.q.laps.slice(runAt.n).filter(l=>!l.del),t=L.length?Math.min(...L.map(l=>l.t)):null;was=Object.fromEntries(SLIDERS.map(s=>[s.k,runAt.setup[s.k]]));
  RUN().push({s:race.sess.id,wing:runAt.setup.fw+'/'+runAt.setup.rw,comp:runAt.comp,t});if(RUN().length>12)RUN().shift();GP.save();runAt=null}
const clock=t=>{t=Math.max(0,Math.ceil(t));return`${t/60|0}:${String(t%60).padStart(2,'0')}`};
// the player's driving aids, the same as in the settings
const AIDS=[['assist','Braking assist','Slows the car for corners',[['off','Off'],['low','Low'],['medium','Medium'],['high','High']]],['sassist','Steering assist','Helps you hold the line',[['off','Off'],['low','Low'],['medium','Medium'],['high','High']]],['line','Racing line','Shown on the road',[['off','Off'],['corners','Corners'],['full','Full']]]];
// what the setup does to the car, against the last run (or the balanced car)
function paintFx(){const n=box.querySelector('.gfl');if(!n)return;const pw=race.player.pw,a=effects(was.fw!=null?was:SETUP_DEFAULT,pw),b=effects(cfg.setup,pw);
  if(!n.firstChild)n.innerHTML=`<h4>Effect on the car<small></small></h4>`+EFFECTS.map(([k,l])=>`<div data-e="${k}"><span>${l}</span><u><i></i></u><b></b></div>`).join('');
  n.querySelector('small').textContent=was.fw!=null?'against your last run':'against the balanced setup';
  for(const[k,,un,span]of EFFECTS){const d=b[k]-a[k],z=Math.abs(d)<.05,w=z?0:Math.min(50,Math.abs(d)/span*50),r=n.querySelector(`[data-e="${k}"]`),i=r.querySelector('i');r.className=z?'':d<0?'dn':'up';i.style.width=w+'%';i.style.left=(d<0?50-w:50)+'%';r.querySelector('b').textContent=z?'Same':(d>0?'+':'−')+Math.abs(d).toFixed(1)+un}}
// the garage screen: three sections, the camera goes to what each one changes (setupFx.view, pitcam.js)
const TABS=['Car setup','Tyres','Driving aids'],MANY={soft:'softs',mid:'mediums',hard:'hards',inter:'inters',wet:'wets'},cap=t=>t[0].toUpperCase()+t.slice(1);let tab=0;
const prep=()=>race.sess.type==='prep',lineWet=()=>race.wx?race.wx.line:0,distance=()=>free()?raceLaps(race.track.info):GP.lapsOf(GP.current());
// the tyre to have now: in a session the quickest, for the race the one that also lasts
const bestTyre=()=>{const k=bestNow(lineWet());return!isSlick(k)?k:!prep()||(free()?cfg.raceLen:GP.weekend().len)<=5?'soft':'mid'};
// laps a set lasts: over the race ahead, or the way tyres wear in practice and qualifying (race.tyreScale)
const lasts=()=>{const I=race.track.info;return prep()?distance():Math.round(I.laps*(race.tyreScale||.8)**(1/.6))};
function paintTab(){const p=race.player,n=box.querySelector('.spn'),w=lineWet(),I=race.track.info,wx=w>.7?'heavy':w>.2?'light':'dry',N=lasts(),full=prep()?N:tyreLaps('hard',I,N)[1],best=bestTyre();
  const mt=(t,k)=>`<span class="mt">${t}<u><i style="width:${k}%"></i></u></span>`,O=[...TYRES].sort((x,y)=>GRIP[wx][y.id]-GRIP[wx][x.id]);
  n.innerHTML=tab===0?presets(cfg.setup)+SLIDERS.map(s=>slider(s,cfg.setup[s.k],'g',null)).join('')
    :tab===1?`<h4>${prep()?`Your tyres for the race start<small>Race: ${N} lap${N>1?'s':''}</small>`:'Your tyres for the next run'}</h4><div class="t5">${O.map(q=>`<button class="${q.id===p.comp?'on':''}" data-gty="${q.id}" style="--k:${q.c};--c:${q.c}">${TYRE_SVG}<div><b>${q.n}${q.id===best?'<mark>Best now</mark>':''}</b><small>${q.d}</small></div>${mt('Grip now',GRIP[wx][q.id])}${mt(lapRange(q.id,I,N,w),Math.min(100,tyreLaps(q.id,I,N,w)[1]/full*100))}</button>`).join('')}</div>`
    :AIDS.map(([k,t,d,L])=>`<div class="aidb"><h4>${t}<small>${d}</small></h4><div class="sgm" style="--k:var(--c)">${L.map(([v,l])=>`<button data-aid="${k}" data-v="${v}" class="${cfg[k]===v?'on':''}">${l}</button>`).join('')}</div></div>`).join('');
  n.getAnimations().forEach(a=>{a.cancel();a.play()});box.querySelector('.gfl').hidden=tab!==0;box.querySelectorAll('[data-gtab]').forEach((b,i)=>b.classList.toggle('on',i===tab));
  setupFx.view=tab===2?'aid':prep()?tab?'ty':'car':'q';if(tab)setupFx.clear();else paintFx()}
function setTab(i,go){i=(i+TABS.length)%TABS.length;if(i===tab)return;tab=i;paintTab();sig='';if(go){const f=focusables(box.querySelector('.spn')),b=f.find(e=>e.classList.contains('on'))||f[0];b&&b.focus({preventScroll:true})}}
// Q / E, LB / RB
export function overlayTab(k){if(mode==='garage')setTab(tab+k,true)}
function paintGarage(){const pr=prep(),p=race.player,R=pr?[]:RUN().slice(-3),N=RUN().length;tab=0;
  el().innerHTML=`<section id="g-scr" class="${pr?'':'ses'}" style="--c:${NAMEC[p.team]||team(p.team).color}"><div class="gsh"></div><i class="hbar"></i><i class="hbar r"></i><h1 class="dti wd">${esc(pr?'Garage':race.sess.name)}</h1>
   <div class="stp">${TABS.map((t,i)=>`<button data-gtab="${i}">${t}</button>`).join('')}</div><section class="spn"></section><div class="ginf"></div><div class="gfl"></div>
   <div class="geng"><i></i><div><span>Race engineer</span><b></b></div></div>
   ${pr?'':`<div class="gtw"><div class="gtt"></div>${R.length?`<h5>Your runs</h5>${R.map((r,i)=>{const q=R[i-1]||RUN()[N-R.length-1],d=q&&q.t&&r.t?r.t-q.t:null,t=TYRES.find(x=>x.id===r.comp)||TYRES[1];return`<p style="--c:${t.c}">${TYRE_SVG}<span>${esc(r.s)}, wings ${r.wing.replace('/',' / ')}</span><span>${r.t?fmtT(r.t):'No time'}</span><em class="${d>0?'dn':''}">${d==null?'':(d<=0?'−':'+')+Math.abs(d).toFixed(3)}</em></p>`}).join('')}`:''}</div>`}
   <button class="dgo wd" ${pr?'data-togrid':'data-leave'}><div><b>${pr?free()?'Exit garage':'To the grid':''}</b><small>${pr?free()?'Formation lap next':'Setup done':''}</small></div><span>›</span></button>
   <div class="gsd">${pr?`<button data-quit>${free()?'Main menu':'Save and quit'}</button>`:'<button data-ff>Faster clock</button><button data-endses>End session</button>'}</div>
   <div class="hky"><kbd class="key">Q</kbd><kbd class="key">E</kbd><kbd class="pad">LB</kbd><kbd class="pad">RB</kbd><span>Section</span><kbd class="key">↑</kbd><kbd class="key">↓</kbd><kbd class="key">←</kbd><kbd class="key">→</kbd><kbd class="pad">✥</kbd><span>Change</span><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd><span>Select</span></div></section>`;
  paintTab();requestAnimationFrame(()=>{const b=box.querySelector(MAIN);b&&b.focus({preventScroll:true})})}
const skyNow=()=>{const r=race.wx?race.wx.rain:0;return r>.7?'heavy':r>.05?'light':'dry'};
const facts=L=>{box.querySelector('.ginf').innerHTML=L.map(([a,b])=>`<div><span>${esc(a)}</span><b class="wd">${esc(b)}</b></div>`).join('')},say=t=>{const b=box.querySelector('.geng b');if(b.textContent!==t)b.textContent=t};
// the road and the tyres do not go together
const wrong=k=>{const a=isSlick(k),b=isSlick(bestNow(lineWet()));return a===b?'':a?'The track is wet. These tyres will slide.':'The track is dry. Rain tyres will overheat.'};
let early=0;   // the pictures of the grid introduction are fetched while the player is still in the garage
function prepFrame(){if(!free()&&early!==race.gen){early=race.gen;for(let r=Math.ceil(race.cars.length/2)-1;r>=0;r--)fetchRow(r)}const p=race.player,s=free()?null:GP.current(),T=race.track.info,i=race.cars.indexOf(p),n=distance(),key='prep'+p.comp+tab;if(key===sig)return;sig=key;
  facts([[free()?T.name:GP.gpName(),!free()&&s.sprint?'Sprint':'Race'],['You start','P'+(i+1)],['Distance',n+(n===1?' lap':' laps')],['Weather',WEATHER[free()?skyNow():GP.skyOf(s.id).wx]||'Dry']]);
  const hi=Math.round(tyreLaps(p.comp,T,n,lineWet())[1]),stops=Math.ceil(n/hi)-1;
  say(wrong(p.comp)||(tab===2?'Car is ready. Bring it to the grid.':stops<1?`${cap(MANY[p.comp])} can do the whole race.`:`${cap(MANY[p.comp])} last about ${hi} laps. Plan ${stops===1?'one stop':stops+' stops'}.`))}
function garageFrame(){if(prep())return prepFrame();const p=race.player,S=race.sess,O=order(race),pos=O.indexOf(p)+1,q=p.q,rep=Math.ceil(q.repair-race.raceT),open=canStart(race)&&!S.flag;
  const key=[Math.ceil(S.left),pos,q.best,p.comp,p.go,rep>0?rep:0,open,gpo.fast,tab,O.map(c=>c.code+(c.inPit?1:0)).join('')].join('|');if(key===sig)return;sig=key;
  facts([['Time left',S.flag?'Over':clock(S.left)],['Position',q.best?'P'+pos:'–'],['Your best',q.best?fmtT(q.best):'No time'],...(S.cut&&O[S.cut-1]&&O[S.cut-1].q.best?[['To go through',fmtT(O[S.cut-1].q.best)]]:[])]);
  // who is quickest now: the top, the cut and you
  const shown=new Set([0,1,2,3,4]);if(S.cut)for(let i=S.cut-2;i<S.cut+2;i++)shown.add(i);for(let i=pos-2;i<=pos;i++)shown.add(i);
  const L=O.map(c=>({code:c.code,team:c.team,t:c.q.best}));
  box.querySelector('.gtt').innerHTML=O.map((c,i)=>shown.has(i)?(S.cut&&S.cut===i?`<div class="cut">Top ${S.cut} go through</div>`:'')+`<div class="rzr${c===p?' me2':''}" style="--t:${team(c.team).color}"><b>${i+1}</b><i></i><img src="${logo(c.team)}" alt=""><span>${esc(surname(drv(c.code).name))}</span><em>${gapT(L[i],L,i)}</em></div>`:'').join('');
  const b=box.querySelector('[data-leave]'),set=(t,u)=>{b.querySelector('b').textContent=t;b.querySelector('small').textContent=u};b.disabled=p.go||rep>0||!open;
  p.go?set('Leaving','The crew finishes the car'):rep>0?set('Repairs '+clock(rep),'The crew mends the car'):!open?set(S.flag?'Session over':'No time left','For another lap'):set('Leave garage','Out lap on '+MANY[p.comp]);
  box.querySelector('[data-ff]').classList.toggle('on',gpo.fast);const last=RUN().at(-1),mine=last&&last.s===S.id&&last.t;
  say(S.flag?'The session is over. The last cars finish.':p.go?'Copy. The crew sends you out in a moment.':rep>0?'Heavy damage. The crew needs a moment.':wrong(p.comp)||(mine?`Last run ${fmtT(last.t)}. Change the car or go again.`:'Car is ready. Go out when you like.'))}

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
  let b=pick(E,a,dx,dy);
  // the garage: the end of a row of choices is the end (never on to the exit by accident); below the last row comes the exit
  if(mode==='garage'){const P=box.querySelector('.spn'),M=box.querySelector(MAIN),out=!b||!(P.contains(b)||b.dataset.gtab);
    if(P.contains(a)&&out)b=dx&&a.closest('.sgm,.pre')?null:dx>0||dy>0?M||b:null;
    else if(a===M&&(dx<0||dy<0)){const L=focusables(P);b=L.find(e=>e.classList.contains('on'))||L[0]}}
  if(b)b.focus({preventScroll:true})}
export function overlayOk(){if(!mode)return;const a=document.activeElement;if(a&&box.contains(a)&&a.tagName==='BUTTON'){if(!a.disabled)a.click()}else{const b=box.querySelector(MAIN);b?b.focus({preventScroll:true}):overlayFocus()}}
