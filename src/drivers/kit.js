// Painted parts of the driver looks, shared by the standing figure (ui/livery.js) and the seated one (cars.js): suit panel shader,
// the logo atlas (every logo, name and flag on the suit in one texture) and the helmet artwork. All drawn on canvases: no downloads per driver.
import * as THREE from 'three';
import{KITS,LOOKS,GLOVES2}from'../data/looks.js';
import{DRIVERS}from'../data/drivers.js';
import{mark}from'./marks.js';
export const DIR='assets/drivers/v3/';
export const lookOf=code=>{const L=LOOKS[code];return L?{...L,code,kit:{...KITS[L.kit],...(GLOVES2[code]||L.gloves?{gloves:GLOVES2[code]||L.gloves}:{}),...(L.boots?{boots:L.boots}:{})},d:DRIVERS.find(d=>d.code===code)}:null};

const texs=new Map(),imgs=new Map();
export function tex(url,srgb){if(!texs.has(url)){const t=new THREE.TextureLoader().load(url);t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;texs.set(url,t)}return texs.get(url)}   // shared, never disposed
const img=f=>{if(!imgs.has(f))imgs.set(f,new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=DIR+f}));return imgs.get(f)};
const LOGO={ms:'wordmark_mindstrike.png',kv:'wordmark_kiravault.png',icon:'sponsor_kiravault.png',lamara:'sponsor_lamara_onsuit.png'};
const logos=async K=>{const A={...LOGO,...K.logos},k=Object.keys(A),v=await Promise.all(k.map(x=>img(A[x])));return Object.fromEntries(k.map((x,i)=>[x,v[i]]))};
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const toTex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=8;return t};

// panels: mask R, G, B pick colours 1..3 over the main colour; the mask is the material's own map
export function panels(mt,mask,cols){
  const U={};cols.forEach((c,i)=>U['uK'+i]={value:new THREE.Color(c)});mt.map=mask;mt.color.set('#fff');
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uK0,uK1,uK2,uK3;')
    .replace('#include <map_fragment>','vec3 km=texture2D(map,vMapUv).rgb;diffuseColor.rgb*=mix(mix(mix(uK0,uK1,km.r),uK2,km.g),uK3,km.b);')};
  mt.customProgramCacheKey=()=>'kit3';mt.needsUpdate=true}

// text fitted into a box; o: {f weight/family, i italic, c fill, e edge colour, ew edge width, ls letter spacing, a align}
function word(g,t,x,y,w,h,o={}){
  if(o.sx){g.save();g.translate(x+w/2,0);g.scale(o.sx,1);word(g,t,-w/2/o.sx,y,w/o.sx,h,{...o,sx:0});g.restore();return}
  const F=s=>`${o.i?'italic ':''}${o.w||900} ${s}px ${o.f||'"Arial Black",Arial'},sans-serif`;let s=h*1.36;g.save();g.textBaseline='alphabetic';g.lineJoin='round';
  if('letterSpacing'in g)g.letterSpacing='0px';g.font=F(s);const ls=o.ls||0,W=()=>{if('letterSpacing'in g)g.letterSpacing=(s*ls)+'px';g.font=F(s);return g.measureText(t).width-s*ls};
  const tall=()=>{g.font=F(s);const q=g.measureText(t);return q.actualBoundingBoxAscent>h};while((W()>w||tall())&&s>6)s*=0.97;const tw=W(),m=g.measureText(t),bh=m.actualBoundingBoxAscent,x0=o.a==='l'?x:x+(w-tw)/2,y0=y+h/2+bh/2;
  if(o.e){g.strokeStyle=o.e;g.lineWidth=(o.ew||0.16)*s;g.strokeText(t,x0,y0)}g.fillStyle=o.c||'#fff';g.fillText(t,x0,y0);g.restore();return{x:x0,w:tw}}
function fit(g,im,x,y,w,h){if(!im)return;const k=Math.min(w/im.naturalWidth,h/im.naturalHeight),a=im.naturalWidth*k,b=im.naturalHeight*k;g.drawImage(im,x+(w-a)/2,y+(h-b)/2,a,b)}
function kira(g,I,x,y,w,h,B){const s=h*0.92;fit(g,I.icon,x,y+(h-s)/2,s,s);word(g,'KIRA VAULT',x+s+h*0.18,y+h*0.1,w-s-h*0.22,h*0.8,{i:1,c:B.ink,e:B.edge,ew:0.2})}   // block colour version for light panels
function jack(g,x,y,w,h){g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle='#012169';g.fillRect(x,y,w,h);const L=(c,lw,p)=>{g.strokeStyle=c;g.lineWidth=lw*h;g.beginPath();for(const[a,b,d,e]of p){g.moveTo(x+a*w,y+b*h);g.lineTo(x+d*w,y+e*h)}g.stroke()},D=[[0,0,1,1],[1,0,0,1]],P=[[.5,0,.5,1],[0,.5,1,.5]];L('#fff',0.2,D);L('#c8102e',0.08,D);L('#fff',0.34,P);L('#c8102e',0.2,P);g.restore()}
function aussie(g,x,y,w,h){   // Australia: small Union Jack, big star under it, the Southern Cross on the right
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle='#0b1f6b';g.fillRect(x,y,w,h);jack(g,x,y,w/2,h/2);g.fillStyle='#fff';
  for(const[u,v,r]of[[0.25,0.75,0.15],[0.75,0.83,0.075],[0.62,0.44,0.075],[0.75,0.18,0.075],[0.87,0.38,0.075],[0.80,0.56,0.04]]){g.beginPath();for(let i=0;i<14;i++){const q=(i%2?0.45:1)*r*h,a=i*Math.PI/7-Math.PI/2;g.lineTo(x+w*u+q*Math.cos(a),y+h*v+q*Math.sin(a))}g.closePath();g.fill()}g.restore()}
function flag(g,F,x,y,w,h,sk=0){if(F==='GB')return jack(g,x,y,w,h);if(F==='AU')return aussie(g,x,y,w,h);if(F.bands){const n=F.bands.length;F.bands.forEach((c,i)=>{const s0=sk*(1-i/n),s1=sk*(1-(i+1)/n);g.fillStyle=c;g.beginPath();g.moveTo(x+s0,y+h*i/n);g.lineTo(x+w+s0,y+h*i/n);g.lineTo(x+w+s1,y+h*(i+1)/n+0.5);g.lineTo(x+s1,y+h*(i+1)/n+0.5);g.fill()});if(F.sun){g.fillStyle=F.sun;g.beginPath();g.arc(x+w/2+sk/2,y+h/2,h*0.12,0,7);g.fill()}return}
  F.forEach((c,i)=>{const a=x+w*i/3,b=x+w*(i+1)/3;g.fillStyle=c;g.beginPath();g.moveTo(a+sk,y);g.lineTo(b+sk+0.6,y);g.lineTo(b+0.6,y+h);g.lineTo(a,y+h);g.fill()})}

const tint=(im,c)=>{const q=canvas(im.naturalWidth,im.naturalHeight),g=q.getContext('2d');g.drawImage(im,0,0);g.globalCompositeOperation='source-in';g.fillStyle=c;g.fillRect(0,0,q.width,q.height);q.naturalWidth=q.width;q.naturalHeight=q.height;return q};   // white lettering in another colour
const bullPair=(g,I,x,y,w,h,o={})=>{fit(g,o.white?I.bullsW:I.bulls,x,y,w,h*0.60);fit(g,tint(I.rb,o.c||'#e01c2b'),x+w*0.04,y+h*0.66,w*0.92,h*0.34)};   // bulls over the lettering

const slotsP=new Map(),slots=K=>{const f=`slots${K.slots?'_'+K.slots:''}.json`;if(!slotsP.has(f))slotsP.set(f,fetch(DIR+f).then(r=>r.json()));return slotsP.get(f)};
// logos of the Red Bull suit: the bulls and team lettering stay, every other sponsor is one of the game's own
function redbullSuit({on,T},L,I,last,num){
  const red='#e01c2b',yel='#fdc010',ink='#131b33',B=(n,f)=>on(n,(x,y,w,h)=>f(x+w*0.03,y+h*0.05,w*0.94,h*0.9)),oval=(g,t,x,y,w,h,o)=>{g.fillStyle=yel;g.beginPath();g.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,7);g.fill();g.strokeStyle=red;g.lineWidth=h*0.05;g.beginPath();g.ellipse(x+w/2,y+h/2,w/2-h*0.09,h/2-h*0.09,0,0,7);g.stroke();word(g,t,x+w*0.13,y+h*0.28,w*0.74,h*0.44,{c:ink,...o})};
  B('title',(x,y,w,h,g=on.g)=>word(g,'KIRA VAULT',x,y,w,h,{f:'Eurostile,"Arial Black"',c:'#eef1f6',sx:1.42}));B('bulls',(x,y,w,h)=>fit(on.g,I.bulls,x,y,w,h));B('rb',(x,y,w,h)=>fit(on.g,tint(I.rb,red),x,y,w,h));B('collar',(x,y,w,h)=>bullPair(on.g,I,x,y,w,h));
  for(const n of['r1','l1'])B(n,(x,y,w,h)=>fit(on.g,I.icon,x,y,w,h));B('r2',(x,y,w,h)=>fit(on.g,I.lamara,x,y,w,h));T('r3','MINDSTRIKE',{i:1});B('l2',(x,y,w,h)=>oval(on.g,'SHANIX',x,y,w,h,{f:'Georgia'}));T('l3',"La' Mara",{f:'Arial',w:700});T('l4','MINDSTRIKE',{f:'Georgia',ls:0.06});
  on('beltL',(x,y,w,h)=>{flag(on.g,L.flag,x+4,y+h*0.2,h*0.95,h*0.6);word(on.g,(L.belt||last),x+h*1.2,y+h*0.2,w-h*1.3,h*0.6,{f:'Arial',ls:0.05,a:'l',w:700})});B('beltR',(x,y,w,h)=>word(on.g,'SHANIX',x,y+h*0.12,w,h*0.7,{f:'Georgia',ls:0.1}));
  T('backName',last,{f:'Arial',ls:0.1,w:700});B('backSp',(x,y,w,h)=>word(on.g,'KIRA VAULT',x,y,w,h,{f:'Eurostile,"Arial Black"',c:'#eef1f6',sx:1.1}));
  for(const s of'LR'){on('arm'+s,(x,y,w,h)=>{const g=on.g,q=h/5,r=(i,f)=>f(x+4,y+i*q+q*0.13,w-8,q*0.74);r(0,(a,b,c,d)=>fit(g,I.icon,a,b,c,d));r(1,(a,b,c,d)=>word(g,"La' Mara",a,b,c,d,{f:'Arial',w:700}));
      r(2,(a,b,c,d)=>{g.fillStyle=yel;g.fillRect(a,b,c,d);word(g,'MINDSTRIKE',a+6,b+d*0.2,c-12,d*0.6,{i:1,c:red})});r(3,(a,b,c,d)=>oval(g,'SHANIX',a,b,c,d,{f:'Georgia'}));r(4,(a,b,c,d)=>word(g,'KIRA VAULT',a,b,c,d,{i:1}))});
    on('fore'+s,(x,y,w,h)=>{const g=on.g,im=I.bulls,k=im.naturalWidth/2,sx=s==='L'?k:0;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();const H=w*0.98*im.naturalHeight/k;g.drawImage(im,sx,0,k,im.naturalHeight,x+w*0.01,y+(h-H)/2,w*0.98,H);g.restore()});
    T('shoulder'+s,num,{i:1,c:'#4c5a7c'},0.16,0.2);T('shin'+s,'SHANIX',{f:'Georgia',ls:0.1,c:'#cfd5e2'});T('leg'+s,s==='R'?'KIRA VAULT':'MINDSTRIKE',{f:'Eurostile,"Arial Black"',c:'#dfe4ee',ls:0.02},0.02,0.12)}}
