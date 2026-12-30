// Car meshes: GLB loading + livery tint, and a box-built fallback car. Nose points +x.
import{canada}from'./maple.js';
import * as THREE from 'three';
import{GLTFLoader}from'../lib/addons/loaders/GLTFLoader.js';

import{DIR,lookOf,helmetOf,tex,digits,panels,suitAtlas,decalMaterial,dressHelmet,jack}from'./drivers/kit.js';
import{team}from'./data/teams.js';
import{DRIVERS}from'./data/drivers.js';
import{GLOVES2}from'./data/looks.js';
import{makeDash}from'./dash.js';

export const CAR_LEN=5.4,WHEEL_R=0.36; // metres (tools/blender_split.py normalises every car to this)
export const LOD2_DIST=55;            // beyond this AI cars switch to the merged ~2k-tri node

// one load per file, shared by every car of that team
const files=new Map();
export function loadGLB(url){
  if(!files.has(url))files.set(url,new Promise((res,rej)=>new GLTFLoader().load(url,g=>res(g.scene),undefined,e=>{files.delete(url);rej(e)}))); // failed loads can be retried
  return files.get(url);
}
const tinted=new Map();
// repaints (team.tint over another team's model): only the body paint where the team names its materials (team.tintMat),
// so tyres, carbon and the cockpit keep their own colours; the baked distant models have one atlas and get it all
const tintable=(T,mt,hi)=>!hi||!T.tintMat||new RegExp(T.tintMat,'i').test(mt.name||'');
// and the base team's sponsor decals can be hidden (team.hideMat)
const hideBase=(T,m)=>{if(T.hideMat){const re=new RegExp(T.hideMat,'i');m.traverse(o=>{if(o.isMesh&&re.test(o.material.name||''))o.visible=false})}}; // team id -> {original material -> tinted clone}
// painted liveries (team.livery, made by tools/car_livery): the near model's body paint and the distant model's atlas get the team's own texture;
// the number panels are drawn for the driver
const plates=new Map();
function plate(T,code){const D=DRIVERS.find(d=>d.code===code)||DRIVERS.find(d=>d.team===T.id),k=D.code;if(plates.has(k))return plates.get(k);
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#0a6fd0';g.fillRect(0,0,512,512);g.fillStyle='#fff';g.textAlign='center';
  g.font='900 60px Arial,sans-serif';g.fillText(D.name.split(' ').pop().toUpperCase(),256,72,330);g.font='italic 900 250px "Arial Black",Arial,sans-serif';g.fillText(String(D.num),246,362,330);
  const t=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;plates.set(k,t);return t}
// (the car models' texture coordinates run past 0..1, so the paint has to repeat)
function paintTex(T,hi){const t=tex(`assets/cars/livery/${T.livery}_${hi?'hi':'lod'}.webp`,true);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
function paintCar(T,m,hi,code){const own=new Map(),inWing=o=>{for(let p=o;p&&p!==m;p=p.parent)if(/^wing_/.test(p.name))return true;return false};
  m.traverse(o=>{if(!o.isMesh)return;const n=o.material.name||'',paint=hi?/paint/i.test(n):true,num=hi&&/number/i.test(n);if(!paint&&!num)return;
    const wing=hi&&paint&&T.wingColor&&inWing(o),key=o.material.uuid+wing;   // the wings share texture with the body, so they get a plain colour
    let c=own.get(key);if(!c){c=o.material.clone();own.set(key,c);c.map=num?plate(T,code):wing?null:paintTex(T,hi);c.color.set(wing?T.wingColor:'#fff');if(!hi)c.color.setScalar(0.62);c.needsUpdate=true}o.material=c})}
// number sheets for the drivers the car models were not made for: the base driver's names and numbers are cleared from the
// model's own texture and this driver's are drawn in the same places and style (draw works on a W x H copy of the sheet)
function hollow12(g,x,y,w,h,col){   // outlined "12" with rounded corners, like the 63 it replaces
  const c=document.createElement('canvas');c.width=w;c.height=h;const q=c.getContext('2d'),s=h/270;q.translate((w-330*s)/2,0);q.scale(s,s);q.lineJoin=q.lineCap='round';
  const path=()=>{q.beginPath();q.moveTo(48,84);q.lineTo(98,46);q.lineTo(98,224);q.moveTo(182,92);q.bezierCurveTo(186,28,288,28,288,96);q.bezierCurveTo(288,140,214,176,186,224);q.lineTo(290,224)};
  q.strokeStyle=col;q.lineWidth=82;path();q.stroke();q.globalCompositeOperation='destination-out';q.lineWidth=46;path();q.stroke();g.drawImage(c,x,y)}
function sixteen(g,x,y,h,col){   // slanted "16" with square corners, like the 44 it replaces
  g.save();g.transform(h,0,-0.30*h,h,x+0.30*h,y);g.fillStyle=g.strokeStyle=col;g.beginPath();[[0,0.2],[0.3,0],[0.5,0],[0.5,1],[0.25,1],[0.25,0.32],[0,0.44]].forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](a,b));g.fill();
  g.lineWidth=0.23;g.lineJoin='miter';g.lineCap='butt';g.beginPath();g.moveTo(1.38,0.115);g.lineTo(0.90,0.115);g.lineTo(0.755,0.26);g.lineTo(0.755,0.885);g.lineTo(1.265,0.885);g.lineTo(1.265,0.5);g.lineTo(0.755,0.5);g.stroke();g.restore()}
const mclPlate=(name,num,w,k)=>({team:'mclaren',lift:1,W:512,H:512,draw(g){   // square open digits, as on the race suit
  g.fillStyle='#191b1d';g.fillRect(0,0,512,512);g.fillStyle='#ff800a';g.fillRect(0,128,512,384);g.fillStyle='#f4f5f6';g.textBaseline='middle';g.textAlign='center';g.font='700 66px Arial,sans-serif';g.fillText(name,256,52,300);
  digits(g,num,243-w/2,141,w,230,'#141517',k)}});
const wilPlate=(num,name)=>({team:'williams',lift:1,W:512,H:512,draw(g){   // white number on the blue nose
  g.fillStyle='#1668e4';g.fillRect(0,0,512,512);g.fillStyle='#f4f5f6';g.textBaseline='middle';g.textAlign='center';g.font='700 66px Arial,sans-serif';g.fillText(name,256,56,300);
  g.font='900 270px Montserrat,"Avenir Next","Arial Black",Arial,sans-serif';g.fillText(num,250,322,330)}});
