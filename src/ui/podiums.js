// The podium of each circuit: its trophy, wall, steps, light, sky and crowd. podium.js builds the scene and takes these in
// place of its plain ones; a circuit without an entry keeps the plain podium.
import{podiumText as signText}from'../brand.js';
import * as THREE from 'three';
import{YEAR}from'../data/tracks.js';
import{picado,PAPER}from'../track/gantries.js';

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

// Singapore: two tall curved blades, silver outside and gold inside, rising from a black ringed foot and leaning in at the points
function lion(c,k){const g=new THREE.Group(),H=.62,ag=c.M([0xe6e9ef,0xd6dbe4,0xd8b79c][k],.13,1,{envMapIntensity:2.1}),au=c.M([0xffb52c,0xe6bd68,0xd08a4a][k],.18,1,{envMapIntensity:2.3,side:THREE.BackSide}),line=c.M([0xffb52c,0xffc860,0xf0a868][k],.2,1,{envMapIntensity:2.3,side:THREE.DoubleSide}),dark=c.M(0x0d0f13,.22,.6);
  const r=v=>{if(v<.7){const q=v/.7;return .037+.071*Math.pow(q*q*(3-2*q),1.15)}return .108-.060*Math.pow((v-.7)/.3,1.7)},hw=v=>v<.26?1:Math.pow(Math.max(0,1-(v-.26)/.74),.72);
  // o: metres off the skin; b: -1..1 across the blade
  const at=(s,v,b,o=0)=>{const a=(s>0?0:Math.PI)+b*hw(v)*Math.PI/2+v*.22,q=r(v)+o,y=.07+v*H*(s>0?1:.965);return[Math.cos(a)*q,y,Math.sin(a)*q*.86]};
  const own=(G,...m)=>{G.computeVertexNormals();for(const x of m)c.add(G,x,0,0,0,g)};
  for(const s of[1,-1]){own(surf(72,40,(v,b)=>at(s,v*.999,b*2-1)),ag,au);
    // a bright bevel along both edges, and three flames cut in gold
    for(const e of[-1,1])own(surf(60,3,(v,b)=>{const w=.30+v*.695;return at(s,w,e*(1-.05*b),.0012-.0024*b)}),line);
    for(let i=0;i<3;i++)own(surf(30,6,(v,b)=>{const w=.20+i*.085+v*.24,m=-.62+i*.10+v*(.78+i*.05),t=.085*Math.sin(Math.PI*v)**.8;return at(s,w,m+(b-.5)*2*t,.0009)}),line)}
  lathe(c,g,dark,[[0,0],[.074,0],[.076,.008],[.070,.016],[.050,.018],[.048,.026],[.052,.030],[.052,.038],[.047,.041],[.047,.047],[.051,.050],[.051,.058],[.046,.061],[.046,.068],[.049,.072],[.048,.092],[.041,.098]]);lathe(c,g,c.M(METAL[k],.18,1,{envMapIntensity:2}),[[.0765,.003],[.0775,.006],[.0765,.009]]);
  return{g,hw:.062,foot:.2,H:H+.07}}

// Spa: five rising links, black at the bottom to walnut at the top, on a wooden loop with a clear plate in it
const oval=(w,h,r)=>{const s=new THREE.Shape(),x=w-r,y=h-r;s.moveTo(-x*.5,-h);s.lineTo(x*.5,-h);s.absarc(x,-y,r,-Math.PI/2,0);s.absarc(x,y,r,0,Math.PI/2);s.absarc(-x,y,r,Math.PI/2,Math.PI);s.absarc(-x,-y,r,Math.PI,Math.PI*1.5);s.closePath();return s};
const loop=(w,h,r,t,d,b)=>{const s=oval(w-b,h-b,r-b);s.holes.push(oval(w-t+b,h-t+b,Math.max(.002,r-t+b)));const g=new THREE.ExtrudeGeometry(s,{depth:d-b*2,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:3,curveSegments:20});g.translate(0,0,-d/2+b);return g};
const BEL=['#15161a','#ffd21f','#e2142d'];
const grain=(c,a,b,k)=>{const t=c.cv(512,512,(x,w,h)=>{const R=rr(11);x.fillStyle=a;x.fillRect(0,0,w,h);for(let i=0;i<230;i++){const y=R()*h,q=R()*9;x.strokeStyle=b;x.globalAlpha=.05+R()*.22;x.lineWidth=.6+R()*2.4;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(w*.3,y+q,w*.7,y-q,w,y);x.stroke()}x.globalAlpha=1});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(k,k);return t};
function links(c,k){const g=new THREE.Group(),me=c.M([0xe9e4da,0xdfe4ec,0xdcae8c][k],.2,1,{envMapIntensity:1.9}),wd=c.M(0xffffff,.42,.05,{map:grain(c,'#8d4a22','#3a180a',5)}),wn=c.M(0xffffff,.42,.05,{map:grain(c,'#5c2c18','#24100a',9)});
  c.add(loop(.128,.056,.056,.017,.088,.004),wd,0,.056,0,g);c.add(loop(.1115,.0395,.0395,.0022,.08,.0006),me,0,.056,0,g);
  // the plate: the race's name on the left, the place on the right
  const pl=c.cv(1024,340,(x,w,h)=>{x.fillStyle='rgba(236,242,244,.92)';x.fillRect(0,0,w,h);x.fillStyle='#121417';x.textBaseline='middle';x.textAlign='left';x.font='italic 900 78px "Arial Black",Arial,sans-serif';x.fillText('BELGIAN',150,104);x.fillText('GRAND PRIX',150,182);x.font=`700 44px ${FONT}`;x.fillText('SPA-FRANCORCHAMPS',152,254);x.textAlign='center';x.font='900 270px "Arial Black",Arial,sans-serif';x.fillText(k+1,826,176)}),pg=new THREE.ShapeGeometry(oval(.1105,.0385,.0385),20),uv=pg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/.221+.5,uv.getY(i)/.077+.5);
  c.add(pg,c.M(0xffffff,.25,.05,{map:pl,transparent:true,side:THREE.DoubleSide}),0,.056,.012,g);
  BEL.forEach((q,i)=>c.add(new THREE.BoxGeometry(.028,.0052,.002),c.M(new THREE.Color(q),.4,.1),(i-1)*.0285,.0088,.0441,g));
  const L=[[-.005,.063,.039,'#1b1d21'],[-.062,.056,.036,'#54483f'],[-.020,.050,.033,'#a8603f'],[.006,.044,.029,'#d39a4e'],[.006,.037,.025,null]];let y=.121,A=new THREE.Vector3(0,.100,0),ar=.018;
  L.forEach(([x,h,w,col],i)=>{const cy=y+h,m=col?c.M(new THREE.Color(col),i<2?.42:.26,i<2?.35:.8,{envMapIntensity:1.5}):wn,d=.046-i*.004,t=.0132-i*.001;c.add(loop(w,h,w,t,d,.0014),me,x,cy,0,g);for(const s of[1,-1])c.add(loop(w+.0006,h+.0006,w+.0006,t+.0004,.004,.001),m,x,cy,s*(d/2),g);
    // the neck runs from round end to round end
    const E=new THREE.Vector3(x,cy-h+w,0),dir=E.clone().sub(A).normalize(),a=A.clone().addScaledVector(dir,ar-.008),b=E.clone().addScaledVector(dir,-w+.007),n=c.add(new THREE.CylinderGeometry(.0068,i?.0068:.02,a.distanceTo(b),16),me,(a.x+b.x)/2,(a.y+b.y)/2,0,g);n.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);A=new THREE.Vector3(x,cy+h-w,0);ar=w;y=cy+h+.011});
  return{g,hw:.118,foot:.075,H:y,still:true}}

// Mara de Aris: a woven cup on a drum-shaped foot, with the golden crown of the crested crane opening out of it
const UGA=['#17130f','#ffc61a','#d8201c'];
// the flag of Uganda: six stripes, a white disc and the crane on it
const uganda=(x,X,Y,w,h)=>{for(let i=0;i<6;i++){x.fillStyle=UGA[i%3];x.fillRect(X,Y+i*h/6,w,h/6+.6)}const r=h*.2,cx=X+w/2,cy=Y+h/2,q=(a,b)=>[cx+a*r,cy+b*r];x.fillStyle='#f6f3ea';x.beginPath();x.arc(cx,cy,r,0,7);x.fill();
  x.fillStyle='#4a4d55';x.beginPath();x.ellipse(...q(.08,.14),r*.42,r*.24,.45,0,7);x.fill();x.strokeStyle='#4a4d55';x.lineWidth=r*.13;x.beginPath();x.moveTo(...q(-.22,.02));x.quadraticCurveTo(...q(-.42,-.2),...q(-.24,-.46));x.stroke();x.lineWidth=r*.07;x.beginPath();x.moveTo(...q(.05,.3));x.lineTo(...q(.02,.86));x.moveTo(...q(.18,.3));x.lineTo(...q(.3,.62));x.lineTo(...q(.1,.66));x.stroke();x.fillStyle='#17130f';x.beginPath();x.arc(...q(-.24,-.5),r*.13,0,7);x.fill();x.fillStyle='#d8201c';x.fillRect(cx-r*.3,cy-r*.36,r*.12,r*.18);x.strokeStyle='#e8a90c';x.lineWidth=r*.05;for(let i=-2;i<=2;i++){x.beginPath();x.moveTo(...q(-.22,-.58));x.lineTo(...q(-.2+i*.1,-.86+Math.abs(i)*.04));x.stroke()}};
