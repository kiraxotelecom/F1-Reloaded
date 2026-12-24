// Racing line. The good one is optimised offline for lap time (tools/race_line.mjs -> data/<id>_line.json: outside, apex,
// outside over the full width); circuits without that file get a quick minimum-curvature line. Pure maths, no three.js.
export const MARGIN=1.45; // car half-width + a little

// how far the line may go to each side at every sample: the drivable width less the car, smoothed so a narrow spot is
// approached gradually
export function bounds(T){const{N,M,wl,wr}=T,lo=new Float32Array(N),hi=new Float32Array(N);
  for(let i=0;i<N;i++){let a=Infinity,b=Infinity;for(let k=-1;k<=1;k++){a=Math.min(a,wl[M(i+k)]);b=Math.min(b,wr[M(i+k)])}lo[i]=-Math.max(0,a-MARGIN);hi[i]=Math.max(0,b-MARGIN)}
  return{lo,hi}}

// points, step lengths and curvature (+ = right) of the line at lateral offsets off
export function lineFrom(T,off){
  const{pts,N,M,nrm}=T,x=new Float64Array(N),y=new Float64Array(N),seg=new Float32Array(N),h=new Float64Array(N);T.__n||(T.__n=pts.map((_,i)=>nrm(i)));
  for(let i=0;i<N;i++){const p=pts[i],n=T.__n[i];x[i]=p[0]+n[0]*off[i];y[i]=p[1]+n[1]*off[i]}
  for(let i=0;i<N;i++){const j=M(i+1),a=M(i-1);seg[i]=Math.max(0.5,Math.hypot(x[j]-x[i],y[j]-y[i]));h[i]=Math.atan2(y[j]-y[a],x[j]-x[a])}
  const raw=new Float32Array(N),curv=new Float32Array(N);
  for(let i=0;i<N;i++){let d=h[M(i+1)]-h[M(i-1)];if(d>Math.PI)d-=2*Math.PI;else if(d<-Math.PI)d+=2*Math.PI;raw[i]=d/(seg[M(i-1)]+seg[i])}
  for(let i=0;i<N;i++)curv[i]=(raw[M(i-2)]+2*raw[M(i-1)]+3*raw[i]+2*raw[M(i+1)]+raw[M(i+2)])/9;
  return{x,y,seg,curv,h}}

export function computeLine(T,data){
  const{pts,N,M,nrm}=T,{lo,hi}=bounds(T);let off;
  if(data&&data.n===N)off=Float32Array.from(data.cm,(c,i)=>Math.max(lo[i],Math.min(hi[i],c/100)));
  else{off=new Float32Array(N);const P=(i,o)=>{const p=pts[i],n=nrm(i);return[p[0]+n[0]*o,p[1]+n[1]*o]};
    // smooth at a coarse then fine neighbour spacing: coarse straightens long sections, fine cleans up
    for(const[K,iters]of[[8,300],[4,300],[2,200]])for(let it=0;it<iters;it++)for(let i=0;i<N;i++){
      // minimise curvature (squared 2nd differences): target = (-p[i-2K] + 4p[i-K] + 4p[i+K] - p[i+2K]) / 6
      const a2=P(M(i-2*K),off[M(i-2*K)]),a=P(M(i-K),off[M(i-K)]),b=P(M(i+K),off[M(i+K)]),b2=P(M(i+2*K),off[M(i+2*K)]),c=pts[i],n=nrm(i);
      const tx=(-a2[0]+4*a[0]+4*b[0]-b2[0])/6,ty=(-a2[1]+4*a[1]+4*b[1]-b2[1])/6,want=(tx-c[0])*n[0]+(ty-c[1])*n[1];
      off[i]=Math.max(lo[i],Math.min(hi[i],off[i]+(want-off[i])*0.5))}}
  const L=lineFrom(T,off);
  return{off,pts:Array.from(L.x,(x,i)=>[x,L.y[i]]),seg:L.seg,curv:L.curv,h:L.h};
}
