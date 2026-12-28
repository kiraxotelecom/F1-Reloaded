// Boot + main loop. Physics runs at a fixed 120 Hz; rendering once per animation frame.
import{paintSound}from'./ui/sound.js';
import{renderer,scene,camera,hudCtx,view,renderFrame,resetCamera,applyEnv,setQuality,quality,prepareRace}from'./render.js';
import{loadTrack,buildTrackMesh,unloadTrack}from'./track/track.js';
import{trackInfo,tod}from'./data/tracks.js';
import{makeTeamCar,fallbackCar,upgradeCar}from'./cars.js';
import{team}from'./data/teams.js';
import{rollTod,rollWeather,rollDriver,holdCfg,cfg,saveCfg,race,resetRace,updateRace}from'./state.js';
import{keepPose,blendPose}from'./pose.js';
import{readControls,askMotion,readPad,pad,padDir,DIR,isBound}from'./input.js';
import{drawHud}from'./hud.js';
import{initSettings}from'./ui/settings.js';
import{initMenu}from'./ui/menu.js';
import{pitCam}from'./pitcam.js';
import{prepResults,showResults,hideResults,skipPodium,toggleOrder}from'./ui/results.js';
import{readyPodium}from'./ui/podready.js';
import{openLoading,loadingRace,stepLoading,closeLoading}from'./ui/loading.js';
import{initDebug}from'./debug.js';
import{updateVoice,askRadio}from'./voice.js';
import{updateSfx}from'./sfx.js';
import{updateFeel}from'./feel.js';
import{pickCompound}from'./pit.js';
import{visWet}from'./conditions.js';
import{updateMusic,unlockMusic}from'./music.js';
import{playIntro,introOn}from'./ui/intro.js';
import * as GP from'./weekend.js';
import{gpo,setHandlers,overlayFrame,overlayMove,overlayOk,overlayFocus,overlayTab,openGrid,closeOverlay,radioPad}from'./ui/weekend.js';
import{focusables,pick}from'./ui/nav.js';
import{settle,toGarage}from'./session.js';
import{showResume}from'./ui/resume.js';
import{isOffline,hasTrack,keepRace}from'./offline.js';

const STEP=1/120,MAX_FRAME=0.1,$=id=>document.getElementById(id);
let resetting=false,paused=false,inMenu=true,endShown=false,autoShown=false,last=performance.now(),acc=0,meshes=[];

