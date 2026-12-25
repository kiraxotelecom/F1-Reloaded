// Sponsors: KiraVault (dark + light), MindStrike, La' Mara Image | Motion, Shanix Boutique & Collection. Board art is drawn on canvases at the
// aspect ratio needed, used for our trackside boards and to repaint the circuit models' own billboards.
import{monzaBoards}from'./monza.js';
import * as THREE from 'three';

const IMG={kiravault:'assets/sponsors/kiravault.png',mindstrike:'assets/sponsors/mindstrike.png',lamara:'assets/sponsors/lamara.png',shanix:'assets/sponsors/shanix.jpg'};
const images={};
function img(id){if(!images[id]){const im=new Image();im.src=IMG[id];images[id]=im}return images[id]}

// each design draws itself into (g, w, h); logos appear once their image has loaded
const DESIGNS={
  kiravault_dark(g,w,h){const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#123a8c');gr.addColorStop(1,'#08183f');g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.fillStyle='#8ee05a';g.fillRect(0,h*0.9,w,h*0.1);logoRow(g,w,h,'kiravault','KIRAVAULT','#ffffff')},
  kiravault_light(g,w,h){g.fillStyle='#f6f9ff';g.fillRect(0,0,w,h);g.fillStyle='#123a8c';g.fillRect(0,0,w,h*0.08);g.fillStyle='#8ee05a';g.fillRect(0,h*0.92,w,h*0.08);
    logoRow(g,w,h,'kiravault','KIRAVAULT','#0b1e4d')},
  mindstrike(g,w,h){const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#8a1d0b');gr.addColorStop(1,'#3a0d06');g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.fillStyle='#ffd35a';g.fillRect(0,h*0.9,w,h*0.1);logoRow(g,w,h,'mindstrike','MINDSTRIKE','#ffd35a')},
  shanix(g,w,h){g.fillStyle='#07050a';g.fillRect(0,0,w,h);g.fillStyle='#ff1f8f';g.fillRect(0,h*0.9,w,h*0.1);g.fillStyle='#e8c15a';g.fillRect(0,0,w,h*0.05);
    logoRow(g,w,h,'shanix','SHANIX BOUTIQUE','#e8c15a')},
  lamara(g,w,h){ // readable at speed: cream board, big two-tone wordmark, navy IMAGE | MOTION, palm logo at the ends
    g.fillStyle='#fbf8ec';g.fillRect(0,0,w,h);g.fillStyle='#0d2c5a';g.fillRect(0,h*0.8,w,h*0.2);g.fillStyle='#9cbf5f';g.fillRect(0,0,w,h*0.05);
    const im=img('lamara'),ok=im.complete&&im.naturalWidth,lw=ok?h*0.95:0;
    if(ok){const sx=im.naturalWidth*0.38,sy=im.naturalHeight*0.13,sw=im.naturalWidth*0.24,sh=im.naturalHeight*0.24;   // palm leaf only
      g.drawImage(im,sx,sy,sw,sh,h*0.08,h*0.06,lw*0.8,lw*0.8);g.drawImage(im,sx,sy,sw,sh,w-h*0.08-lw*0.8,h*0.06,lw*0.8,lw*0.8)}
    const mid=w/2;let fs=h*0.7;const big=()=>`900 ${fs}px "Arial Black",Arial,sans-serif`;g.font=big();
    const parts=[["La' ",'#7aa33a'],['M','#d9a21f'],['ara','#7aa33a']],width=()=>parts.reduce((a,[t])=>a+g.measureText(t).width,0);
    while(width()>w-2*lw-h*0.4&&fs>8){fs*=0.92;g.font=big()}
    let x=mid-width()/2;g.textBaseline='middle';g.textAlign='left';
    for(const[t,c]of parts){g.fillStyle=c;g.fillText(t,x,h*0.43);x+=g.measureText(t).width}
    g.fillStyle='#ffffff';g.textAlign='center';g.font=`800 ${h*0.15}px Arial,sans-serif`;
    g.fillText('I M A G E   |   M O T I O N',mid,h*0.905)}
};
function logoRow(g,w,h,id,name,fg){
  const im=img(id),s=h*0.8,ok=im.complete&&im.naturalWidth;
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
  let fs=h*0.58;g.font=`900 ${fs}px "Arial Black",Arial,sans-serif`;
  const room=w-(ok?2*(s+h*0.25):h*0.4);while(g.measureText(name).width>room&&fs>8){fs*=0.92;g.font=`900 ${fs}px "Arial Black",Arial,sans-serif`}
  g.fillText(name,w/2,h*0.48);
  if(ok){g.drawImage(im,h*0.12,h*0.06,s,s);g.drawImage(im,w-h*0.12-s,h*0.06,s,s)}
}

const cache=new Map();
// texture for a design at aspect w:h (glTF models need flipY = false)
// region [top, bottom] (0..1): draw the design into that band only (for model signs that fill part of their texture)
export function sponsorTexture(design,aspect=8,flipY=true,tag='',region=null){
  const key=design+'|'+aspect.toFixed(2)+'|'+flipY+'|'+tag;if(cache.has(key))return cache.get(key);
  const W=1024,H=Math.max(32,Math.round(W/aspect)),c=document.createElement('canvas');c.width=W;c.height=H;
  const g=c.getContext('2d'),tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;tex.flipY=flipY;
  const draw=()=>{g.clearRect(0,0,W,H);
    if(region){g.fillStyle='#1b1e22';g.fillRect(0,0,W,H);const y0=region[0]*H,h=(region[1]-region[0])*H;g.save();g.translate(0,y0);DESIGNS[design](g,W,h);g.restore()}
    else DESIGNS[design](g,W,H);tex.needsUpdate=true};draw();
  for(const id of Object.keys(IMG)){const im=img(id);if(!im.complete)im.addEventListener('load',draw)}
  cache.set(key,tex);return tex;
}

// circuit models: their own billboard materials -> our sponsors (material name -> design)
// {atlas:[[design,u0,v0,u1,v1],...]}: the material's texture is an atlas of several boards; only those rectangles (texture
// fractions, top-left origin) are repainted, the rest (circuit name, numbers) stays
export const MODEL_BILLBOARDS={
  suzuka:{'282_55':'kiravault_dark','282_88':'shanix','282_52':'lamara','282_26':{d:'mindstrike',region:[0.55,0.97]}},
  spa:{'texts.001':{atlas:[['mindstrike',0,0.5,0.295,0.684],['kiravault_dark',0.298,0.5,0.596,0.684],['lamara',0,0.6875,0.498,0.869],
      ['kiravault_light',0,0.873,0.498,1],['shanix',0.5,0.6875,0.747,1],['kiravault_light',0.791,0.336,1,0.498],['kiravault_dark',0.803,0,1,0.336]]},
    'texts_new.001':{atlas:[['kiravault_light',0,0,0.5,0.2],['kiravault_dark',0.5,0,1,0.2],['mindstrike',0,0.2,0.5,0.4],['lamara',0.5,0.2,1,0.4]]}},
  monza:{logoansa_24:'kiravault_dark',logoansa_28:'lamara',logoansa_29:'mindstrike',logoansa_30:'kiravault_light',logoansa_31:'shanix',logoansa_32:'kiravault_dark',logoansa_33:'lamara',logoansa_34:'kiravault_light',logoansa_40:'mindstrike',logoansa_53:'kiravault_dark',logoansa_55:'shanix',logoansa_57:'kiravault_light',logoansa_58:'lamara',logoansa_60:'kiravault_dark',logoansa_62:'mindstrike',logoansa_63:'kiravault_light',logoansa_64:'shanix',logoansa_65:'kiravault_dark',logoansa_66:'lamara',logoansa_70:'kiravault_light',logoansa_71:'mindstrike',logoansa_73:'kiravault_dark',logoansa_74:'shanix',logoansa_75:'kiravault_light',logoansa_76:'lamara'},   // 1998 boards: Pirelli, Campari, Shell, Agip, Marlboro...
  bahrain:{'Material_41.001_81':'kiravault_dark','Material_41.001_82':'lamara','Material_41.001_42':'mindstrike','Material_41.001_56':'kiravault_light','Material_41.001_46':'shanix','Material_41.001_89':'kiravault_dark','Material_41.001_73':'kiravault_light','Material_41.001_47':'lamara','Material_41.001_41':'kiravault_dark','Material_41.001_43':'mindstrike'},   // Gulf Air, Rolex, UBS, Allianz
  cota:{cmwldhl:'kiravault_dark',bboard_ubs:'lamara',logomarlubs:'kiravault_light',logomarlpirelli:'mindstrike',pirlogo:'kiravault_dark',sign_pirelli:'shanix',
    sign_dhl:'lamara',lglight:'kiravault_dark',lg:'mindstrike',bboard_lg:'shanix',ubs:'kiravault_light',hublot_clock_a:{atlas:[['kiravault_light',0,0,1,0.5]]},
    ...Object.fromEntries([['twallw_lg','kiravault_dark'],['twallr_pzero','mindstrike'],['twallr_ubs','lamara'],['twallw_ubs','kiravault_light'],['twallw_pirelli','shanix']]
      .map(([m,d])=>[m,{atlas:[[d,0,0.5,1,1]]}]))},   // LG, UBS, Pirelli, DHL, Hublot boards; tyre-wall covers
  marina_bay:{'11001Mtl_84':'kiravault_dark'},   // Singapore Airlines
  sepang:{'Sepang691Mtl_18':'kiravault_light','Sepang691Mtl_19':'kiravault_dark','Sepang691Mtl_43':'lamara','Sepang691Mtl_47':'mindstrike','Sepang691Mtl_61':'shanix','Sepang691Mtl_62':'kiravault_dark','Sepang691Mtl_64':'kiravault_light','Sepang691Mtl_65':'lamara','Sepang691Mtl_66':'mindstrike','Sepang691Mtl_67':'kiravault_dark','Sepang691Mtl_68':'shanix','Sepang691Mtl_69':'kiravault_light','Sepang691Mtl_81':'lamara','Sepang691Mtl_91':'mindstrike','Sepang691Mtl_96':'kiravault_dark'},   // Allianz, UBS, Rolex, Petronas, Assetto Corsa
  nurburgring:{'Object221Mtl.002':'kiravault_light','Object4321Mtl.002':'kiravault_dark','Object5321Mtl':'lamara','Tube0042Mtl.002':'mindstrike'},   // BMW boards, Dorint, the arena's Mercedes star
  silverstone:{'ADV_add.001':{atlas:[['kiravault_light',0,0.2,1,0.4],['kiravault_dark',0,0.6,1,0.8]]}},
};
function atlasTexture(old,rects,tag){
  const key='atlas|'+tag;if(cache.has(key))return cache.get(key);
  const src=old.image,W=src.width,H=src.height,c=document.createElement('canvas');c.width=W;c.height=H;
  const g=c.getContext('2d'),tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;tex.flipY=false;
  const draw=()=>{g.clearRect(0,0,W,H);g.drawImage(src,0,0,W,H);
    for(const[d,u0,v0,u1,v1]of rects){g.save();g.beginPath();g.rect(u0*W,v0*H,(u1-u0)*W,(v1-v0)*H);g.clip();g.translate(u0*W,v0*H);DESIGNS[d](g,(u1-u0)*W,(v1-v0)*H);g.restore()}
    tex.needsUpdate=true};draw();
  for(const id of Object.keys(IMG)){const im=img(id);if(!im.complete)im.addEventListener('load',draw)}
  cache.set(key,tex);return tex;
}
export function repaintBillboards(trackId,root,T){
  const map=MODEL_BILLBOARDS[trackId];if(!map)return 0;let n=0;
  root.updateMatrixWorld(true);
  if(T)root.traverse(o=>{if(o.isMesh)orientSigns(o,map,T)});
  root.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){
    let d=map[m.name];if(!d)continue;
    if(d.atlas){const old=m.map;if(!old||!old.image)continue;const t=atlasTexture(old,d.atlas,m.name);
      t.wrapS=old.wrapS;t.wrapT=old.wrapT;t.offset.copy(old.offset);t.repeat.copy(old.repeat);t.rotation=old.rotation;t.center.copy(old.center);t.channel=old.channel;
      m.map=t;m.needsUpdate=true;n++;continue}
    const region=d.region||null;d=d.d||d;const old=m.map,asp=old&&old.image?old.image.width/old.image.height:4;
    const t=sponsorTexture(d,asp,false,m.name,region);
    if(old){t.wrapS=old.wrapS;t.wrapT=old.wrapT;t.offset.copy(old.offset);t.repeat.copy(old.repeat);t.rotation=old.rotation;t.center.copy(old.center);t.channel=old.channel}
    m.map=t;m.color.set(0xffffff);
    readable(m);
    m.side=THREE.DoubleSide;m.needsUpdate=true;n++}});
  return n;
}

