// Voices: the race engineer (team radio) and the TV commentator, from the clips in assets/audio/voice/<voice>/<id>.mp3
// (assets/audio/voice/script/manifest.json says which script, and so which voice folder, each id belongs to).
// The engineer goes through a radio filter with a squelch click; the commentator dips while the engineer talks.
// updateVoice() watches the race each frame and turns what happens into lines.
import{weatherCall,bestNow,isSlick}from'./conditions.js';
import{cfg,position}from'./state.js';
import{tod}from'./data/tracks.js';
import{order,canStart}from'./session.js';
import{gapTo,targetSpeed}from'./ai.js';
import{raceCommentary}from'./commentary.js';

const FOLDER={engineer_1:'ninja',engineer_2:'ninja',engineer_3:'ninja',engineer_4:'ninja',engineer_5:'ninja',engineer_positions:'ninja',commentator_1:'david',commentator_2:'david',commentator_3:'david',commentator_4:'david',commentator_names:'david'};
const where={};let ready=null;
export const voiceLog=[];   // what was played (debugging)
export const lineText={};
function init(){if(ready)return ready;
  // manifest._pending: ids written into the scripts but not recorded yet - never fetched (no 404s), so they stay silent;
  // take an id out of _pending once its clip is in the voice folder
  ready=(async()=>{try{const m=await fetch('assets/audio/voice/script/manifest.json').then(r=>r.json()),pend=new Set(m._pending||[]);
    for(const[k,ids]of Object.entries(m)){if(k[0]==='_')continue;for(const id of ids)if(!pend.has(id))where[id]=FOLDER[k];
      const tx=await fetch(`assets/audio/voice/script/${k}.txt`).then(r=>r.text()).catch(()=>'');
      const lines=tx.split(/\n\s*\n/).map(l=>l.trim().replace(/\s*\.\.\.$/,'')).filter(Boolean);
      lines.forEach((l,i)=>{const id=ids[i];if(!id)return;const n=id_num(id);
        lineText[id]=n?`P${n}.`:l.replace(/\bD R S\b/g,'DRS').replace(/\bV S C\b/g,'VSC').replace(/\b(P|Q) (one|two|three)\b/g,(_,l,w)=>l+{one:1,two:2,three:3}[w])})}}catch(e){}})();
  return ready}
const id_num=id=>(id.match(/^eng_P(\d+)$/)||[])[1];
// the radio panel (hud.js) listens: {text, ids, dur} while the engineer talks; radioLevel() = live loudness 0..1
const radioListeners=[];export const onRadio=f=>radioListeners.push(f);
let an=null,anBuf=null;export function radioLevel(){if(!an)return 0;an.getByteTimeDomainData(anBuf);let m=0;for(let i=0;i<anBuf.length;i+=4){const v=Math.abs(anBuf[i]-128);if(v>m)m=v}return m/128}

// ---- audio graph ----
let out=null,ctx=null,engBus=null,comBus=null,comDuck=null;
function audio(){
  if(ctx)return ctx;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;ctx=new AC();out=ctx.createGain();out.gain.value=cfg.mute?0:1;out.connect(ctx.destination);
  // engineer: band-limited, slightly driven radio
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=330;
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=3300;
  const pk=ctx.createBiquadFilter();pk.type='peaking';pk.frequency.value=1600;pk.gain.value=4;
  const sh=ctx.createWaveShaper(),cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;cv[i]=Math.tanh(2.2*x)/Math.tanh(2.2)}sh.curve=cv;
  engBus=ctx.createGain();engBus.connect(hp);hp.connect(lp);lp.connect(pk);pk.connect(sh);const eg=ctx.createGain();eg.gain.value=0.9;sh.connect(eg);eg.connect(out);an=ctx.createAnalyser();an.fftSize=512;anBuf=new Uint8Array(an.fftSize);eg.connect(an);
  comDuck=ctx.createGain();comBus=ctx.createGain();comBus.connect(comDuck);comDuck.connect(out);
  return ctx}
addEventListener('mute',()=>{if(out)out.gain.setTargetAtTime(cfg.mute?0:1,ctx.currentTime,.02)});   // all sound off (ui/sound.js)
// browsers only start audio after a click / key press
for(const ev of['pointerdown','keydown','touchstart'])addEventListener(ev,()=>{const c=audio();if(c&&c.state==='suspended')c.resume()},{passive:true});

const buf=new Map();
function load(id){if(buf.has(id))return buf.get(id);const f=where[id];if(!f)return Promise.resolve(null);
  const p=fetch(`assets/audio/voice/${f}/${id}.mp3`).then(r=>r.ok?r.arrayBuffer():null).then(a=>a&&audio()?ctx.decodeAudioData(a):null).catch(()=>null);buf.set(id,p);return p}
function squelch(at,vol){const n=ctx.sampleRate*0.05|0,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2)*0.5;const s=ctx.createBufferSource();s.buffer=b;const g=ctx.createGain();g.gain.value=vol;s.connect(g);g.connect(engBus);s.start(at)}

// ---- channels: one line at a time each; important lines wait, chatter is dropped when busy ----
const CH={eng:{busy:0,q:[]},com:{busy:0,q:[]}};
// say('eng', ['eng_posup_01','eng_P4'], 2): ids play back to back; prio 3 = must say, 2 = important, 1 = chatter
// one voice at a time across both: engineer and commentator never talk over each other (shared queue, engineer first)
const Q=[];let busyUntil=0,curR=null;
// once your car is out of the race the engineer only gives the retirement message (and 'wheel gone, stop the car');
// no more 'box', race instructions or flag calls to a driver who is out. The commentator carries on with the race.
const boxAfterOut=(ch,ids)=>ch==='eng'&&curR&&curR.player&&curR.player.dnf&&!ids.every(id=>/^eng_dnf_0[1345]$|^eng_dmg_08$/.test(id));
const anyBusy=()=>busyUntil>performance.now();
// still(): optional check run again just before a queued line plays (drops it if the moment has passed)
const told={};   // engineer line -> when it was last heard
export function say(ch,ids,prio=1,still=null){ids=ids.filter(Boolean);if(!ids.length||!cfg.voiceOn||boxAfterOut(ch,ids))return;const now=performance.now();
  if(ch==='eng'&&prio<3&&now-(told[ids[0]]??-1e9)<30000&&!/^eng_(P|flag)/.test(ids[0]))return;   // just said, by itself or as an answer
  // chatter is dropped when busy, except: the commentator's line that knows when its moment has passed (still) waits for a gap,
  // and so does the engineer's when it is only the commentator who is talking
  if(anyBusy()){if(prio<2&&(ch==='com'?!still||Q.some(q=>q.ch==='com'):cur.ch!=='com'||Q.some(q=>q.ch==='eng')))return;if(Q.length>=3){const lo=Math.min(...Q.map(q=>q.prio));if(prio<=lo)return;Q.splice(Q.findIndex(q=>q.prio===lo),1)}Q.push({ch,ids,prio,t:now,still});return}
  busyUntil=now+8000;play(ch,ids)}   // claimed before play() awaits anything, so a second line can't slip in
