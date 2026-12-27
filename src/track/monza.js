// Monza as it is today, built over the circuit's model: the pit building with its white arched roof and glass tower, the main
// grandstand under one long sloping roof, open scaffold stands full of red shirts (on the footprints of the model's stands,
// data/monza_sites.json), boards along the barriers and paint on the tarmac where the real ones are, with our own brands.
// Places are [track sample, metres from the centreline (+ = right), height over the road]. Nothing here is solid.
import{signText}from'../brand.js';
import * as THREE from 'three';
import{Mesh,canvas,dist}from'./hotel.js';
import{shiftOf}from'./reshape.js';

let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,pick=a=>a[rnd()*a.length|0];
const FONT='"Gill Sans","Gill Sans MT",Optima,"Segoe UI",sans-serif',mix=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];

// ---- pictures
// four rows of people, 16 m long and 1.2 m high each: mostly red shirts, some with their arms up
const crowd=()=>canvas(2048,512,(g,W,H)=>{seed=21;g.clearRect(0,0,W,H);const RED=['#c3101d','#a90c18','#d81e28','#8f0a14','#c3101d','#b5121d'],OTH=['#ececea','#ececea','#17181c','#e8bf1c','#20335f','#ff8a1c','#3b4048','#7f95a8'],SK=['#e0ac84','#c98d62','#f0c49c','#8a5a3a','#d49a70'];
  for(let r=0;r<4;r++){const y1=(r+1)*H/4;for(let k=0;k<34;k++){if(rnd()<.05)continue;const x=(k+.5+(rnd()-.5)*.35)*W/34,up=rnd()<.36,h=(up?92:70)+rnd()*14,y=y1-h,c=rnd()<.68?pick(RED):pick(OTH),s=pick(SK),w=19+rnd()*5;
    g.fillStyle='#20242c';g.fillRect(x-w*.8,y1-30,w*1.6,30);
    if(rnd()<.3){g.strokeStyle=c;g.lineWidth=9;g.lineCap='round';for(const d of rnd()<.6?[-1,1]:[1]){const ex=x+d*(w+4+rnd()*8),ey=y-4-rnd()*14;g.beginPath();g.moveTo(x+d*w*.8,y+30);g.lineTo(ex,Math.max(y1-126,ey)+10);g.stroke();g.fillStyle=s;g.beginPath();g.arc(ex,Math.max(y1-124,ey)+6,5,0,7);g.fill()}}
    g.fillStyle=c;g.beginPath();g.roundRect(x-w,y+22,w*2,h-34,9);g.fill();g.fillStyle='rgba(0,0,0,.22)';g.fillRect(x+w*.35,y+26,w*.65,h-42);if(rnd()<.35){g.fillStyle=rnd()<.6?'#f2d21a':'#fff';g.fillRect(x-7,y+34,13,9)}
    g.fillStyle=s;g.beginPath();g.ellipse(x,y+12,8.5,11,0,0,7);g.fill();g.fillStyle=rnd()<.55?pick(['#c3101d','#c3101d','#f4f4f2','#111']):pick(['#1c1410','#3a2416','#6b4a2a','#111']);g.beginPath();g.ellipse(x,y+7,9.6,8,0,Math.PI,7);g.fill()}}});
const seats=()=>canvas(256,64,(g,W,H)=>{seed=9;g.fillStyle='#3a2022';g.fillRect(0,0,W,H);for(let k=0;k<420;k++){g.fillStyle=pick(['#8a1019','#6d0d15','#a5151f','#2a2c32','#b9a99c','#4a1417']);g.fillRect(rnd()*W,rnd()*H,5,9)}});
const heads=()=>canvas(512,128,(g,W,H)=>{seed=14;g.fillStyle='#4c4a4a';g.fillRect(0,0,W,H);for(let k=0;k<26;k++){const x=(k+.5+(rnd()-.5)*.4)*W/26,y=H*(.42+rnd()*.16);g.fillStyle=rnd()<.68?pick(['#c3101d','#a90c18','#8f0a14']):pick(['#ececea','#17181c','#e8bf1c','#3b4048']);g.beginPath();g.ellipse(x,y,9,34,0,0,7);g.fill();g.fillStyle=pick(['#1c1410','#6b4a2a','#c3101d','#e0ac84']);g.beginPath();g.ellipse(x,y,5,17,0,0,7);g.fill()}});
const scaff=()=>canvas(256,256,(g,W,H)=>{g.clearRect(0,0,W,H);g.strokeStyle='#8b9196';g.lineWidth=9;g.strokeRect(0,0,W,H);g.lineWidth=5;for(const[a,b,c,d]of[[0,0,W,H],[W,0,0,H],[0,H/2,W,H/2],[W/2,0,W/2,H]]){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()}});
const glazing=()=>canvas(512,128,(g,W,H)=>{seed=4;for(let k=0;k<8;k++){const v=.7+rnd()*.6,G=g.createLinearGradient(0,0,0,H);G.addColorStop(0,`rgb(${70*v|0},${104*v|0},${118*v|0})`);G.addColorStop(.5,`rgb(${28*v|0},${48*v|0},${56*v|0})`);G.addColorStop(1,`rgb(${14*v|0},${24*v|0},${28*v|0})`);g.fillStyle=G;g.fillRect(k*W/8,0,W/8,H)}g.fillStyle='#d9dddd';for(let k=0;k<8;k++)g.fillRect(k*W/8,0,4,H);g.fillRect(0,H*.72,W,3)});
const shell=()=>canvas(256,256,(g,W,H)=>{g.fillStyle='#f1f2f1';g.fillRect(0,0,W,H);g.strokeStyle='rgba(110,118,124,.5)';g.lineWidth=3;for(const[a,b,c,d]of[[0,0,W,0],[0,0,0,H],[0,0,W,H]]){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()}});
const word=(bg,fg,txt,line)=>()=>canvas(1024,128,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);if(line){g.fillStyle=line;g.fillRect(0,0,W,7);g.fillRect(0,H-7,W,7)}g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';let s=92;do g.font=`700 ${s}px ${FONT}`;while(g.measureText(txt).width>W*.80&&(s-=4)>20);signText(g,txt,W/2,H*.55,W*.86)});
const BRAND={ms:word('#f7c600','#14141c','MINDSTRIKE'),msk:word('#111216','#f7c600','MINDSTRIKE'),kvp:word('#3a1d92','#ffffff','KIRAVAULT'),kvg:word('#0b8045','#ffffff','KIRAVAULT'),kvn:word('#0b1e4d','#ffffff','KIRAVAULT'),kvr:word('#c4101c','#ffffff','KIRAVAULT'),kvw:word('#f3f4f2','#0b1e4d','KIRAVAULT','#0b1e4d'),lmk:word('#101113','#ffffff',"LA' MARA"),lmg:word('#0a4a2c','#e3bd4c',"LA' MARA"),gp:word('#101113','#ffffff',"GRAN PREMIO D'ITALIA",'#c4101c')};
// cloth hung over the front rail of the stands by the fans
const cloth=()=>canvas(2048,128,(g,W,H)=>{const C=[['#c3101d','#fff','FORZA MONZA'],['#f2f2ee','#c3101d','TIFOSI'],['#c3101d','#f7d21a','SEMPRE FORZA'],['#0b7a3e','#fff','KIRAVAULT']];C.forEach(([b,f,t],i)=>{const x=i*W/4;g.fillStyle='#26282c';g.fillRect(x,0,W/4,H);g.fillStyle=b;g.fillRect(x+14,4,W/4-28,H-12);g.fillStyle=f;g.font=`900 58px ${FONT}`;g.textAlign='center';g.textBaseline='middle';signText(g,t,x+W/8,H*.5,W/4-60)})});