// slanted square "30" on the same grid as the 41 it replaces: k = lean, b = bar width, q = gap
function thirty(g,x,y,w,h,k,b,q,col){const d=(w-k*h-q)/2,P=(x0,p)=>{g.beginPath();p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](x0+a+k*(h-e),y+e));g.closePath()},t=b*0.72,m=(h-t)/2;g.fillStyle=col;
  P(x,[[0,0],[d,0],[d,h],[0,h],[0,h-t],[d-b,h-t],[d-b,m+t],[d*0.16,m+t],[d*0.16,m],[d-b,m],[d-b,t],[0,t]]);g.fill();const o=x+d+q;
  g.beginPath();for(const p of[[[0,0],[d,0],[d,h],[0,h]],[[b,t],[b,h-t],[d-b,h-t],[d-b,t]]]){p.forEach(([a,e],i)=>g[i?'lineTo':'moveTo'](o+a+k*(h-e),y+e));g.closePath()}g.fill('evenodd')}
// slab "31" like the model's own 87, in a box of 1.78 x 1
function slab31(g,x,y,h,col){g.save();g.translate(x,y);g.scale(h/100,h/100);g.fillStyle=g.strokeStyle=col;g.lineWidth=26;g.beginPath();g.ellipse(45,30.5,29,17.5,0,-2.75,1.57);g.stroke();g.beginPath();g.ellipse(45,67.5,32,19.5,0,-1.57,2.75);g.stroke();
  g.beginPath();[[106,12],[136,0],[158,0],[158,78],[178,78],[178,100],[108,100],[108,78],[128,78],[128,30],[106,36]].forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](a,b));g.fill();g.restore()}
const SHEETS={
  OCO:{team:'haas',mats:{   // this model has its numbers in the paint: 87 on the nose and on both sides of the engine cover
    decal:{W:2048,H:2048,draw(g){g.clearRect(352,764,144,84);slab31(g,364,773,67,'#e10600')}},
    chasis:{W:1024,H:1024,wipe(g){for(const x of[466,590]){const d=g.getImageData(x,13,29,55),p=d.data;for(let i=0;i<p.length;i+=4){const a=Math.max(p[i],p[i+1],p[i+2]);if(a>20&&a-Math.min(p[i],p[i+1],p[i+2])<26)p[i]=p[i+1]=p[i+2]=12}g.putImageData(d,x,13)}},draw(g){this.wipe(g);
      g.save();g.translate(492,18);g.rotate(Math.PI/2);slab31(g,0,0,25,'#a9a9a9');g.restore();g.save();g.translate(592.5,64);g.rotate(-Math.PI/2);slab31(g,0,0,25,'#a9a9a9');g.restore()}}}},
  BOR:{team:'audi',W:1024,H:1024,draw(g){   // names and a 5 in the weight and orange of the model's own 27
    g.clearRect(150,50,220,56);g.clearRect(640,50,384,56);g.clearRect(0,240,1024,784);const f=(w,s)=>`${w} ${s}px Montserrat,"Avenir Next",Arial,sans-serif`;g.textBaseline='alphabetic';g.textAlign='left';
    g.fillStyle='#eef0f1';g.font=f(600,36);g.fillText('5',168,93);g.fillText('GABRIEL',212,93,148);g.fillText('BORTOLETO',664,93,324);
    g.fillStyle='#17181a';g.textAlign='center';g.font=f(800,108);g.fillText('BORTOLETO',512,351,820);
    g.strokeStyle='#e84600';g.lineWidth=82;g.lineJoin='miter';g.lineCap='butt';g.beginPath();g.moveTo(668,488);g.lineTo(452,488);g.lineTo(428,662);g.ellipse(510,728,124,111,0,-2.42,2.45);g.stroke()}},
  LAW:{team:'racing_bulls',W:1024,H:512,draw(g){
    g.clearRect(0,0,1024,512);g.save();g.beginPath();[[329,52],[395,52],[379,96],[313,96]].forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](a,b));g.clip();g.fillStyle='#0a1fd0';g.fillRect(313,52,82,44);jack(g,322,53,32,22);g.fillStyle='#e0101c';for(const[a,b]of[[372,60],[362,70],[380,70],[368,84]]){g.beginPath();for(let i=0;i<10;i++){const r=i%2?2:4.6,t=i*0.628-1.571;g.lineTo(a+r*Math.cos(t),b+r*Math.sin(t))}g.fill()}g.restore();
    g.save();g.transform(1,0,-0.30,1,27,0);g.textBaseline='alphabetic';g.textAlign='left';g.fillStyle='#0f0e10';g.font='900 46px "Arial Black",Arial,sans-serif';g.fillText('LAWSON',405,91,292);g.restore();
    thirty(g,98,222,210,198,0.254,45,7,'#0000e8');
    g.fillStyle='#e8e8e8';g.beginPath();[[674,241],[933,241],[870,401],[611,401]].forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](a,b));g.fill();thirty(g,628,253,288,136,0.393,54,11,'#e60000')}},
  BOT:{team:'cadillac',W:512,H:512,draw(g){   // two 7s in the weight and height of the model's own 11
    g.fillStyle='#000';g.fillRect(0,0,512,512);g.fillStyle='#e0e4e0';g.textBaseline='alphabetic';g.textAlign='center';g.font='700 78px Montserrat,"Avenir Next",Arial,sans-serif';g.fillText('V.BOTTAS',256,78,330);
    for(const x of[118,248]){g.beginPath();[[0,142],[122,142],[122,186],[68,371],[20,371],[72,190],[0,190]].forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](x+a,b));g.fill()}}},
  NOR:mclPlate('L.NORRIS','4',178),PIA:mclPlate('O.PIASTRI','81',290,0.17),
  LEC:{team:'ferrari',lift:1,W:1024,H:1024,draw(g){
    g.clearRect(0,150,1024,874);g.clearRect(720,0,304,150);g.textBaseline='alphabetic';g.textAlign='right';g.fillStyle='#e1e6e2';g.font='italic 700 50px Arial,sans-serif';
    for(const x of[452,974]){g.fillText('CHARLES',x-6,224,250);g.fillText('LECLERC',x-14,275,250)}
    sixteen(g,800,60,72,'#e1e6e2');sixteen(g,196,500,376,'#e1e6e2')}},
  ANT:{team:'mercedes',W:1024,H:512,draw(g){
    g.clearRect(0,0,560,512);g.clearRect(560,130,464,382);g.fillStyle='#0f1213';g.fillRect(690,24,286,78);
    g.textBaseline='middle';g.textAlign='center';g.fillStyle='#eef0f1';g.font='700 92px Arial,sans-serif';g.fillText('Kimi',257,64);
    g.font='700 54px Arial,sans-serif';g.fillText('Kimi',772,64);hollow12(g,868,24,100,78,'#eef0f1');
    hollow12(g,56,200,397,270,'#0f1213');hollow12(g,571,200,394,270,'#19d3c0')}},
  ALB:wilPlate('23','ALBON'),SAI:wilPlate('55','SAINZ'),
  STR:{team:'aston_martin',W:1024,H:1024,draw(g){   // the model's own 1, with an 8 in the same weight and colour
    g.clearRect(0,0,1024,130);g.clearRect(385,400,440,540);const f=(w,s)=>`${w} ${s}px Optima,"Gill Sans",Candara,Arial,sans-serif`;
    g.textBaseline='alphabetic';g.textAlign='right';g.fillStyle='#e2e6e2';g.font=f(400,37);g.fillText('LANCE',323,38,200);g.font=f(700,64);g.fillText('STROLL',323,101,272);g.fillRect(353,11,155,90);canada(g,357,15,147,82);
    g.textAlign='left';g.font=f(700,80);g.fillText('STR18',673,83,248);
    const ring=(cy,rx,ry)=>{g.beginPath();g.ellipse(592,cy,rx,ry,0,0,7);g.stroke()};for(const[lw,c]of[[98,'rgba(40,50,20,0.75)'],[92,'#cbe25a']]){g.strokeStyle=c;g.lineWidth=lw;ring(543,112,79);ring(774,136,99)}}},
  HAD:{team:'red_bull',W:1024,H:1024,draw(g){   // blocky 6 on the same 72 px grid as the 3
    g.clearRect(0,0,1024,1024);['#1c3fa0','#eef0f1','#e0202c'].forEach((c,i)=>{g.fillStyle=c;g.fillRect(140+i*48,92,48,88)});
    const f=(w,s)=>`${w} ${s}px "Arial Narrow",Arial,sans-serif`;g.textBaseline='alphabetic';g.textAlign='left';
    g.fillStyle='#b9b6ba';g.font=f(700,108);g.fillText('I.HADJAR',316,172,568);
    g.fillStyle='#e2e6e2';g.font=f(400,120);g.fillText('ISACK',140,349,300);g.font=f(700,120);g.fillText('HADJAR',470,349,415);
    g.fillStyle='#e6e3e7';g.fillRect(346,624,333,334);g.fillRect(418,552,261,80);
    g.fillStyle='#de2027';[[1,0,3,1],[0,1,1,4],[0,2,4,1],[3,2,1,3],[0,4,4,1]].forEach(([x,y,w,h])=>g.fillRect(368+x*72,575+y*72,w*72,h*72))}},
},sheets=new Map();
// a driver in another team's car (Mix): name and number in the same places, in that team's colours
function fitNum(g,n,x,y,w,h,col,{lean=0,line=0,edge='#fff'}={}){g.save();g.font='900 200px "Arial Black",Arial,sans-serif';g.textAlign='left';g.textBaseline='alphabetic';const t=String(n),m=g.measureText(t),mw=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,mh=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent,
    ky=h/mh,kx=Math.min(ky*1.15,(w-lean*h)/mw);g.transform(1,0,-lean,1,x+(w-lean*h-mw*kx)/2+lean*h,y);g.scale(kx,ky);if(line){g.strokeStyle=edge;g.lineWidth=line/ky*2;g.lineJoin='round';g.strokeText(t,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)}g.fillStyle=col;g.fillText(t,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);g.restore()}