let cur={ch:null,src:[]},turn=0;   // who is talking now; a newer line takes the turn from one still loading
async function play(ch,ids,ask=null){const C=CH[ch],c=audio(),me=++turn;if(!c)return;cur={ch,src:[]};await init();if(me!==turn)return;C.busy=busyUntil=performance.now()+8000;
  const bs=(await Promise.all(ids.map(load))).filter(Boolean);if(me!==turn)return;
  voiceLog.push({ch,ids,ok:bs.length,t:+(performance.now()/1000).toFixed(1)});if(voiceLog.length>60)voiceLog.shift();const words=ch==='eng'?ids.map(i=>i[0]==='#'?i.slice(1):lineText[i]).filter(Boolean).join(' '):'';
  if(ch==='eng')for(const i of ids)told[i]=performance.now();
  if(!bs.length&&!ids.some(i=>i[0]==='#')){C.busy=busyUntil=0;next();return}
  if(c.state==='suspended')c.resume().catch(()=>{});   // don't wait: if the browser hasn't unlocked audio yet, the queue must still move on
  const vol=ch==='eng'?(cfg.vEng??0.9):(cfg.vCom??0.75);let t=c.currentTime+0.06;
  if(ch==='eng')squelch(t,0.25*vol),t+=0.06;
  for(const b of bs){const s=c.createBufferSource();s.buffer=b;const g=c.createGain();g.gain.value=vol*(ch==='eng'?1.25:1);s.connect(g);g.connect(ch==='eng'?engBus:comBus);s.start(t);cur.src.push(s);t+=b.duration+0.08}
  if(!bs.length)t+=1.6+words.length*0.045;   // not recorded: time to read it
  if(ch==='eng'){for(const f of radioListeners)f({text:words,ids,ask,dur:t-c.currentTime,start:performance.now()+60});squelch(t,0.2*vol);comDuck.gain.setTargetAtTime(0.4,c.currentTime,0.08);comDuck.gain.setTargetAtTime(1,t+0.1,0.25)}
  C.busy=busyUntil=performance.now()+(t-c.currentTime)*1000+350;setTimeout(next,(t-c.currentTime)*1000+380)}
function next(){const now=performance.now();if(anyBusy())return;for(let i=Q.length-1;i>=0;i--)if(Q[i].prio<3&&now-Q[i].t>(Q[i].prio>=2?9000:5000))Q.splice(i,1);
  if(!Q.length)return;busyUntil=now+8000;   // must-say lines (prio 3) never go stale
  Q.sort((a,b)=>b.prio-a.prio||(a.ch==='eng'?0:1)-(b.ch==='eng'?0:1)||a.t-b.t);let n=Q.shift();
  while(n&&((n.still&&!n.still())||boxAfterOut(n.ch,n.ids)))n=Q.shift();if(!n){busyUntil=0;return}play(n.ch,n.ids)}
// the line being spoken stops (a newer one makes it old news)
function hush(){turn++;for(const n of cur.src)try{n.stop()}catch(e){}cur={ch:null,src:[]};Q.length=0;busyUntil=0}
export function stopVoices(){turn++;Q.length=0;busyUntil=0;for(const C of Object.values(CH)){C.q=[];C.busy=0}if(ctx&&ctx.state==='running')ctx.suspend().then(()=>ctx.resume())}

// ---- what to say ----
const pick=(...a)=>a[Math.random()*a.length|0];
const rnd=(p,n)=>`${p}${String(1+(Math.random()*n|0)).padStart(2,'0')}`;
const nameId=c=>c&&c.code&&where['com_name_'+c.code]?'com_name_'+c.code:null;
let S=null;
const live=(R,c)=>c&&!c.dnf&&!c.gone;
function gaps(R,p){const T=R.track,v=Math.max(15,Math.hypot(p.vx,p.vy));let a=Infinity,b=Infinity;
  for(const o of R.cars){if(o===p||!live(R,o))continue;const d=gapTo(p,o,T);if(d>0)a=Math.min(a,d);else b=Math.min(b,-d)}return{ahead:a/v,behind:b/v}}
const slowCorner=(R,c)=>targetSpeed(R.track,c.idx,c.gr||1)<34;   // chicanes / slow corners (< ~120 km/h)
const cool=(k,s)=>{const n=performance.now();if((S.cd[k]||0)>n)return false;S.cd[k]=n+s*1000;return true};
function fresh(R){const p=R.player;return{gen:R.gen,state:R.state,cd:{},pos:position(p),posT:0,posSaid:position(p),lead:null,leadT:0,leadSaid:null,lap:p.lap,boost:false,
  fast:null,tyre:0,boxReq:false,inPit:false,boxSug:false,flat:[0,0,0,0],lost:[0,0,0,0],dmg:{...p.dmg},contact:{},dnf:new Set(),flag:null,flagEnding:false,off:false,surf:p.surf,done:false,spin:new Set(),intro:false,dsum:new Map(),
  inv:new Set(),dec:(R.decisions||[]).length,outs:new Set(),ph:null,low:false,shot:null,said:new Set(),asked:{},grid:position(p)}}

// weather on the radio: what the radar has coming (3, 2, 1 laps ahead), when it changes, and when to box for it
const TY={mid:'slick',inter:'inter',wet:'wet'};
// the radar's next change, n laps ahead (d exactly), and what we would do then
function forecast(R,p,n,d,late){
  const W=R.wx,nx=W.plan[0],inter=p.comp==='inter',rainT=inter||p.comp==='wet',go=weatherCall(R,p,0.015,d+(nx.rain<W.target?1:0.2)),nl=W.plan[1]&&!W.plan[1].rain;   // what we would do then
  const[a,b]=!nx.rain?['end',!rainT?'comeback':late?'late':n===3?'care':n===2?'dry_plan':'dry_ready']
        :nx.rain<W.target?['ease',late?'stay':go?'plan_'+TY[go]:inter?'cometo':'fornow']
        :[nx.rain>0.7?'heavy':'rain',late?'home':go?(n===1?'ready_':'plan_')+TY[go]:rainT?'right':nl?'short':'planstay'];
  return[`eng_wxf_${a}${n}`,'eng_wxt_'+b]}