// black Mercedes suit: the star and team name stay, every sponsor is one of the game's own
function mercedesSuit({on,T},L,I,last,num){
  const w='#eef1f5',st=tint(I.star,'#f4f6f9'),B=(n,f)=>on(n,(x,y,a,b)=>f(x+a*0.03,y+b*0.05,a*0.94,b*0.9)),ar={f:'Arial',w:700,c:w};
  B('title',(x,y,a,b)=>word(on.g,'KIRA VAULT',x,y,a,b,{f:'Montserrat,"Arial Black"',c:w,sx:1.16}));for(const n of['r1','backStar'])B(n,(x,y,a,b)=>fit(on.g,st,x,y,a,b));T('r2','MERCEDES',{...ar,ls:0.16});T('r3','SHANIX',{f:'Georgia',c:w,ls:0.06});T('r4','MINDSTRIKE',{i:1,c:w});
  B('l1',(x,y,a,b)=>fit(on.g,I.icon,x,y,a,b));T('l2','KIRA VAULT',{...ar,ls:0.08});T('l3',"La' Mara",ar);B('l4',(x,y,a,b)=>{const g=on.g;g.strokeStyle=w;g.lineWidth=b*0.06;g.strokeRect(x+4,y+4,a-8,b*0.5);word(g,'MINDSTRIKE',x,y+b*0.66,a,b*0.28,{i:1,c:w})});B('collar',(x,y,a,b)=>fit(on.g,I.icon,x,y,a,b));
  on('flag',(x,y,a,b)=>flag(on.g,L.flag,x+2,y+2,a-4,b-4));T('beltL','#'+num+' '+last,{...ar,w:800});T('backName',last,{...ar,ls:0.1});T('backTeam','MERCEDES',{...ar,ls:0.2});T('backSp','KIRA VAULT',{c:w});
  for(const s of'LR'){T('shoulder'+s,"La' Mara",ar);on('arm'+s,(x,y,a,b)=>{const g=on.g,q=b/6,r=(i,n,f)=>f(x+4,y+i*q+q*0.13,a-8,q*(n-0.26));r(0,1.6,(...p)=>fit(g,I.icon,...p));r(1.6,0.8,(...p)=>word(g,'KIRA VAULT',...p,ar));r(2.5,0.9,(...p)=>word(g,'SHANIX',...p,{f:'Georgia',c:w}));r(3.4,0.9,(...p)=>word(g,"La' Mara",...p,ar));r(4.3,0.8,(...p)=>word(g,'MINDSTRIKE',...p,{i:1,c:w}));r(5.1,0.9,(...p)=>word(g,'KV',...p,{i:1,c:w}))})}}
// red Ferrari suit: the shield and the shell stay, Kira Vault takes the big round badge, every other sponsor is one of the game's own
const edged=(g,im,x,y,w,h,e)=>{if(!im)return;const t=tint(im,'#fff');for(let i=0;i<20;i++)fit(g,t,x+e+Math.cos(i*0.314)*e,y+e+Math.sin(i*0.314)*e,w-2*e,h-2*e);fit(g,im,x+e,y+e,w-2*e,h-2*e)};   // logo with a white outline
function ferrariSuit({on,T},L,I,last,num){
  const w='#f6f5f2',yel='#ffcb05',ink='#14110f',B=(n,f)=>on(n,(x,y,a,b)=>f(x+a*0.02,y+b*0.02,a*0.96,b*0.96)),ar={f:'Arial',w:700,c:w},g=on.g;
  const badge=(k,e)=>(x,y,a,b)=>edged(g,I.icon,x+a*(1-k)/2,y+b*(1-k)/2,a*k,b*k,a*e);   // Kira Vault icon, k = share of its slot
  B('r1',badge(0.70,0.026));B('r2',(x,y,a,b)=>edged(g,I.shell,x,y,a,b,a*0.03));B('r3',(x,y,a,b)=>{word(g,'MIND',x,y,a,b*0.56,{f:'Arial',w:900,c:w,ls:0.02});word(g,'STRIKE',x+a*0.1,y+b*0.62,a*0.8,b*0.36,{f:'Arial',w:900,c:yel})});
  if(L.kit.slots==='ferrari16')B('mid',badge(1,0.03));
  for(const n of['l1','backShield'])B(n,(x,y,a,b)=>fit(g,I.shield,x,y,a,b));
  B('l2',(x,y,a,b)=>{const r=b*0.27,cx=x+a/2,cy=y+r+2;g.fillStyle=w;g.beginPath();g.arc(cx,cy,r,0,7);g.fill();g.fillStyle='#e2231a';g.beginPath();g.arc(cx,cy,r*0.88,0,7);g.fill();word(g,'S',cx-r*0.6,cy-r*0.62,r*1.2,r*1.24,{f:'Georgia',c:w,i:1});word(g,'SHANIX',x+a*0.03,y+b*0.62,a*0.94,b*0.32,{f:'Georgia',c:ink,e:w,ew:0.26})});
  B('l3',(x,y,a,b)=>{word(g,"La' Mara",x,y,a,b*0.66,ar);word(g,'IMAGE | MOTION',x+a*0.2,y+b*0.72,a*0.72,b*0.24,ar)});B('collar',(x,y,a,b)=>word(g,'KIRA',x+a*0.06,y+b*0.1,a*0.88,b*0.8,{f:'Rockwell,Georgia',w:900,c:w,ls:0.03}));
  // belt: flag and number on the left of the front, name on a white band
  on('belt',(x,y,a,b)=>{const h=b*0.76,t=y+(b-h)/2;g.fillStyle=w;g.fillRect(x,t,a*0.435,h);g.fillRect(x+a*0.462,t,a*0.53,h);flag(g,L.flag,x+h*0.08,t+h*0.08,a*0.165,h*0.84);word(g,num,x+a*0.19,t+h*0.12,a*0.22,h*0.76,{f:'Arial',w:900,c:ink});const f=L.d.name.split(' ')[0].toUpperCase();word(g,f,x+a*0.66,t+h*0.09,a*0.32,h*0.36,{f:'Arial',w:900,i:1,c:ink,a:'l'});word(g,last,x+a*0.655,t+h*0.52,a*0.32,h*0.38,{f:'Arial',w:900,i:1,c:ink,a:'l'})});
  T('backName',last,{...ar,ls:0.1});T('backTeam','FERRARI',{...ar,ls:0.24});T('backSp','KIRA VAULT',{c:w});
  for(const s of'LR'){T('top'+s,'MINDSTRIKE',{i:1,c:w,ls:0.04},0.02,0.12);T('fore'+s,'KIRA VAULT',{...ar,w:900,ls:0.08},0.03,0.14);T('shoulder'+s,'KV',{i:1,c:w});
    on('arm'+s,(x,y,a,b)=>{const q=b/5.4,r=(i,n,f)=>f(x+4,y+i*q+q*0.13,a-8,q*(n-0.26));r(0,1.5,(...p)=>fit(g,I.icon,...p));r(1.6,0.8,(...p)=>word(g,'SHANIX',...p,{f:'Georgia',c:w}));r(2.5,0.9,(...p)=>word(g,"La' Mara",...p,ar));r(3.5,0.8,(...p)=>word(g,'MINDSTRIKE',...p,{i:1,c:w}));r(4.4,0.9,(...p)=>word(g,'KIRA VAULT',...p,ar))})}}
