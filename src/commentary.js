// The commentator during the race: he watches every car (passes, stops, close fights, tyres) and fills the quiet moments.
// Nothing here is urgent: a line waits a few seconds for a gap and is dropped once its moment has passed (voice.js: say).
// com_pass_*: a pass with the driver's name, recorded as one sentence.
import{gapTo}from'./ai.js';
// recorded lines about a place, said as the player drives through it: [sample, line]
const ALONG={monza:[[122,'com_mz_06'],[840,'com_mz_07'],[1030,'com_mz_04']],bahrain:[[40,'com_ba_03'],[535,'com_ba_04']],yas_marina:[[277,'com_ym_03'],[722,'com_ym_04'],[895,'com_ym_05']],
  marina_bay:[[262,'com_mb_03'],[478,'com_mb_06'],[572,'com_mb_04']],spa:[[62,'com_sp_03'],[200,'com_sp_04'],[330,'com_sp_05'],[750,'com_sp_06']],mara_de_aris:[[36,'com_md_03'],[164,'com_md_04'],[231,'com_md_05'],[412,'com_md_06'],[503,'com_md_07']],
  interlagos:[[44,'com_il_03'],[120,'com_il_04'],[258,'com_il_05'],[490,'com_il_06'],[705,'com_il_07']],mexico:[[214,'com_mx_03'],[290,'com_mx_04'],[495,'com_mx_05'],[716,'com_mx_06'],[796,'com_mx_07']],vegas:[[186,'com_lv_03'],[318,'com_lv_04'],[690,'com_lv_05'],[862,'com_lv_06'],[990,'com_lv_07']]};