// boards on the barriers: from sample, to sample, side (-1 left), brands in turn, samples per brand
const BOARDS=[[1111,1163,1,['ms']],[1096,1224,-1,['ms']],[1226,1278,-1,['kvr','kvw'],4],[1210,1282,1,['ms','msk'],4],[116,176,-1,['kvp'],5],[120,151,1,['lmk'],5],[222,262,-1,['kvg'],5],[345,398,-1,['lmk','lmk','kvg'],5],[352,398,1,['lmk'],5],[436,478,-1,['kvn'],5],[496,540,-1,['kvr','kvw'],5],[596,622,1,['kvw'],5],[726,776,-1,['kvn'],5],[736,782,1,['lmk','gp'],5],[866,936,-1,['ms','msk'],5],[944,1012,-1,['kvr','kvw'],5],[1014,1092,-1,['kvn','kvw'],5],[1000,1058,1,['gp','lmk'],5]];
// no catch fence here: under the old oval's bridge, the open run-off of the last corner, and the pit side [from, to, side]
const NOFENCE=[[652,673,-1],[652,673,1],[983,1062,-1],[1090,1166,1],[0,62,1]];
export const monzaBoards=(i,s,n)=>[i,i+n].some(k=>(k>1090||k<70)||BOARDS.some(b=>b[2]===s&&k>=b[0]-4&&k<=b[1]+4));

// the green run-off at the corner exits (track.js MODEL_PAVE: tarmac, not grass), laid over the ground: top(x,z,near) = its height
export function paintRunoff(T,top){const m=new Mesh,S=T.step,C=9;for(const{z}of T.pave||[]){if(!z.paint)continue;const s=z.paint,G=[],U=[];
    // behind a kerb the paint starts under its back edge
    const W0=[];for(let d=z.from;d<=z.to;d+=1.25){const u=d/S,i=Math.floor(u),f=u-i,a=T.pts[T.M(i)],b=T.pts[T.M(i+1)],n=T.nrm(T.M(i)),w=T.edge?T.edge[s<0?'l':'r']:T[s<0?'wl':'wr'];let v=w[T.M(i)]*(1-f)+w[T.M(i+1)]*f+(T.edge?.07:.02);if(T.__kerb)for(let l=v+2;l>v-1.6;l-=.08)if(T.__kerb(a[0]+(b[0]-a[0])*f+n[0]*l*s,a[1]+(b[1]-a[1])*f+n[1]*l*s)){v=Math.max(v,v+(l-v)*.93);break}W0.push(v)}
    for(let d=z.from;d<=z.to;d+=1.25){const u=d/S,i=Math.floor(u),f=u-i,a=T.pts[T.M(i)],b=T.pts[T.M(i+1)],n=T.nrm(T.M(i)),q=T.nrm(T.M(i+1)),w0=W0[G.length],k=Math.min(1,(d-z.from)/22,(z.to-d)/22),e=T.elev[T.M(i)]*(1-f)+T.elev[T.M(i+1)]*f,R=[];
      for(let c=0;c<=C;c++){const l=s*(w0+(.05+3.9*Math.sqrt(Math.max(0,k)))*c/C),x=a[0]+(b[0]-a[0])*f+(n[0]+(q[0]-n[0])*f)*l,y=a[1]+(b[1]-a[1])*f+(n[1]+(q[1]-n[1])*f)*l;R.push([x,(top(x,y,e)??e)+.034,y])}G.push(R);U.push(d)}
    m.grid(G,(a,c)=>[U[a]/9,c/C],s<0)}
  if(!m.p.length)return null;const t=canvas(1024,256,(g,W,H)=>{seed=5;g.fillStyle='#0a6a3b';g.fillRect(0,0,W,H);for(let k=0;k<2600;k++){g.fillStyle=`rgba(${rnd()<.5?'0,30,16':'70,150,110'},${rnd()*.16})`;g.fillRect(rnd()*W,rnd()*H,4+rnd()*40,1+rnd()*2)}for(let k=0;k<9;k++){g.fillStyle=`rgba(12,14,14,${.05+rnd()*.12})`;g.fillRect(rnd()*W,rnd()*H*.6,200+rnd()*300,5)}g.fillStyle='#e9ebe6';g.fillRect(0,0,W,9)});
  const mt=new THREE.MeshStandardMaterial({map:t,side:THREE.DoubleSide,roughness:.72,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-8}),g=m.geo(),o=new THREE.Mesh(g,mt);mt.name='mz_green';o.name='mz_green';o.receiveShadow=true;o.castShadow=false;return{mesh:o,dispose(){g.dispose();mt.dispose();t.dispose()}}}

