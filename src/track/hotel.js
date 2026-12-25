// The W Hotel over the Yas Marina track, built here from the real footprint (data/yas_hotel.json, OpenStreetMap outline):
// two buildings of white curved floors with green glass, a white bridge with an oval window across the track, slanted
// columns, and over it all the shell: a steel lattice holding thousands of small glass diamonds, lit lavender at night.
// It takes the place of the plain hotel in the circuit's model; day / dusk / night colours are in venue.js.
import * as THREE from 'three';

const BASE=9.2,FH=3.6,NF=7,BAY=4;
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0);
const ccw=p=>area(p)>0?p:p.slice().reverse();
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function clean(p,d=.05){const q=[];for(const a of p)if(!q.length||dist(a,q[q.length-1])>d)q.push(a);if(dist(q[0],q[q.length-1])<d)q.pop();return q}
// corners become curves (at most m metres are taken from each side)
function round(p,m,n=3){for(let k=0;k<n;k++){const q=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length],L=dist(a,b),f=Math.min(.25,m/L);q.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],[b[0]-(b[0]-a[0])*f,b[1]-(b[1]-a[1])*f])});p=q;m/=2}return clean(p)}
function inset(p,d){return p.map((b,i)=>{const a=p[(i+p.length-1)%p.length],c=p[(i+1)%p.length],l1=dist(a,b)||1,l2=dist(b,c)||1,n1=[-(b[1]-a[1])/l1,(b[0]-a[0])/l1],n2=[-(c[1]-b[1])/l2,(c[0]-b[0])/l2],v=[n1[0]+n2[0],n1[1]+n2[1]],s=Math.max(.7,Math.hypot(...v)),k=2/(s*s)*.5*s;return[b[0]+v[0]/s*d*Math.min(1.3,k*s/1),b[1]+v[1]/s*d*Math.min(1.3,k*s/1)]})}
function half(p,o,n){const r=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length],da=(a[0]-o[0])*n[0]+(a[1]-o[1])*n[1],db=(b[0]-o[0])*n[0]+(b[1]-o[1])*n[1];if(da>=0)r.push(a);if((da>=0)!==(db>=0)){const f=da/(da-db);r.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f])}});return clean(r)}
export function resample(p,n){const s=[0];for(let i=1;i<p.length;i++)s.push(s[i-1]+dist(p[i],p[i-1]));const L=s[s.length-1],o=[];let k=0;for(let i=0;i<n;i++){const u=L*i/(n-1);while(k<p.length-2&&s[k+1]<u)k++;const f=(u-s[k])/((s[k+1]-s[k])||1);o.push(p[k].map((v,c)=>v+(p[k+1][c]-v)*f))}return o}
function smooth(a,r){const n=a.length,o=[];for(let i=0;i<n;i++){let s=0,w=0;for(let k=-r;k<=r;k++){const j=i+k,h=.5+.5*Math.cos(Math.PI*k/(r+1)),v=j<0?2*a[0]-a[-j]:j>=n?2*a[n-1]-a[2*n-2-j]:a[j];s+=h*v;w+=h}o.push(s/w)}return o}