const words=(g,t,x,y,w,font,col,al='center')=>{g.font=font;g.fillStyle=col;g.textAlign=al;g.textBaseline='alphabetic';g.fillText(t,x,y,w)};
const GUEST={
  mclaren:(n,U,I)=>({lift:1,W:512,H:512,draw(g){g.fillStyle='#191b1d';g.fillRect(0,0,512,512);g.fillStyle='#ff800a';g.fillRect(0,128,512,384);words(g,`${I}.${U}`,256,76,300,'700 66px Arial,sans-serif','#f4f5f6');fitNum(g,n,98,141,290,230,'#141517')}}),williams:(n,U)=>wilPlate(String(n),U),
  haas:n=>({mats:{decal:{W:2048,H:2048,draw(g){g.clearRect(352,764,144,84);fitNum(g,n,364,773,119,67,'#e10600')}},
    chasis:{W:1024,H:1024,draw(g){SHEETS.OCO.mats.chasis.wipe(g);for(const[x,y,r]of[[492,18,1],[592.5,64,-1]]){g.save();g.translate(x,y);g.rotate(r*Math.PI/2);fitNum(g,n,0,0,45,25,'#a9a9a9');g.restore()}}}}}),
  audi:(n,U,I,F)=>({W:1024,H:1024,draw(g){g.clearRect(150,50,220,56);g.clearRect(640,50,384,56);g.clearRect(0,240,1024,784);const f=(w,s)=>`${w} ${s}px Montserrat,"Avenir Next",Arial,sans-serif`;
    words(g,`${n} ${F}`,168,93,196,f(600,36),'#eef0f1','left');words(g,U,664,93,324,f(600,36),'#eef0f1','left');words(g,U,512,351,820,f(800,108),'#17181a');fitNum(g,n,300,452,424,392,'#e84600')}}),
  racing_bulls:(n,U)=>({W:1024,H:512,draw(g){g.clearRect(0,0,1024,512);g.save();g.transform(1,0,-.3,1,27,0);words(g,U,405,91,292,'900 46px "Arial Black",Arial,sans-serif','#0f0e10','left');g.restore();fitNum(g,n,98,222,210,198,'#0000e8',{lean:.25});
    g.fillStyle='#e8e8e8';g.beginPath();[[674,241],[933,241],[870,401],[611,401]].forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](a,b));g.fill();fitNum(g,n,628,253,288,136,'#e60000',{lean:.39})}}),
  cadillac:(n,U,I)=>({W:512,H:512,draw(g){g.fillStyle='#000';g.fillRect(0,0,512,512);words(g,`${I}.${U}`,256,78,330,'700 78px Montserrat,"Avenir Next",Arial,sans-serif','#e0e4e0');fitNum(g,n,118,142,252,229,'#e0e4e0')}}),
  ferrari:(n,U,I,F)=>({lift:1,W:1024,H:1024,draw(g){g.clearRect(0,150,1024,874);g.clearRect(720,0,304,150);for(const x of[452,974]){words(g,F,x-6,224,250,'italic 700 50px Arial,sans-serif','#e1e6e2','right');words(g,U,x-14,275,250,'italic 700 50px Arial,sans-serif','#e1e6e2','right')}
    fitNum(g,n,800,60,130,72,'#e1e6e2',{lean:.3});fitNum(g,n,196,500,620,376,'#e1e6e2',{lean:.3})}}),
  mercedes:(n,U)=>({W:1024,H:512,draw(g){g.clearRect(0,0,560,512);g.clearRect(560,130,464,382);g.fillStyle='#0f1213';g.fillRect(690,24,286,78);words(g,U,257,94,430,'700 84px Arial,sans-serif','#eef0f1');words(g,U,776,82,160,'700 54px Arial,sans-serif','#eef0f1');
    fitNum(g,n,868,30,100,64,'#eef0f1');fitNum(g,n,56,205,397,255,'#0f1213');fitNum(g,n,571,205,394,255,'#19d3c0')}}),
  aston_martin:(n,U,I,F,C)=>({W:1024,H:1024,draw(g){g.clearRect(0,0,1024,130);g.clearRect(0,400,1024,540);const f=(w,s)=>`${w} ${s}px Optima,"Gill Sans",Candara,Arial,sans-serif`;words(g,F,323,38,200,f(400,37),'#e2e6e2','right');words(g,U,323,101,300,f(700,64),'#e2e6e2','right');words(g,C+n,673,83,248,f(700,80),'#e2e6e2','left');fitNum(g,n,290,455,440,420,'#cbe25a')}}),
  red_bull:(n,U,I,F)=>({W:1024,H:1024,draw(g){g.clearRect(0,0,1024,1024);const f=(w,s)=>`${w} ${s}px "Arial Narrow",Arial,sans-serif`;words(g,`${I}.${U}`,316,172,568,f(700,108),'#b9b6ba','left');words(g,F,140,349,300,f(400,120),'#e2e6e2','left');words(g,U,470,349,415,f(700,120),'#e2e6e2','left');fitNum(g,n,312,562,400,384,'#de2027',{line:16,edge:'#e6e3e7'})}})},guests=new Map();
