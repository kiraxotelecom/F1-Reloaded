// Small pieces shared by the menus and the Grand Prix screens: tyres, setup sliders, weather and time icons, coloured choices.
import{SETUP0}from'../physics.js';
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const fmtT=t=>{if(t==null)return'No time';const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(3)};
export const surname=n=>String(n).split(' ').slice(1).join(' ')||String(n);
export const ord=n=>n+(n%10===1&&n%100!==11?'st':n%10===2&&n%100!==12?'nd':n%10===3&&n%100!==13?'rd':'th');

export const TYRES=[{id:'soft',n:'Soft',c:'#ff2d2d',d:'Fastest when dry',s:'Fastest'},{id:'mid',n:'Medium',c:'#ffd21f',d:'Balanced when dry',s:'Balanced'},{id:'hard',n:'Hard',c:'#f4f4f4',d:'Lasts longest when dry',s:'Lasts long'},
  {id:'inter',n:'Inter',c:'#2bd14a',d:'For a damp or wet track',s:'Damp'},{id:'wet',n:'Wet',c:'#2a8bff',d:'For heavy rain',s:'Heavy rain'}];
// how much of the grip each tyre has on the day, %
export const GRIP={dry:{soft:96,mid:84,hard:72,inter:40,wet:26},light:{soft:36,mid:32,hard:28,inter:88,wet:70},heavy:{soft:16,mid:14,hard:12,inter:58,wet:86}};
// own tyre drawing: rubber, compound band in --c, rim with spokes
export const TYRE_SVG=`<svg class="tysvg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="#121316"/><circle cx="50" cy="50" r="47" fill="none" stroke="#2a2c31" stroke-width="2"/>
 <circle cx="50" cy="50" r="36" fill="none" stroke="var(--c)" stroke-width="5"/><circle cx="50" cy="50" r="27" fill="#1d1f24" stroke="#3a3d44" stroke-width="1.5"/>
 ${[0,1,2,3,4,5,6,7].map(i=>{const a=i*Math.PI/4;return`<line x1="${50+Math.cos(a)*9}" y1="${50+Math.sin(a)*9}" x2="${50+Math.cos(a)*25}" y2="${50+Math.sin(a)*25}" stroke="#4a4e57" stroke-width="3"/>`}).join('')}
 <circle cx="50" cy="50" r="8" fill="#2b2e35" stroke="var(--c)" stroke-width="1.5"/><path d="M14 30a40 40 0 0 1 22-18" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="3" stroke-linecap="round"/></svg>`;

// setup: one colour per part of the car, also used for the marks on the car itself
export const BLUE='#2f9bff',VIOLET='#a56bff',GREEN='#2fd05a',YELLOW='#ffd21f',ORANGE='#ff8a1f',RED='#ff3b30';
export const CYAN='#19d3e6';
// how strong the rivals are (state.js AI_LEVELS): name, colour and one to four bars
export const LEVELS=[['easy','Easy',GREEN],['medium','Medium',YELLOW],['hard','Hard',ORANGE],['expert','Expert',RED]];
export const levelBars=id=>{const n=Math.max(0,LEVELS.findIndex(q=>q[0]===id));return`<em class="lvb" style="--k:${LEVELS[n][2]}">${LEVELS.map((q,i)=>`<u${i<=n?' class="on"':''}></u>`).join('')}</em>`};
export const SLIDERS=[{k:'fw',n:'Front wing',w:'nose',min:1,max:11,lo:'Straight-line speed',hi:'Sharper turn-in',c:BLUE,f:v=>v},
  {k:'rw',n:'Rear wing',w:'tail',min:1,max:11,lo:'Straight-line speed',hi:'Stable rear',c:CYAN,f:v=>v},
  {k:'rh',n:'Ride height',w:'floor',min:20,max:52,step:2,lo:'Low: more floor suction',hi:'High: saves tyres on kerbs',c:VIOLET,f:v=>v+' mm'},
  {k:'sus',n:'Suspension',w:'springs',min:1,max:11,lo:'Soft: saves tyres on kerbs',hi:'Stiff: quick reactions',c:GREEN,f:v=>(v<5?'Soft ':v<8?'Medium ':'Stiff ')+v},
  {k:'bb',n:'Brake bias',w:'brakes',min:50,max:70,lo:'Rear: wears rear tyres',hi:'Front: wears front tyres',c:ORANGE,f:v=>v+'%'}];