// a growing list of faces of one material
export class Mesh{constructor(){this.p=[];this.u=[];this.i=[]}
  quad(a,b,c,d,ua=[0,0],ub=[1,0],uc=[1,1],ud=[0,1]){const k=this.p.length/3;this.p.push(...a,...b,...c,...d);this.u.push(...ua,...ub,...uc,...ud);this.i.push(k,k+1,k+2,k,k+2,k+3)}
  // wall round a closed outline (counter-clockwise in x,z): its outside is visible
  wall(p,y0,y1,tu=1,v0=0,v1=1){let d=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length],e=d+dist(a,b);this.quad([b[0],y0,b[1]],[a[0],y0,a[1]],[a[0],y1,a[1]],[b[0],y1,b[1]],[e/tu,v0],[d/tu,v0],[d/tu,v1],[e/tu,v1]);d=e})}
  cap(p,y,up){const k=this.p.length/3,T=THREE.ShapeUtils.triangulateShape(p.map(a=>new THREE.Vector2(...a)),[]);for(const a of p){this.p.push(a[0],y,a[1]);this.u.push(a[0]/8,a[1]/8)}
    for(const[a,b,c]of T){const s=(p[b][0]-p[a][0])*(p[c][1]-p[a][1])-(p[c][0]-p[a][0])*(p[b][1]-p[a][1]);(s>0)===up?this.i.push(k+a,k+c,k+b):this.i.push(k+a,k+b,k+c)}}
  // smooth sheet from a grid of points
  grid(G,uv,flip,loop){const k=this.p.length/3,m=G[0].length;G.forEach((r,a)=>r.forEach((q,b)=>{this.p.push(...q);this.u.push(...(uv?uv(a,b):[a,b]))}));for(let a=0;a<G.length-1;a++)for(let b=0;b<(loop?m:m-1);b++){const q=k+a*m+b,w=k+a*m+(b+1)%m,e=q+m,r=w+m;flip?this.i.push(q,w,e,w,r,e):this.i.push(q,e,w,w,e,r)}}
  // round bar through points
  bar(pts,r0,r1=r0,s=8){const up=new THREE.Vector3(0,1,0),V=pts.map(q=>new THREE.Vector3(...q)),G=V.map((q,i)=>{const t=V[Math.min(i+1,V.length-1)].clone().sub(V[Math.max(0,i-1)]).normalize(),a=new THREE.Vector3().crossVectors(t,Math.abs(t.y)>.95?new THREE.Vector3(1,0,0):up).normalize(),b=new THREE.Vector3().crossVectors(t,a),r=r0+(r1-r0)*i/(V.length-1);return Array.from({length:s},(_,k)=>{const w=k/s*6.2832;return[q.x+(a.x*Math.cos(w)+b.x*Math.sin(w))*r,q.y+(a.y*Math.cos(w)+b.y*Math.sin(w))*r,q.z+(a.z*Math.cos(w)+b.z*Math.sin(w))*r]})});this.grid(G,null,true,true)}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setIndex(this.i);g.computeVertexNormals();return g}}

// ---- pictures
export function canvas(w,h,f,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t}
// 8 bays x 4 floors of hotel rooms: dark glass doors, white frames, curtains; and which of them are lit
export function rooms(){seed=7;const lit=[],W=1024,H=512,bw=W/8,bh=H/4;for(let k=0;k<32;k++)lit.push(rnd()<.3?.35+.65*rnd():0);
  const each=(g,f)=>{for(let r=0;r<4;r++)for(let b=0;b<8;b++)f(b*bw,r*bh,lit[r*8+b],r*8+b)};
  return[canvas(W,H,g=>{g.fillStyle='#8f9693';g.fillRect(0,0,W,H);each(g,(x,y)=>{g.fillStyle='#0b1416';g.fillRect(x+7,y+12,bw-14,bh-14);g.fillStyle='#89908d';for(const q of[.34,.66])g.fillRect(x+bw*q-2,y+12,4,bh-14)})}),
    canvas(W,H,g=>{g.fillStyle='#000';g.fillRect(0,0,W,H);each(g,(x,y,l,k)=>{if(!l){g.fillStyle='#030406';g.fillRect(x+7,y+12,bw-14,bh-14);return}const w=k%3?[255,196,128]:[255,222,180],G=g.createLinearGradient(0,y+12,0,y+bh);G.addColorStop(0,`rgb(${w.map(v=>v*l|0)})`);G.addColorStop(1,`rgb(${w.map(v=>v*l*.45|0)})`);g.fillStyle=G;g.fillRect(x+7,y+12,bw-14,bh-14);
      g.fillStyle='rgba(30,18,10,.55)';const c=(bw-14)*(.12+.2*(k*.37%1));g.fillRect(x+7,y+12,c,bh-14);g.fillRect(x+bw-7-c*.7,y+12,c*.7,bh-14);g.fillStyle='#000';for(const q of[.34,.66])g.fillRect(x+bw*q-2,y+12,4,bh-14)})})]}
