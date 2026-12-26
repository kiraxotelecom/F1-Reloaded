// The painted edge lines of the own-built circuits (REAL.laid === true) as smooth curves: the model has them in straight
// pieces of a few metres, which shows as corners in the hairpins. Its pieces are taken out and drawn anew every half metre,
// wherever it has them. follow(T) tells how far a point lies behind the outer edge of the line: the kerbs start there
import * as THREE from 'three';
import{fineEdge}from'./reshape.js';
const WIDE=.20,STEP=.5,cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
const finder=(L,C)=>{const H=new Map();L.forEach(o=>{const q=Math.floor(o.x/C)+','+Math.floor(o.z/C);(H.get(q)||H.set(q,[]).get(q)).push(o)});
  return(x,z,sd)=>{let b=null,bd=C*C;const gx=Math.floor(x/C),gz=Math.floor(z/C);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const o of H.get((gx+i)+','+(gz+j))||[]){if(sd&&o.sd!==sd)continue;const d=(x-o.x)**2+(z-o.z)**2;if(d<bd){bd=d;b=o}}
    return b?{d:(x-b.x)*b.nx+(z-b.z)*b.nz,nx:b.nx,nz:b.nz,sd:b.sd,k:b.k,o:b}:null}};
// the two borders of the model's road, traced and rounded: T.__edges = {-1:[{x,z,nx,nz (outwards),sd,k,e (height)}...],1:[...]}, STEP metres apart
export function traceEdges(T,roads){const FE=fineEdge({N:T.N,M:T.M,pts:T.pts,nrm:T.nrm,edge:T.paint},8),rough=[];
  for(const sd of[-1,1])FE.forEach(({p,n,w,i,f})=>rough.push({x:p[0]+n[0]*w*sd,z:p[1]+n[1]*w*sd,nx:n[0]*sd,nz:n[1]*sd,sd,k:0,e:T.elev[i]+(T.elev[T.M(i+1)]-T.elev[i])*f}));
  const near=finder(rough,2.5),id=new Map(),V=[],E=new Map(),v=new THREE.Vector3();
  for(const m of roads){m.updateMatrixWorld(true);const P=m.geometry.attributes.position,ix=m.geometry.index;if(!ix)continue;const own=[];for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);const k=Math.round(v.x*50)+','+Math.round(v.z*50);let n=id.get(k);if(n==null){id.set(k,n=V.length);V.push([v.x,v.z])}own.push(n)}
    for(let t=0;t<ix.count;t+=3)for(let q=0;q<3;q++){const a=own[ix.getX(t+q)],b=own[ix.getX(t+(q+1)%3)];if(a===b)continue;const k=a<b?a+'_'+b:b+'_'+a;E.set(k,(E.get(k)||0)+1)}}
  const nb=new Map();for(const[k,c]of E)if(c===1){const[a,b]=k.split('_').map(Number);(nb.get(a)||nb.set(a,[]).get(a)).push(b);(nb.get(b)||nb.set(b,[]).get(b)).push(a)}
  const seen=new Set(),out={};for(const s of nb.keys()){if(seen.has(s))continue;const L=[s];seen.add(s);for(;;){const q=nb.get(L[L.length-1]).find(o=>!seen.has(o));if(q==null)break;seen.add(q);L.push(q)}
    if(L.length<T.N)continue;let hit=0,side=0;for(const i of L){const q=near(V[i][0],V[i][1]);if(q&&Math.abs(q.d)<1.5){hit++;side+=q.sd}}if(hit<L.length*.97)continue;const sd=side<0?-1:1;if(out[sd])continue;
    const p=L.map(i=>V[i]).filter((a,i,A)=>{const b=A[(i+A.length-1)%A.length];return Math.hypot(a[0]-b[0],a[1]-b[1])>.25}),n=p.length,R=[];
    for(let i=0;i<n;i++){const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n],d=p[(i+2)%n],l=Math.max(1,Math.round(Math.hypot(c[0]-b[0],c[1]-b[1])/STEP));for(let t=0;t<l;t++)R.push([cr(a[0],b[0],c[0],d[0],t/l),cr(a[1],b[1],c[1],d[1],t/l)])}
    // waves of the border itself are ironed out (over ~2 m, without cutting the corners); the line is wide enough to cover the difference
    const m=R.length,G=[...Array(17)].map((_,i)=>Math.exp(-((i-8)**2)/(2*(2/STEP)**2))),gs=G.reduce((a,b)=>a+b),iron=A=>A.map((_,i)=>{let x=0,z=0;for(let q=0;q<17;q++){const o=A[(i+q-8+m)%m];x+=o[0]*G[q];z+=o[1]*G[q]}return[x/gs,z/gs]}),S1=iron(R),S2=iron(S1);
    for(let i=0;i<m;i++){const x=2*S1[i][0]-S2[i][0]-R[i][0],z=2*S1[i][1]-S2[i][1]-R[i][1],l=Math.hypot(x,z),k=l>.16?.16/l:1;S1[i]=[R[i][0]+x*k,R[i][1]+z*k]}for(let i=0;i<m;i++)R[i]=S1[i];
    out[sd]=R.map((q,k)=>{const a=R[(k+m-1)%m],b=R[(k+1)%m],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,o=near(q[0],q[1],sd)||near(q[0],q[1]);let nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;if(o&&nx*o.nx+nz*o.nz<0){nx=-nx;nz=-nz}return{x:q[0],z:q[1],nx,nz,sd,k,e:o?o.o.e:0}})}
  if(!out[-1]||!out[1]){console.warn('edge lines: border not found',T.id);return null}
  T.__follow=finder(out[-1].concat(out[1]),3);return T.__edges=out}
