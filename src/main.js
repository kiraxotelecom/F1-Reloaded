// Boot + main loop. Physics runs at a fixed 120 Hz; rendering once per animation frame.
import{renderer,scene,hudCtx,view,renderFrame,resetCamera,applyEnv,setQuality}from'./render.js';
import{loadTrack,buildTrackMesh,unloadTrack}from'./track/track.js';
import{trackInfo}from'./data/tracks.js';
import{team}from'./data/teams.js';
import{makeTeamCar,fallbackCar}from'./cars.js';
import{cfg,saveCfg,race,resetRace,updateRace}from'./state.js';
import{readControls,askMotion}from'./input.js';
import{drawHud}from'./hud.js';
import{initSettings}from'./ui/settings.js';
import{initDebug}from'./debug.js';

const STEP=1/120,MAX_FRAME=0.1,$=id=>document.getElementById(id),msg=$('msg');
let paused=false,ready=false,autoShown=false,last=performance.now(),acc=0,meshes=[];

setQuality(cfg.quality);
const debugTick=initDebug(renderer);
const cycleCam=()=>{cfg.cam=(cfg.cam+1)%4;saveCfg()};
initSettings({onQuality:q=>setQuality(q),onOpen(){paused=true},onClose(){paused=false;last=performance.now()},onTrack:switchTrack,
  onTeam(){const p=race.player;if(p){const T=team(cfg.team);Object.assign(p,{team:T.id,pw:T.pw,gr:T.gr});buildMeshes()}}});
$('K').addEventListener('pointerdown',e=>{e.preventDefault();cycleCam()});
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k==='c')cycleCam();if(k==='r'&&ready)newRace()});
$('gl').addEventListener('pointerdown',()=>{if(race.state==='end')newRace()});
// Android: go fullscreen and lock to landscape (iPhone Safari can't; the CSS rotation covers it)
function goLandscape(){const d=document.documentElement;try{const p=d.requestFullscreen?d.requestFullscreen({navigationUI:'hide'}):null;
  if(p&&p.then)p.then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape')).catch(()=>{})}catch(e){}}
msg.addEventListener('pointerdown',async()=>{if(!ready)return;goLandscape();if(cfg.steer==='tilt')await askMotion();msg.style.display='none';newRace()});

function setMeshes(list){meshes.forEach(m=>scene.remove(m));meshes=list;meshes.forEach(m=>scene.add(m))}
// one model per car (team model cached per file; your car uses the detailed _hi version)
async function buildMeshes(){
  const gen=race.gen,cars=race.cars;
  const list=await Promise.all(cars.map(c=>makeTeamCar(c.team,{hi:!c.ai,helmet:c.helmet,arms:!c.ai})
    .catch(e=>{console.error(e);return fallbackCar(c.ai?0xe82536:0xf2e91a)})));
  if(race.gen===gen&&race.cars===cars)setMeshes(list);
}
function newRace(){resetRace();buildMeshes()}

function frame(now){
  const dt=Math.min(MAX_FRAME,(now-last)/1000);last=now;
  if(!paused){acc+=dt;const ctl=readControls();while(acc>=STEP){updateRace(STEP,ctl);acc-=STEP}}
  if(trackGroup){const L=trackGroup.userData.line;L.full.visible=cfg.line==='full';L.corners.visible=cfg.line==='corners'}
  if(race.autoBrake!==autoShown){autoShown=race.autoBrake;$('B').classList.toggle('auto',autoShown)}
  renderFrame(race.cars,meshes,cfg.cam,race.player,cfg.ckh);
  drawHud(hudCtx,view,race);
  debugTick();
  requestAnimationFrame(frame);
}

// load a circuit, dispose the previous one, put the cars on its grid
let trackGroup=null;
async function switchTrack(id){
  let t;try{t=await loadTrack(id)}catch(e){console.error(e);alert('Could not load that track – staying on '+(race.track?race.track.name:'the current one'));return}
  const g=await buildTrackMesh(t,scene);unloadTrack(trackGroup,scene);trackGroup=g;applyEnv(t.info.env);
  const waiting=msg.style.display!=='none';
  resetRace(t);resetCamera();acc=0;buildMeshes();
  if(waiting)race.state='idle'; // cars sit on the grid behind the start screen
}

const want=new URLSearchParams(location.search).get('track');
if(want&&trackInfo(want)&&!trackInfo(want).soon){cfg.track=want;saveCfg()}
if(!trackInfo(cfg.track)||trackInfo(cfg.track).soon)cfg.track='suzuka';
await switchTrack(cfg.track);
requestAnimationFrame(frame);

$('load').innerHTML='<b>Tap to start</b>';ready=true;