// white tiled ground floors with black louvre screens, 32 m long
const base=()=>canvas(1024,296,(g,W,H)=>{seed=3;const tx=W/20,ty=H/6;for(let y=0;y<6;y++)for(let x=0;x<20;x++){const v=205+rnd()*14|0;g.fillStyle=`rgb(${v},${v},${v-3})`;g.fillRect(x*tx,y*ty,tx,ty)}g.fillStyle='rgba(70,72,74,.55)';for(let x=0;x<20;x++)g.fillRect(x*tx,0,1.6,H);for(let y=0;y<6;y++)g.fillRect(0,y*ty,W,1.6);
  for(const[a,b]of[[3,9],[13,17]]){g.fillStyle='#17191b';g.fillRect(a*tx,ty*1.5,(b-a)*tx,ty*3);g.fillStyle='#aeb0ae';for(let k=0;k<9;k++)g.fillRect(a*tx,ty*1.5+k*ty*3/9,(b-a)*tx,ty*.13)}g.fillStyle='#24282a';g.fillRect(10*tx,ty*3.4,tx*1.6,ty*2.6)});
function oval(){const f=glow=>(g,W,H)=>{seed=5;g.fillStyle=glow?'#000':'#05121c';g.fillRect(0,0,W,H);if(glow){const G=g.createLinearGradient(0,0,0,H);G.addColorStop(0,'#c9a2ff');G.addColorStop(.55,'#8a5be0');G.addColorStop(1,'#ffcf9a');g.fillStyle=G;g.fillRect(0,0,W,H)}
    g.fillStyle=glow?'#120a18':'#04080c';for(let k=0;k<26;k++){const x=rnd()*W,h=H*(.24+.05*rnd());g.fillRect(x,H*.92-h,9,h);g.beginPath();g.arc(x+4.5,H*.92-h-5,5.5,0,7);g.fill()}
    g.fillStyle=glow?'#050308':'#1d2a31';for(let k=0;k<=18;k++)g.fillRect(k*W/18-2,0,4,H);g.fillRect(0,H*.5-2,W,4)};return[canvas(1024,160,f(0)),canvas(1024,160,f(1))]}