setQuality(cfg.quality);
const debugTick=initDebug(renderer);
const cycleCam=()=>{if(race.form||pitCam.next(race.player))return;cfg.cam=(cfg.cam+1)%4;saveCfg()};   // gameplay cameras 0-3; the wheel cam (4) is kept for replays / TV mode
// back from a pause: the race stands still for three more seconds. Not in the garage, on the grid, on the formation lap or once the player is out
let hold=0,holdGen=0;
const onTrack=()=>{const p=race.player;return!inMenu&&!resetting&&!endShown&&!gpo.on&&!race.form&&race.state==='race'&&!!p&&!p.dnf&&!p.done&&!(p.pit&&p.pit.phase==='garage')},endHold=()=>{hold=0;showResume(0)};
function stepHold(dt){hold-=dt;if(hold>0&&race.gen===holdGen&&onTrack())return showResume(Math.ceil(hold));endHold();paused=gpo.on==='grid'}
const settings=initSettings({onQuality:q=>setQuality(q),onOpen(){paused=true;endHold()},onClose(){paused=gpo.on==='grid';if(gpo.on)overlayFocus();last=performance.now();if(onTrack()){paused=true;hold=3;holdGen=race.gen}},onQuit:()=>quitRace(),onRestart:()=>race.sess?backToGarage():newRace()});
const menu=initMenu({onStart:startRace,onSettings:()=>settings.open(false),onSession:startSession,onSkip:skipSession,onLeaveWeekend:()=>freeTrack()});
setHandlers({end:endSession,start:()=>{closeOverlay();$('game').focus&&document.activeElement.blur();paused=false;last=performance.now()},quit:()=>quitRace(),grid:()=>race.sess&&race.sess.free?toFormation():toGrid()});
$('K').addEventListener('pointerdown',e=>{e.preventDefault();cycleCam()});$('V').addEventListener('pointerdown',e=>{e.preventDefault();if(!inMenu&&!resetting&&!paused&&!endShown&&!gpo.on)askRadio(race)});
// call / cancel a pit stop, and choose its tyres (until the car stops in its box); keyboard and controller
function toggleBox(){const p=race.player;if(race.state!=='race'||!p||p.pit||p.done||p.dnf)return;p.boxReq=!p.boxReq;p.boxReqT=performance.now();p.nextComp=p.boxReq&&!race.sess?pickCompound(race,p):null}
const TY5=['soft','mid','hard','inter','wet'],choosing=p=>p&&!race.sess&&(p.boxReq||(p.pit&&p.pit.phase==='in'));
const nextTyre=k=>{const p=race.player;if(choosing(p))p.nextComp=TY5[(Math.max(0,TY5.indexOf(p.nextComp||pickCompound(race,p)))+k+5)%5]};
addEventListener('keydown',()=>document.body.classList.remove('pad'));
addEventListener('keydown',e=>{if(inMenu||resetting||e.target.tagName==='INPUT'&&!(gpo.on&&e.target.type==='range')||window.bindCapture)return;
  if(endShown){const D={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(D){endMove(...D);return}if(e.key==='Enter'){if(skipPodium())e.preventDefault();else if(!$('end').contains(document.activeElement))again()}else if(e.key==='Escape')leaveEnd();else if(e.key.toLowerCase()==='t'&&!e.repeat)toggleOrder();return}   // results: Enter = the result, then race again, Esc = main menu, T = the running order
  if($('set').style.display==='block'){if(isBound('pause',e.key)&&!e.defaultPrevented)$('close').click();return}   // paused: only "pause" resumes
  if(gpo.on){const D={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(D){e.preventDefault();overlayMove(...D);return}   // the garage panel and the starting grid
    if(gpo.on==='garage'&&/^[qe]$/i.test(e.key)){overlayTab(e.key.toLowerCase()==='q'?-1:1);return}
    if(e.key==='Enter'&&document.activeElement&&document.activeElement.closest('#gpo button'))return;if(e.key==='Enter'||e.key===' '){e.preventDefault();overlayOk();return}if(gpo.on==='grid'&&isBound('pause',e.key)){if(!e.defaultPrevented)openPause();return}}
  if(race.form&&!e.repeat&&(e.key==='Enter'||e.key===' ')){e.preventDefault();skipForm();return}   // formation lap: straight to the start lights
  if(isBound('cam',e.key))cycleCam();if(isBound('restart',e.key)&&!race.wk&&!race.sess)newRace();
  // tyre choice for the stop: 1 soft, 2 medium, 3 hard, 4 inter, 5 wet (until the car stops in its box)
  {const p=race.player,n=['1','2','3','4','5'].indexOf(e.key);if(n>=0&&choosing(p))p.nextComp=TY5[n];else if(isBound('tyreL',e.key))nextTyre(-1);else if(isBound('tyreR',e.key))nextTyre(1)}
  if(isBound('box',e.key))toggleBox();if(isBound('radio',e.key)&&!e.repeat&&!paused&&gpo.on!=='grid')askRadio(race);
  if(isBound('pause',e.key)&&!e.defaultPrevented)settings.open(true)});   // keys from cfg.binds (Settings > Controls)
// the pause panel; on the starting grid the race stays stopped behind it
const openPause=()=>settings.open(true,gpo.on==='grid');
// results: between the buttons
function endMove(dx,dy){const b=pick(focusables($('end')),$('end').contains(document.activeElement)?document.activeElement:$('again'),dx,dy);b&&b.focus({preventScroll:true})}
const skipForm=()=>{if(race.form&&!paused)race.form.skip=true};
addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#h-skip'))skipForm()});
const again=()=>race.wk&&GP.weekend()?finishRaceDay():newRace(),leaveEnd=()=>race.wk&&GP.weekend()?finishRaceDay():toMenu();
$('end').addEventListener('click',e=>{const b=e.target.closest('button');if(b)({again,tomenu:leaveEnd,'r-skip':skipPodium,'r-ord':toggleOrder})[b.id]?.()});
// Android: go fullscreen and lock to landscape (iPhone Safari can't; the CSS rotation covers it)
function goLandscape(){const d=document.documentElement;try{const p=d.requestFullscreen?d.requestFullscreen({navigationUI:'hide'}):null;
  if(p&&p.then)p.then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape')).catch(()=>{})}catch(e){}}

function setMeshes(list){meshes.forEach(m=>scene.remove(m));meshes=list;meshes.forEach(m=>scene.add(m))}
// one model per car (team model cached per file; your car uses the detailed _hi version)
async function buildMeshes(onStep){
  const gen=race.gen,cars=race.cars;
  const list=await Promise.all(cars.map(c=>makeTeamCar(c.team,{hi:!c.ai,helmet:c.helmet,suit:c.suit,arms:!c.ai,code:c.code})
    .catch(e=>{if(c.ai)throw e;return makeTeamCar(c.team,{helmet:c.helmet,suit:c.suit,arms:true,code:c.code})})   // the detailed model is not there (no internet): the plain one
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
  try{await openLoading(race.track.info,true);resetRace(race.track,true,race.wk);loadingRace();endShown=false;endAt=0;hideResults();$('end').classList.remove('on');await new Promise(r=>setTimeout(r,40));
    await readyRace(stepLoading);
    const now=carTex(meshes);for(const t of old)if(!now.has(t)&&t!==scene.environment)t.dispose()}
  finally{closeLoading();resetting=false;acc=0;last=performance.now()}
}

// ---- a Grand Prix weekend (weekend.js: the rules, ui/weekend.js: the screens) ----
let loaded='';   // the circuit and time of day on the scene: kept between two sessions with the same ones
function freeTrack(){if(trackGroup)unloadTrack(trackGroup,scene);trackGroup=null;loaded='';GP.release()}
async function startSession(){
  const W=GP.weekend(),s=GP.current();if(!s||resetting)return;goLandscape();const motion=cfg.steer==='tilt'?askMotion():null,info=trackInfo(W.track);
  GP.applyCfg(s);const opt=s.type==='race'?GP.prepOptions(s):GP.raceOptions(s),key=W.track+tod.v,old=carTex(meshes);
  await openLoading(info,false,{kick:GP.gpName(),name:s.name,day:s.day,type:s.type,cut:s.cut,min:s.type==='race'?0:GP.minutes(s)});
  try{if(trackGroup&&loaded===key){resetRace(race.track,true,opt);loadingRace();resetCamera();await new Promise(r=>setTimeout(r,40))}else if(!await switchTrack(W.track,opt)){GP.release();return}
    stepLoading(.1);await readyRace(stepLoading);const now=carTex(meshes);for(const t of old)if(!now.has(t)&&t!==scene.environment)t.dispose();await motion;menu.close();
    endShown=false;endAt=0;inMenu=false;paused=false;acc=0;overT=0}
  finally{closeLoading()}
  last=performance.now()}
// race day: from the garage to the grid. The cars and the circuit are there already
function toGrid(){if(resetting||!race.sess||race.sess.type!=='prep')return;closeOverlay();resetRace(race.track,false,GP.raceOptions(GP.current()));resetCamera();endShown=false;endAt=0;acc=0;paused=true;openGrid();last=performance.now()}
// back to the weekend's timetable; the circuit stays loaded for the next session
function toWeekend(id){closeOverlay();hideResults();$('end').classList.remove('on');endShown=false;endAt=0;inMenu=true;setMeshes([]);race.gen++;Object.assign(race,{state:'idle',cars:[],player:null,sess:null,wk:null,form:null});drawHud(hudCtx,view,race);GP.release();menu.open(id?'gpr':'gp',id)}
const quitSession=()=>{if(!resetting)toWeekend()},quitRace=()=>race.wk&&GP.weekend()?quitSession():toMenu();
// Race now: out of the garage and straight into the formation lap. Same cars, places and weather, with the setup and tyres chosen there
function toFormation(){if(resetting||!race.sess||!race.sess.free)return;const p=race.player,w={free:true,order:race.cars.map(c=>c.code),tyre:p.comp,wx:race.sess.wx};
  closeOverlay();resetRace(race.track,false,w);resetCamera();endShown=false;endAt=0;acc=0;paused=false;last=performance.now()}
// the player wants to go on: the others finish the session on paper
function endSession(){if(race.sess&&!race.sess.over)settle(race)}
function backToGarage(){const p=race.player;if(race.sess&&p&&!(p.pit&&p.pit.phase==='garage'))toGarage(p,race)}
function closeSession(){const s=GP.finishSession(race);if(race.player.q.best)GP.noteBest(race.track.info.id,race.player.q.best);GP.simulateOthers(race.track);toWeekend(s.id)}
function finishRaceDay(){const s=GP.finishRace(race);toWeekend(s.id)}
async function skipSession(){const W=GP.weekend(),t=race.track&&race.track.info.id===W.track&&trackGroup?race.track:await loadTrack(W.track);const s=GP.simulate(t);GP.simulateOthers(t);menu.open('gpr',s.id)}

// menu -> race: called from the track screen's START (a tap, so fullscreen and the iOS motion prompt are allowed)
// lucky (Race now): any circuit, weather and time of day; the player's own choices for those stay as they were
async function startRace(id,lucky=false){
  goLandscape();const motion=cfg.steer==='tilt'?askMotion():null;
  closeOverlay();GP.release();freeTrack();if(lucky)holdCfg({track:id,wxRnd:true,todRnd:true,weather:cfg.weather,tod:cfg.tod});rollTod(trackInfo(id));rollWeather();await openLoading(trackInfo(id));
  try{if(!await switchTrack(id,trackInfo(id).pit?{free:true,sess:{id:'now',name:'Race',type:'prep',free:true,len:1e7,cut:0}}:null))return;stepLoading(.1);await readyRace(stepLoading);await motion;menu.close()}finally{closeLoading()}
  inMenu=false;paused=false;acc=0;last=performance.now();
}
// race -> menu: free the circuit and the cars
function toMenu(){
  if(resetting)return;
  closeOverlay();inMenu=true;hideResults();setMeshes([]);unloadTrack(trackGroup,scene);trackGroup=null;loaded='';race.gen++;
  Object.assign(race,{state:'idle',cars:[],player:null,sess:null,wk:null});drawHud(hudCtx,view,race);
  $('end').classList.remove('on');endShown=false;GP.release();menu.open('main');
}

let overT=0,endAt=0,padHat='',padHatT=0,padCam=false,padStart=false,padRestart=false,padBox=false,padWas=[],setWas=false,musicT=performance.now();
// no frames are drawn while the page is hidden: without this the engine would hold its last note there
document.addEventListener('visibilitychange',()=>{if(document.hidden)updateSfx(race,0,camera,true)});
function frame(now){
  requestAnimationFrame(frame);
  // music: menus and results; quieter under the race when switched on in Settings
  updateMusic(!introOn()&&(inMenu||endShown||!!cfg.musicRace),inMenu||endShown?1:0.45,Math.min(0.1,(now-musicT)/1000));musicT=now;
  readPad();   // in the menus too: a button held through START doesn't act in the race
  const B=pad.btn,dir=pad.raw?padDir(pad.raw,B):'';
  if(B.some(Boolean)){document.body.classList.add('pad');unlockMusic()}else if(dir)document.body.classList.add('pad');
  // gamepad in race: Y = camera, X = box, A = talk to the engineer, d-pad up / down = its tyres (all of them can be changed in Settings > Controls), Start = pause (settings); steering / throttle / brake come through readControls.
  // On the panels (garage, grid, results) d-pad or left stick moves, A selects, B goes back; the settings are moved by menu.js
  if(!inMenu&&!resetting&&!window.bindCapture){const set=$('set').style.display==='block',
      hit=i=>!!B[i]&&!padWas[i]&&!set&&!setWas,A=hit(0),b=hit(1);   // setWas: the press that closed the settings does nothing here
    if((endShown||gpo.on)&&!set){if(dir&&(dir!==padHat||now>padHatT)){(endShown?endMove:overlayMove)(...DIR[dir]);padHatT=now+(dir===padHat?110:380)}padHat=dir}else padHat='x';
    if(endShown){if(document.body.classList.contains('pad')&&!$('end').contains(document.activeElement))$('again')?.focus({preventScroll:true});
      if(A){if(!skipPodium()){const a=document.activeElement;(a&&a.matches('#end button')?a:$('again')).click()}}else if(b)leaveEnd();else if(hit(2))toggleOrder();else if(hit(9)&&!skipPodium())again()}
    else if(gpo.on){if(!set&&document.body.classList.contains('pad'))overlayFocus();if(gpo.on==='garage'&&hit(radioPad()))askRadio(race);if(hit(4))overlayTab(-1);if(hit(5))overlayTab(1);if(A)overlayOk();else if(b){if(gpo.intro)overlayOk();else openPause()}}
    else if(race.form&&!paused&&A)skipForm();
    if(!endShown&&!gpo.on&&pad.cam&&!padCam&&!paused)cycleCam();if(!endShown&&!gpo.on&&pad.restart&&!padRestart&&!paused&&!race.wk)newRace();
    if(!endShown&&!paused&&!gpo.on){if(pad.box&&!padBox)toggleBox();
      const P=cfg.binds.pad,on=i=>i>=0&&B[i]&&!padWas[i];if(on(P.tyreR))nextTyre(1);if(on(P.tyreL))nextTyre(-1);if(on(P.radio)&&!race.form&&!setWas)askRadio(race)}
    if(!endShown&&!b&&pad.start&&!padStart){if(set)$('close').click();else if(!setWas)openPause()}
    setWas=set}
  padWas=B.slice();padCam=pad.cam;padBox=pad.box;padStart=pad.start;padRestart=pad.restart;
  if(inMenu){updateSfx(race,0,camera,true);return}   // a session left from the track or the garage: its engines go quiet
  if(resetting){updateVoice(race,0,true);updateSfx(race,0,camera,true);last=now;return}   // silent behind the loading screen
  const dt=Math.min(MAX_FRAME,(now-last)/1000);last=now;if(hold)stepHold(dt);
  const show=race.track&&race.track.info.env.fireworks?6500:2600,covered=endShown&&now-endAt>show+1000||gpo.intro;   // the results cover the whole screen once faded in: the race behind them stops running and drawing
  if(!paused&&!covered){acc+=gpo.fast?dt*4:dt;const ctl=readControls(),t0=performance.now();while(acc>=STEP){if(acc<2*STEP)keepPose(race.cars,race.sc);updateRace(STEP,ctl);acc-=STEP;if(gpo.fast&&performance.now()-t0>22&&acc>2*STEP)acc=2*STEP-1e-9}}
  if(race.sess&&!resetting){const S=race.sess;overlayFrame();if(S.flag&&!S.over&&gpo.on==='garage'){overT+=dt;if(overT>5)settle(race)}   // everybody else is finished on paper once the player is in
    if(S.over){S.shut=(S.shut||0)+dt;if(S.shut>1.6){closeSession();return}}}else if(gpo.on)overlayFrame();
  // racing line: only once the race is on (no line on the grid)
  if(trackGroup){const L=trackGroup.userData.line;const lv=race.state==='race'&&!(race.player&&race.player.pit&&race.player.pit.phase==='garage');L.full.visible=lv&&cfg.line==='full';L.corners.visible=lv&&cfg.line==='corners';L.update&&L.update(race.player,race.cars);const RZ=trackGroup.userData.realism;RZ&&RZ.update&&RZ.update(race);
    if(RZ&&race.wx){const W=race.wx;RZ.setWetness(visWet(W.wet),W.wet>0?1-visWet(W.line)/visWet(W.wet):0)}}
  if(race.autoBrake!==autoShown){autoShown=race.autoBrake;$('B').classList.toggle('auto',autoShown)}
  readyPodium(race,now);
  // finish: 2.6 s of chequered flag (HUD) before the results screen
  if(race.state==='end'){if(!endAt){endAt=now;prepResults(race)}}else endAt=0;
  const wantEnd=race.state==='end'&&now-endAt>show;   // longer under fireworks
  if(wantEnd!==endShown){endShown=wantEnd;if(endShown){for(const l of race.player.laps||[])GP.noteBest(race.track.info.id,l);showResults(race)}else hideResults();$('end').classList.toggle('on',endShown)}
  updateVoice(race,dt,paused||endShown);updateSfx(race,dt,camera,paused||endShown);updateFeel(race,now,paused||endShown);
  if(!covered){const back=blendPose(race.cars,acc/STEP,race.sc);renderFrame(race.cars,meshes,cfg.cam,race.player,cfg.ckh);back();drawHud(hudCtx,view,race)}
  debugTick();
}

// load a circuit, dispose the previous one, put the cars on its grid
let trackGroup=null;
async function switchTrack(id,opt=null){
  if(!await hasTrack(trackInfo(id))&&await isOffline()){alert(trackInfo(id).name+' is not saved on this device yet. Connect to the internet and race there once.');return false}
  let t;try{t=await loadTrack(id)}catch(e){console.error(e);alert('Could not load that track');return false}
  resetRace(t,false,opt);loadingRace();stepLoading(.02);await new Promise(r=>setTimeout(r,60));
  const g=await buildTrackMesh(t,scene,k=>stepLoading(.02+.08*k));unloadTrack(trackGroup,scene);trackGroup=g;loaded=id+tod.v;applyEnv(t.info.env);resetCamera();acc=0;keepRace(id);
  return true;
}

const want=new URLSearchParams(location.search).get('track');
if(want&&trackInfo(want)&&!trackInfo(want).soon){cfg.track=want;saveCfg()}
if(!trackInfo(cfg.track)||trackInfo(cfg.track).soon)cfg.track='monza';
paintSound();rollDriver();menu.open('main');playIntro();
requestAnimationFrame(frame);
