// The two ends of a pit lane, painted anew (tracks.js pit.mouth, Bahrain): the model's crossed lines and its stripes on the road are
// taken out, the pit asphalt that lay over the race track is cut back to the track's edge, and in their place come smooth lines, a
// dashed gap where cars cross, bars in the wedge before the wall, a guide kerb, the speed-limit lines with their numbers and signs,
// tarmac up to the barrier and a cushion on the nose of the pit wall. Picture only: walls and driving stay as they are.
// Where the lane bends away from the track (Spa, Marina Bay) places are given in the lane's own frame, pit.mouth.lane: [track sample on
// the pit path, metres to the right of the path]. Every list may be left out.
// guide: a kerb and the line it stands on, both cut from ONE smoothed curve so they touch everywhere: p points in the world [x, z] or l track
// points, both on the OUTER edge of the line; side 1 right -1 left; pre/post: metres the curve is drawn on before the first and after the last point; kerb/line:
// [from, to] in metres along it (from the end when negative); sm: more smoothing; own: the model's own line there goes out (from: only this many metres on, so the two overlap); col: colour of the line
// A line is a list of [track sample, metres from the middle of the track] points, joined as a smooth curve
import * as THREE from 'three';
const CHUNK=.2;   // samples between two rows (1 m)
const curve=P=>u=>{if(u<=P[0][0])return P[0][1];const n=P.length;if(u>=P[n-1][0])return P[n-1][1];let k=0;while(u>P[k+1][0])k++;
  const m=i=>i<=0||i>=n-1?(i<=0?(P[1][1]-P[0][1])/(P[1][0]-P[0][0]):(P[n-1][1]-P[n-2][1])/(P[n-1][0]-P[n-2][0])):(P[i+1][1]-P[i-1][1])/(P[i+1][0]-P[i-1][0]);
  const h=P[k+1][0]-P[k][0],t=(u-P[k][0])/h,a=t*t,b=a*t;return(2*b-3*a+1)*P[k][1]+(b-2*a+t)*h*m(k)+(3*a-2*b)*P[k+1][1]+(b-a)*h*m(k+1)};

// pit.mouth.top: the ground as it is seen (the highest flat piece of any mesh), where a model has several layers over one another
function zones0(T,M){const S=new Set(),C=4;for(const[a,b]of M.zones)for(let u=a-2;u<=b+2;u++){const i=T.M(Math.round(u)),p=T.pts[i],n=T.nrm(i);for(let l=-6;l<=32;l+=2)for(let d=-1;d<2;d++)for(let e=-1;e<2;e++)S.add((Math.floor((p[0]+n[0]*l)/C)+d)+','+(Math.floor((p[1]+n[1]*l)/C)+e))}return S}
function topSampler(root,cells,base){const C=4,G=new Map(),v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];root.updateMatrixWorld(true);
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const k of cells){const[i,j]=k.split(',').map(Number);x0=Math.min(x0,i);x1=Math.max(x1,i);z0=Math.min(z0,j);z1=Math.max(z1,j)}
  root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.visible||!o.geometry.attributes.position)return;const P=o.geometry.attributes.position,ix=o.geometry.index,n=ix?ix.count:P.count;
    for(let t=0;t+2<n;t+=3){for(let k=0;k<3;k++)v[k].fromBufferAttribute(P,ix?ix.getX(t+k):t+k).applyMatrix4(o.matrixWorld);const[a,b,c]=v,ax=b.x-a.x,az=b.z-a.z,bx=c.x-a.x,bz=c.z-a.z,den=ax*bz-az*bx;if(Math.abs(den)<1e-6)continue;
      const ay=b.y-a.y,by=c.y-a.y,nx=ay*bz-az*by,nz=ax*by-ay*bx;if(Math.hypot(nx,nz)>Math.abs(den)*.35)continue;   // flat pieces only
      const i0=Math.max(x0,Math.floor(Math.min(a.x,b.x,c.x)/C)),i1=Math.min(x1,Math.floor(Math.max(a.x,b.x,c.x)/C)),j0=Math.max(z0,Math.floor(Math.min(a.z,b.z,c.z)/C)),j1=Math.min(z1,Math.floor(Math.max(a.z,b.z,c.z)/C));
      for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=i+','+j;if(cells.has(k))(G.get(k)||G.set(k,[]).get(k)).push([a.x,a.y,a.z,ax,ay,az,bx,by,bz,den])}}});
  return(x,z,near)=>{const L=G.get(Math.floor(x/C)+','+Math.floor(z/C));let best=null;if(L)for(const t of L){const px=x-t[0],pz=z-t[2],u=(px*t[8]-pz*t[6])/t[9],w=(t[3]*pz-t[5]*px)/t[9];if(u<-1e-3||w<-1e-3||u+w>1.001)continue;const y=t[1]+t[4]*u+t[7]*w;if(y<near+.45&&y>near-.9&&(best==null||y>best))best=y}
    return best??base(x,z,near)}}