// square race numbers; the 4 is open at the top
const SEG={4:[[[0,0],[0,.62],[1,.62]],[[1,.20],[1,1]]],8:[[[0,0],[1,0],[1,1],[0,1],[0,0]],[[0,.5],[1,.5]]],1:[[[.35,0],[.7,0],[.7,1]]]};
export function digits(g,t,x,y,w,h,c,k=0.22){const n=t.length,lw=h*k,dw=(w-lw*0.6*(n-1))/n;g.save();g.strokeStyle=c;g.lineWidth=lw;g.lineJoin='miter';g.lineCap='butt';[...t].forEach((d,i)=>{const X=u=>x+i*(dw+lw*0.6)+lw/2+u*(dw-lw),Y=v=>y+lw/2+v*(h-lw);for(const p of SEG[d]){g.beginPath();p.forEach(([u,v],k)=>{const e=v===0&&k===0||v===1&&k===p.length-1&&p.length<4?(v?lw/2:-lw/2):0;g[k?'lineTo':'moveTo'](X(u),Y(v)+(d==='8'?0:e))});if(p.length>4)g.closePath();g.stroke()}});g.restore()}
// papaya McLaren suit: McLaren, Android and OKX in their real places, every other sponsor is one of the game's own
function mclarenSuit({on,T},L,I,last,num){
  const g=on.g,w='#f4f5f6',ink='#0d0f13',org='#f0680c',navy='#152444',ar={f:'Arial',w:700,c:w},black=I.mcl&&tint(I.mcl,ink),B=(n,f)=>on(n,(x,y,a,b)=>f(x+a*0.02,y+b*0.02,a*0.96,b*0.96)),box=(c,f)=>(x,y,a,b)=>{g.fillStyle=c;g.fillRect(x,y,a,b);f(x,y,a,b)};
  const shanix=(x,y,a,b,c=w)=>{word(g,'SHANIX',x+a*0.1,y+b*0.16,a*0.8,b*0.40,{f:'Georgia',c,ls:0.05});word(g,'BOUTIQUE & COLLECTION',x+a*0.1,y+b*0.68,a*0.8,b*0.14,{...ar,c})},lamara=(x,y,a,b,c=w)=>{word(g,"La' Mara",x+a*0.1,y+b*0.16,a*0.8,b*0.44,{...ar,c});word(g,'IMAGE | MOTION',x+a*0.2,y+b*0.70,a*0.6,b*0.14,{...ar,c})};
  const kvault=(x,y,a,b)=>{const s=b*0.70;fit(g,I.icon,x+a*0.05,y+(b-s)/2,s,s);word(g,'KIRA',x+a*0.42,y+b*0.20,a*0.52,b*0.27,{i:1,c:w,a:'l'});word(g,'VAULT',x+a*0.42,y+b*0.54,a*0.52,b*0.27,{i:1,c:w,a:'l'})};
  B('r1',(...p)=>fit(g,tint(I.android,ink),...p));B('l1',(...p)=>fit(g,black,...p));on('r2',box(ink,kvault));on('r3',box(navy,lamara));on('l2',box('#14233f',shanix));
  on('band',box('#1583c6',(x,y,a,b)=>word(g,'MINDSTRIKE',x+a*0.04,y+b*0.22,a*0.92,b*0.56,{i:1,c:w,sx:1.35})));B('okx',(...p)=>fit(g,I.okx,...p));
  on('flag',(x,y,a,b)=>{const h=b*0.80,t=y+(b-h)/2;flag(g,L.flag,x+2,t,a*0.36,h);word(g,last,x+a*0.42,t+h*0.12,a*0.57,h*0.76,{f:'Arial',w:700,c:ink,a:'l'})});B('mark',(x,y,a,b)=>word(g,'KIRA VAULT',x,y+b*0.2,a,b*0.6,{i:1,c:ink}));
  on('num',(x,y,a,b)=>digits(g,num,x+a*0.04,y+b*0.03,a*0.92,b*0.94,org));
  B('collar',(...p)=>fit(g,I.icon,...p));T('collarL','MINDSTRIKE',{i:1,c:w});T('backName',last,{...ar,c:ink,ls:0.1});B('backTeam',(...p)=>fit(g,black,...p));T('backSp','KIRA VAULT',{i:1,c:ink});
  on('shin',(x,y,a,b)=>word(g,'KV',x,y+b*0.06,a,b*0.88,{i:1,c:ink}));
  for(const s of'LR'){on('bot'+s,(...p)=>fit(g,I.bot,...p));T('fore'+s,'KIRA VAULT',{...ar,w:900,c:org,ls:0.12},0.02,0.12);
    on('top'+s,(x,y,a,b)=>{g.strokeStyle=ink;g.lineWidth=b*0.05;g.strokeRect(x+4,y+4,a-8,b*0.66);word(g,'SHANIX',x+a*0.08,y+b*0.17,a*0.84,b*0.42,{f:'Georgia',c:ink});word(g,'BOUTIQUE',x+a*0.2,y+b*0.80,a*0.6,b*0.16,{...ar,c:ink})});
    on('shoulder'+s,(x,y,a,b)=>{const m=s==='L'?1:-1,X=u=>x+a*(0.5+m*u);g.strokeStyle=ink;g.lineWidth=a*0.035;g.lineJoin='round';g.beginPath();[[-0.42,0.06],[0.30,0.12],[0.44,0.50],[0.18,0.92],[-0.10,0.86],[-0.40,0.52]].forEach(([u,v],i)=>g[i?'lineTo':'moveTo'](X(u),y+b*v));g.closePath();g.stroke();word(g,'KV',x+a*0.18,y+b*0.30,a*0.62,b*0.36,{i:1,c:ink})});
    on('arm'+s,(x,y,a,b)=>{const q=b/5,r=(i,f)=>{const t=y+i*q+q*0.10,h=q*0.80;g.fillStyle=ink;g.fillRect(x+3,t,a-6,h);f(x+a*0.10,t+h*0.16,a*0.80,h*0.68)};r(0,(...p)=>word(g,'KIRA VAULT',...p,{...ar,w:900}));r(1,(...p)=>fit(g,I.icon,...p));r(2,(...p)=>word(g,'SHANIX',...p,{f:'Georgia',c:w}));r(3,(...p)=>word(g,'MINDSTRIKE',...p,{i:1,c:w}));r(4,(...p)=>word(g,"La' Mara",...p,ar))})}}
export async function suitAtlas(L,size=2048){
  const[S,I]=await Promise.all([slots(L.kit),logos(L.kit)]),c=canvas(size,size),g=c.getContext('2d'),K=L.kit,last=L.d.name.split(' ').pop().toUpperCase(),num=String(L.d.num);
  g.scale(size/S.size,size/S.size);const on=(n,f)=>{const[x,y,w,h]=S.slots[n];g.save();g.beginPath();g.rect(x,y,w,h);g.clip();f(x,y,w,h);g.restore()};
  const T=(n,t,o={},px=0.04,py=0.1)=>on(n,(x,y,w,h)=>word(g,t,x+w*px,y+h*py,w*(1-2*px),h*(1-2*py),o)),team=(n,c='#fff',px=0.02,py=0.08)=>on(n,(x,y,w,h)=>mark(g,K.team,x+w*px,y+h*py,w*(1-2*px),h*(1-2*py),c)),gold={f:'Georgia',ls:0.12,c:'#e8c15a'};
  if(K.slots==='redbull'){on.g=g;redbullSuit({on,T},L,I,last,num);return toTex(c)}
  if(K.slots==='mercedes'){on.g=g;mercedesSuit({on,T},L,I,last,num);return toTex(c)}
  if(K.suit==='ferrari'){on.g=g;ferrariSuit({on,T},L,I,last,num);return toTex(c)}
  if(K.suit==='mclaren'){on.g=g;mclarenSuit({on,T},L,I,last,num);return toTex(c)}
  // chest: one big block-letter sponsor with its second line, like a title sponsor
  on('chest',(x,y,w,h)=>word(g,'KIRA',x+26,y+16,w-52,h-32,{sx:1.32,c:K.band.ink,e:K.band.edge,ew:0.17}));on('chestSub',(x,y,w,h)=>word(g,'VAULT',x+10,y+h*0.12,w-20,h*0.76,{f:'Arial',ls:1.05}));
  on('under',(x,y,w,h)=>word(g,'MINDSTRIKE',x+16,y+22,w-32,h-44,{i:1,f:'Impact,"Arial Black"',ls:0.03,c:'#d3202c',e:'#ffffff',ew:0.2}));
  on('logoL',(x,y,w,h)=>mark(g,K.logo,x+3,y+3,w-6,h-6));on('logoL2',(x,y,w,h)=>word(g,"La' Mara",x+4,y+h*0.12,w-8,h*0.72,{f:'Arial',w:700,ls:0.04}));team('logoR');T('logoR2','SHANIX',gold,0.08,0.14);
  on('collar',(x,y,w,h)=>{fit(g,I.icon,x+4,y+4,h-8,h-8);word(g,'KIRA VAULT',x+h+4,y+h*0.2,w-h-12,h*0.6,{i:1,c:L.collar||'#fff'})});
  on('belt',(x,y,w,h)=>{const fh=h*0.62,u=w/3;if(last.length>6){mark(g,K.logo,x+4,y+h*0.16,u*0.74,h*0.68);flag(g,L.flag,x+u*0.86,y+(h-fh)/2,fh*1.6,fh,fh*0.3);word(g,last,x+u*1.46,y+h*0.2,u*1.5,h*0.6,{f:'Arial',ls:0.03,a:'l',w:700});return}mark(g,K.logo,x+6,y+h*0.12,u*0.86,h*0.76);flag(g,L.flag,x+u*1.08,y+(h-fh)/2,fh*1.75,fh,fh*0.42);word(g,last,x+u*1.92,y+h*0.2,u*1.05,h*0.6,{f:'Arial',ls:0.05,a:'l',w:700})});
  T('backName',last,{f:'Arial',ls:0.12,w:700});team('backTeam');on('backSp',(x,y,w,h)=>fit(g,I.kv,x+8,y+8,w-16,h-16));
  for(const s of'LR'){on('arm'+s,(x,y,w,h)=>{const q=h/4,r=(i,f)=>f(x+4,y+i*q+q*0.16,w-8,q*0.68);r(0,(a,b,c2,d)=>fit(g,I.icon,a,b,c2,d));r(1,(a,b,c2,d)=>word(g,'MINDSTRIKE',a,b,c2,d,{i:1}));r(2,(a,b,c2,d)=>fit(g,I.lamara,a,b,c2,d));r(3,(a,b,c2,d)=>word(g,'SHANIX',a,b,c2,d,{f:'Georgia',ls:0.1}))});
    T('fore'+s,'KIRA VAULT',{f:'Impact,"Arial Black"',c:K.band.ink,e:K.band.edge,ew:0.2},0.05,0.2);T('shoulder'+s,num,{i:1,e:'#0a0c12',ew:0.2},0.16,0.2);on('shin'+s,(x,y,w,h)=>mark(g,K.logo,x+4,y+6,w-8,h-12))}
  team('legR');T('legL','MINDSTRIKE',{i:1,c:K.accent},0.03,0.16);
  return toTex(c)}
