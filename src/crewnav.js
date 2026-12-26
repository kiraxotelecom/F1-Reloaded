// Ways for the pit crew: a floor plan of one garage (from its model: walls, benches, desks, racks) in cells of 25 cm, and the shortest
// way round what stands there. Garage frame: x along the lane, z inwards. No drawing here.
const C=.25,X0=-9,Z0=-5,NX=72,NZ=82,PAD=.22;
const cell=(x,z)=>{const i=Math.floor((x-X0)/C),k=Math.floor((z-Z0)/C);return i<0||k<0||i>=NX||k>=NZ?-1:k*NX+i};
// geo: the garage model; every cell with something between knee and head height is closed, and a little round it
export function floorPlan(geo){const P=geo.attributes.position,a=geo.index.array,raw=new Uint8Array(NX*NZ),g=new Uint8Array(NX*NZ),v=[[0,0,0],[0,0,0],[0,0,0]];
  for(let t=0;t<geo.index.count;t+=3){let lo=9,hi=-9;for(let k=0;k<3;k++){const i=a[t+k];v[k][0]=P.getX(i);v[k][1]=P.getY(i);v[k][2]=P.getZ(i);lo=Math.min(lo,v[k][1]);hi=Math.max(hi,v[k][1])}if(hi<.35||lo>1.7)continue;
    const l=Math.max(...[0,1,2].map(k=>Math.hypot(v[k][0]-v[(k+1)%3][0],v[k][1]-v[(k+1)%3][1],v[k][2]-v[(k+1)%3][2]))),n=Math.max(1,Math.ceil(l/.12));
    for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const p=i/n,q=j/n,r=1-p-q,y=v[0][1]*p+v[1][1]*q+v[2][1]*r;if(y<.35||y>1.7)continue;const c=cell(v[0][0]*p+v[1][0]*q+v[2][0]*r,v[0][2]*p+v[1][2]*q+v[2][2]*r);if(c>=0)raw[c]=1}}
  const w=Math.ceil(PAD/C);for(let k=0;k<NZ;k++)for(let i=0;i<NX;i++)if(raw[k*NX+i])for(let b=-w;b<=w;b++)for(let d=-w;d<=w;d++){const x=i+d,z=k+b;if(x>=0&&z>=0&&x<NX&&z<NZ)g[z*NX+x]=1}
  // the walls to the garages next door run on under the roof
  for(let k=0;k<NZ;k++){const z=Z0+(k+.5)*C;if(z>4.1&&z<15)for(let i=0;i<NX;i++)if(Math.abs(Math.abs(X0+(i+.5)*C)-7.45)<.3)g[k*NX+i]=1;if(z>14.6)for(let i=0;i<NX;i++)g[k*NX+i]=1}
  return g}
// a car standing in the left (-1) or right (1) bay closes these cells: bit 2 / bit 4
export function parkedCars(g){for(let k=0;k<NZ;k++)for(let i=0;i<NX;i++){const x=X0+(i+.5)*C,z=Z0+(k+.5)*C;for(const s of[-1,1])if(Math.abs(x-s*3.55)<.85&&Math.abs(z-8.7)<2.95)g[k*NX+i]|=s<0?2:4}return g}
const shut=(g,m,c)=>c>=0&&(g[c]&m)!==0;
// nothing in the way between two points? What touches the very ends does not count: people kneel at cars and sit on benches
export function clear(g,m,x0,z0,x1,z1,end=.55){const L=Math.hypot(x1-x0,z1-z0),n=Math.ceil(L/.12);for(let i=1;i<n;i++){const d=i/n*L;if(d<end||L-d<end)continue;if(shut(g,m,cell(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n)))return false}return true}
const near=(g,m,x,z)=>{let c=cell(x,z);if(c<0){c=cell(Math.max(X0+.1,Math.min(-X0-.1,x)),Math.max(Z0+.1,Math.min(Z0+NZ*C-.1,z)))}if(!shut(g,m,c))return c;const i0=c%NX,k0=c/NX|0;let b=-1,bd=1e9;for(let r=1;r<9;r++){for(let k=-r;k<=r;k++)for(let i=-r;i<=r;i++){const x=i0+i,y=k0+k;if(x<0||y<0||x>=NX||y>=NZ)continue;const q=y*NX+x,d=i*i+k*k;if(!shut(g,m,q)&&d<bd){bd=d;b=q}}if(b>=0)return b}return c};
const cost=new Float32Array(NX*NZ),from=new Int16Array(NX*NZ),heap=[];
const DX=[1,-1,0,0,1,1,-1,-1],DZ=[0,0,1,-1,1,-1,1,-1];
// the corners to walk to one after the other, or null when there is no way
export function way(g,m,x0,z0,x1,z1){const s=near(g,m,x0,z0),e=near(g,m,x1,z1),ex=e%NX,ez=e/NX|0;cost.fill(1e9);heap.length=0;cost[s]=0;from[s]=-1;
  const h=c=>Math.hypot(c%NX-ex,(c/NX|0)-ez),push=(f,c)=>{let i=heap.push([f,c])-1;while(i){const p=i-1>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}},
    pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;for(;;){let k=i*2+1;if(k>=heap.length)break;if(k+1<heap.length&&heap[k+1][0]<heap[k][0])k++;if(heap[i][0]<=heap[k][0])break;[heap[i],heap[k]]=[heap[k],heap[i]];i=k}}return t};
  push(h(s),s);let ok=false;while(heap.length){const[f,c]=pop();if(c===e){ok=true;break}if(f>cost[c]+h(c)+.01)continue;const cx=c%NX,cz=c/NX|0;for(let d=0;d<8;d++){const x=cx+DX[d],z=cz+DZ[d];if(x<0||z<0||x>=NX||z>=NZ)continue;const q=z*NX+x;if(shut(g,m,q)||(d>3&&(shut(g,m,cz*NX+x)||shut(g,m,z*NX+cx))))continue;const k=cost[c]+(d>3?1.414:1);if(k<cost[q]-1e-4){cost[q]=k;from[q]=c;push(k+h(q),q)}}}
  if(!ok)return null;const L=[];for(let c=e;c>=0;c=from[c])L.push([X0+(c%NX+.5)*C,Z0+((c/NX|0)+.5)*C]);L.reverse();
  // pull it straight
  const out=[];let i=0;while(i<L.length-1){let j=L.length-1;while(j>i+1&&!clear(g,m,L[i][0],L[i][1],L[j][0],L[j][1],0))j--;out.push(L[j]);i=j}return out}
// where he walks now, on his way to (x,z). st: his own memory of the way; t: ms
export function nextStep(st,g,m,px,pz,x,z,t){
  if(clear(g,m,px,pz,x,z)){st.L=null;return null}
  if(!st.L||Math.hypot(x-st.x,z-st.z)>.5||(m!==st.m&&t>st.t+300)){if(st.L===null&&st.fail&&t<st.t+500)return null;st.L=way(g,m,px,pz,x,z);st.fail=!st.L;st.x=x;st.z=z;st.m=m;st.t=t}
  const L=st.L;if(!L)return null;while(L.length&&Math.hypot(L[0][0]-px,L[0][1]-pz)<.3)L.shift();while(L.length>1&&clear(g,m,px,pz,L[1][0],L[1][1],.2))L.shift();return L[0]||null}