// cfg: see tracks.js. roadY(x,z,near): height of road and paving there
export function buildPitMouth(T,root,roadY){if(!T.info.pit||!T.info.pit.mouth)return null;const M={wipe:[],dash:[],fill:[],pave:[],lines:[],bars:[],kerbs:[],guide:[],across:[],words:[],signs:[],...T.info.pit.mouth},LN={across:[],words:[],signs:[],cushion:[],lights:[],...M.lane};
  const g=new THREE.Group();g.name='pit-mouth';const own=[],keep=o=>(own.push(o),o),step=T.step,N=T.N,v=new THREE.Vector3();
  const mid=u=>{const i0=Math.floor(u),f=u-i0,i=T.M(i0),j=T.M(i0+1),a=T.pts[i],b=T.pts[j],n=T.nrm(i),m=T.nrm(j);return{x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,nx:n[0]+(m[0]-n[0])*f,nz:n[1]+(m[1]-n[1])*f,e:T.elev[i]+(T.elev[j]-T.elev[i])*f,h:T.ang(i)}};
  const at=(u,l,h=0)=>{const q=mid(u),x=q.x+q.nx*l,z=q.z+q.nz*l,y=roadY(x,z,q.e);return[x,(y!=null&&Math.abs(y-q.e)<(M.top?.95:.6)?y:q.e)+h,z]};
  const edge=u=>{const i0=Math.floor(u),f=u-i0;return T.wr[T.M(i0)]*(1-f)+T.wr[T.M(i0+1)]*f};
  if(M.top)roadY=topSampler(root,zones0(T,M),roadY);
  // where a point of the model lies: [sample (unwrapped), metres to the right]; null when it is far from here
  const GU=M.guide.map(q=>{const p=q.p?q.p.slice():q.l.flatMap(([u,l])=>{const m=mid(u),k=l+(q.shift||0);return[m.x+m.nx*k,m.z+m.nz*k]});if(q.pre){const x=p[0]-p[2],z=p[1]-p[3],L=Math.hypot(x,z);p.unshift(p[0]+x/L*q.pre,p[1]+z/L*q.pre)}if(q.post){const n=p.length,x=p[n-2]-p[n-4],z=p[n-1]-p[n-3],L=Math.hypot(x,z);p.push(p[n-2]+x/L*q.post,p[n-1]+z/L*q.post)}
    const R=[];for(let i=2;i<p.length;i+=2){const n=Math.max(1,Math.round(Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1])/.25));for(let k=0;k<n;k++)R.push([p[i-2]+(p[i]-p[i-2])*k/n,p[i-1]+(p[i+1]-p[i-1])*k/n])}R.push(p.slice(-2));
    const G=R.map((_,i)=>{const sm=q.sm||40,r=Math.min(Math.ceil(2*Math.sqrt(sm)),i,R.length-1-i);let x=0,z=0,t=0;for(let k=-r;k<=r;k++){const e=Math.exp(-k*k/sm);x+=R[i+k][0]*e;z+=R[i+k][1]*e;t+=e}return[x/t,z/t]}),C=[G[0]];let left=.5;   // a point every half metre
    for(let i=1;i<G.length;i++){let a=G[i-1];const b=G[i];let d=Math.hypot(b[0]-a[0],b[1]-a[1]);while(d>=left){const f=left/d;a=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];C.push(a);d-=left;left=.5}left-=d}
    const nn=C.map((c,i)=>{const a=C[Math.max(0,i-1)],b=C[Math.min(C.length-1,i+1)],L=Math.hypot(b[0]-a[0],b[1]-a[1]);return[-(b[1]-a[1])/L*q.side,(b[0]-a[0])/L*q.side]});return{...q,C,nn}});
  const onGuide=(x,z)=>GU.some(q=>q.own&&q.C.some((c,i)=>i>=(q.from||0)*2&&i<q.C.length-5&&(c[0]-x)**2+(c[1]-z)**2<.16));
  const zones=M.zones,place=(x,z)=>{for(const[a,b]of zones){const c=T.M(Math.round((a+b)/2)),p=T.pts[c];if((x-p[0])**2+(z-p[1])**2>((b-a)*step*.5+60)**2)continue;const r=T.project(x,z,c);let u=r.i+(r.t||0);while(u<a-N/2)u+=N;while(u>b+N/2)u-=N;return[u,r.s]}return null};

  // ---- out with the old paint; the pit asphalt ends at the track's edge ----
  root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isMesh||!o.geometry.index||!o.material||Array.isArray(o.material))return;const nm=o.material.name;if(nm!=='line'&&nm!=='service')return;
    const P=o.geometry.attributes.position,ix=o.geometry.index.array,L=[],W=[];let any=false;for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);W.push([v.x,v.z]);L.push(place(v.x,v.z));any=any||!!L[i]}if(!any)return;
    const out=[];let ch=false;
    if(nm==='line'){const ends=o.name==='edge_lines';
      for(let t=0;t<ix.length;t+=3){const q=[L[ix[t]],L[ix[t+1]],L[ix[t+2]]];let cut=false;if(q.every(Boolean)){const u=(q[0][0]+q[1][0]+q[2][0])/3,s=(q[0][1]+q[1][1]+q[2][1])/3;
          cut=ends?s>5&&M.dash.some(([a,b])=>u>a&&u<b&&((u-a)*step)%6>3):M.wipe.some(([a,b,l0,l1])=>u>a&&u<b&&s>l0&&s<l1)||!!M.guide.length&&onGuide((W[ix[t]][0]+W[ix[t+1]][0]+W[ix[t+2]][0])/3,(W[ix[t]][1]+W[ix[t+1]][1]+W[ix[t+2]][1])/3)}
        if(cut)ch=true;else out.push(ix[t],ix[t+1],ix[t+2])}
      if(ch)o.geometry.setIndex(out);return}
    // cut triangles along the edge of the track (all their attributes with them)
    const A=o.geometry.attributes,names=Object.keys(A),data={};for(const k of names){data[k]=[];for(let i=0;i<A[k].count;i++)for(let c=0;c<A[k].itemSize;c++)data[k].push(A[k]['get'+'XYZW'[c]](i))}let count=P.count;
    const mix=(i,j,f)=>{for(const k of names){const s=A[k].itemSize;for(let c=0;c<s;c++)data[k].push(data[k][i*s+c]+(data[k][j*s+c]-data[k][i*s+c])*f)}return count++};
    const side=q=>q?q[1]-edge(q[0])+.1:1;
    for(let t=0;t<ix.length;t+=3){const I=[ix[t],ix[t+1],ix[t+2]],d=I.map(i=>side(L[i]));if(d.every(x=>x>=0)||!I.some(i=>L[i]&&[...M.wipe,...(M.cut||[])].some(([a,b])=>L[i][0]>a-4&&L[i][0]<b+4))){out.push(...I);continue}ch=true;if(d.every(x=>x<0))continue;
      const poly=[];for(let k=0;k<3;k++){const j=(k+1)%3;if(d[k]>=0)poly.push(I[k]);if((d[k]>=0)!==(d[j]>=0))poly.push(mix(I[k],I[j],d[k]/(d[k]-d[j])))}for(let k=1;k<poly.length-1;k++)out.push(poly[0],poly[k],poly[k+1])}
    if(!ch)return;const G=keep(new THREE.BufferGeometry());for(const k of names){G.setAttribute(k,new THREE.Float32BufferAttribute(data[k],A[k].itemSize))}G.setIndex(out);G.computeBoundingSphere();o.geometry=G});

  // ---- flat pieces on the ground ----
  const parts={};const S=k=>parts[k]||(parts[k]={pos:[],uv:[],idx:[]});
  // a band between two edges (metres to the right of the middle, functions of the sample)
  const band=(k,a,b,L,R,h,rows=1)=>{const s=S(k),n=Math.max(1,Math.round((b-a)/CHUNK));let prev=-1;for(let q=0;q<=n;q++){const u=a+(b-a)*q/n,l=L(u),r=R(u),c=s.pos.length/3;for(let m=0;m<=rows;m++){s.pos.push(...at(u,l+(r-l)*m/rows,h));s.uv.push(u*step,m/rows)}
      if(prev>=0&&r-l>.01)for(let m=0;m<rows;m++){const p=prev+m,w=c+m;s.idx.push(p,p+1,w,p+1,w+1,w)}prev=c}};
  const line=(P,w=.15,h=.016)=>{const f=curve(P);band('line',P[0][0],P[P.length-1][0],u=>f(u)-w/2,u=>f(u)+w/2,h)};
  // four corners [u, lat] as one painted piece
  const quad=(k,C,h=.016,uv=[[0,0],[1,0],[1,1],[0,1]])=>{const s=S(k),n=s.pos.length/3,K=4;for(let i=0;i<=K;i++)for(let j=0;j<=K;j++){const p=i/K,q=j/K,m=[0,1].map(e=>(C[0][e]*(1-p)+C[1][e]*p)*(1-q)+(C[3][e]*(1-p)+C[2][e]*p)*q);s.pos.push(...at(m[0],m[1],h));s.uv.push(...[0,1].map(e=>(uv[0][e]*(1-p)+uv[1][e]*p)*(1-q)+(uv[3][e]*(1-p)+uv[2][e]*p)*q))}
    for(let i=0;i<K;i++)for(let j=0;j<K;j++){const a=n+i*(K+1)+j,b=a+K+1;s.idx.push(a,a+1,b,a+1,b+1,b)}};
  // the lane's frame: the pit path as a line in the world, with the ground followed along it
  const PP=T.info.pit.path,lat=u=>{if(u<=PP[0][0])return PP[0][1];let k=0;while(k<PP.length-2&&u>PP[k+1][0])k++;const[a,l]=PP[k],[b,m]=PP[k+1];return l+(m-l)*Math.min(1,(u-a)/(b-a))},wp=u=>{const q=mid(u),l=lat(u);return[q.x+q.nx*l,q.z+q.nz*l]},Y0=[];
  const laneY=u=>{const k=Math.max(0,Math.round((u-PP[0][0])*2));while(Y0.length<=k){const w=PP[0][0]+Y0.length/2,p=wp(w),n=Y0.length?Y0[Y0.length-1]:mid(w).e;Y0.push(roadY(p[0],p[1],n)??n)}return Y0[k]};
  const frame=u=>{const a=wp(u-.6),b=wp(u+.6),p=wp(u),L=Math.hypot(b[0]-a[0],b[1]-a[1]);return{p,tx:(b[0]-a[0])/L,tz:(b[1]-a[1])/L,y:laneY(u)}};
  const ground=(x,z,y,h)=>{const q=roadY(x,z,y);return[x,(q!=null&&Math.abs(q-y)<.9?q:y)+h,z]};
  // a painted piece in the lane's frame: from sample u, al metres on, between two offsets
  const laneQuad=(k,u,al,o0,o1,h,uv)=>{const f=frame(u),s=S(k),n=s.pos.length/3,K=5;for(let i=0;i<=K;i++)for(let j=0;j<=K;j++){const a=al*i/K,o=o0+(o1-o0)*j/K;s.pos.push(...ground(f.p[0]+f.tx*a-f.tz*o,f.p[1]+f.tz*a+f.tx*o,f.y,h));s.uv.push(j/K,i/K)}
    for(let i=0;i<K;i++)for(let j=0;j<K;j++){const a=n+i*(K+1)+j,b=a+K+1;s.idx.push(a,a+1,b,a+1,b+1,b)}};
  for(const[a,b,L0,L1]of M.pave){const n0=S('pave').pos.length/3;band('pave',a,b,curve(L0),curve(L1),.02,10);   // lifted over the bumps of the turf around each point
    const p=S('pave').pos;for(let i=n0;i<p.length/3;i++){const x=p[i*3],z=p[i*3+2],y=p[i*3+1]-.02;let m=y;for(const[d,e]of[[.5,0],[-.5,0],[0,.5],[0,-.5],[.35,.35],[-.35,-.35],[.35,-.35],[-.35,.35]]){const q=roadY(x+d,z+e,y);if(q!=null&&q-y<.35)m=Math.max(m,q)}p[i*3+1]=m+(M.lift??.025);S('pave').uv[i*2]=x*.098;S('pave').uv[i*2+1]=z*.098}}
  // guide kerbs with their lines
  GU.forEach(({side,C,nn,raise,even,w=.5,lw=.15,kerb=[0,1e9],line:ln,col},gi)=>{const flip=side<0,n=C.length-1,rng=([a,b])=>[a<0?n+a*2:a*2,b<0?n+b*2:Math.min(n,b*2)].map(x=>Math.max(0,Math.min(n,Math.round(x))));
    let y=mid(0).e;{let e=1e9;for(let i=0;i<N;i++){const d=(T.pts[i][0]-C[0][0])**2+(T.pts[i][1]-C[0][1])**2;if(d<e){e=d;y=T.elev[i]}}}const Y=C.map(c=>(y=ground(c[0],c[1],y,0)[1]));
    const up=i=>raise?(M.lift??.025)*1.3*Math.max(0,Math.min(1,(raise-i/2)/4)):0;   // over new tarmac, for its first `raise` metres
    // even: the ground under the line evened out, over all its layers, so it runs level where they meet; its ends lie on the model's own line
    const E=even&&(()=>{const H=C.map((c,i)=>Math.max(...(i<8||i>n-8?[-lw,-lw*.7]:[-lw,-lw/2,0]).map(d=>ground(c[0]+nn[i][0]*d,c[1]+nn[i][1]*d,Y[i],0)[1]))),X=H.map((_,i)=>Math.max(...H.slice(Math.max(0,i-3),i+4)));
      return X.map((_,i)=>{let y=0,t=0;for(let k=Math.max(0,i-10);k<=Math.min(n,i+10);k++){const e=Math.exp(-((k-i)**2)/30);y+=X[k]*e;t+=e}const f=Math.min(1,i/5,(n-i)/5);return H[i]+(Math.max(y/t,H[i])-H[i])*f})})();
    const row=(s,i,X)=>{for(const[d,h]of X){const q=ground(C[i][0]+nn[i][0]*d,C[i][1]+nn[i][1]*d,Y[i],h+up(i));if(E&&d<w-.05)q[1]=E[i]+h;s.pos.push(...q);s.uv.push(0,0)}};
    if(ln){const[a,b]=rng(ln),s=S('gline'+(col==null?'':gi));for(let i=a;i<=b;i++){const m=s.pos.length/3;row(s,i,[[-lw,M.pave.length&&!E?.034:.018],[0,M.pave.length&&!E?.034:.018]]);if(i<b)s.idx.push(...(flip?[m,m+2,m+1,m+1,m+2,m+3]:[m,m+1,m+2,m+1,m+3,m+2]))}}
    const[a,b]=rng(kerb),X=i=>{const t=Math.min(1,.2+Math.min(i-a,b-i)*.16);return[[-.012,M.pave.length?.033:.014],[.09*t,Math.max(.045*t,M.pave.length?.035:0)],[(w-.12)*t,.06*t],[w*t,.012]]};
    for(let i=a;i<b;i++){const s=S((i-a)%4<2?'kerb_red':'kerb_white'),m=s.pos.length/3;row(s,i,X(i));row(s,i+1,X(i+1));for(let k=0;k<3;k++)s.idx.push(m+k,m+k+1,m+k+4,m+k+1,m+k+5,m+k+4)}});
  // tarmac up to the barrier: the wall is measured, so no sand shows between them
  for(const[a,b,l0]of M.fill){const f=curve(l0),W=u=>{const q=mid(u);let d=T.walls?T.walls.rayDist(q.x+q.nx*f(u),q.z+q.nz*f(u),q.nx,q.nz,9,q.e+.5):9;return f(u)+(d<9?d+.05:0)};band('service',a,b,f,W,.012,3)}
  for(const L of M.lines)line(L);
  // bars across the wedges: [from, to, left edge, right edge, slant in metres]
  for(const[a,b,L,R,sl]of M.bars){const l=curve(L),r=curve(R);for(let u=a;u<b;u+=2.6/step){const e=u+.7/step,x0=l(u)+.22,x1=r(u+sl/step)-.22;if(x1-x0>.35)quad('line',[[u,x0],[e,x0],[e+sl/step,x1],[u+sl/step,x1]])}}
  // guide kerbs: low red and white blocks, [from, to, inner edge, width]
  for(const[a,b,L,w]of M.kerbs){const l=curve(L);let k=0;for(let u=a;u<b-1e-6;u+=1/step,k++){const e=Math.min(b,u+1/step),s=S(k%2?'kerb_red':'kerb_white'),n=s.pos.length/3,X=[[0,.012],[.10,.045],[w-.12,.06],[w,.012]];for(const q of[u,e])for(const[d,h]of X){s.pos.push(...at(q,l(q)+d,h));s.uv.push(0,0)}for(let m=0;m<3;m++)s.idx.push(n+m,n+m+1,n+m+4,n+m+1,n+m+5,n+m+4)}}
  for(const[u,l,r]of LN.across)laneQuad('line',u,.55,l,r,.018);
  for(const[u,l,r]of M.across)quad('line',[[u,l],[u+.55/step,l],[u+.55/step,r],[u,r]],.018);
  // numbers and words on the ground, read by the driver: [text, sample, middle, width, length]
  const word=t=>{const c=document.createElement('canvas');c.width=256;c.height=256;const q=c.getContext('2d');q.fillStyle='#fff';q.textAlign='center';q.textBaseline='middle';q.font='900 200px "Arial Narrow",Arial,sans-serif';const w=q.measureText(t).width;q.translate(128,138);q.scale(Math.min(1.6,236/w),1.22);q.fillText(t,0,0);
    q.globalCompositeOperation='destination-out';let r=7;const rn=()=>(r=r*16807%2147483647)/2147483647;q.setTransform(1,0,0,1,0,0);q.globalAlpha=.35;for(let i=0;i<500;i++)q.fillRect(rn()*256,rn()*256,1+rn()*3,1);const x=keep(new THREE.CanvasTexture(c));x.anisotropy=8;return x};
  const words=M.words.map(([t,u,l,w,len],i)=>{quad('word'+i,[[u,l-w/2],[u+len/step,l-w/2],[u+len/step,l+w/2],[u,l+w/2]],.017,[[0,0],[0,1],[1,1],[1,0]]);return word(t)});
  LN.words.forEach(([t,u,o,w,len])=>{laneQuad('word'+words.length,u,len,o-w/2,o+w/2,.017);words.push(word(t))});
  const mats={line:{color:0xe9e8e4,roughness:.75},service:{color:0x2a2a2a,roughness:.95},pave:{color:M.tarmac??0x2a2a2a,roughness:.95},kerb_red:{color:M.green?0x0f8a4c:0xb3131b,roughness:.7},kerb_white:{color:M.yellow?0xd9a520:0xe6e5e1,roughness:.7}};
  let like=null,old=null;root.traverse(o=>{if(!o.isMesh||!o.material||Array.isArray(o.material))return;if(M.like&&o.material.name===M.like)like??=o.material;if(o.material.name==='line')old??=o.material});   // the circuit's own asphalt and white
  const twin=m=>{const c=m.clone();c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;c.defines={...m.defines};return c};
  for(const k in parts){const p=parts[k],G=keep(new THREE.BufferGeometry());G.setAttribute('position',new THREE.Float32BufferAttribute(p.pos,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(p.uv,2));G.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(p.pos.length).map((_,i)=>i%3===1?1:0),3));G.setIndex(p.idx);if(k.startsWith('kerb'))G.computeVertexNormals();
    const w=k.startsWith('word')?words[+k.slice(4)]:null,mt=k==='pave'&&like&&M.same?like:keep(k==='pave'&&like?twin(like):k==='gline'&&old?twin(old):new THREE.MeshStandardMaterial(w?{color:0xe9e8e4,roughness:.75,alphaMap:null,map:w,transparent:true,depthWrite:false}:mats[k==='gline'?'line':k]||{color:M.guide[+k.slice(5)].col,roughness:.8}));if(mt!==like){mt.name=w?'pit_word':k==='line'||k.startsWith('gline')?'pit_line':k;if(!k.startsWith('kerb')){mt.polygonOffset=true;mt.polygonOffsetFactor=k==='service'||k==='pave'?-2:-4;mt.polygonOffsetUnits=k==='service'||k==='pave'?-6:-14}mt.side=THREE.DoubleSide}
    const m=new THREE.Mesh(G,mt);m.name='mouth_'+k;m.receiveShadow=true;m.castShadow=false;m.userData.shadowSet=true;g.add(m)}

  // ---- signs, cushion and exit lights ----
  const post=keep(new THREE.MeshStandardMaterial({name:'pit_post',color:0x74797d,roughness:.55,metalness:.3})),put=(o,u,l,h,turn=0,lane)=>{if(lane){const f=frame(u),p=ground(f.p[0]-f.tz*l,f.p[1]+f.tx*l,f.y,h),k=!turn?0:turn<0?-(lane===true?.06:lane):.02;o.position.set(p[0]+f.tx*k,p[1],p[2]+f.tz*k);o.rotation.y=-Math.atan2(f.tz,f.tx)+turn}else{const q=mid(u),p=at(u,l,h);o.position.set(...p);o.rotation.y=-q.h+turn}o.castShadow=o.receiveShadow=true;g.add(o);return o};
  const disc=(t,end)=>{const c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d');q.fillStyle='#fff';q.beginPath();q.arc(128,128,126,0,7);q.fill();q.lineWidth=30;q.strokeStyle=end?'#8b8f94':'#d3121c';q.beginPath();q.arc(128,128,108,0,7);q.stroke();q.fillStyle=end?'#777b80':'#111';q.font='900 118px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(t,128,136);if(end){q.lineWidth=14;q.beginPath();q.moveTo(60,200);q.lineTo(196,56);q.stroke()}const x=keep(new THREE.CanvasTexture(c));x.colorSpace=THREE.SRGBColorSpace;x.anisotropy=8;return x};
  const round=keep(new THREE.CircleGeometry(.42,36)),stick=keep(new THREE.CylinderGeometry(.045,.045,2.5,10));
  for(const[A,ln]of[[M,false],[LN,true]]){
  for(const[t,u,l,end]of A.signs){put(new THREE.Mesh(stick,post),u,l,1.25,0,ln);const mt=keep(new THREE.MeshStandardMaterial({name:'pit_sign',map:disc(t,end),roughness:.5}));put(new THREE.Mesh(round,mt),ln?u:u-.012,l,2.45,-Math.PI/2,ln);const bk=new THREE.Mesh(round,post);put(bk,ln?u:u+.004,l,2.45,Math.PI/2,ln)}
  for(const[u,l]of A.cushion||[]){const cols=['#d3121c','#f2f2f0'],bx=keep(new THREE.BoxGeometry(.62,.34,1.25));cols.forEach((c,k)=>{const mt=keep(new THREE.MeshStandardMaterial({name:'pit_cushion',color:c,roughness:.55}));const I=new THREE.InstancedMesh(bx,mt,5),m=new THREE.Matrix4();let n=0;for(let i=0;i<3;i++)for(let j=0;j<3;j++)if((i+j)%2===k)I.setMatrixAt(n++,m.makeTranslation(-i*.64,.18+j*.35,0));I.count=n;put(I,u,l,0,0,ln)})}
  for(const[u,l]of A.lights||[]){put(new THREE.Mesh(stick,post),u,l,1.25,0,ln);const b=keep(new THREE.BoxGeometry(.24,.78,.36));put(new THREE.Mesh(b,keep(new THREE.MeshStandardMaterial({name:'pit_lampbox',color:0x101214,roughness:.6}))),u,l,2.75,0,ln);const lens=keep(new THREE.CircleGeometry(.12,20));[[.19,0x200405,0],[-.19,0x18e05a,1.6]].forEach(([y,c,e])=>{const mt=keep(new THREE.MeshStandardMaterial({name:'pit_lamp',color:c,emissive:c,emissiveIntensity:e,roughness:.4}));put(new THREE.Mesh(lens,mt),ln?u:u-.027,l,2.75+y,-Math.PI/2,ln&&.135)})}}
  g.traverse(o=>{if(o.isMesh)o.userData.shadowSet=true});
  return{group:g,dispose(){own.forEach(o=>o.dispose())}}}
