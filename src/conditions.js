// Weather during a race: rain, how wet the road is, what is coming, and which tyre suits it. No three.js here (the look is
// weather.js). R.wx: rain 0 dry .. 0.4 light .. 1 heavy; wet = the road, line = the racing line (dries first), both
// 0 dry .. 0.5 light rain .. 1 soaked; plan = [{at: leader's laps, rain}] still to come.
import{compoundGrip}from'./physics.js';
export const WEATHER={dry:'Dry',light:'Light rain',heavy:'Heavy rain',mixed:'Changeable'};
export const LIGHT=0.4,LONG=30;          // the weather only changes in races of LONG % of the distance or more
const LINE_DRY=0.0026,ROAD_DRY=0.0010;   // drying per second: soaked to slicks in ~5 minutes of no rain
export const isSlick=k=>k!=='inter'&&k!=='wet';
const wetFor=rain=>rain<LIGHT?rain/LIGHT*0.5:0.5+(rain-LIGHT)/(1-LIGHT)*0.5;   // where the road settles under steady rain
export const visWet=w=>w<0.5?w*1.44:0.72+(w-0.5)*0.56;   // road wetness -> how it looks

export function resetWeather(R,mode='dry',pct=5){
  const r=Math.random,L=R.laps,long=pct>=LONG&&L>=10,from=(a,b)=>Math.max(4,L*(a+(b-a)*r())),plan=[];let rain;
  if(mode==='mixed')rain=(q=>q<0.45?0:q<0.75?LIGHT:1)(r());else rain=mode==='heavy'?1:mode==='light'?LIGHT:0;
  if(long){let at,now=rain;const add=(t,v)=>{at=t;now=v;plan.push({at,rain:v})},later=(a,b)=>at+Math.max(3.5,L*(a+(b-a)*r()));
    if(mode==='mixed'&&!now){add(from(0.2,0.4),r()<0.6?LIGHT:1);if(now===1)add(later(0.12,0.2),LIGHT);add(later(0.12,0.25),0)}
    else if(now&&(mode==='mixed'||r()<0.85)){if(now===1){add(from(0.18,0.32),LIGHT);add(later(0.1,0.2),0)}else add(from(0.25,0.5),0)}   // a wet start usually dries out, not always
    while(plan.length&&plan[plan.length-1].at>L-1.5)plan.pop()}
  const w=wetFor(rain);R.wx={mode,rain,target:rain,wet:w,line:w,cloud:rain?1:0,plan,n:0,call:null,callT:0,start:rain}}

const leadLaps=R=>{let m=0;for(const c of R.cars)if(!c.dnf&&!c.gone)m=Math.max(m,c.prog);return m/R.track.N};
export function stepWeather(R,dt){const W=R.wx;if(!W)return;const lead=W.lead=leadLaps(R),nx=W.plan[0];
  if(nx&&lead>=nx.at){W.plan.shift();W.ev={from:W.target,to:nx.rain,n:++W.n};W.target=nx.rain}
  const go=(a,b,up,dn=up)=>a+Math.max(-dn*dt,Math.min(up*dt,b-a));
  W.rain=go(W.rain,W.target,1/25);
  const next=W.plan[0];W.cloud=go(W.cloud,W.target>0||W.rain>0.05||(next&&next.rain>0&&next.at-lead<1.5)?1:0,1/70,1/120);   // clouds build before the rain
  const to=wetFor(W.rain),up=0.003+0.006*W.rain;W.line=go(W.line,to,up,LINE_DRY);W.wet=Math.max(W.line,go(W.wet,to,up,ROAD_DRY));
  const p=R.player;W.callT-=dt;if(p&&W.callT<=0){W.callT=1;W.call=p.done||p.dnf||p.pit?null:weatherCall(R,p)}}

// how wet the road is under a car: the dry line is about a car and a half wide
export function wetAt(R,c){const W=R.wx;if(!W||W.wet<=0)return 0;const o=R.track.line?c.s-R.track.line.off[c.idx]:0;return W.wet-(W.wet-W.line)*Math.exp(-o*o/5.8)}
// the racing line k laps from now, as the weather radar has it
function lineIn(R,k){const W=R.wx,lap=85;let w=W.line,t=0,rain=W.target,lead=W.lead||0;
  for(const e of[...W.plan,{at:Infinity}]){const until=Math.min(k,e.at-lead);if(until>t){const to=wetFor(rain),s=(until-t)*lap;w=to>w?Math.min(to,w+(0.003+0.006*rain)*s):Math.max(to,w-LINE_DRY*s);t=until}if(t>=k)break;rain=e.rain}
  return w}
const SEC=38,STOP=23;   // lap time per unit of grip at Monza, and what a stop costs (s)
const KINDS=['mid','inter','wet'],kind=k=>isSlick(k)?'mid':k;
const left=(R,c)=>R.laps-c.prog/R.track.N;
// time a tyre loses to the best possible over the next laps
function stint(R,k,laps){let s=0;const n=Math.max(1,Math.ceil(laps));for(let i=0;i<n;i++)s+=compoundGrip(k,lineIn(R,i+0.5))*SEC*Math.min(1,laps-i);return s}
// what k gains on me over the next laps, up to where a third kind would be the one to have (both would stop again there)
function gainOver(R,k,me,laps,from){let s=0;const o=KINDS.find(q=>q!==k&&q!==me);for(let i=0;i<Math.ceil(laps);i++){const w=lineIn(R,from+i+0.5),a=compoundGrip(k,w),b=compoundGrip(me,w);
  if(i&&compoundGrip(o,w)>Math.max(a,b)+0.04)break;s+=(a-b)*SEC*Math.min(1,laps-i)}return s}
// the kind of tyre to fit at a stop now: 'mid' (= a slick), 'inter' or 'wet'
export function tyreFor(R,c){if(!R.wx)return'mid';const l=left(R,c),n=Math.max(0.5,Math.min(5,l)),end=l>n+1&&bestNow(lineIn(R,n));
  const v=k=>stint(R,k,n)-(end&&k!==end?STOP*0.8:0);return KINDS.reduce((a,k)=>v(k)>v(a)+0.01?k:a)}   // a tyre that means another stop soon has to be worth it
// worth a stop for the weather? the tyre to change to, or null. The new tyre must be quicker as soon as it is on, and win back the stop.
// edge: how much quicker (grip) this driver waits for; below 0 = a gamble, in before the road is ready.
// from: the same question that many laps from now (what the engineer plans for)
export function weatherCall(R,c,edge=0.015,from=0){const W=R.wx;if(!W||(!W.plan.length&&!W.rain&&W.line<=0&&isSlick(c.comp)))return null;const l=left(R,c)-from;if(l<1.5)return null;
  const me=kind(c.comp),n=Math.min(12,l-0.5),w=lineIn(R,from+0.6);let best=null,gain=STOP;
  const now=k=>compoundGrip(k,w)>=compoundGrip(me,w)+edge;
  for(const k of KINDS){if(k===me||!(now(k)||(k==='wet'&&me==='mid'&&now('inter'))))continue;   // rain coming in hard: straight to full wets
    const g=gainOver(R,k,me,n,from);if(g>gain){gain=g;best=k}}
  return best}
// right now, is this tyre the wrong kind for the road?
export const bestNow=w=>KINDS.reduce((a,k)=>compoundGrip(k,w)>compoundGrip(a,w)?k:a);
export const wrongTyre=(R,c)=>!!R.wx&&bestNow(R.wx.line)!==kind(c.comp);
export const trackWord=w=>w>0.7?'Soaked':w>0.23?'Wet':w>0.05?'Damp':'Dry';