const boxFor=(W,p,k)=>k==='mid'?'eng_rain_05':k==='wet'?(W.rain>0.1?'eng_wx_05':'eng_wx_06'):p.comp==='inter'||p.comp==='wet'?'eng_wx_07':W.rain>0.1?'eng_rain_03':W.plan[0]&&W.plan[0].rain?'eng_wx_08':'eng_wx_09';
function weatherRadio(R,p){const W=R.wx;if(!W||p.done||p.dnf)return;const st=S.wx||(S.wx={n:0,at:null,said:9,call:null}),nx=W.plan[0],lapsLeft=R.laps-p.prog/R.track.N,inter=p.comp==='inter',wet=p.comp==='wet',rainT=inter||wet;
  if(W.ev&&W.ev.n!==st.n){st.n=W.ev.n;const{from,to}=W.ev;
    if(!from&&to){say('eng',[to>0.7?'eng_wx_01':'eng_rain_02'],3);say('com',[R.track.info.id==='monza'?pick('com_rain_01','com_rain_02'):'com_rain_02'],2)}
    else if(!to){say('eng',['eng_rain_04'],3);say('com',['com_rain_04'],2)}
    else{say('eng',[to>from?'eng_wx_02':weatherCall(R,p,0.015,1)==='inter'?'eng_wx_03':'eng_wx_04'],3);if(to>from)say('com',['com_rain_03'],2)}}
  if(nx&&nx.at!==st.at){st.at=nx.at;st.said=9}
  if(nx&&R.raceT>12){const d=nx.at-(W.lead||0),n=Math.ceil(d),late=lapsLeft-d<3;
    if(n===4&&d>3.2&&!W.target&&st.said>4){st.said=4;say('eng',['eng_rain_01'],2)}
    else if(n>=1&&n<=3&&n<st.said){st.said=n;say('eng',forecast(R,p,n,d,late),2)}}
  // box now (again after a while if the driver stays out)
  const k=W.call;if(k!==st.call){st.call=k;st.t=0}
  if(k&&!p.boxReq&&!p.inPit&&!R.flag&&R.raceT>20&&performance.now()>(st.t||0)){st.t=performance.now()+75000;
    say('eng',[boxFor(W,p,k)],3,()=>R.wx.call===k&&!p.boxReq&&!p.inPit)}}

// ---- the formation lap: the commentator talks about what the camera shows (shots: formation.js), the engineer comes in on the player's car ----
const PRE={monza:'mz',bahrain:'ba',yas_marina:'ym',marina_bay:'mb',spa:'sp',mara_de_aris:'md',interlagos:'il',mexico:'mx',vegas:'lv'};
const WELCOME={monza:['com_mz_01'],bahrain:['com_ba_01','com_ba_02'],yas_marina:['com_ym_01','com_ym_02'],marina_bay:['com_mb_01','com_mb_02'],spa:['com_sp_01','com_sp_02'],mara_de_aris:['com_md_01','com_md_02'],interlagos:['com_il_01','com_il_02'],mexico:['com_mx_01','com_mx_02'],vegas:['com_lv_01','com_lv_02']};
const PLACE={monza:{t1:'com_mz_06',heli:'com_mz_07',parabolica:'com_mz_08'},bahrain:{t1:'com_ba_03',heli:'com_ba_04',arrive:'com_ba_05'},yas_marina:{hairpin:'com_ym_03',tail:'com_ym_04',drone:'com_ym_05'},
  marina_bay:{weave:'com_mb_03',ride:'com_mb_04',drone:'com_mb_05',tail:'com_mb_06'},spa:{source:'com_sp_03',drone:'com_sp_04',weave:'com_sp_05',pouhon:'com_sp_06',arrive:'com_sp_07'},
  mara_de_aris:{stands:'com_md_03',mosque:'com_md_04',clock:'com_md_05',weave:'com_md_06',drone:'com_md_07',arrive:'com_md_08'},
  interlagos:{drone:'com_il_03',ride:'com_il_04',lago:'com_il_05',pinheiro:'com_il_06',subida:'com_il_07',arrive:'com_il_08'},
  mexico:{moises:'com_mx_03',ride:'com_mx_04',eses:'com_mx_05',foro:'com_mx_06',mansell:'com_mx_07',arrive:'com_mx_08'},
  vegas:{koval:'com_lv_03',sphere:'com_lv_04',weave:'com_lv_05',fountains:'com_lv_06',chicane:'com_lv_07',arrive:'com_lv_08'}};
function formVoice(R,p){const F=R.form,s=F.shot;if(!s||s===S.shot)return;S.shot=s;const id=R.track.info.id,k=PRE[id],still=()=>R.form===F&&F.shot===s,wet=!!(R.wx&&R.wx.rain>.05);
  const 
    once=(ch,a)=>{const L=a.filter(x=>x&&!S.said.has(x));if(L.length){const x=pick(...L);S.said.add(x);say(ch,[x],2,still)}},com=(...a)=>once('com',a),eng=(...a)=>once('eng',a),place=(PLACE[id]||{})[s.id];
  const hello=()=>say('com',[pick(...(WELCOME[id]||['com_form_01']))],2);
  if(s.id==='air')return hello();   // over the whole circuit
  if(s.id==='grid'){if(F.shots[0].id!=='air')hello();return eng('eng_form_01')}
  if(s.id==='away'){const L=R.track.info.times||[],sky=`com_${k}_${wet?'rain':L.includes(tod.v)||R.track.info.gpTod?tod.v:L[0]||'day'}`;return com(where[sky]?sky:'com_form_01',id==='monza'&&!wet?'com_mz_05':null)}
  if(s.id==='box')return eng(p===R.cars[0]?'eng_form_10':'eng_form_08',R.cars.indexOf(p)>5?'eng_form_12':'eng_form_09');
  if(place){com(place);if(s.id==='arrive')eng('eng_form_07');return}
  if(s.who==='player')return eng(...(wet?['eng_form_05']:['eng_form_02','eng_form_03','eng_form_04','eng_form_06']));
  if(s.id==='weave')return com('com_form_03');
  if(s.id==='pitin')return com('com_form_07');
  if(s.id==='arrive'){com('com_form_08');return eng('eng_form_07')}
  if(s.id==='scin')return com('com_form_09','com_form_10','com_form_11');
  if(s.who==='sc')return com(F.wet?'com_form_06':'com_form_05');
  com(F.k<4?'com_form_01':null,wet?null:'com_form_04',R.cars.length===22?'com_form_02':null)}

