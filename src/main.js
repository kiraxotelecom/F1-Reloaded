// Boot + main loop. Physics runs at a fixed 120 Hz; rendering once per animation frame.
import{renderer,scene,camera,hudCtx,view,renderFrame,resetCamera,applyEnv,setQuality,quality,prepareRace}from'./render.js';
import{loadTrack,buildTrackMesh,unloadTrack}from'./track/track.js';
import{trackInfo}from'./data/tracks.js';
import{makeTeamCar,fallbackCar,upgradeCar}from'./cars.js';
import{team}from'./data/teams.js';
import{rollTod,rollWeather,rollDriver,cfg,saveCfg,race,resetRace,updateRace}from'./state.js';
import{keepPose,blendPose}from'./pose.js';
import{readControls,askMotion,readPad,pad,isBound}from'./input.js';
import{drawHud}from'./hud.js';
import{initSettings}from'./ui/settings.js';
import{initMenu}from'./ui/menu.js';
import{pitCam}from'./pitcam.js';
import{showResults,hideResults}from'./ui/results.js';
import{openLoading,loadingRace,stepLoading,closeLoading}from'./ui/loading.js';
import{initDebug}from'./debug.js';
import{updateVoice}from'./voice.js';
import{updateSfx}from'./sfx.js';
import{updateFeel}from'./feel.js';
import{pickCompound}from'./pit.js';
import{visWet}from'./conditions.js';
import{updateMusic,unlockMusic}from'./music.js';

const STEP=1/120,MAX_FRAME=0.1,$=id=>document.getElementById(id);
let resetting=false,paused=false,inMenu=true,endShown=false,autoShown=false,last=performance.now(),acc=0,meshes=[];

setQuality(cfg.quality);
const debugTick=initDebug(renderer);
const cycleCam=()=>{if(race.form||pitCam.next(race.player))return;cfg.cam=(cfg.cam+1)%4;saveCfg()};   // gameplay cameras 0-3; the wheel cam (4) is kept for replays / TV mode
const settings=initSettings({onQuality:q=>setQuality(q),onOpen(){paused=true},onClose(){paused=false;last=performance.now()},onQuit:toMenu,onRestart:()=>newRace()});
const menu=initMenu({onStart:startRace,onSettings:()=>settings.open(false)});
$('K').addEventListener('pointerdown',e=>{e.preventDefault();cycleCam()});
// call / cancel a pit stop, and choose its tyres (until the car stops in its box); keyboard and controller
function toggleBox(){const p=race.player;if(race.state!=='race'||!p||p.pit||p.done||p.dnf)return;p.boxReq=!p.boxReq;p.boxReqT=performance.now();p.nextComp=p.boxReq?pickCompound(race,p):null}
const TY5=['soft','mid','hard','inter','wet'],choosing=p=>p&&(p.boxReq||(p.pit&&p.pit.phase==='in'));
addEventListener('keydown',()=>document.body.classList.remove('pad'));
addEventListener('keydown',e=>{if(inMenu||resetting||e.target.tagName==='INPUT'||window.bindCapture)return;
  if(endShown){if(e.key==='Enter')newRace();else if(e.key==='Escape')toMenu();return}   // results: Enter = race again, Esc = main menu
  if($('set').style.display==='block'){if(isBound('pause',e.key)&&!e.defaultPrevented)$('close').click();return}   // paused: only "pause" resumes
  if(race.form&&!e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();skipForm();return}   // formation lap: straight to the start lights
  if(isBound('cam',e.key))cycleCam();if(isBound('restart',e.key))newRace();
  // tyre choice for the stop: 1 soft, 2 medium, 3 hard, 4 inter, 5 wet (until the car stops in its box)
  {const p=race.player,n=['1','2','3','4','5'].indexOf(e.key);if(n>=0&&choosing(p))p.nextComp=TY5[n]}
  if(isBound('box',e.key))toggleBox();
  if(isBound('pause',e.key)&&!e.defaultPrevented)settings.open(true)});   // keys from cfg.binds (Settings > Controls)