export const SETUP_DEFAULT={...SETUP0};
export const PRESETS=[{id:'bal',n:'Balanced',v:SETUP_DEFAULT},{id:'df',n:'More grip',v:{fw:10,rw:9,rh:32,sus:5,bb:57}},{id:'ld',n:'More speed',v:{fw:2,rw:2,rh:38,sus:7,bb:55}}];
export const pct=(s,v)=>(v-s.min)/(s.max-s.min)*100;
// the ready-made setups as a row of buttons, each with its settings as small bars; `custom` = the player's own
export const presetOf=v=>(PRESETS.find(p=>SLIDERS.every(s=>p.v[s.k]===v[s.k]))||{id:'custom'}).id;
const tri=v=>`<span class="tri">${SLIDERS.slice(0,3).map(s=>`<i style="--k:${pct(s,v[s.k])}%;--c:${s.c}"></i>`).join('')}</span>`;
export const presets=v=>{const id=presetOf(v);return`<div class="sg pre">${[...PRESETS,{id:'custom',n:'Custom',v}].map(p=>`<button data-preset="${p.id}" class="${p.id===id?'on':''}">${p.n}${tri(p.v)}</button>`).join('')}</div>`};
export function movePresets(root,v){const id=presetOf(v);for(const b of root.querySelectorAll('[data-preset]')){b.classList.toggle('on',b.dataset.preset===id);if(b.dataset.preset==='custom')b.querySelector('.tri').outerHTML=tri(v)}}
export const slider=(s,v,id,was)=>`<div class="gs" data-sl="${s.k}" style="--c:${s.c}"><p><i class="dt"></i>${s.n}<small class="${was!=null?'':'wh'}">${was!=null?was:s.w}</small><em>${s.f(v)}</em></p><div class="bar"><i style="width:${pct(s,v)}%"></i><u style="left:${pct(s,v)}%"></u><input type="range" id="${id}-${s.k}" data-k="${s.k}" min="${s.min}" max="${s.max}" step="${s.step||1}" value="${v}" aria-label="${s.n}"></div><div class="en"><span>${s.lo}</span><span>${s.hi}</span></div></div>`;
export function moveSlider(root,s,v,was){const g=root.querySelector(`[data-sl="${s.k}"]`);if(!g)return;const p=pct(s,v)+'%';g.querySelector('em').textContent=s.f(v);g.querySelector('.bar i').style.width=p;g.querySelector('.bar u').style.left=p;const i=g.querySelector('input');if(+i.value!==v)i.value=v;
  if(was!==undefined){const n=g.querySelector('small');n.textContent=was||'';n.className=''}}

// weather and time of day
const L='stroke-linecap="round" fill="none"',I={
  day:'<circle cx="12" cy="12" r="5" fill="#ffd23f"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="#ffd23f" stroke-width="2" '+L+'/>',
  late:'<path d="M5 17a7 7 0 0 1 14 0z" fill="#ff9d3c"/><path d="M2 17h20M12 4v3M4.5 8.5l2 2M19.5 8.5l-2 2M7 21h10" stroke="#ff9d3c" stroke-width="2" '+L+'/>',
  night:'<path d="M19.5 14.5A8.2 8.2 0 0 1 9.5 4.5 8.2 8.2 0 1 0 19.5 14.5z" fill="#cdd6ff"/>',
  light:'<path d="M7 14h10a3.6 3.6 0 0 0 .6-7.2A5.6 5.6 0 0 0 6.5 6.5 3.9 3.9 0 0 0 7 14z" fill="#dfe3ea"/><path d="M9 17l-1 4M15 17l-1 4" stroke="#6cc0ff" stroke-width="2" '+L+'/>',
  heavy:'<path d="M7 13h10a3.6 3.6 0 0 0 .6-7.2A5.6 5.6 0 0 0 6.5 5.5 3.9 3.9 0 0 0 7 13z" fill="#aeb6c2"/><path d="M6.5 15.5l-2 6M11 15.5l-2 6M15.5 15.5l-2 6M20 15.5l-2 6" stroke="#6cc0ff" stroke-width="2.2" '+L+'/>',
  mixed:'<circle cx="8" cy="8" r="4" fill="#ffd23f"/><path d="M9 17h8.5a3 3 0 0 0 .4-6A4.7 4.7 0 0 0 8.8 11 3.1 3.1 0 0 0 9 17z" fill="#dfe3ea"/><path d="M11 19l-.7 3M15.5 19l-.7 3" stroke="#6cc0ff" stroke-width="2" '+L+'/>',
  random:'<rect x="4" y="4" width="16" height="16" rx="3.5" stroke="#fff" stroke-width="2" fill="none"/><circle cx="8.5" cy="8.5" r="1.5" fill="#fff"/><circle cx="15.5" cy="15.5" r="1.5" fill="#fff"/><circle cx="15.5" cy="8.5" r="1.5" fill="#fff"/><circle cx="8.5" cy="15.5" r="1.5" fill="#fff"/>'};