// ---- what the engineer sees in the race: gaps, battery, the stop, flags and penalties. Chatter (1) waits for a quiet radio ----
const chat=(ids,s=22)=>{if(anyBusy()&&cur.ch!=='com'||!cool('chat',s))return false;say('eng',ids,1);return true};
function near(R,p){const T=R.track,v=Math.max(15,Math.hypot(p.vx,p.vy));let a=null,b=null,ga=1e9,gb=1e9;
  for(const o of R.cars){if(o===p||!live(R,o)||o.inPit)continue;const d=gapTo(p,o,T);if(d>0){if(d<ga){ga=d;a=o}}else if(-d<gb){gb=-d;b=o}}return{a,b,ga:ga/v,gb:gb/v}}
function raceRadio(R,p){if(p.done||p.dnf)return;const now=performance.now(),ph=p.pit?p.pit.phase:null;
  // the stop: what goes on the car, a penalty served first, a team-mate in the way, the way out
  if(ph!==S.ph){const was=S.ph;S.ph=ph;
    if(ph==='park'){S.served=(p.pen||0)>0;const n={soft:3,mid:4,hard:5,inter:6,wet:7}[p.nextComp];say('eng',S.served?['eng_pit_09']:[n?'eng_pit_0'+n:null,p.dmg&&p.dmg.fw>=.25?'eng_pit_08':null],2)}
    else if(ph==='pull'&&was==='box'){const t=p.pitDone?p.pitDone.t:0;S.slowStop=t>4.2;say('eng',[S.slowStop?'eng_pit_10':S.served?'eng_pen_08':'eng_pit_11'],2)}}
  if(ph==='in'&&Math.hypot(p.vx,p.vy)<1.5&&R.cars.some(o=>o!==p&&o.pit&&o.pit.boxU===p.pit.boxU&&(o.pit.phase==='box'||o.pit.phase==='park'))&&cool('stack',60))say('eng',['eng_pit_13'],2);
  // penalties and investigations
  for(const I of R.incidents||[])if(I.mine&&I.shown&&!I.done&&!S.inv.has(I)){S.inv.add(I);say('eng',['eng_pen_05'],2,()=>!I.done)}
  const D=R.decisions||[];for(;S.dec<D.length;S.dec++){const d=D[S.dec],left=R.laps-p.lap;
    if(d.c===p&&d.sec)say('eng',[/^OVERTAKING UNDER/.test(d.why)?'eng_pen_09':d.sec>=10?'eng_pen_02':'eng_pen_01',R.pits&&left>2&&!p.inPit?'eng_pen_03':'eng_pen_04'],3);
    else if(d.c===p&&d.kind==='none')say('eng',['eng_pen_06'],2);
    else if(d.o===p&&d.sec)say('eng',['eng_pen_07'],2)}
  // battery
  const er=p.er??1;if(p.erEmpty&&cool('empty',45))say('eng',[(p.erRate||0)>.02?'eng_batt_03':'eng_batt_02'],1);
  else if(er<.12&&!S.low&&!p.erEmpty){S.low=true;if(cool('low',90))say('eng',['eng_batt_01'],1)}
  if(S.low&&er>.6){S.low=false;if(!R.flag&&cool('back',90))say('eng',[pick('eng_batt_04','eng_ot_05')],1)}
  if(p.otTry&&!R.flag&&cool('otno',30))say('eng',['eng_ot_04'],1);
  if(p.pit||now<(S.gT||0))return;S.gT=now+400;
  // gaps, twice a second; the same car must still be there for a trend
  const G=near(R,p),car=G.a;
  if(R.flag){if((R.flag==='sc'||R.flag==='vsc')&&G.ga<.5&&R.raceT-(R.flagAt||0)>15&&cool('hold',60))say('eng',['eng_flag_09'],1);S.trend=null;return}
  if(S.ahead&&S.ahead!==car&&S.ahead.inPit&&live(R,S.ahead)&&S.aheadG<6&&cool('pitted',25))say('eng',['eng_race_12'],1);
  if(car&&S.outs.has(car)&&G.ga<4){S.outs.delete(car);if(cool('rejoin',40))say('eng',['eng_pit_12'],1)}
  for(const o of R.cars)if(o!==p){if(o.inPit)S.outs.add(o);else if(o!==car)S.outs.delete(o)}
  S.ahead=car;S.aheadG=G.ga;if(R.raceT<30)return;
  if(R.cars.some(c=>c.debrisT!=null&&R.raceT-c.debrisT<1.5)&&cool('debris',60))say('eng',['eng_flag_08'],1);
  if(G.gb<1&&!S.nb){S.nb=true;chat([pick('eng_race_01','eng_ot_07')])}else if(G.gb>1.8)S.nb=false;
  if(G.ga<1&&!S.na){S.na=true;chat([p.otAvail&&er>.2?pick('eng_ot_01','eng_ot_02'):'eng_race_02'])}else if(G.ga>1.8)S.na=false;
  if(!S.trend||S.trend.car!==car)S.trend={car,g:G.ga,t:now};
  else if(now-S.trend.t>15000){const d=G.ga-S.trend.g;S.trend={car,g:G.ga,t:now};
    if(G.ga>1.2&&G.ga<6&&d<-.5){if(cool('catch',60))chat(['eng_race_03'])}else if(G.ga>1.5&&G.ga<8&&d>.8){if(cool('away',90))chat(['eng_race_04'])}
    else if(position(p)===1&&G.gb>2){if(p.lap>0&&cool('leads',150))chat(['eng_race_07'])}
    else if(G.ga>7&&cool('clear',300))chat(['eng_race_05']);else if(G.gb>6&&cool('safe',400))chat(['eng_race_06']);
    else if(er>.3&&er<.55&&cool('save',150))chat(['eng_batt_05'])}}