const skipForm=()=>{if(race.form&&!paused)race.form.skip=true};
addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#h-skip'))skipForm()});
$('again').addEventListener('click',newRace);$('tomenu').addEventListener('click',toMenu);
// Android: go fullscreen and lock to landscape (iPhone Safari can't; the CSS rotation covers it)
function goLandscape(){const d=document.documentElement;try{const p=d.requestFullscreen?d.requestFullscreen({navigationUI:'hide'}):null;
  if(p&&p.then)p.then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape')).catch(()=>{})}catch(e){}}

function setMeshes(list){meshes.forEach(m=>scene.remove(m));meshes=list;meshes.forEach(m=>scene.add(m))}
// one model per car (team model cached per file; your car uses the detailed _hi version)
async function buildMeshes(onStep){
  const gen=race.gen,cars=race.cars;
  const list=await Promise.all(cars.map(c=>makeTeamCar(c.team,{hi:!c.ai,helmet:c.helmet,suit:c.suit,arms:!c.ai,code:c.code})
    .catch(e=>{console.error(e);return fallbackCar(c.ai?0xe82536:0xf2e91a)})));
  if(race.gen===gen&&race.cars===cars)setMeshes(list);else return;
  // then every AI car's full-detail model for close range, behind the loading screen (on Low, which never shows it, in the background)
  const up=upgradeAll(gen,cars,list,onStep);if(!onStep||quality.lodHi>0)await up;
}
async function upgradeAll(gen,cars,list,onStep){let left=cars.length;
  for(let k=0;k<cars.length;k++){if(!cars[k].ai||!list[k].userData.nodes)continue;if(race.gen!==gen)return;
    await upgradeCar(list[k],cars[k].team,{helmet:cars[k].helmet,suit:team(cars[k].team).color,code:cars[k].code}).catch(e=>console.warn('car upgrade',e));if(onStep){onStep(1-(--left)/cars.length);await new Promise(r=>setTimeout(r,0))}}
}
// everything is made ready before the grid is shown (no freezes in the start); say(k): progress 0-1
async function readyRace(say){
  await buildMeshes(k=>{if(quality.lodHi>0)say(.1+.4*k)});
  {const Z=trackGroup.userData.realism;if(Z&&Z.update)for(let i=0;i<48;i++)Z.update(race)}   // the grass round the grid and the first TV cameras
  try{await prepareRace(race.cars,meshes,race.player,cfg.ckh,k=>say(.5+.5*k),Object.values(trackGroup.userData.line).filter(o=>o&&o.isObject3D))}catch(e){console.warn('prepare',e)}
}
// pictures used by a set of cars; the last race's own ones are freed once the new cars stand on the grid
function carTex(list){const t=new Set();for(const m of list)m.traverse(o=>{if(o.material)for(const mt of[].concat(o.material))for(const k in mt)if(mt[k]&&mt[k].isTexture)t.add(mt[k])});return t}
// race again: the new cars are built behind a short loading screen
async function newRace(){
  if(resetting||inMenu)return;resetting=true;
  const old=carTex(meshes);
  try{await openLoading(race.track.info,true);resetRace(race.track,true);loadingRace();endShown=false;endAt=0;hideResults();$('end').classList.remove('on');await new Promise(r=>setTimeout(r,40));
    await readyRace(stepLoading);
    const now=carTex(meshes);for(const t of old)if(!now.has(t)&&t!==scene.environment)t.dispose()}
  finally{closeLoading();resetting=false;acc=0;last=performance.now()}
}

// menu -> race: called from the track screen's START (a tap, so fullscreen and the iOS motion prompt are allowed)
async function startRace(id){
  goLandscape();const motion=cfg.steer==='tilt'?askMotion():null;
  rollTod(trackInfo(id));rollWeather();await openLoading(trackInfo(id));
  try{if(!await switchTrack(id))return;stepLoading(.1);await readyRace(stepLoading);await motion;menu.close()}finally{closeLoading()}
  inMenu=false;paused=false;acc=0;last=performance.now();
}
// race -> menu: free the circuit and the cars
function toMenu(){
  if(resetting)return;
  inMenu=true;hideResults();setMeshes([]);unloadTrack(trackGroup,scene);trackGroup=null;race.gen++;
  Object.assign(race,{state:'idle',cars:[],player:null});drawHud(hudCtx,view,race);
  $('end').classList.remove('on');endShown=false;menu.open('main');
}

let endAt=0,padCam=false,padStart=false,padRestart=false,padBox=false,padA=true,padB=true,padUp=false,padDn=false,musicT=performance.now();
function frame(now){
  requestAnimationFrame(frame);
  // music: menus and results; quieter under the race when switched on in Settings
  updateMusic(inMenu||endShown||!!cfg.musicRace,inMenu||endShown?1:0.45,Math.min(0.1,(now-musicT)/1000));musicT=now;
  if(inMenu)readPad();   // keeps the held state, so a button held through START doesn't act in the race
  if(pad.btn.some(Boolean)){document.body.classList.add('pad');unlockMusic()}
  // gamepad in race: Y = camera, X = box (d-pad up / down picks the tyres), Start = pause (settings); steering / throttle / brake come through readControls
  if(!inMenu&&!resetting&&!window.bindCapture){readPad();const bA=!!pad.btn[0],bB=!!pad.btn[1],up=!!pad.btn[12],dn=!!pad.btn[13],free=i=>!Object.values(cfg.binds.pad).includes(i);
    if(endShown){if(up||dn)$('r-list').scrollTop+=dn?6:-6,$('r-stats').scrollTop+=dn?6:-6;if(bA&&!padA)newRace();else if(bB&&!padB)toMenu()}else if(race.form&&!paused&&bA&&!padA)skipForm();padA=bA;padB=bB;   // results: A = race again, B = main menu, d-pad scrolls the order
    if(!endShown&&pad.cam&&!padCam&&!paused)cycleCam();if(pad.restart&&!padRestart&&!paused)newRace();
    if(!endShown&&!paused){if(pad.box&&!padBox)toggleBox();
      const p=race.player,k=(dn&&!padDn&&free(13)?1:0)-(up&&!padUp&&free(12)?1:0);if(k&&choosing(p))p.nextComp=TY5[(Math.max(0,TY5.indexOf(p.nextComp||pickCompound(race,p)))+k+5)%5]}
    padUp=up;padDn=dn;
    if(pad.start&&!padStart){if($('set').style.display==='block')$('close').click();else settings.open(true)}}
  padCam=pad.cam;padBox=pad.box;padStart=pad.start;padRestart=pad.restart;
  if(inMenu)return;
  if(resetting){updateVoice(race,0,true);updateSfx(race,0,camera,true);last=now;return}   // silent behind the loading screen
  const dt=Math.min(MAX_FRAME,(now-last)/1000);last=now;
  const show=race.track&&race.track.info.env.fireworks?6500:2600,covered=endShown&&now-endAt>show+1000;   // the results cover the whole screen once faded in: the race behind them stops running and drawing
  if(!paused&&!covered){acc+=dt;const ctl=readControls();while(acc>=STEP){if(acc<2*STEP)keepPose(race.cars,race.sc);updateRace(STEP,ctl);acc-=STEP}}
  // racing line: only once the race is on (no line on the grid)
  if(trackGroup){const L=trackGroup.userData.line;const lv=race.state==='race';L.full.visible=lv&&cfg.line==='full';L.corners.visible=lv&&cfg.line==='corners';L.update&&L.update(race.player,race.cars);const RZ=trackGroup.userData.realism;RZ&&RZ.update&&RZ.update(race);
    if(RZ&&race.wx){const W=race.wx;RZ.setWetness(visWet(W.wet),W.wet>0?1-visWet(W.line)/visWet(W.wet):0)}}
  if(race.autoBrake!==autoShown){autoShown=race.autoBrake;$('B').classList.toggle('auto',autoShown)}
  // finish: 2.6 s of chequered flag (HUD) before the results screen
  if(race.state==='end'){if(!endAt)endAt=now}else endAt=0;
  const wantEnd=race.state==='end'&&now-endAt>show;   // longer under fireworks
  if(wantEnd!==endShown){endShown=wantEnd;if(endShown)showResults(race);else hideResults();$('end').classList.toggle('on',endShown)}
  updateVoice(race,dt,paused||endShown);updateSfx(race,dt,camera,paused||endShown);updateFeel(race,now,paused||endShown);
  if(!covered){const back=blendPose(race.cars,acc/STEP,race.sc);renderFrame(race.cars,meshes,cfg.cam,race.player,cfg.ckh);back();drawHud(hudCtx,view,race)}
  debugTick();
}

// load a circuit, dispose the previous one, put the cars on its grid
let trackGroup=null;
async function switchTrack(id){
  let t;try{t=await loadTrack(id)}catch(e){console.error(e);alert('Could not load that track');return false}
  resetRace(t);loadingRace();stepLoading(.02);await new Promise(r=>setTimeout(r,60));
  const g=await buildTrackMesh(t,scene,k=>stepLoading(.02+.08*k));unloadTrack(trackGroup,scene);trackGroup=g;applyEnv(t.info.env);resetCamera();acc=0;
  return true;
}

const want=new URLSearchParams(location.search).get('track');
if(want&&trackInfo(want)&&!trackInfo(want).soon){cfg.track=want;saveCfg()}
if(!trackInfo(cfg.track)||trackInfo(cfg.track).soon)cfg.track='monza';
rollDriver();menu.open('main');
requestAnimationFrame(frame);
