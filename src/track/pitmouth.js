// The two ends of a pit lane, painted anew (tracks.js pit.mouth, Bahrain): the model's crossed lines and its stripes on the road are
// taken out, the pit asphalt that lay over the race track is cut back to the track's edge, and in their place come smooth lines, a
// dashed gap where cars cross, bars in the wedge before the wall, a guide kerb, the speed-limit lines with their numbers and signs,
// tarmac up to the barrier and a cushion on the nose of the pit wall. Picture only: walls and driving stay as they are.
// A line is a list of [track sample, metres from the middle of the track] points, joined as a smooth curve
import * as THREE from 'three';
const CHUNK=.2;   // samples between two rows (1 m)
const curve=P=>u=>{if(u<=P[0][0])return P[0][1];const n=P.length;if(u>=P[n-1][0])return P[n-1][1];let k=0;while(u>P[k+1][0])k++;
  const m=i=>i<=0||i>=n-1?(i<=0?(P[1][1]-P[0][1])/(P[1][0]-P[0][0]):(P[n-1][1]-P[n-2][1])/(P[n-1][0]-P[n-2][0])):(P[i+1][1]-P[i-1][1])/(P[i+1][0]-P[i-1][0]);
  const h=P[k+1][0]-P[k][0],t=(u-P[k][0])/h,a=t*t,b=a*t;return(2*b-3*a+1)*P[k][1]+(b-2*a+t)*h*m(k)+(3*a-2*b)*P[k+1][1]+(b-a)*h*m(k+1)};

