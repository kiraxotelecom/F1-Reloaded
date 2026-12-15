// Racing line: iterative curvature smoothing inside the track edges (approximates the
// minimum-curvature line: outside - apex - outside), plus its own curvature. Pure maths, no three.js.
const MARGIN=1.3; // car half-width + a little

export function computeLine(T){
  const{pts,N,M,nrm,wl,wr}=T,off=new Float32Array(N);
  const P=(i,o)=>{const p=pts[i],n=nrm(i);return[p[0]+n[0]*o,p[1]+n[1]*o]};
  // smooth at a coarse then fine neighbour spacing: coarse straightens long sections, fine cleans up
  for(const[K,iters]of[[8,300],[4,300],[2,200]])for(let it=0;it<iters;it++)for(let i=0;i<N;i++){
    // minimise curvature (squared 2nd differences): target = (-p[i-2K] + 4p[i-K] + 4p[i+K] - p[i+2K]) / 6
    const a2=P(M(i-2*K),off[M(i-2*K)]),a=P(M(i-K),off[M(i-K)]),b=P(M(i+K),off[M(i+K)]),b2=P(M(i+2*K),off[M(i+2*K)]),c=pts[i],n=nrm(i);
    const tx=(-a2[0]+4*a[0]+4*b[0]-b2[0])/6,ty=(-a2[1]+4*a[1]+4*b[1]-b2[1])/6;
    const want=(tx-c[0])*n[0]+(ty-c[1])*n[1];
    off[i]=Math.max(-(wl[i]-MARGIN),Math.min(wr[i]-MARGIN,off[i]+(want-off[i])*0.5))}
  const lp=Array.from({length:N},(_,i)=>P(i,off[i]));
  const seg=lp.map((p,i)=>{const q=lp[(i+1)%N];return Math.max(0.5,Math.hypot(q[0]-p[0],q[1]-p[1]))});
  const ang=i=>{const p=lp[M(i)],q=lp[M(i+1)];return Math.atan2(q[1]-p[1],q[0]-p[0])};
  const wrap=d=>{while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};
  const raw=lp.map((_,i)=>wrap(ang(i+2)-ang(i-2))/(seg[M(i-2)]+seg[M(i-1)]+seg[i]+seg[M(i+1)]));
  const curv=raw.map((_,i)=>{let s=0;for(let k=-3;k<=3;k++)s+=raw[M(i+k)];return s/7});
  return{off,pts:lp,seg,curv};
}