function sheetFor(T,code){const D=DRIVERS.find(d=>d.code===code);if(!D||D.team===T.id)return SHEETS[code];const k=code+'@'+T.id;if(!guests.has(k)){const q=D.name.toUpperCase().split(' '),mk=GUEST[T.id];guests.set(k,mk?{...mk(D.num,q.slice(1).join(' '),q[0][0],q[0],code),team:T.id,key:k}:null)}return guests.get(k)}
function numberSheet(map,code,S){if(sheets.has(code))return sheets.get(code);
  const c=document.createElement('canvas');c.width=S.W;c.height=S.H;const g=c.getContext('2d');g.drawImage(map.image,0,0,S.W,S.H);S.draw(g);
  const t=new THREE.CanvasTexture(c);t.flipY=map.flipY;t.colorSpace=map.colorSpace;t.wrapS=map.wrapS;t.wrapT=map.wrapT;t.anisotropy=8;sheets.set(code,t);return t}
function ownNumber(T,m,code){const S=sheetFor(T,code);if(!S||S.team!==T.id)return;code=S.key||code;
  if(S.mats){m.traverse(o=>{const q=o.isMesh&&o.material.map&&S.mats[o.material.name];if(q){const c=o.material=o.material.clone();c.map=numberSheet(c.map,code+o.material.name,q);c.needsUpdate=true}});return}
  m.traverse(o=>{if(o.isMesh&&/number/i.test(o.material.name||'')&&o.material.map){const c=o.material=o.material.clone();c.map=numberSheet(c.map,code,S);if(S.key)c.side=THREE.FrontSide;if(S.lift){c.polygonOffset=true;c.polygonOffsetFactor=-6;c.polygonOffsetUnits=-600}c.needsUpdate=true}})}
// liveries with their own parts (T.parts: assets/cars/livery/<livery>_parts.glb + .webp): the rear wing takes the place of the
// base car's, the engine cover fin and barge boards lie on its bare carbon; and coloured wheel rings (T.rims: stops round the ring)
const rims=new Map();
function rimTex(T,map){if(!rims.has(T.id)){const i=map.image,c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.drawImage(i,0,0,1024,1024);
    const q=g.createConicGradient(0,283.5,280.5);T.rims.forEach(([p,k])=>q.addColorStop(p,k));g.fillStyle=q;g.beginPath();g.arc(283.5,280.5,208,0,7);g.arc(283.5,280.5,62,0,7,true);g.fill();
    const t=new THREE.CanvasTexture(c);t.flipY=map.flipY;t.colorSpace=map.colorSpace;t.wrapS=map.wrapS;t.wrapT=map.wrapT;t.anisotropy=8;rims.set(T.id,t)}return rims.get(T.id)}
async function ownParts(T,m){if(!T.parts)return;const src=await loadGLB(`assets/cars/livery/${T.livery}_parts.glb`),geo={};src.traverse(o=>{if(o.isMesh)geo[o.name.replace('parts_','')]=o.geometry});
  const at=(o,n)=>{for(let p=o;p&&p!==m;p=p.parent)if(p.name===n)return true;return false},host={};let hub=null;
  m.traverse(o=>{if(!o.isMesh)return;const n=o.material.name||'';if(/paint/i.test(n))for(const k in geo)if(at(o,k))(host[k]=host[k]||[]).push(o);
    if(T.rims&&/wheel_hub/i.test(n)&&o.material.map){if(!hub){hub=o.material.clone();hub.map=rimTex(T,hub.map)}o.material=hub}});
  for(const k in host){const o=host[k][0],mt=o.material.clone(),t=tex(`assets/cars/livery/${T.livery}_parts.webp`,true);mt.map=t;mt.side=THREE.DoubleSide;const q=new THREE.Mesh(geo[k],mt);q.name='livery_'+k;q.position.copy(o.position);q.quaternion.copy(o.quaternion);q.scale.copy(o.scale);q.castShadow=o.castShadow;q.receiveShadow=o.receiveShadow;
    if(k!=='body')for(const h of host[k])h.visible=false;o.parent.add(q)}}
// drop cached detailed (_hi) models except the given teams' (the menu turntable loads one per team browsed)
export function releaseCars(keepTeams=[]){
  const keep=new Set(keepTeams.map(id=>`assets/cars/${team(id).model}_hi.glb`));
  for(const url of[...files.keys()])if(url.endsWith('_hi.glb')&&!keep.has(url))files.delete(url);
  tinted.clear();
}

// the merged distant model of some cars has stray points far above the rear wing (a black spike): bring every point back
// under the outline of the baked model at that place along the car
function trimFar(base){if(base.userData.trim)return;base.userData.trim=true;base.updateMatrixWorld(true);const B=0.2,top=new Map(),v=new THREE.Vector3(),far=[];
  const isFar=o=>{for(let p=o;p&&p!==base;p=p.parent)if(p.name==='lod2')return true;return false};
  base.traverse(o=>{if(!o.isMesh)return;if(isFar(o)){far.push(o);return}const P=o.geometry.attributes.position;
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);const k=Math.round(v.z/B);for(const q of[k-1,k,k+1])if(!(top.get(q)>v.y))top.set(q,v.y)}});
  for(const o of far){const P=o.geometry.attributes.position,inv=o.matrixWorld.clone().invert();let n=0;
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);const h=top.get(Math.round(v.z/B));if(h!==undefined&&v.y>h+0.03){v.y=h;v.applyMatrix4(inv);P.setXYZ(i,v.x,v.y,v.z);n++}}
    if(n){P.needsUpdate=true;o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere()}}}