export function buildMonza(T,root,D){const own=[],G=new THREE.Group();G.name='monza_sites';T.__addTrees=[];const DS=THREE.DoubleSide;
  const std=(name,o)=>{const m=new THREE.MeshStandardMaterial({side:DS,roughness:.7,...o});m.name='mz_'+name;own.push(m);if(o.map)own.push(m.map);return m};
  const M={crowd:std('crowd',{map:crowd(),alphaTest:.4,roughness:.95}),seat:std('seat',{map:seats(),roughness:.95}),step:std('step',{map:heads(),roughness:.95}),scaff:std('scaff',{map:scaff(),alphaTest:.35,roughness:.5,metalness:.3}),steel:std('steel',{color:0xb9bdc0,roughness:.4,metalness:.35}),white:std('white',{color:0xe9eae8,roughness:.45}),roof:std('roof',{map:shell(),roughness:.38}),
    glass:std('glass',{map:glazing(),roughness:.08,metalness:.25}),rail:std('rail',{color:0xa8c4c4,transparent:true,opacity:.28,depthWrite:false,forceSinglePass:true,roughness:.08}),dark:std('dark',{color:0x17191c,roughness:.5}),conc:std('conc',{color:0x9b9a95,roughness:.9}),cloth:std('cloth',{map:cloth(),roughness:.9})};
  for(const k in BRAND)M[k]=std('b_'+k,{map:BRAND[k](),roughness:.5});
  const NOCAST=/^(ramp|fence|post|rail|glass|crowd|cloth|scaff|seat)$/,site=(name,f)=>{const S={};f(new Proxy(S,{get:(t,k)=>t[k]||=new Mesh}));for(const k in S){const g=S[k].geo(),o=new THREE.Mesh(g,M[k]);own.push(g);o.name='mz_'+name+'_'+k;o.receiveShadow=true;o.castShadow=!NOCAST.test(k)&&!BRAND[k];G.add(o)}};
  // a point: track sample u (parts of a sample too), metres from the centreline, height over the road
  const P=(u,l,h)=>{const i=Math.floor(u),f=u-i,a=T.pts[T.M(i)],b=T.pts[T.M(i+1)],n=T.nrm(T.M(i)),m=T.nrm(T.M(i+1)),e=T.elev[T.M(i)]*(1-f)+T.elev[T.M(i+1)]*f;return[a[0]+(b[0]-a[0])*f+(n[0]+(m[0]-n[0])*f)*l,e+h,a[1]+(b[1]-a[1])*f+(n[1]+(m[1]-n[1])*f)*l]};

  const c0=T.pts[T.M(1133)],a0=T.ang(T.M(1133)),ca=Math.cos(a0),sa=Math.sin(a0);
  const SH=shiftOf(T.id),MC=u=>T.edge?T.edge.c[T.M(Math.round(u))]:0,PW=(u,l,h)=>P(u,SH.fwd(u<560?u+T.N:u,l-MC(u)),h);   // the pit side: places as before it was moved closer to the track

  // ---- the model's own ones make way: old stands, the top of the pit building, the tents of the paddock, two timing posts
  const mv=([x,z])=>{const p=((x-c0[0])*ca+(z-c0[1])*sa)/T.step,q=-(x-c0[0])*sa+(z-c0[1])*ca,m=p>-47&&p<69&&q>0?SH.fwd(1133+p,q)-q:0;return[x-sa*m,z+ca*m]};
  const R=D.stands.map(s=>{const[A,B]=s.f.map(mv),L=dist(A,B),t=[(B[0]-A[0])/L,(B[1]-A[1])/L],C=mv(s.b[0]),o=(C[0]-A[0])*-t[1]+(C[1]-A[1])*t[0],n=o>0?[-t[1],t[0]]:[t[1],-t[0]];return{...s,A,t,n,L,W:Math.abs(o)}});
  // more open stands: before the Parabolica, by the end of the main straight, and the low ones along the way out of the Parabolica
  const line=(u0,u1,l,W,y0,y1)=>{const a=P(u0,l-MC(u0),0),b=P(u1,l-MC(u1),0),A=[a[0],a[2]],B=[b[0],b[2]],L=dist(A,B),t=[(B[0]-A[0])/L,(B[1]-A[1])/L],m=P((u0+u1)/2,l+Math.sign(l)*5,0),o=(m[0]-A[0])*-t[1]+(m[2]-A[1])*t[0],n=o>0?[-t[1],t[0]]:[t[1],-t[0]],g=T.elev[T.M(Math.round((u0+u1)/2))];return{A,t,n,L,W,g,y:[g+y0,g+y1],u:u0}};
  const X=[line(868,934,-21,13,2.6,9),line(66,103,-23,12,2.4,8),line(1043,1058,22.5,8,1.7,4.6),line(1060,1090,24.5,8,1.7,4.6)];
  const SIGN=/_(24|2[89]|3[0-4]|40|5[3578]|6[02-6]|7[0-6])$/;const inRect=(r,x,z,a,f,b)=>{const dx=x-r.A[0],dz=z-r.A[1],p=dx*r.t[0]+dz*r.t[1],q=dx*r.n[0]+dz*r.n[1];return p>-a&&p<r.L+a&&q>-f&&q<r.W+b};
  const pit=(x,z)=>{const p=(x-c0[0])*ca+(z-c0[1])*sa,q=-(x-c0[0])*sa+(z-c0[1])*ca;return[p,SH.inv(1133+p/T.step,q)]};
  const discs=[1102.5,62].map(u=>P(u,-11,5));   // the old round boards on poles
  const posts=[1103,62].map(u=>P(u,-14,0));
  {const v=new THREE.Vector3(),SOFT=/^logoansa(_(7[7-9]|8[0-8]|14|15|16|17|9|3|1|2))?$/,POST=/^logoansa_(7|8|24|26|27|51|57|62|73|75|76)$/;root.updateMatrixWorld(true);
   root.traverse(o=>{if(!o.isMesh||!o.geometry.index||!o.material||SOFT.test(o.material.name))return;const nm=o.material.name;if(/_(37|38|39)$/.test(nm)){o.visible=false;return}   // the old crowd still tells the flags and the sound where people are
     if(/_(10|2[01235])$/.test(nm))return;const Q=o.geometry.attributes.position,I=o.geometry.index.array,keep=[],mixd=/_(9[345])$|^Merged/.test(nm);
     for(let k=0;k<I.length;k+=3){let x=0,y=0,z=0;for(let j=0;j<3;j++){v.fromBufferAttribute(Q,I[k+j]).applyMatrix4(o.matrixWorld);x+=v.x/3;y+=v.y/3;z+=v.z/3}
       let out=false;for(const r of R.concat(X))if(y>r.g+(mixd?.9:.45)&&y<r.y[1]+14&&inRect(r,x,z,5,SIGN.test(nm)?r.W<15.5&&r.W>12?9:5:3.2,9)){out=true;break}
       if(!out){const[p,q]=pit(x,z),h=y-T.elev[T.M(1133+Math.max(-60,Math.min(60,Math.round(p/T.step))))];if(p>-178&&p<168&&(q>33&&q<54&&h>4.2||/_(4|5)$/.test(nm)&&q>=50&&q<140))out=true}
       if(!out)for(const c of discs)if(Math.hypot(x-c[0],z-c[2])<8&&y>c[1])out=true;
       if(!out&&POST.test(nm))for(const c of posts)if(Math.hypot(x-c[0],z-c[2])<19)out=true;
       if(!out)keep.push(I[k],I[k+1],I[k+2])}
     if(keep.length<I.length)o.geometry.setIndex(keep)})}
  T.__noTree=(x,z)=>R.some(r=>inRect(r,x,z,4,8,r.W*.6+4))||X.some(r=>inRect(r,x,z,4,8,5))||(([p,q])=>p>-190&&p<175&&q>30&&q<115)(pit(x,z));

  // ---- a stand: rows of steps with people, aisles, cloth on the front rail; back and sides of scaffold, or a roof
  const stand=(S,r,{D:dep,rise,main,b='kvr'})=>{const{A,t,n,L}=r,y0=r.y[0]-.5,rows=Math.round(dep/.92),dz=dep/rows,dh=rise/rows,g=r.g-.4,at=(p,q,y)=>[A[0]+t[0]*p+n[0]*q,y,A[1]+t[1]*p+n[1]*q],yt=y0+rise,nb=Math.max(1,Math.round(L/15)),bay=L/nb;
    for(let k=0;k<rows;k++){const q=k*dz,y=y0+k*dh;S.seat.quad(at(0,q,y),at(L,q,y),at(L,q,y+dh),at(0,q,y+dh),[0,0],[L/5,0],[L/5,.6],[0,.6]);{const o=k*.31%1;S.step.quad(at(0,q,y+dh),at(L,q,y+dh),at(L,q+dz,y+dh),at(0,q+dz,y+dh),[o,0],[o+L/13,0],[o+L/13,1],[o,1])}
      for(let j=0;j<nb;j++){const p0=j*bay+.65,p1=(j+1)*bay-.65,u0=(k*.37+j*.61)%1,v=((k*7+j*3)%4)/4,q1=q+dz*.55;S.crowd.quad(at(p0,q1,y+dh-.12),at(p1,q1,y+dh-.12),at(p1,q1-.08,y+dh+1.13),at(p0,q1-.08,y+dh+1.13),[u0,v],[u0+(p1-p0)/16,v],[u0+(p1-p0)/16,v+.25],[u0,v+.25])}}
    // front wall, rail with cloth, banner of the circuit's partner along the foot
    S.conc.quad(at(0,0,g),at(L,0,g),at(L,0,y0+.1),at(0,0,y0+.1));S.cloth.quad(at(0,-.12,y0-.15),at(L,-.12,y0-.15),at(L,-.12,y0+1.0),at(0,-.12,y0+1.0),...r.rd?[[L/38,0],[0,0],[0,1],[L/38,1]]:[[0,0],[L/38,0],[L/38,1],[0,1]]);
    for(const p of[0,L]){for(let k=0;k<rows;k++){const q=k*dz,y=y0+(k+1)*dh;(main?S.white:S.scaff).quad(at(p,q,g),at(p,q+dz,g),at(p,q+dz,y),at(p,q,y),[q/3,0],[(q+dz)/3,0],[(q+dz)/3,(y-g)/3],[q/3,(y-g)/3])}S.steel.bar([at(p,0,y0+1.1),at(p,dep,yt+1.1)],.05,.05,5)}
    const u=L/8.8,B=r.rd?[[u,0],[0,0],[0,1],[u,1]]:[[0,0],[u,0],[u,1],[0,1]];
    if(!main){S.scaff.quad(at(0,dep,g),at(L,dep,g),at(L,dep,yt),at(0,dep,yt),[0,0],[L/3,0],[L/3,(yt-g)/3],[0,(yt-g)/3]);S[b].quad(at(0,dep,yt+1.1),at(L,dep,yt+1.1),at(L,dep,yt+2.2),at(0,dep,yt+2.2),...B);S.white.quad(at(0,dep+.05,yt+1.1),at(L,dep+.05,yt+1.1),at(L,dep+.05,yt+2.2),at(0,dep+.05,yt+2.2));S.scaff.quad(at(0,dep,yt),at(L,dep,yt),at(L,dep,yt+1.1),at(0,dep,yt+1.1),[0,0],[L/3,0],[L/3,.3],[0,.3]);for(let j=0;j<=nb;j++)S.steel.bar([at(j*bay,dep+.05,g),at(j*bay,dep+.05,yt+3.6)],.07,.07,5);return}
    // one long thin roof, lifted towards the track and drawn out into a point at its end
    const N=Math.max(2,Math.round(L/6)),s=r.rd?1:-1,E=k=>{const f=s>0?1-k/N:k/N,p=k/N*L,w=f**3,x=(s>0?-1:1)*9*w;return[[p+x,-5.5-2*w,yt+7.6+3.2*w],[p+x*.2,dep+2.5,yt+3.9+.8*w]]};
    const top=[],bot=[];for(let k=0;k<=N;k++){const[a,c]=E(k),ro=[],ru=[];for(let j=0;j<=5;j++){const f=j/5,p=a[0]+(c[0]-a[0])*f,q=a[1]+(c[1]-a[1])*f,y=a[2]+(c[2]-a[2])*f;ro.push(at(p,q,y));ru.push(at(p,q,y-.25-1.0*Math.sin(Math.PI*Math.min(1,f*1.25))**.7))}top.push(ro);bot.push(ru)}
    S.roof.grid(top,(a,c)=>[a*1.5,c]);S.white.grid(bot);
    {const nt=Math.max(1,Math.round(L/8.8)),e=p=>{const f=Math.min(N-1e-6,Math.max(0,p*N)),k=Math.floor(f),A=top[k][0],B=top[k+1][0];return A.map((v,i)=>v+(B[i]-v)*(f-k))};for(let j=0;j<nt;j++)for(let q=0;q<2;q++){const a=e((j+q/2)/nt),c=e((j+(q+1)/2)/nt),u0=r.rd?1-q/2:q/2,u1=r.rd?u0-.5:u0+.5;S[(j>>1)%2?'msk':'ms'].quad([a[0],a[1]-1.25,a[2]],[c[0],c[1]-1.25,c[2]],[c[0],c[1]+.05,c[2]],[a[0],a[1]+.05,a[2]],[u0,0],[u1,0],[u1,1],[u0,1])}}
    for(let j=0;j<=nb;j++){const p=Math.min(L-.3,Math.max(.3,j*bay)),k=Math.round(p/L*N),f=top[k];S.white.bar([at(p,dep*.93,g),at(p,dep*.93,yt+4)],.26,.22,8);S.white.bar([at(p,dep*.93,yt+.6),[f[1][0],f[1][1]-1,f[1][2]]],.17,.12,6);S.white.bar([at(p,dep+2,g),at(p,dep+2,yt+3.6)],.16,.14,6)}
    S.glass.quad(at(0,dep+.3,yt-3.2),at(L,dep+.3,yt-3.2),at(L,dep+.3,yt+3.4),at(0,dep+.3,yt+3.4),[0,0],[L/16,0],[L/16,2],[0,2]);S.white.quad(at(0,dep+.3,g),at(L,dep+.3,g),at(L,dep+.3,yt-3.2),at(0,dep+.3,yt-3.2))};
  // seen from the track, does the front edge run from right to left? (then its writing is turned round)
  const turned=r=>{const o=[-r.n[0],-r.n[1]];return r.t[0]*o[1]-r.t[1]*o[0]<0};
  const boards=['kvr','kvn','lmk','kvg','kvw'];
  R.forEach((r,i)=>{r.rd=turned(r);const main=[15,3,7,11,12].includes(i);if(i===0||i===6)return;   // the two on the pit side are part of the new pit building
    const k=main?1.12:Math.min(1.75,Math.max(1.15,17/r.W)),dep=r.W*k,rise=(r.y[1]-r.y[0])*k*(main?1.02:.98);site('stand'+i,S=>stand(S,r,{D:dep,rise,main,b:boards[i%5]}))});
  X.forEach((r,i)=>{r.rd=turned(r);site('extra'+i,S=>stand(S,r,{D:r.W,rise:r.y[1]-r.y[0],b:['lmk','kvr','kvw','kvn'][i]}))});

  // ---- the pit building: two glass floors with terraces over the garages, under a white arched roof with two gardens
  const strip=(S,m,u0,u1,du,f,tu,rev)=>{for(let u=u0;u<u1-1e-6;u+=du){const w=Math.min(u1,u+du),[a,b]=f(u),[c,d]=f(w),x0=(u-u0)*T.step/tu,x1=(w-u0)*T.step/tu,k=rev?-1:1;S[m].quad(PW(u,...a),PW(w,...c),PW(w,...d),PW(u,...b),[k*x0,0],[k*x1,0],[k*x1,1],[k*x0,1])}};
  const block=(name,u0,u1,H,vault)=>site(name,S=>{const F=33.3,K=53,fl=[4.35,4.35+H,4.35+2*H];
    for(let i=0;i<3;i++){const y=fl[i];strip(S,'white',u0,u1,2,()=>[[F,y],[K,y]],8);if(i<2){strip(S,'white',u0,u1,2,()=>[[F,y+.35],[K,y+.35]],8);
        for(let u=u0,k=0;u<u1-.1;u+=8,k++)strip(S,i?['kvn','lmk'][k%2]:['ms','msk'][k%2],u,Math.min(u1,u+8),2,()=>[[F-.05,y-.45],[F-.05,y+.75]],10,true);
        strip(S,'rail',u0,u1,2,()=>[[F,y+.75],[F,y+1.45]],8);strip(S,'glass',u0,u1,2,()=>[[36.6,y+.35],[36.6,y+H]],16);strip(S,'glass',u0,u1,2,()=>[[K,y+.35],[K,y+H]],16);
        for(const[l,v]of[[34.1,0],[35,.5]])for(let u=u0+.4;u<u1-3;u+=3.6){const a=PW(u,l,y+.3),b=PW(u+3.2,l,y+.3),x=u*.29%1;S.crowd.quad(a,b,[b[0],b[1]+1.35,b[2]],[a[0],a[1]+1.35,a[2]],[x,v],[x+1,v],[x+1,v+.25],[x,v+.25])}}
      for(const u of[u0,u1])if(i<2)S.glass.quad(PW(u,36.6,y+.35),PW(u,K,y+.35),PW(u,K,y+H),PW(u,36.6,y+H),[0,0],[1,0],[1,1],[0,1])}
    for(let u=u0;u<=u1+.01;u+=2.5)S.steel.bar([PW(u,F+.25,4.4),PW(u,F+.25,fl[2])],.11,.11,6);
    if(!vault)return;const NA=14,V=(u,a)=>{const s=a/NA;return PW(u,31.4+23.4*s,fl[2]+.25+4.9*Math.sin(Math.PI*s)**.75)},hole=(u,a)=>a>=5&&a<=9&&vault.some(([p,q])=>u>=p&&u<q);
    for(let u=u0;u<u1-.01;u++)for(let a=0;a<NA;a++){if(hole(u,a)&&a<9)continue;S.roof.quad(V(u,a),V(u+1,a),V(u+1,a+1),V(u,a+1),[0,0],[2,0],[2,.8],[0,.8])}
    for(let u=u0;u<=u1+.01;u+=5)S.white.bar(Array.from({length:NA+1},(_,a)=>{const p=V(u,a);p[1]+=.1;return p}),.16,.16,5);
    strip(S,'white',u0,u1,2,()=>[[31.35,fl[2]-.15],[31.35,fl[2]+.45]],8);
    for(const u of[u0,u1])for(let a=0;a<NA;a++){const p=V(u,a),q=V(u,a+1);S.glass.quad([p[0],PW(u,33,fl[2])[1],p[2]],[q[0],PW(u,33,fl[2])[1],q[2]],q,p,[a/6,0],[(a+1)/6,0],[(a+1)/6,1],[a/6,1])}
    for(const[p,q]of vault){for(const u of[p,q])S.white.bar([5,6,7,8,9].map(a=>V(u,a)),.4,.4,6);for(const a of[5,9])S.white.bar(Array.from({length:q-p+1},(_,k)=>V(p+k,a)),.4,.4,6);
      seed=33;for(let u=p+1;u<q-.4;u+=1.5){const c=PW(u,41+rnd()*4.5,fl[2]);T.__addTrees.push({x:c[0],z:c[2],y:c[1]+.1,h:8+rnd()*2.6,w:5})}}});
  block('pit',1104,1163,3.9,[[1116,1126],[1141,1152]]);block('club',1173,1196,3.5,null);
  // a row of white tents on the smaller building
  site('tents',S=>{for(let u=1173;u<1196;u+=2){const c=PW(u+1,42,16.6),k=[PW(u,32.8,11.5),PW(u+2,32.8,11.5),PW(u+2,52.5,11.5),PW(u,52.5,11.5)];k.forEach((a,i)=>{const b=k[(i+1)%4],n=6,g=[];for(let j=0;j<=n;j++){const f=j/n,e=f*f*.55+f*.45,q=[a,b].map(p=>[p[0]+(c[0]-p[0])*f,p[1]+(c[1]-p[1])*e,p[2]+(c[2]-p[2])*f]);g.push(q)}S.white.grid(g)});for(const p of k.slice(0,2))S.steel.bar([[p[0],p[1]-3.4,p[2]],p],.1,.1,5)}});
  // round glass tower: floors of glass between white rings
  const tower=(name,u,l,r,h0,n,H)=>site(name,S=>{const c=PW(u,l,0),N=32,ring=(k,y)=>Array.from({length:N+1},(_,i)=>{const a=i/N*6.2832;return[c[0]+Math.cos(a)*k,c[1]+y,c[2]+Math.sin(a)*k]});
    if(h0>.5)S.conc.grid([ring(r*.62,-.3),ring(r*.62,h0)]);for(let i=0;i<n;i++){const y=h0+i*H;S.white.grid([ring(.05,y),ring(r+.45,y),ring(r+.45,y+.55),ring(r,y+.55)]);S.glass.grid([ring(r,y+.55),ring(r,y+H)],(a,b)=>[b/N*3,a])}
    const y=h0+n*H;S.white.grid([ring(r,y),ring(r+1.1,y+.1),ring(r+1.1,y+.7),ring(.05,y+.9)]);S.rail.grid([ring(r+.8,y+.7),ring(r+.8,y+1.7)]);S.steel.bar([[c[0],c[1]+y,c[2]],[c[0],c[1]+y+7,c[2]]],.12,.05,6)});
  tower('tower_pit',1101.6,43,8.4,0,5,3.9);tower('tower_line',1103.5,-24.5,4.6,5.4,5,3.4);
  // team houses in the paddock
  site('paddock',S=>{const C=['msk','kvn','lmg','kvr','kvg','kvw','lmk','kvp'];let k=0;for(const l of[66,92])for(let u=1104;u<1160;u+=8){const m=C[k++%8],H=8.4,q=(a,b,h)=>PW(u+a,l+b,h-.6),W=6.2;for(const[A,B]of[[[0,0],[W,0]],[[W,0],[W,13]],[[W,13],[0,13]],[[0,13],[0,0]]]){S.glass.quad(q(...A,0),q(...B,0),q(...B,H-2.6),q(...A,H-2.6),[0,0],[2,0],[2,2],[0,2]);const s=A[1]===B[1]?3:1.3;S[m].quad(q(...A,H-2.6),q(...B,H-2.6),q(...B,H),q(...A,H),[s,0],[0,0],[0,1],[s,1])}S.white.quad(q(0,0,H),q(W,0,H),q(W,13,H),q(0,13,H))}});

  // ---- the yellow arches: over the end of the main straight, and over the track where the pit wall begins
  for(const[name,u,a,b]of[['arch',106,-T.wl[106]-4.6,T.wr[106]+4.6],['arch_pit',1114,-12.2,10.8]])site(name,S=>{const y0=6.4,y1=9,d=.22,q=(l,h,s)=>P(u+s*d,l,h),n=(b-a)/2;for(const s of[-1,1])for(let i=0;i<2;i++){const l0=a+n*i,l1=l0+n;S.ms.quad(q(l0,y0,s),q(l1,y0,s),q(l1,y1,s),q(l0,y1,s),...(s<0?[[0,0],[1,0],[1,1],[0,1]]:[[1,0],[0,0],[0,1],[1,1]]))}
    for(const h of[y0,y1])S.dark.quad(q(a,h,-1),q(b,h,-1),q(b,h,1),q(a,h,1));for(const l of[a,b]){for(const s of[-1,1])S.dark.bar([q(l,-.4,s*1.6),q(l,y1,s*1.6)],.24,.2,6);for(let h=.6;h<y0;h+=1.4)S.dark.bar([q(l,h,-1.6),q(l,h+1.2,1.6)],.07,.07,4)}});

  // ---- the model's plain gantries get their boards, on both faces: sample, bottom, top, then left and right end of the face
  // towards the cars and of the one behind it [metres past the sample, metres from the centreline]
  for(const[u,y0,y1,b,...e]of[[176,6.2,9,'kvr',[4.01,-12.7],[4.23,11.9],[5.24,-12.7],[5.46,11.9]],[401,6.46,9.33,'lmk',[.7,-10.7],[.32,14.9],[2.04,-10.7],[1.54,14.9]],[546,6.88,9.86,'kvn',[1.21,-15.3],[.86,12.3],[2.55,-15.3],[2.17,12.3]],[706,6.98,9.64,'msk',[1.38,-12.3],[.34,11.2],[2.74,-12.3],[1.64,11.2]],[893,7.05,10,'kvw',[2.05,-12.8],[2.03,11.8],[4.08,-12.8],[4.05,11.8]]])site('gantry'+u,S=>{
    const c=T.pts[u],n=T.nrm(u),q=T.pts[T.M(u+1)],s=Math.sign((q[0]-c[0])*-n[1]+(q[1]-c[1])*n[0])||1,at=(p,o,y)=>[c[0]+n[0]*p[1]-n[1]*s*(p[0]+o),T.elev[u]+y,c[1]+n[1]*p[1]+n[0]*s*(p[0]+o)],mid=(A,B)=>[(A[0]+B[0])/2,(A[1]+B[1])/2];
    for(const[A,B,o,f]of[[e[0],e[1],-.09,1],[e[2],e[3],.09,0]])for(const[C,D]of[[A,mid(A,B)],[mid(A,B),B]])S[b].quad(at(C,o,y0),at(D,o,y0),at(D,o,y1),at(C,o,y1),...(f?[[0,0],[1,0],[1,1],[0,1]]:[[1,0],[0,0],[0,1],[1,1]]))});

  // ---- boards along the barriers: they follow the barrier wherever it is smooth
  const wall=(u,s)=>{const p=T.pts[T.M(u)],n=T.nrm(T.M(u));return T.walls.rayDist(p[0],p[1],n[0]*s,n[1]*s,34,T.elev[T.M(u)])};
  const DONE={'-1':new Set,1:new Set},along=(u0,u1,s,brands,every=3)=>site('boards'+u0+(s<0?'l':'r'),S=>{const Q=[];for(let u=u0;u<=u1;u++){const d=wall(u,s);Q.push(d>33.5?null:d-.16)}
    for(let k=0;k<Q.length-1;k++){const a=Q[k],b=Q[k+1];if(a==null||b==null||Math.abs(a-b)>.8)continue;DONE[s].add(T.M(u0+k));const m=brands[Math.floor(k/every)%brands.length],g=(u,l)=>T.ground.heightAt(T.M(u),s*Math.min(38,l-1.2)),tl=every*T.step/Math.max(1,Math.round(every*T.step/7.5)),x0=k*T.step/tl,x1=(k+1)*T.step/tl,A=P(u0+k,s*a,0),B=P(u0+k+1,s*b,0),ya=g(u0+k,a),yb=g(u0+k+1,b),w=s<0?1:-1;
      S[m].quad([A[0],ya+.1,A[2]],[B[0],yb+.1,B[2]],[B[0],yb+1.12,B[2]],[A[0],ya+1.12,A[2]],[w*x0,0],[w*x1,0],[w*x1,1],[w*x0,1])}});
  for(const b of BOARDS)along(...b);
  // and everywhere else, so no bare metal rail is left: 50 m a brand, in the same order round the lap
  const REST=['kvn','ms','kvw','lmk','kvg','msk','kvr','kvw','lmg'];
  // (measured every 1.25 m and at several heights: the rail dips and steps back at the marshals' openings)
  // the red and white tyre stacks in front of it stay in sight
  const TY=new Set,cell=(x,z)=>Math.floor(x)*1e5+Math.floor(z),v3=new THREE.Vector3;root.updateMatrixWorld(true);
  root.traverse(o=>{if(o.isMesh&&/^logoansa_1[57]$/.test(o.material.name)){const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){v3.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);TY.add(cell(v3.x,v3.z))}}});
  const tyres=(x,z)=>{for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)if(TY.has(cell(x+a,z+b)))return true;return false};
  const Q=4,NQ=T.N*Q,MQ=k=>(k+NQ)%NQ;
  for(const s of[-1,1]){const W=[];
    for(let k=0;k<NQ;k++){const i=k/Q|0,p=P(k/Q,0,0),n=T.nrm(i),m=T.nrm(T.M(i+1)),f=k%Q/Q,nx=n[0]+(m[0]-n[0])*f,nz=n[1]+(m[1]-n[1])*f;let d=58;if(!DONE[s].has(i)||!DONE[s].has(T.M(i-1)))for(const h of[.5,.15,-.3,.9])d=Math.min(d,T.walls.rayDist(p[0],p[2],nx*s,nz*s,58,p[1]+h));W.push(d<57.5?d:null)}
    for(let k=0;k<NQ;k++){const a=W[MQ(k-1)],b=W[k],c=W[MQ(k+1)];if(a!=null&&c!=null&&Math.abs(a-c)<.8&&(b==null||Math.abs(b-(a+c)/2)>1))W[k]=(a+c)/2}   // a single stray reading
    const E=k=>{k=MQ(k);const l=W[k]-.16,p=P(k/Q,s*l,0);return[p[0],T.ground.at(k/Q|0,k%Q/Q,s*Math.min(56,l-1.2),T.step).z,p[2]]},up=(p,h)=>[p[0],p[1]+h,p[2]],tl=7.1/T.step*Q,w=s<0?1:-1;
    for(let c=0;c<T.N;c+=60)site('rest'+c+(s<0?'l':'r'),S=>{for(let k=c*Q;k<Math.min(T.N,c+60)*Q;k++){const i=k/Q|0,a=W[k],b=W[MQ(k+1)];if(DONE[s].has(i)||a==null||b==null||Math.abs(a-b)>1.7)continue;
      const A=E(k),B=E(k+1),x0=k%(10*Q)/tl,x1=(k%(10*Q)+1)/tl;if(Math.abs(A[1]-B[1])>.6||tyres((A[0]+B[0])/2,(A[2]+B[2])/2))continue;
      S[REST[(Math.floor(i/10)+(s<0?0:4))%REST.length]].quad(up(A,.1),up(B,.1),up(B,1.12),up(A,1.12),[w*x0,0],[w*x1,0],[w*x1,1],[w*x0,1])}})}

  // ---- paint on the tarmac between the straight and the pit wall
  const flat=(name,map,col)=>{const m=new THREE.MeshStandardMaterial({map:map||null,color:col??0xffffff,side:DS,roughness:.75,transparent:true,opacity:.93,depthWrite:false,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-24});m.name='mz_'+name;own.push(m);if(map)own.push(map);return m},lay=(m,mt,n)=>{if(!m.p.length)return;const g=m.geo(),o=new THREE.Mesh(g,mt);own.push(g);o.name='mz_'+n;o.castShadow=false;o.receiveShadow=true;o.renderOrder=-4;G.add(o)};
  const gz=(u,l)=>{const i=Math.floor(u);return T.ground.at(T.M(i),u-i,l,T.step).z+.016},on=(u,l)=>{const p=P(u,l,0);return[p[0],gz(u,l),p[2]]};
  const big=(bg,fg,t)=>canvas(1024,256,(g,W,H)=>{if(bg){g.fillStyle=bg;g.fillRect(0,0,W,H)}else g.clearRect(0,0,W,H);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font=`italic 900 170px ${FONT}`;signText(g,t,W/2,H*.54,W*.88);if(bg){seed=2;g.globalCompositeOperation='destination-out';for(let k=0;k<700;k++){g.fillStyle=`rgba(0,0,0,${rnd()*.35})`;g.fillRect(rnd()*W,rnd()*H,rnd()*26,1.5)}}});
  const pads=[[flat('pad_y',big('#f7c600','#14141c','MINDSTRIKE')),new Mesh],[flat('pad_k',big(null,'#f7c600','MINDSTRIKE')),new Mesh]];
  let k=0;for(let u=1109;u<1158;u+=5.6,k++){const d=wall(Math.round(u+2),1),l0=T.wr[T.M(Math.round(u))]+.9,l1=Math.min(l0+2.4,d-.5);if(l1-l0<1.4)continue;const m=pads[k%2][1],n=4,Ln=(l1-l0)*4.6/T.step;for(let i=0;i<n;i++){const a=u+i*Ln/n,b=u+(i+1)*Ln/n;m.quad(on(a,l0),on(b,l0),on(b,l1),on(a,l1),[1-i/n,0],[1-(i+1)/n,0],[1-(i+1)/n,1],[1-i/n,1])}}
  for(const[mt,m]of pads)lay(m,mt,'pads');

  // the model's finish line lies 8 cm over the road before it, with an open slit between: a low ramp of tarmac closes it
  M.ramp=std('ramp',{color:new THREE.Color(.031,.0335,.0365),roughness:.92});site('finish',S=>{const q=(l,f,h)=>{const p=P(T.N-1+f,l,0);return[p[0],T.elev[0]+h,p[2]]};S.ramp.quad(q(-5.2,.52,-.03),q(8.6,.52,-.03),q(8.6,.76,.045),q(-5.2,.76,.045))});
  // ---- the catch fence: steel mesh on slim posts right behind the barriers, almost all the way round
  const FH=3.6,BEND=.55,wire=canvas(512,1024,(g,W,H)=>{g.fillStyle='#000';g.fillRect(0,0,W,H);g.strokeStyle='#d8d8d8';g.lineWidth=2.2;const n=14,cw=W/n,m=Math.round(H/cw/FH*1.0),ch=H/(m*FH|0);   // woven diamonds, ~7 cm
    for(let k=-60;k<n+60;k++)for(const q of[1,-1]){g.beginPath();g.moveTo(k*cw,0);g.lineTo(k*cw+q*H/ch*cw,H);g.stroke()}
    g.fillStyle='#fff';for(const h of[.02,.25,.5,.74,.985])g.fillRect(0,H*h-4,W,8)});
  wire.colorSpace=THREE.NoColorSpace;wire.wrapS=THREE.RepeatWrapping;wire.wrapT=THREE.ClampToEdgeWrapping;wire.anisotropy=8;own.push(wire);
  M.fence=std('fence',{color:0x8d9499,alphaMap:wire,transparent:true,depthWrite:false,forceSinglePass:true,roughness:.6,metalness:.2});M.post=std('post',{color:0x7c8388,roughness:.55,metalness:.3});
  for(const s of[-1,1]){const W=[];for(let i=0;i<T.N;i++){const p=T.pts[i],n=T.nrm(i),d=T.walls.rayDist(p[0],p[1],n[0]*s,n[1]*s,60,T.elev[i]+.5);W.push(NOFENCE.some(q=>q[2]===s&&i>=q[0]&&i<=q[1])||!(d<46)?null:d)}
    // short holes in the measured barrier are bridged; a single stray reading is dropped
    for(let i=0;i<T.N;i++){const a=W[T.M(i-1)],b=W[i],c=W[T.M(i+1)];if(a!=null&&b!=null&&c!=null&&Math.abs(a-c)<2.5&&Math.abs(b-(a+c)/2)>2)W[i]=(a+c)/2}
    for(let i=0;i<T.N;i++)if(W[i]==null&&W[T.M(i-1)]!=null&&!NOFENCE.some(q=>q[2]===s&&i>=q[0]&&i<=q[1])){let k=1;while(k<40&&W[T.M(i+k)]==null)k++;const a=W[T.M(i-1)],b=W[T.M(i+k)];if(k<40&&Math.abs(a-b)<4)for(let q=0;q<k;q++)W[T.M(i+q)]=a+(b-a)*(q+1)/(k+1)}
    const at=i=>{const l=W[T.M(i)]+.4,p=P(i,s*l,0),n=T.nrm(T.M(i));return{l,x:p[0],z:p[2],y:T.ground.heightAt(T.M(i),s*Math.min(38,l-1.2)),nx:n[0]*s,nz:n[1]*s}};
    for(let c=0;c<T.N;c+=40)site('fence'+c+(s<0?'l':'r'),S=>{for(let i=c;i<Math.min(T.N,c+40);i++){if(W[i]==null)continue;const A=at(i),next=W[T.M(i+1)]!=null&&Math.abs(W[i]-W[T.M(i+1)])<7;
      const pt=(q,h,o)=>[q.x-q.nx*o,q.y+h,q.z-q.nz*o],post=q=>{S.post.bar([pt(q,-.3,-.05),pt(q,FH-.7,-.05)],.09,.09,4);S.post.bar([pt(q,FH-.7,-.05),pt(q,FH,BEND-.05)],.07,.07,4)};post(A);if(!next)continue;
      const B=at(i+1),L=Math.hypot(A.x-B.x,A.z-B.z),u0=0,u1=Math.max(1,Math.round(L)),v=1-.7/FH*.98,t=[[.35,0,.35/FH,0],[FH-.7,0,v,0],[FH,BEND,1,0]];
      if(L>7.5)for(let k=1,n=Math.ceil(L/5);k<n;k++){const f=k/n,m={};for(const y in A)m[y]=A[y]+(B[y]-A[y])*f;post(m)}
      for(let k=0;k<2;k++){const[h0,o0,v0]=t[k],[h1,o1,v1]=t[k+1];S.fence.quad(pt(A,h0,o0),pt(B,h0,o0),pt(B,h1,o1),pt(A,h1,o1),[u0,v0],[u1,v0],[u1,v1],[u0,v1])}}})}
  root.add(G);return{dispose(){own.forEach(o=>o.dispose())}}}