const any=a=>a[Math.random()*a.length|0];
export function raceCommentary(R,p,X){
  const{S,say,has,name,cool,now,silence,comIdle}=X,M=S.com||(S.com={t:0,first:new Map(),order:new Set(),pit:new Map(),inPit:new Set(),near:new Map(),used:new Set(),last:null,best:new Map(),at:new Map()});
  if(now-M.t<400)return;M.t=now;M.grid??=new Map(R.cars.slice().sort((a,b)=>b.prog-a.prog).map((c,i)=>[c,i+1]));
  const run=R.cars.filter(c=>!c.dnf&&!c.gone),L=run.slice().sort((a,b)=>b.prog-a.prog),P=new Map(L.map((c,i)=>[c,i+1])),T=R.track,N=T.N,me=P.get(p)||99;
  const nearMe=c=>Math.abs(P.get(c)-me)<=3,shown=c=>P.get(c)<=10||nearMe(c),sp=c=>Math.max(15,Math.hypot(c.vx,c.vy)),called=(c,tail,line)=>{const n=name(c);return n&&has(tail)?[n,tail]:line&&has(line)?[line]:null};
  // one line out of several: one not heard yet in this race before any other, and never the last one again
  const pickNew=a=>{a=a.filter(x=>x&&has(x)&&now-(M.at.get(x)??-1e9)>150000);const f=a.filter(x=>!M.used.has(x)),q=f.length?f:a.filter(x=>x!==M.last);if(!q.length)return null;const x=any(q);M.used.add(x);M.at.set(x,now);M.last=x;return x};
  const live=R.state==='race'&&R.raceT>14&&!R.flag&&!R.cars.some(c=>c.done);

  // ---- stops of the others ----
  for(const c of run){if(c===p)continue;const was=M.inPit.has(c);if(c.inPit&&!was){M.inPit.add(c);M.pit.set(c,now);for(const k of[...M.order])if(k.split(' ').includes(c.code))M.order.delete(k);if(live&&shown(c)&&has('com_t_pit')&&cool('cpit',16)){const a=called(c,'com_t_pit');if(a)say('com',a,1,()=>!!c.inPit)}}
    else if(!c.inPit&&was){M.inPit.delete(c);M.pit.set(c,now);if(live&&shown(c)&&cool('cout',30)){const a=called(c,'com_t_fresh');if(a)say('com',a,1,()=>!c.dnf)}}}

  // ---- who has passed whom: only neighbours on the road, and only once it has held for a second ----
  for(let i=0;i<L.length-1;i++){const a=L[i],b=L[i+1],ab=a.code+' '+b.code,ba=b.code+' '+a.code;
    if(a.inPit||b.inPit){M.first.delete(ab);continue}
    if(!M.order.has(ba)){M.order.add(ab);M.first.delete(ab);continue}
    const t=M.first.get(ab);if(t==null){M.first.set(ab,now);continue}if(now-t<1000)continue;
    M.order.delete(ba);M.order.add(ab);M.first.delete(ab);
    const fair=now-(M.pit.get(a)??-1e9)>25000&&now-(M.pit.get(b)??-1e9)>25000&&sp(b)>18&&gapTo(b,a,T)/sp(b)<1.5;
    if(!live||!fair||i===0||a===p||!shown(a)||!cool('cpass',b===p?6:13))continue;   // the lead and the player's own passes are called in voice.js
    const w='com_pass_'+a.code,q=has(w)?[w]:called(a,'com_t_pass',pickNew(['com_ovt_03','com_ovt_01']));if(q)say('com',q,1,()=>!a.dnf&&a.prog>b.prog)}
  if(!live||p.done)return;

  // ---- close fights: the front of the race, and the ones round the player ----
  let fight=null;for(let i=0;i<L.length-1;i++){const a=L[i],b=L[i+1],k=b.code+' '+a.code,g=gapTo(b,a,T)/sp(b);
    if(a.inPit||b.inPit||g<0||g>.75){M.near.delete(k);continue}if(!M.near.has(k))M.near.set(k,now);const s=(now-M.near.get(k))/1000;
    if(s>4&&(i<4||Math.abs(i+1-me)<=1||Math.abs(i+2-me)<=1)&&(!fight||Math.abs(i+1-me)<Math.abs(P.get(fight.a)-me)))fight={a,b,s}}
  if(fight&&comIdle>9&&silence>1.5&&cool('cfight',26)){const{a,b,s}=fight,o=[];
    for(const[c,t]of[[b,'com_t_chase'],[a,'com_t_press']]){const q=called(c,t);if(q)o.push(q)}
    const l=pickNew(['com_ovt_05','com_rc_close1','com_rc_close2','com_rc_close3','com_rc_close4','com_rc_close5',s>70?'com_rc_long':null]);if(l)o.push([l],[l]);
    if(o.length)return say('com',any(o),1,()=>!a.dnf&&!b.dnf&&!a.inPit&&!b.inPit&&gapTo(b,a,T)>0)}

  // ---- the quiet moments ----
  if(silence<4||comIdle<15)return;
  const at=p.idx,pl=(ALONG[T.info.id]||[]).find(([u,l])=>!M.used.has(l)&&has(l)&&((at-u)%N+N)%N<12);
  if(pl&&!p.inPit&&Math.hypot(p.vx,p.vy)>25){M.used.add(pl[1]);return say('com',[pl[1]],1)}
  if(silence<7||comIdle<22||!cool('cfill',20))return;
  const o=[],add=(id,w=1)=>{if(id&&has(id)&&!M.used.has(id))for(let i=0;i<w;i++)o.push([id])},tail=(c,t)=>{const k=t+c.code;if(M.used.has(k))return;const q=called(c,t);if(q){q.key=k;o.push(q)}};
  const gap=(i,j)=>L[i]&&L[j]?gapTo(L[j],L[i],T)/sp(L[j]):99,lap=L[0].lap,left=R.laps-lap,w=c=>c.tw?Math.min(...c.tw):1;
  for(const c of run){const g=M.grid.get(c)||0;if(!c.inPit&&shown(c)&&g-P.get(c)>=4)tail(c,'com_t_up')}
  if(gap(0,1)>3)tail(L[0],'com_t_away'),add('com_rc_space');else if(gap(0,1)<1.2)add('com_rc_front',2);else tail(L[0],'com_t_leads');
  if(gap(0,2)<5)add('com_rc_top3');
  for(let i=1;i<Math.min(L.length,8);i++){const g=gap(i-1,i),k=L[i].code+L[i-1].code,b=M.best.get(k);if(b!=null&&g<3&&b-g>.5)tail(L[i],'com_t_close');M.best.set(k,g)}
  if(lap>=1)add('com_rc_mid1'),add('com_rc_mid2');if(L.length>14&&gap(7,13)<9)add('com_rc_mid3');
  const worn=L.slice(0,10).find(c=>!c.inPit&&w(c)<.35);if(worn){tail(worn,'com_t_worn');add('com_rc_tyre3')}if(w(p)<.25||L[0]&&w(L[0])<.25)add('com_tyre_01',2);
  if(R.pits&&left>1&&R.laps>3&&lap>=1&&!M.pit.size)add('com_rc_tyre1',2);if(M.pit.size&&left>1)add('com_rc_tyre2'),add('com_rc_tyre4');
  if(lap===1)add('com_rc_lap1',2);if(R.laps>5&&lap===R.laps>>1)add('com_rc_half',3);if(R.laps>4&&left===2)add('com_rc_few',3);
  if(R.wx&&R.wx.rain>.05)add('com_rc_wet1',3),add('com_rc_wet2',3);
  if(!fight)add('com_rc_calm1');add('com_rc_calm2');add('com_rc_calm3');add('com_rc_calm4');add('com_rc_calm6');add('com_rc_calm7');add('com_rc_calm8');if(left<=2)add('com_rc_calm5',2);if(R.wk&&R.wk.sprint)add('com_rc_sprint',3);
  if(!o.length)return;const q=any(o);M.used.add(q.key||q[0]);say('com',q,1)}
