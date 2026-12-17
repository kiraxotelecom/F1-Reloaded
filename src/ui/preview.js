// Menu 3D preview: one small WebGL renderer for the driver and car screens, created when the menus open and
// fully disposed (context released) when they close. Car GLBs are shared with the race (cars.js cache): never dispose their
// geometry/materials here, only what this file creates.
import * as THREE from 'three';
import{RoomEnvironment}from'../../lib/addons/environments/RoomEnvironment.js';
import{GLTFLoader}from'../../lib/addons/loaders/GLTFLoader.js';
import{makeTeamCar,addDriver}from'../cars.js';

export function createPreview(){
  const canvas=document.createElement('canvas');canvas.className='pv';
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose();
  scene.environment=env;
  scene.add(new THREE.HemisphereLight(0xffffff,0x303038,0.9));
  const key=new THREE.DirectionalLight(0xffffff,1.8);key.position.set(4,7,5);scene.add(key);
  const camera=new THREE.PerspectiveCamera(32,1,0.05,100);
  const own=[]; // geometries/materials made here (disposed on close)
  const mk=(geo,mat)=>{own.push(geo,mat);return new THREE.Mesh(geo,mat)};

  // turntable: dark disc with a red rim
  const table=new THREE.Group();
  table.add(mk(new THREE.CylinderGeometry(3.7,3.8,0.12,64),new THREE.MeshStandardMaterial({color:0x1a1c21,roughness:0.6,metalness:0.3})));
  const rim=mk(new THREE.TorusGeometry(3.72,0.035,6,96),new THREE.MeshBasicMaterial({color:0xd6141e}));rim.rotation.x=Math.PI/2;rim.position.y=0.06;table.add(rim);
  table.position.y=-0.06;

  // driver bust: torso + addDriver's helmet, arms and gloves, holding a steering wheel
  const bust=new THREE.Group(),suit=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.7});own.push(suit);
  const torso=mk(new THREE.CapsuleGeometry(0.16,0.3,6,16),suit);torso.position.set(-0.3,0.5,0);torso.scale.set(0.85,1,1.3);torso.rotation.z=-0.25;bust.add(torso);
  const neck=mk(new THREE.CylinderGeometry(0.05,0.06,0.12,10),new THREE.MeshStandardMaterial({color:0x222222}));neck.position.set(-0.18,0.8,0);bust.add(neck);
  const wheel=mk(new THREE.BoxGeometry(0.04,0.1,0.26),new THREE.MeshStandardMaterial({color:0x15171b,roughness:0.5}));wheel.position.set(0.46,0.63,0);bust.add(wheel);
  const drv=addDriver(bust,0xffffff,0xffffff,true,true);
  const helmetMat=drv.children[0].material;
  drv.traverse(o=>{if(o.geometry&&o.geometry.type==='CylinderGeometry'){own.push(o.material);o.material=suit}});
  drv.traverse(o=>{if(o.isMesh&&o.material!==suit&&!own.includes(o.material))own.push(o.material)}); // helmet/visor/glove materials are per call

  // driver figure: assets/drivers/driver.glb (tools/blender_menu_driver.py: the players' reference driver with livery regions and
  // sponsor text). Materials are named by region and re-tinted per team: base = dark team colour, panels = team colour, piping = accent.
  // The simple bust above stays as the fallback until it loads (and if it fails).
  const figure=new THREE.Group();let figMats=null;
  new GLTFLoader().load('assets/drivers/driver.glb',g=>{
    const m=g.scene,box=new THREE.Box3().setFromObject(m),sz=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3()),k=1.75/sz.y;
    m.scale.setScalar(k);m.position.set(-c.x*k,-box.min.y*k,-c.z*k);figure.add(m);figMats={};
    m.traverse(o=>{if(!o.isMesh)return;const mt=o.material=o.material.clone();own.push(o.geometry,mt);mt.map&&own.push(mt.map);
      (figMats[mt.name]||(figMats[mt.name]=[])).push(mt);if(mt.name.startsWith('Sponsor')){mt.polygonOffset=true;mt.polygonOffsetFactor=-2}});
    applyColours();if(mode==='driver'){scene.remove(bust);scene.add(figure);driverView()}},undefined,e=>console.warn('driver model',e));
  const BUST_VIEW={fov:30,dir:[0.94,0.26,0.27],dist:2.6,look:[0.02,0.62,0],aspect:1},FIG_VIEW={fov:30,dir:[0.3,0.06,0.95],dist:3.7,look:[0,0.9,0],aspect:0.55};
  function driverView(){view=figMats?FIG_VIEW:BUST_VIEW;place()}
  let colours={helmet:'#fff',color:'#fff',accent:'#fff'};
  const tint=(name,c)=>(figMats[name]||[]).forEach(m=>m.color.copy(c));
  function applyColours(){const{helmet,color,accent}=colours;helmetMat.color.set(helmet);suit.color.set(color);if(!figMats)return;
    const team=new THREE.Color(color),dark=team.clone().multiplyScalar(0.28),acc=new THREE.Color(accent);
    if(team.getHSL({}).l>0.75)dark.setRGB(0.07,0.08,0.1);                 // white/silver teams: dark grey base, colour on the panels
    tint('SuitBase',dark);tint('Cap',dark);tint('Gloves',dark);tint('Boots',dark);tint('SuitPanel',team);tint('SuitPiping',acc);
    tint('Helmet',new THREE.Color(helmet));tint('HelmetAccent',acc);tint('SponsorAccent',team)}
  let mode=null,car=null,carKey='',view=null,token=0,spin=0,last=performance.now(),raf=0,host=null,ro=null;
  function size(){if(!host)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;place()}
  // camera on a fixed direction from the target; pulled back on narrow boxes so the subject still fits
  function place(){if(!view)return;const[x,y,z]=view.dir,k=view.dist*Math.max(1,view.aspect/camera.aspect);
    camera.fov=view.fov;camera.position.set(x*k,view.look[1]+y*k,z*k);camera.lookAt(...view.look);camera.updateProjectionMatrix()}
  function frame(now){raf=requestAnimationFrame(frame);const dt=Math.min(0.1,(now-last)/1000);last=now;spin+=dt*0.45;
    if(mode==='car'){table.rotation.y=spin}else if(mode==='driver'){bust.rotation.y=Math.sin(spin*0.9)*0.7-0.5;figure.rotation.y=Math.sin(spin*0.9)*0.6}
    renderer.render(scene,camera)}
  function attach(el){host=el;el.appendChild(canvas);ro&&ro.disconnect();ro=new ResizeObserver(size);ro.observe(el);size();
    if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
  return{
    showDriver(el,c){mode='driver';scene.remove(table);scene.add(figMats?figure:bust);this.colours(c);
      attach(el);driverView()},
    colours(c){colours=c;applyColours()},
    async showCar(el,teamId,opts,onLoad,v='team'){mode='car';scene.remove(bust);scene.remove(figure);scene.add(table);
      view=v==='hero'?{fov:28,dir:[0.72,0.2,0.66],dist:10,look:[0,-0.5,0],aspect:1.5}:{fov:30,dir:[0.69,0.22,0.69],dist:8.2,look:[0,0.2,0],aspect:1.6};
      attach(el);
      const key=teamId+opts.helmet+opts.suit;if(car&&key===carKey){token++;onLoad&&onLoad(true);return}
      const my=++token;let m;
      try{m=await makeTeamCar(teamId,{hi:true,...opts})}catch(e){console.error(e);onLoad&&onLoad(false);return}
      if(my!==token||!scene)return;
      if(car)table.remove(car);car=m;carKey=key;car.position.y=0.06;table.add(car);onLoad&&onLoad(true)},
    pause(){cancelAnimationFrame(raf);raf=0;ro&&ro.disconnect();canvas.remove();host=null},
    dispose(){this.pause();token++;if(car)table.remove(car);car=null;carKey='';
      own.forEach(o=>o.dispose());env.dispose();renderer.dispose();renderer.forceContextLoss()}
  };
}