export async function capBadge(L){const c=canvas(256,256),g=c.getContext('2d');g.fillStyle=L.kit.cap[0];g.fillRect(0,0,256,256);if(L.kit.slots==='redbull'){bullPair(g,await logos(L.kit),12,48,232,160);return toTex(c)}if(L.kit.slots==='mercedes'){fit(g,tint((await logos(L.kit)).star,'#f4f6f9'),48,48,160,160);return toTex(c)}if(L.kit.suit==='ferrari'){fit(g,(await logos(L.kit)).shield,48,28,160,200);return toTex(c)}if(L.kit.suit==='mclaren'){fit(g,(await logos(L.kit)).mcl,14,88,228,80);return toTex(c)}mark(g,L.kit.logo,22,40,212,112);mark(g,L.kit.team,34,182,188,34);return toTex(c)}   // team logo over team name
export const preload=L=>{slots(L.kit);logos(L.kit);[`suit_${L.kit.suit}.png`,`boots_${L.kit.bootMask}.png`].forEach(f=>tex(DIR+f));tex(`${DIR}${L.face}_skin.webp`,true);tex(`${DIR}${L.face}_orm.webp`);tex(`${DIR}eye_${L.eyes}.webp`,true)};   // start every download at once
export function decalMaterial(mt,t){mt.map=t;mt.color.set('#fff');mt.transparent=true;mt.depthWrite=false;mt.alphaTest=0.02;
  // creases in the posed cloth can cover the lettering: draw it 1 cm nearer the camera (same place on screen)
  mt.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n{vec3 q=mvPosition.xyz;q*=1.0-min(0.5,0.010/length(q));gl_Position=projectionMatrix*vec4(q,1.0);}')};
  mt.customProgramCacheKey=()=>'suitDecal';mt.needsUpdate=true}

// ---------- helmet artwork ----------
// The helmet's UVs are azimuth (0 = front, + = his left) x elevation (-62..90 degrees), see tools/driver_v2/helmet.py. Shapes are
// filled row by row from el -> [az0, az1], so stripes over the crown stay straight; logos are stretched to undo the map's widening.
const R=Math.PI/180;
function sheet(W){const H=W/2,c=canvas(W,H),g=c.getContext('2d'),X=az=>(az+180)/360*W,Y=el=>(1-(0.04+0.92*(el+62)/152))*H,elOf=y=>((1-(y+0.5)/H)-0.04)/0.92*152-62;
  const span=(col,f)=>{g.fillStyle=col;for(let y=0;y<H;y++){const el=elOf(y),s=f(el);if(!s)continue;for(const[a,b]of s)if(b>a)g.fillRect(X(a),y,X(b)-X(a),1)}};
  // stripe between a and b (sideways position, 1 = the shell's half width) running over the crown from el0 at the front to el1 at the back
  const crown=(col,a,b,el0,el1)=>span(col,el=>{const k=Math.cos(Math.max(-62,Math.min(89.9,el))*R),q=v=>Math.asin(Math.max(-1,Math.min(1,v/k)))/R,o=[];if(el>=el0)o.push([q(a),q(b)]);if(el>=el1)o.push([180-q(b),180-q(a)],[-180-q(b),-180-q(a)]);return o});
  const art=(az,el,wd,hd,draw,wrap=true)=>{const w=wd/360*W/Math.cos(el*R),h=hd*0.92/152*H;for(const o of wrap?[-360,0,360]:[0]){g.save();g.translate(X(az+o),Y(el));g.scale(1/Math.cos(el*R),1);const u=wd/360*W;draw(-u/2,-h/2,u,h);g.restore()}};
  return{c,g,W,H,X,Y,span,crown,art}}
const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
// blue marbling over the shell
function marble({g,W,X,Y}){let r=7;const rn=()=>(r=(r*16807)%2147483647)/2147483647;g.lineCap='round';
    for(let i=0;i<260;i++){let az=rn()*360-180,el=rn()*120-40,a=rn()*6.28;g.strokeStyle=i%3?`rgba(60,120,240,${0.06+rn()*0.2})`:`rgba(150,190,255,${0.05+rn()*0.12})`;g.lineWidth=W*(0.0004+rn()*0.0022);g.beginPath();g.moveTo(X(az),Y(el));for(let k=0;k<7;k++){a+=(rn()-0.5)*1.5;az+=Math.cos(a)*3/Math.max(0.3,Math.cos(el*R));el+=Math.sin(a)*3;g.lineTo(X(az),Y(el))}g.stroke()}}
// polygon given for his left side, mirrored to the right
function shaper({g,W,X,Y}){return (pts,fill,line,lw=1)=>{for(const s of[1,-1]){g.beginPath();pts.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.closePath();if(fill){g.fillStyle=fill;g.fill()}if(line){g.strokeStyle=line;g.lineWidth=lw*W/360;g.lineJoin='round';g.stroke()}}};}
// line round the visor opening, p degrees outside it
function visorRim({g,W,X,Y}){return (p,col,lw)=>{g.strokeStyle=col;g.lineWidth=lw*W/360;g.beginPath();g.moveTo(X(-74-p),Y(12+p*.6));g.lineTo(X(-56),Y(15+p));g.lineTo(X(56),Y(15+p));g.lineTo(X(74+p),Y(12+p*.6));g.lineTo(X(74+p),Y(-5-p*.6));g.lineTo(X(56),Y(-9-p));g.lineTo(X(-56),Y(-9-p));g.lineTo(X(-74-p),Y(-5-p*.6));g.closePath();g.stroke()};}
// flowing black line work: the level lines of a smooth noise over the sphere, so the loops keep their shape at every height. They swing
// round the kept-free places ([az from, az to, el from, el to], same on both sides). lv = level, wd = line width in degrees, fq = density
function flowLines({g,W,H},keep,ink,{seed=7,fq=4.9,lv=0.07,wd=2.7}={}){
  let q=seed;const rn=()=>(q=(q*16807)%2147483647)/2147483647,P=[...Array(256).keys()];for(let i=255;i>0;i--){const j=rn()*(i+1)|0;[P[i],P[j]]=[P[j],P[i]]}
  const G=Array.from({length:256},()=>{const z=rn()*2-1,a=rn()*6.2832,r=Math.sqrt(1-z*z);return[r*Math.cos(a),r*Math.sin(a),z]}),f=t=>t*t*t*(t*(t*6-15)+10);
  const noise=(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);x-=X;y-=Y;z-=Z;let s=0;for(let i=0;i<8;i++){const a=i&1,b=i>>1&1,c=i>>2,v=G[P[(P[(P[X+a&255]+Y+b)&255]+Z+c)&255]];s+=(a?f(x):1-f(x))*(b?f(y):1-f(y))*(c?f(z):1-f(z))*(v[0]*(x-a)+v[1]*(y-b)+v[2]*(z-c))}return s};
  const gw=720,gh=360,F=new Float32Array((gw+1)*(gh+1)),D=Math.PI/180;
  for(let j=0;j<=gh;j++){const el=((1-j/gh)-0.04)/0.92*152-62,e=Math.min(89.9,el)*D,ce=Math.cos(e);for(let i=0;i<=gw;i++){const az=i/gw*360-180,a=az*D;let v=noise(ce*Math.sin(a)*fq+9.1,ce*Math.cos(a)*fq+4.7,Math.sin(e)*fq+2.3)-lv;
    for(const[a0,a1,e0,e1]of keep){const m=Math.abs(az),dx=Math.max(a0?a0-m:-1,m-a1,0)*ce,dy=Math.max(e0-el,el-e1,0),d=Math.hypot(dx,dy);if(d<5){const t=1-d/5;v+=0.8*t*t}}F[j*(gw+1)+i]=v}}
  const im=g.getImageData(0,0,W,H),px=im.data,c=[1,3,5].map(i=>parseInt(ink.slice(i,i+2),16)),deg=360/gw;
  for(let y=0;y<H;y++){const v=Math.min(gh-0.001,y/H*gh),j=v|0,fy=v-j,ce=Math.max(0.05,Math.cos((((1-(y+0.5)/H)-0.04)/0.92*152-62)*D));for(let x=0;x<W;x++){const u=x/W*gw,i=u|0,fx=u-i,o=j*(gw+1)+i,A=F[o],B=F[o+1],C=F[o+gw+1],E=F[o+gw+2],n=(A*(1-fx)+B*fx)*(1-fy)+(C*(1-fx)+E*fx)*fy;if(n>0.4||n<-0.4)continue;
    const gx=((B-A)*(1-fy)+(E-C)*fy)/(deg*ce),gy=((C-A)*(1-fx)+(E-B)*fx)/(165/gh),s=Math.hypot(gx,gy),dist=Math.abs(n)/(0.6*s+0.011),k=Math.min(1,Math.max(0,(wd/2-dist)/0.14+0.5));if(k>0){const z=(y*W+x)*4;for(let b=0;b<3;b++)px[z+b]=px[z+b]*(1-k)+c[b]*k}}}
  g.putImageData(im,0,0)}