// the Haas model's wind deflector has a saw-tooth top edge: level it into one gentle curve
function smoothScreen(T,base){if(T.model!=='haas'||base.userData.screen)return;base.userData.screen=true;base.updateMatrixWorld(true);const v=new THREE.Vector3();
  base.traverse(o=>{if(!o.isMesh||o.material.name!=='glass')return;const P=o.geometry.attributes.position,inv=o.matrixWorld.clone().invert();
    for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);if(v.y<0.71)continue;v.y=0.718+0.027*Math.max(0,1-(v.x/0.165)**2);v.applyMatrix4(inv);P.setXYZ(i,v.x,v.y,v.z)}
    P.needsUpdate=true;o.geometry.computeVertexNormals()})}

// a team with a livery per driver (Kiraxo: team.liveries) takes its driver's own; anyone else in that car gets the first
function liveryFor(id,code){const T=team(id);if(!T.liveries)return T;const l=T.liveries[code]||T.livery,k=T.id+'_'+l;if(!ofDriver.has(k))ofDriver.set(k,{...T,id:k,livery:l});return ofDriver.get(k)}
const ofDriver=new Map();
// Team car: assets/cars/<model>.glb (AI: baked LOD1 + lod2 node) or <model>_hi.glb (player: full detail).
// Returned group: nose +x, wheels on y=0. userData: nodes (wheel_FL.., wing_front, wing_rear, lod2), lod.
export async function makeTeamCar(teamId,{hi=false,helmet=0xffffff,suit=0xf4f4f4,arms=false,code=null}={}){
  const T=liveryFor(teamId,code),base=await loadGLB(`assets/cars/${T.model}${hi?'_hi':''}.glb`);
  if(hi)smoothScreen(T,base);else trimFar(base);
  const m=base.clone(true);
  if(T.livery)paintCar(T,m,hi,code);if(hi){ownNumber(T,m,code);await ownParts(T,m)}
  if(T.tint!=null&&!(T.livery&&!hi)){const map=tinted.get(T.id)||new Map();tinted.set(T.id,map);
    m.traverse(o=>{if(!o.isMesh||!tintable(T,o.material,hi))return;if(!map.has(o.material)){const c=o.material.clone();c.color.multiply(new THREE.Color(T.tint));map.set(o.material,c)}o.material=map.get(o.material)})}
  if(hi)hideBase(T,m);
  // detailed models: lacquered paint (clear coat over the livery: sharp sun / sky highlights on top of the colour, as in
  // the garage view) and a touch more reflection on the bodywork
  const soft=new Map();   // T.gloss: own copies, the model is shared with another team
  if(hi)m.traverse(o=>{if(!o.isMesh)return;let mt=o.material;if(!mt||mt.userData.coat&&!T.gloss)return;const shiny=/paint|color|colour|number|decal|livery|body/i.test(mt.name||'');
    if(T.gloss){if(!shiny)return;if(!soft.has(mt))soft.set(mt,mt.clone());mt=o.material=soft.get(mt)}
    mt.userData.coat=true;if(!shiny)return;
    if(mt.isMeshPhysicalMaterial){mt.clearcoat=T.gloss?T.gloss.coat:1;mt.clearcoatRoughness=T.gloss?T.gloss.rough:0.07}
    if(T.gloss)mt.roughness=Math.max(mt.roughness,0.42);
    mt.envMapIntensity=T.gloss?T.gloss.env:1.3;mt.needsUpdate=true});
  const nodes={};
  m.traverse(o=>{if(/^(wheel_(FL|FR|RL|RR)|wing_front|wing_rear|lod2|body)$/.test(o.name))nodes[o.name]=o;
    if(o.isMesh&&/cockpit_foam|headrest/i.test(o.material.name||''))o.userData.head=true});   // padding round the driver's head: hidden in the cockpit view like the helmet
  for(const k of['wheel_FL','wheel_FR','wheel_RL','wheel_RR'])if(nodes[k])nodes[k].rotation.order='YXZ';
  setCamber(nodes,T.model);
  const inner=new THREE.Group();inner.add(m);inner.rotation.y=Math.PI/2; // glTF nose +z -> game +x
  const w=new THREE.Group();w.add(inner);
  // player (hi + arms): seated driver model, hands on the wheel; AI: helmet only (one draw call)
  const driver=arms&&hi?await inCarDriver(w,helmet,suit,T.accent,code).catch(e=>{console.warn('in-car driver',e);return addDriver(w,helmet,suit,arms,hi)}):addDriver(w,helmet,suit,arms,hi);
  w.userData={nodes,driver,lod:0,spin:0,sw:arms&&hi?steeringRig(w,driver):null};
  setLod(w,1);return w;
}