// ---- the radio button: the driver asks, the engineer answers with what matters most now; press again for the next subject ----
// a subject: [name, urgent, what the driver says, the answer]; no answer = nothing to say about it now
function subjects(R,p){const W=R.wx,X=R.sess,q=p.q,L=[],add=(k,urgent,asks,...ids)=>{ids=ids.filter(i=>i&&where[i]);if(ids.length)L.push({k,urgent,ask:pick(...asks),ids})};
  const w=p.tw?Math.min(...p.tw):1,d=p.dmg||{},er=p.er??1,rainT=p.comp==='inter'||p.comp==='wet',id=PRE[R.track.info.id];
  if(R.form){add('check',0,['Radio check.'],'eng_form_01');add('heat',0,['How are the tyres?'],W&&W.rain>.05?'eng_form_05':'eng_form_03');add('gap',0,['Anything else?'],'eng_form_06');return L}
  if(p.pit&&p.pit.phase==='garage'){const pre=X.type==='prep',k=bestNow(W?W.line:0),bad=isSlick(p.comp)!==isSlick(k),nx=pre&&X.wx&&X.wx.plan[0],n=nx?Math.ceil(nx.at):9,rep=q.repair>R.raceT,P=q.best?order(R).indexOf(p)+1:0;
    if(rep)add('dmg',1,['How bad is the damage?'],'eng_gar_06');
    add('tyre',bad,['What tyre do we need?','Are these the right tyres?'],bad?isSlick(p.comp)?'eng_gar_08':'eng_gar_09':PICK[p.comp],bad&&!isSlick(k)?PICK[k]:null);
    if(pre){add('plan',0,['What is the plan?','How many stops?'],['eng_gar_15','eng_gar_16','eng_gar_17','eng_gar_18'][p.planStops]);if(nx&&nx.rain>0&&n<=3)add('wx',0,['Any rain coming?'],`eng_wxf_${nx.rain>.7?'heavy':'rain'}${Math.max(1,n)}`)}
    else{if(P)add('pos',0,['Where are we?'],'eng_P'+P,X.cut?P>X.cut?'eng_ses_09':P<=X.cut-4?'eng_ses_10':null:null);if(q.laps.length)add('now',0,['What now?'],X.flag?'eng_gar_07':'eng_gar_04')}
    if(!rep&&!bad&&!X.flag)add('ready',0,['Is the car ready?'],pre?'eng_gar_02':'eng_gar_01');
    if(id)add('track',0,['Any tips for this track?'],'eng_trk_'+id);return L}
  const Y=(R.ylw||[]).findIndex(v=>v>0);
  add('flag',1,['What is happening?'],R.flag==='red'?'eng_red_01':R.flag==='sc'?R.flagEnding?'eng_sc_02':'eng_sc_01':R.flag==='vsc'?R.flagEnding?'eng_vsc_02':'eng_vsc_01':Y>=0?['eng_flag_04','eng_flag_01','eng_flag_05'][Y]:null);
  add('dmg',1,['How bad is the damage?','Is the car okay?'],p.flat&&p.flat.some(Boolean)?'eng_tyre_06':d.fw>=.85?'eng_dmg_02':d.su>=.25?'eng_dmg_05':d.fw>=.25?'eng_dmg_01':d.rw>=.25?'eng_dmg_03':d.fl>=.25?'eng_dmg_04':null);
  if(!X&&p.pen)add('pen',1,['What about the penalty?'],R.pits&&R.laps-p.lap>2&&!p.inPit?'eng_pen_03':'eng_pen_04');
  if(W&&!X){const k=W.call,nx=W.plan[0],t=nx?nx.at-(W.lead||0):9,n=Math.ceil(t);
    if(k&&!p.boxReq&&!p.inPit)add('wx',1,['What tyre do we need?'],boxFor(W,p,k));else if(n>=1&&n<=3)add('wx',0,['What is the weather doing?','Any rain coming?'],...forecast(R,p,n,t,R.laps-p.prog/R.track.N-t<3));else if(W.rain>.05&&rainT)add('wx',0,['Are we on the right tyre?'],'eng_wxt_right')}
  if(X){const P=q.best?order(R).indexOf(p)+1:0,quali=X.type!=='practice'&&X.cut;
    if(P)add('pos',0,['Where are we?','What position is that?'],'eng_P'+P,quali?P>X.cut?'eng_ses_09':P<=X.cut-4?'eng_ses_10':null:null);
    add('run',0,['What is the plan?'],X.flag?'eng_ses_13':p.boxReq?'eng_ses_17':q.kind==='out'?'eng_ses_02':q.kind==='fast'?'eng_push_02':null);
    add('time',0,['How long is left?'],X.flag?null:X.left<=60?'eng_ses_12':X.left>270&&X.left<330?'eng_ses_11':null)}
  else{const G=near(R,p),P=position(p),left=R.laps-p.lap;
    add('pos',0,['Where are we?','What position am I in?'],'eng_P'+P,P===1?'eng_race_07':null);
    add('gap',0,['How far is the car ahead?'],P===1?null:G.ga<1?p.otAvail&&er>.2&&!R.flag?'eng_ot_01':'eng_race_02':G.ga<1.5?'eng_push_03':G.ga>7?'eng_race_05':null);
    add('back',0,['What about the car behind?'],G.gb<1?'eng_race_01':G.gb>4&&G.gb<1e6?'eng_race_06':null);
    add('laps',0,['How many laps to go?'],{5:'eng_race_09',3:'eng_race_10',2:'eng_race_11',1:'eng_push_06'}[left])}
  add('tyre',w<.3,['How are the tyres?','How do the tyres look?'],w<.3?'eng_tyre_03':w<.55?'eng_tyre_01':'eng_tyre_04');
  add('batt',0,['How is the battery?'],er>.95?'eng_drs_04':er<=.01?'eng_batt_02':er<.12?'eng_batt_01':(p.erRate||0)>.02?'eng_batt_03':er>.6?'eng_batt_04':'eng_batt_05');
  if(!X&&!R.flag&&p.lap>0)add('pace',0,['How is my pace?'],p.laps&&p.laps.length>1&&p.laps.at(-1)===p.best?'eng_race_13':'eng_push_01');
  if(id)add('track',0,['Any tips for this track?'],'eng_trk_'+id);
  return L}
// the button (main.js). The commentator stops for it; while the engineer is talking the question waits until he has finished
export function askRadio(R){const p=R&&R.player;if(!cfg.voiceOn||!S||S.gen!==R.gen||!p||p.dnf||p.done||!(R.state==='race'||R.form))return false;
  if(anyBusy()&&cur.ch!=='com'){if(performance.now()-(S.askT||-1e9)>1500)S.want=performance.now();return false}const L=subjects(R,p);if(!L.length)return false;
  const now=performance.now(),A=S.asked,late=s=>s.urgent&&now-(A[s.k]??-1e9)>45000,last=s=>Math.max(A[s.k]??-1,told[s.ids[0]]??-1);let s=L.find(late);if(!s)s=L.reduce((a,b)=>last(b)<last(a)?b:a);
  A[s.k]=S.askT=now;S.want=0;const c=audio(),me=++turn;for(const n of cur.src)try{n.stop()}catch(e){}
  cur={ch:'eng',src:[]};busyUntil=now+9000;if(c){if(c.state==='suspended')c.resume().catch(()=>{});squelch(c.currentTime+.02,.25*(cfg.vEng??.9))}
  for(const f of radioListeners)f({text:'',ids:s.ids,ask:s.ask,dur:0,start:now});
  setTimeout(()=>{if(me!==turn)return;if(!S||S.gen!==R.gen||p.dnf){busyUntil=0;next();return}play('eng',s.ids,s.ask)},1100);return true}

