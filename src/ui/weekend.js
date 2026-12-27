// Grand Prix screens. In the menus: the weekend (timetable) and a session's result. Over the live picture (#gpo): the garage, with
// the car setup and tyres between runs, and the starting grid. The rules are in weekend.js, the sessions in session.js.
import * as GP from '../weekend.js';
import{race,cfg,saveCfg,wingOf,raceLaps}from'../state.js';
import{setupFx,effects,EFFECTS}from'../setupfx.js';
import{handling}from'../physics.js';
import{bestNow,isSlick,WEATHER}from'../conditions.js';
import{order,release,canStart}from'../session.js';
import{DRIVERS}from'../data/drivers.js';
import{team}from'../data/teams.js';
import{trackInfo}from'../data/tracks.js';
import{stories}from'../news.js';
import{portraitTag}from'./portraits.js';
import{photo,camera,mirror}from'../render.js';
import * as THREE from 'three';
import{focusables,pick,stepRange}from'./nav.js';
import{esc,fmtT,surname,ord,TYRES,TYRE_SVG,SLIDERS,PRESETS,slider,moveSlider,presets,movePresets,skyIcon,SETUP_DEFAULT,NAMEC,BACKDROP,clockAt}from'./parts.js';

const $=id=>document.getElementById(id),drv=c=>DRIVERS.find(d=>d.code===c)||{name:c,code:c},logo=t=>`assets/ui/teams/round/${t}.webp`;
const tyreN=k=>(TYRES.find(t=>t.id===k)||TYRES[1]).n;
const gapT=(q,L,i)=>q.dnf?'Out':q.t===0?'':q.time!=null?(i?(q.laps<L[0].laps?`+${L[0].laps-q.laps} lap${L[0].laps-q.laps>1?'s':''}`:'+'+q.gap.toFixed(3)):fmtT(q.time)):q.t==null?'No time':i&&L[0].t!=null?'+'+(q.t-L[0].t).toFixed(3):fmtT(q.t);
const row=(q,i,L,me)=>`<div class="wo${q.code===me?' mine':''}"><b>${i+1}</b><i style="background:${team(q.team).color}"></i><img src="${logo(q.team)}" alt=""><span>${esc(surname(drv(q.code).name))}</span><em class="${q.dnf?'out':''}">${gapT(q,L,i)}</em></div>`;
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
  $('gp-b').innerHTML=`<p class="tcy wd"><i>${T.flag}</i>${f.day}, ${clockAt(w.track,k.tod)}</p><h2 class="wd">${esc(head)}</h2><p class="tgo">${esc(sub)}</p><div class="tfx"><div><span>Length</span><b class="wd">${race?GP.lapsOf(f)+' laps':GP.minutes(f)+' min'}</b></div><div><span>Weather</span><b class="wd">${{mixed:'Changing',light:'Light rain',heavy:'Heavy rain'}[k.wx]||'Dry'}</b></div><div><span>Cars</span><b class="wd">${GP.carsIn(f)}</b></div></div>`;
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
const setSet=(k,v)=>{const s=SLIDERS.find(q=>q.k===k);mySetup()[k]=cfg.setup[k]=v;applySetup();setupFx.touch(k);moveSlider(box,s,v,was[k]!=null&&was[k]!==v?'was '+s.f(was[k]):'')};
const setDone=()=>{movePresets(box,mySetup());paintFx();const p=race.player;if(p)p.wingT=performance.now();keepIt()};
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
const RUN=()=>{if(free())return[];const W=GP.weekend();return W.runs||(W.runs=[])};
function pickTyre(k){const p=race.player;if(!p)return;if(mode==='grid'||(p.pit&&p.pit.phase==='garage'))p.comp=k;if(!free()){cfg.setup.tyre=GP.weekend().setup.tyre=k;GP.save()}sig='';box.querySelectorAll('[data-gty]').forEach(b=>b.classList.toggle('sel',b.dataset.gty===k))}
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
function paintGarage(){const prep=race.sess.type==='prep';const p=race.player,S=race.sess,k=bestNow(race.wx?race.wx.line:0),best=isSlick(k)?'soft':k,R=RUN().slice(-3),N=RUN().length;
  el().innerHTML=`<div class="gtop"></div><div class="gtt"></div><section class="gset"><h3>Car setup</h3>${presets(cfg.setup)}${SLIDERS.map(s=>slider(s,cfg.setup[s.k],'g',was[s.k]!=null&&was[s.k]!==cfg.setup[s.k]?'was '+s.f(was[s.k]):'')).join('')}
    <hr><h4>Tyres</h4><div class="tyres2">${TYRES.map(t=>`<button class="ty2${p.comp===t.id?' sel':''}" data-gty="${t.id}" style="--c:${t.c}">${TYRE_SVG}<b>${t.n}</b><small>${t.id===best?'Best today':t.s}</small></button>`).join('')}</div>
    <hr><h4>Driving aids</h4>${aids()}</section>
    <section class="gleft"><div class="gfx"></div>${R.length&&!prep?`<div class="gruns"><h4>Your runs</h4>${R.map((r,i)=>{const q=R[i-1]||RUN()[N-R.length-1],d=q&&q.t&&r.t?r.t-q.t:null;return`<div class="grun"><span>${r.s}</span><span>Wings ${r.wing}, ${tyreN(r.comp).toLowerCase()}</span><b>${r.t?fmtT(r.t):'No time'}</b><em${d>0?' style="color:#ff9f6a"':''}>${d==null?'':(d<=0?'−':'+')+Math.abs(d).toFixed(3)}</em></div>`}).join('')}</div>`:''}<p class="gmsg"></p></section><div class="qb">${prep&&free()?`<button class="gbtn" data-quit>Main menu<small>Leave this race</small></button><button class="bigc" data-togrid>Exit garage ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Formation lap next</small></button></div>`:prep?`<button class="gbtn" data-quit>Save and quit<small>Carry on later from here</small></button><button class="bigc" data-togrid>To the grid ›<small><kbd class="key">Enter</kbd><kbd class="pad a">A</kbd>Setup done</small></button></div>`:`<button class="gbtn" data-ff>Faster clock<small>Four times the speed</small></button><button class="gbtn" data-endses>End session<small>${p.q.best?'Keep your best lap':'Without a lap time'}</small></button><button class="bigc" data-leave>Leave the garage ›<small></small></button></div>`}`;paintFx();
  requestAnimationFrame(()=>{const b=box.querySelector('[data-leave],[data-togrid]');b&&b.focus({preventScroll:true})})}
