// Racing line optimiser: starts from the minimum-curvature line and pushes it around, bump by bump, until the lap time of
// the game's own car model (grip, brakes, power; friction circle under braking) stops improving. Writes the lateral offsets
// (cm, one per 5 m sample) to src/track/data/<id>_line.json, which src/track/line.js uses instead of the quick built-in one.
// node tools/race_line.mjs monza [seconds]      (needs no browser; run again when the circuit's data or widths change)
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
let best=lap(off),t0=Date.now();console.log('start',best.toFixed(3));
const W=[40,24,14,9,6,4],bump=W.map(w=>Float64Array.from({length:2*w+1},(_,k)=>0.5+0.5*Math.cos(Math.PI*(k-w)/(w+1))));
let step=0.8;for(let pass=0;(Date.now()-t0)/1000<secs&&step>0.015;pass++){const was=best;
  for(let q=0;q<W.length;q++){const w=W[q],B=bump[q];for(let c=(pass*3)%w;c<N;c+=Math.max(2,w>>1))for(const s of[step,-step]){
    const old=[];for(let k=-w;k<=w;k++){const i=M(c+k);old.push(off[i]);off[i]=Math.max(lo[i],Math.min(hi[i],off[i]+s*B[k+w]))}
    const t=lap(off);if(t<best-1e-6){best=t;break}for(let k=-w;k<=w;k++)off[M(c+k)]=old[k+w]}}
  if(pass%4===0)console.log(pass,step.toFixed(3),best.toFixed(3));if(was-best<0.004)step*=0.6}
fs.writeFileSync(new URL(`../src/track/data/${id}_line.json`,import.meta.url),JSON.stringify({id,n:N,cm:Array.from(off,o=>Math.round(o*100))}));
console.log('done',best.toFixed(3),((Date.now()-t0)/1000).toFixed(0)+' s');process.exit(0)