// cfg: see tracks.js. roadY(x,z,near): height of road and paving there
export function buildPitMouth(T,root,roadY){const M=T.info.pit&&T.info.pit.mouth;if(!M)return null;
  const g=new THREE.Group();g.name='pit-mouth';const own=[],keep=o=>(own.push(o),o),step=T.step,N=T.N,v=new THREE.Vector3();
  const mid=u=>{const i0=Math.floor(u),f=u-i0,i=T.M(i0),j=T.M(i0+1),a=T.pts[i],b=T.pts[j],n=T.nrm(i),m=T.nrm(j);return{x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,nx:n[0]+(m[0]-n[0])*f,nz:n[1]+(m[1]-n[1])*f,e:T.elev[i]+(T.elev[j]-T.elev[i])*f,h:T.ang(i)}};
  const at=(u,l,h=0)=>{const q=mid(u),x=q.x+q.nx*l,z=q.z+q.nz*l,y=roadY(x,z,q.e);return[x,(y!=null&&Math.abs(y-q.e)<.6?y:q.e)+h,z]};
  const edge=u=>{const i0=Math.floor(u),f=u-i0;return T.wr[T.M(i0)]*(1-f)+T.wr[T.M(i0+1)]*f};
  // where a point of the model lies: [sample (unwrapped), metres to the right]; null when it is far from here
  const zones=M.zones,place=(x,z)=>{for(const[a,b]of zones){const c=T.M(Math.round((a+b)/2)),p=T.pts[c];if((x-p[0])**2+(z-p[1])**2>((b-a)*step*.5+60)**2)continue;const r=T.project(x,z,c);let u=r.i+(r.t||0);while(u<a-N/2)u+=N;while(u>b+N/2)u-=N;return[u,r.s]}return null};

  // ---- out with the old paint; the pit asphalt ends at the track's edge ----
  root.updateMatrixWorld(true);
  root.traverse(o=>{if(!o.isMesh||!o.geometry.index||!o.material||Array.isArray(o.material))return;const nm=o.material.name;if(nm!=='line'&&nm!=='service')return;
    const P=o.geometry.attributes.position,ix=o.geometry.index.array,L=[];let any=false;for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);L.push(place(v.x,v.z));any=any||!!L[i]}if(!any)return;
    const out=[];let ch=false;
    if(nm==='line'){const ends=o.name==='edge_lines';
      for(let t=0;t<ix.length;t+=3){const q=[L[ix[t]],L[ix[t+1]],L[ix[t+2]]];let cut=false;if(q.every(Boolean)){const u=(q[0][0]+q[1][0]+q[2][0])/3,s=(q[0][1]+q[1][1]+q[2][1])/3;
          cut=ends?s>5&&M.dash.some(([a,b])=>u>a&&u<b&&((u-a)*step)%6>3):M.wipe.some(([a,b,l0,l1])=>u>a&&u<b&&s>l0&&s<l1)}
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
  // tarmac up to the barrier: the wall is measured, so no sand shows between them
  for(const[a,b,l0]of M.fill){const f=curve(l0),W=u=>{const q=mid(u);let d=T.walls?T.walls.rayDist(q.x+q.nx*f(u),q.z+q.nz*f(u),q.nx,q.nz,9,q.e+.5):9;return f(u)+(d<9?d+.05:0)};band('service',a,b,f,W,.012,3)}
  for(const L of M.lines)line(L);
  // bars across the wedges: [from, to, left edge, right edge, slant in metres]
  for(const[a,b,L,R,sl]of M.bars){const l=curve(L),r=curve(R);for(let u=a;u<b;u+=2.6/step){const e=u+.7/step,x0=l(u)+.22,x1=r(u+sl/step)-.22;if(x1-x0>.35)quad('line',[[u,x0],[e,x0],[e+sl/step,x1],[u+sl/step,x1]])}}
  // guide kerbs: low red and white blocks, [from, to, inner edge, width]
  for(const[a,b,L,w]of M.kerbs){const l=curve(L);let k=0;for(let u=a;u<b-1e-6;u+=1/step,k++){const e=Math.min(b,u+1/step),s=S(k%2?'kerb_red':'kerb_white'),n=s.pos.length/3,X=[[0,.012],[.10,.045],[w-.12,.06],[w,.012]];for(const q of[u,e])for(const[d,h]of X){s.pos.push(...at(q,l(q)+d,h));s.uv.push(0,0)}for(let m=0;m<3;m++)s.idx.push(n+m,n+m+1,n+m+4,n+m+1,n+m+5,n+m+4)}}
  for(const[u,l,r]of M.across)quad('line',[[u,l],[u+.55/step,l],[u+.55/step,r],[u,r]],.018);
  // numbers and words on the ground, read by the driver: [text, sample, middle, width, length]
  const word=t=>{const c=document.createElement('canvas');c.width=256;c.height=256;const q=c.getContext('2d');q.fillStyle='#fff';q.textAlign='center';q.textBaseline='middle';q.font='900 200px "Arial Narrow",Arial,sans-serif';const w=q.measureText(t).width;q.translate(128,138);q.scale(Math.min(1.6,236/w),1.22);q.fillText(t,0,0);
    q.globalCompositeOperation='destination-out';let r=7;const rn=()=>(r=r*16807%2147483647)/2147483647;q.setTransform(1,0,0,1,0,0);q.globalAlpha=.35;for(let i=0;i<500;i++)q.fillRect(rn()*256,rn()*256,1+rn()*3,1);const x=keep(new THREE.CanvasTexture(c));x.anisotropy=8;return x};
  const words=M.words.map(([t,u,l,w,len],i)=>{quad('word'+i,[[u,l-w/2],[u+len/step,l-w/2],[u+len/step,l+w/2],[u,l+w/2]],.017,[[0,0],[0,1],[1,1],[1,0]]);return word(t)});
  const mats={line:{color:0xe9e8e4,roughness:.75},service:{color:0x2a2a2a,roughness:.95},kerb_red:{color:0xb3131b,roughness:.7},kerb_white:{color:0xe6e5e1,roughness:.7}};
  for(const k in parts){const p=parts[k],G=keep(new THREE.BufferGeometry());G.setAttribute('position',new THREE.Float32BufferAttribute(p.pos,3));G.setAttribute('uv',new THREE.Float32BufferAttribute(p.uv,2));G.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(p.pos.length).map((_,i)=>i%3===1?1:0),3));G.setIndex(p.idx);if(k.startsWith('kerb'))G.computeVertexNormals();
    const w=k.startsWith('word')?words[+k.slice(4)]:null,mt=keep(new THREE.MeshStandardMaterial(w?{color:0xe9e8e4,roughness:.75,alphaMap:null,map:w,transparent:true,depthWrite:false}:mats[k]));mt.name=w?'pit_word':k==='line'?'pit_line':k;if(!k.startsWith('kerb')){mt.polygonOffset=true;mt.polygonOffsetFactor=k==='service'?-2:-4;mt.polygonOffsetUnits=k==='service'?-6:-14}mt.side=THREE.DoubleSide;
    const m=new THREE.Mesh(G,mt);m.name='mouth_'+k;m.receiveShadow=true;m.castShadow=false;m.userData.shadowSet=true;g.add(m)}

  // ---- signs, cushion and exit lights ----
  const post=keep(new THREE.MeshStandardMaterial({name:'pit_post',color:0x74797d,roughness:.55,metalness:.3})),put=(o,u,l,h,turn=0)=>{const q=mid(u),p=at(u,l,h);o.position.set(...p);o.rotation.y=-q.h+turn;o.castShadow=o.receiveShadow=true;g.add(o);return o};
  const disc=(t,end)=>{const c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d');q.fillStyle='#fff';q.beginPath();q.arc(128,128,126,0,7);q.fill();q.lineWidth=30;q.strokeStyle=end?'#8b8f94':'#d3121c';q.beginPath();q.arc(128,128,108,0,7);q.stroke();q.fillStyle=end?'#777b80':'#111';q.font='900 118px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(t,128,136);if(end){q.lineWidth=14;q.beginPath();q.moveTo(60,200);q.lineTo(196,56);q.stroke()}const x=keep(new THREE.CanvasTexture(c));x.colorSpace=THREE.SRGBColorSpace;x.anisotropy=8;return x};
  const round=keep(new THREE.CircleGeometry(.42,36)),stick=keep(new THREE.CylinderGeometry(.045,.045,2.5,10));
  for(const[t,u,l,end]of M.signs){put(new THREE.Mesh(stick,post),u,l,1.25);const mt=keep(new THREE.MeshStandardMaterial({name:'pit_sign',map:disc(t,end),roughness:.5}));put(new THREE.Mesh(round,mt),u-.012,l,2.45,-Math.PI/2);const bk=new THREE.Mesh(round,post);put(bk,u+.004,l,2.45,Math.PI/2)}
  for(const[u,l]of M.cushion||[]){const cols=['#d3121c','#f2f2f0'],bx=keep(new THREE.BoxGeometry(.62,.34,1.25));cols.forEach((c,k)=>{const mt=keep(new THREE.MeshStandardMaterial({name:'pit_cushion',color:c,roughness:.55}));const I=new THREE.InstancedMesh(bx,mt,5),m=new THREE.Matrix4();let n=0;for(let i=0;i<3;i++)for(let j=0;j<3;j++)if((i+j)%2===k)I.setMatrixAt(n++,m.makeTranslation(-i*.64,.18+j*.35,0));I.count=n;put(I,u,l,0)})}
  for(const[u,l]of M.lights||[]){put(new THREE.Mesh(stick,post),u,l,1.25);const b=keep(new THREE.BoxGeometry(.24,.78,.36));put(new THREE.Mesh(b,keep(new THREE.MeshStandardMaterial({name:'pit_lampbox',color:0x101214,roughness:.6}))),u,l,2.75);const ln=keep(new THREE.CircleGeometry(.12,20));[[.19,0x200405,0],[-.19,0x18e05a,1.6]].forEach(([y,c,e])=>{const mt=keep(new THREE.MeshStandardMaterial({name:'pit_lamp',color:c,emissive:c,emissiveIntensity:e,roughness:.4}));put(new THREE.Mesh(ln,mt),u-.027,l,2.75+y,-Math.PI/2)})}
  g.traverse(o=>{if(o.isMesh)o.userData.shadowSet=true});
  return{group:g,dispose(){own.forEach(o=>o.dispose())}}}
