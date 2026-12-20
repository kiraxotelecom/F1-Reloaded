// Steering-wheel display for the player's car (own layout): rev lights, gear, speed, RPM, lap / position, last lap vs best, overtake / tow.
// No gearbox is simulated: gear and revs are derived from speed (8 gears) so the display reacts like a real one.
// A canvas texture on a small plane on the wheel's driver-facing side; it lives on the steering pivot, so it turns with the wheel.
import * as THREE from 'three';
import{race,position}from'./state.js';

const W=320,H=180,GEARS=[0,85,120,155,190,225,260,295,1e9];  // km/h at which each gear starts
const gearOf=k=>{let g=1;while(g<8&&k>=GEARS[g])g++;return g};
// shared with the HUD: gear, rev fraction (0..1) and rpm from speed
export function gearInfo(kmh){const gear=kmh<2?'N':gearOf(kmh),lo=GEARS[gear==='N'?1:gear-1]||0,hi=Math.min(GEARS[gear==='N'?1:gear],340);
  const frac=gear==='N'?0.08:Math.max(0,Math.min(1,0.45+0.55*(kmh-lo)/Math.max(1,hi-lo)));return{gear,frac,rpm:Math.round((4000+frac*8500)/50)*50}}
const LED=['#2bd14a','#2bd14a','#2bd14a','#2bd14a','#2bd14a','#ff2d2d','#ff2d2d','#ff2d2d','#ff2d2d','#ff2d2d','#3d7bff','#3d7bff','#3d7bff','#3d7bff','#3d7bff'];

// wheelBox: Box3 of the wheel in the pivot's local space (centre at 0)
export function makeDash(pivot,wheelBox,screen=null){
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  let w,h,x,y;
  if(screen){ // fit inside the car's own LCD (keeps the 16:9 layout, centred on the screen)
    const sw=screen.max.z-screen.min.z,sh=screen.max.y-screen.min.y;w=Math.min(sw,sh*W/H)*0.96;h=w*H/W;
    x=screen.min.x-0.002;y=(screen.max.y+screen.min.y)/2}
  else{w=Math.min(0.11,(wheelBox.max.z-wheelBox.min.z)*0.42);h=w*H/W;x=wheelBox.min.x-0.004;y=wheelBox.min.y+(wheelBox.max.y-wheelBox.min.y)*0.68}   // upper part, where wheel screens sit
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
  mesh.rotation.y=-Math.PI/2;                                   // plane faces -x: towards the driver
  mesh.position.set(x,y,screen?(screen.max.z+screen.min.z)/2:0);
  pivot.add(mesh);
  return{mesh,cv,g:cv.getContext('2d'),tex,last:0};
}

export function updateDash(d,c,now){
  if(now-d.last<50)return;d.last=now;                            // 20 Hz is plenty for a display
  const g=d.g,kmh=Math.round(Math.hypot(c.vx,c.vy)*3.6),gear=kmh<2?'N':gearOf(kmh);
  const lo=GEARS[gear==='N'?1:gear-1]||0,hi=Math.min(GEARS[gear==='N'?1:gear],340),frac=gear==='N'?0.08:Math.max(0,Math.min(1,0.45+0.55*(kmh-lo)/Math.max(1,hi-lo)));
  const rpm=Math.round((4000+frac*8500)/50)*50;
  g.fillStyle='#05070a';g.fillRect(0,0,W,H);
  // rev lights
  const lit=Math.round(frac*LED.length),flash=frac>0.97&&(now/90|0)%2;
  for(let i=0;i<LED.length;i++){const x=18+i*19;g.fillStyle=i<lit?(flash?'#3d7bff':LED[i]):'#1a1e25';g.beginPath();g.arc(x+6,14,6.5,0,7);g.fill()}
  // panels
  g.strokeStyle='#ffffff26';g.lineWidth=2;g.strokeRect(6,30,W-12,H-36);
  g.textAlign='center';g.textBaseline='middle';
  g.fillStyle='#fff';g.font='900 92px Arial,sans-serif';g.fillText(gear,W/2,98);
  g.font='800 34px Arial,sans-serif';g.fillText(kmh,58,78);g.fillText(rpm,W-62,78);
  g.fillStyle='#8a93a3';g.font='700 13px Arial,sans-serif';g.fillText('KPH',58,52);g.fillText('RPM',W-62,52);
  // lap / position / delta
  const R=race,lap=Math.min((c.lap||0)+1,R.laps),pos=R.cars.length?position(c):1;
  g.fillStyle='#8a93a3';g.fillText('LAP',58,118);g.fillText('POS',W-62,118);
  g.fillStyle='#fff';g.font='800 22px Arial,sans-serif';g.fillText(lap+'/'+R.laps,58,140);g.fillText('P'+pos,W-62,140);
  // last lap vs best: green when it was the best, yellow otherwise
  const last=c.laps&&c.laps.length?c.laps[c.laps.length-1]:null;
  if(last!=null){const dl=last-c.best;g.font='800 16px Arial,sans-serif';g.fillStyle=dl<=1e-6?'#2bd14a':'#f2c21a';
    g.fillText(dl<=1e-6?'BEST LAP':'+'+dl.toFixed(3),W/2,30)}
  // status strip: overtake / tow / auto-brake
  const st=c.boost?[c.boostMode==='ot'?'OVERTAKE':'BOOST',c.boostMode==='ot'?'#c56bff':'#38d7ff']:c.tow?['TOW','#9ab']:R.autoBrake?['BRAKE ASSIST','#ff2d2d']:c.off?['TRACK LIMITS','#f2c21a']:null;
  g.fillStyle=st?st[1]:'#1a1e25';g.fillRect(W/2-62,146,124,22);
  g.fillStyle=st?'#05070a':'#3a414d';g.font='800 13px Arial,sans-serif';g.fillText(st?st[0]:'ERS',W/2,157);
  d.tex.needsUpdate=true;
}