const sign=()=>canvas(1024,160,(g,W,H)=>{g.fillStyle='#06301c';g.fillRect(0,0,W,H);g.fillStyle='#d8b34a';g.font='600 74px "Gill Sans","Gill Sans MT",Optima,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText("LA' MARA",W/2,H/2+4)});
const lattice=()=>canvas(128,128,(g,S)=>{g.fillStyle='#000';g.fillRect(0,0,S,S);g.strokeStyle='#fff';g.lineWidth=15;for(const k of[-1,0,1])for(const d of[-1,1]){g.beginPath();g.moveTo(k*S+(d<0?S*2:-S),-S);g.lineTo(k*S+(d<0?-S:S*2),S*2);g.stroke()}},false);

// the marina's buildings: sandy stone, deep shaded terraces, dark glass; 8 bays x 8 floors, and the lit ones
export function cityPics(){const f=glow=>(g,W,H)=>{seed=11;const bw=W/8,bh=H/8;g.fillStyle=glow?'#000':'#cdbb9c';g.fillRect(0,0,W,H);if(!glow)for(let k=0;k<2600;k++){g.fillStyle=`rgba(${rnd()<.5?'120,100,70':'255,240,210'},${.04+.05*rnd()})`;g.fillRect(rnd()*W,rnd()*H,2+rnd()*18,2)}
    for(let r=0;r<8;r++)for(let b=0;b<8;b++){const x=b*bw,y=r*bh,lit=rnd()<.34,k=.3+.7*rnd(),warm=rnd()<.7,wide=(b+r*0)%4!==3,x0=x+bw*(wide?.08:.3),w=bw*(wide?.84:.4);
      if(glow){if(lit){const c=(warm?[255,190,120]:[255,224,186]).map(v=>v*k|0),G=g.createLinearGradient(0,y+bh*.16,0,y+bh*.8);G.addColorStop(0,`rgb(${c})`);G.addColorStop(1,`rgb(${c.map(v=>v*.5|0)})`);g.fillStyle=G;g.fillRect(x0+4,y+bh*.2,w-8,bh*.56);g.fillStyle='#000';g.fillRect(x+bw/2-1.5,y+bh*.2,3,bh*.56)}continue}
      g.fillStyle='#4d4336';g.fillRect(x0,y+bh*.12,w,bh*.66);g.fillStyle='#0c1316';g.fillRect(x0+4,y+bh*.22,w-8,bh*.54);g.fillStyle='#8c8474';g.fillRect(x+bw/2-1.5,y+bh*.22,3,bh*.54);if(wide){g.fillStyle='#e2d4b8';g.fillRect(x0-3,y+bh*.76,w+6,bh*.17);g.fillStyle='rgba(60,45,25,.5)';g.fillRect(x0-3,y+bh*.93,w+6,3)}}};return[canvas(1024,1024,f(0)),canvas(1024,1024,f(1))]}

// ---- the shell's surface: one cell = one glass diamond, drawn sharp at any distance
// uE: 0 by day, 1 at night; uC the light's colour (drifts slowly between lavender, violet and blue); inner: only bars
function shellMat(inner,tm,st){const m=new THREE.MeshStandardMaterial({name:inner?'shell_bars':'shell',side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:inner,roughness:.32,metalness:0,envMapIntensity:1});
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,{uLT:tm,uE:st.e,uSky:st.sky});sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vL;').replace('#include <begin_vertex>','#include <begin_vertex>\nvL=uv;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vL;uniform float uLT,uE,uSky;float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float cov(float d,float w,float a){return clamp((w-d)/max(a,1e-4)+.5,0.,1.)*min(1.,2.*w/max(a,1e-4));}`)
     .replace('#include <color_fragment>',`#include <color_fragment>
  vec2 q=vec2(vL.x+vL.y,vL.x-vL.y),f=fract(q),e=min(f,1.-f),fw=fwidth(q);vec2 id=floor(q);float r1=h2(id),r2=h2(id+17.3),lod=clamp(max(fw.x,fw.y)*1.6-.15,0.,1.);
  float bar=max(cov(e.x,${inner?'.035':'.05'},fw.x),cov(e.y,${inner?'.035':'.05'},fw.y));vec2 nq=f-floor(f+.5);float nd=length(nq),aw=max(fw.x,fw.y),node=clamp((.105-nd)/max(aw,1e-4)+.5,0.,1.)*min(1.,.05/max(aw*aw,1e-4));
  float pane=${inner?'0.':'min(clamp((e.x-.115)/max(fw.x,1e-4)+.5,0.,1.),clamp((e.y-.115)/max(fw.y,1e-4)+.5,0.,1.))'};pane=${inner?'0.':'mix(pane,.62,lod)'};
  float inS=gl_FrontFacing?0.:1.;vec3 glassC=mix(vec3(.60,.70,.69),vec3(.80,.86,.85),r1),barC=mix(vec3(.80,.81,.81),vec3(.12,.11,.16),uE*.85);
  float pa=mix(mix(.50,.72,r1),.86,uE)*mix(1.,mix(.55,.62,uE),inS);
  diffuseColor.rgb=mix(mix(glassC,vec3(.10,.09,.13),uE),barC,bar);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.17,.18),node*(1.-uE)*.8);diffuseColor.a=max(max(pane*pa,bar*${inner?'.9':'1.'}),node);`)
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.55,.12,pane*(1.-bar)*(1.-uE*.75));')
     .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+(vec3(r1,r2,h2(id+5.1))-.5)*.34*pane*(1.-lod));')
     .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  if(uE>0.){float w=vL.x*.018+uLT*.035,s1=.5+.5*sin(w*6.2832),s2=.5+.5*sin(w*3.7+uLT*.11+1.3);vec3 lc=mix(vec3(.50,.27,1.),vec3(.66,.44,1.),s1);lc=mix(lc,vec3(.17,.20,1.),smoothstep(.62,1.,s2)*.75);
   float rim=1.-abs(dot(normalize(vViewPosition),normal));float tw=.55+.75*r1*r1+.25*r2;
   totalEmissiveRadiance+=lc*uE*(${inner?'bar*.16':'pane*(1.-bar)*tw*mix(.72,1.25,rim)*mix(1.,.6,inS)+bar*.22'}+node*mix(3.6,1.2,lod)${inner?'*.5':''});}`)};
  m.customProgramCacheKey=()=>'yas-shell2'+(inner?'i':'');return m}

export function buildHotel(T,root,D){const own=[],night=!!T.info.env.night,G=new THREE.Group();G.name='w_hotel';
  for(const n of['hotel','hotel_shell','hotel_link']){const o=root.getObjectByName(n);if(o)o.visible=false,o.removeFromParent()}
  const M={slab:new Mesh,rooms:new Mesh,base:new Mesh,fin:new Mesh,rail:new Mesh,white:new Mesh,win:new Mesh,sign:new Mesh},C=D.c,n0=D.n,along=(o)=>[C[0]+n0[0]*o,C[1]+n0[1]*o];
  // buildings
  for(const raw of D.podium){const P=ccw(clean(raw,.3)),sg=Math.sign(P.reduce((s,a)=>s+(a[0]-C[0])*n0[0]+(a[1]-C[1])*n0[1],0)),out=round(P,5),glass=clean(inset(out,1.75),.25);
    const low=inset(half(P,along(sg*16.5),n0.map(v=>v*sg)),.8);M.base.wall(low,-.1,BASE-.35,32);
    for(let k=0;k<=NF;k++){const y=BASE+k*FH,lip=inset(out,.14);M.slab.wall(out,y-.36,y+.02);M.slab.wall(lip,y-.5,y-.36);M.slab.wall(lip,y+.02,y+.16);M.slab.cap(out,y+.02,true);M.slab.cap(lip,y-.5,false);if(k===NF)break;
      M.rooms.wall(glass,y+.02,y+FH-.5,BAY*8,(k%4)/4,(k%4+1)/4);M.rail.wall(inset(out,.3),y+.16,y+1.2);
      // green glass screens between the balconies, every bay
      let d=0,next=BAY*.5;glass.forEach((a,i)=>{const b=glass[(i+1)%glass.length],L=dist(a,b);while(next<d+L){const f=(next-d)/L,x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f,nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;M.fin.quad([x,y+.02,z],[x+nx*1.35,y+.02,z+nz*1.35],[x+nx*1.35,y+FH-.5,z+nz*1.35],[x,y+FH-.5,z]);next+=BAY}d+=L})}}
  // the bridge across the track: white, waisted, an oval window towards the cars, a green sign on the far side
  {const nL=[-D.t[0],-D.t[1]],HL=17.5,sect=q=>({c:along(q*HL),w:6.5+5*Math.abs(q)**2,h:3.5+1.4*q*q,y:11.5+.4*q*q}),Q=[];for(let a=0;a<=36;a++){const s=sect(a/18-1);Q.push(Array.from({length:28},(_,b)=>{const x=b/28*6.2832,cx=Math.cos(x),sy=Math.sin(x),o=s.w*Math.sign(cx)*Math.abs(cx)**.78;return[s.c[0]+nL[0]*o,s.y+s.h*Math.sign(sy)*Math.abs(sy)**.78,s.c[1]+nL[1]*o]}))}
    M.white.grid(Q,null,false,true);
    for(const sd of[1,-1]){const A=[],qm=sd>0?.70:.52,hy=sd>0?2.05:1.7;for(let a=0;a<=32;a++){const u=a/16-1,s=sect(u*qm),y=hy*Math.sqrt(Math.max(0,1-u*u))**(sd>0?1.15:1);A.push(Array.from({length:7},(_,b)=>{const v=(b/3-1)*y,o=s.w*(1-Math.min(.98,Math.abs(v)/s.h)**2.56)**.39+.07;return[s.c[0]+nL[0]*sd*o,s.y+.1+v,s.c[1]+nL[1]*sd*o]}))}
      const w=(sd>0?M.win:M.sign);w.grid(A,(a,b)=>{const u=a/32,y=Math.sqrt(Math.max(0,1-(u*2-1)**2));return[1-u,.5+(b/6-.5)*y]},sd>0)}
    // cone feet either side of the track
    for(const sg of[-1,1])for(const f of[-3.2,3.4]){const p=along(sg*15.2),x=p[0]+nL[0]*f,z=p[1]+nL[1]*f;M.white.bar([[x,-.1,z],[x,4,z],[x,9.4,z]],1.45,.75,20)}}
  // the shell: a flattened arch swept along each building, and one lighter sheet over the track
  const spine=(c,w,ext)=>{const d0=[c[0][0]-c[1][0],c[0][1]-c[1][1]];return{c,w}},tube=(c,w,y,H,pad,wmin,seam)=>{const L=c.slice(1).reduce((s,p,i)=>s+dist(p,c[i]),0),N=Math.round(L/2.2),q=resample(c,N+1),x=smooth(q.map(p=>p[0]),9),z=smooth(q.map(p=>p[1]),9);let W=resample(w.map((v,i)=>[i,v]),N+1).map(p=>p[1]);W=smooth(W,9).map(v=>Math.max(v+pad,wmin));
    const S=[];for(let i=0;i<=N;i++){const a=Math.max(0,i-1),b=Math.min(N,i+1),t=[x[b]-x[a],z[b]-z[a]],l=Math.hypot(...t),s=L*i/N,ed=Math.min(1,Math.min(s,L-s)/Math.min(W[i]*1.15,L/2)),en=seam?Math.sqrt(Math.max(0,1-(1-ed)**2)):1,u=i/N;S.push({c:[x[i],z[i]],n:[-t[1]/l,t[0]/l],w:W[i]*en,y:typeof y==='function'?y(u):y,H:(typeof H==='function'?H(u):H)*(.35+.65*en),u})}return{S,L}};
  const near=(A)=>A.reduce((m,p)=>dist(p,C)<dist(m,C)?p:m),ka=near(D.ce);let kb=near(D.cw);{const l=dist(ka,kb);kb=[kb[0]+(kb[0]-ka[0])/l*8,kb[1]+(kb[1]-ka[1])/l*8]}
  const TT=[tube(D.cw,D.ww,24,20,6,20,true),tube(D.ce,D.we,23,18.5,6,19,true),tube([kb,[(ka[0]+kb[0])/2,(ka[1]+kb[1])/2],ka],[21,16,21],u=>31+3*(2*u-1)**2,u=>8.5+1*(2*u-1)**2,0,10,false)];
  const inside=(t,p)=>{let b=1e9,k;for(const s of t.S){const d=dist(s.c,p);if(d<b){b=d;k=s}}const w=Math.max(k.w,.1);return b<w*.97&&(b/w)**2.4+Math.abs((p[2]-k.y)/k.H)**2.4<.9};
  const tm={value:0},st={e:{value:night?1:0},sky:{value:1}},mats=[shellMat(false,tm,st),shellMat(true,tm,st)],depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,alphaMap:lattice(),alphaTest:.45,side:THREE.DoubleSide});own.push(depth,depth.alphaMap,...mats);
  TT.forEach((t,ti)=>{const link=ti===2,V=link?30:44,arc=link?40:62,CELL=2.6,nv=Math.round(arc/CELL),P=off=>t.S.map((s,a)=>{const lo=link?.03+.10*Math.sin(s.u*Math.PI):-.42+.62*Math.sin(s.u*7.5+.6)**2;return Array.from({length:V+1},(_,b)=>{const w=lo+(Math.PI-2*lo)*b/V,cx=Math.cos(w),sy=Math.sin(w),W=Math.max(.01,s.w-off),H=s.H-off,o=W*Math.sign(cx)*Math.abs(cx)**.8;return[s.c[0]+s.n[0]*o,s.y+H*Math.sign(sy)*Math.abs(sy)**.8,s.c[1]+s.n[1]*o]})});
    for(const inner of[0,1]){const A=P(inner?.95:0),m=new Mesh;m.grid(A,(a,b)=>[t.L*a/(t.S.length-1)/CELL,nv*b/V],true);if(link)m.i=m.i.reduce((o,_,k,I)=>{if(k%3===0){const c=[0,1,2].map(j=>I[k+j]),g=[0,2,1].map(d=>c.reduce((s,q)=>s+m.p[q*3+d],0)/3);if(!inside(TT[0],g)&&!inside(TT[1],g))o.push(...c)}return o},[]);
      const o=new THREE.Mesh(m.geo(),mats[inner]);o.name='shell_'+ti;o.renderOrder=inner?-3:-2;o.customDepthMaterial=depth;o.userData.castDay=!inner;if(inner)o.castShadow=false;o.onBeforeRender=()=>{tm.value=performance.now()/1000%9000};G.add(o);
      if(!inner){for(const b of[0,V]){const rim=A.map(r=>r[b]).filter(p=>!link||(!inside(TT[0],[p[0],p[2],p[1]])&&!inside(TT[1],[p[0],p[2],p[1]])));if(rim.length>2)M.white.bar(rim,.26,.26,7)}
        // slanted columns from the ground to the shell's edge
        if(!link){const Pd=D.podium[ti?0:1],n=t.S.length-1,step=Math.round(26/2.2);for(const b of[0,V])for(let a=7;a<n-7;a+=step){const e=A[a][b];let f=null,bd=1e9;for(const q of resample([...Pd,Pd[0]],400)){const d=dist(q,[e[0],e[2]]);if(d<bd){bd=d;f=q}}
          const cx=t.S[a].c,l=dist(f,cx)||1,x=f[0]+(f[0]-cx[0])/l*.9,z=f[1]+(f[1]-cx[1])/l*.9;let clear=1e9;for(const p of T.pts)clear=Math.min(clear,dist(p,[x,z]));if(clear<15||bd>16)continue;for(const k of[-4,4]){const h=A[Math.max(0,Math.min(n,a+k))][b];M.white.bar([[x,-.1,z],[(x+h[0])/2,h[1]/2,(z+h[2])/2],h],.34,.24,8)}}}}}});
  const std=(name,o)=>{const m=new THREE.MeshStandardMaterial({roughness:.5,...o});m.name=name;own.push(m);for(const k of['map','emissiveMap'])if(o[k])own.push(o[k]);return m},[rm,re]=rooms(),[wm,we]=oval(),sg=sign(),W1=new THREE.Color(1,1,1);
  const add=(k,m,cast=true)=>{const g=M[k].geo(),o=new THREE.Mesh(g,m);o.name='hotel_'+k;o.castShadow=cast;o.receiveShadow=true;G.add(o)};
  add('slab',std('hotel_slab',{color:0xe6e6e4,roughness:.45}));add('rooms',std('hotel_rooms',{map:rm,emissive:W1,emissiveMap:re,roughness:.2}),false);add('base',std('hotel_base',{map:base(),roughness:.55}));add('fin',std('hotel_fin',{color:0x8fb0a8,side:THREE.DoubleSide,roughness:.25}),false);
  add('rail',std('hotel_rail',{color:0x86aca3,transparent:true,opacity:.30,depthWrite:false,forceSinglePass:true,roughness:.08,side:THREE.DoubleSide}),false);add('white',std('white_shell',{color:0xe8e8e6,roughness:.3}));add('win',std('pod_window',{side:THREE.DoubleSide,map:wm,emissive:W1,emissiveMap:we,roughness:.08}),false);add('sign',std('pod_sign',{side:THREE.DoubleSide,map:sg,emissive:W1,emissiveMap:sg,roughness:.3}),false);
  root.add(G);G.traverse(o=>o.isMesh&&own.push(o.geometry));return{dispose(){own.forEach(o=>o.dispose())}}}