// player car: pivot the model's own steering wheel (its sw / steeringwheel materials) at its centre, move the driver so his
// gloves sit on it and put the forearms+gloves ('hands' node of incar.glb) on the same pivot. render.js turns it with the steering.
const SW_MAT=/(^|_)sw(_|\.|$)|steering_?wh?ee?l/i,_b=new THREE.Box3(),_v=new THREE.Vector3();
function handleCentre(parts,w){
  w.updateMatrixWorld(true);const inv=w.matrixWorld.clone().invert(),pts=[];let zmax=0;
  for(const o of parts){const P=o.geometry.attributes.position;if(!P)continue;const m=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld),ix=o.geometry.index;
    const n=ix?ix.count:P.count;   // only the vertices this mesh draws (split wheel pieces share the car's whole vertex list)
    for(let i=0;i<n;i+=2){_v.fromBufferAttribute(P,ix?ix.getX(i):i).applyMatrix4(m);pts.push(_v.x,_v.y,_v.z);zmax=Math.max(zmax,Math.abs(_v.z))}}
  let x=0,y=0,z=0,n=0;for(let i=0;i<pts.length;i+=3)if(Math.abs(pts[i+2])>zmax-0.045){x+=pts[i];y+=pts[i+1];z+=Math.abs(pts[i+2]);n++}
  return n?{x:x/n,y:y/n,z:z/n}:{x:0.494,y:0.657,z:0.126};
}
// everything inside the steering wheel's volume turns with it: whole meshes that sit inside it, and the triangles inside it
// of meshes shared with the rest of the car (split once per geometry and cached, so every copy of the car reuses it)
function grabWheelBits(w,box,parts,driver){
  const bx=box.clone().expandByScalar(0.012),v=new THREE.Vector3(),ob=new THREE.Box3(),add=[];
  w.traverse(o=>{if(!o.isMesh||parts.includes(o)||!o.geometry.attributes.position)return;
    for(let q=o;q;q=q.parent)if(q===driver)return;
    ob.setFromObject(o);if(!ob.intersectsBox(bx))return;
    if(bx.containsBox(ob)){add.push(o);return}
    const g=o.geometry;let S=g.userData.wheelSplit;
    if(!S){const P=g.attributes.position,ix=g.index?g.index.array:null,n=ix?ix.length:P.count,keep=[],take=[];
      for(let t=0;t<n;t+=3){let inside=true;for(let k=0;k<3;k++){v.fromBufferAttribute(P,ix?ix[t+k]:t+k).applyMatrix4(o.matrixWorld);if(!bx.containsPoint(v)){inside=false;break}}
        (inside?take:keep).push(ix?ix[t]:t,ix?ix[t+1]:t+1,ix?ix[t+2]:t+2)}
      if(!take.length)S={none:true};
      else{const rest=g.clone(),wh=g.clone();rest.setIndex(keep);wh.setIndex(take);S={rest,wh}}
      g.userData.wheelSplit=S}
    if(S.none)return;
    o.geometry=S.rest;const m=new THREE.Mesh(S.wh,o.material);m.position.copy(o.position);m.quaternion.copy(o.quaternion);m.scale.copy(o.scale);o.parent.add(m);add.push(m)});
  w.updateMatrixWorld(true);parts.push(...add);
}
// two-bone arms: shoulder fixed on the body, wrist on the glove (which turns with the wheel); the elbow is solved every frame,
// bending towards its rest side (out and down), so a hand at the top of the wheel lifts the elbow out instead of spearing the forearm at the eye
const _q=new THREE.Quaternion(),_W=new THREE.Vector3(),_d=new THREE.Vector3(),_p=new THREE.Vector3(),_E=new THREE.Vector3(),_t=new THREE.Vector3();
export function updateArms(driver){
  const A=driver.userData.arms;if(!A)return;
  for(const a of A){
    a.g.getWorldPosition(_W);driver.worldToLocal(_W);
    _d.copy(_W).sub(a.S);let L=_d.length();if(L<1e-4)continue;_d.multiplyScalar(1/L);
    const reach=a.a+a.b;const Lc=Math.min(L,reach*0.999),x=(a.a*a.a+Lc*Lc-a.b*a.b)/(2*Lc),h=Math.sqrt(Math.max(0,a.a*a.a-x*x));
    _p.copy(a.pole).addScaledVector(_d,-a.pole.dot(_d));if(_p.lengthSq()<1e-6)_p.set(0,-1,0);_p.normalize();
    _E.copy(a.S).addScaledVector(_d,x).addScaledVector(_p,h);
    if(a.u){_t.copy(_E).sub(a.S).normalize();_q.setFromUnitVectors(a.uDir,_t);a.u.quaternion.copy(_q).multiply(a.uq0)}
    a.f.position.copy(_E);_t.copy(_W).sub(_E);const fl=_t.length();_t.multiplyScalar(1/fl);
    _q.setFromUnitVectors(a.fDir,_t);a.f.quaternion.copy(_q).multiply(a.fq0);a.f.scale.setScalar(Math.max(1,Math.min(1.25,fl/a.b)))}
}
function steeringRig(w,driver){
  w.updateMatrixWorld(true);const parts=[];w.traverse(o=>{if(o.isMesh&&o.material&&SW_MAT.test(o.material.name))parts.push(o)});
  if(!parts.length)return null;
  _b.makeEmpty();parts.forEach(o=>_b.expandByObject(o));const c=_b.getCenter(new THREE.Vector3()),wheelHalf=(_b.max.z-_b.min.z)/2;
  // the wheel's own screen (an LCD material) turns with the wheel, and the live display is fitted onto it
  const near=_b.clone().expandByScalar(0.04),lcd=[];w.traverse(o=>{if(o.isMesh&&o.material&&/lcd/i.test(o.material.name)&&near.intersectsBox(new THREE.Box3().setFromObject(o)))lcd.push(o)});
  let screen=null;if(lcd.length){screen=new THREE.Box3();lcd.forEach(o=>screen.expandByObject(o));screen.translate(c.clone().negate());parts.push(...lcd)}
  grabWheelBits(w,_b,parts,driver);   // knobs, lights and trim that sit on the wheel but use other materials
  const pivot=new THREE.Group();pivot.position.copy(c);w.add(pivot);w.updateMatrixWorld(true);
  parts.forEach(o=>pivot.attach(o));
  pivot.userData.dash=makeDash(pivot,_b.clone().translate(c.clone().negate()),screen);   // wheel / screen boxes in pivot space
  const hands=driver&&driver.getObjectByName('hands');
  const gl=driver&&driver.userData.fitted&&driver.getObjectByName('glove_l'),gr=gl&&driver.getObjectByName('glove_r');
  if(gl&&gr){
    // the Blender pose grips handles centred at (0.494, 0.657, +-0.126) (the Haas wheel): move each glove onto this wheel's
    // own handles (its outermost 4.5 cm each side), fix it to the wheel; the forearms then follow the gloves (updateArms)
    const H=handleCentre(parts,w),arms=[];
    for(const[g,f]of[[gl,driver.getObjectByName('forearm_l')],[gr,driver.getObjectByName('forearm_r')]]){
      const w0=g.position.clone();g.position.x+=H.x-0.494;g.position.y+=H.y-0.657;g.position.z+=Math.sign(g.position.z)*Math.max(-0.04,Math.min(0.04,H.z-0.126));   // grip hole onto this wheel's handle
      const u=driver.getObjectByName(g===gl?'upperarm_l':'upperarm_r');
      if(f&&u){const S=u.position.clone(),E=f.position.clone(),uv=E.clone().sub(S),fv=w0.clone().sub(E);
        // pole: the rest elbow's offset from the shoulder-wrist line, pushed a little further out and down
        const sw=w0.clone().sub(S).normalize(),pole=uv.clone().addScaledVector(sw,-uv.dot(sw)).normalize();pole.y-=0.6;pole.z+=Math.sign(S.z||E.z)*0.9;pole.normalize();
        arms.push({u,f,g,S,a:uv.length(),b:fv.length(),uDir:uv.normalize(),fDir:fv.normalize(),uq0:u.quaternion.clone(),fq0:f.quaternion.clone(),pole})}}
    w.updateMatrixWorld(true);pivot.attach(gl);pivot.attach(gr);driver.userData.arms=arms;updateArms(driver)}

  else if(hands){ // nudge the driver so the gloves' centre meets the wheel centre (small: the model is already fitted to the cockpit)
    _b.makeEmpty();hands.traverse(o=>{if(o.isMesh&&o.material.name==='Gloves')_b.expandByObject(o)});if(_b.isEmpty())_b.setFromObject(hands);
    const half=(_b.max.z-_b.min.z)/2,d=c.clone().sub(_b.getCenter(_v));d.z=0;d.clampLength(0,0.1);
    driver.position.add(d);w.updateMatrixWorld(true);pivot.attach(hands);
    if(half>wheelHalf+0.08)hands.scale.z=Math.max(0.7,(wheelHalf+0.08)/half)}  // only on unusually narrow wheels (the hands wrap the rim)
  return pivot;
}
// 0 = full-detail model (AI cars once upgradeCar has added it; same model as the player's), 1 = baked model,
// 2 = merged distant node (no driver, no wheel animation)
// shadows of the full-detail AI cars are cast by copies of the baked parts (a tenth of the triangles, same outline on the
// ground); the copies draw nothing themselves. ghostStep keeps them in step: steering, lost or removed parts.
const ghostMat=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
function makeGhost(u){const G={};for(const[k,n]of[...Object.entries(u.lo),['driver',u.driver]]){if(!n||k==='lod2'||!n.parent)continue;
    const c=n.clone(true);c.traverse(o=>{o.visible=true;if(o.isMesh){o.material=ghostMat;o.castShadow=true}});c.name='';c.visible=false;n.parent.add(c);G[k]=c}
  return G}