// ribbons with round ends through points on the sphere
function ribbons({g,X,Y}){const D=Math.PI/180;
  const fill=(p,col)=>{for(const o of[-360,0,360]){g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a+o),Y(e)));g.closePath();g.fillStyle=col;g.fill()}},on=(az,el,u,v)=>[az+u/Math.cos(el*D),el+v];
  // smooth ribbon through points (az, el), half width in degrees
  const ribbon=(P,w,ink)=>{const s=[];for(let i=0;i<P.length-1;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(P.length-1,i+2)];for(let k=0;k<14;k++){const t=k/14,t2=t*t,t3=t2*t;s.push([0,1].map(j=>0.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3)))}}s.push(P[P.length-1]);
    const l=[],r=[];s.forEach((p,i)=>{const a=s[Math.max(0,i-1)],b=s[Math.min(s.length-1,i+1)],k=Math.cos(p[1]*D),dx=(b[0]-a[0])*k,dy=b[1]-a[1],n=Math.hypot(dx,dy)||1,h=w*(0.85+0.25*Math.sin(i*0.21));l.push([p[0]-dy/n*h/k,p[1]+dx/n*h]);r.push([p[0]+dy/n*h/k,p[1]-dx/n*h])});fill([...l,...r.reverse()],ink);
    for(const e of[s[0],s[s.length-1]]){const c=[];for(let i=0;i<24;i++)c.push(on(e[0],e[1],Math.cos(i*0.2618)*w*0.9,Math.sin(i*0.2618)*w*0.9));fill(c,ink)}};
  return ribbon}
