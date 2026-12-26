// Menu 3D preview: one small WebGL renderer for the driver and car screens, created when the menus open and
// fully disposed (context released) when they close. Car GLBs are shared with the race (cars.js cache): never dispose their
// geometry/materials here, only what this file creates.
import{dressWheels,wheelUniforms,setTyre}from'../wheels.js';
import * as THREE from 'three';
import{RoomEnvironment}from'../../lib/addons/environments/RoomEnvironment.js';
import{loadFigure,loadDriver}from'./livery.js';
import{loadGarage}from'./garage.js';
import{makeTeamCar,addDriver}from'../cars.js';
import{sponsorTexture}from'../track/sponsors.js';
import{cfg}from'../state.js';

export function createPreview(){
  const canvas=document.createElement('canvas');canvas.className='pv';
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
  const scene=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose();
  scene.environment=env;
  // garage backdrop (baked in Blender) + its panorama as the reflection environment, once loaded
  let garage=null,dead=false;
  loadGarage(renderer,{dim:0.55,envDim:1,wall:[0.4,0.43,0.5],floor:[0.62,0.62,0.66]}).then(g=>{if(dead){g.dispose();return}garage=g;scene.add(g.group);dressWalls(g.group);scene.environment=g.env;key.intensity=3.4;backdrop(still)}).catch(e=>console.warn('garage',e));
  scene.add(new THREE.HemisphereLight(0xdfe6ff,0x201a1a,0.8));
  const key=new THREE.DirectionalLight(0xfff4ea,3.4);key.position.set(4,7,5);scene.add(key);
  const fill=new THREE.DirectionalLight(0xe8eeff,1.9);fill.position.set(-5,4,6);scene.add(fill);   // front-left fill: livery reads from the menu side
  const top=new THREE.DirectionalLight(0xffffff,1.5);top.position.set(0,10,0);scene.add(top);
  // car showcase lights (turntable screens): an overhead-front softbox spot on the car and a cool rim spot behind it, so the car
  // stands out from the darker garage. Spots only light what they hit, so the room stays moody.
  const showKey=new THREE.SpotLight(0xfff6ee,260,22,0.5,0.7,1.4);showKey.position.set(2.5,7.5,4.5);showKey.target.position.set(0,0.4,0);
  const carRim=new THREE.SpotLight(0xdfe8ff,180,20,0.45,0.8,1.4);carRim.position.set(-4.5,4.5,-5);carRim.target.position.set(0,0.5,0);
  scene.add(showKey.target,carRim.target);     // softbox overhead: highlights along the bodywork
  const ROOM=6.3;   // stay inside the garage walls (+-7 m): pull in and widen the lens instead
  const camera=new THREE.PerspectiveCamera(32,1,0.05,100);
  const own=[]; // geometries/materials made here (disposed on close)
  const mk=(geo,mat)=>{own.push(geo,mat);return new THREE.Mesh(geo,mat)};

  // wall dressing (own design): a slanted RELOADED sign with a red neon rim, sponsor light boxes with glowing frames (the players'
  // own brands, same art as the trackside boards), red neon lines with a soft glow and tech-panel seams. Built per wall in local
  // coords (x along the wall, y up, z out of the wall) on the inner faces of the garage (room +-7 m, panels 12 cm thick).
  // Sponsor textures are shared (cached in sponsors.js): not disposed here.
  const canvasTex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;own.push(t);return t};
  const glowTex=canvasTex(64,64,(g,w,h)=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.35,'rgba(255,255,255,.45)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,h)});
  const lineGlow=canvasTex(8,64,(g,w,h)=>{const r=g.createLinearGradient(0,0,0,h);r.addColorStop(0,'rgba(255,255,255,0)');r.addColorStop(.5,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,h)});
  const basic=(o)=>{const m=new THREE.MeshBasicMaterial(o);own.push(m);return m};
  const add=(o)=>({map:glowTex,...o,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  function signTex(){return canvasTex(2048,512,(g,W,H)=>{
    for(let i=0;i<4;i++){g.fillStyle=i===3?'#f2f2f2':'#e10600';const x=40+i*70;g.beginPath();g.moveTo(x+90,120);g.lineTo(x+140,120);g.lineTo(x+60,330);g.lineTo(x+10,330);g.fill()}
    g.font='italic 900 250px "Arial Black",Arial,sans-serif';g.textBaseline='alphabetic';g.textAlign='left';
    g.shadowColor='#ff1a0a';g.shadowBlur=40;g.fillStyle='#ffffff';g.fillText('RELOADED',380,320);g.shadowBlur=0;
    g.lineWidth=5;g.strokeStyle='#ff2a1a';g.strokeText('RELOADED',380,320);
    g.fillStyle='#e10600';g.beginPath();g.moveTo(380,352);g.lineTo(1960,352);g.lineTo(1945,368);g.lineTo(365,368);g.fill();
    g.font='700 46px Arial,sans-serif';g.fillStyle='#c9ccd3';g.letterSpacing='14px';g.fillText('RACING CHAMPIONSHIP  //  EST. 2026',600,440)})}
  function seamTex(){return canvasTex(2048,760,(g,W,H)=>{const m=W/14,Y=y=>H-y*m;   // 1 m = m px, y up from the floor
    const seam=(x1,y1,x2,y2)=>{g.strokeStyle='rgba(30,33,40,.55)';g.lineWidth=4;g.beginPath();g.moveTo(x1*m,Y(y1));g.lineTo(x2*m,Y(y2));g.stroke();
      g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=2;g.beginPath();g.moveTo(x1*m,Y(y1)-3);g.lineTo(x2*m,Y(y2)-3);g.stroke()};
    seam(0,0.95,14,0.95);seam(0,3.2,14,3.2);seam(0,4.35,14,4.35);
    for(let i=0;i<14;i+=1.75){g.fillStyle='rgba(0,0,0,.05)';if((i*4)%3<1)g.fillRect(i*m+6,Y(3.2)+6,1.75*m-12,(3.2-0.95)*m-12)}
    for(const x of[1.2,4.7,8.2,11.7]){g.fillStyle='rgba(20,22,28,.35)';for(let k=0;k<5;k++)g.fillRect(x*m,Y(0.75)+k*9,0.6*m,4)}   // vents
  })}
  const dress=[];
  function dressWalls(room){const b=new THREE.Box3().setFromObject(room),y0=b.min.y;
    const back=new THREE.Group();back.position.set(0,y0,b.min.z+0.14);
    const left=new THREE.Group();left.position.set(b.min.x+0.14,y0,0);left.rotation.y=Math.PI/2;   // local +x = world -z (towards the back corner)
    scene.add(back,left);dress.push(back,left);
    const seams=seamTex();
    for(const w of[back,left]){const p=mk(new THREE.PlaneGeometry(14,5.2),basic({map:seams,transparent:true,depthWrite:false}));p.position.set(0,2.6,0.004);w.add(p)}
    // neon polyline: emissive core + additive glow band on the wall
    function neon(w,pts,col=0xff2414){for(let i=0;i<pts.length-1;i++){const[x1,y1]=pts[i],[x2,y2]=pts[i+1],L=Math.hypot(x2-x1,y2-y1),a=Math.atan2(y2-y1,x2-x1);
      const core=mk(new THREE.BoxGeometry(L+0.03,0.04,0.03),basic({color:col}));core.position.set((x1+x2)/2,(y1+y2)/2,0.03);core.rotation.z=a;w.add(core);
      const gl=mk(new THREE.PlaneGeometry(L+0.3,0.55),basic(add({map:lineGlow,color:col,opacity:0.55})));gl.position.set((x1+x2)/2,(y1+y2)/2,0.012);gl.rotation.z=a;w.add(gl)}}
    neon(back,[[-7,1.25],[1.1,1.25],[1.6,1.7],[7,1.7]]);neon(back,[[-1.8,2.95],[-1.3,3.4],[7,3.4]]);
    neon(left,[[-7,1.7],[-1.8,1.7],[-1.3,1.25],[7,1.25]]);
    // sponsor light box: dark frame, coloured neon rim, halo on the wall
    const frame=new THREE.MeshStandardMaterial({color:0x101216,roughness:0.35,metalness:0.7});own.push(frame);
    function board(w,design,u,y,col){const W=3.4,H=0.85,grp=new THREE.Group();grp.position.set(u,y,0);
      const halo=mk(new THREE.PlaneGeometry(W+1.6,H+1.4),basic(add({color:col,opacity:0.5})));halo.position.z=0.01;grp.add(halo);
      const rim=mk(new THREE.PlaneGeometry(W+0.12,H+0.12),basic({color:col}));rim.position.z=0.05;grp.add(rim);
      const fr=mk(new THREE.BoxGeometry(W+0.08,H+0.08,0.08),frame);fr.position.z=0.04;grp.add(fr);
      const face=mk(new THREE.PlaneGeometry(W,H),basic({map:sponsorTexture(design,W/H,true),color:0xf0f0f0}));face.position.z=0.085;grp.add(face);w.add(grp)}
    board(back,'lamara',-4.6,2.05,0xfff1d6);board(back,'kiravault_dark',-0.8,2.05,0x2f8bff);board(left,'mindstrike',3.4,2.05,0xff3b1f);
    // RELOADED sign: slanted dark plate, red neon rim, glowing wordmark
    const sign=new THREE.Group();sign.position.set(-4.5,3.35,0);sign.scale.setScalar(0.8);back.add(sign);
    const plate=(sx,sy)=>{const s=new THREE.Shape();s.moveTo(-3.0*sx,-0.68*sy);s.lineTo(2.7*sx,-0.68*sy);s.lineTo(3.0*sx,0.68*sy);s.lineTo(-2.7*sx,0.68*sy);s.closePath();return s};
    const sh=mk(new THREE.PlaneGeometry(7.5,2.6),basic(add({color:0xff2010,opacity:0.6})));sh.position.z=0.01;sign.add(sh);
    const rimS=mk(new THREE.ShapeGeometry(plate(1.025,1.09)),basic({color:0xff2414}));rimS.position.z=0.03;sign.add(rimS);
    const pl=mk(new THREE.ExtrudeGeometry(plate(1,1),{depth:0.1,bevelEnabled:false}),frame);pl.position.z=0.035;sign.add(pl);
    const txt=mk(new THREE.PlaneGeometry(5.6,1.4),basic({map:signTex(),transparent:true,depthWrite:false}));txt.position.set(-0.05,0,0.14);sign.add(txt)}

  function canvasTexRaw(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);own.push(t);return t}
  // turntable (Phase 4b v2): brushed-metal plinth, polished top with real reflections (mirror below), LED inserts in the bevel,
  // red base light; plus a static outer floor ring with LED dashes
  const table=new THREE.Group(),TOP=0.06;
  const metal=new THREE.MeshStandardMaterial({color:0x8d939c,roughness:0.28,metalness:0.92});own.push(metal);
  table.add(mk(new THREE.CylinderGeometry(3.82,3.9,0.12,72),new THREE.MeshStandardMaterial({color:0x15171b,roughness:0.4,metalness:0.7})));
  const bevel=mk(new THREE.RingGeometry(3.5,3.82,72),metal);bevel.rotation.x=-Math.PI/2;bevel.position.y=TOP+0.002;table.add(bevel);
  const ledM=new THREE.MeshBasicMaterial({color:0xffffff});own.push(ledM);
  for(let i=0;i<24;i++){const a=i/24*Math.PI*2,l=mk(new THREE.BoxGeometry(0.34,0.012,0.05),ledM);l.position.set(Math.cos(a)*3.66,TOP+0.006,Math.sin(a)*3.66);l.rotation.y=-a+Math.PI/2;table.add(l)}
  const rim=mk(new THREE.TorusGeometry(3.88,0.03,6,96),new THREE.MeshBasicMaterial({color:0xff1a10}));rim.rotation.x=Math.PI/2;rim.position.y=-0.045;table.add(rim);
  // mirror top: the scene rendered from below the plane into a small target, mixed over a dark brushed base with concentric grain
  const mirror=(()=>{const rt=new THREE.WebGLRenderTarget(512,512,{type:THREE.HalfFloatType});own.push(rt);
    const cam=new THREE.PerspectiveCamera(),tm=new THREE.Matrix4(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0),v=new THREE.Vector3(),t=new THREE.Vector3();
    const mat=new THREE.ShaderMaterial({uniforms:{tex:{value:rt.texture},tm:{value:tm},str:{value:0.34},uAdd:{value:0}},
      vertexShader:`uniform mat4 tm;varying vec4 vP;varying vec2 vL;void main(){vec4 w=modelMatrix*vec4(position,1.0);vP=tm*w;vL=position.xy;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader:`uniform sampler2D tex;uniform float str,uAdd;varying vec4 vP;varying vec2 vL;
        void main(){float r=length(vL);vec3 base=vec3(0.035,0.038,0.045)+0.012*sin(r*90.0)+0.03*smoothstep(3.5,0.0,r);
          vec2 uv=vP.xy/vP.w,d=vec2(0.0035,0.0);vec3 refl=(texture2D(tex,uv)*0.36+texture2D(tex,uv+d)*0.16+texture2D(tex,uv-d)*0.16+texture2D(tex,uv+d.yx*1.6)*0.16+texture2D(tex,uv-d.yx*1.6)*0.16).rgb;   // soft 5-tap blur: polished, not a perfect mirror
          gl_FragColor=vec4(base*(1.0-uAdd)+refl*str*(0.75+0.25*smoothstep(3.5,1.0,r))*(1.0-0.45*uAdd),1.0);   // uAdd: reflection only, added over a backdrop image
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});own.push(mat);
    const m=mk(new THREE.CircleGeometry(3.5,72),mat);m.rotation.x=-Math.PI/2;m.position.y=TOP+0.001;
    m.onBeforeRender=()=>{};
    function update(){if(!m.parent||!m.visible)return;m.updateMatrixWorld();const h=m.getWorldPosition(v).y;plane.constant=-h;
      cam.copy(camera);cam.position.copy(camera.position);cam.position.y=2*h-camera.position.y;
      camera.getWorldDirection(t);t.y=-t.y;t.add(cam.position);cam.up.set(0,-1,0);cam.lookAt(t);cam.up.set(0,1,0);
      cam.clearViewOffset();cam.fov=Math.min(90,camera.fov*1.35);cam.updateProjectionMatrix();cam.updateMatrixWorld();   // centred, wider: covers the shifted main view
      tm.set(0.5,0,0,0.5, 0,0.5,0,0.5, 0,0,0.5,0.5, 0,0,0,1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      const old=renderer.getRenderTarget(),clip=renderer.clippingPlanes;m.visible=false;
      renderer.clippingPlanes=[new THREE.Plane(new THREE.Vector3(0,1,0),-h+0.002)];renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,cam);
      renderer.setRenderTarget(old);renderer.clippingPlanes=clip;m.visible=true}
    function resize(w,h){const k=cfg.quality==='low'?0.25:0.45;rt.setSize(Math.max(64,Math.round(w*k)),Math.max(64,Math.round(h*k)))}
    // over a transparent canvas: add colour, leave alpha alone (plain additive would write alpha 1 and hide the backdrop)
    function additive(on){mat.uniforms.uAdd.value=on?1:0;mat.transparent=on;mat.depthWrite=!on;
      if(on){mat.blending=THREE.CustomBlending;mat.blendEquation=THREE.AddEquation;mat.blendSrc=THREE.OneFactor;mat.blendDst=THREE.OneFactor;mat.blendSrcAlpha=THREE.ZeroFactor;mat.blendDstAlpha=THREE.OneFactor}
      else mat.blending=THREE.NormalBlending;mat.needsUpdate=true}
    return{mesh:m,update,resize,additive}})();
  table.add(mirror.mesh);
  // static outer ring on the floor with LED dashes (does not turn)
  const outer=new THREE.Group();
  const oring=mk(new THREE.RingGeometry(4.25,4.6,96),new THREE.MeshStandardMaterial({color:0x202328,roughness:0.35,metalness:0.8}));oring.rotation.x=-Math.PI/2;oring.position.y=0.004;outer.add(oring);
  for(let i=0;i<32;i++){const a=i/32*Math.PI*2,l=mk(new THREE.BoxGeometry(0.42,0.01,0.04),ledM);l.position.set(Math.cos(a)*4.43,0.008,Math.sin(a)*4.43);l.rotation.y=-a+Math.PI/2;outer.add(l)}
  scene.add(outer);
  // race setup: the room is a pre-rendered image behind a transparent canvas (tools/render_setup_garage.py, same camera), so only the
  // car is drawn here, with a soft contact shadow and its reflection added onto the image's glossy floor
  const shadowTex=canvasTexRaw(256,128,(g,w,h)=>{const r=g.createRadialGradient(128,64,0,128,64,128);r.addColorStop(0,'rgba(0,0,0,.85)');r.addColorStop(.55,'rgba(0,0,0,.45)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,w,h)});
  const shadow=mk(new THREE.PlaneGeometry(7.2,3.2),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=TOP+0.004;shadow.visible=false;table.add(shadow);
  function backdrop(on){if(garage)garage.group.visible=!on;dress.forEach(g=>g.visible=!on);outer.visible=!on;
    table.children.forEach(c=>{if(c!==car&&c!==mirror.mesh&&c!==shadow)c.visible=!on});shadow.visible=on;mirror.additive(on)}
  table.position.y=-0.035;   // top 2.5 cm above the garage floor (no z-fight with the baked floor)
  const poolTex=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),r=g.createRadialGradient(128,128,0,128,128,128);
    r.addColorStop(0,'rgba(255,250,244,.5)');r.addColorStop(.45,'rgba(255,240,230,.2)');r.addColorStop(1,'rgba(255,240,230,0)');g.fillStyle=r;g.fillRect(0,0,256,256);return c})();
  const pool=mk(new THREE.PlaneGeometry(13,13),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(poolTex),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
  own.push(pool.material.map);pool.rotation.x=-Math.PI/2;pool.position.y=0.03;

  // driver bust: torso + addDriver's helmet, arms and gloves, holding a steering wheel
  const bust=new THREE.Group(),suit=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.7});own.push(suit);
  const torso=mk(new THREE.CapsuleGeometry(0.16,0.3,6,16),suit);torso.position.set(-0.3,0.5,0);torso.scale.set(0.85,1,1.3);torso.rotation.z=-0.25;bust.add(torso);
  const neck=mk(new THREE.CylinderGeometry(0.05,0.06,0.12,10),new THREE.MeshStandardMaterial({color:0x222222}));neck.position.set(-0.18,0.8,0);bust.add(neck);
  const wheel=mk(new THREE.BoxGeometry(0.04,0.1,0.26),new THREE.MeshStandardMaterial({color:0x15171b,roughness:0.5}));wheel.position.set(0.46,0.63,0);bust.add(wheel);
  const drv=addDriver(bust,0xffffff,0xffffff,true,true);
  const helmetMat=drv.children[0].material;
  drv.traverse(o=>{if(o.geometry&&o.geometry.type==='CylinderGeometry'){own.push(o.material);o.material=suit}});
  drv.traverse(o=>{if(o.isMesh&&o.material!==suit&&!own.includes(o.material))own.push(o.material)}); // helmet/visor/glove materials are per call

  // driver figure (ui/livery.js): team livery drawn per pixel; the simple bust above stays as the fallback until it loads
  const figure=new THREE.Group();let fig=null,figMats=null;
  Promise.resolve().then(()=>loadDriver(own,{code:colours.code})).catch(e=>{console.warn('driver figure, falling back',e);return loadFigure('assets/drivers/driver.glb',own)}).then(f=>{fig=f;figMats=f.mats;figure.add(f.root);f.root.traverse(o=>{if(o.isMesh)o.frustumCulled=false});applyColours();   // skinned bounds are bind-pose: culling dropped the figure from the mirror pass
    
    if(mode==='driver'){scene.remove(bust);scene.add(figure);driverView()}else stage()}).catch(e=>console.warn('driver model',e));
  const BUST_VIEW={fov:30,dir:[0.94,0.26,0.27],dist:2.6,look:[0.02,0.62,0],aspect:1},FIG_VIEW={fov:28,dir:[0.34,0.06,0.94],dist:6.3,look:[0,0.8,0],aspect:1.7,shift:0.18};   // full-screen driver screen: figure right of the info panel
  function driverView(){view=figMats?FIG_VIEW:BUST_VIEW;place()}
  let colours={helmet:'#fff',color:'#fff',accent:'#fff'};
  // team-colour backlight on the driver screen: a spot from behind and above, so the suit gets a coloured rim and the floor a pool
  const teamLight=new THREE.SpotLight(0xffffff,0,14,0.32,0.7,1.6);teamLight.position.set(-1.2,3.0,-2.0);teamLight.target.position.set(0,1.3,0);scene.add(teamLight.target);
  // holographic race number: a big italic number in the team colour standing behind the driver (additive, driver screen only)
  let pulse=0;
  const holoC=document.createElement('canvas');holoC.width=holoC.height=512;const holoT=new THREE.CanvasTexture(holoC);holoT.colorSpace=THREE.SRGBColorSpace;own.push(holoT);
  const holo=mk(new THREE.PlaneGeometry(3.6,3.6),new THREE.MeshBasicMaterial({map:holoT,transparent:true,opacity:0.9,blending:THREE.AdditiveBlending,depthWrite:false}));
  holo.position.set(-1.0,1.5,-2.2);holo.rotation.y=0.34;
  // the number's body: a semi-dark, team-tinted fill inside the digits (normal blending) under the additive neon outline
  const fillC=document.createElement('canvas');fillC.width=fillC.height=512;const fillT=new THREE.CanvasTexture(fillC);fillT.colorSpace=THREE.SRGBColorSpace;own.push(fillT);
  const holoBack=mk(new THREE.PlaneGeometry(3.6,3.6),new THREE.MeshBasicMaterial({map:fillT,transparent:true,depthWrite:false}));
  holoBack.position.z=-0.01;holoBack.renderOrder=-1;holo.add(holoBack);
  function drawHolo(){const g=holoC.getContext('2d'),n=String(colours.num??'');g.clearRect(0,0,512,512);if(!n)return;
    const c=teamLight.color.getStyle();let fs=400;g.font=`italic 900 ${fs}px "Arial Black",Arial,sans-serif`;
    const fit=430/g.measureText(n).width;if(fit<1){fs=Math.floor(fs*fit);g.font=`italic 900 ${fs}px "Arial Black",Arial,sans-serif`}   // two digits + glow must fit the 512 px texture
    g.textAlign='center';g.textBaseline='middle';
    const gr=g.createLinearGradient(0,60,0,460);gr.addColorStop(0,c);gr.addColorStop(1,'rgba(0,0,0,0)');
    g.globalAlpha=0.22;g.fillStyle=gr;g.fillText(n,262,270);g.globalAlpha=1;
    g.lineWidth=14;g.strokeStyle=c;g.shadowColor=c;g.shadowBlur=60;g.globalAlpha=0.55;g.strokeText(n,262,270);g.globalAlpha=1;   // outer glow
    g.lineWidth=6;g.shadowBlur=26;g.strokeText(n,262,270);g.shadowBlur=0;g.lineWidth=2;g.strokeStyle='rgba(255,255,255,.85)';g.strokeText(n,262,270);   // hot core
    g.globalAlpha=0.18;g.fillStyle=c;for(let y=0;y<512;y+=6)g.fillRect(0,y,512,1.5);g.globalAlpha=1;   // scanlines
    holoT.needsUpdate=true;
    const f=fillC.getContext('2d');f.clearRect(0,0,512,512);if(!n){fillT.needsUpdate=true;return}
    f.font=g.font;f.textAlign='center';f.textBaseline='middle';const fg=f.createLinearGradient(0,60,0,470);
    fg.addColorStop(0,'rgba(12,13,18,.38)');fg.addColorStop(1,'rgba(12,13,18,.16)');f.fillStyle=fg;f.fillText(n,262,270);
    f.globalCompositeOperation='source-atop';f.globalAlpha=0.22;f.fillStyle=c;f.fillRect(0,0,512,512);f.globalCompositeOperation='source-over';f.globalAlpha=1;
    fillT.needsUpdate=true}
  function applyColours(){helmetMat.color.set(colours.helmet);suit.color.set(colours.color);fig&&fig.setColours(colours);
    const c=new THREE.Color(colours.color),hsl={};c.getHSL(hsl);if(hsl.l<0.25)c.setHSL(hsl.h,Math.max(hsl.s,0.6),0.45);if(hsl.s<0.1)c.set(0xe10600);teamLight.color.copy(c)}
  // team showroom: drag to turn the turntable (with a little inertia), wheel to zoom; auto-spin resumes after 2.5 s
  let yaw=0,vel=0,zoom=1,dragging=false,holdUntil=0,still=false;
  let mode=null,hero=false,car=null,carKey='',view=null,token=0,spin=0,last=performance.now(),raf=0,host=null,ro=null,W=1,H=1;
  // hero (main menu): full-screen; mouse parallax eases the camera a few degrees
  let mx=0,my=0,px=0,py=0;const onMove=e=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1};
  function size(){if(!host)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;W=w;H=h;
    renderer.setPixelRatio(w*h>1.2e6?1:Math.min(devicePixelRatio||1,1.5));   // full-screen hero at 1x: integrated GPUs (i5 HD 5500) stay smooth
    renderer.setSize(w,h,false);camera.aspect=w/h;mirror.resize(w,h);place()}
  // camera on a fixed direction from the target; pulled back on narrow boxes so the subject still fits.
  // yaw/pitch nudge the direction (hero drift); shift moves the subject right of centre (menu list on the left)
  function place(yaw=0,pitch=0){if(!view)return;let[x,y,z]=view.dir;
    if(yaw){const c=Math.cos(yaw),s=Math.sin(yaw);[x,z]=[x*c+z*s,-x*s+z*c]}y+=pitch;
    let k=view.dist*Math.max(1,view.aspect/camera.aspect)*(1+0.07*pulse)*(mode==='car'&&!hero?zoom:1),fov=view.fov;
    const r=Math.hypot(x,z)*k;if(r>ROOM){const f=ROOM/r;k*=f;fov=2*Math.atan(Math.tan(fov*Math.PI/360)/f)*180/Math.PI}
    camera.fov=fov;camera.position.set(view.look[0]+x*k,view.look[1]+y*k,view.look[2]+z*k);camera.lookAt(...view.look);
    if(view.shift)camera.setViewOffset(W,H,-W*view.shift,H*(view.vshift||0),W,H);else camera.clearViewOffset();
    camera.updateProjectionMatrix()}
  let held=false;
  function frame(now){raf=requestAnimationFrame(frame);if(held)return;const dt=Math.min(0.1,(now-last)/1000);last=now;spin+=dt*0.45;
    if(mode==='car'&&!hero){pulse=Math.max(0,pulse-dt*2.2);const e=pulse*pulse*(3-2*pulse);teamLight.intensity=70*(1+1.8*e);
      if(!dragging&&now>holdUntil&&!still)yaw+=dt*0.32;yaw+=vel*dt;vel*=Math.pow(0.04,dt);table.rotation.y=yaw;
      px+=(mx-px)*Math.min(1,dt*2.5);py+=(my-py)*Math.min(1,dt*2.5);if(!still)place(-px*0.04,py*0.02)}   // setup: fixed camera, it must match the backdrop image
    else if(mode==='car'){px+=(mx-px)*Math.min(1,dt*2.5);py+=(my-py)*Math.min(1,dt*2.5);place(Math.sin(spin*0.22)*0.07-px*0.06,py*0.03)}
    else if(mode==='driver'){px+=(mx-px)*Math.min(1,dt*2.5);py+=(my-py)*Math.min(1,dt*2.5);pulse=Math.max(0,pulse-dt*2.2);const e=pulse*pulse*(3-2*pulse);
      teamLight.intensity=55*(1+2.2*e);holo.material.opacity=0.85*(1-e*0.7);holo.scale.setScalar(1+0.15*e);
      bust.rotation.y=Math.sin(spin*0.9)*0.7-0.5;figure.rotation.y=Math.sin(spin*0.5)*0.18-0.12+px*0.12-0.6*e;place(Math.sin(spin*0.2)*0.04-px*0.05,py*0.025)}
    mirror.update();renderer.render(scene,camera)}
  function attach(el){host=el;el.appendChild(canvas);ro&&ro.disconnect();ro=new ResizeObserver(size);ro.observe(el);size();
    if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
  // free a replaced car's GPU buffers (low-RAM PCs): three re-uploads anything shared if it is drawn again
  function freeCar(o){o.traverse(m=>{if(!m.isMesh)return;m.geometry.dispose();(Array.isArray(m.material)?m.material:[m.material]).forEach(t=>{for(const k in t)if(t[k]&&t[k].isTexture)t[k].dispose()})})}
  // hero: car parked at a 3/4 angle, the player's driver standing by the cockpit holding his helmet; the seated driver is hidden
  const HERO_CAR=-0.42,HERO_FIG={x:-0.75,z:1.45,ry:0.55};
  function stage(){const h=hero&&mode==='car';
    if(h&&figMats){figure.position.set(HERO_FIG.x,0.025,HERO_FIG.z);figure.rotation.set(0,HERO_FIG.ry,0);scene.add(figure)}else if(mode==='car')scene.remove(figure);
    if(car){const d=car.userData.driver;if(d)d.visible=false;car.traverse(o=>{if(o.name==='hands')o.visible=false})}   // showroom car: no seated driver in the menus
    h?scene.add(pool):scene.remove(pool);
    if(mode==='car'){if(h)table.rotation.y=HERO_CAR;else if(!still)yaw=table.rotation.y}}
  // race setup: the car wears the chosen tyres; on the other screens the red band it always had
  let comp='',wU=null;const wear=()=>{const N=car&&car.userData.nodes;if(!N||(!still&&!wU))return;if(!car.userData.wU){if(!still)return;car.userData.wU=wU=wheelUniforms();dressWheels(N,wU,false)}setTyre(car.userData.wU,still&&comp||'soft')};
  return{
    tyre(c){comp=c;wear()},
    showDriver(el,c){mode='driver';hero=false;still=false;backdrop(false);scene.remove(showKey,carRim);addEventListener('pointermove',onMove);scene.add(table,pool,teamLight,holo);teamLight.position.set(-1.2,3.0,-2.0);teamLight.target.position.set(0,1.3,0);table.rotation.y=0;if(car)car.visible=false;   // driver on the dark plinth, car hidden
      teamLight.intensity=55;pool.material.opacity=0.45;
      figure.position.set(0,0.025,0);figure.rotation.set(0,0,0);scene.add(figMats?figure:bust);this.colours(c);
      attach(el);driverView()},
    colours(c){const changed=colours.num!==c.num||colours.team!==c.team;colours=c;applyColours();drawHolo();if(changed&&mode==='driver')pulse=1},
    async showCar(el,teamId,opts,onLoad,v='team'){mode='car';hero=v==='hero';scene.add(showKey,carRim);
      // main menu: the driver stands beside the car, so the softbox is narrowed onto the car body and kept off him
      if(hero){showKey.position.set(3.5,7,-1.2);showKey.target.position.set(0.9,0.4,-0.5);showKey.angle=0.28;showKey.penumbra=0.9;showKey.intensity=190;carRim.intensity=120}
      else{showKey.position.set(2.5,7.5,4.5);showKey.target.position.set(0,0.4,0);showKey.angle=0.5;showKey.penumbra=0.7;showKey.intensity=225;carRim.intensity=155}   // team + setup: a touch softer
      scene.remove(bust);scene.remove(holo);pool.material.opacity=1;scene.add(table);if(car)car.visible=true;
      still=v==='setup';
      view=hero?{fov:26,dir:[0.6,0.16,0.8],dist:9.6,look:[0.15,0.72,0.5],aspect:1.7,shift:0.16}
        :still?{fov:26,dir:[0.62,0.2,0.76],dist:12.5,look:[0.2,0.3,0],aspect:1.7,shift:0.18,vshift:0.1}   // race setup: car upper right, above the setup panels
        :{fov:28,dir:[0.66,0.2,0.72],dist:10.5,look:[0.2,0.45,0],aspect:1.7,shift:0.17};
      if(still){yaw=0;vel=0;zoom=1}backdrop(still);   // parked square in the painted bay
      hero?scene.remove(teamLight):(scene.add(teamLight),teamLight.position.set(-3,4.2,-3.5),teamLight.target.position.set(0,0.4,0));
      addEventListener('pointermove',onMove);
      stage();attach(el);
      const key=teamId+opts.code+opts.helmet+opts.suit;if(car&&key===carKey){token++;stage();wear();onLoad&&onLoad(true);return}
      const my=++token;let m;
      try{m=await makeTeamCar(teamId,{hi:true,...opts})}catch(e){console.error(e);onLoad&&onLoad(false);return}
      if(my!==token||!scene)return;
      const old=car;if(old){table.remove(old);freeCar(old)}car=m;carKey=key;car.position.y=0.06;car.visible=mode==='car';table.add(car);wear();stage();
      if(!hero)pulse=1;onLoad&&onLoad(true)},
    drag(dx){yaw+=dx*0.008;vel=dx*0.008*60*0.5;holdUntil=performance.now()+2500},
    grab(on){dragging=on;if(on)vel=0;holdUntil=performance.now()+2500},
    zoomBy(d){zoom=Math.min(1.25,Math.max(0.72,zoom*(1+d*0.0012)))},
    hold(v){held=v;last=performance.now()},   // a still picture while a race loads (all the power goes to the loading)
    pause(){cancelAnimationFrame(raf);raf=0;ro&&ro.disconnect();canvas.remove();host=null;removeEventListener('pointermove',onMove)},
    dispose(){this.pause();token++;if(car)table.remove(car);car=null;carKey='';
      dead=true;garage&&garage.dispose();own.forEach(o=>o.dispose());env.dispose();renderer.dispose();renderer.forceContextLoss()}
  };
}
