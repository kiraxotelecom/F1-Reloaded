// Menu 3D preview: one small WebGL renderer for the driver and car screens, created when the menus open and
// fully disposed (context released) when they close. Car GLBs are shared with the race (cars.js cache): never dispose their
// geometry/materials here, only what this file creates.
import * as THREE from 'three';
import{RoomEnvironment}from'../../lib/addons/environments/RoomEnvironment.js';
import{loadFigure,loadDriverV2}from'./livery.js';
import{loadGarage}from'./garage.js';
import{makeTeamCar,addDriver}from'../cars.js';

export function createPreview(){
  const canvas=document.createElement('canvas');canvas.className='pv';
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose();
  scene.environment=env;
  // garage backdrop (baked in Blender) + its panorama as the reflection environment, once loaded
  let garage=null,dead=false;
  loadGarage(renderer).then(g=>{if(dead){g.dispose();return}garage=g;scene.add(g.group);scene.environment=g.env;key.intensity=1.2}).catch(e=>console.warn('garage',e));
  scene.add(new THREE.HemisphereLight(0xffffff,0x303038,0.9));
  const key=new THREE.DirectionalLight(0xffffff,1.8);key.position.set(4,7,5);scene.add(key);
  const ROOM=6.3;   // stay inside the garage walls (+-7 m): pull in and widen the lens instead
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

  // driver figure (ui/livery.js): team livery drawn per pixel; the simple bust above stays as the fallback until it loads
  const figure=new THREE.Group();let fig=null,figMats=null;
  loadDriverV2(own).catch(e=>{console.warn('driver v2, falling back',e);return loadFigure('assets/drivers/driver.glb',own)}).then(f=>{fig=f;figMats=f.mats;figure.add(f.root);applyColours();
    if(mode==='driver'){scene.remove(bust);scene.add(figure);driverView()}}).catch(e=>console.warn('driver model',e));
  const BUST_VIEW={fov:30,dir:[0.94,0.26,0.27],dist:2.6,look:[0.02,0.62,0],aspect:1},FIG_VIEW={fov:30,dir:[0.3,0.06,0.95],dist:3.7,look:[0,0.9,0],aspect:0.55};
  function driverView(){view=figMats?FIG_VIEW:BUST_VIEW;place()}
  let colours={helmet:'#fff',color:'#fff',accent:'#fff'};
  function applyColours(){helmetMat.color.set(colours.helmet);suit.color.set(colours.color);fig&&fig.setColours(colours)}
  let mode=null,car=null,carKey='',view=null,token=0,spin=0,last=performance.now(),raf=0,host=null,ro=null;
  function size(){if(!host)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;place()}
  // camera on a fixed direction from the target; pulled back on narrow boxes so the subject still fits
  function place(){if(!view)return;const[x,y,z]=view.dir;let k=view.dist*Math.max(1,view.aspect/camera.aspect),fov=view.fov;
    const r=Math.hypot(x,z)*k;if(r>ROOM){const f=ROOM/r;k*=f;fov=2*Math.atan(Math.tan(fov*Math.PI/360)/f)*180/Math.PI}
    camera.fov=fov;camera.position.set(x*k,view.look[1]+y*k,z*k);camera.lookAt(...view.look);camera.updateProjectionMatrix()}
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
      dead=true;garage&&garage.dispose();own.forEach(o=>o.dispose());env.dispose();renderer.dispose();renderer.forceContextLoss()}
  };
}
