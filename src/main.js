// Boot + main loop. Physics runs at a fixed 120 Hz; rendering once per animation frame.
import{renderer,scene,hudCtx,view,renderFrame}from'./render.js';
import{loadTrack,buildTrackMesh}from'./track/track.js';
import{loadCarModel,makeCar,fallbackCar}from'./cars.js';
import{cfg,saveCfg,race,resetRace,updateRace}from'./state.js';
import{readControls,askMotion}from'./input.js';
import{drawHud}from'./hud.js';
import{initSettings}from'./ui/settings.js';
import{initDebug}from'./debug.js';

const STEP=1/120,MAX_FRAME=0.1,$=id=>document.getElementById(id),msg=$('msg');
let paused=false,ready=false,last=performance.now(),acc=0,meshes=[];

const debugTick=initDebug(renderer);
const cycleCam=()=>{cfg.cam=(cfg.cam+1)%3;saveCfg()};
initSettings({onOpen(){paused=true},onClose(){paused=false;last=performance.now()}});
$('K').addEventListener('pointerdown',e=>{e.preventDefault();cycleCam()});
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k==='c')cycleCam();if(k==='r'&&ready)resetRace()});
$('gl').addEventListener('pointerdown',()=>{if(race.state==='end')resetRace()});
msg.addEventListener('pointerdown',async()=>{if(!ready)return;if(cfg.steer==='tilt')await askMotion();msg.style.display='none';resetRace()});

function setMeshes(list){meshes.forEach(m=>scene.remove(m));meshes=list;meshes.forEach(m=>scene.add(m))}

function frame(now){
  const dt=Math.min(MAX_FRAME,(now-last)/1000);last=now;
  if(!paused){acc+=dt;const ctl=readControls();while(acc>=STEP){updateRace(STEP,ctl);acc-=STEP}}
  renderFrame(race.cars,meshes,cfg.cam);
  drawHud(hudCtx,view,race);
  debugTick();
  requestAnimationFrame(frame);
}

const track=await loadTrack('test');
buildTrackMesh(track,scene);
setMeshes([fallbackCar(0xf2e91a),fallbackCar(0xe82536)]);
resetRace(track);race.state='idle'; // cars sit on the grid behind the start screen
requestAnimationFrame(frame);

loadCarModel('assets/rb22.glb').then(base=>{setMeshes([makeCar(base,null),makeCar(base,0xff9a3c)]);$('load').innerHTML='<b>Tap to start</b>'},
  e=>{console.error(e);$('load').innerHTML='<b>Tap to start</b> (simple car – model failed to load)'})
  .finally(()=>{ready=true});