// many thin rods in one mesh: [from, to, thickness at the foot, at the tip]
const rods=(L,n=6)=>{const p=[],ix=[],A=new THREE.Vector3(),B=new THREE.Vector3(),d=new THREE.Vector3(),u=new THREE.Vector3(),w=new THREE.Vector3();for(const[a,b,r0,r1]of L){A.set(...a);B.set(...b);d.subVectors(B,A).normalize();u.set(0,0,1);if(Math.abs(d.z)>.9)u.set(1,0,0);w.crossVectors(d,u).normalize();u.crossVectors(w,d);const o=p.length/3;for(const[q,r]of[[A,r0],[B,r1]])for(let i=0;i<n;i++){const t=i/n*T2,c=Math.cos(t)*r,e=Math.sin(t)*r;p.push(q.x+u.x*c+w.x*e,q.y+u.y*c+w.y*e,q.z+u.z*c+w.z*e)}for(let i=0;i<n;i++){const j=(i+1)%n;ix.push(o+i,o+j,o+n+i,o+j,o+n+j,o+n+i)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.setIndex(ix);g.computeVertexNormals();return g};
const beads=(c,P,r,m,g)=>{const q=c.keep(new THREE.InstancedMesh(c.keep(new THREE.SphereGeometry(1,12,8)),m,P.length)),o=new THREE.Object3D();P.forEach((v,i)=>{o.position.set(...v);o.scale.setScalar(Array.isArray(r)?r[i]:r);o.updateMatrix();q.setMatrixAt(i,o.matrix)});q.frustumCulled=false;g.add(q);return q};
// coiled basketwork: rows of stitches with stars in the flag's colours
const weave=(c,W,H,rows,stars)=>c.cv(W,H,(x,w,h)=>{const n=stars*24,rh=h/rows,cw=w/n;for(let r=0;r<rows;r++)for(let i=0;i<n;i++){const a=(i%24)-11.5,v=(r-rows*.5)/rows*24,d=Math.abs(a)+Math.abs(v)*1.05,k=d<3?2:d<5.5?1:d<7?0:d<8.6?3:0;x.fillStyle=['#1b1510','#ffc61a','#d8201c','#f3ead6'][k];x.fillRect(i*cw,r*rh,cw+1,rh+1);x.fillStyle='rgba(0,0,0,.22)';x.fillRect(i*cw,r*rh,1.4,rh)}
  for(let r=0;r<rows;r++){const q=x.createLinearGradient(0,r*rh,0,(r+1)*rh);q.addColorStop(0,'rgba(0,0,0,.45)');q.addColorStop(.4,'rgba(255,255,255,.10)');q.addColorStop(1,'rgba(0,0,0,.4)');x.fillStyle=q;x.fillRect(0,r*rh,w,rh)}});
function crane(c,k){const g=new THREE.Group(),au=c.M([0xffb52c,0xe3e7ee,0xd58a4c][k],.17,1,{envMapIntensity:2.2}),ln=c.M([0xffc860,0xf2f4f8,0xeaa46c][k],.2,1,{envMapIntensity:2.2,side:THREE.DoubleSide}),dk=c.M(0x15110e,.3,.35),red=c.M(0xc51a18,.3,.25);
  lathe(c,g,dk,[[0,0],[.072,0],[.076,.006],[.082,.03],[.088,.062],[.088,.07],[.08,.076],[.03,.08],[.02,.09]]);lathe(c,g,au,[[.0775,.004],[.0795,.009],[.0785,.014]]);lathe(c,g,au,[[.089,.060],[.0905,.066],[.089,.072]]);
  g.add(new THREE.Mesh(c.keep(rods([...Array(18)].flatMap((_,i)=>{const a=i/18*T2,b=(i+.5)/18*T2,P=(q,r,y)=>[Math.cos(q)*r,y,Math.sin(q)*r];return[[P(a,.0885,.062),P(b,.0805,.014),.0011,.0011],[P(b,.0805,.014),P(a+T2/18,.0885,.062),.0011,.0011]]}),5)),ln));
  lathe(c,g,au,[[.02,.086],[.0155,.1],[.0165,.118],[.024,.13],[.022,.138],[.03,.15]]);
  const cup=[[.029,.148],[.044,.165],[.056,.19],[.064,.22],[.069,.255],[.072,.29],[.0745,.32]];lathe(c,g,c.M(0xffffff,.42,.12,{map:weave(c,1536,448,22,4)}),cup);lathe(c,g,au,[[.0745,.318],[.079,.324],[.079,.332],[.074,.336],[.066,.334]]);lathe(c,g,red,[[.066,.333],[.058,.349],[.036,.366],[0,.372]]);
  // the crown: three rings of quills, the outer ones leaning furthest
  const Q=[],T=[],R=[];[[26,.056,.80,.225],[22,.044,.50,.262],[14,.026,.22,.285]].forEach(([n,r,l,len],j)=>{for(let i=0;i<n;i++){const a=(i+j*.37)/n*T2,y=.347+(.056-r)*.55,L=len*(1+.05*Math.sin(i*2.4+j)),s=Math.sin(l),e=Math.cos(l),m=[Math.cos(a)*(r+L*.5*s*.82),y+L*.5*e*1.06,Math.sin(a)*(r+L*.5*s*.82)],t=[Math.cos(a)*(r+L*s),y+L*e,Math.sin(a)*(r+L*s)];Q.push([[Math.cos(a)*r,y,Math.sin(a)*r],m,.0021,.0018],[m,t,.0018,.0012]);T.push(t);R.push(.0042)}});
  c.add(rods(Q,6),au,0,0,0,g);beads(c,T,R,au,g);return{g,hw:.072,foot:.215,H:.64}}

// Mexico City: a silver flame of seven leaves round a golden heart, on a stepped foot of green stone
const MEX=['#006341','#f6f6f4','#c8102e'];
const mexflag=(g,X,Y,w,h)=>{g.save();g.translate(X,Y);MEX.forEach((k,i)=>{g.fillStyle=k;g.fillRect(i*w/3,0,w/3+(i<2?1:0),h)});const x=w/2,y=h/2,s=h*.15;g.strokeStyle='#3f6b2f';g.lineWidth=s*.22;g.beginPath();g.arc(x,y+s*.1,s*1.05,.25,Math.PI-.25);g.stroke();g.fillStyle='#6b4423';g.beginPath();g.ellipse(x,y-s*.1,s*.42,s*.72,.35,0,7);g.fill();g.beginPath();g.moveTo(x-s*.1,y-s*.4);g.quadraticCurveTo(x+s*1.3,y-s*1.3,x+s*.95,y+s*.35);g.lineTo(x+s*.1,y+s*.3);g.fill();g.beginPath();g.arc(x-s*.35,y-s*.75,s*.24,0,7);g.fill();g.fillStyle='#d9a520';g.fillRect(x-s*.75,y-s*.78,s*.25,s*.12);g.fillStyle='#3f7d3a';g.fillRect(x-s*.22,y+s*.5,s*.44,s*.5);g.restore()};
// a marigold from above; a sugar skull with flowers for eyes; both round X, Y with radius r
const marigold=(x,X,Y,r,A='#f26a00',B='#ff9a10',C='#ffc93c')=>{for(const[k,c,n]of[[1,A,16],[.76,B,13],[.5,C,9]]){x.fillStyle=c;for(let j=0;j<n;j++){const a=j*T2/n+k*5;x.beginPath();x.ellipse(X+Math.cos(a)*r*k*.7,Y+Math.sin(a)*r*k*.7,r*k*.36,r*k*.21,a,0,7);x.fill()}}x.fillStyle='#8a3c00';x.beginPath();x.arc(X,Y,r*.13,0,7);x.fill()};
const calavera=(x,X,Y,r)=>{const dot=(a,b,q,c)=>{x.fillStyle=c;x.beginPath();x.arc(X+a*r,Y+b*r,q*r,0,7);x.fill()};x.save();
  for(let i=0;i<9;i++){const a=Math.PI*(1.12+i*.095);marigold(x,X+Math.cos(a)*r*.98,Y-.12*r+Math.sin(a)*r*.98,r*(.25+.05*Math.sin(i*Math.PI/8)),i%2?'#c4005f':'#f26a00',i%2?'#ec1f8c':'#ff9a10',i%2?'#ff8cc4':'#ffc93c')}
  x.fillStyle='#f7f1e4';x.beginPath();x.moveTo(X-.42*r,Y+.92*r);x.quadraticCurveTo(X-.50*r,Y+.52*r,X-.74*r,Y+.36*r);x.bezierCurveTo(X-1.08*r,Y-.3*r,X-.72*r,Y-1*r,X,Y-1*r);x.bezierCurveTo(X+.72*r,Y-1*r,X+1.08*r,Y-.3*r,X+.74*r,Y+.36*r);x.quadraticCurveTo(X+.50*r,Y+.52*r,X+.42*r,Y+.92*r);x.quadraticCurveTo(X,Y+1.1*r,X-.42*r,Y+.92*r);x.fill();
  for(const s of[-1,1]){for(let i=0;i<12;i++)dot(s*.37+Math.cos(i*T2/12)*.27,-.06+Math.sin(i*T2/12)*.27,.062,i%2?'#00a19a':'#e4007c');dot(s*.37,-.06,.225,'#15101a');marigold(x,X+s*.37*r,Y-.06*r,r*.15);x.strokeStyle='#00a19a';x.lineWidth=r*.035;x.beginPath();x.arc(X+s*.56*r,Y+.40*r,r*.09,0,5);x.stroke();for(let i=0;i<3;i++)dot(s*(.20+i*.13),-.50-.05*i+.03*i*i,.034,'#e4007c')}
  x.fillStyle='#15101a';x.beginPath();x.moveTo(X,Y+.18*r);x.bezierCurveTo(X-.02*r,Y+.26*r,X-.17*r,Y+.34*r,X-.09*r,Y+.42*r);x.lineTo(X,Y+.36*r);x.lineTo(X+.09*r,Y+.42*r);x.bezierCurveTo(X+.17*r,Y+.34*r,X+.02*r,Y+.26*r,X,Y+.18*r);x.fill();
  x.strokeStyle='#15101a';x.lineWidth=r*.03;x.beginPath();x.moveTo(X-.42*r,Y+.62*r);x.quadraticCurveTo(X,Y+.76*r,X+.42*r,Y+.62*r);x.stroke();for(let i=-3;i<4;i++){x.beginPath();x.moveTo(X+i*.105*r,Y+(.58-.012*i*i)*r+.02*r);x.lineTo(X+i*.105*r,Y+(.80-.014*i*i)*r);x.stroke()}
  for(let i=0;i<8;i++){const a=i*T2/8;x.fillStyle=i%2?'#ffb52e':'#e4007c';x.beginPath();x.ellipse(X+Math.cos(a)*r*.10,Y-.70*r+Math.sin(a)*r*.10,r*.075,r*.036,a,0,7);x.fill()}dot(0,-.70,.04,'#00a19a');x.restore()};
function llama(c,k){const g=new THREE.Group(),me=c.M(METAL[k],.18,1,{envMapIntensity:2.1}),ag=c.M([0xeceff4,0xe4e8ee,0xe0bd9f][k],.12,1,{envMapIntensity:2.15,side:THREE.DoubleSide}),st=c.cv(1024,256,(x,w,h)=>{x.fillStyle='#0b5a3c';x.fillRect(0,0,w,h);const R=rr(19);for(let i=0;i<70;i++){const y=R()*h,q=8+R()*26;x.strokeStyle=['#0f7a50','#073f2a','#1a9464','#06331f'][i%4];x.globalAlpha=.35+R()*.4;x.lineWidth=1.5+R()*7;x.beginPath();x.moveTo(0,y);for(let u=0;u<=w;u+=32)x.lineTo(u,y+Math.sin(u/w*T2*3+i)*q*.5+Math.sin(u/w*T2*7+i*2)*q*.25);x.stroke()}x.globalAlpha=1}),gn=c.M(0xffffff,.13,.15,{map:st,envMapIntensity:1.5});
  // the foot: four square steps, a bright line between them
  [[.158,.026],[.128,.022],[.100,.020],[.074,.018]].reduce((y,[w,h],i)=>{c.add(new THREE.BoxGeometry(w,h,w),gn,0,y+h/2,0,g);c.add(new THREE.BoxGeometry(w-.012,.004,w-.012),me,0,y+h+.001,0,g);return y+h+.003},0);
  lathe(c,g,me,[[.034,.096],[.030,.108],[.019,.118],[.017,.130],[.024,.138],[.020,.147],[0,.150]]);
  const Y0=.142,H=.455,r=v=>.018+.064*Math.pow(Math.sin(Math.PI*Math.pow(Math.min(1,v),.86)*.93),1.25)+.006*v,hw=v=>.60*Math.pow(Math.sin(Math.PI*Math.min(1,.10+v*.90)),.62);
  for(let j=0;j<7;j++)c.add(surf(60,12,(v,b)=>{const q=(b-.5)*2,h=H*(j%2?.93:1),a=j/7*T2+v*1.25+q*hw(v)*T2/7*.80,R=r(v)-.010*q*q*Math.sin(Math.PI*v)+.004*q;return[Math.cos(a)*R,Y0+v*h,Math.sin(a)*R]}),ag,0,0,0,g);
  c.add(surf(40,28,(v,b)=>{const a=b*T2+v*2.4,R=(.010+.036*Math.pow(Math.sin(Math.PI*Math.pow(v,.8)),1.2))*(1+.12*Math.cos(b*T2*4))*(1-Math.pow(v,8));return[Math.cos(a)*R,Y0+.01+v*.345,Math.sin(a)*R]}),c.M([0xffb52c,0xffc860,0xe08a48][k],.2,1,{envMapIntensity:2.3}),0,0,0,g);
  return{g,hw:.052,foot:.2,H:Y0+H}}

// Interlagos: three ribbons, gold, green and silver, climb and turn like the S do Senna and open round a deep blue globe of stars
const BRZ=['#009c3b','#ffdf00','#1b3fa8'];
// the flag of Brazil: yellow diamond, blue globe, white band, the stars
const brazil=(x,X,Y,w,h)=>{x.fillStyle='#009739';x.fillRect(X,Y,w,h);const cx=X+w/2,cy=Y+h/2,p=h*.085,r=h*.25;x.fillStyle='#fedd00';x.beginPath();x.moveTo(X+p,cy);x.lineTo(cx,Y+p);x.lineTo(X+w-p,cy);x.lineTo(cx,Y+h-p);x.fill();x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();x.fillStyle='#012169';x.fillRect(cx-r,cy-r,r*2,r*2);x.strokeStyle='#fff';x.lineWidth=r*.2;x.beginPath();x.arc(cx-r*.5,cy+r*2.05,r*2.2,-Math.PI*.75,-Math.PI*.15);x.stroke();const R=rr(12);x.fillStyle='#fff';for(let i=0;i<17;i++){x.beginPath();x.arc(cx+(R()-.5)*r*1.5,cy+r*(.12+R()*.72),r*(.028+R()*.03),0,7);x.fill()}x.beginPath();x.arc(cx+r*.2,cy-r*.52,r*.05,0,7);x.fill();x.restore()};
// the pavement of Sao Paulo: black and white stones in stepped shapes, s = one shape
const calcada=(x,w,h,s,dk='#17181b',lt='#e9e7df')=>{x.fillStyle=lt;x.fillRect(0,0,w,h);x.fillStyle=dk;for(let r=0;r*s<h;r++)for(let i=-1;i*s<w+s;i++){const X=i*s+(r%2?s/2:0),Y=r*s;x.beginPath();[[0,0],[.5,0],[.5,.25],[.75,.5],[.5,.75],[.5,1],[0,1],[0,.75],[.25,.5],[0,.25]].forEach(([a,b],k)=>x[k?'lineTo':'moveTo'](X+a*s,Y+b*s));x.fill()}
  const R=rr(8),g=s/9;for(let y=0;y<h;y+=g)for(let i=0;i<w;i+=g){x.fillStyle=`rgba(${R()<.5?'255,250,235':'0,0,0'},${R()*.13})`;x.fillRect(i,y,g,g)}x.fillStyle='rgba(70,68,62,.34)';for(let y=0;y<h;y+=g)x.fillRect(0,y,w,Math.max(1,g*.1));for(let i=0;i<w;i+=g)x.fillRect(i,0,Math.max(1,g*.1),h)};
function sampa(c,k){const g=new THREE.Group(),me=c.M([0xffb52c,0xe3e7ee,0xd58a4c][k],.16,1,{envMapIntensity:2.2}),ag=c.M(0xeceff4,.14,1,{envMapIntensity:2.1}),gr=c.M(0x0a8f42,.2,.45,{envMapIntensity:1.6}),dk=c.M(0x111215,.25,.4);
  lathe(c,g,dk,[[0,0],[.078,0],[.083,.005],[.083,.05],[.079,.056],[.03,.06]]);lathe(c,g,me,[[.0835,.0],[.0855,.004],[.0835,.009]]);lathe(c,g,me,[[.0835,.045],[.0855,.05],[.0825,.056]]);
  const bt=c.cv(1024,96,(x,w,h)=>calcada(x,w,h,h/2,'#101114','#f1efe8'));lathe(c,g,c.M(0xffffff,.35,.1,{map:bt}),[[.0838,.012],[.0838,.042]]);lathe(c,g,me,[[.06,.056],[.05,.062],[.034,.066],[.026,.08],[.02,.088],[0,.09]]);
  // one ribbon: turns 1.25 rounds on the way up, narrow at the waist, a leaf's point at the top
  const rad=v=>.030+.030*Math.pow(1-Math.min(1,v/.3),2)+.052*Math.pow(Math.max(0,Math.min(1,(v-.36)/.42)),1.35)-.030*Math.pow(Math.max(0,(v-.78)/.22),2),W=v=>(.036+.020*Math.sin(Math.PI*Math.min(1,v*1.05)))*Math.min(1,Math.pow((1-v)*3.4,.7)+.02);
  [me,gr,ag].forEach((m,j)=>{const q=surf(90,20,(v,b)=>{const a=j/3*T2+v*T2*.72,r=rad(v),t=b*T2,w=Math.cos(t)*W(v),d=Math.sin(t)*.0052,l=a+w/r*.72,R=r+d;return[Math.cos(l)*R,.062+v*.535+w*.62,Math.sin(l)*R]});c.add(q,m,0,0,0,g).castShadow=true});
  const st=c.cv(1024,512,(x,w,h)=>{const q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#1c49b8');q.addColorStop(1,'#071a55');x.fillStyle=q;x.fillRect(0,0,w,h);x.fillStyle='#fff';const R=rr(27);for(let i=0;i<54;i++){const X=R()*w,Y=h*(.12+R()*.76),r=2.5+R()*5;x.beginPath();for(let p=0;p<10;p++){const a=p/10*T2-Math.PI/2,z=p%2?r*.42:r;x[p?'lineTo':'moveTo'](X+Math.cos(a)*z,Y+Math.sin(a)*z)}x.fill()}});
  c.add(new THREE.SphereGeometry(.057,40,28),c.M(0xffffff,.1,.35,{map:st,envMapIntensity:1.8}),0,.475,0,g);lathe(c,g,me,[[0,.405],[.02,.408],[.034,.42],[.036,.426],[.03,.43]]);
  return{g,hw:.056,foot:.2,H:.6}}

// Las Vegas: a tall V like a sign on the Strip: black glass edged in white light, bulbs between, red lines inside, on a black foot
function neonV(c,k){const g=new THREE.Group(),me=c.M(METAL[k],.16,1,{envMapIntensity:2.2}),bk=c.M(0x08090c,.12,.5,{envMapIntensity:1.6}),wh=c.B({color:new THREE.Color(2.6,2.5,2.3)}),rd=c.B({color:new THREE.Color(3.0,.10,.14)}),bu=c.B({color:new THREE.Color(...[[3,1.9,.6],[2.2,2.4,2.8],[2.8,1.3,.5]][k])}),D=.036,Y=.07,H=.50;
  lathe(c,g,bk,[[0,0],[.088,0],[.092,.005],[.092,.040],[.086,.048],[.03,.052],[.026,.07],[0,.072]]);lathe(c,g,me,[[.0922,.008],[.0945,.012],[.0922,.016]]);lathe(c,g,me,[[.0922,.030],[.0945,.034],[.0922,.038]]);
  const P=[[0,0],[.022,0],[.150,H],[.082,H],[0,.165],[-.082,H],[-.150,H],[-.022,0]],sh=new THREE.Shape();P.forEach(([x,y],i)=>sh[i?'lineTo':'moveTo'](x,y));sh.closePath();
  const G=new THREE.ExtrudeGeometry(sh,{depth:D,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2});G.translate(0,Y,-D/2);c.add(G,bk,0,0,0,g);
  const E=P.slice(1),cen=i=>E[i%E.length],line=(pts,z,r,m)=>{const L=[];for(let i=0;i<pts.length-1;i++)L.push([[pts[i][0],Y+pts[i][1],z],[pts[i+1][0],Y+pts[i+1][1],z],r,r]);c.add(rods(L,8),m,0,0,0,g)},z=D/2+.005;
  for(const s of[1,-1]){line([...E,cen(0)],s*z,.0032,wh);
    // two red lines in each leg, a row of bulbs between them
    for(const q of[-1,1]){for(const t of[.26,.74])line([[q*(.004+.020*t),.055],[q*(.082+.068*t),H-.018]],s*z,.0016,rd);
      for(let i=0;i<13;i++){const v=(i+.6)/13.4;c.add(new THREE.SphereGeometry(.0042,8,6),bu,q*(.014+(.116-.014)*v),Y+.055+(H-.085)*v,s*z,g)}}}
  for(const q of[-1,1])c.add(new THREE.BoxGeometry(.074,.006,D+.008),me,q*.116,Y+H+.004,0,g);
  return{g,hw:.070,foot:.2,H:Y+H}}

// ---- walls
const cells=(c,n,m,w,h,f)=>{for(let r=0;r<n;r++)for(let q=0;q<m;q++)f(r,q,(q-(m-1)/2)*w,h*(r+.5))};
const brand=(c,bg,fg,t)=>c.cv(512,200,(x,W,H)=>{x.fillStyle=bg;x.fillRect(0,0,W,H);x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';let s=74;do x.font=`700 ${s}px ${FONT}`;while(x.measureText(t).width>W*.84&&(s-=3)>20);x.fillText(t,W/2,H*.54)});

// ---- the big screens. The flags and the driver cards on them are drawn by podium.js (led)
const stripes=(x,w,h,u,col,from=.3)=>{x.lineCap='butt';x.lineJoin='round';for(let i=0;i<3;i++){const o=u*(.7+i*1.55);x.strokeStyle=col[i%col.length];x.lineWidth=u;for(const s of[0,1]){const X=v=>s?w-v:v,r=u*4.4;x.beginPath();x.moveTo(X(w*from-i*u*1.2),o);x.lineTo(X(o+r),o);x.quadraticCurveTo(X(o),o,X(o),o+r);x.lineTo(X(o),h);x.stroke()}}};
const fit=(x,t,s,W,f)=>{do x.font=f(s);while(x.measureText(t).width>W&&(s-=2)>10);return s};
const lcd=(x,w,h)=>{x.fillStyle='rgba(0,0,0,.16)';for(let y=0;y<h;y+=5)x.fillRect(0,y,w,1.6)};
// a silver rail round the front: posts, top tube and wires or mesh. P(a): point at a = -1..1
function rail(c,P,n,H,mesh){const st=c.M(0xc9ced4,.25,.95),V3=(a,y)=>{const[x,z]=P(a);return new THREE.Vector3(x,y,z)},line=(y,r)=>c.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(33)].map((_,i)=>V3(i/16-1,y))),64,r,8),st);line(H,.024).castShadow=true;
  if(mesh){const t=c.cv(64,64,(x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle='rgba(225,230,236,.8)';x.lineWidth=3.5;x.beginPath();x.moveTo(0,0);x.lineTo(w,h);x.moveTo(w,0);x.lineTo(0,h);x.stroke()});t.wrapS=t.wrapT=THREE.RepeatWrapping;const g=surf(1,48,(v,b)=>{const q=V3(b*2-1,.06+v*(H-.1));return[q.x,q.y,q.z]});t.repeat.set(68,8);c.add(g,c.M(0xffffff,.4,.6,{map:t,transparent:true,opacity:.34,side:THREE.DoubleSide,depthWrite:false}));line(.06,.012)}else for(let i=1;i<6;i++)line(H*i/6,.005);
  for(let i=0;i<=n;i++){const q=V3(i/n*2-1,H/2);c.add(new THREE.CylinderGeometry(.017,.017,H,8),st,q.x,q.y,q.z)}}
// white names on the dark front of the stage
const fascia=(c,names,bg='#23252a',W=4096,H=256)=>c.cv(W,H,(x,w,h)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle='#f3f4f6';x.textAlign='center';x.textBaseline='middle';names.forEach((t,i)=>{fit(x,t,h*.34,w/names.length*.66,z=>`700 ${z}px ${FONT}`);signText(x,t,(i+.5)*w/names.length,h*(h>400?.36:.53),w/names.length*.8)})});
const NAMES=['KIRAVAULT',"LA' MARA",'MINDSTRIKE','KIRAVAULT','MINDSTRIKE',"LA' MARA",'KIRAVAULT'];

// fireworks behind the stage: [x, y, colour] of each, one after the other
const works=(L,far=-34)=>(c,bg)=>{const R=rr(3);
      const F=L.map(([x,y,col],i)=>{const n=90,p=new Float32Array(n*3),g=new THREE.BufferGeometry(),d=[];for(let k=0;k<n;k++){const a=R()*T2,z=R()*2-1,s=Math.sqrt(1-z*z)*(.75+R()*.25);d.push([Math.cos(a)*s,Math.sin(a)*s,z*.4])}g.setAttribute('position',new THREE.BufferAttribute(p,3));const m=c.keep(new THREE.PointsMaterial({color:new THREE.Color(col).multiplyScalar(9),size:.26,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})),o=new THREE.Points(c.keep(g),m);o.frustumCulled=false;o.position.set(x,y,far);bg.add(o);return{g,p,d,m,o,ph:i*.83,x,y}});
      c.ticks.push(()=>{const T=c.now();for(const f of F){const u=((T+f.ph)%4.2)/2.2;f.o.visible=u<1;if(u>=1)continue;const r=4.2*(1-Math.exp(-3.2*u));f.d.forEach((q,k)=>{f.p[k*3]=q[0]*r;f.p[k*3+1]=q[1]*r-1.6*u*u;f.p[k*3+2]=q[2]*r});f.g.attributes.position.needsUpdate=true;f.m.opacity=Math.pow(1-u,1.3)}})};

export const PODIUM={
  monza:{trophy:italy,name:"GRAN PREMIO D'ITALIA",brands:['mindstrike','kiravault_dark','lamara','kiravault_light'],day:true,
    hemi:[0xdcebff,0x9a8f80,1.1],key:[0xfff0d8,50],fill:1.1,rims:[[0xffffff,16],[0xffe2b8,20]],env:.75,deck:0x8d9296,carpet:0x7e8287,
    lip:[2.6,.3,.25],title:['#c8a500','#f7c600','#c8a500','#14141c'],confetti:['#0a8a45','#f4f4f0','#d0121d','#f4f4f0','#d0121d'],
    step:{bg:['#d8161f','#a30d15'],num:'#ffffff',draw(x,w,h){x.fillStyle='rgba(255,255,255,.14)';x.fillRect(0,0,w,7)}},side:0x9a0d14,top:0xb51118,
    shirts:['#c4161c','#c4161c','#b20f18','#d2202a','#c4161c','#a80d15','#e9e9ea','#e8c22a','#1f1f24','#c4161c'],flags:['#c4161c','#d2202a','#e8c22a'],tri:TRI,
    front:{key:[.22,.19,.17],amb:[.05,.05,.065],rim:[.22,.2,.18],dir:[.2,.8,-.6]},
    // the dark screen wall of the 2026 race: red stripes round its corners, flags, the race's name, yellow plaques; a mesh rail in front
    top:4.92,hi:4.75,led:{y:4.29,z:-1.67,w:1.12,h:.7},
    wall(c,W,Z){const H=4.95,t=c.cv(2048,Math.round(2048*H/W),(x,w,h)=>{const m=w/W,q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#474a52');q.addColorStop(1,'#33363c');x.fillStyle=q;x.fillRect(0,0,w,h);stripes(x,w,h,m*.062,['#e8141c'],.27);
        x.textBaseline='middle';x.textAlign='left';const y=h-3.62*m,F=z=>`italic 900 ${z}px "Arial Black",Arial,sans-serif`;TRI.forEach((k,i)=>{x.fillStyle=k;const X=w/2-1.62*m+i*.17*m;x.beginPath();x.moveTo(X+.13*m,y-.2*m);x.lineTo(X+.27*m,y-.2*m);x.lineTo(X+.13*m,y+.2*m);x.lineTo(X-.01*m,y+.2*m);x.fill()});
        x.fillStyle='#fff';fit(x,"GRAN PREMIO D'ITALIA",.26*m,2.55*m,F);x.fillText("GRAN PREMIO D'ITALIA",w/2-.88*m,y-.07*m);x.font=`700 ${.13*m}px ${FONT}`;x.fillText('MONZA  '+YEAR,w/2-.86*m,y+.15*m);
        for(let r=0;r<7;r++)for(let i=-3;i<=3;i++){const X=w/2+(i+(r%2?.5:0))*1.02*m,Y=h-(3.05-r*.42)*m;if(Math.abs(X-w/2)>2.3*m)continue;x.fillStyle='#f7c600';x.beginPath();x.roundRect(X-.33*m,Y-.105*m,.66*m,.21*m,.025*m);x.fill();x.fillStyle='#14141c';x.textAlign='center';fit(x,'MINDSTRIKE',.12*m,.58*m,z=>`800 ${z}px ${FONT}`);x.fillText('MINDSTRIKE',X,Y+.004*m);x.textAlign='left'}
        lcd(x,w,h)});c.add(new THREE.BoxGeometry(W+.1,H+.08,.12),c.M(0x121317,.5,.3),0,H/2-.05,Z).receiveShadow=true;c.add(new THREE.PlaneGeometry(W,H),c.B({map:t,color:0xd8d8d8}),0,H/2-.05,Z+.064)},
    stage(c){c.add(new THREE.BoxGeometry(7.4,.16,5),c.M(0x5d6166,.45,.2),0,-.08,-.6).receiveShadow=true;c.add(new THREE.PlaneGeometry(7.4,.85),c.B({map:fascia(c,NAMES,'#26282d',4096,470),color:0xe0e0e0}),0,-.5,1.91);c.add(new THREE.BoxGeometry(7.4,.05,.06),c.B({color:new THREE.Color(1.9,.08,.1)}),0,-.03,1.9);rail(c,a=>[a*3.68,1.78],6,.78,true)},
    plate:{y:3.2,k:1.45,flags:['#c4161c','#d2202a','#e8c22a'],at:[-.6,3.4],n:26,flash:30}},

  bahrain:{trophy:gulf,name:'BAHRAIN GRAND PRIX',brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],
    hemi:[0xffd9b8,0x3a1c12,.85],key:[0xfff0dc,36],fill:1.1,rims:[[0xffc48a,34],[0xff7a4a,34]],env:.55,deck:0x1a1614,carpet:0x5a0a14,
    lip:[3.2,.2,.25],title:['#6d0710','#c8102e','#6d0710','#ffffff'],confetti:['#ffffff','#c8102e','#ffcf6a','#ffffff','#c8102e'],
    step:{bg:['#fbfaf7','#d6d2cc'],num:'#c8102e',draw(x,w,h){x.fillStyle='#c8102e';const n=10,b=Math.min(44,h*.2);x.beginPath();x.moveTo(0,h);for(let i=0;i<n;i++){x.lineTo((i+.5)*w/n,h-b);x.lineTo((i+1)*w/n,h)}x.fill()}},side:0xd9d5cf,top:0x8f0d1e,
    shirts:['#f1efe9','#f1efe9','#e9e4da','#f1efe9','#c8102e','#c8102e','#1f1f24','#cfc6b4','#2f6fd0','#ff7a14'],flags:['#c8102e','#f4f4f0','#c8102e'],tri:['#f4f4f0','#c8102e','#c8102e'],
    // a dark curved screen with the points of the flag down its sides, under white sails like the roofs of the circuit
    top:4.9,hi:5.05,nolamps:true,led:{y:4.2,w:1.12,h:.7,sp:.97,at(x){const X=x*.97;return[-1.98+.052*X*X+.03,-X*.104]}},
    wall(c,W,Z){W=6.5;const H=4.72,t=c.cv(2400,Math.round(2400*H/W),(x,w,h)=>{const m=w/W,q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#4a3f44');q.addColorStop(1,'#30292d');x.fillStyle=q;x.fillRect(0,0,w,h);
        // three nested rows of points on each side: red, white, red
        const n=6,row=(o,d,col)=>{x.fillStyle=col;for(const s of[0,1]){const X=v=>s?w-v*m:v*m;x.beginPath();x.moveTo(X(0),0);for(let i=0;i<n;i++){x.lineTo(X(o),i*h/n);x.lineTo(X(o+d),(i+.5)*h/n)}x.lineTo(X(o),h);x.lineTo(X(0),h);x.fill()}};row(.44,.42,'#c8102e');row(.29,.42,'#3a3136');row(.24,.42,'#f4f4f2');row(.06,.42,'#c8102e');
        const y=h-3.5*m,F=z=>`italic 900 ${z}px "Arial Black",Arial,sans-serif`;x.textBaseline='middle';x.textAlign='left';const X0=w/2-1.86*m;x.fillStyle='#f4f4f2';x.fillRect(X0,y-.2*m,.2*m,.4*m);x.fillStyle='#c8102e';x.beginPath();x.moveTo(X0+.62*m,y-.2*m);x.lineTo(X0+.16*m,y-.2*m);for(let i=0;i<4;i++){x.lineTo(X0+.28*m,y+(-.2+(i+.5)*.1)*m);x.lineTo(X0+.16*m,y+(-.2+(i+1)*.1)*m)}x.lineTo(X0+.62*m,y+.2*m);x.fill();
        x.fillStyle='#fff';fit(x,'BAHRAIN GRAND PRIX',.27*m,2.86*m,F);x.fillText('BAHRAIN GRAND PRIX',X0+.78*m,y-.06*m);x.font=`700 ${.13*m}px ${FONT}`;x.fillText('SAKHIR  '+YEAR,X0+.8*m,y+.15*m);
        x.textAlign='center';for(let r=0;r<7;r++)for(let i=-3;i<=3;i++){const X=w/2+(i+(r%2?.5:0))*1.02*m,Y=h-(2.98-r*.42)*m,g=(i+r+9)%2;if(Math.abs(X-w/2)>2.1*m)continue;x.fillStyle=g?'#f1efe9':'#c8102e';x.beginPath();x.roundRect(X-.35*m,Y-.115*m,.7*m,.23*m,.02*m);x.fill();x.fillStyle=g?'#101d4e':'#fff';const T=g?'KIRAVAULT':"LA' MARA";fit(x,T,.125*m,.58*m,z=>`800 ${z}px ${FONT}`);signText(x,T,X,Y+.005*m,.62*m)}
        lcd(x,w,h)});
      const curve=(o,y0,y1,k=1)=>surf(1,48,(v,b)=>{const X=(b-.5)*W*k;return[X,y0+v*(y1-y0),-1.98+.052*X*X+o]});c.add(curve(0,0,H),c.B({map:t,color:0xdadada,side:THREE.DoubleSide}));c.add(curve(-.1,-.05,H+.08,1.03),c.M(0x17181c,.4,.5,{side:THREE.DoubleSide}));
      const wh=c.B({color:new THREE.Color(2.6,.16,.2),side:THREE.DoubleSide});c.add(curve(.03,H,H+.035,1.02),wh);
      // sails: three peaks on masts, seams along the cloth, lit warm from below
      const seam=c.cv(1024,256,(x,w,h)=>{const q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#fff4e2');q.addColorStop(1,'#d9c3ae');x.fillStyle=q;x.fillRect(0,0,w,h);x.strokeStyle='rgba(120,90,80,.4)';x.lineWidth=2;for(let i=0;i<=36;i++){x.beginPath();x.moveTo(i*w/36,0);x.lineTo(i*w/36,h);x.stroke()}});
      const PK=[-2.35,0,2.35],top=X=>Math.max(...PK.map(p=>Math.exp(-Math.abs(X-p)*1.5)));c.add(surf(16,144,(v,b)=>{const X=(b-.5)*7.3,e=top(X);return[X,H+.1+(.12+.62*e)*Math.pow(1-v,1.7)+v*(.02+.1*(1-e)),-2.2+.052*X*X+v*(1.15+.35*e)]}),c.M(0xffffff,.75,0,{map:seam,emissive:new THREE.Color(.5,.38,.3),emissiveMap:seam,side:THREE.DoubleSide}));
      const st=c.M(0xd5d9de,.25,.95);for(const p of PK)c.add(new THREE.CylinderGeometry(.03,.045,1,10),st,p,H+.52,-2.2+.052*p*p);for(const s of[-1,1])c.add(new THREE.CylinderGeometry(.05,.06,H+.2,12),st,s*3.5,H/2,-1.45);
      for(const p of[-2.6,-1.3,0,1.3,2.6])c.add(new THREE.SphereGeometry(.045,10,8),c.B({color:new THREE.Color(9,7.5,5.6)}),p,H+.06,-1.98+.052*p*p+.12)},
    frame(){},
    stage(c){const E=(a,k=1)=>[Math.sin(a)*4.3*k,-2.2+Math.cos(a)*4.05*k],ds=c.M(0x2b2426,.3,.3,{side:THREE.DoubleSide});c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*T2,v+1e-3);return[x,0,z]}),ds).receiveShadow=true;
      c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.7);return[x,-.62+v*.6,z]}),c.B({map:fascia(c,[...NAMES,...NAMES.slice(1,3)],'#3a2329',4096,300),color:0xdcdcdc,side:THREE.DoubleSide}));for(const[y,k]of[[-.02,1.004],[-.66,1.01]])c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.8,k);return[x,y+v*.035,z]}),c.B({color:new THREE.Color(...(k>1.005?[2.4,1.7,.8]:[3,.2,.25])),side:THREE.DoubleSide}));
      rail(c,a=>E(a*1.1,.985),10,.7,false)},
    plate:{y:3.6,k:1.05,flags:['#c8102e','#f4f4f0','#c8102e'],at:[.4,5],n:20,flash:60}},

  yas_marina:{trophy:yas,brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],
    hemi:[0xcfd2ff,0x141226,.7],key:[0xfff6ee,36],fill:1.1,rims:[[0x9a7bff,44],[0x5fc8ff,34]],env:.6,deck:0x0c0d12,carpet:0x202228,
    lip:[3.2,.22,.2],title:['#120a2c','#4a2aa0','#120a2c','#ffffff'],confetti:['#ffcf4a','#ffffff','#e9ecf2','#ffb52e','#c9b6ff'],
    step:{bg:['#26282f','#0e0f13'],num:'#ffffff',draw(x,w,h){x.fillStyle='#e8141c';x.fillRect(0,h-16,w,16)}},side:0x14151b,top:0x1c1d25,
    shirts:['#f1efe9','#e9e9ea','#1f1f24','#0a9a9c','#ff7a14','#1c2f6b','#c4161c','#f1efe9','#2b2b33','#18a99b'],flags:['#00732f','#0a9a9c','#ffcf2e'],tri:['#d8000f','#00732f','#f4f4f4'],
    top:4.7,hi:4.95,nolamps:true,led:{y:4.4,w:1.2,h:.75,sp:.94,at(x){const X=x*.94;return[-1.55+1.02*Math.pow(1-Math.pow(Math.abs(X)/2.86,3),1/3)+.03,X*.13]}},
    // the balcony of the 2026 race: a black wall of white names, a column, and round its top a curved screen
    wall(c,W,Z){const t=c.cv(2048,1024,(x,w,h)=>{x.fillStyle='#2b2d33';x.fillRect(0,0,w,h);stripes(x,w,h,22,['#e8141c'],.2);x.fillStyle='#f2f3f5';x.textAlign='center';x.textBaseline='middle';x.font=`700 58px ${FONT}`;for(let r=0;r<7;r++)for(let i=0;i<5;i++)signText(x,(r+i)%2?"LA' MARA":'KIRAVAULT',w*(i+.5)/5*.9+w*.05,170+r*128)});
      c.add(new THREE.BoxGeometry(6.5,3.2,.1),c.M(0x0b0c0f,.6,.2),0,1.6,-2.45);c.add(new THREE.PlaneGeometry(6.4,3.14),c.B({map:t,color:0xc4c4c8}),0,1.6,-2.39);
      const blk=c.M(0x34363d,.35,.3),H=1.42,Y=4.32,n=3,el=(a,k)=>{const C=Math.cos(a),S=Math.sin(a),q=Math.pow(Math.pow(Math.abs(C),n)+Math.pow(Math.abs(S),n),-1/n);return[C*q*2.86*k,-1.55+S*q*1.02*k]};
      c.add(new THREE.CylinderGeometry(.74,.74,3.7,48),blk,0,1.85,-1.55).receiveShadow=true;
      const sign=c.cv(512,256,(x,w,h)=>{x.fillStyle='#f4f5f7';x.beginPath();x.roundRect(6,40,w-12,h-80,18);x.fill();x.fillStyle='#101216';x.textAlign='center';x.textBaseline='middle';x.font=`italic 900 46px "Arial Black",Arial,sans-serif`;x.fillText('ABU DHABI',w/2,h/2-24);x.font=`700 34px ${FONT}`;x.fillText('GRAND PRIX '+YEAR,w/2,h/2+30)});c.add(surf(1,20,(v,b)=>{const a=Math.PI/2+(.5-b)*1.5;return[Math.cos(a)*.75,2.72+v*.5,-1.55+Math.sin(a)*.75]}),c.B({map:sign,transparent:true,side:THREE.DoubleSide}));
      // the screen: its picture runs round the front half
      const scr=c.cv(4096,900,(x,w,h)=>{const q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#3b3e47');q.addColorStop(1,'#25272d');x.fillStyle=q;x.fillRect(0,0,w,h);const u=26;for(let i=0;i<3;i++)for(const s of[0,1]){const X=v=>s?w-v:v,o=40+i*42;x.strokeStyle=['#ffffff','#c9ccd4','#e8141c'][i];x.lineWidth=u;x.beginPath();x.moveTo(X(0),h*.62+o*.6);x.lineTo(X(w*.10+i*30),h*.62+o*.6);x.quadraticCurveTo(X(w*.15),h*.62,X(w*.17-i*8),h*.3);x.quadraticCurveTo(X(w*.18),o,X(w*.24),o);x.lineTo(X(w*.455-i*26),o);x.stroke()}
        x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font=`italic 900 84px "Arial Black",Arial,sans-serif`;x.fillText('ABU DHABI GRAND PRIX',w/2,h-66);lcd(x,w,h)});
      const g=surf(1,120,(v,b)=>{const[x,z]=el(Math.PI-b*Math.PI,1);return[x,Y+(v-.5)*H,z]});c.add(g,c.B({map:scr,side:THREE.DoubleSide,color:0xdedede}));
      const ring=(y,h,k,m)=>c.add(surf(1,120,(v,b)=>{const[x,z]=el(b*T2,k);return[x,y+v*h,z]}),m,0,0,0);ring(Y-H/2-.09,.09,1.012,c.M(0x2a2c33,.3,.7,{side:THREE.DoubleSide}));ring(Y+H/2,.07,1.012,c.M(0x2a2c33,.3,.7,{side:THREE.DoubleSide}));ring(Y-H/2-.012,.012,1.016,c.B({color:new THREE.Color(3,3,3.4),side:THREE.DoubleSide}));
      c.add(surf(6,120,(v,b)=>{const[x,z]=el(b*T2,1.0-v*.72);return[x,Y-H/2-.09-.42*Math.sin(v*Math.PI/2),z]}),c.M(0xb9b4ad,.55,.1,{side:THREE.DoubleSide}));},
    // round balcony: names round its edge, a line of light, wire rail
    stage(c){const E=(a,k=1)=>[Math.sin(a)*3.75*k,-1.1+Math.cos(a)*3.0*k],ds=c.M(0x23252b,.3,.35,{side:THREE.DoubleSide});c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*T2,v+1e-3);return[x,0,z]}),ds).receiveShadow=true;
      c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.7);return[x,-.62+v*.6,z]}),c.B({map:fascia(c,[...NAMES,...NAMES.slice(1,3)],'#16171b',4096,300),color:0xdcdcdc,side:THREE.DoubleSide}));for(const[y,k]of[[-.02,1.004],[-.66,1.01]])c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.8,k);return[x,y+v*.035,z]}),c.B({color:new THREE.Color(...(k>1.005?[2.6,.2,.2]:[2.4,2.4,2.6])),side:THREE.DoubleSide}));
      rail(c,a=>E(a*1.35,.985),10,.7,false)},
    frame(){},
    plate:{y:4.6,k:1.1,n:0,flash:0},
    // fireworks over the hotel
    back:works([[-11,9.5,0xffc35a],[9,10.5,0xd9b8ff],[-14,11,0xffffff],[14,9.5,0x7fe0ff],[-8,10.5,0xff8a5a]])},

  marina_bay:{trophy:lion,name:'SINGAPORE GRAND PRIX',brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],
    hemi:[0xcfe0ff,0x141a30,.75],key:[0xfff4ea,38],fill:1.1,rims:[[0x4a86ff,46],[0xff5a4a,30]],env:.6,deck:0x0d1018,carpet:0x142a78,
    lip:[.3,.75,3],title:['#0a1c6a','#1f49e0','#0a1c6a','#ffffff'],confetti:['#e8112d','#ffffff','#ffc82e','#ffffff','#2f62ff'],
    step:{bg:['#1b3fc4','#0c1f78'],num:'#ffffff',draw(x,w,h){const y=h*.82;for(const[col,o,l]of[['#ffffff',0,15],['#ffc82e',17,15]]){x.strokeStyle=col;x.lineWidth=l;x.beginPath();x.moveTo(-9,y+o);x.bezierCurveTo(w*.3,y+o-h*.16,w*.65,y+o+h*.14,w+9,y+o-h*.05);x.stroke()}}},side:0x0c1f78,top:0x142a78,
    shirts:['#e8112d','#f1efe9','#1f1f24','#0b1f6e','#ff7a14','#e9e9ea','#c4161c','#0a9a9c','#2b2b33','#ffc82e'],flags:['#e8112d','#f4f4f4','#ffc82e'],tri:['#e8112d','#f4f4f4','#ffc82e'],
    // a deep blue screen with the painted waves of the first corner, a red rim of light, and a row of paper lanterns over it
    top:4.92,hi:5.0,nolamps:true,led:{y:4.25,z:-1.67,w:1.12,h:.7},
    wall(c,W,Z){const H=4.85,t=c.cv(2048,Math.round(2048*H/W),(x,w,h)=>{const m=w/W,q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#101f6a');q.addColorStop(.55,'#1735a8');q.addColorStop(1,'#0b1a62');x.fillStyle=q;x.fillRect(0,0,w,h);
        for(const s of[0,1]){const X=v=>s?w-v*m:v*m;[['#ffffff',0,.16],['#ffc82e',.24,.17],['#ffffff',.49,.06]].forEach(([k,o,l])=>{x.strokeStyle=k;x.lineWidth=l*m;x.beginPath();x.moveTo(X(-.1),h-(3.7-o)*m);x.bezierCurveTo(X(.85-o*.5),h-(3.1-o)*m,X(.05+o*.2),h-(1.9-o)*m,X(1.05-o*.4),h-(.9-o*.5)*m);x.bezierCurveTo(X(1.3-o*.3),h-.5*m,X(1.5-o*.4),h-.2*m,X(1.55-o*.3),h+.1*m);x.stroke()})}
        const y=h-3.52*m,F=z=>`italic 900 ${z}px "Arial Black",Arial,sans-serif`;x.textBaseline='middle';x.textAlign='center';x.fillStyle='#fff';fit(x,'SINGAPORE',.36*m,2.7*m,F);x.fillText('SINGAPORE',w/2,y-.05*m);x.fillStyle='#ffc82e';x.font=`700 ${.14*m}px ${FONT}`;x.fillText('GRAND PRIX  '+YEAR+'  ·  MARINA BAY',w/2,y+.24*m);
        for(let r=0;r<6;r++)for(let i=-2;i<=2;i++){const X=w/2+(i+(r%2?.5:0))*1.02*m,Y=h-(2.88-r*.42)*m,g=(i+r+8)%2;if(Math.abs(X-w/2)>1.75*m)continue;fit(x,g?'KIRAVAULT':"LA' MARA",.15*m,.74*m,z=>`800 ${z}px ${FONT}`);x.fillStyle=g?'#ffffff':'#ffc82e';signText(x,g?'KIRAVAULT':"LA' MARA",X,Y,.78*m)}
        lcd(x,w,h)});c.add(new THREE.BoxGeometry(W+.1,H+.08,.12),c.M(0x0c1022,.5,.3),0,H/2-.05,Z).receiveShadow=true;c.add(new THREE.PlaneGeometry(W,H),c.B({map:t,color:0xd8d8d8}),0,H/2-.05,Z+.064);
      const red=c.B({color:new THREE.Color(1.5,.012,.03)});c.add(new THREE.BoxGeometry(W+.1,.035,.05),red,0,H-.01,Z+.06);for(const s of[-1,1])c.add(new THREE.BoxGeometry(.035,H,.05),red,s*(W/2+.04),H/2-.04,Z+.06);
      const wire=c.M(0x20242c,.5,.5),paper=[c.B({color:new THREE.Color(1.15,.24,.05)}),c.B({color:new THREE.Color(.95,.80,.58)})],cap=c.M(0x2a1a10,.6,.2),n=13;c.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(n*2+1)].map((_,i)=>{const u=i/(n*2)*2-1;return new THREE.Vector3(u*(W/2+.3),H+.46-.10*Math.abs(Math.sin(i*Math.PI/2)),Z+.35)})),90,.006,6),wire);
      for(let i=0;i<n;i++){const X=((i+.5)/n*2-1)*(W/2+.3),b=c.add(new THREE.SphereGeometry(.13,20,14),paper[i%2],X,H+.2,Z+.35);b.scale.y=.86;for(const y of[.115,-.115])c.add(new THREE.CylinderGeometry(.04,.04,.02,12),cap,X,H+.2+y,Z+.35)}},
    frame(){},
    stage(c){const E=(a,k=1)=>[Math.sin(a)*4.1*k,-1.5+Math.cos(a)*3.35*k],ds=c.M(0x1c2436,.3,.35,{side:THREE.DoubleSide});c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*T2,v+1e-3);return[x,0,z]}),ds).receiveShadow=true;
      c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.7);return[x,-.62+v*.6,z]}),c.B({map:fascia(c,[...NAMES,...NAMES.slice(1,3)],'#101f6a',4096,300),color:0xdcdcdc,side:THREE.DoubleSide}));for(const[y,k]of[[-.02,1.004],[-.66,1.01]])c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.8,k);return[x,y+v*.035,z]}),c.B({color:new THREE.Color(...(k>1.005?[3,1.9,.25]:[3,.12,.16])),side:THREE.DoubleSide}));
      rail(c,a=>E(a*1.2,.985),10,.74,false)},
    plate:{y:4.6,k:1.9,n:0,flash:0},
    // red and gold fireworks over the bay
    back:works([[-9.5,7.6,0xff5a3a],[8.5,8.2,0xffb43a],[-12.5,8.8,0xff3a4a],[12,7.4,0xffd27a],[-7.5,9.4,0xffe2c0]],-29)},

  spa:{trophy:links,name:'BELGIAN GRAND PRIX',brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],day:true,
    hemi:[0xe2ecf2,0x7d8a78,1.1],key:[0xfff4e2,48],fill:1.1,rims:[[0xffffff,16],[0xffeccc,18]],env:.75,deck:0x5b4a3c,carpet:0x14382a,
    lip:[2.6,1.75,.12],title:['#0b3a28','#14684a','#0b3a28','#ffffff'],confetti:['#ffd21f','#e2142d','#f4f4f0','#ffd21f','#2f9d6c'],
    // steps of walnut boards with the flag along the bottom
    step:{bg:['#7a4526','#5a2f19'],num:'#ffffff',draw(x,w,h){const R=rr(5);for(let y=0;y<h;y+=64){x.fillStyle=`rgba(${R()<.5?'255,190,130':'20,6,0'},${.05+R()*.10})`;x.fillRect(0,y,w,64);for(let i=0;i<14;i++){x.fillStyle=`rgba(30,10,2,${.05+R()*.16})`;x.fillRect(0,y+R()*62,w,1+R()*2)}x.fillStyle='rgba(15,5,0,.75)';x.fillRect(0,y,w,4)}BEL.forEach((k,i)=>{x.fillStyle=k;x.fillRect(i*w/3,h-20,w/3+1,20)})}},side:0x5a3018,top:0x23282a,
    shirts:['#ff7a14','#ff7a14','#f1efe9','#1f1f24','#e2142d','#ffd21f','#c4161c','#1c2f6b','#e9e9ea','#2f7d58'],flags:['#ffd21f','#e2142d','#ff7a14'],tri:BEL,
    front:{key:[.2,.19,.17],amb:[.05,.055,.06],rim:[.2,.2,.19],dir:[.2,.8,-.6]},
    // a green screen with the forest in the mist, set in a deep white frame with round corners
    top:5.0,hi:5.05,nolamps:true,led:{y:4.14,z:-1.67,w:1.12,h:.7},
    wall(c,W,Z){const H=4.72,fir=(x,X,Y,h)=>{x.moveTo(X,Y-h);for(let i=1;i<=6;i++){const q=i/6;x.lineTo(X+h*.21*q,Y-h+h*q);x.lineTo(X+h*.12*q,Y-h+h*q-h*.02)}x.lineTo(X,Y);for(let i=6;i>=1;i--){const q=i/6;x.lineTo(X-h*.12*q,Y-h+h*q-h*.02);x.lineTo(X-h*.21*q,Y-h+h*q)}x.closePath()},
      t=c.cv(2048,Math.round(2048*H/W),(x,w,h)=>{const m=w/W,R=rr(21),q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#0c4a34');q.addColorStop(.55,'#15704e');q.addColorStop(1,'#2f8f69');x.fillStyle=q;x.fillRect(0,0,w,h);
        // ridges of firs, each nearer one darker, mist between them
        [[2.35,.42,'#2b8a65',.13],[1.75,.6,'#1b6a4b',.17],[1.0,.85,'#0f4a34',.2],[.25,1.1,'#0a3324',.24]].forEach(([y0,hh,col,sp],k)=>{const g=X=>h-(y0+.26*Math.sin(X/m*(.9+k*.35)+k*2.1)+.12*Math.sin(X/m*2.3+k))*m;x.fillStyle=col;x.beginPath();x.moveTo(0,h);for(let X=0;X<=w;X+=16)x.lineTo(X,g(X));x.lineTo(w,h);x.fill();x.beginPath();for(let X=-20;X<w+40;X+=sp*m*(.7+R()*.6))fir(x,X,g(X)+.08*m,hh*m*(.55+R()*.5));x.fill();const a=x.createLinearGradient(0,h-(y0+.2)*m,0,h-(y0-.75)*m);a.addColorStop(0,'rgba(210,236,226,0)');a.addColorStop(1,`rgba(210,236,226,${.30-k*.06})`);x.fillStyle=a;x.fillRect(0,h-(y0+.2)*m,w,h)});
        const y=h-3.42*m,F=z=>`italic 900 ${z}px "Arial Black",Arial,sans-serif`;x.textBaseline='middle';x.textAlign='left';BEL.forEach((k,i)=>{x.fillStyle=k;const X=w/2-1.8*m+i*.17*m;x.beginPath();x.moveTo(X+.13*m,y-.2*m);x.lineTo(X+.27*m,y-.2*m);x.lineTo(X+.13*m,y+.2*m);x.lineTo(X-.01*m,y+.2*m);x.fill()});
        x.fillStyle='#fff';fit(x,'BELGIAN GRAND PRIX',.28*m,2.78*m,F);x.fillText('BELGIAN GRAND PRIX',w/2-1.05*m,y-.06*m);x.font=`700 ${.135*m}px ${FONT}`;x.fillText('SPA-FRANCORCHAMPS  '+YEAR,w/2-1.03*m,y+.16*m);
        x.textAlign='center';for(let r=0;r<7;r++)for(let i=-3;i<=3;i++){const X=w/2+(i+(r%2?.5:0))*1.06*m,Y=h-(2.84-r*.42)*m,T=(i+r+9)%2?'KIRAVAULT':"LA' MARA";if(Math.abs(X-w/2)>2.42*m)continue;fit(x,T,.15*m,.76*m,z=>`800 ${z}px ${FONT}`);x.fillStyle=T[0]==='K'?'#ffffff':'#ffd21f';signText(x,T,X,Y,.78*m)}
        lcd(x,w,h)});
      c.add(new THREE.PlaneGeometry(W,H),c.B({map:t,color:0xd8d8d8}),0,H/2,Z+.064);c.add(new THREE.BoxGeometry(W+.3,H+.2,.12),c.M(0x10211a,.6,.2),0,H/2,Z-.01).receiveShadow=true;
      const f=new THREE.Shape(),A=W/2+.42,T=H+.42,r=.62,a=W/2-.02,q=H-.02,i=.26;f.moveTo(-A,-.05);f.lineTo(A,-.05);f.lineTo(A,T-r);f.absarc(A-r,T-r,r,0,Math.PI/2);f.lineTo(-A+r,T);f.absarc(-A+r,T-r,r,Math.PI/2,Math.PI);f.closePath();
      const o=new THREE.Path();o.moveTo(-a,0);o.lineTo(-a,q-i);o.absarc(-a+i,q-i,i,Math.PI,Math.PI/2,true);o.lineTo(a-i,q);o.absarc(a-i,q-i,i,Math.PI/2,0,true);o.lineTo(a,0);o.closePath();f.holes.push(o);
      const fr=c.add(new THREE.ExtrudeGeometry(f,{depth:.42,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:3,curveSegments:18}),c.M(0xc9d1d4,.42,.08),0,0,Z+.05);fr.receiveShadow=true;
      // the flag's colours over the top of the frame
      BEL.forEach((k,j)=>c.add(new THREE.BoxGeometry(.62,.075,.02),c.B({color:new THREE.Color(k)}),(j-1)*.62,H+.2,Z+.505))},
    frame(){},
    // boards, a dark green front and a bed of flowers behind the rail
    stage(c){const wd=grain(c,'#6e5a49','#2b1d14',1);wd.repeat.set(2,3);c.add(new THREE.BoxGeometry(7.6,.16,5),c.M(0xffffff,.6,.05,{map:wd}),0,-.08,-.6).receiveShadow=true;c.add(new THREE.PlaneGeometry(7.6,.85),c.B({map:fascia(c,NAMES,'#0c3a29',4096,470),color:0xe0e0e0}),0,-.5,1.91);BEL.forEach((k,i)=>c.add(new THREE.BoxGeometry(7.6/3,.05,.06),c.B({color:new THREE.Color(k).multiplyScalar(1.3)}),(i-1)*7.6/3,-.03,1.9));rail(c,a=>[a*3.72,1.78],6,.8,false);
      const box=c.add(new THREE.BoxGeometry(7.2,.13,.24),c.M(0x4a2a18,.7,0),0,.065,1.5),R=rr(9),N=420,mk=(g,m,n)=>{const q=c.keep(new THREE.InstancedMesh(c.keep(g),m,n));q.castShadow=true;box.parent.add(q);return q},o=new THREE.Object3D(),col=new THREE.Color(),leaf=surf(4,2,(v,b)=>[(b-.5)*.05*Math.sin(Math.PI*Math.min(1,v*1.02+.02)),v*.13,.035*v*v+Math.abs(b-.5)*.012]),bloom=surf(3,30,(v,b)=>{const a=b*T2,p=v*.043*(.62+.38*Math.abs(Math.cos(a*2.5)));return[Math.cos(a)*p,.016*v*v+.004*Math.sin(a*5),Math.sin(a)*p]}),lf=mk(leaf,c.M(0x2c6a30,.75,0,{side:THREE.DoubleSide}),N*3),fl=mk(bloom,c.M(0xffffff,.6,0,{side:THREE.DoubleSide}),N);
      for(let i=0;i<N*3;i++){o.position.set((R()-.5)*7.15,.1+R()*.05,1.5+(R()-.5)*.22);o.rotation.set((R()-.3)*1.2,R()*T2,(R()-.5)*.8,'YXZ');o.scale.setScalar(.7+R()*.7);o.updateMatrix();lf.setMatrixAt(i,o.matrix)}
      for(let i=0;i<N;i++){const X=(R()-.5)*7.15;o.position.set(X,.19+R()*.075,1.5+(R()-.5)*.26);o.rotation.set(.25+R()*.9,(R()-.5)*1.4,0,'YXZ');o.scale.setScalar(.75+R()*.6);o.updateMatrix();fl.setMatrixAt(i,o.matrix);fl.setColorAt(i,col.set(Math.sin(X*4.2)>.1?['#e2142d','#c90f26','#f03a3a'][R()*3|0]:['#ffd21f','#ffb81f','#fff3df'][R()*3|0]))}},
    plate:{y:4.2,k:1.2,flags:['#ffd21f','#e2142d','#ff7a14'],at:[-.4,2.6],n:18,flash:20}},

  mara_de_aris:{trophy:crane,name:'UGANDA GRAND PRIX',brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],day:true,
    hemi:[0xffe9cc,0x7a5a3c,1.0],key:[0xffe9c6,46],fill:1.1,rims:[[0xffc27a,30],[0xffd9a0,30]],env:.7,deck:0x2a1c14,carpet:0x3a1a12,
    lip:[3,1.75,.12],title:['#17130f','#d8201c','#17130f','#ffc61a'],confetti:['#ffc61a','#f4f1e6','#d8201c','#ffc61a','#2f9d5c'],
    step:{bg:['#e79a08','#b96a02'],num:'#17130f',draw(x,w,h){x.fillStyle='#d8201c';x.fillRect(0,h-20,w,20);x.fillStyle='#17130f';x.fillRect(0,h-36,w,16)}},side:0x9a5c04,top:0x221a15,
    shirts:['#ffc61a','#ffc61a','#d8201c','#1f1f24','#f1efe9','#ffc61a','#c4161c','#2f7d58','#1c2f6b','#ff7a14'],flags:['#ffc61a','#d8201c','#17130f'],tri:UGA,flag:uganda,
    front:{key:[.22,.18,.13],amb:[.05,.05,.06],rim:[.26,.2,.13],dir:[.2,.8,-.6]},
    // evening over the lake on a near black screen; above it the golden crown of the crested crane, beside the steps the drums
    top:5.0,hi:5.42,nolamps:true,led:{y:4.06,z:-1.67,w:1.12,h:.7},
    wall(c,W,Z){const H=4.6,t=c.cv(2048,Math.round(2048*H/W),(x,w,h)=>{const m=w/W,q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#15100f');q.addColorStop(.42,'#2a1512');q.addColorStop(.66,'#6a2411');q.addColorStop(.78,'#b4540f');q.addColorStop(1,'#1a0f0c');x.fillStyle=q;x.fillRect(0,0,w,h);
        // the sun going down behind the hills, its light on the water
        const Y0=h-1.02*m,s=x.createRadialGradient(w/2,Y0-.15*m,.2*m,w/2,Y0-.15*m,2.3*m);s.addColorStop(0,'rgba(255,170,40,.75)');s.addColorStop(.35,'rgba(240,110,20,.32)');s.addColorStop(1,'rgba(200,60,10,0)');x.fillStyle=s;x.fillRect(0,0,w,h);const d=x.createLinearGradient(0,Y0-1.05*m,0,Y0);d.addColorStop(0,'#ffc53a');d.addColorStop(1,'#f07a14');x.fillStyle=d;x.beginPath();x.arc(w/2,Y0-.1*m,.95*m,0,7);x.fill();
        [[.30,.20,.9,1.3,'#5a2010'],[.12,.17,1.4,3.4,'#33140c'],[-.02,.10,2.3,.4,'#1a0d09']].forEach(([y,a,f,p,col])=>{x.fillStyle=col;x.beginPath();x.moveTo(0,h);for(let X=0;X<=w;X+=8)x.lineTo(X,Y0-(y+a*Math.sin(X/m*f+p)+a*.45*Math.sin(X/m*f*2.1+p*2))*m);x.lineTo(w,h);x.fill()});
        const l=x.createLinearGradient(0,Y0+.06*m,0,h);l.addColorStop(0,'#7a3110');l.addColorStop(1,'#1c0f0c');x.fillStyle=l;x.fillRect(0,Y0+.06*m,w,h);const R=rr(17);for(let i=0;i<70;i++){const v=R(),y=Y0+(.09+v*.85)*m,b=(.9-v*.35)*(.2+R()*.8)*m;x.fillStyle=`rgba(255,176,60,${.5-v*.35})`;x.fillRect(w/2+(R()-.5)*1.0*m-b/2,y,b,(.008+v*.014)*m)}
        // the bridge, small, across the water
        x.strokeStyle='#120a07';x.lineCap='round';const by=Y0+.02*m;x.lineWidth=.028*m;x.beginPath();x.moveTo(0,by);x.lineTo(w,by);x.stroke();for(const X of[w/2-1.55*m,w/2+1.55*m]){x.lineWidth=.045*m;x.beginPath();x.moveTo(X-.10*m,by+.1*m);x.lineTo(X,by-.42*m);x.lineTo(X+.10*m,by+.1*m);x.moveTo(X,by-.42*m);x.lineTo(X,by-.8*m);x.stroke();x.lineWidth=.006*m;for(const g of[-1,1])for(let i=1;i<=9;i++){x.beginPath();x.moveTo(X,by-(.8-(9-i)*.035)*m);x.lineTo(X+g*i*.155*m,by);x.stroke()}}
        // three smooth bands round the top corners
        stripes(x,w,h,m*.066,['#d8201c','#ffc61a','#0b0908'],.235);
        const y=h-3.34*m,F=z=>`italic 900 ${z}px "Arial Black",Arial,sans-serif`;x.textBaseline='middle';x.textAlign='left';x.save();x.transform(1,0,-.3,1,w/2-1.36*m+.3*y,0);x.fillStyle='#f4f1e6';x.fillRect(-.315*m,y-.215*m,.63*m,.43*m);uganda(x,-.3*m,y-.2*m,.6*m,.4*m);x.restore();
        x.fillStyle='#fff';fit(x,'UGANDA GRAND PRIX',.28*m,2.66*m,F);x.fillText('UGANDA GRAND PRIX',w/2-.95*m,y-.06*m);x.font=`700 ${.135*m}px ${FONT}`;x.fillText('MARA DE ARIS  '+YEAR,w/2-.93*m,y+.16*m);
        x.textAlign='center';for(let r=0;r<4;r++)for(let i=-3;i<=3;i++){const X=w/2+(i+(r%2?.5:0))*1.06*m,Y=h-(2.80-r*.40)*m,T=(i+r+9)%2?'KIRAVAULT':"LA' MARA";if(Math.abs(X-w/2)>2.15*m||Math.hypot(Math.max(0,Math.abs(X-w/2)-.36*m),Y-Y0+.1*m)<1.0*m)continue;fit(x,T,.15*m,.76*m,z=>`800 ${z}px ${FONT}`);x.fillStyle=T[0]==='K'?'#ffffff':'#ffc61a';signText(x,T,X,Y,.78*m)}
        lcd(x,w,h)});
      c.add(new THREE.BoxGeometry(W+.12,H+.1,.12),c.M(0x14100d,.5,.3),0,H/2,Z).receiveShadow=true;c.add(new THREE.PlaneGeometry(W,H),c.B({map:t,color:0xdcdcdc}),0,H/2,Z+.064);
      const au=c.M(0xf0ab2c,.28,.95),gl=c.B({color:new THREE.Color(2.7,1.5,.22)});c.add(new THREE.BoxGeometry(W+.14,.05,.17),au,0,H+.045,Z);for(const s of[-1,1])c.add(new THREE.BoxGeometry(.05,H+.07,.17),au,s*(W/2+.07),H/2+.03,Z);
      // the crown: quills fanned out from behind the top edge, each with a bead of light
      const L=[],P=[],rs=[];for(let k=0;k<2;k++){const n=k?30:31;for(let i=0;i<n;i++){const u=(i+(k?.5:0))/(n-(k?0:1))*2-1;if(Math.abs(u)>1)continue;const a=u*1.12,b=[u*.95,H-.02,Z-.06-k*.05],h=(k?.60:.82)*(1-.28*u*u);const e=[b[0]+Math.sin(a)*h*1.35,H+.03+Math.cos(a)*h,b[2]];L.push([b,e,.019,.012]);P.push(e);rs.push(k?.028:.038)}}
      c.add(rods(L,8),au).castShadow=false;beads(c,P,rs,gl,c.add(new THREE.BoxGeometry(.01,.01,.01),au,0,H,Z-.03))},
    frame(){},
    // a round stage of dark boards, black front, lines of yellow and red light; three laced drums on each side
    stage(c){const E=(a,k=1)=>[Math.sin(a)*4.2*k,-1.5+Math.cos(a)*3.35*k],wd=grain(c,'#5a3826','#1d100a',1);wd.repeat.set(1,3);c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*T2,v+1e-3);return[x,0,z]}),c.M(0xffffff,.5,.08,{map:wd,side:THREE.DoubleSide})).receiveShadow=true;
      c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.7);return[x,-.62+v*.6,z]}),c.B({map:fascia(c,[...NAMES,...NAMES.slice(1,3)],'#17130f',4096,300),color:0xdcdcdc,side:THREE.DoubleSide}));for(const[y,k]of[[-.02,1.004],[-.66,1.01]])c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.8,k);return[x,y+v*.035,z]}),c.B({color:new THREE.Color(...(k>1.005?[2.6,.14,.12]:[3,1.75,.12])),side:THREE.DoubleSide}));
      rail(c,a=>E(a*1.2,.985),10,.74,false);
      const hide=c.cv(1024,512,(x,w,h)=>{const R=rr(31),q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#7a4324');q.addColorStop(1,'#43210f');x.fillStyle=q;x.fillRect(0,0,w,h);for(let i=0;i<260;i++){x.fillStyle=`rgba(${R()<.5?'255,190,130':'20,8,2'},${.03+R()*.08})`;x.fillRect(R()*w,0,1+R()*3,h)}x.strokeStyle='#e8d3aa';x.lineWidth=7;for(let i=0;i<32;i++){const X=i*w/32;x.beginPath();x.moveTo(X,h*.10);x.lineTo(X,h);x.stroke()}
          x.fillStyle='#ecdcb8';x.beginPath();x.moveTo(0,0);x.lineTo(w,0);x.lineTo(w,h*.13);for(let i=32;i>0;i--)x.quadraticCurveTo((i-.5)*w/32,h*.20,(i-1)*w/32,h*.13);x.fill();x.fillStyle='rgba(60,30,10,.5)';x.fillRect(0,h*.045,w,5)}),
        skin=c.cv(256,256,(x,w,h)=>{const q=x.createRadialGradient(w/2,h/2,10,w/2,h/2,w/2);q.addColorStop(0,'#cdb68a');q.addColorStop(.5,'#eadbb8');q.addColorStop(1,'#d9c398');x.fillStyle=q;x.fillRect(0,0,w,h);const R=rr(4);x.fillStyle='rgba(110,70,35,.28)';for(let i=0;i<5;i++){x.beginPath();x.ellipse(R()*w,R()*h,20+R()*34,14+R()*20,R()*3,0,7);x.fill()}}),hm=c.M(0xffffff,.62,.02,{map:hide}),sm=c.M(0xffffff,.6,0,{map:skin}),
        drum=(X,z,r,h)=>{const g=new THREE.Group();g.position.set(X,0,z);const p=[[.42,0],[.46,.03],[.60,.22],[.78,.48],[.94,.76],[1,.92],[.99,.985],[.95,1]].map(([a,b])=>new THREE.Vector2(a*r,b*h));const d=c.add(new THREE.LatheGeometry(p,40),hm,0,0,0,g);d.castShadow=d.receiveShadow=true;const s=c.add(new THREE.CircleGeometry(r*.955,40),sm,0,h*.999,0,g);s.rotation.x=-Math.PI/2;s.receiveShadow=true;return g};
      const at=c.add(new THREE.BoxGeometry(.01,.01,.01),hm,0,-.05,0);for(const s of[-1,1])for(const[X,z,r,h]of[[2.62,-.35,.40,.98],[3.12,.28,.31,.74],[2.52,.42,.23,.52]])at.add(drum(s*X,z,r,h));at.position.y=0},
    plate:{y:3.4,k:1.12,n:0,flash:0}},

  interlagos:{trophy:sampa,name:'SÃO PAULO GRAND PRIX',brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],day:true,
    hemi:[0xffecd2,0x6d6a58,1.0],key:[0xffecd0,46],fill:1.1,rims:[[0xffcf92,28],[0xffe2b4,28]],env:.72,deck:0x2a2b2e,carpet:0x0d3a22,
    lip:[2.9,2.1,.10],title:['#04331d','#0a8f42','#04331d','#ffdf00'],confetti:['#ffdf00','#12a64c','#f4f4f0','#ffdf00','#2a55c8'],
    step:{bg:['#eeb200','#a87400'],num:'#06341d',draw(x,w,h){x.fillStyle='#009c3b';x.fillRect(0,h-34,w,34);x.fillStyle='#1b3fa8';x.fillRect(0,h-12,w,12)}},side:0xa67c02,top:0x1f2226,
    shirts:['#ffdf00','#ffdf00','#f7d117','#12934a','#f1efe9','#ffdf00','#1b3fa8','#1f1f24','#c4161c','#12934a'],flags:['#ffdf00','#009c3b','#1b3fa8'],tri:BRZ,flag:brazil,
    front:{key:[.22,.19,.14],amb:[.05,.055,.06],rim:[.26,.21,.14],dir:[.2,.8,-.6]},
    // the shapes of Brazil's flag drawn in light on a near black screen, the towers of Sao Paulo along the foot; over it the white sails of the pit roof
    top:5.0,hi:5.5,nolamps:true,led:{y:4.0,z:-1.67,w:1.12,h:.7},
    wall(c,W,Z){const H=4.5,t=c.cv(2048,Math.round(2048*H/W),(x,w,h)=>{const m=w/W,q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#060d0a');q.addColorStop(.5,'#06200f');q.addColorStop(1,'#083f24');x.fillStyle=q;x.fillRect(0,0,w,h);
        const cy=h-1.5*m,D=(a,b)=>{x.beginPath();x.moveTo(w/2-a*m,cy);x.lineTo(w/2,cy-b*m);x.lineTo(w/2+a*m,cy);x.lineTo(w/2,cy+b*m);x.closePath()};
        const g=x.createRadialGradient(w/2,cy,.3*m,w/2,cy,3*m);g.addColorStop(0,'rgba(255,205,40,.20)');g.addColorStop(1,'rgba(255,200,0,0)');x.fillStyle=g;x.fillRect(0,0,w,h);
        const y0=x.createLinearGradient(0,cy-1.6*m,0,cy+1.6*m);y0.addColorStop(0,'#c99400');y0.addColorStop(.5,'#7d5600');y0.addColorStop(1,'#2e2206');D(2.42,1.6);x.fillStyle=y0;x.fill();const y1=x.createRadialGradient(w/2,cy,.9*m,w/2,cy,1.7*m);y1.addColorStop(0,'rgba(255,205,40,.55)');y1.addColorStop(1,'rgba(255,190,0,0)');x.fillStyle=y1;x.fill();x.strokeStyle='#ffd91a';x.lineWidth=.035*m;x.stroke();x.lineJoin='miter';D(2.62,1.735);x.strokeStyle='rgba(255,223,0,.55)';x.lineWidth=.022*m;x.stroke();D(2.80,1.855);x.strokeStyle='rgba(255,223,0,.22)';x.stroke();
        const b=x.createRadialGradient(w/2-.3*m,cy-.4*m,.1*m,w/2,cy,1.02*m);b.addColorStop(0,'#2450c4');b.addColorStop(1,'#040f33');x.fillStyle=b;x.beginPath();x.arc(w/2,cy,.98*m,0,7);x.fill();x.save();x.clip();x.strokeStyle='#f4f4f0';x.lineWidth=.13*m;x.beginPath();x.arc(w/2-.45*m,cy+2.05*m,2.2*m,-Math.PI*.8,-Math.PI*.1);x.stroke();const R=rr(12);x.fillStyle='#fff';for(let i=0;i<34;i++){const X=w/2+(R()-.5)*1.8*m,Y=cy+(R()-.35)*1.3*m;x.globalAlpha=.4+R()*.6;x.beginPath();x.arc(X,Y,(.008+R()*.016)*m,0,7);x.fill()}x.globalAlpha=1;x.restore();
        // the towers along the foot, their windows lit
        for(const[col,lo,hi,sd]of[['#0a4428',.55,1.15,5],['#05170e',.25,.85,9]]){const Q=rr(sd);for(let X=-.1*m;X<w;){const bw=(.10+Q()*.17)*m,far=Math.min(1,Math.abs(X+bw/2-w/2)/(1.5*m)),bh=(lo+(hi-lo)*Q())*m*(.35+.65*far*far);x.fillStyle=col;x.fillRect(X,h-bh,bw+1,bh);if(Q()<.22)x.fillRect(X+bw*.45,h-bh-.2*m,.012*m,.2*m);if(sd===9)for(let v=h-bh+.04*m;v<h;v+=.052*m)for(let u=X+.02*m;u<X+bw-.03*m;u+=.036*m)if(Q()<.3){x.fillStyle=Q()<.7?'rgba(255,214,120,.75)':'rgba(190,225,255,.55)';x.fillRect(u,v,.016*m,.024*m)}X+=bw+(Q()<.25?.03*m:0)}}
        stripes(x,w,h,m*.062,['#ffdf00','#12a64c','#2a55c8'],.225);
        const y=h-3.36*m,F=z=>`italic 900 ${z}px "Arial Black",Arial,sans-serif`;const bk=x.createLinearGradient(0,y-.34*m,0,y+.42*m);bk.addColorStop(0,'rgba(5,20,13,0)');bk.addColorStop(.3,'rgba(5,20,13,.85)');bk.addColorStop(.75,'rgba(5,20,13,.85)');bk.addColorStop(1,'rgba(5,20,13,0)');x.fillStyle=bk;x.fillRect(.4*m,y-.34*m,w-.8*m,.76*m);
        x.textBaseline='middle';x.textAlign='left';x.save();x.transform(1,0,-.3,1,w/2-1.42*m+.3*y,0);x.fillStyle='#f4f4f0';x.fillRect(-.315*m,y-.215*m,.63*m,.43*m);brazil(x,-.3*m,y-.2*m,.6*m,.4*m);x.restore();
        x.fillStyle='#fff';fit(x,'SÃO PAULO GRAND PRIX',.28*m,2.84*m,F);x.fillText('SÃO PAULO GRAND PRIX',w/2-1.01*m,y-.05*m);x.font=`700 ${.135*m}px ${FONT}`;x.fillStyle='#ffdf00';x.fillText('INTERLAGOS  '+YEAR,w/2-.99*m,y+.17*m);
        x.textAlign='center';for(const[T,o,k]of[['KIRAVAULT',-1,'#ffffff'],["LA' MARA",1,'#ffdf00']]){x.font=`800 ${.17*m}px ${FONT}`;x.fillStyle=k;signText(x,T,w/2+o*1.93*m,h-2.62*m,.9*m)}
        lcd(x,w,h)});
      c.add(new THREE.BoxGeometry(W+.12,H+.1,.12),c.M(0x101412,.5,.3),0,H/2,Z).receiveShadow=true;c.add(new THREE.PlaneGeometry(W,H),c.B({map:t,color:0xdcdcdc}),0,H/2,Z+.064);
      const wh=c.M(0xf1f1ee,.45,.15),lt=c.B({color:new THREE.Color(.25,2.3,.75)});c.add(new THREE.BoxGeometry(W+.14,.05,.17),wh,0,H+.045,Z);for(const s of[-1,1]){c.add(new THREE.BoxGeometry(.05,H+.07,.17),wh,s*(W/2+.07),H/2+.03,Z);c.add(new THREE.BoxGeometry(.012,H,.02),lt,s*(W/2+.07),H/2,Z+.095)}
      // the sails: four fields, high at the masts, scalloped along the front, held by leaning lattice masts and cables
      const N=4,A=W/2+.42,sail=c.M(0xf7f7f3,.75,0,{side:THREE.DoubleSide,emissive:0xffe6c0,emissiveIntensity:.42}),L=[],ST=[],top=H+.20;
      c.add(surf(96,16,(v,b)=>{const u=v*N,f=u-Math.floor(u),e=Math.pow(Math.abs(2*f-1),2.1),z=b*2-1,az=Math.abs(z);return[-A+v*2*A,top+(.42+.42*e)*(1-Math.pow(az,1.5))+(.36*(1-e)+.02)*az,Z+.12+z*(.48+.30*e)]}),sail).castShadow=false;
      for(let i=0;i<=N;i++){const X=-A+i*2*A/N,P=[X,top+.92,Z+.12];L.push([[X,i%N?H-.02:top+.02,Z+(i%N?0:.12)],P,.022,.016]);for(const z of[-1,1])ST.push([P,[X,top+.03,Z+.12+z*.78],.005,.005]);if(i<N)ST.push([P,[X+2*A/N,top+.92,Z+.12],.005,.005])}
      for(const s of[-1,1]){const p=[s*(A+.05),0,Z-.25],q=[s*(A+.62),H+1.5,Z+.05],at=(k,v)=>{const a=k*T2/3+(s>0?0:Math.PI),r=.13*(1-.72*v);return[p[0]+(q[0]-p[0])*v+Math.cos(a)*r,p[1]+(q[1]-p[1])*v,p[2]+(q[2]-p[2])*v+Math.sin(a)*r]};for(let k=0;k<3;k++){L.push([at(k,0),at(k,1),.018,.014]);for(let i=0;i<16;i++)L.push([at(k,i/16),at((k+1)%3,(i+1)/16),.008,.008])}ST.push([q,[s*A,top+.92,Z+.12],.007,.007],[q,[s*(A+.95),0,Z-.6],.007,.007])}
      c.add(rods(L,8),wh).castShadow=false;c.add(rods(ST,5),c.M(0x9aa0a6,.35,.7)).castShadow=false},
    frame(){},
    // a wide curved stage paved like Sao Paulo's streets; green front, light in yellow, green and blue; a bed of tropical plants on each side
    stage(c){const E=(a,k=1)=>[Math.sin(a)*4.3*k,-1.5+Math.cos(a)*3.35*k],pv=c.cv(1024,1024,(x,w,h)=>calcada(x,w,h,128,'#1d1e22','#c9c6bd'));pv.wrapS=pv.wrapT=THREE.RepeatWrapping;
      const fl=surf(24,96,(v,b)=>{const[x,z]=E((b-.5)*T2,v+1e-3);return[x,0,z]}),P=fl.attributes.position,U=fl.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,P.getX(i)/2.6,P.getZ(i)/2.6);c.add(fl,c.M(0xffffff,.55,.05,{map:pv,side:THREE.DoubleSide})).receiveShadow=true;
      c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.7);return[x,-.62+v*.6,z]}),c.B({map:fascia(c,['KIRAVAULT',"LA' MARA",'MINDSTRIKE'],'#052a18',4096,300),color:0xdcdcdc,side:THREE.DoubleSide}));for(const[y,k,q]of[[-.02,1.004,[2.9,2.1,.1]],[-.62,1.008,[.15,1.9,.55]],[-.67,1.01,[.25,.6,3]]])c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.8,k);return[x,y+v*.032,z]}),c.B({color:new THREE.Color(...q),side:THREE.DoubleSide}));
      rail(c,a=>E(a*1.2,.985),10,.74,false);
      const R=rr(14),leaf=surf(14,4,(v,b)=>{const u=(b-.5)*2,w=.085*Math.sin(Math.PI*Math.pow(Math.min(1,v*1.0),.8))*(v>.22?1:v/.22*.6+.08);return[u*w,v*.86-.16*v*v*v,.36*v*v+Math.abs(u)*w*.45]}),lm=c.M(0x1f7a35,.5,.02,{side:THREE.DoubleSide}),n=52,q=c.keep(new THREE.InstancedMesh(c.keep(leaf),lm,n)),o=new THREE.Object3D(),col=new THREE.Color(),box=c.add(new THREE.BoxGeometry(.01,.01,.01),lm,0,-.1,0);
      const pet=surf(5,3,(v,b)=>[(b-.5)*.036*Math.sin(Math.PI*(v*.94+.05)),v*.19,.02*v]),fm=c.keep(new THREE.InstancedMesh(c.keep(pet),c.M(0xffffff,.5,0,{side:THREE.DoubleSide}),30)),pot=c.M(0xe9e7df,.6,.05);let k=0,j=0;
      for(const s of[-1,1])for(const[X,z,r]of[[2.72,-.30,.27],[3.26,.24,.23]]){const t=c.add(new THREE.CylinderGeometry(r,r*.8,.46,32),pot,s*X,.23,z);t.castShadow=t.receiveShadow=true;c.add(new THREE.CylinderGeometry(r*1.003,r*.985,.05,32),c.M(0x009c3b,.4,.1),s*X,.42,z);
        for(let i=0;i<13;i++){const a=i*2.4;o.position.set(s*X+Math.cos(a)*r*.35,.42,z+Math.sin(a)*r*.35);o.rotation.set(.05+R()*.38,a,0,'YXZ');o.scale.setScalar((.62+R()*.5)*(r/.25));o.updateMatrix();q.setMatrixAt(k,o.matrix);q.setColorAt(k++,col.setHSL(.33+R()*.05,.5,.5+R()*.35))}
        for(let f=0;f<(r>.25?2:1);f++){const fx=s*X+(f?-.12:.1),fz=z+.1,fy=.98+f*.14;c.add(new THREE.CylinderGeometry(.009,.012,fy-.42,8),lm,fx,(fy+.42)/2,fz);for(let i=0;i<5;i++){o.position.set(fx,fy,fz);o.rotation.set(.1,0,(i-1.6)*-.34*s,'YXZ');o.scale.setScalar(1.05);o.updateMatrix();fm.setMatrixAt(j,o.matrix);fm.setColorAt(j++,col.set(i===4?'#2348c8':i%2?'#ff9a14':'#ff7a0c'))}}}
      q.count=k;fm.count=j;q.castShadow=true;box.parent.add(q,fm)},
    plate:{y:3.6,k:1.12,n:0,flash:0}},

  mexico:{trophy:llama,name:'MEXICO CITY GRAND PRIX',brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],day:true,
    hemi:[0xffecd6,0x5d6a58,1.0],key:[0xffeed6,46],fill:1.1,rims:[[0xffc58a,28],[0xffdcb4,28]],env:.72,deck:0x0a4a2e,carpet:0x0a5a36,
    lip:[3.0,1.35,.08],title:['#04331d','#0a8f42','#04331d','#ffffff'],confetti:['#ff9a10','#e4007c','#f4f4f0','#12a64c','#ffc400'],
    step:{bg:['#e4007c','#8f0050'],num:'#ffffff',draw(x,w,h){const r=26;for(let i=0;i<=w/44;i++)marigold(x,i*44,h-14,r)}},side:0x8a0a52,top:0x1f2226,
    shirts:['#0a7a48','#0a7a48','#f1efe9','#c8102e','#1f1f24','#e4007c','#0a7a48','#ff8a00','#f1efe9','#1b3fa8'],flags:MEX,tri:MEX,flag:mexflag,
    front:{key:[.22,.19,.14],amb:[.05,.055,.06],rim:[.26,.20,.14],dir:[.2,.8,-.6]},
    // the Aztec sun stone drawn in gold light on deep green, a sugar skull on each side; round it an arch of marigolds with cut paper flags, as on the Day of the Dead
    top:5.0,hi:5.5,nolamps:true,led:{y:4.0,z:-1.67,w:1.12,h:.7},
    wall(c,W,Z){const H=4.5,t=c.cv(2048,Math.round(2048*H/W),(x,w,h)=>{const m=w/W,q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#03140d');q.addColorStop(.5,'#053c26');q.addColorStop(1,'#0a6a41');x.fillStyle=q;x.fillRect(0,0,w,h);
        const X=w/2,Y=h-1.5*m,ring=(r,l,c)=>{x.strokeStyle=c;x.lineWidth=l*m;x.beginPath();x.arc(X,Y,r*m,0,7);x.stroke()},turn=(n,f)=>{for(let i=0;i<n;i++){x.save();x.translate(X,Y);x.rotate(i*T2/n);x.scale(m,m);f(i);x.restore()}};
        const g=x.createRadialGradient(X,Y,.2*m,X,Y,2.6*m);g.addColorStop(0,'rgba(255,176,40,.42)');g.addColorStop(.6,'rgba(255,150,20,.16)');g.addColorStop(1,'rgba(255,150,0,0)');x.fillStyle=g;x.fillRect(0,0,w,h);
        x.fillStyle='rgba(3,24,15,.72)';x.beginPath();x.arc(X,Y,1.74*m,0,7);x.fill();
        // rim of feathers, eight great rays, the band of day signs, dots
        turn(64,i=>{x.fillStyle=['#e4007c','#ff8a00','#00a19a','#ffc93c'][i%4];x.beginPath();x.moveTo(-.075,-1.66);x.quadraticCurveTo(0,-1.92,.075,-1.66);x.fill()});ring(1.66,.03,'#ffc24a');ring(1.42,.018,'#e09a2a');turn(48,i=>{x.fillStyle=i%2?'#d98a1c':'#ffc24a';x.fillRect(-.055,-1.61,.11,.145);x.fillStyle='#04291a';x.fillRect(-.022,-1.565,.044,.055)});
        turn(8,()=>{x.fillStyle='#ffb02e';x.beginPath();x.moveTo(0,-1.40);x.lineTo(.17,-1.02);x.lineTo(.06,-1.06);x.lineTo(0,-1.20);x.lineTo(-.06,-1.06);x.lineTo(-.17,-1.02);x.fill()});turn(8,()=>{x.rotate(Math.PI/8);x.fillStyle='#c97a16';x.fillRect(-.10,-1.34,.20,.26);x.fillStyle='#ffd06a';for(let k=0;k<4;k++)x.fillRect(-.075+k*.043,-1.31,.022,.20)});
        ring(1.0,.022,'#ffc24a');ring(.70,.022,'#ffc24a');turn(20,i=>{x.fillStyle=i%2?'#ffb02e':'#d98a1c';x.beginPath();x[i%5===0?'arc':'rect'](...(i%5===0?[0,-.85,.09,0,7]:[-.09,-.95,.18,.20]));x.fill();x.fillStyle='#04291a';i%2?x.fillRect(-.045,-.905,.09,.04):0;i%2?x.fillRect(-.045,-.835,.09,.04):0;if(!(i%2)){x.beginPath();x.arc(0,-.85,.04,0,7);x.fill()}});turn(40,()=>{x.fillStyle='#ffd06a';x.beginPath();x.arc(0,-.76+.12,.014,0,7);x.fill()});
        marigold(x,X,Y,.60*m,'#d97a00','#ffa416','#ffd45a');
        for(const s of[-1,1])calavera(x,X+s*2.24*m,h-1.72*m,.38*m);
        // a hem of folk flowers along the foot
        for(let i=0;i<=20;i++){const px=i*w/20;i%2?marigold(x,px,h-.16*m,.13*m,'#a8004e','#e4007c','#ff8cc4'):marigold(x,px,h-.16*m,.16*m)}
        stripes(x,w,h,m*.062,['#ff9a10','#e4007c','#00a19a'],.225);
        const y=h-3.36*m,F=z=>`italic 900 ${z}px "Arial Black",Arial,sans-serif`,bk=x.createLinearGradient(0,y-.34*m,0,y+.42*m);bk.addColorStop(0,'rgba(3,20,13,0)');bk.addColorStop(.3,'rgba(3,20,13,.88)');bk.addColorStop(.75,'rgba(3,20,13,.88)');bk.addColorStop(1,'rgba(3,20,13,0)');x.fillStyle=bk;x.fillRect(.4*m,y-.34*m,w-.8*m,.76*m);
        x.textBaseline='middle';x.textAlign='left';x.save();x.transform(1,0,-.3,1,w/2-1.52*m+.3*y,0);x.fillStyle='#f4f4f0';x.fillRect(-.315*m,y-.215*m,.63*m,.43*m);mexflag(x,-.3*m,y-.2*m,.6*m,.4*m);x.restore();
        x.fillStyle='#fff';fit(x,'MEXICO CITY GRAND PRIX',.28*m,3.0*m,F);x.fillText('MEXICO CITY GRAND PRIX',w/2-1.11*m,y-.05*m);x.font=`700 ${.125*m}px ${FONT}`;x.fillStyle='#ffb02e';x.fillText('AUTÓDROMO HERMANOS RODRÍGUEZ  '+YEAR,w/2-1.09*m,y+.17*m);
        x.textAlign='center';for(const[T,o,k]of[['KIRAVAULT',-1,'#ffffff'],["LA' MARA",1,'#ffb02e']]){x.font=`800 ${.17*m}px ${FONT}`;x.fillStyle=k;signText(x,T,w/2+o*2.10*m,h-2.66*m,.9*m)}
        lcd(x,w,h)});
      c.add(new THREE.BoxGeometry(W+.12,H+.1,.12),c.M(0x0b120e,.5,.3),0,H/2,Z).receiveShadow=true;c.add(new THREE.PlaneGeometry(W,H),c.B({map:t,color:0xdcdcdc}),0,H/2,Z+.064);
      // the arch: a frame wound with marigolds, thick at the feet and the corners, a low gable on top
      const A=W/2+.16,T=H+.10,G=.62,path=u=>{const a=T,b=2*A*1.03,L=a*2+b,s=u*L;if(s<a)return[-A,s,0];if(s>a+b)return[A,L-s,0];const v=(s-a)/b;return[-A+v*2*A,T+G*Math.sin(Math.PI*v),1]},R=rr(31),N=1500,fg=c.keep(new THREE.IcosahedronGeometry(1,1));{const p=fg.attributes.position,k=new Map();for(let i=0;i<p.count;i++){const id=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(2)).join();if(!k.has(id))k.set(id,.72+R()*.45);const f=k.get(id);p.setXYZ(i,p.getX(i)*f,p.getY(i)*f,p.getZ(i)*f*.8)}fg.computeVertexNormals()}
      const fl=c.keep(new THREE.InstancedMesh(fg,c.M(0xffffff,.8,0,{flatShading:true,emissive:0xff7a00,emissiveIntensity:.10}),N)),o=new THREE.Object3D(),col=new THREE.Color(),fr=c.add(new THREE.BoxGeometry(.01,.01,.01),c.M(0x1d5a2a,.8,0),0,1,Z-.1),lf=surf(5,2,(v,b)=>[(b-.5)*.09*Math.sin(Math.PI*(v*.95+.03)),v*.24,.05*v*v]),lm=c.keep(new THREE.InstancedMesh(c.keep(lf),c.M(0x2c7a38,.7,0,{side:THREE.DoubleSide}),260)),PK=['#e65f00','#f27d00','#cf4a00','#f59612','#ea6c00'];
      for(let i=0;i<N;i++){const u=(i+R())/N,[px,py]=path(u),a=R()*T2,edge=Math.exp(-py*1.3)*.10+Math.exp(-Math.pow((py-T)/.32,2))*.05,q=(.07+edge)*Math.sqrt(R());o.position.set(px+Math.cos(a)*q,py+Math.sin(a)*q*.9,Z+.10+Math.abs(Math.sin(a*2))*.05+(1-q/.2)*.07);o.rotation.set(R()*.8-.4,R()*.8-.4,R()*6);o.scale.setScalar(.045+R()*.028);o.updateMatrix();fl.setMatrixAt(i,o.matrix);fl.setColorAt(i,col.set(R()<.05?'#e4007c':PK[R()*5|0]))}
      for(let i=0;i<260;i++){const[px,py]=path((i+R())/260);o.position.set(px,py,Z+.09);o.rotation.set(-.35,0,R()*T2);o.scale.setScalar(.8+R()*.5);o.updateMatrix();lm.setMatrixAt(i,o.matrix)}fr.parent.add(fl,lm);fl.castShadow=true;
      // the cut paper: two lines of flags in the gable, moving in the air
      const FW=.52,mk=PAPER.map((k,i)=>{const t=c.cv(256,256,(x,w,h)=>picado(x,4,2,w-8,h*.90,k,i));return c.M(0xffffff,.85,0,{map:t,alphaTest:.5,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.28})}),line=[];
      for(const[y,z,sp,off]of[[T+G*.98,.16,2.35,0]]){const n=Math.floor(sp*2/FW);for(let i=0;i<n;i++){const v=(i+.5)/n*2-1,X=v*sp,yy=T+G*Math.sin(Math.PI*(X+A)/(2*A))-.07,g=new THREE.PlaneGeometry(FW*.92,FW*.86,6,5);g.translate(0,-FW*.43,0);const f=c.add(g,mk[(i+off)%6],X,yy,Z+z);f.rotation.z=-v*.22*.9;c.ticks.push(()=>{f.rotation.x=.10*Math.sin(c.now()*1.5+i*.9)+.05*Math.sin(c.now()*3.1+i*2)});if(i<n-1){const X2=((i+1.5)/n*2-1)*sp;line.push([[X,yy,Z+z],[X2,T+G*Math.sin(Math.PI*(X2+A)/(2*A))-.07,Z+z],.006,.006])}}}
      c.add(rods(line,5),c.M(0xf1f1ee,.6,0))},
    frame(){},
    // a wide curved stage with a flower carpet; at each side marigolds, blue agaves and lit candles
    stage(c){const E=(a,k=1)=>[Math.sin(a)*4.3*k,-1.5+Math.cos(a)*3.35*k],pv=c.cv(1024,1024,(x,w,h)=>{x.fillStyle='#0b5a38';x.fillRect(0,0,w,h);const s=w/2;for(let a=0;a<2;a++)for(let b=0;b<2;b++){const X=(a+.5)*s,Y=(b+.5)*s;x.strokeStyle='#0f7a4b';x.lineWidth=12;x.beginPath();x.moveTo(X,Y-s/2);x.lineTo(X+s/2,Y);x.lineTo(X,Y+s/2);x.lineTo(X-s/2,Y);x.closePath();x.stroke();for(let i=0;i<8;i++){const t=i*T2/8;x.fillStyle=i%2?'#c4006a':'#f4efe2';x.beginPath();x.ellipse(X+Math.cos(t)*s*.27,Y+Math.sin(t)*s*.27,s*.075,s*.03,t,0,7);x.fill()}marigold(x,X,Y,s*.17)}for(const[X,Y]of[[0,0],[w,0],[0,h],[w,h],[s,s],[s,0],[s,h],[0,s],[w,s]])marigold(x,X,Y,s*.10,'#a8004e','#e4007c','#ff8cc4');const R=rr(8);for(let i=0;i<9000;i++){x.fillStyle=`rgba(${R()<.5?'255,250,235':'0,0,0'},${R()*.10})`;x.fillRect(R()*w,R()*h,4,4)}});pv.wrapS=pv.wrapT=THREE.RepeatWrapping;
      const fl=surf(24,96,(v,b)=>{const[x,z]=E((b-.5)*T2,v+1e-3);return[x,0,z]}),P=fl.attributes.position,U=fl.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,P.getX(i)/2.0,P.getZ(i)/2.0);c.add(fl,c.M(0xffffff,.72,.02,{map:pv,side:THREE.DoubleSide})).receiveShadow=true;
      c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.7);return[x,-.62+v*.6,z]}),c.B({map:fascia(c,['KIRAVAULT',"LA' MARA",'MINDSTRIKE'],'#052a18',4096,300),color:0xdcdcdc,side:THREE.DoubleSide}));for(const[y,k,q]of[[-.02,1.004,[3.0,1.35,.08]],[-.62,1.008,[2.6,.05,1.1]],[-.67,1.01,[.08,1.7,1.5]]])c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.8,k);return[x,y+v*.032,z]}),c.B({color:new THREE.Color(...q),side:THREE.DoubleSide}));
      rail(c,a=>E(a*1.2,.985),10,.74,false);
      const R=rr(14),o=new THREE.Object3D(),col=new THREE.Color(),leaf=surf(14,4,(v,b)=>{const u=(b-.5)*2,w=.060*Math.pow(Math.max(0,1-v),.6)*(v<.15?.75+v*1.7:1);return[u*w,v*.72,.20*v*v+Math.abs(u)*w*.55]}),lm=c.M(0xffffff,.55,.02,{side:THREE.DoubleSide}),q=c.keep(new THREE.InstancedMesh(c.keep(leaf),lm,60)),box=c.add(new THREE.BoxGeometry(.01,.01,.01),lm,0,-.1,0),pot=c.M(0xb4552d,.75,0),blue=c.M(0x1b4fa8,.4,.05);
      const fg=c.keep(new THREE.IcosahedronGeometry(1,1));{const p=fg.attributes.position,k=new Map();for(let i=0;i<p.count;i++){const id=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(2)).join();if(!k.has(id))k.set(id,.72+R()*.45);const f=k.get(id);p.setXYZ(i,p.getX(i)*f,p.getY(i)*f,p.getZ(i)*f)}fg.computeVertexNormals()}
      const mg=c.keep(new THREE.InstancedMesh(fg,c.M(0xffffff,.8,0,{flatShading:true,emissive:0xff7a00,emissiveIntensity:.08}),240)),wax=c.M(0xf6ecd4,.5,0,{emissive:0xffb060,emissiveIntensity:.25}),fire=c.B({color:new THREE.Color(5,2.6,.7)}),fgeo=c.keep(new THREE.SphereGeometry(.016,10,8).scale(1,2.1,1));let k=0,j=0;
      for(const s of[-1,1]){{const X=s*2.74,z=-.34,r=.25;c.add(new THREE.CylinderGeometry(r,r*.72,.44,32),pot,X,.22,z).castShadow=true;c.add(new THREE.CylinderGeometry(r*1.03,r*1.0,.07,32),blue,X,.41,z);for(let i=0;i<26;i++){const a=i*2.4,t=i/26;o.position.set(X+Math.cos(a)*.05,.42,z+Math.sin(a)*.05);o.rotation.set(1.15-t*1.05,Math.PI/2-a,0,'YXZ');o.scale.setScalar(.85+R()*.25-t*.12);o.updateMatrix();q.setMatrixAt(k,o.matrix);q.setColorAt(k++,col.setHSL(.42+R()*.05,.28,.40+R()*.12))}}
        {const X=s*3.28,z=.20,r=.24;c.add(new THREE.CylinderGeometry(r,r*.74,.34,32),blue,X,.17,z).castShadow=true;c.add(new THREE.CylinderGeometry(r*1.03,r,.05,32),pot,X,.32,z);for(let i=0;i<105;i++){const a=i*2.39996,t=Math.sqrt((i+.5)/105);o.position.set(X+Math.cos(a)*t*r*1.12,.36+.24*Math.sqrt(1-t*t*.9),z+Math.sin(a)*t*r*1.12);o.rotation.set(R()*3,R()*3,R()*3);o.scale.setScalar(.044+R()*.018);o.updateMatrix();mg.setMatrixAt(j,o.matrix);mg.setColorAt(j++,col.set(['#e65f00','#f27d00','#cf4a00','#f59612'][R()*4|0]))}}
        for(const[a,b,h]of[[2.42,.10,.34],[2.56,.22,.24],[2.72,.16,.42],[2.88,.34,.20],[2.66,.36,.15]]){c.add(new THREE.CylinderGeometry(.042,.044,h,18),wax,s*a,h/2,b).castShadow=true;const f=c.add(fgeo,fire,s*a,h+.036,b),ph=a*19+s;c.ticks.push(()=>{const w=Math.sin(c.now()*9+ph)*.5+Math.sin(c.now()*14.3+ph*2)*.5;f.scale.set(1-.10*w,1+.16*w,1);f.rotation.z=.07*w})}}
      q.count=k;mg.count=j;q.castShadow=mg.castShadow=true;box.parent.add(q,mg)},
    plate:{y:3.6,k:1.12,n:0,flash:0}},

  vegas:{trophy:neonV,name:'LAS VEGAS GRAND PRIX',brands:['kiravault_dark','lamara','mindstrike','kiravault_light'],
    hemi:[0xd6d0ff,0x1c1226,.7],key:[0xfff4e8,38],fill:1.1,rims:[[0xff3a9a,44],[0x35c8ff,40]],env:.6,deck:0x0b0b12,carpet:0x3a0a2c,
    lip:[3.0,.10,1.1],title:['#1c0626','#b0106e','#1c0626','#ffffff'],confetti:['#ff2d8a','#ffc62e','#ffffff','#19c6ff','#e8142c'],
    step:{bg:['#191a26','#0a0a11'],num:'#ffffff',draw(x,w,h){const c=['#ffd98a','#ff4aa0'];for(let i=0;i*30<w;i++){x.fillStyle=c[i%2];x.beginPath();x.arc(15+i*30,h-16,7,0,7);x.fill()}}},side:0x12121b,top:0x1b1b27,
    shirts:['#f1efe9','#1f1f24','#e0116e','#1b2a8a','#ff7a14','#e9e9ea','#c4161c','#0a9a9c','#2b2b33','#ffc82e'],flags:['#b31942','#f4f4f4','#0a3161'],tri:['#b31942','#f4f4f4','#0a3161'],
    top:4.7,hi:4.95,nolamps:true,led:{y:4.4,w:1.2,h:.75,sp:.94,at(x){const X=x*.94;return[-1.55+1.02*Math.pow(1-Math.pow(Math.abs(X)/2.86,3),1/3)+.03,X*.13]}},
    // built like the balcony of Abu Dhabi: a black wall, a column, and round its top a curved screen; here the wall is a card
    // table in neon, the column carries the diamond of the welcome sign and bulbs run round the screen
    wall(c,W,Z){const t=c.cv(2048,1024,(x,w,h)=>{const q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#14142a');q.addColorStop(.6,'#2a0f3a');q.addColorStop(1,'#5a0f4c');x.fillStyle=q;x.fillRect(0,0,w,h);
        x.lineCap='butt';x.lineJoin='miter';[['#ff2d8a',0,46],['#19c6ff',96,34],['#b79bff',176,22],['#ffc62e',240,11]].forEach(([k,o,l])=>{x.strokeStyle=k;x.lineWidth=l;for(const s of[0,1]){const X=v=>s?w-v:v;x.beginPath();x.moveTo(X(o-60),h+20);x.lineTo(X(o+240),h*.52);x.lineTo(X(o-60),-20);x.stroke()}});
        x.textAlign='center';x.textBaseline='middle';const S='\u2665\u2660\u2666\u2663';for(let r=0;r<6;r++)for(const o of[-1,1]){const Y=130+r*152,X=w/2+o*432;if(r%2){x.font=`700 50px ${FONT}`;x.fillStyle='#f2f3f5';signText(x,(r>>1)+(o>0)&1?"LA' MARA":'KIRAVAULT',X,Y,190)}else for(const q of[-62,62]){x.font='700 92px Arial,sans-serif';const k=(r+(q>0)+(o>0)*2)%4;x.fillStyle=k%2?'#ffffff':'#ff3a66';x.globalAlpha=.9;x.fillText(S[k],X+q,Y);x.globalAlpha=1}}});
      c.add(new THREE.BoxGeometry(6.5,3.2,.1),c.M(0x0b0c0f,.6,.2),0,1.6,-2.45);c.add(new THREE.PlaneGeometry(6.4,3.14),c.B({map:t,color:0xc4c4c8}),0,1.6,-2.39);
      const blk=c.M(0x1b1b28,.35,.3),H=1.42,Y=4.32,n=3,el=(a,k)=>{const C=Math.cos(a),S=Math.sin(a),q=Math.pow(Math.pow(Math.abs(C),n)+Math.pow(Math.abs(S),n),-1/n);return[C*q*2.86*k,-1.55+S*q*1.02*k]};
      c.add(new THREE.CylinderGeometry(.74,.74,3.7,48),blk,0,1.85,-1.55).receiveShadow=true;
      const sign=c.cv(1024,512,(x,w,h)=>{const d=(k,c)=>{x.fillStyle=c;x.beginPath();x.moveTo(w/2-w*.48*k,h/2);x.quadraticCurveTo(w*.34,h/2-h*.45*k,w/2,h/2-h*.46*k);x.quadraticCurveTo(w*.66,h/2-h*.45*k,w/2+w*.48*k,h/2);x.quadraticCurveTo(w*.66,h/2+h*.45*k,w/2,h/2+h*.46*k);x.quadraticCurveTo(w*.34,h/2+h*.45*k,w/2-w*.48*k,h/2);x.fill()};d(1,'#ffb02e');d(.92,'#fbf7ec');x.textAlign='center';x.textBaseline='middle';x.fillStyle='#1746b8';x.font=`700 44px ${FONT}`;x.fillText('WELCOME TO',w/2,h*.27);x.fillText('GRAND PRIX '+YEAR,w/2,h*.74);x.fillStyle='#e01824';fit(x,'LAS VEGAS',130,w*.66,z=>`italic 900 ${z}px "Arial Black",Arial,sans-serif`);x.fillText('LAS VEGAS',w/2,h*.51)});
      c.add(surf(1,24,(v,b)=>{const a=Math.PI/2+(.5-b)*1.9;return[Math.cos(a)*.752,2.66+v*.72,-1.55+Math.sin(a)*.752]}),c.B({map:sign,transparent:true,side:THREE.DoubleSide,color:0xe8e8e8}));
      // the screen: neon and the skyline of the Strip run round the front half
      const scr=c.cv(4096,900,(x,w,h)=>{const q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#0b0824');q.addColorStop(.6,'#2c0d54');q.addColorStop(1,'#7a1266');x.fillStyle=q;x.fillRect(0,0,w,h);
        const R=rr(77),B=h;for(const s of[0,1])for(let i=0;i<20;i++){const bw=46+R()*60,a=s?w*.985-i*62-bw:w*.015+i*62,T=130+R()*330;x.fillStyle=['#120a2a','#1d0f3c','#0d0a22'][i%3];x.fillRect(a,B-T,bw,T);for(let r=12;r<T-10;r+=20)for(let u=7;u<bw-9;u+=14)if(R()<.6){x.fillStyle=['#ffcf7a','#ffe3b0','#ff9a4a','#9fd6ff'][R()*4|0];x.globalAlpha=.4+R()*.6;x.fillRect(a+u,B-r,7,9)}x.globalAlpha=1}
        // wheel and tower on the left, sphere and tower on the right
        {const X=w*.175,Y=h*.60,r=250;x.strokeStyle='#d38bff';x.lineWidth=12;x.beginPath();x.arc(X,Y,r,0,7);x.stroke();x.lineWidth=3;for(let i=0;i<18;i++){const a=i*T2/18;x.beginPath();x.moveTo(X,Y);x.lineTo(X+Math.cos(a)*r,Y+Math.sin(a)*r);x.stroke();x.fillStyle='#ffd6ff';x.beginPath();x.arc(X+Math.cos(a)*(r+16),Y+Math.sin(a)*(r+16),10,0,7);x.fill()}x.lineWidth=14;x.beginPath();x.moveTo(X-150,B);x.lineTo(X,Y);x.lineTo(X+150,B);x.stroke()}
        {const r=285,X=w*.825,Y=h-215,g=x.createRadialGradient(X-r*.3,Y-r*.4,r*.1,X,Y,r);g.addColorStop(0,'#7fe9ff');g.addColorStop(.45,'#2f6dff');g.addColorStop(1,'#7a1ae0');x.fillStyle=g;x.beginPath();x.arc(X,Y,r,0,7);x.fill();x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=7;for(let i=-3;i<4;i++){x.beginPath();for(let u=-24;u<=24;u++){const a=u/24,y=i*.27+.09*Math.sin(a*5+i);if(a*a+y*y<1)x.lineTo(X+a*r,Y+y*r)}x.stroke()}}
        for(const k of[.262,.738]){const X=w*k,T=800;x.strokeStyle='#ffc45a';x.lineWidth=8;x.beginPath();for(const s of[-1,1]){x.moveTo(X+s*135,B);x.quadraticCurveTo(X+s*28,B-T*.36,X+s*5,B-T)}x.stroke();x.lineWidth=5;for(let i=1;i<16;i++){const v=i/16,a=135*Math.pow(1-v,1.9)+5,y=B-v*T;x.beginPath();x.moveTo(X-a,y);x.lineTo(X+a,y);x.stroke()}}
        // a dark plate for the flags and the cards, the name under it
        const g=x.createLinearGradient(w*.27,0,w*.73,0);g.addColorStop(0,'rgba(8,5,26,0)');g.addColorStop(.12,'rgba(8,5,26,.9)');g.addColorStop(.88,'rgba(8,5,26,.9)');g.addColorStop(1,'rgba(8,5,26,0)');x.fillStyle=g;x.fillRect(w*.27,0,w*.46,h);
        x.textAlign='center';x.textBaseline='middle';x.font='italic 900 88px "Arial Black",Arial,sans-serif';x.lineJoin='round';for(const[l,a]of[[34,.22],[18,.8]]){x.globalAlpha=a;x.strokeStyle='#ff1f86';x.lineWidth=l;x.strokeText('LAS VEGAS GRAND PRIX',w/2,h-70)}x.globalAlpha=1;x.fillStyle='#fff';x.fillText('LAS VEGAS GRAND PRIX',w/2,h-70);lcd(x,w,h)});
      const g=surf(1,120,(v,b)=>{const[x,z]=el(Math.PI-b*Math.PI,1);return[x,Y+(v-.5)*H,z]});c.add(g,c.B({map:scr,side:THREE.DoubleSide,color:0xdedede}));
      const DS=THREE.DoubleSide,ring=(y,h,k,m)=>c.add(surf(1,120,(v,b)=>{const[x,z]=el(b*T2,k);return[x,y+v*h,z]}),m,0,0,0),fr=c.M(0x14141f,.3,.7,{side:DS});ring(Y-H/2-.13,.13,1.012,fr);ring(Y+H/2,.13,1.012,fr);ring(Y-H/2-.15,.022,1.016,c.B({color:new THREE.Color(1.6,.03,.55),side:DS}));ring(Y+H/2+.13,.022,1.016,c.B({color:new THREE.Color(.03,.75,1.6),side:DS}));
      // bulbs round both edges: two sets, one lit at a time
      const on=new THREE.Color(4.2,2.7,1.0),off=new THREE.Color(.55,.30,.10),A=c.B({color:on.clone()}),D=c.B({color:off.clone()}),sg=c.keep(new THREE.SphereGeometry(.030,10,8)),N=76;
      for(let i=0;i<N;i++){const[x,z]=el(Math.PI*(i+.5)/N,1.022);for(const y of[Y-H/2-.062,Y+H/2+.066])c.add(sg,i&1?A:D,x,y,z)}c.ticks.push(()=>{const f=Math.floor(c.now()*2.6)&1;A.color.copy(f?on:off);D.color.copy(f?off:on)});
      c.add(surf(6,120,(v,b)=>{const[x,z]=el(b*T2,1.0-v*.72);return[x,Y-H/2-.13-.40*Math.sin(v*Math.PI/2),z]}),c.M(0x6a5a74,.55,.1,{side:DS}));},
    frame(){},
    // the round balcony, its floor like a gaming table: dark felt with the four suits, two lines of light on its edge; neon palms at the sides
    stage(c){const E=(a,k=1)=>[Math.sin(a)*3.75*k,-1.1+Math.cos(a)*3.0*k],pv=c.cv(1024,1024,(x,w,h)=>{x.fillStyle='#2a0822';x.fillRect(0,0,w,h);const s=w/4;x.textAlign='center';x.textBaseline='middle';for(let a=0;a<4;a++)for(let b=0;b<4;b++){const X=(a+.5)*s,Y=(b+.5)*s;x.strokeStyle='#6a1450';x.lineWidth=5;x.beginPath();x.moveTo(X,Y-s/2);x.lineTo(X+s/2,Y);x.lineTo(X,Y+s/2);x.lineTo(X-s/2,Y);x.closePath();x.stroke();x.font=`700 ${s*.44}px Arial,sans-serif`;x.fillStyle=(a+b)%2?'#c8a25a':'#b01650';x.fillText('\u2665\u2660\u2666\u2663'[(a+b*2)%4],X,Y)}const R=rr(8);for(let i=0;i<9000;i++){x.fillStyle=`rgba(${R()<.5?'255,230,245':'0,0,0'},${R()*.10})`;x.fillRect(R()*w,R()*h,4,4)}});pv.wrapS=pv.wrapT=THREE.RepeatWrapping;
      const fl=surf(24,96,(v,b)=>{const[x,z]=E((b-.5)*T2,v+1e-3);return[x,0,z]}),P=fl.attributes.position,U=fl.attributes.uv;for(let i=0;i<U.count;i++)U.setXY(i,P.getX(i)/2.2,-P.getZ(i)/2.2);c.add(fl,c.M(0xffffff,.72,.02,{map:pv,side:THREE.DoubleSide})).receiveShadow=true;
      c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.7);return[x,-.62+v*.6,z]}),c.B({map:fascia(c,['KIRAVAULT',"LA' MARA",'MINDSTRIKE'],'#0d0a1e',4096,300),color:0xdcdcdc,side:THREE.DoubleSide}));for(const[y,k,q]of[[-.02,1.004,[3,.10,1.2]],[-.66,1.01,[.10,1.7,3]]])c.add(surf(1,96,(v,b)=>{const[x,z]=E((b-.5)*2.8,k);return[x,y+v*.035,z]}),c.B({color:new THREE.Color(...q),side:THREE.DoubleSide}));
      rail(c,a=>E(a*1.35,.985),10,.74,false);
      const gr=c.B({color:new THREE.Color(.01,.85,.20)}),tr=c.B({color:new THREE.Color(1.3,.34,.02)}),ba=c.M(0x0d0d14,.3,.5);
      for(const s of[-1,1]){const X=s*3.05,z=-.75,T=1.75;c.add(new THREE.CylinderGeometry(.24,.28,.14,32),ba,X,.07,z).castShadow=true;const L=[];for(const o of[-1,1])for(let i=0;i<10;i++){const q=v=>[X+s*.14*v*v+o*(.085-.045*v),.14+v*(T-.14),z];L.push([q(i/10),q((i+1)/10),.014,.014])}for(let i=1;i<9;i++){const v=i/9,x0=X+s*.14*v*v,r=.085-.045*v;L.push([[x0-r,.14+v*(T-.14),z],[x0+r,.14+v*(T-.14)+.05,z],.009,.009])}c.add(rods(L,7),tr);
        const F=[],cx=X+s*.14;for(const a of[-.25,.35,.95,Math.PI-.95,Math.PI-.35,Math.PI+.25,Math.PI/2])for(const w of[0,.055]){let p=null;for(let i=0;i<=10;i++){const u=i/10,r=.62*u,q=[cx+Math.cos(a)*r*(a===Math.PI/2?.6:1),T+Math.sin(a)*r*.8-.36*u*u+w*Math.sin(Math.PI*u),z];if(p)F.push([p,q,.012,.012]);p=q}}c.add(rods(F,7),gr)}},
    plate:{y:4.6,k:1.5,n:0,flash:0},
    back:works([[-10,8.6,0xff3a3a],[9,9.2,0xff5a4a],[-13,9.6,0xffb43a],[12.5,8.6,0xff3a8a],[-7.5,10,0xffe2c0]],-29)}
};