export function ghostStep(u){const G=u.ghost;if(!G||u.lod!==0)return;for(const k in G){const h=u.hiNodes[k];if(!h)continue;G[k].visible=h.visible;if(k[2]==='e'&&k[1]==='h')G[k].rotation.y=h.userData.yaw??h.rotation.y}}
export function setLod(car,lod){
  const u=car.userData;if(!u.lo)u.lo=u.nodes;if(!u.lo||u.lod===lod)return;
  if(lod===0&&!u.hi)lod=1;if(u.lod===lod)return;u.lod=lod;
  const far=lod===2&&!!u.lo.lod2,near=lod===0;
  for(const[k,o]of Object.entries(u.lo))o.visible=near?false:k==='lod2'?far:!far;
  if(u.driver)u.driver.visible=!far&&!near;
  if(u.hi){u.hiRoot.visible=near;if(u.hiDriver)u.hiDriver.visible=near}
  if(u.ghost)for(const k in u.ghost)u.ghost[k].visible=near;
  u.nodes=near?u.hiNodes:u.lo;   // wheels animate on the visible model
}

// AI cars: add the team's full-detail model (and a seated driver) next to the baked one; setLod shows it up close.
// Loaded after the race has started, so the grid appears as fast as before.
export async function upgradeCar(w,teamId,{helmet=0xffffff,suit=0xf4f4f4,code=null}={}){
  const T=liveryFor(teamId,code),base=await loadGLB(`assets/cars/${T.model}_hi.glb`);if(!w.parent&&!w.userData)return;smoothScreen(T,base);
  const m=base.clone(true);
  if(T.livery)paintCar(T,m,true,code);ownNumber(T,m,code);await ownParts(T,m);
  if(T.tint!=null){const map=tinted.get(T.id+'_hi')||new Map();tinted.set(T.id+'_hi',map);
    m.traverse(o=>{if(!o.isMesh||!tintable(T,o.material,true))return;if(!map.has(o.material)){const c=o.material.clone();c.color.multiply(new THREE.Color(T.tint));map.set(o.material,c)}o.material=map.get(o.material)})}
  hideBase(T,m);
  const nodes={};m.traverse(o=>{if(/^(wheel_(FL|FR|RL|RR)|wing_front|wing_rear|body)$/.test(o.name))nodes[o.name]=o});
  for(const k of['wheel_FL','wheel_FR','wheel_RL','wheel_RR'])if(nodes[k])nodes[k].rotation.order='YXZ';
  setCamber(nodes,T.model);
  const inner=new THREE.Group();inner.add(m);inner.rotation.y=Math.PI/2;inner.visible=false;w.add(inner);
  const d=await inCarDriver(w,helmet,suit,T.accent,code).catch(()=>null);if(d)d.visible=false;
  const u=w.userData;if(!u.lo)u.lo=u.nodes;Object.assign(u,{hi:true,hiRoot:inner,hiNodes:nodes,hiDriver:d});
  if(!u.shadowSet){u.shadowSet=true;for(const n of[...Object.values(u.lo),u.driver])n&&n.traverse(o=>{if(o.isMesh)o.castShadow=true})}
  u.ghost=makeGhost(u);
  const cur=u.lod;u.lod=-1;setLod(w,cur);
}

// The front wheels are modelled leaning (camber, about 2.9 degrees; measured on each model's tread): turned round a level
// axle they wobbled. Each wheel turns round its own axle. userData.cam: the axle's lean (rad), yaw: steering angle
const CAMBER={red_bull:2.9,mercedes:2.9,ferrari:2.03,cadillac:2.87,aston_martin:2.9,audi:2.87};
const _qy=new THREE.Quaternion(),_ax=new THREE.Vector3(),_up=new THREE.Vector3(0,1,0);
const WN=['wheel_FL','wheel_FR','wheel_RL','wheel_RR'];
function setCamber(nodes,model){const c=(CAMBER[model]||0)*Math.PI/180;WN.forEach((k,i)=>{if(nodes[k])nodes[k].userData.cam=i===0?c:i===1?-c:0})}
// spin: wheel angle (rad), steer: front-wheel angle (rad, + = right)
export function animateWheels(car,spin,steer){
  const n=car.userData.nodes;if(!n)return;
  for(let i=0;i<4;i++){const w=n[WN[i]];if(!w)continue;const c=w.userData.cam||0,yaw=i>1?0:-steer*(steer>0===(i===1)?1.07:.95);w.userData.yaw=yaw;
    w.quaternion.setFromAxisAngle(_ax.set(Math.cos(c),Math.sin(c),0),spin);if(yaw)w.quaternion.premultiply(_qy.setFromAxisAngle(_up,yaw))}
}

export function fallbackCar(color){
  const g=new THREE.Group(),L=c=>new THREE.MeshLambertMaterial({color:c});
  const body=L(color),dark=L(0x15181e),wheel=L(0x0b0b0b),white=L(0xf4f4f4);
  const add=(geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o};
  // built in decimetres, scaled to metres below
  add(new THREE.BoxGeometry(26,5,9),body,-2,6,0);
  add(new THREE.BoxGeometry(18,3.4,5),body,16,4.6,0).rotation.z=-0.08;
  add(new THREE.BoxGeometry(12,5,8),body,-10,8,0);
  add(new THREE.BoxGeometry(14,4,6),dark,0,5,11).scale.set(1,1,0.5);add(new THREE.BoxGeometry(14,4,4),body,-1,5.5,8.5);add(new THREE.BoxGeometry(14,4,4),body,-1,5.5,-8.5);
  add(new THREE.BoxGeometry(5,1,26),white,27,1.8,0);
  add(new THREE.BoxGeometry(2,1,26),body,-19,12,0);add(new THREE.BoxGeometry(4,9,2),dark,-18,8,0);
  add(new THREE.BoxGeometry(5,1.6,24),dark,-19,3,0);
  const cyl=new THREE.CylinderGeometry(5.8,5.8,6.5,20);
  for(const[x,z]of[[15,-10.5],[15,10.5],[-14,-11],[-14,11]]){const o=add(cyl,wheel,x,5.8,z);o.rotation.x=Math.PI/2;o.add(new THREE.Mesh(new THREE.CylinderGeometry(3,3,6.6,12),body))}
  add(new THREE.SphereGeometry(3.1,12,10),L(0xf2e91a),-2,10,0);
  add(new THREE.TorusGeometry(4.2,0.5,6,14,Math.PI),dark,0,10.5,0).rotation.set(0,Math.PI/2,0);
  g.scale.setScalar(0.1);
  const w=new THREE.Group();w.add(g);return w;
}

