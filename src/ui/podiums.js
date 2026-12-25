// The podium of each circuit: its trophy, wall, steps, light, sky and crowd. podium.js builds the scene and takes these in
// place of its plain ones; a circuit without an entry keeps the plain podium.
import * as THREE from 'three';

const T2=Math.PI*2,FONT='"Gill Sans","Gill Sans MT",Optima,"Segoe UI",sans-serif',TRI=['#0a8a45','#f4f4f0','#c8141f'];
const rr=s=>()=>(s=s*16807%2147483647)/2147483647;

// ---- trophies: they stand on y = 0. hw: half the distance between the hands, foot: how far up the hands hold it
const surf=(rows,cols,f)=>{const p=[],u=[],ix=[];for(let a=0;a<=rows;a++)for(let b=0;b<=cols;b++){p.push(...f(a/rows,b/cols));u.push(b/cols,a/rows)}for(let a=0;a<rows;a++)for(let b=0;b<cols;b++){const q=a*(cols+1)+b;ix.push(q,q+cols+1,q+1,q+1,q+cols+1,q+cols+2)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();
  const n=g.attributes.normal;for(let a=0;a<=rows;a++){const i=a*(cols+1),j=i+cols,x=n.getX(i)+n.getX(j),y=n.getY(i)+n.getY(j),z=n.getZ(i)+n.getZ(j),l=Math.hypot(x,y,z)||1;for(const k of[i,j])n.setXYZ(k,x/l,y/l,z/l)}return g};   // no seam at the join
const METAL=[0xffc040,0xe4e8ee,0xd98848];
const lathe=(c,g,m,P)=>c.add(new THREE.LatheGeometry(P.map(p=>new THREE.Vector2(...p)),48),m,0,0,0,g);

// Monza: a square column twisted a third of a turn, blue glaze with a white fern and tower, on a green glass foot
function italy(c,k){const g=new THREE.Group(),H=.58,rim=c.M(METAL[k],.18,1,{envMapIntensity:2}),art=c.cv(1024,1024,(x,W,h)=>{const q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#2f86e0');q.addColorStop(.5,'#1257b8');q.addColorStop(1,'#0b3f97');x.fillStyle=q;x.fillRect(0,0,W,h);x.strokeStyle=x.fillStyle='rgba(255,255,255,.92)';x.lineCap='round';
    for(let f=0;f<4;f++){const X=(f+.5)*W/4;x.lineWidth=5;x.beginPath();x.moveTo(X,60);x.lineTo(X,560);x.stroke();for(let i=0;i<24;i++){const y=80+i*20,w=96*Math.sin(Math.PI*(1-i/25)**.75)+8;for(const s of[-1,1]){x.lineWidth=9-i*.2;x.beginPath();x.moveTo(X,y+16);x.quadraticCurveTo(X+s*w*.6,y+8,X+s*w,y-14);x.stroke()}}
      x.lineWidth=4;for(let i=0;i<7;i++){const w=58-i*6,y=960-i*48;x.strokeRect(X-w,y-44,w*2,42);for(let j=-1;j<=1;j++){x.beginPath();x.arc(X+j*w*.6,y-14,w*.17,Math.PI,0);x.stroke()}}}});
  const R=v=>.052+.030*Math.pow(Math.abs(v-.42)/.58,1.7),sq=(a,r)=>{const n=3.4,q=Math.pow(Math.pow(Math.abs(Math.cos(a)),n)+Math.pow(Math.abs(Math.sin(a)),n),-1/n);return r*(.35+.65*q)*1.02},at=(y,b,o=0)=>{const v=y/H,a=b*T2,t=v*2.1,r=sq(a,R(v)+(v<.22?(.22-v)*.12:0)+o);return[Math.cos(a+t)*r,y,Math.sin(a+t)*r]};
  c.add(surf(40,72,(v,b)=>at(H*(.25+v*.73),b)),c.M(0xffffff,.16,.12,{map:art,side:THREE.DoubleSide,envMapIntensity:1.4}),0,0,0,g);
  c.add(surf(14,72,(v,b)=>at(H*v*.235,b)),c.M(0x04501f,.06,.35,{envMapIntensity:2.4}),0,0,0,g);
  TRI.forEach((col,i)=>{const m=c.M(new THREE.Color(col),.3,.2);c.add(surf(1,72,(v,b)=>at(H*(.232+i*.0065+v*.0065),b,.0025)),m,0,0,0,g);c.add(surf(1,72,(v,b)=>at(H*(.968+i*.0085+v*.0085),b,.002)),m,0,0,0,g)});
  c.add(surf(1,72,(v,b)=>at(H*(.9935+v*.012),b,.003)),rim,0,0,0,g);c.add(surf(1,72,(v,b)=>{const p=at(H*.985,b);return[p[0]*v,p[1],p[2]*v]}),c.M(0x0b3f97,.3,.2,{side:THREE.DoubleSide}),0,0,0,g);
  lathe(c,g,rim,[[0,0],[.094,0],[.096,.008],[.09,.016],[0,.016]]);return{g,hw:.068,foot:.17,H}}

// Bahrain: a lidded urn with two handles, gold and silver, on a stepped silver foot
function gulf(c,k){const g=new THREE.Group(),au=c.M([0xf2b440,0xd9b060,0xc98a4a][k],.2,1,{envMapIntensity:2}),ag=c.M(0xe6e9ee,.14,1,{envMapIntensity:2.1}),chase=c.cv(1024,128,(x,W,h)=>{x.fillStyle='#d9a441';x.fillRect(0,0,W,h);x.strokeStyle='#7a5312';x.lineWidth=5;for(let i=0;i<32;i++){const X=i*W/32;x.beginPath();x.moveTo(X,h*.85);x.quadraticCurveTo(X+16,h*.05,X+32,h*.85);x.stroke();x.beginPath();x.arc(X+16,h*.62,8,0,7);x.stroke()}x.fillStyle='#fff0c0';x.fillRect(0,4,W,6);x.fillRect(0,h-10,W,6)}),cm=c.M(0xffffff,.3,.7,{map:chase,envMapIntensity:2.6});
  lathe(c,g,ag,[[0,0],[.098,0],[.1,.012],[.088,.03],[.082,.056],[.05,.066],[0,.068]]);lathe(c,g,au,[[.05,.064],[.03,.078],[.019,.1],[.026,.118],[.021,.13],[.04,.146],[.07,.162]]);
  lathe(c,g,cm,[[.068,.16],[.094,.182],[.106,.21]]);lathe(c,g,ag,[[.106,.21],[.103,.24],[.098,.275],[.1,.305]]);lathe(c,g,cm,[[.1,.305],[.106,.33],[.117,.352]]);
  lathe(c,g,ag,[[.117,.352],[.127,.357],[.126,.367],[.112,.373]]);lathe(c,g,au,[[.112,.373],[.105,.39],[.09,.402]]);lathe(c,g,ag,[[.09,.402],[.066,.42],[.04,.452],[.02,.492],[.011,.515]]);lathe(c,g,au,[[.011,.513],[.02,.524],[.013,.538],[.018,.548],[.006,.565],[0,.594]]);
  for(const s of[-1,1]){const q=new THREE.CatmullRomCurve3([[.1,.215],[.135,.2],[.158,.235],[.172,.29],[.165,.335],[.14,.352],[.118,.335],[.112,.315]].map(p=>new THREE.Vector3(p[0]*s,p[1],0)));c.add(new THREE.TubeGeometry(q,40,.0085,10),ag,0,0,0,g);c.add(new THREE.SphereGeometry(.014,14,10),au,s*.172,.292,0,g)}
  return{g,hw:.165,foot:.2,H:.594}}

// Abu Dhabi: fluted metal that turns as it opens from a narrow waist, silver outside and gold inside
function yas(c,k){const g=new THREE.Group(),H=.6,ag=c.M([0xe9ecf2,0xdfe4ec,0xd9c2b0][k],.13,1,{envMapIntensity:2.1}),au=c.M([0xffb930,0xe8c070,0xd98848][k],.2,1,{side:THREE.BackSide,envMapIntensity:2.2}),dark=c.M(0x101216,.2,.6),f=(v,b)=>{const a=b*T2,w=Math.max(0,v-.36)/.64,r=(v<.36?.03+.046*Math.pow(1-v/.36,1.6):.03+.098*Math.pow(w,1.35)),fl=1+(.05+.16*w)*Math.cos(a*9),lob=1+.24*w*Math.cos(a*3+.5),t=v*2.6;return[Math.cos(a+t)*r*fl*lob,.03+v*H*(1+.10*w*w*Math.cos(a*3+.5)),Math.sin(a+t)*r*fl*lob]};
  const G=surf(64,216,f);c.add(G,ag,0,0,0,g);c.add(G,au,0,0,0,g);ag.side=THREE.FrontSide;lathe(c,g,dark,[[0,0],[.09,0],[.092,.01],[.092,.026],[.084,.034],[0,.034]]);lathe(c,g,c.M(METAL[k],.18,1,{envMapIntensity:2}),[[.0925,.013],[.0935,.018],[.0925,.023]]);return{g,hw:.066,foot:.18,H:H+.05}}

// ---- walls
const cells=(c,n,m,w,h,f)=>{for(let r=0;r<n;r++)for(let q=0;q<m;q++)f(r,q,(q-(m-1)/2)*w,h*(r+.5))};
const brand=(c,bg,fg,t)=>c.cv(512,200,(x,W,H)=>{x.fillStyle=bg;x.fillRect(0,0,W,H);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';let s=74;do x.font=`700 ${s}px ${FONT}`;while(x.measureText(t).width>W*.84&&(s-=3)>20);x.fillText(t,W/2,H*.54)});

export const PODIUM={
  monza:{trophy:italy,name:"GRAN PREMIO D'ITALIA",brands:['mindstrike','kiravault_dark','lamara','kiravault_light'],day:true,
    hemi:[0xdcebff,0x9a8f80,1.5],key:[0xfff0d8,46],fill:1.35,rims:[[0xffffff,16],[0xffe2b8,20]],env:.75,deck:0x8d9296,carpet:0x9c0d14,
    lip:[.25,2.2,.7],title:['#c8a500','#f7c600','#c8a500','#14141c'],confetti:['#0a8a45','#f4f4f0','#d0121d','#f4f4f0','#d0121d'],
    step:{bg:['#ffffff','#d5d9dc'],num:'#14161b',draw(x,w,h){const b=Math.min(34,h*.16);TRI.forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*w/3,h-b,w/3+1,b)})}},side:0xd9dcdf,top:0x2c3038,
    shirts:['#c4161c','#c4161c','#b20f18','#d2202a','#c4161c','#a80d15','#e9e9ea','#e8c22a','#1f1f24','#c4161c'],flags:['#c4161c','#d2202a','#e8c22a'],tri:TRI,rows:10,up:.6,
    crowd:{key:[1.5,1.38,1.2],amb:[.46,.5,.6],rim:[.5,.5,.45],dir:[.35,.9,.55]},front:{key:[.3,.27,.25],amb:[.08,.085,.11],rim:[.5,.45,.38],dir:[.2,.8,-.6]},flash:26,conc:0x8d9092,
    sky:[[0,'#1f5fb4'],[.45,'#4f93d8'],[.8,'#a9cdec'],[1,'#dfeaf2']],
    // white wall of brand panels with a tricolour ribbon, like a poster of the race
    wall(c,W,Z){c.add(new THREE.BoxGeometry(W,4.35,.12),c.M(0xe8eaea,.6,.05),0,2.1,Z).receiveShadow=true;const m=[brand(c,'#f7c600','#14141c','MINDSTRIKE'),brand(c,'#f5f6f5','#0b1e4d','KIRAVAULT'),brand(c,'#f5f6f5','#101113',"LA' MARA"),brand(c,'#c4101c','#fff','MONZA')].map(t=>c.M(0xd2d2d2,.75,0,{map:t})),g=new THREE.PlaneGeometry(1.06,.4);
      cells(c,7,5,1.115,.445,(r,q,x,y)=>c.add(g,m[(q+r*2)%5===4?3:[0,1,2,1,0][(q+r*3)%5]],x,y+.28,Z+.065))},
    back(c,bg){const R=rr(5),tr=c.cv(1024,256,(x,W,H)=>{for(let i=0;i<260;i++){const X=R()*W,r=22+R()*34,y=H-20-R()*95;x.fillStyle=`rgb(${38+R()*40|0},${74+R()*52|0},${22+R()*20|0})`;x.beginPath();x.arc(X,y,r,0,7);x.fill()}x.fillRect(0,H-40,W,40)}),cl=c.cv(512,256,(x,W,H)=>{for(let i=0;i<46;i++){const q=x.createRadialGradient(W/2,H/2,0,W/2,H/2,70),a=.3;q.addColorStop(0,`rgba(255,255,255,${a})`);q.addColorStop(1,'rgba(255,255,255,0)');x.save();x.translate((R()-.5)*W*.62,(R()-.5)*H*.28);x.fillStyle=q;x.fillRect(0,0,W,H);x.restore()}});
      c.add(new THREE.PlaneGeometry(90,16),c.B({map:tr,transparent:true}),0,8.6,-36,bg);for(const[x,y,w]of[[-15,11.5,14],[6,12.5,18],[17,11,12]])c.add(new THREE.PlaneGeometry(w,w*.5),c.B({map:cl,transparent:true,depthWrite:false}),x,y,-40,bg);}},

  bahrain:{trophy:gulf,brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],
    hemi:[0xffd9b8,0x3a1c12,.85],key:[0xfff0dc,36],fill:1.1,rims:[[0xffc48a,34],[0xff7a4a,34]],env:.55,deck:0x1a1614,carpet:0x9a0710,
    lip:[3.4,.9,.25],title:['#6d0710','#c8102e','#6d0710','#ffffff'],confetti:['#ffffff','#c8102e','#ffcf6a','#ffffff','#c8102e'],
    step:{bg:['#d3122c','#8e0a1b'],num:'#ffffff',draw(x,w,h){x.fillStyle='#fff';const n=10,b=Math.min(44,h*.2);x.beginPath();x.moveTo(0,h);for(let i=0;i<n;i++){x.lineTo((i+.5)*w/n,h-b);x.lineTo((i+1)*w/n,h)}x.fill()}},side:0x7a0a16,top:0x2a1c18,
    shirts:['#f1efe9','#f1efe9','#e9e4da','#f1efe9','#c8102e','#c8102e','#1f1f24','#cfc6b4','#2f6fd0','#ff7a14'],flags:['#c8102e','#f4f4f0','#c8102e'],tri:['#f4f4f0','#c8102e','#c8102e'],rows:7,up:.42,
    crowd:{key:[.85,.62,.46],amb:[.2,.17,.24],rim:[1,.55,.3],dir:[-.5,.6,.8]},flash:90,conc:0x2a211d,
    sky:[[0,'#101a44'],[.42,'#4a3a72'],[.68,'#c8624e'],[.86,'#f7a552'],[1,'#ffd08a']],
    // navy and white chequer, as on the wall behind the real cups
    wall(c,W,Z){c.add(new THREE.BoxGeometry(W,4.35,.12),c.M(0x0a1433,.7,.1),0,2.1,Z).receiveShadow=true;const g=new THREE.PlaneGeometry(.95,.525),A=[brand(c,'#101d4e','#ffffff','KIRAVAULT'),brand(c,'#101d4e','#e3bd4c',"LA' MARA")],D=[brand(c,'#eef0f3','#101d4e','KIRAVAULT'),brand(c,'#eef0f3','#101d4e',"LA' MARA")],m=[...A,...D].map(t=>c.M(0x9a9ca4,.75,0,{map:t}));cells(c,6,6,.95,.525,(r,q,x,y)=>c.add(g,m[((r+q)%2)*2+((q>>1)+r)%2],x,y+.33,Z+.065))},
    // the round tower with its sail, palms against the last light
    back(c,bg){const d=c.B({color:0x2b1a22}),l=c.B({color:new THREE.Color(2.6,1.7,.8)});const X=-12.5,Y=-5;c.add(new THREE.CylinderGeometry(1.9,2.1,15,24),d,X,5+Y,-30,bg);c.add(new THREE.CylinderGeometry(3,2.4,2.6,24),d,X,13+Y,-30,bg);for(let i=0;i<7;i++)c.add(new THREE.CylinderGeometry(2.14,2.14,.24,24,1,true),l,X,1.2+i*1.7+Y,-30,bg);c.add(new THREE.CylinderGeometry(3.05,3.02,.35,24,1,true),l,X,13.4+Y,-30,bg);c.add(new THREE.ConeGeometry(3.3,2.6,24),d,X,15.6+Y,-30,bg);
      const R=rr(8),p=c.cv(256,512,(x,W,H)=>{x.strokeStyle='#1d1216';x.lineCap='round';x.lineWidth=13;x.beginPath();x.moveTo(130,H);x.quadraticCurveTo(118,300,128,130);x.stroke();for(let i=0;i<15;i++){const a=-Math.PI*(i/14*1.3-.15),X=128+Math.cos(a)*108,Y=128+Math.sin(a)*70+34;x.lineWidth=11;x.beginPath();x.moveTo(128,130);x.quadraticCurveTo(128+Math.cos(a)*62,128+Math.sin(a)*96,X,Y);x.stroke()}}),pm=c.B({map:p,transparent:true});for(const x of[-19,-6.5,5.5,9.5,14,18.5]){const h=8+R()*2.5;c.add(new THREE.PlaneGeometry(h*.5,h),pm,x,8.6+R()*1.6-h/2,-27,bg)}
      const sun=c.B({color:new THREE.Color(5,2.6,1)});c.add(new THREE.CircleGeometry(1.3,32),sun,12.5,8.4,-41,bg)}},

  yas_marina:{trophy:yas,brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],
    hemi:[0xcfd2ff,0x141226,.7],key:[0xfff6ee,36],fill:1.1,rims:[[0x9a7bff,44],[0x5fc8ff,34]],env:.6,deck:0x0c0d12,carpet:0x1a1430,
    lip:[1.6,.9,4.2],title:['#120a2c','#4a2aa0','#120a2c','#ffffff'],confetti:['#ffcf4a','#ffffff','#e9ecf2','#ffb52e','#c9b6ff'],
    step:{bg:['#20222b','#0d0e13'],num:'#ffffff',draw(x,w,h){x.strokeStyle='rgba(168,138,255,.85)';x.lineWidth=3;const s=46;for(let X=-h;X<w+h;X+=s){x.globalAlpha=.32;x.beginPath();x.moveTo(X,h);x.lineTo(X+h*.6,h*.45);x.moveTo(X+h*.6,h);x.lineTo(X,h*.45);x.stroke()}x.globalAlpha=1}},side:0x14151b,top:0x1c1d25,
    shirts:['#f1efe9','#e9e9ea','#1f1f24','#0a9a9c','#ff7a14','#1c2f6b','#c4161c','#f1efe9','#2b2b33','#18a99b'],flags:['#00732f','#0a9a9c','#ffcf2e'],tri:['#d8000f','#00732f','#f4f4f4'],rows:7,up:.45,
    crowd:{key:[.55,.5,.66],amb:[.13,.13,.26],rim:[.7,.55,1.1],dir:[.3,.6,.9]},flash:150,conc:0x12121c,
    sky:[[0,'#04050f'],[.6,'#0c0e2a'],[1,'#2a1f55']],
    // a dark wall with the name in big white letters, tilted
    wall(c,W,Z){const t=c.cv(2048,1420,(x,w,h)=>{x.fillStyle='#17181c';x.fillRect(0,0,w,h);x.save();x.translate(w/2,h/2);x.rotate(-.16);x.fillStyle='#f4f4f6';x.textBaseline='middle';x.font=`800 250px ${FONT}`;const T=['KIRAVAULT',"LA' MARA"];for(let r=-4;r<=4;r++){let X=-1900+((r+8)%2)*620;for(let i=0;i<4;i++){const s=T[(i+r+8)%2];x.fillText(s,X,r*330);X+=x.measureText(s).width+260}}x.restore()});
      c.add(new THREE.BoxGeometry(W,4.35,.12),c.M(0x17181c,.7,.1),0,2.1,Z).receiveShadow=true;c.add(new THREE.PlaneGeometry(W-.06,3.5),c.M(0xb9bac2,.7,0,{map:t}),0,1.8,Z+.066)},
    // terracotta portal in place of the truss; glass balcony with planting along the front
    frame(c,X,Y){const m=c.M(0x84402a,.8,.05),e=c.M(0x5e2c1c,.8,.05);for(const s of[-1,1]){c.add(new THREE.BoxGeometry(.5,Y+.45,.5),m,s*(X+.12),(Y+.45)/2,-1.42).castShadow=true;c.add(new THREE.BoxGeometry(.06,Y+.2,.52),e,s*(X-.14),(Y+.2)/2,-1.42)}c.add(new THREE.BoxGeometry(X*2+.74,.42,.5),m,0,Y+.24,-1.42);c.add(new THREE.BoxGeometry(X*2-.3,.05,.52),c.B({color:new THREE.Color(1.6,.9,4.2)}),0,Y+.01,-1.42);
      const gl=c.M(0x9fd8d0,.06,.1,{transparent:true,opacity:.2,depthWrite:false}),st=c.M(0xc8ccd0,.3,.8),lf=[c.M(0x2f6a2a,.9,0),c.M(0x4b8a34,.9,0)],R=rr(4);c.add(new THREE.BoxGeometry(7.4,.46,.02),gl,0,.24,1.8);c.add(new THREE.CylinderGeometry(.018,.018,7.4,8),st,0,.48,1.8).rotation.z=Math.PI/2;for(let i=0;i<=8;i++)c.add(new THREE.CylinderGeometry(.013,.013,.5,6),st,(i-4)*.92,.24,1.8);
      c.add(new THREE.BoxGeometry(7.3,.12,.2),c.M(0x24262c,.7,.1),0,.06,1.62);const g=new THREE.IcosahedronGeometry(.075,1);for(let i=0;i<110;i++){const q=c.add(g,lf[i&1],(R()-.5)*7.2,.13+R()*.09,1.62+(R()-.5)*.14);q.scale.set(.8+R()*.7,.6+R()*.8,1)}},
    // the hotel's glowing lattice over the stand, the sun tower, fireworks
    back(c,bg){const R=rr(3),t=c.cv(2048,512,(x,W,H)=>{const top=X=>70+80*Math.sin(X/W*7+.6)+60*Math.sin(X/W*13),bot=X=>H-70-60*Math.sin(X/W*5);x.save();x.beginPath();x.moveTo(0,top(0));for(let X=0;X<=W;X+=16)x.lineTo(X,top(X));for(let X=W;X>=0;X-=16)x.lineTo(X,bot(X));x.clip();const q=x.createLinearGradient(0,0,W,0);q.addColorStop(0,'#5a2fd0');q.addColorStop(.5,'#b48aff');q.addColorStop(1,'#3a4fe0');x.fillStyle=q;x.fillRect(0,0,W,H);x.strokeStyle='rgba(12,8,34,.75)';x.lineWidth=4;for(let X=-H;X<W+H;X+=26){x.beginPath();x.moveTo(X,0);x.lineTo(X+H*.55,H);x.moveTo(X+H*.55,0);x.lineTo(X,H);x.stroke()}for(let i=0;i<900;i++){x.fillStyle=`rgba(255,255,255,${R()*.8})`;x.fillRect(R()*W,R()*H,5,5)}x.restore();x.fillStyle='#ffd9a0';for(let i=0;i<150;i++)x.fillRect(120+R()*(W-240),H-66+(i%4)*15,12,6)});
      c.add(new THREE.PlaneGeometry(46,11.5),c.B({map:t,transparent:true,color:new THREE.Color(1.7,1.6,1.9)}),7,6.6,-37,bg);
      const F=[[-11,9.5,0xffc35a],[9,10.5,0xd9b8ff],[-14,11,0xffffff],[14,9.5,0x7fe0ff],[-8,10.5,0xff8a5a]].map(([x,y,col],i)=>{const n=90,p=new Float32Array(n*3),g=new THREE.BufferGeometry(),d=[];for(let k=0;k<n;k++){const a=R()*T2,z=R()*2-1,s=Math.sqrt(1-z*z)*(.75+R()*.25);d.push([Math.cos(a)*s,Math.sin(a)*s,z*.4])}g.setAttribute('position',new THREE.BufferAttribute(p,3));const m=c.keep(new THREE.PointsMaterial({color:new THREE.Color(col).multiplyScalar(9),size:.26,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})),o=new THREE.Points(c.keep(g),m);o.frustumCulled=false;o.position.set(x,y,-34);bg.add(o);return{g,p,d,m,o,ph:i*.83,x,y}});
      c.ticks.push(()=>{const T=c.now();for(const f of F){const u=((T+f.ph)%4.2)/2.2;f.o.visible=u<1;if(u>=1)continue;const r=4.2*(1-Math.exp(-3.2*u));f.d.forEach((q,k)=>{f.p[k*3]=q[0]*r;f.p[k*3+1]=q[1]*r-1.6*u*u;f.p[k*3+2]=q[2]*r});f.g.attributes.position.needsUpdate=true;f.m.opacity=Math.pow(1-u,1.3)}})}}
};