export const follow=T=>T.__follow||null;
// roadY: height of road and paving at x, z near a height
export function smoothLines(T,root,roadY){const ED=T.__edges;if(!ED)return null;const F=T.__follow,on={'-1':new Uint8Array(ED[-1].length),1:new Uint8Array(ED[1].length)},v=new THREE.Vector3();let mat=null;
  root.traverse(o=>{if(!o.isMesh||!o.material||o.material.name!=='line'||!o.geometry.index||!/^runoff_\d/.test(o.name))return;o.updateMatrixWorld(true);   // (the edge lines are part of the run-off in the models)
    const g=o.geometry,P=g.attributes.position,ix=g.index.array,f=[],keep=[];for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);const q=F(v.x,v.z);f.push(q&&q.d>-.56&&q.d<.32?q:null)}
    for(let t=0;t<ix.length;t+=3){const a=f[ix[t]],b=f[ix[t+1]],c=f[ix[t+2]];if(!a||!b||!c||a.sd!==b.sd||a.sd!==c.sd){keep.push(ix[t],ix[t+1],ix[t+2]);continue}
      const L=on[a.sd].length;let k=[a.k,b.k,c.k];if(Math.max(...k)-Math.min(...k)>L/2)k=k.map(q=>q<L/2?q+L:q);for(let q=Math.min(...k),e=Math.max(...k);q<=e;q++)on[a.sd][q%L]=1}
    if(keep.length<ix.length){g.setIndex(keep);mat||=o.material}});
  if(!mat)return null;
  const pos=[],nor=[],idx=[],D=[-WIDE,-WIDE/2,.006];
  for(const sd of[-1,1]){const A=on[sd],E=ED[sd],L=E.length,cw=E.reduce((s,o,i)=>{const q=E[(i+1)%L];return s+Math.sign((q.x-o.x)*o.nz-(q.z-o.z)*o.nx)},0)>0;
    for(let k=0;k<L;k++)if(!A[k]&&A[(k+L-1)%L]&&(A[(k+1)%L]||A[(k+2)%L]))A[k]=1;   // no pinholes between two pieces
    let Y=E.map((o,k)=>{if(!A[k])return null;const h=D.map(d=>{const l=Math.min(d,-.02),y=roadY(o.x+o.nx*l,o.z+o.nz*l,o.e);return y!=null&&Math.abs(y-o.e)<1.5?y:null}),any=h.find(y=>y!=null)??o.e;return h.map(y=>y??any)});
    Y=Y.map((h,k)=>h&&h.map((_,m)=>{let t=0,c=0;for(let q=-2;q<=2;q++){const o=Y[(k+q+L)%L];if(o){t+=o[m];c++}}return Math.max(t/c,h[m])}));
    let prev=-1;for(let q=0;q<=L;q++){const k=q%L,o=E[k];if(!Y[k]){prev=-1;continue}const c=pos.length/3;D.forEach((d,m)=>{pos.push(o.x+o.nx*d,Y[k][m]+.012,o.z+o.nz*d);nor.push(0,1,0)});
      if(prev>=0)for(let m=0;m<2;m++){const a=prev+m,b=c+m;if(cw)idx.push(a,a+1,b,a+1,b+1,b);else idx.push(a,b,a+1,a+1,b,b+1)}prev=c}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(idx);
  const mt=mat.clone();mt.polygonOffset=true;mt.polygonOffsetFactor=-3;mt.polygonOffsetUnits=-10;
  const m=new THREE.Mesh(g,mt);m.name='edge_lines';m.receiveShadow=true;m.userData.shadowSet=true;return{mesh:m,dispose(){g.dispose();mt.dispose()}}}
