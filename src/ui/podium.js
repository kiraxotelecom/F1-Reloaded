// Results podium: the top three (driver v2 with caps, smiling; podium.glb helmet-on figure as fallback) in their team liveries on numbered carbon steps,
// under spotlights with falling confetti. Own renderer, created when the results show and fully disposed when they close.
import * as THREE from 'three';
import{RoomEnvironment}from'../../lib/addons/environments/RoomEnvironment.js';
import{loadFigure,loadDriverV2}from'./livery.js';

export function createPodium(host,entries){   // entries: [{helmet,color,accent,team},...] for P1, P2, P3
  const canvas=document.createElement('canvas');canvas.className='podium';host.prepend(canvas);
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene(),own=[],pm=new THREE.PMREMGenerator(renderer),env=pm.fromScene(new RoomEnvironment(),0.04).texture;pm.dispose();
  scene.environment=env;scene.background=new THREE.Color(0x07080b);scene.fog=new THREE.Fog(0x07080b,9,22);
  const camera=new THREE.PerspectiveCamera(34,1,0.1,60);
  scene.add(new THREE.HemisphereLight(0xbfc8ff,0x15100c,0.35));
  const spot=(x,col,i)=>{const s=new THREE.SpotLight(col,i,18,0.42,0.55,1.2);s.position.set(x,7.5,4.5);s.target.position.set(x*0.4,0.8,0);s.castShadow=true;
    s.shadow.mapSize.set(1024,1024);s.shadow.bias=-0.0004;scene.add(s,s.target);return s};
  spot(0,0xfff2d8,160);spot(-3.5,0xd8e4ff,90);spot(3.5,0xffe0d0,90);
  const M=(c,r=0.5,m=0.2)=>{const x=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});own.push(x);return x};
  const G=g=>{own.push(g);return g};
  // floor + back wall with a red light band
  const floor=new THREE.Mesh(G(new THREE.CircleGeometry(14,64)),M(0x0c0d10,0.35,0.3));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
  const band=new THREE.Mesh(G(new THREE.PlaneGeometry(30,0.12)),new THREE.MeshBasicMaterial({color:0xe10600}));own.push(band.material);band.position.set(0,3.4,-4);scene.add(band);
  const wall=new THREE.Mesh(G(new THREE.PlaneGeometry(30,9)),M(0x101217,0.8,0));wall.position.set(0,4,-4.05);scene.add(wall);
  // numbered steps: P2 left, P1 centre, P3 right
  const STEP=[{x:0,h:1.05},{x:-1.62,h:0.7},{x:1.62,h:0.45}];
  function numTex(n){const c=document.createElement('canvas');c.width=256;c.height=256;const g=c.getContext('2d');
    g.fillStyle='#16181d';g.fillRect(0,0,256,256);g.fillStyle='#e10600';g.fillRect(0,236,256,20);
    g.fillStyle='#f4f4f4';g.font='italic 900 170px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(n,128,120);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;own.push(t);return t}
  const carbon=M(0x17191e,0.45,0.35),edge=M(0xe10600,0.4,0.1);
  STEP.forEach((s,i)=>{const b=new THREE.Mesh(G(new THREE.BoxGeometry(1.6,s.h,1.3)),[carbon,carbon,carbon,carbon,M(0xffffff,0.5,0.1),carbon]);
    b.material[4].map=numTex(i+1);b.position.set(s.x,s.h/2,0);b.castShadow=b.receiveShadow=true;scene.add(b);
    const e=new THREE.Mesh(G(new THREE.BoxGeometry(1.62,0.035,0.035)),edge);e.position.set(s.x,s.h,0.655);scene.add(e)});   // red lip on the front edge
  // drivers
  const figs=[];
  const SMILE=[{mouthSmileLeft:0.95,mouthSmileRight:0.95,jawOpen:0.28,cheekSquintLeft:0.5,cheekSquintRight:0.5,eyeSquintLeft:0.3,eyeSquintRight:0.3,browInnerUp:0.2},
    {mouthSmileLeft:0.55,mouthSmileRight:0.55,cheekSquintLeft:0.25,cheekSquintRight:0.25},{mouthSmileLeft:0.5,mouthSmileRight:0.5,cheekSquintLeft:0.2,cheekSquintRight:0.2}];
  entries.slice(0,3).forEach((c,i)=>loadDriverV2(own,{helmet:'none'}).catch(e=>{console.warn('podium v2, falling back',e);return loadFigure('assets/drivers/podium.glb',own)}).then(f=>{if(dead)return;f.setColours(c);f.setExpression&&f.setExpression(SMILE[i]);
    f.root.position.set(STEP[i].x,STEP[i].h+0.02,0.05);f.root.rotation.y=i===1?0.25:i===2?-0.25:0;
    f.root.traverse(o=>{if(o.isMesh)o.castShadow=true});scene.add(f.root);figs[i]=f}).catch(e=>console.warn('podium driver',e)));
  // confetti: gold / white / red flakes drifting down
  const N=700,pos=new Float32Array(N*3),col=new Float32Array(N*3),vel=new Float32Array(N),C=[[1,0.82,0.3],[1,1,1],[0.9,0.1,0.08],[1,0.7,0.2]];
  for(let i=0;i<N;i++){pos[i*3]=(Math.random()-0.5)*9;pos[i*3+1]=Math.random()*7;pos[i*3+2]=(Math.random()-0.5)*4;vel[i]=0.4+Math.random()*0.8;
    const k=C[i%C.length];col.set(k,i*3)}
  const cg=G(new THREE.BufferGeometry());cg.setAttribute('position',new THREE.BufferAttribute(pos,3));cg.setAttribute('color',new THREE.BufferAttribute(col,3));
  const cm=new THREE.PointsMaterial({size:0.05,vertexColors:true,transparent:true,opacity:0.95});own.push(cm);scene.add(new THREE.Points(cg,cm));
  let dead=false,raf=0,last=performance.now(),t=0;
  function size(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;
    const d=Math.max(10.5,10.5*1.6/camera.aspect);camera.position.set(0,2.4,d);camera.lookAt(0,1.25,0);camera.updateProjectionMatrix()}   // all three steps fit between the results panels
  const ro=new ResizeObserver(size);ro.observe(host);size();
  function frame(now){raf=requestAnimationFrame(frame);const dt=Math.min(0.05,(now-last)/1000);last=now;t+=dt;
    for(let i=0;i<N;i++){pos[i*3+1]-=vel[i]*dt;pos[i*3]+=Math.sin(t*1.7+i)*0.15*dt;if(pos[i*3+1]<0){pos[i*3+1]=7;pos[i*3]=(Math.random()-0.5)*9}}
    cg.attributes.position.needsUpdate=true;
    figs.forEach((f,i)=>{if(f&&i===0)f.root.rotation.y=Math.sin(t*0.6)*0.25});
    renderer.render(scene,camera)}
  raf=requestAnimationFrame(frame);
  return{dispose(){dead=true;cancelAnimationFrame(raf);ro.disconnect();own.forEach(o=>o.dispose&&o.dispose());env.dispose();
    renderer.dispose();renderer.forceContextLoss();canvas.remove()}};
}