// ---- in the garage: a word when you arrive, about the tyres you pick, and when you leave (what the panel shows: ui/weekend.js) ----
const PICK={soft:'eng_gar_10',mid:'eng_gar_11',hard:'eng_gar_12',inter:'eng_gar_13',wet:'eng_gar_14'};
function garVoice(R,p){const X=R.sess,q=p.q,pre=X.type==='prep',now=performance.now();
  if(!p.pit||p.pit.phase!=='garage'){S.gar=null;return}
  const slick=isSlick(p.comp),bad=slick!==isSlick(bestNow(R.wx?R.wx.line:0))?slick?'eng_gar_08':'eng_gar_09':null,plan=pre?['eng_gar_15','eng_gar_16','eng_gar_17','eng_gar_18'][p.planStops]:null;
  let G=S.gar;if(!G){G=S.gar={t:now+1200,comp:p.comp,bad,go:false,over:!!X.flag,rep:q.repair>R.raceT,n:S.garN||0};S.garN=G.n+1;S.garL??=0}
  const speak=(...ids)=>{hush();for(const i of ids)delete told[i];say('eng',ids,2)};
  if(G.t&&now>=G.t){G.t=0;const L=q.laps||[],ran=L.length>S.garL,good=ran&&L.slice(S.garL).some(l=>!l.del&&l.t===q.best);S.garL=L.length;
    if(X.flag)G.over=false;   // said just below
    else if(G.rep)speak('eng_gar_06');else if(bad)speak(bad);
    else if(pre)speak('eng_gar_02',plan);else if(!canStart(R));else if(!G.n)speak('eng_gar_01');else speak(good?'eng_gar_03':ran?'eng_gar_04':'eng_ses_18')}
  if(G.t)return;
  if(p.go&&!G.go){G.go=true;return speak(pick('eng_gar_05','eng_ses_01'))}
  if(X.flag&&!G.over){G.over=true;if(!X.over&&!X.cut)return speak('eng_gar_07')}   // a cut: through or not comes next
  if(p.comp!==G.comp){G.comp=p.comp;G.pick=now+450}   // the choice has to stand still for a moment
  if(G.pick&&now>=G.pick){G.pick=0;G.bad=bad;return speak(PICK[p.comp],bad||(p.comp==='soft'&&plan==='eng_gar_15'?null:plan))}
  if(!p.go&&!G.pick&&bad&&bad!==G.bad)speak(bad);G.bad=bad}   // the weather has changed

// ---- practice and qualifying ----
function sessVoice(R,p){const X=R.sess,q=p.q;if(!q)return;garVoice(R,p);if(X.type==='prep')return;const L=q.laps,quali=X.type!=='practice',sp=Math.hypot(p.vx,p.vy),O=()=>order(R).indexOf(p)+1;
  const V=S.ses||(S.ses={kind:q.kind,n:L.length,left:X.left,late:false,del:false,flag:false,over:false,box:false});
  if(q.kind!==V.kind){V.kind=q.kind;V.late=false}
  if(q.kind==='out'&&!p.inPit){const f=(p.prog/R.track.N)%1;if(sp>20&&!V.out){V.out=true;say('eng',['eng_ses_02'],1)}if(f>.86&&f<.97&&!V.late){V.late=true;say('eng',['eng_ses_03'],2)}}else if(q.kind!=='out')V.out=false;
  if(q.del&&!V.del)say('eng',['eng_ses_06'],3);V.del=!!q.del;
  if(L.length>V.n){V.n=L.length;const l=L.at(-1);if(!l.del&&!X.flag){const P=O();say('eng',l.t===q.best?['eng_ses_04','eng_P'+P]:['eng_ses_05'],3);
    if(quali&&X.cut&&P>X.cut&&cool('drop',80))say('eng',['eng_ses_09'],2);else if(quali&&X.cut&&P<=X.cut-4&&l.t===q.best&&cool('safe',120))say('eng',['eng_ses_10'],2)}}
  if(q.best&&quali&&X.cut&&!X.flag&&O()>X.cut&&X.left>70&&cool('drop',80))say('eng',['eng_ses_09'],2);
  if(V.left>300&&X.left<=300&&X.len>330)say('eng',['eng_ses_11'],2);if(V.left>60&&X.left<=60&&X.left>0&&!p.inPit)say('eng',['eng_ses_12'],2);V.left=X.left;
  if(X.flag&&!V.flag&&!p.inPit)say('eng',['eng_ses_13'],3);V.flag=X.flag;
  if(p.boxReq&&!V.box&&!X.flag)say('eng',['eng_ses_17'],2);V.box=!!p.boxReq;
  if(X.over&&!V.over){V.over=true;if(quali&&X.cut)say('eng',[q.best&&O()<=X.cut?/1$/.test(X.id)?'eng_ses_14':'eng_ses_15':'eng_ses_16'],3)}
  if(p.inPit||X.flag||sp<15)return;const T=R.track;
  for(const o of R.cars){if(o===p||o.inPit||o.gone||o.ghost||!o.q)continue;const g=gapTo(p,o,T);
    if(q.kind==='fast'&&g>0&&g/sp<2.5&&!o.q.clean&&cool('traffic',100))say('eng',['eng_ses_07'],2);
    if(q.kind!=='fast'&&g<0&&o.q.clean&&-g/Math.max(20,Math.hypot(o.vx,o.vy))<3&&cool('letby',30))say('eng',['eng_ses_08'],2)}}