I.dusk=I.late;
export const icon=k=>`<svg viewBox="0 0 24 24">${I[k]||I.day}</svg>`;
export const skyIcon=(wx,tod)=>icon(wx&&wx!=='dry'?wx:tod==='night'?'night':tod==='dusk'||tod==='late'?'late':'day');
// the start time on the clock that goes with each light of a circuit
const CLOCK={bahrain:{day:'15:00',dusk:'18:00',night:'20:00'},spa:{day:'15:00',late:'18:00'},marina_bay:{dusk:'19:00',night:'20:00'},yas_marina:{day:'14:00',dusk:'17:30',night:'20:00'},mara_de_aris:{day:'15:00',late:'18:00'},interlagos:{day:'14:00',late:'17:30'},mexico:{day:'14:00',late:'17:30'},vegas:{dusk:'17:30',night:'20:00'}};
export const clockAt=(id,k)=>(CLOCK[id]||{})[k]||'15:00';
// the pictures of the circuit and weekend screens, [file in assets/ui/circuits, which part stays in view: 0 left to 100 right].
// Add more to a circuit and the screens fade from one to the next
// each circuit: its approved card first, then the new shots (different corners, light and weather)
const CARD={bahrain:'bahrain_gp',spa:'spa_gp',monza:'monza',marina_bay:'marina_bay_gp',yas_marina:'yas_marina',mara_de_aris:'mara_gp',interlagos:'interlagos_gp',mexico:'mexico_gp',vegas:'vegas_gp'};
const PICS=Object.fromEntries(Object.entries(CARD).map(([t,c])=>[t,[[`${c}_epic`,60],...Array.from({length:t==='vegas'?7:['mara_de_aris','interlagos','mexico'].includes(t)?6:4},(_,n)=>[`${t}_e${n+1}`,60])]]));
export const picsOf=t=>PICS[t]||[];
export const BACKDROP='<div class="tbl"></div><div class="tpc"></div><div class="tpc"></div><div class="tsh"></div><i class="hbar"></i><i class="hbar r"></i>';
export function backPictures(sec){let id='',i=0,T=0;const L=sec.querySelectorAll('.tpc'),bl=sec.querySelector('.tbl');
  const put=()=>{const my=id,[f,x]=PICS[id][i],src=`assets/ui/circuits/${f}.jpg`,m=new Image();m.onload=()=>{if(my!==id)return;const n=L[0].classList.contains('on')?1:0;L[n].style.backgroundImage=bl.style.backgroundImage=`url(${src})`;L[n].style.setProperty('--px',x+'%');L[n].classList.add('on');L[1-n].classList.remove('on')};m.src=src};
  return{show(t){if(!PICS[t])return;if(t!==id){id=t;i=0;put()}clearInterval(T);if(PICS[t].length>1)T=setInterval(()=>{if(document.hidden)return;i=(i+1)%PICS[id].length;put()},8000)},stop(){clearInterval(T)}}}

// a row of coloured choices: [value, label, small line, colour, picture, text colour when chosen]
export const choices=(name,list,cur)=>`<div class="sg cbx">${list.map(([v,l,sub,c,pic,k])=>`<button data-rs="${name}" data-v="${v}" class="${String(v)===String(cur)?'on':''}" style="--c:${c};--k:${k||'#fff'}">${pic}<span>${l}${sub?`<small>${sub}</small>`:''}</span></button>`).join('')}</div>`;
export const ring=p=>`<svg class="ci" viewBox="0 0 36 36"><circle cx="18" cy="18" r="13" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="6"/><circle cx="18" cy="18" r="13" fill="none" stroke="currentColor" stroke-width="6" pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 18 18)"/></svg>`;
export const gridPic=n=>`<svg class="ci w" viewBox="0 0 66 22">${Array.from({length:22},(_,i)=>`<rect x="${(i>>1)*6+.5}" y="${i%2?13:3}" width="4" height="7" rx="1.2" fill="currentColor" fill-opacity="${i<n?1:.2}"/>`).join('')}</svg>`;
export const steps=(n,m)=>`<svg class="ci" viewBox="0 0 36 36">${Array.from({length:m},(_,i)=>`<rect x="${i*(36/m)+1.5}" y="${26-i*(20/(m-1||1))}" width="${36/m-3.5}" height="${8+i*(20/(m-1||1))}" rx="1.5" fill="currentColor" fill-opacity="${i<n?1:.2}"/>`).join('')}</svg>`;
export const chevrons=n=>`<svg class="ci w" viewBox="0 0 54 26">${[0,1,2].map(i=>`<path d="M${4+i*16} 3l11 10-11 10" fill="none" stroke="currentColor" stroke-width="5.5" stroke-opacity="${i<n?1:.2}"/>`).join('')}</svg>`;
export const NAMEC={kiraxo:'#1fd6c0',red_bull:'#3560ff',racing_bulls:'#b3c9ff',williams:'#3f8cff',aston_martin:'#00b58a',alpine:'#1fa9ff',ferrari:'#ff2a3f',haas:'#ff3355',audi:'#ff3b2f',cadillac:'#e4e9f2'};   // team colours bright enough for big letters on the dark home screen