// Make sign text read left-to-right as seen from the track: for every sign triangle, find which side faces the
// nearest track point; if the texture's u axis runs right-to-left from there, mirror u (u -> -u, textures repeat).
function orientSigns(mesh,map,T){
  const geo=mesh.geometry,mats=[].concat(mesh.material),idx=geo.index,pos=geo.attributes.position;let uv=geo.attributes.uv;
  if(!uv||!idx)return;
  const groups=geo.groups.length?geo.groups:[{start:0,count:idx.count,materialIndex:0}];
  const want=groups.filter(g=>{const d=map[mats[g.materialIndex]?.name];return d&&!d.atlas});if(!want.length)return;   // atlases: the artist's UVs already read right
  if(!(uv.array instanceof Float32Array)||uv.normalized){const f=new Float32Array(uv.count*2);for(let i=0;i<uv.count;i++){f[2*i]=uv.getX(i);f[2*i+1]=uv.getY(i)}uv=new THREE.BufferAttribute(f,2);geo.setAttribute('uv',uv)}
  const v=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],e1=new THREE.Vector3(),e2=new THREE.Vector3(),nrm=new THREE.Vector3(),tan=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),f=new THREE.Vector3(),r=new THREE.Vector3();
  const flip=new Set(),keep=new Set();
  for(const g of want)for(let t=g.start;t<g.start+g.count;t+=3){
    const ia=[idx.getX(t),idx.getX(t+1),idx.getX(t+2)];
    ia.forEach((q,k)=>v[k].fromBufferAttribute(pos,q).applyMatrix4(mesh.matrixWorld));
    e1.subVectors(v[1],v[0]);e2.subVectors(v[2],v[0]);nrm.crossVectors(e1,e2);if(Math.abs(nrm.y)>0.7*nrm.length())continue; // only upright signs
    const du1=uv.getX(ia[1])-uv.getX(ia[0]),dv1=uv.getY(ia[1])-uv.getY(ia[0]),du2=uv.getX(ia[2])-uv.getX(ia[0]),dv2=uv.getY(ia[2])-uv.getY(ia[0]);
    const det=du1*dv2-du2*dv1;if(Math.abs(det)<1e-9)continue;
    tan.copy(e1).multiplyScalar(dv2).addScaledVector(e2,-dv1).divideScalar(det);          // 3D direction of increasing u
    const cx=(v[0].x+v[1].x+v[2].x)/3,cz=(v[0].z+v[1].z+v[2].z)/3;let best=1e18,bx=0,bz=0;
    for(const p of T.pts){const d=(p[0]-cx)**2+(p[1]-cz)**2;if(d<best){best=d;bx=p[0];bz=p[1]}}
    f.set(cx-bx,0,cz-bz).normalize();r.crossVectors(f,up);                                    // viewer on the track looking at the sign
    (tan.dot(r)<0?flip:keep).add(ia[0]).add(ia[1]).add(ia[2]);
  }
  for(const q of flip)if(!keep.has(q))uv.setX(q,-uv.getX(q));
  uv.needsUpdate=true;
}