export function updateVoice(R,dt,paused){
  if(!R||!R.player||R.state==='idle'){S=null;return}
  init();if(!S||S.gen!==R.gen){S=fresh(R);hush();for(const C of Object.values(CH)){C.q=[];C.busy=0}}
  if(paused)return;
  curR=R;const p=R.player,now=performance.now();
  if(S.want&&!anyBusy()&&!Q.length){const t=S.want;S.want=0;if(now-t<9000)askRadio(R)}
  if(R.sess)return sessVoice(R,p);
  if(R.form)return formVoice(R,p);
  // red flag: the field back on the grid for a standing restart
  if(R.state==='count'&&R.restart&&!S.redGrid){S.redGrid=true;say('eng',['eng_red_02'],2);say('com',['com_red_02'],2)}
  // lights out
  if(S.state==='count'&&R.state==='race')say('com',['com_start_01'],3);   // always: 'and it's lights out, and away we go!'
  if(R.state==='race'&&R.raceT>9&&R.raceT<9+dt*1.5&&!R.flag&&cool('getaway',20))say('com',[S.bigStart?'com_start_03':R.cars.reduce((a,c)=>c.prog>a.prog?c:a)===R.cars[0]?pick('com_start_02','com_start_04'):'com_start_04'],1,()=>R.raceT<15);
  if(R.state==='race'&&R.raceT>6&&!S.away){S.away=true;if(position(p)<S.grid&&!R.restart&&!R.flag)say('eng',['eng_form_11'],1)}
  S.state=R.state;if(R.state!=='race'&&R.state!=='end')return;
  // player position (settled for a second before it's called)
  const pos=position(p);if(pos!==S.pos){S.pos=pos;S.posT=now}
  if(!p.done&&!p.dnf&&!R.flag&&pos!==S.posSaid&&now-S.posT>1000&&R.raceT>6){
    if(pos<S.posSaid&&cool('posup',7)){const G=gaps(R,p),opts=['eng_posup_01','eng_posup_03','eng_posup_04'];
      if(G.behind>0.7&&G.behind<1.5)opts.push('eng_posup_02');if(G.ahead>1.6&&G.ahead<2.6)opts.push('eng_posup_05');
      const want=pos;say('eng',[pick(...opts),Math.random()<0.5?'eng_P'+pos:null],2,()=>position(p)===want);if(Math.random()<0.8&&cool('ovtc',14))say('com',[pick('com_ovt_01','com_ovt_02','com_ovt_03')],1,()=>position(p)<=want)}
    else if(pos>S.posSaid&&cool('posdn',9)){const want=pos;say('eng',[rnd('eng_posdn_',3)],1,()=>position(p)>=want)}
    S.posSaid=pos}
  // the lead changes hands
  const lead=R.cars.filter(c=>!c.dnf).reduce((a,c)=>c.prog>a.prog?c:a,R.cars[0]);if(lead!==S.lead){S.lead=lead;S.leadT=now}
  if(S.leadSaid===null)S.leadSaid=lead;
  if(lead!==S.leadSaid&&now-S.leadT>1500&&R.raceT>8&&!R.cars.some(c=>c.done)){S.leadSaid=lead;if(cool('lead',12))say('com',[nameId(lead),'com_t_lead'],2,()=>R.cars.filter(c=>!c.dnf).reduce((a,c)=>c.prog>a.prog?c:a,R.cars[0])===lead)}
  // laps
  if(p.lap!==S.lap){S.lap=p.lap;
    const left=R.laps-p.lap,togo={5:'eng_race_09',3:'eng_race_10',2:'eng_race_11'}[left],id=R.track.info.id,tip=PRE[id],quick=p.lap>2&&p.laps&&p.laps.at(-1)===p.best;
    if(p.done||R.flag);
    else if(p.lap===1&&tip&&left>2&&!S.asked.track)say('eng',['eng_trk_'+tip],2);
    else if(R.laps>=6&&p.lap===Math.round(R.laps/2))say('eng',['eng_race_08'],1);
    else if(togo&&R.laps>left+1)say('eng',[togo],2);
    else if(quick&&cool('pace',120))say('eng',['eng_race_13'],1);
    if(R.laps>1&&p.lap===R.laps-1&&!p.done){say('eng',['eng_push_06'],2);say('com',[pick('com_fin_03','com_fin_05')],2)}
    else if(p.lap>0&&!p.done&&!R.flag&&Math.random()<0.5&&cool('push',40)){const G=gaps(R,p);
      say('eng',[G.ahead>0.9&&G.ahead<1.6?'eng_push_03':pick('eng_push_01','eng_push_02')],1)}}
  // overtake mode (within a second of the car ahead)
  if(p.boost&&!S.boost&&R.raceT>25&&!R.flag&&!p.done&&!p.dnf&&Math.hypot(p.vx,p.vy)>50&&gaps(R,p).ahead<1.05&&cool('boost',60))say('eng',[p.boostMode==='ot'?pick('eng_ot_02','eng_ot_03'):p.otAvail?'eng_drs_03':'eng_ot_06'],1);
  S.boost=!!p.boost;
  // fastest lap of the race
  const fl=R.cars.reduce((m,c)=>c.best!=null&&(!m||c.best<m.best)?c:m,null);
  if(fl&&fl.laps&&fl.laps.length>=1&&S.fast&&(fl!==S.fast.c||fl.best<S.fast.t-1e-6)&&cool('fl',20)){
    if(fl===p)say('eng',['eng_fl_01'],2),say('com',['com_fl_01'],1,()=>true);else say('com',[nameId(fl),'com_t_fl'],1,()=>true)}
  if(fl)S.fast={c:fl,t:fl.best};
  // pit stops: confirm the call, limiter on at the entry, 'good stop' on the way out; suggest one when the tyres go
  if(p.boxReq&&!S.boxReq&&!p.dnf&&!p.done)say('eng',['eng_box_03'],2);else if(!p.boxReq&&S.boxReq&&!p.pit&&!p.inPit&&!p.dnf&&!p.done)say('eng',['eng_pit_02'],2);S.boxReq=!!p.boxReq;
  if(p.inPit&&!S.inPit){say('eng',[pick('eng_box_06','eng_pit_01')],2);say('com',['com_pit_01'],1,()=>!!p.inPit)}
  if(!p.inPit&&S.inPit&&p.stops&&!S.slowStop)say('eng',['eng_box_07'],2);S.inPit=!!p.inPit;
  if(R.pits&&!p.boxReq&&!p.inPit&&!S.boxSug&&p.tw&&Math.min(...p.tw)<0.3&&R.laps-p.lap>=1&&!p.done&&!p.dnf){S.boxSug=true;say('eng',[pick('eng_box_04','eng_tyre_03')],2)}
  if(p.stops&&p.tw&&Math.min(...p.tw)>0.9){S.boxSug=false;S.tyre=0}   // fresh tyres: the tyre calls can come again
  weatherRadio(R,p);raceRadio(R,p);
  if(anyBusy()){S.busyAt=now;if(cur.ch==='com')S.comAt=now}
  raceCommentary(R,p,{S,say,has:id=>!!where[id],name:nameId,cool,now,silence:(now-(S.busyAt||0))/1000,comIdle:(now-(S.comAt||0))/1000});
  // tyres
  if(p.tw){const w=Math.min(...p.tw);if(w<0.4&&S.tyre<1){S.tyre=1;say('eng',[p.tw[0]<=w?pick('eng_tyre_01','eng_tyre_02'):'eng_tyre_01'],2)}else if(w<0.15&&S.tyre<2){S.tyre=2;say('eng',['eng_tyre_03'],2)}}
  if((p.scuff||0)-(S.scuff||0)>.04&&!p.done&&!p.dnf&&!R.flag&&cool('scuff',90)){S.scuff=p.scuff;say('eng',['eng_wxt_care'],2)}   // kerbs, grass and gravel took another 4 % off the tyres
  if(p.flat)for(let i=0;i<4;i++){
    if(p.lost[i]&&!S.lost[i]){S.lost[i]=1;S.flat[i]=1;say('com',['com_crash_03'],3);say('eng',['eng_dmg_08'],3);if(p.dnf)S.dnf.add(p)}   // a wheel off is the end: these two lines say it
    else if(p.flat[i]&&!S.flat[i]){S.flat[i]=1;say('com',['com_crash_05'],3);say('eng',[pick('eng_tyre_05','eng_tyre_06')],2)}}
  // damage to the player's car
  if(p.dmg){const d=p.dmg,o=S.dmg;
    const newPart=(d.fw>=0.25&&o.fw<0.25)||(d.rw>=0.25&&o.rw<0.25)||(d.fl>=0.25&&o.fl<0.25)||(d.su>=0.25&&o.su<0.25);
    // the broadcaster first: 'contact' only when it was another car; a solo hit on the barrier is 'in the wall'
    if(newPart){const withCar=p.contactT&&now-p.contactT<600;
      if(withCar&&cool('contact',8))say('com',[(p.contactImp||0)>12?'com_crash_02':'com_crash_01'],3);
      else if(!withCar&&(p.lastWallImp||0)>9&&cool('wall',8))say('com',['com_crash_02'],3)}
    if(p.dnf);   // race over: the retirement call replaces the damage report
    else if(d.fw>=0.25&&o.fw<0.25)say('eng',[d.fw>=0.85?'eng_dmg_02':'eng_dmg_01'],2);
    else if(d.rw>=0.25&&o.rw<0.25)say('eng',['eng_dmg_03'],2);
    else if(d.fl>=0.25&&o.fl<0.25)say('eng',['eng_dmg_04'],2);
    else if(d.su>=0.25&&o.su<0.25)say('eng',['eng_dmg_05'],2);
    S.dmg={...d}}
  // contacts, crashes and spins anywhere on track
  for(const c of R.cars){
    if(c.contactT&&c.contactT!==S.contact[c.code]){const first=S.contact[c.code]==null;S.contact[c.code]=c.contactT;
      const imp=c.contactImp||0;if(R.raceT<9&&imp>6)S.bigStart=true;
      if((!first||R.raceT>2)&&imp>4){if(cool('contact',12))say('com',['com_crash_01'],1);
        if(c===p&&imp>7&&!(p.dmg&&(p.dmg.fw>=0.25||p.dmg.rw>=0.25||p.dmg.fl>=0.25||p.dmg.su>=0.25))&&cool('dmgok',25))setTimeout(()=>say('eng',[pick('eng_dmg_07','eng_dmg_06')],1),900)}}
    const ds=c.dmg?c.dmg.fw+c.dmg.rw+c.dmg.fl+c.dmg.su:0,was=S.dsum.get(c)||0;S.dsum.set(c,ds);
    if(ds-was>=0.9&&cool('bigcrash',10))say('com',['com_crash_02'],2);
    if(Math.abs(c.spin||0)>1.4&&!S.spin.has(c)){S.spin.add(c);if(cool('spin',14))say('com',c===p?['com_crash_04']:[nameId(c),'com_t_spin'],1)}
    if(Math.abs(c.spin||0)<0.2)S.spin.delete(c);
    if(c.dnf&&!S.dnf.has(c)){S.dnf.add(c);if(c===p){say('com',['com_crash_06'],3);say('eng',[pick('eng_dnf_01','eng_dnf_03','eng_dnf_05')],2)}else say('com',[nameId(c),'com_t_out'],2)}}
  // off the road / track limits (player)
  if(p.surf==='s'&&S.surf!=='s'&&Math.hypot(p.vx,p.vy)>20&&slowCorner(R,p)&&cool('gravel',30))say('com',['com_off_01'],1);
  if(p.tlNew){say('eng',[p.tlNew>=3?'eng_flag_03':p.tlNew===1?'eng_flag_07':'eng_flag_02'],2);p.tlNew=0}   // track limits warnings (penalties.js)
  // local yellows, and the all-clear once they are gone
  {const Y=R.ylw||[0,0,0],was=S.ylw||(S.ylw=[0,0,0]);if(!p.done&&!p.dnf&&!R.flag){for(let k=0;k<3;k++)if(Y[k]>0&&!was[k]&&cool('ylw'+k,45)){S.warned=true;say('eng',[['eng_flag_04','eng_flag_01','eng_flag_05'][k]],2,()=>R.ylw[k]>0)}
      if(S.warned&&!Y.some(v=>v>0)){S.warned=false;say('eng',['eng_flag_06'],1)}}else S.warned=false;for(let k=0;k<3;k++)was[k]=Y[k]>0}
  S.surf=p.surf;S.off=p.off;
  // race control
  if(R.flag!==S.flag){R.flagAt=R.raceT;for(let i=Q.length-1;i>=0;i--)if(Q[i].prio<2)Q.splice(i,1);   // a flag outranks chatter still waiting (e.g. 'clean getaway')
    if(R.flag==='vsc'){say('eng',['eng_vsc_01'],3);say('com',['com_vsc_01'],2)}
    else if(R.flag==='sc'){say('eng',['eng_sc_01'],3);say('com',['com_sc_01'],2)}
    else if(R.flag==='red'){say('eng',['eng_red_01'],3);say('com',['com_red_01'],3)}
    // after a red flag the race goes back to the grid (standing restart, below): no 'green flag, go' there
    else if(!R.flag&&S.flag&&S.flag!=='red'){say('eng',['eng_sc_03'],3);if(S.flag==='sc')say('com',['com_sc_02'],2)}
    S.flag=R.flag;S.flagEnding=false}
  if(R.flag&&R.flagEnding&&!S.flagEnding){S.flagEnding=true;say('eng',[R.flag==='vsc'?'eng_vsc_02':'eng_sc_02'],2)}
  // the finish
  if(p.done&&!S.done){S.done=true;const P=position(p),N=R.cars.length;
    if(P===1){say('eng',[pick('eng_win_01','eng_win_02','eng_win_03')],3);say('com',[pick('com_fin_01','com_fin_02')],3)}
    else if(P<=3){say('eng',[P===2?'eng_pod_01':'eng_pod_02'],3);say('com',['com_fin_04'],2)}
    else say('eng',[pick('eng_fin_02',P>N/2?'eng_fin_03':'eng_fin_01'),'eng_P'+P],3)}
  const winner=R.cars.find(c=>c.done&&c.finT!=null&&R.cars.every(o=>!o.done||o.finT>=c.finT));
  if(p.done&&winner&&winner!==p&&!S.winSaid){S.winSaid=true;say('com',[nameId(winner),'com_t_win'],2)}
}