const skyNow=()=>{const r=race.wx?race.wx.rain:0;return r>.7?'heavy':r>.05?'light':'dry'};
let early=0;   // the pictures of the grid introduction are fetched while the player is still in the garage
function prepFrame(){if(!free()&&early!==race.gen){early=race.gen;for(let r=Math.ceil(race.cars.length/2)-1;r>=0;r--)fetchRow(r)}const p=race.player,s=free()?null:GP.current(),T=race.track.info,i=race.cars.indexOf(p),k=bestNow(race.wx?race.wx.line:0),key='prep'+p.comp;if(key===sig)return;sig=key;
  box.querySelector('.gtop').innerHTML=`<div><span>${esc(free()?T.name:GP.gpName())}</span><b>${!free()&&s.sprint?'Sprint':'Race'}</b></div><div><span>You start</span><b>P${i+1}</b></div><div><span>Distance</span><b>${free()?raceLaps(T):GP.lapsOf(s)} laps</b></div><div><span>Weather</span><b>${WEATHER[free()?skyNow():GP.skyOf(s.id).wx]||'Dry'}</b></div>`;
  box.querySelector('.gtt').innerHTML=race.cars.map((c,j)=>j<8||Math.abs(j-i)<2?row({code:c.code,team:c.team,t:s?GP.timeOf(c.code,s):0},j,[{t:null}],p.code):'').join('');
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