// player's driver: assets/drivers/incar.glb ("Race Car Driver" by tomkart, CC BY 4.0; fitted by tools/blender_incar_driver.py to the
// same helmet/grip spots as addDriver below). Helmet + visor are marked as head (hidden in the cockpit view).
// seated cockpit driver (tools/pose_incar_driver.py from driver_v2 + helmet_v2): suit, gloves and helmet are tinted
// through the v2 livery masks (R panel, G piping, B trim) over the texture's own shading; head parts flagged for the cockpit cam
const MASKS={};
function maskTex(f){if(!MASKS[f]){const t=new THREE.TextureLoader().load('assets/drivers/v2_livery/'+f);t.flipY=false;t.colorSpace=THREE.NoColorSpace;MASKS[f]=t}return MASKS[f]}
function liveryTint(mt,mask,cols,decals){
  const U={uMask:{value:maskTex(mask)},uC0:{value:new THREE.Color(cols[0])},uC1:{value:new THREE.Color(cols[1])},uC2:{value:new THREE.Color(cols[2])},uC3:{value:new THREE.Color(cols[3])},uDec:{value:decals?maskTex(decals):null}};
  mt.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uMask'+(decals?',uDec':'')+';uniform vec3 uC0,uC1,uC2,uC3;')
      .replace('#include <map_fragment>',`#include <map_fragment>
  {vec3 m=texture2D(uMask,vMapUv).rgb;vec3 c=uC0;c=mix(c,uC1,m.r);c=mix(c,uC2,m.g);c=mix(c,uC3,m.b);
   float l=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));c*=clamp(0.55+l*1.6,0.55,1.25);   // keep the texture's quilting / AO
   ${decals?'vec4 d=texture2D(uDec,vMapUv);c=mix(c,d.rgb,d.a);':''}diffuseColor.rgb=c;}`)};
  mt.customProgramCacheKey=()=>'livery-'+mask;mt.needsUpdate=true;
}
// drivers with their own look (data/looks.js): v3 suit, logos and helmet artwork on the same pose
async function inCarLook(car,L){
  const K=L.kit,[b,atlas,dc]=await Promise.all([loadGLB(DIR+'incar_v3.glb'),suitAtlas(L,1024),K.slots?loadGLB(`${DIR}incar_decals_${K.slots}.glb`):null]),d=b.clone(true);
  if(dc){let q=null;dc.traverse(o=>{if(o.isMesh)q=o.geometry});d.traverse(o=>{if(o.isMesh&&o.material.name==='M_Decals')o.geometry=q})}   // this team's logo positions
  d.traverse(o=>{if(!o.isMesh)return;const mt=o.material=o.material.clone(),n=mt.name;
    if(n==='Suit'){panels(mt,tex(`${DIR}suit_${K.suit}.png`),K.c);mt.side=THREE.DoubleSide}
    if(n==='Fist'){mt.color.set(K.gloves[0]);mt.side=THREE.DoubleSide}
    if(n==='M_Decals')decalMaterial(mt,atlas);
    if(n==='Helmet'||n==='Visor'||n==='HelmetLining')o.userData.head=true});
  await dressHelmet(d,L,null,2048);d.userData.fitted=true;car.add(d);return d}
async function inCarDriver(car,helmetColor,suitColor,accent=0xffffff,code=null){
  const L=lookOf(code);if(L)try{return await inCarLook(car,L)}catch(e){console.warn('driver look',code,e)}
  const d=(await loadGLB('assets/drivers/incar_v2.glb')).clone(true);
  const HL=helmetOf(code);if(HL){suitColor=HL.suit;accent=HL.panel}const g2=HL?HL.glove:GLOVES2[code],dark=0x15171c,lift=c=>new THREE.Color(c).getHSL({h:0,s:0,l:0}).l<0.12?0x2a2f3a:c;   // very dark teams: suit not pure black
  d.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;o.material=o.material.clone();o.material.color.set(0xffffff);
    if(n==='Suit')liveryTint(o.material,'suit_mask.png',[lift(suitColor),accent,accent,dark]);
    if(n==='Fist'){o.material.color.set(g2?g2[0]:lift(suitColor));o.material.side=THREE.DoubleSide}
    if(n==='Gloves')liveryTint(o.material,'gloves_mask.png',g2||[lift(suitColor),accent,accent,dark]);
    if(n==='Helmet'&&!HL)liveryTint(o.material,'helmet_mask.png',[helmetColor,0xffffff,accent,dark],'helmet_decals.png');
    if(n==='Suit'||n==='Gloves')o.material.side=THREE.DoubleSide;   // no hollow-looking sleeves / gloves up close
    if(n==='Helmet'||n==='Visor'||n==='HelmetLining')o.userData.head=true});
  if(HL)await dressHelmet(d,HL,null,2048);d.userData.fitted=true;car.add(d);return d;
}

// driver for a GLB car (car-local: nose +x, y up): helmet, arms and gloves on the wheel grips
const driverParts=(()=>{let g=null;return()=>g||(g={
  helmet:new THREE.SphereGeometry(0.145,16,12),visor:new THREE.SphereGeometry(0.147,16,6,-0.9,1.8,1.25,0.5),
  arm:new THREE.CylinderGeometry(0.034,0.03,1,8),glove:new THREE.SphereGeometry(0.045,10,8)})})();
export function addDriver(car,helmetColor,suitColor=0xf4f4f4,arms=true,visor=true){
  const P=driverParts(),d=new THREE.Group(),L=c=>new THREE.MeshLambertMaterial({color:c});
  const helmet=new THREE.Mesh(P.helmet,new THREE.MeshStandardMaterial({color:helmetColor,roughness:0.35,metalness:0.1}));
  helmet.position.set(-0.13,0.93,0);helmet.userData.head=true;d.add(helmet);
  if(visor){const v=new THREE.Mesh(P.visor,new THREE.MeshStandardMaterial({color:0x111418,roughness:0.1,metalness:0.6}));
    v.rotation.y=-Math.PI/2;v.position.copy(helmet.position);v.userData.head=true;d.add(v)}
  const suit=L(suitColor),glove=L(0xffffff),v=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  if(arms)for(const s of[-1,1]){
    const sh=new THREE.Vector3(-0.3,0.66,0.2*s),gp=new THREE.Vector3(0.43,0.63,0.125*s);
    const arm=new THREE.Mesh(P.arm,suit);v.subVectors(gp,sh);arm.scale.y=v.length();
    arm.position.copy(sh).addScaledVector(v,0.5);arm.quaternion.setFromUnitVectors(up,v.normalize());d.add(arm);
    const g=new THREE.Mesh(P.glove,glove);g.scale.set(1.2,1,1.4);g.position.copy(gp);d.add(g)}
  car.add(d);return d;
}