// a board seen from behind (the pit wall from the pit lane): turn the picture round so it still reads from left to right
function readable(m){m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','vec2 rUv=vMapUv;if(dFdx(vMapUv.x)<0.)rUv.x=1.-rUv.x;\n'+THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','textureGrad(map,rUv,dFdx(vMapUv),dFdy(vMapUv))'))};m.customProgramCacheKey=()=>'readable1';m.userData.sign=true;return m}

// our own boards along the straights; KiraVault appears most
const ROTATION=['kiravault_dark','lamara','kiravault_light','shanix','kiravault_dark','mindstrike','kiravault_light'];
export function sponsorBoards(T,{model,RUNOFF=12}){
  const{N,curv,wl,wr,elev,pts,nrm,ang}=T,group=new THREE.Group(),dm=new THREE.Object3D();
  const geo=new THREE.PlaneGeometry(10,1.25),meshes={};
  for(const d of new Set(ROTATION)){const m=new THREE.InstancedMesh(geo,readable(new THREE.MeshLambertMaterial({map:sponsorTexture(d,8),side:THREE.DoubleSide})),300);m.count=0;meshes[d]=m;group.add(m)}
  let n=0;
  for(let i=6;i<N;i+=18){
    if(Math.abs(curv[i])>1/500||elev[i]>1&&!model)continue;           // straights only
    const sd=(n%2)?1:-1,m=meshes[ROTATION[n%ROTATION.length]];n++;if(T.info.id==='monza'&&monzaBoards(i,sd,N))continue;   // Monza has its own there
    const off=sd*((sd<0?wl[i]:wr[i])+(model?4:RUNOFF-0.3)),p=pts[i],q=nrm(i);
    dm.position.set(p[0]+q[0]*off,elev[i]+(model?0.9:1.75),p[1]+q[1]*off);
    dm.rotation.set(0,-ang(i)+(sd>0?Math.PI:0),0);dm.updateMatrix();
    if(m.count<300)m.setMatrixAt(m.count++,dm.matrix);
  }
  for(const m of Object.values(meshes))m.instanceMatrix.needsUpdate=true;
  return group;
}