const ART={
  // fluorescent yellow shell covered in loose black loops, black sponsor panels beside the brow, winding ribbons on the chin
  lumen(S,L,I){const{g,W,H,X,Y,art}=S,shape=shaper(S),vis=visorRim(S),ribbon=ribbons(S),ink='#0b0d10',yel='#c6dc12',w='#f4f5f6',num=String(L.d.num),last=L.d.name.split(' ').pop().toUpperCase();
    const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#cfe21a');q.addColorStop(0.5,yel);q.addColorStop(1,'#b4cb0c');g.fillStyle=q;g.fillRect(0,0,W,H);
    flowLines(S,[[0,80,-15,22],[0,23,24,33],[24,66,17,53],[0,66,-62,-9],[164,180,4,26],[152,180,-30,-21],[110,140,0,8]],ink);
    // black panels beside the brow, running down to the visor
    shape([[27,17],[26.5,34],[28,44],[34,50],[46,53],[62,52],[72,47],[73,40],[66,37.5],[56,36.5],[50,33],[46.5,27],[45,17]],ink);
    // chin: vents and winding ribbons, different on each side
    shape([[17,-14.6],[36,-12.6],[36,-16.6],[18,-17.4]],ink);
    ribbon([[56,-21],[44,-24.5],[34,-23],[24,-20],[13,-20.5],[6,-26],[9,-33],[20,-36],[31,-37],[36,-44],[35,-54],[33,-62]],2.1,ink);ribbon([[-24,-62],[-25,-50],[-18,-42],[-15,-34],[-24,-27],[-38,-26],[-47,-31],[-48,-44],[-46,-62]],2.2,ink);
    shape([[0,-57.5],[180,-57.5],[180,-62],[0,-62]],ink);vis(1.6,'#0a0b0d',5);
    // logos
    art(0,28.5,40,9.5,(x,y,a,b)=>fit(g,I.okx,x,y,a,b));art(7,-43.5,34,6,(x,y,a,b)=>word(g,'KIRA VAULT',x,y,a,b,{i:1,c:ink}));art(21,-28.5,14,9,(x,y,a,b)=>fit(g,I.icon,x,y,a,b));art(-36,-38,11,13,(x,y,a,b)=>digits(g,num,x,y,a,b,ink));
    for(const s of[-1,1]){art(s*50,44.5,30,7,(x,y,a,b)=>word(g,'MINDSTRIKE',x,y,a,b,{i:1,c:w}));art(s*35,27,11,13,(x,y,a,b)=>fit(g,I.icon,x,y,a,b));art(s*125,4,34,8,(x,y,a,b)=>word(g,'SHANIX',x,y,a,b,{f:'Georgia',c:ink}))}
    art(180,15,24,22,(x,y,a,b)=>digits(g,num,x,y,a,b,ink));art(180,-25.5,48,8,(x,y,a,b)=>fit(g,tint(I.mcl,ink),x,y,a,b))},
  // marbled blue shell in coral red bands, a yellow sponsor shield on the brow, black side panels and a yellow chin over a red one
  oscar(S,L,I){const{g,W,H,X,Y,art}=S,shape=shaper(S),vis=visorRim(S),ink='#0c0d11',red='#f2452b',yel='#cfe01e',edge='#8f9fd0',w='#f4f5f6',gold='#f2b632',num=String(L.d.num);
    const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#1a3a92');q.addColorStop(0.5,'#142b6c');q.addColorStop(1,'#0e1b48');g.fillStyle=q;g.fillRect(0,0,W,H);marble(S);
    // red band from the brow round the black panel, and along the edge of the crown
    shape([[0,14],[0,57],[14,54],[30,57],[62,55],[96,49],[118,38],[128,22],[118,20],[104,29],[84,22],[74,15],[56,14]],red,edge,0.7);
    shape([[30,21],[28,49],[62,48],[94,42.5],[108,33],[84,25.5],[62,22]],ink,edge,0.6);
    shape([[0,50],[14,48],[27,54],[25,24],[20,17],[0,17]],yel);g.strokeStyle=edge;g.lineWidth=0.7*W/360;g.lineJoin='round';g.beginPath();[[-27,54],[-14,48],[14,48],[27,54],[25,24],[20,17],[-20,17],[-25,24],[-27,54]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.stroke();
    // chin: red at the sides and below, yellow in the middle, yellow line along the jaw
    shape([[58,-15],[92,-13],[112,-6],[106,-14],[92,-19.5],[60,-22]],yel);
    shape([[0,-10],[40,-10],[52,-11],[60,-31],[86,-41],[124,-49],[86,-56],[0,-56]],red,edge,0.7);
    g.fillStyle=red;for(const[a,b]of[[56,50],[-37,-55.5]])g.fillRect(X(-2),Y(a),X(2)-X(-2),Y(b)-Y(a));
    shape([[0,-10],[37,-10],[33,-27],[17,-33],[0,-37]],yel);g.beginPath();[[-37,-11],[-33,-27],[-17,-33],[0,-37],[17,-33],[33,-27],[37,-11]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.stroke();
    shape([[13,-16.6],[32,-14.8],[33,-18.6],[14,-20]],ink);vis(1.6,'#0a0b0d',5);
    // logos and number
    art(0,31,40,10,(x,y,a,b)=>fit(g,I.okx,x,y,a,b));art(0,-24.5,16,5,(x,y,a,b)=>word(g,'KIRA VAULT',x,y,a,b,{i:1,c:ink}));art(0,-43.5,36,6,(x,y,a,b)=>word(g,'MINDSTRIKE',x,y,a,b,{i:1,c:w}));
    for(const s of[-1,1]){art(s*41,35,13,16,(x,y,a,b)=>fit(g,I.icon,x,y,a,b));art(s*71,36.5,30,8,(x,y,a,b)=>word(g,'SHANIX',x,y,a,b,{f:'Georgia',c:w}));art(s*46,-19,12,6,(x,y,a,b)=>word(g,"La' Mara",x,y,a,b,{f:'Arial',w:700,c:w}));art(s*88,9,17,9,(x,y,a,b)=>flag(g,L.flag,x,y,a,b));art(s*132,-2,30,9,(x,y,a,b)=>word(g,'PIASTRI',x,y,a,b,{f:'Arial',w:900,c:w}))}
    art(0,69,28,17,(x,y,a,b)=>digits(g,num,x,y,a,b,gold,0.2));art(180,30,34,24,(x,y,a,b)=>digits(g,num,x,y,a,b,gold,0.2));art(180,-28,46,8,(x,y,a,b)=>fit(g,I.mclW,x,y,a,b))},
  // navy with marbled blue, a short blue / white / red panel on the crown, a pink sponsor shield on the brow, white side blocks edged in
  // pink round a navy window, and a white chin bar over a navy chin
  hexagone(S,L,I){const{g,W,H,X,Y,crown,art}=S,navy='#0f1c4a',pink='#f3a3cb',edge='#e0528f',white='#f4f5f8',ink='#12419a',last=L.d.name.split(' ').pop().toUpperCase();
    const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#16296b');gr.addColorStop(0.5,navy);gr.addColorStop(1,'#0b1233');g.fillStyle=gr;g.fillRect(0,0,W,H);
    marble(S);
    const shape=shaper(S);
    // white side block with its navy window, running back round the head
    shape([[40,20],[52,40],[74,47],[128,44],[150,30],[156,4],[140,-16],[118,-20],[100,-38],[62,-42],[50,-30],[62,-18],[84,-14],[84,14],[74,20]],white,edge,1);
    shape([[88,30],[122,29],[138,18],[140,2],[128,-8],[92,-10]],navy,edge,0.8);
    // crown: tricolour panel, then the pink shield below it
    crown(white,-0.27,0.27,50,-4);crown(L.flag[0]==='#1c3fa0'?'#2a6fd0':L.flag[0],-0.255,-0.085,51.5,-4);crown(L.flag[1],-0.085,0.085,51.5,-4);crown(L.flag[2],0.085,0.255,51.5,-4);
    g.beginPath();[[-34,46],[-25,49.5],[25,49.5],[34,46],[30,28],[0,21.5],[-30,28]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle=pink;g.fill();g.strokeStyle=edge;g.lineWidth=0.7*W/360;g.stroke();
    // visor surround
    const vis=visorRim(S);
    g.lineJoin='round';vis(1.6,'#07080c',5);
    // chin bar: white with two dark vents, thin red edge
    g.beginPath();[[-48,-14],[48,-14],[44,-25],[-44,-25]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle=white;g.fill();g.strokeStyle='#d4304a';g.lineWidth=0.7*W/360;g.stroke();
    g.fillStyle='#07080c';for(const s of[-1,1]){g.beginPath();[[14,-17.5],[36,-16],[37,-19.5],[15,-21]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.fill()}
    // logos
    art(0,37,44,12,(x,y,w,h)=>{const s=h*0.95;fit(g,I.icon,x,y,s,s);word(g,'KIRA VAULT',x+s*1.15,y+h*0.16,w-s*1.2,h*0.66,{f:'Impact,"Arial Black"',c:ink})});
    art(0,-36,38,9,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:white}));
    for(const s of[-1,1]){art(s*96,37.5,40,8,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{i:1,c:ink}));art(s*113,10,34,24,(x,y,w,h)=>word(g,String(L.d.num),x,y,w,h,{i:1,c:white,e:edge,ew:0.08}));art(s*82,-29,30,7,(x,y,w,h)=>word(g,'SHANIX',x,y,w,h,{f:'Georgia',ls:0.12,c:ink}))}
    art(180,14,56,26,(x,y,w,h)=>mark(g,L.kit.logo,x,y,w,h));art(180,-14,46,8,(x,y,w,h)=>mark(g,L.kit.team,x,y,w,h));art(180,-34,40,8,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.12}))},
  // navy marbled crown with a white centre stripe, white brow band with the flag, pink edge over the visor, sky blue / white / sky blue
  // blocks on the sides, sky blue vent bar over a white chin
  albiceleste(S,L,I){const{g,W,H,X,Y,crown,art}=S,navy='#101b46',pink='#f07ab0',edge='#f0508c',white='#f4f5f8',sky='#5fc0e6',ink='#12286b',last=L.d.name.split(' ').pop().toUpperCase();
    const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#14246a');gr.addColorStop(0.5,navy);gr.addColorStop(1,'#0b1233');g.fillStyle=gr;g.fillRect(0,0,W,H);marble(S);
    const shape=shaper(S),vis=visorRim(S),poly=(pts,fill,line,lw=1)=>{const p=[...pts,...pts.slice().reverse().filter(q=>q[0]).map(([a,e])=>[-a,e])];g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle=fill;g.fill();if(line){g.strokeStyle=line;g.lineWidth=lw*W/360;g.lineJoin='round';g.stroke()}};
    crown(white,-0.10,0.10,46,20);crown(edge,-0.115,-0.10,46,20);crown(edge,0.10,0.115,46,20);
    // sides: three bands running back, cut on a slant in front
    shape([[88,26],[150,26],[150,14],[80,14]],sky);shape([[80,14],[150,14],[150,2],[80,2]],white);shape([[80,2],[150,2],[150,-14],[92,-14]],sky);shape([[88,26],[150,26],[150,-14],[92,-14],[80,2],[80,14]],null,edge,0.9);
    // brow: pink over the visor, white band above it with two peaks
    poly([[0,22.5],[44,26],[60,21],[62,15],[0,15]],pink);
    poly([[0,45],[24,46.5],[30,31],[35,47],[70,46],[112,41],[118,32],[88,30],[62,26],[36,24.5],[0,21.5]],white,edge,0.9);
    g.lineJoin='round';vis(1.6,'#07080c',5);
    // chin: sky blue bar with the vents, white below, pink lines along the bottom
    poly([[0,-20],[46,-20],[58,-32],[48,-41],[0,-43]],white,edge,0.9);poly([[0,-12.5],[50,-12.5],[46,-22.5],[0,-22.5]],sky);
    g.fillStyle='#07080c';for(const s of[-1,1]){g.beginPath();[[14,-15.5],[37,-14.5],[38,-18.5],[16,-19.5]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.fill()}
    shape([[30,-46],[74,-40],[78,-43],[30,-49]],pink);shape([[62,-20],[84,-20],[90,-34],[70,-34]],'#0b1130',edge,0.6);
    // logos
    art(0,34,30,15,(x,y,w,h)=>flag(g,{...L.flag,bands:['#4f9ad6','#ffffff','#4f9ad6']},x,y,w,h));art(0,-32,56,10,(x,y,w,h)=>{const s=h;fit(g,I.icon,x,y,s,s);word(g,'KIRA VAULT',x+s*1.15,y+h*0.1,w-s*1.2,h*0.8,{f:'Impact,"Arial Black"',c:ink})});
    for(const s of[-1,1]){art(s*66,36,46,8,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:ink}));art(s*116,7,44,25,(x,y,w,h)=>word(g,String(L.d.num),x,y,w,h,{i:1,c:ink,e:white,ew:0.14}));art(s*76,-27,16,5,(x,y,w,h)=>word(g,'SHANIX',x,y,w,h,{f:'Georgia',ls:0.1,c:white}))}
    art(180,14,40,22,(x,y,w,h)=>mark(g,L.kit.logo,x,y,w,h));art(180,-14,46,8,(x,y,w,h)=>mark(g,L.kit.team,x,y,w,h));art(180,-34,46,8,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.12}))},
  // light blue shell: black band round the upper sides, blue centre strip with the star, big number by the pivot, dark vents in a blue
  // chin bar over a black chin with two blue points
  // yellow shell with thin red line work: brackets round the shield on the brow, a line over the visor running back round the head, a red
  // vent bar under the visor and a keyline round the chin
  ambra(S,L,I){const{g,W,H,X,Y,art}=S,shape=shaper(S),vis=visorRim(S),red='#b5121f',ink='#14110d',yel='#e8a90a',num=String(L.d.num),last=L.d.name.split(' ').pop().toUpperCase(),line=(p,c,lw)=>{for(const s of[1,-1]){g.strokeStyle=c;g.lineWidth=lw*W/360;g.lineJoin=g.lineCap='round';g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.stroke()}};
    const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#efb512');q.addColorStop(0.5,yel);q.addColorStop(1,'#c98704');g.fillStyle=q;g.fillRect(0,0,W,H);
    // crown and brow
    line([[20,50],[25,40],[21,25]],red,2);line([[20,50],[34,57],[52,54]],red,0.9);line([[12,60],[30,71],[80,74]],red,0.9);line([[70,62],[110,66],[180,66]],red,0.7);shape([[13,60],[24,63],[28,69]],red);shape([[60,52],[74,57],[70,50]],red);
    line([[0,21.5],[44,24],[64,28],[96,33],[180,33]],red,1.5);line([[40,30],[60,34],[92,38.5],[180,38.5]],'#c98a06',0.5);
    // sides: fine red lines sweeping back from the pivot
    line([[80,20],[104,24],[140,22],[180,20]],red,0.7);line([[84,-9],[112,-7],[150,-12],[180,-13]],red,0.7);line([[78,-14],[110,-15],[150,-21],[180,-22]],red,0.9);line([[60,-22],[88,-27],[130,-32],[180,-33]],'#c98a06',0.6);line([[90,-20],[128,-26],[180,-28]],red,0.5);
    // chin: red vent bar, keyline and crease
    shape([[0,-9],[46,-9],[42,-17],[37,-23],[0,-25]],red);shape([[14,-14.5],[35,-12.8],[33.5,-17.4],[14,-19.4]],'#0a0608');line([[52,-14],[46,-30],[38,-46],[0,-51]],red,1.1);line([[62,-16],[58,-34],[50,-50]],red,0.6);line([[40,-28],[22,-32],[0,-33]],'#c98a06',0.7);
    shape([[0,-57],[180,-57],[180,-62],[0,-62]],ink);vis(1.6,'#0c0a0b',5);
    // logos
    art(0,38,21,23,(x,y,w,h)=>fit(g,I.shield,x,y,w,h));art(0,-17,13,8,(x,y,w,h)=>fit(g,I.icon,x,y,w,h));art(0,-36,30,5.5,(x,y,w,h)=>word(g,"La' Mara",x,y,w,h,{f:'Arial',w:700,c:red}));art(0,-44,36,5.5,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:ink}));
    for(const s of[-1,1]){art(s*58,45,50,9,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{i:1,c:ink,e:'#fbf7ea',ew:0.24}));art(s*64,31.5,34,5.5,(x,y,w,h)=>word(g,'SHANIX',x,y,w,h,{f:'Georgia',c:ink}));art(s*122,6,38,22,(x,y,w,h)=>word(g,num,x,y,w,h,{i:1,c:ink}));art(s*128,48,32,7,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:red}));art(s*76,-37,30,5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:ink}))}
    art(180,6,20,22,(x,y,w,h)=>fit(g,I.shield,x,y,w,h));art(180,48,46,7,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.08,c:ink}));art(180,-42,50,7,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:ink}))},
  // red over white: white ring and stripe on the crown, white brackets beside the shield, red line work on the white lower half
  principe(S,L,I){const{g,W,H,X,Y,art}=S,shape=shaper(S),vis=visorRim(S),red='#c4101c',white='#f3f2ef',ink='#121114',num=String(L.d.num),last=L.d.name.split(' ').pop().toUpperCase(),line=(p,c,lw)=>{for(const s of[1,-1]){g.strokeStyle=c;g.lineWidth=lw*W/360;g.lineJoin='round';g.lineCap='butt';g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.stroke()}},
      half=(w,e)=>Math.asin(Math.min(1,w/Math.max(0.001,Math.cos(e*Math.PI/180))))*57.3,E=[59,64,69,74,78,81,83.5];
    const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#a50d18');q.addColorStop(0.5,red);g.fillStyle=q;g.fillRect(0,0,W,H);
    shape([[0,2],[64,2],[92,4],[118,-3],[150,-8],[180,-9],[180,-62],[0,-62]],white);
    // crown: ring, stripe front to back, one thin line beside it
    line([[0,58],[180,58]],white,1.1);shape([[0,58],...E.map(e=>[half(0.075,e),e]),[90,86],[90,90],[0,90]],white);shape([[180,58],...E.map(e=>[180-half(0.075,e),e]),[90,86],[90,90],[180,90]],white);line(E.map(e=>[half(0.15,e),e]),white,0.6);
    // brackets on the brow and lines round the back
    line([[84,45],[58,43],[47,38],[42,24]],white,2);line([[84,45],[120,42],[180,40]],white,0.8);line([[96,16],[130,12],[180,11]],white,1.4);line([[100,8],[134,3],[180,2]],'#7d0a12',0.8);
    // white half: red brackets at the pivots, chin bracket, vents, crease
    line([[64,-9],[59,-22],[74,-27],[110,-24],[180,-26]],red,1.6);line([[45,-9],[40,-26],[52,-31],[84,-34]],red,2.1);line([[37,-34],[29,-50],[0,-55]],red,2.3);line([[150,-34],[180,-35]],red,0.8);line([[34,-27],[18,-30],[0,-31]],'#cfccc8',0.7);
    shape([[14,-17],[36,-15],[34.5,-19],[14,-21.5]],'#0b0a0c');shape([[0,-58],[180,-58],[180,-62],[0,-62]],ink);vis(1.6,'#0c0a0b',5);
    // logos
    art(0,39,22,25,(x,y,w,h)=>fit(g,I.shield,x,y,w,h));art(0,-19,13,8,(x,y,w,h)=>fit(g,I.icon,x,y,w,h));art(0,-37,30,6,(x,y,w,h)=>word(g,"La' Mara",x,y,w,h,{f:'Arial',w:700,c:red}));art(0,-45,36,5.5,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:red}));
    for(const s of[-1,1]){art(s*70,50,46,8,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{i:1,c:ink,e:'#fbf7f2',ew:0.26}));art(s*68,33,34,5.5,(x,y,w,h)=>word(g,'SHANIX',x,y,w,h,{f:'Georgia',c:white}));art(s*124,27,36,18,(x,y,w,h)=>word(g,num,x,y,w,h,{i:1,c:white}));art(s*68,-42,32,5.5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:ink}));art(s*124,-17,34,6,(x,y,w,h)=>word(g,"La' Mara",x,y,w,h,{f:'Arial',w:700,c:red}))}
    art(180,26,18,20,(x,y,w,h)=>fit(g,I.shield,x,y,w,h));art(180,49,46,6,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.08,c:white}));art(180,-44,50,7,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:ink}))},
  // white shell under a hand-brushed Italian flag: green, white and red strokes run over the crown from front to back, a blue centre panel
  // with the star, a black band and red pivot blocks on the sides, the number on the blue chin and behind the red blocks
  tricolore(S,L,I){const{g,W,H,X,Y,art,crown}=S,shape=shaper(S),vis=visorRim(S),white='#eceef1',green='#08803a',red='#cf1b22',org='#e8431f',ink='#0c0e13',num=String(L.d.num),last=L.d.name.split(' ').pop().toUpperCase(),blue=g.createLinearGradient(0,Y(56),0,Y(-54));blue.addColorStop(0,'#082f78');blue.addColorStop(0.3,'#0f56ad');blue.addColorStop(0.42,'#0c4797');blue.addColorStop(0.7,'#0b4190');blue.addColorStop(1,'#08225e');
    const line=(p,c,lw)=>{for(const s of[1,-1]){g.strokeStyle=c;g.lineWidth=lw*W/360;g.lineJoin='round';g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.stroke()}};let q=12;const rnd=()=>(q=(q*16807)%2147483647)/2147483647;
    g.fillStyle=white;g.fillRect(0,0,W,H);
    // brushed flag: narrow strokes of different length and tone
    const brush=(cols,a,b)=>{for(let v=a;v<b;v+=0.011){const e=Math.min(v-a,b-v)<0.05?rnd()*9:rnd()*4;crown(cols[rnd()*cols.length|0],v,v+0.0125+rnd()*0.004,57+e,55+rnd()*5)}};
    brush([green,green,'#0b9246','#066a30'],-0.56,-0.14);brush([red,red,'#e02b2a','#ad141b'],0.14,0.56);for(let i=0;i<9;i++){const s=i%2?1:-1,v=s*(0.10+rnd()*0.06);crown(s<0?green:red,v,v+0.004+rnd()*0.004,60+rnd()*12,58+rnd()*14)}
    // black side band with a white band below, orange keylines
    shape([[35,51],[62,54],[110,54],[180,53],[180,37],[110,37],[62,35],[36,37]],ink,org,1.3);
    // green flash above the visor, red block round the pivot, green and blue behind and below it
    shape([[44,18],[78,17],[80,22],[60,24.5]],green);shape([[82,25],[106,26],[113,20],[113,-14],[106,-21],[58,-24],[54,-17],[60,-14],[80,-13]],red,org,0.9);line([[84,23.2],[105,24],[111,18.5],[111,-13],[105,-19.2],[60,-22]],'#f7d9d4',0.4);
    shape([[119,25],[152,25],[146,-16],[113.5,-16],[117,-8]],blue);shape([[154.5,25],[159,25],[153,-16],[148.5,-16]],green);shape([[161.5,25],[166,25],[160,-16],[155.5,-16]],red);
    shape([[40,-14],[53,-14.5],[53,-24],[38,-27]],green);line([[44,-29],[40,-42],[30,-52],[0,-56]],green,2.2);
    line([[66,-29],[110,-31],[180,-31]],green,1.5);line([[66,-31.7],[110,-33.7],[180,-33.7]],'#c9ced6',1.2);line([[66,-34.4],[110,-36.4],[180,-36.4]],red,1.5);
    // blue centre panel and chin
    shape([[0,14],[30,14],[31,27],[21,48],[25,57],[14,55],[0,53]],org);shape([[0,14],[24,14],[27.5,27],[18,48],[21,54.3],[13,52.6],[0,50.8]],blue);shape([[0,-8],[38,-8],[35,-26],[31,-40],[24,-49],[0,-53]],'#f6f7f9');shape([[0,-8],[36,-8],[33,-26],[29,-39.5],[22.5,-47.5],[0,-51]],blue);
    shape([[9,-17],[31,-14.8],[31,-18.6],[10,-20.4]],'#07080c');line([[9,-21.4],[31.5,-19.6]],'#5fa3e6',0.4);shape([[0,-58],[180,-58],[180,-62],[0,-62]],ink);
    vis(1.6,'#07080c',5);
    // logos
    art(0,36,30,25,(x,y,w,h)=>fit(g,I.star,x,y,w,h));art(0,-38,38,11,(x,y,w,h)=>word(g,'#'+num,x,y,w,h,{i:1,c:'#f7f9fb'}));
    for(const s of[-1,1]){art(s*66,45,44,8.5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:'#eef1f5'}));art(s*132,45.5,30,9,(x,y,w,h)=>word(g,'SHANIX',x,y,w,h,{f:'Georgia',c:'#eef1f5'}));art(s*97,6,25,9,(x,y,w,h)=>word(g,"La' Mara",x,y,w,h,{f:'Arial',w:700,c:'#fff'}));art(s*57,29.6,42,6.6,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:ink}));art(s*133,4.5,30,25,(x,y,w,h)=>word(g,num,x,y,w,h,{i:1,c:'#f7f9fb'}));art(s*70,-42,40,6.5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:ink}))}
    art(180,8,20,20,(x,y,w,h)=>fit(g,tint(I.star,ink),x,y,w,h));art(180,45,50,8,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.08,c:'#fff'}))},
  zephyr(S,L,I){const{g,W,H,X,Y,art}=S,shape=shaper(S),vis=visorRim(S),sky='#1b8fba',deep='#0f688f',ink='#0c0e13',last=L.d.name.split(' ').pop().toUpperCase(),line=(p,c,lw)=>{for(const s of[1,-1]){g.strokeStyle=c;g.lineWidth=lw*W/360;g.lineJoin='round';g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.stroke()}};
    const q=g.createLinearGradient(0,0,0,H);q.addColorStop(0,'#249cc6');q.addColorStop(0.55,sky);q.addColorStop(1,deep);g.fillStyle=q;g.fillRect(0,0,W,H);
    // crown line work
    line([[24,56],[34,66],[180,66]],'#0f5f82',0.7);line([[0,60],[20,62],[30,74],[70,79]],'#0f5f82',0.6);line([[60,57],[74,64],[88,57]],'#8fd8ee',0.7);
    // black upper band
    shape([[33,50],[60,53],[110,52],[180,49],[180,24],[120,24],[84,25],[56,21],[26,19]],ink);line([[31,36.5],[70,38],[90,38]],sky,0.7);
    // sides: dark flashes and pinstripes below the number
    shape([[76,-8],[104,-13],[180,-16],[180,-20],[104,-19],[70,-15]],ink);line([[66,-22],[110,-26],[180,-27]],'#0c4660',0.6);line([[62,-27],[110,-32],[180,-33]],'#0c4660',0.45);
    // chin
    shape([[0,-32],[44,-31],[62,-36],[96,-40],[180,-42],[180,-62],[0,-62]],ink);shape([[40,-34],[52,-32.5],[66,-37],[62,-50],[52,-54],[56,-44]],sky);
    shape([[9,-17],[34,-14.5],[34,-17.5],[10,-20]],'#07080c');shape([[0,-26],[50,-24.5],[50,-25.4],[0,-27]],'#0f5f82');
    vis(1.6,'#07080c',5);
    // logos
    art(0,35,28,24,(x,y,w,h)=>fit(g,tint(I.star,'#10495f'),x+w*0.012,y+h*0.02,w,h));art(0,35,28,24,(x,y,w,h)=>fit(g,I.star,x,y,w,h));art(0,-43,40,7.5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:'#f2f4f7'}));
    for(const s of[-1,1]){art(s*62,45,40,6.5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:'#eef1f5'}));art(s*62,30,46,7.5,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:'#eef1f5'}));art(s*122,38,40,9,(x,y,w,h)=>word(g,"La' Mara",x,y,w,h,{f:'Arial',w:700,c:'#eef1f5'}));art(s*112,6,42,24,(x,y,w,h)=>word(g,String(L.d.num),x,y,w,h,{i:1,c:'#f7f9fb',e:ink,ew:0.14}))}
    art(180,8,34,26,(x,y,w,h)=>fit(g,I.star,x,y,w,h));art(180,43,44,7,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.08,c:'#fff'}))},
  // black-navy shell with glowing orange-red bands: thin red lines round the crown, dark brow plate, band sweeping back from the visor with a
  // yellow panel at the pivot, orange chin bar under the visor over a dark chin
  braise(S,L,I){const{g,W,X,Y,art,span}=S,shape=shaper(S),vis=visorRim(S),ink='#11131d',fire='#ee3f26',yel='#fbb51a',pale='#e9e4e2',last=L.d.name.split(' ').pop().toUpperCase(),ring=(el,col,lw)=>{g.fillStyle=col;g.fillRect(0,Y(el)-lw*W/720,W,lw*W/360)};
    span(ink,()=>[[-180,180]]);ring(58,fire,0.7);ring(47,fire,0.45);
    g.lineJoin='round';g.strokeStyle='#5b5f6b';g.lineWidth=1.1*W/360;for(const s of[1,-1])for(const a of[28,78,128]){g.beginPath();[[a,62],[a+13,70],[a+26,62]].forEach(([q,e],i)=>g[i?'lineTo':'moveTo'](X(s*q),Y(e)));g.closePath();g.stroke()}
    // upper band and the block beside the brow plate
    shape([[31,41],[70,42],[120,37],[180,34],[180,24],[126,26],[96,33],[72,33],[56,28],[52,17],[29,17]],fire,pale,0.45);shape([[30,33.5],[62,35],[62,34],[30,32.5]],ink);
    // yellow panel at the pivot, dark window and red block behind it
    shape([[74,27],[96,29],[106,20],[107,2],[98,-9],[82,-7],[82,8],[74,16]],yel);shape([[112,22],[142,20],[134,-6],[110,-7],[114,8]],fire);
    // chin: orange bar under the visor, side block, dark chin with pale edges
    shape([[0,-11],[56,-11],[64,-21],[40,-28],[22,-26],[16,-30],[0,-30]],fire);shape([[56,-22],[74,-20],[80,-44],[54,-46],[42,-31]],fire,pale,0.45);
    shape([[84,-26],[176,-29],[176,-32],[86,-30]],fire);shape([[90,-38],[176,-40],[176,-41.5],[90,-39.5]],pale);
    g.beginPath();[[-11,-12],[11,-12],[7,-27],[-7,-27]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle='#c22c18';g.fill();g.strokeStyle=pale;g.lineWidth=0.4*W/360;g.stroke();g.fillStyle='#07080c';g.beginPath();g.ellipse(X(0),Y(-20),W*0.006,W*0.004,0,0,7);g.fill();
    // brow plate
    g.beginPath();[[-31,56],[31,56],[27,17],[-27,17]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle='#151826';g.fill();g.strokeStyle=fire;g.lineWidth=0.6*W/360;g.stroke();
    vis(1.6,'#07080c',5);
    // logos
    art(0,37,40,27,(x,y,w,h)=>bullPair(g,I,x,y,w,h,{c:fire}));art(0,-35,13,9,(x,y,w,h)=>fit(g,I.icon,x,y,w,h));art(0,-43,38,5.5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:'#f2f3f6'}));
    for(const s of[-1,1]){art(s*112,-17,48,13,(x,y,w,h)=>fit(g,tint(I.rb,fire),x,y,w,h));art(s*64,-35,16,7,(x,y,w,h)=>word(g,'KV',x,y,w,h,{i:1,c:'#fff'}));art(s*100,50,44,7,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:'#e9ebf0'}))}
    art(180,8,44,24,(x,y,w,h)=>word(g,String(L.d.num),x,y,w,h,{i:1,c:'#fff',e:fire,ew:0.12}));art(180,42,44,8,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.08,c:'#fff'}));art(180,-14,60,14,(x,y,w,h)=>fit(g,I.bulls,x,y,w,h))},
  // white shell with a red crown and silver line work, white logo plate on the brow, blue sweep round the visor with a yellow panel at
  // the pivot, team lettering low on the sides, white chin between two red blocks
  leeuw(S,L,I){const{g,W,H,X,Y,art,span}=S,shape=shaper(S),vis=visorRim(S),red='#d3141f',blue='#1b3a94',navy='#17245a',white='#f5f6f8',yel='#fbbf10',silver='#d9dde4',num=String(L.d.num),last=L.d.name.split(' ').pop().toUpperCase(),line=(el,col,lw,a0=-180,a1=180)=>{g.fillStyle=col;g.fillRect(X(a0),Y(el)-lw*W/720,X(a1)-X(a0),lw*W/360)};
    g.fillStyle=white;g.fillRect(0,0,W,H);
    // crown
    span(red,el=>el>55?[[-180,180]]:null);line(55,navy,0.7);line(52.6,red,0.7);
    g.lineJoin='round';for(const s of[1,-1])for(const p of[[[24,57],[24,64],[52,66],[52,72],[20,74]],[[70,57],[70,68],[104,68],[104,60],[132,60],[132,72],[160,73]],[[150,57],[150,65],[176,66]]])for(const[c,lw]of[[navy,2.6],[silver,1.7]]){g.strokeStyle=c;g.lineWidth=lw*W/360;g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.stroke()}
    // blue sweep: over the visor, round the sides and back
    shape([[0,30],[60,31],[110,33],[180,33],[180,-23],[120,-23],[84,-19],[66,-12],[0,-12]],blue);line(33.8,navy,0.6);line(36,navy,0.5);
    // yellow panel and the red one behind it
    shape([[68,30],[94,31],[104,24],[108,8],[104,-4],[84,-6],[82,4],[74,14],[68,20]],yel);shape([[108,30],[130,31],[126,-4],[108,-4],[112,8]],red);
    // lower side: white with navy pinstripes, red blocks beside the chin
    shape([[88,-29],[176,-31],[176,-30],[88,-28]],navy);shape([[92,-39],[176,-40],[176,-37],[92,-36]],blue);
    shape([[24,-10.5],[60,-10.5],[82,-44],[78,-50],[48,-50]],red);shape([[60,-10.5],[63,-10.5],[85,-44],[82,-44]],navy);span('#10162c',el=>el<-51?[[-180,180]]:null);
    // brow plate
    g.beginPath();[[-31,54],[31,54],[27,17],[-27,17]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(a),Y(e)));g.closePath();g.fillStyle=white;g.fill();g.strokeStyle='#c9ced8';g.lineWidth=0.5*W/360;g.stroke();
    vis(1.6,'#07080c',5);g.fillStyle='#8b909a';for(const s of[-1,1]){g.beginPath();[[13,-25],[25,-20],[25,-26]].forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](X(s*a),Y(e)));g.fill()}g.fillStyle='#22262f';g.beginPath();g.ellipse(X(0),Y(-19),W*0.006,W*0.004,0,0,7);g.fill();
    // logos
    art(0,37,40,27,(x,y,w,h)=>bullPair(g,I,x,y,w,h,{white:1}));art(0,-29,15,10,(x,y,w,h)=>fit(g,I.icon,x,y,w,h));art(0,-38.5,38,5.5,(x,y,w,h)=>word(g,'KIRA VAULT',x,y,w,h,{c:'#14161c'}));
    for(const s of[-1,1]){art(s*62,44,44,8,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{i:1,c:navy}));art(s*110,-14,48,13,(x,y,w,h)=>{const t=tint(I.rb,'#fff'),r=tint(I.rb,red);for(let i=0;i<16;i++)fit(g,t,x+Math.cos(i*0.393)*h*0.07,y+Math.sin(i*0.393)*h*0.07,w,h);fit(g,r,x,y,w,h)});art(s*68,-40,18,5,(x,y,w,h)=>word(g,'MINDSTRIKE',x,y,w,h,{c:white}))}
    art(180,12,44,26,(x,y,w,h)=>word(g,num,x,y,w,h,{i:1,c:white,e:navy,ew:0.12}));art(180,44,44,8,(x,y,w,h)=>word(g,last,x,y,w,h,{f:'Arial',ls:0.08,c:navy}));art(180,-12,60,14,(x,y,w,h)=>fit(g,I.bulls,x,y,w,h))},
};
export async function helmetArt(L,W=3072){const I=await logos(L.kit),S=sheet(W);ART[L.helmet](S,L,I);return toTex(S.c)}
// visor: tinted mirror with a dark sun strip carrying the team name (visor UVs: u across, v = 1 at the top)
export function visorArt(L,I){const c=canvas(1024,256),g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,256);q.addColorStop(0.34,L.visor);q.addColorStop(1,L.visor2||'#0c1c44');g.fillStyle=q;g.fillRect(0,0,1024,256);
  g.fillStyle='#050608';g.fillRect(0,0,1024,92);if(L.strip){for(const[x,w]of[[300,60],[590,46],[700,14]]){g.fillStyle='rgba(90,160,200,0.30)';g.fillRect(x,92,w,164)}g.fillStyle=L.strip.c;g.fillRect(0,0,1024,92);for(const s of[0,1]){const x=s?850:0;g.fillStyle=L.strip.ends||'#f4f5f8';g.beginPath();g.moveTo(x+(s?14:0),0);g.lineTo(x+(s?174:160),0);g.lineTo(x+174,92);g.lineTo(x,92);g.fill();flag(g,L.flag,x+(s?34:92),30,48,32);g.fillStyle='#07080c';g.fillRect(x?984:0,0,40,18)}if(L.strip.logo&&I)fit(g,I[L.strip.logo],270,14,484,64);else word(g,L.strip.t,260,18,504,56,{f:'Eurostile,"Arial Black"',c:L.strip.ink})}else mark(g,L.kit.team,322,26,380,42);return toTex(c)}
export async function dressHelmet(root,L,own,size){   // root: helmet_v2.glb scene or the seated driver; materials must already be this figure's own
  const art=await helmetArt(L,size),v=visorArt(L,L.strip&&L.strip.logo?await logos(L.kit):null);own&&own.push(art,v);
  root.traverse(o=>{if(!o.isMesh)return;const m=o.material,n=m.name;if(n==='M_Helmet'||n==='Helmet'){m.map=art;m.color.set('#fff');m.roughness=0.22;m.needsUpdate=true}
    if(n==='M_HelmetVisor'||n==='Visor'){m.map=v;m.color.set('#fff');m.metalness=0.75;m.roughness=0.09;if(L.strip){const c=canvas(4,256),q=c.getContext('2d');q.fillStyle='#ff0';q.fillRect(0,0,4,92);q.fillStyle='#fff';q.fillRect(0,92,4,164);const t=toTex(c);t.colorSpace=THREE.NoColorSpace;own&&own.push(t);m.metalnessMap=t}m.needsUpdate=true}})}
