// Racing line optimiser: starts from the minimum-curvature line and pushes it around, bump by bump, until the lap time of
// the game's own car model (grip, brakes, power; friction circle under braking) stops improving. Writes the lateral offsets
// (cm, one per 5 m sample) to src/track/data/<id>_line.json, which src/track/line.js uses instead of the quick built-in one.
// node tools/race_line.mjs monza [seconds] [saved]      (needs no browser; run again when the circuit's data or widths change)
import fs from'node:fs';import{register}from'node:module';
const ROOT=new URL('../',import.meta.url).href,id=process.argv[2]||'monza',secs=+process.argv[3]||40;
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){if(s==='three')return n('${ROOT}lib/three.module.min.js',c);if(/render\\.js$/.test(s))return{url:'data:text/javascript,export const renderer={},scene={},camera={},photo={},view={},quality={},mirror={},grade={}',shortCircuit:true,format:'module'};return n(s,c)}export async function load(u,c,n){return n(u,u.startsWith('file:')&&u.endsWith('.js')?{...c,format:'module'}:c)}`));
const el=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k==='style'?{}:el(),set:()=>true,apply:()=>el()});
globalThis.localStorage={getItem:()=>'{}',setItem(){}};globalThis.location={search:''};globalThis.document={createElement:el,getElementById:el,addEventListener(){}};globalThis.window=globalThis;
const{buildTrack,rotateStart}=await import(ROOT+'src/track/track.js'),{trackInfo}=await import(ROOT+'src/data/tracks.js'),{lineFrom,bounds}=await import(ROOT+'src/track/line.js'),{cornerSpeed,brakeAt}=await import(ROOT+'src/ai.js'),{driveAccel,MAXV}=await import(ROOT+'src/physics.js');
const info=trackInfo(id),file=new URL(`../src/track/data/${info.data||id}.json`,import.meta.url),T=buildTrack(rotateStart(JSON.parse(fs.readFileSync(file)),info.startAt),info),{N,M}=T;
const{lo,hi}=bounds(T),off=Float64Array.from(T.line.off,(o,i)=>Math.max(lo[i],Math.min(hi[i],o)));
const vc=new Float64Array(N),v=new Float64Array(N);
function lap(o){   // quasi-steady lap time (s) + a small price on sudden changes of curvature (jerky steering)
  const{seg,curv}=lineFrom(T,o);let rough=0;
  for(let i=0;i<N;i++){vc[i]=v[i]=cornerSpeed(curv[i]);const d=curv[M(i+2)]-curv[i];rough+=d*d}
  for(let p=0;p<2;p++)for(let k=N-1;k>=0;k--){const j=M(k+1);v[k]=Math.min(v[k],Math.sqrt(v[j]*v[j]+2*brakeAt(v[j],curv[j])*seg[k]))}
  for(let p=0;p<2;p++)for(let k=0;k<N;k++){const j=M(k+1),lat=Math.min(1,v[k]/vc[k]);v[j]=Math.min(v[j],Math.sqrt(v[k]*v[k]+2*driveAccel(v[k])*Math.sqrt(Math.max(0.1,1-lat*lat*lat*lat))*seg[k]))}
  let t=0;for(let i=0;i<N;i++)t+=2*seg[i]/(v[i]+v[M(i+1)]);return t+rough*350}
// The line is a smooth curve through control points 25 m apart, and only those are moved. (Moving single samples let the search
// cheat the curvature measure with a left-right jitter you could see on the road.) Limits eased, so the kerb side is no staircase
const saved=process.argv[4]==='saved',K=Math.round(N/5),H=N/K,at=new Float64Array(K),B3=t=>{t=Math.abs(t);return t<1?(4-6*t*t+3*t*t*t)/6:t<2?(2-t)**3/6:0};
if(saved){const d=JSON.parse(fs.readFileSync(new URL(`../src/track/data/${id}_line.json`,import.meta.url)));if(d.n===N)d.cm.forEach((c,i)=>off[i]=c/100)}   // `saved`: go on from the line there is
const ease=(a,m)=>{const q=Float64Array.from(a,(_,i)=>{let v=a[i];for(let k=-3;k<=3;k++)v=m(v,a[M(i+k)]);return v});return q.map((_,i)=>{let t=0;for(let k=-3;k<=3;k++)t+=q[M(i+k)];return t/7})},LO=ease(lo,Math.max),HI=ease(hi,Math.min);
const fill=(c0,c1)=>{for(let i=Math.floor((c0-2)*H);i<=Math.ceil((c1+2)*H);i++){const u=i/H,b=Math.floor(u);let v=0;for(let k=-1;k<=2;k++)v+=at[((b+k)%K+K)%K]*B3(u-b-k);const j=((i%N)+N)%N;off[j]=Math.max(LO[j],Math.min(HI[j],v))}};
for(let k=0;k<K;k++){let t=0,w=0;for(let q=-6;q<=6;q++){const i=M(Math.round(k*H)+q),g=Math.exp(-q*q/12);t+=g*off[i];w+=g}at[k]=t/w}fill(0,K);
let best=lap(off),t0=Date.now();console.log('start',best.toFixed(3));
const G=[8,4,2,1,0];let step=0.8;
for(let pass=0;(Date.now()-t0)/1000<secs&&step>0.01;pass++){const was=best;
  for(const g of G)for(let c=pass%Math.max(1,g);c<K;c+=Math.max(1,g>>1))for(const s of[step,-step]){
    const old=[];for(let k=-g;k<=g;k++){const j=((c+k)%K+K)%K;old.push(at[j]);at[j]+=s*(0.5+0.5*Math.cos(Math.PI*k/(g+1)))}
    fill(c-g,c+g);const t=lap(off);if(t<best-1e-6){best=t;break}for(let k=-g;k<=g;k++)at[((c+k)%K+K)%K]=old[k+g];fill(c-g,c+g)}
  for(let k=0;k<K;k++){const i=Math.round(k*H)%N;at[k]=Math.max(LO[i]-1,Math.min(HI[i]+1,at[k]))}fill(0,K);best=lap(off);
  if(pass%4===0)console.log(pass,step.toFixed(3),best.toFixed(3));if(was-best<0.004)step*=0.6}
fs.writeFileSync(process.env.OUT?process.env.OUT+`/${id}_line.json`:new URL(`../src/track/data/${id}_line.json`,import.meta.url),JSON.stringify({id,n:N,cm:Array.from(off,o=>+(o*100).toFixed(1))}));
console.log('done',best.toFixed(3),((Date.now()-t0)/1000).toFixed(0)+' s');process.exit(0)
