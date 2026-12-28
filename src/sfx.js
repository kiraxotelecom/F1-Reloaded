// Race sound (Web Audio; PLAN.md Audio).
//  - engines: four loops cut from recordings of hybrid F1 cars (Envato, assets/audio/engine: idle, low, mid, on), each held at
//    one pitch, played at the gearbox rpm (dash.js gearInfo: steps down on every upshift) and faded into each other as the
//    revs rise; the synthesised V6 (3 firing pulses per revolution, turbo whistle) stays underneath for body, and alone
//    until the loops have loaded. Other cars get their own voices; one that flies past a slow camera adds a recorded pass
//  - crackle on a lift at high rpm
//  - the nearest AI cars: their own engine voices placed in 3D around the camera, with Doppler as they pass
//  - tyre squeal (sliding / locking up), kerb rumble, gravel and grass, wind with speed, impacts (thump + crunch)
// Volume: cfg.vSfx (Settings). Everything fades out in menus and when paused.
import{cfg,position}from'./state.js';
import{gearInfo}from'./dash.js';
import * as THREE from 'three';
const _dir=new THREE.Vector3();

let A=null;
const AI_VOICES=3;
function init(){
  if(A)return A;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  const ctx=new AC(),master=ctx.createGain();master.gain.value=0;
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;master.connect(comp);comp.connect(ctx.destination);
  const nb=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const noise=()=>{const s=ctx.createBufferSource();s.buffer=nb;s.loop=true;s.start();return s};
  // sub-mixes with their own levels in Settings → Audio (cfg.vEngine, vTrack, vCrowd; 0.8 = the default mix)
  const bus=()=>{const g=ctx.createGain();g.connect(master);return g},engBus=bus(),trkBus=bus(),crowdBus=bus();
  // the other cars go through one more filter: from inside your garage they are outside, behind its walls (wide open anywhere else)
  const wall=ctx.createBiquadFilter(),wallG=ctx.createGain(),open=ctx.sampleRate/2;wall.type='lowpass';wall.Q.value=-3;wall.frequency.value=open;wall.connect(wallG);wallG.connect(engBus);
  const show=ctx.createGain();show.gain.value=0;show.connect(comp);   // the podium has its own output: the race is silent behind it
  A={ctx,master,show,engBus,trkBus,crowdBus,noise,nb,eng:null,ai:[],bed:null,lastHit:new WeakMap(),lastGear:'N',pop:0,lights:0,duck:1};
  // reverb (synthetic hall, stereo): the start-light hits ring out like a broadcast sting
  const ir=ctx.createBuffer(2,ctx.sampleRate*3,ctx.sampleRate);for(let ch=0;ch<2;ch++){const x=ir.getChannelData(ch);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/x.length,3.2)}
  A.verb=ctx.createConvolver();A.verb.buffer=ir;A.verbIn=ctx.createGain();A.verbIn.gain.value=0.5;A.verbIn.connect(A.verb);A.verb.connect(master);
  A.eng=engineVoice(ctx,engBus,false);
  for(let i=0;i<AI_VOICES;i++)A.ai.push(engineVoice(ctx,wall,true));Object.assign(A,{wall,wallG,open});
  A.bed=beds(ctx,trkBus,noise,crowdBus);
  loadEngine(ctx,engBus,wall);loadSamples(ctx);
  return A;
}
// unlock on the first gesture (browsers start audio suspended)
for(const ev of['keydown','pointerdown'])addEventListener(ev,()=>{const a=init();if(a&&a.ctx.state==='suspended')a.ctx.resume().catch(()=>{})},{passive:true});

const softClip=(ctx,k)=>{const ws=ctx.createWaveShaper(),n=1024,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.tanh(k*x)/Math.tanh(k)}ws.curve=c;ws.oversample='2x';return ws};
// one engine: three oscillators on the firing frequency (saw, sub square, 2nd harmonic), a driven waveshaper, a filter
// that opens with throttle and rpm, intake noise and a turbo whistle
function engineVoice(ctx,dest,spatial){
  const o1=ctx.createOscillator(),o2=ctx.createOscillator(),o3=ctx.createOscillator();o1.type='sawtooth';o2.type='square';o3.type='sawtooth';
  const g1=ctx.createGain(),g2=ctx.createGain(),g3=ctx.createGain();g1.gain.value=0.55;g2.gain.value=0.08;g3.gain.value=0.2;
  const mix=ctx.createGain(),ws=softClip(ctx,2.4),lp=ctx.createBiquadFilter(),pk=ctx.createBiquadFilter(),out=ctx.createGain();
  lp.type='lowpass';lp.Q.value=0.8;pk.type='peaking';pk.frequency.value=1800;pk.Q.value=1.1;pk.gain.value=5;out.gain.value=0;
  o1.connect(g1);o2.connect(g2);o3.connect(g3);g1.connect(mix);g2.connect(mix);g3.connect(mix);mix.connect(ws);ws.connect(lp);lp.connect(pk);pk.connect(out);
  // intake / exhaust roar: band-passed noise riding on the firing frequency
  const nb=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
  const ns=ctx.createBufferSource();ns.buffer=nb;ns.loop=true;const nbp=ctx.createBiquadFilter();nbp.type='bandpass';nbp.Q.value=1.4;const ng=ctx.createGain();ng.gain.value=0;
  ns.connect(nbp);nbp.connect(ng);ng.connect(out);
  // turbo whistle
  const tw=ctx.createOscillator();tw.type='sine';const tg=ctx.createGain();tg.gain.value=0;tw.connect(tg);tg.connect(out);
  let pan=null;if(spatial){pan=ctx.createPanner();pan.panningModel='equalpower';pan.distanceModel='inverse';pan.refDistance=7;pan.rolloffFactor=1.3;pan.maxDistance=400;out.connect(pan);pan.connect(dest)}
  else out.connect(dest);
  for(const o of[o1,o2,o3,tw])o.start();ns.start();
  const t=()=>ctx.currentTime;
  return{pan,out,
    set(rpm,thr,vol,doppler=1){const f=rpm/60*3*doppler,T=t(),k=0.04;
      o1.frequency.setTargetAtTime(f,T,k);o2.frequency.setTargetAtTime(f*0.5,T,k);o3.frequency.setTargetAtTime(f*2.01,T,k);
      lp.frequency.setTargetAtTime(500+thr*5200+rpm*0.25,T,0.05);nbp.frequency.setTargetAtTime(f*3.5,T,0.05);
      ng.gain.setTargetAtTime(0.05+thr*0.16,T,0.05);tw.frequency.setTargetAtTime((2600+rpm*0.28)*doppler,T,0.08);tg.gain.setTargetAtTime(thr*0.018*Math.min(1,rpm/9000),T,0.1);
      out.gain.setTargetAtTime(vol*(0.32+0.68*thr),T,0.03)},
    cut(){out.gain.cancelScheduledValues(t());out.gain.setTargetAtTime(0.05,t(),0.008)}};
}
// recorded engine loops: the rpm each one was held at; you and the other cars use a different top loop, so they never phase
const LOOPS={idle:4524,low:6600,mid:9000,on:11480,on2:11480},SYNTH_UNDER=0.14,ENG_GAIN=1.0;
// recorded crowd and crash sounds (Envato, cut from the files in assets/src/sfx_envato; credited in About): the crowd
// bed loops under the grandstand level and the cheers / impacts play from these; until they load (or if one fails)
// the synthesised versions stand in
const SAMPLES={bed:'crowd/bed',roar:'crowd/roar',horns:'crowd/horns',swell:'crowd/swell',heavy:'crash/heavy',light:'crash/light',debris:'crash/debris',cele:'crowd/cele',confetti:'podium/confetti',cork1:'podium/cork1',cork2:'podium/cork2',spray:'podium/spray',gun1:'pit/gun1',gun2:'pit/gun2',gun3:'pit/gun3',revs:'engine/revs',pass1:'engine/pass1',pass2:'engine/pass2',burst1:'fireworks/burst1',burst2:'fireworks/burst2',fwshow:'fireworks/finale'};
function loadSamples(ctx){A.smp={};for(const[k,f]of Object.entries(SAMPLES))fetch(`assets/audio/${f}.m4a`).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(buf=>{A.smp[k]=buf;
  if(k==='bed'){const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;const g=ctx.createGain();g.gain.value=0;s.connect(g);g.connect(A.crowdBus);s.start(0,Math.random()*buf.duration);A.bedRec=g}}).catch(e=>console.warn('sfx sample',f,e))}
// play one recorded sample: gain, stereo pan, playback rate (a little variation each time)
function playSmp(k,vol,dest,pan=0,rate=1){const a=A,b=a.smp&&a.smp[k];if(!b)return false;const ctx=a.ctx,s=ctx.createBufferSource();s.buffer=b;s.playbackRate.value=rate;
  const g=ctx.createGain();g.gain.value=vol;s.connect(g);if(pan){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p);p.connect(dest)}else g.connect(dest);s.start();return true}
async function loadEngine(ctx,master,others){try{
  const L={};await Promise.all(Object.entries(LOOPS).map(async([k,rpm])=>{const r=await fetch(`assets/audio/engine/${k}.m4a`);if(!r.ok)throw new Error(k);L[k]={rpm,...loopOf(await ctx.decodeAudioData(await r.arrayBuffer()))}}));
  A.seng=layerVoice(ctx,master,false,[L.idle,L.low,L.mid,L.on]);A.sai=[];for(let i=0;i<AI_VOICES;i++)A.sai.push(layerVoice(ctx,others,true,[L.idle,L.mid,L.on2],1+(i-1)*.012))}catch(e){console.warn('engine loops',e)}}
// the AAC encoder pads the start and end with silence: loop only the sound itself (the files are cut to loop seamlessly)
function loopOf(buf){const d=buf.getChannelData(0);let a=0,b=d.length-1;while(a<b&&Math.abs(d[a])<1e-3)a++;while(b>a&&Math.abs(d[b])<1e-3)b--;return{buf,a:a/buf.sampleRate,b:(b+1)/buf.sampleRate}}
function layerVoice(ctx,dest,spatial,L,tune=1){
  // throttle: the tone opens (low-pass) and the level rises; off throttle it is darker and quieter (overrun)
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.Q.value=0.7;lp.frequency.value=2000;
  const lo=ctx.createBiquadFilter();lo.type='lowshelf';lo.frequency.value=220;lo.gain.value=3;
  const out=ctx.createGain();out.gain.value=0;lo.connect(lp);lp.connect(out);
  let pan=null;if(spatial){pan=ctx.createPanner();pan.panningModel='equalpower';pan.distanceModel='inverse';pan.refDistance=7;pan.rolloffFactor=1.3;pan.maxDistance=400;out.connect(pan);pan.connect(dest)}
  else out.connect(dest);
  const V=L.map(l=>{const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=l.buf;s.loop=true;s.loopStart=l.a;s.loopEnd=l.b;g.gain.value=0;s.connect(g);g.connect(lo);s.start(0,l.a+Math.random()*(l.b-l.a));return{s,g,rpm:l.rpm}});   // each from its own point in the loop
  const t=()=>ctx.currentTime;
  return{pan,out,
    set(rpm,thr,vol,doppler=1){const T=t(),r=rpm-(1-thr)*900;   // lifting off leans on the softer loops
      let k=0;while(k<V.length-2&&r>V[k+1].rpm)k++;let x=(r-V[k].rpm)/(V[k+1].rpm-V[k].rpm);x=Math.max(0,Math.min(1,(x-.2)/.6));x=x*x*(3-2*x);
      V.forEach((v,i)=>{v.g.gain.setTargetAtTime(i===k?Math.cos(x*Math.PI/2):i===k+1?Math.sin(x*Math.PI/2):0,T,0.04);v.s.playbackRate.setTargetAtTime(Math.max(0.4,Math.min(2.2,rpm/v.rpm*doppler*tune)),T,0.035)});
      lp.frequency.setTargetAtTime(1100+thr*11000+rpm*0.3,T,0.05);out.gain.setTargetAtTime(vol*(0.34+0.66*thr)*ENG_GAIN,T,0.03)},
    cut(){out.gain.cancelScheduledValues(t());out.gain.setTargetAtTime(0.04,t(),0.008)}};
}
// noise beds: tyres, kerbs, gravel, wind
function beds(ctx,dest,noise,crowdDest){
  const bed=(type,f,Q,to=dest)=>{const s=noise(),b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=Q;const g=ctx.createGain();g.gain.value=0;s.connect(b);b.connect(g);g.connect(to);return{b,g}};
  // ---- tyres ----
  // a slow random wobble (noise low-passed to a few Hz) bends the squeal's pitch, like rubber stick-slipping
  const wob=noise(),wlp=ctx.createBiquadFilter();wlp.type='lowpass';wlp.frequency.value=7;wob.connect(wlp);
  // squeal: two detuned saws through a narrow band (a screech, not a hiss), plus narrow noise bands for the grain
  const tyre=ctx.createGain();tyre.connect(dest);
  const sqT=ctx.createGain();sqT.gain.value=0;const sqB=ctx.createBiquadFilter();sqB.type='bandpass';sqB.Q.value=5;sqB.frequency.value=1100;
  const sqO=[0,1].map(k=>{const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=1050*(k?1.013:1);const fm=ctx.createGain();fm.gain.value=70;wlp.connect(fm);fm.connect(o.frequency);o.connect(sqB);o.start();return o});
  sqB.connect(sqT);sqT.connect(tyre);
  const sq=bed('bandpass',1900,7,tyre),sq2=bed('bandpass',2700,9,tyre);
  // scrub: understeer, the fronts pushing wide - a broad, lower rasp
  const scrub=bed('bandpass',650,1.1,tyre);
  // lock-up: a hard, higher shriek that falls in pitch as the car slows, with the flat-spot judder
  const lkT=ctx.createGain();lkT.gain.value=0;const lkB=ctx.createBiquadFilter();lkB.type='bandpass';lkB.Q.value=7;lkB.frequency.value=2100;
  const lkO=ctx.createOscillator();lkO.type='square';lkO.frequency.value=1000;const lfm=ctx.createGain();lfm.gain.value=110;wlp.connect(lfm);lfm.connect(lkO.frequency);lkO.connect(lkB);lkO.start();
  const lkJ=ctx.createGain();lkJ.gain.value=1;const jud=ctx.createOscillator();jud.frequency.value=18;const jg=ctx.createGain();jg.gain.value=0.35;jud.connect(jg);jg.connect(lkJ.gain);jud.start();
  lkB.connect(lkJ);lkJ.connect(lkT);lkT.connect(tyre);const lkN=bed('bandpass',3000,4,lkT);lkN.g.gain.value=0.6;
  // ---- kerbs: a pulse train at (speed / stripe length), one per side, panned to that side's wheels ----
  const kerb=[-1,1].map(sd=>{const pn=ctx.createStereoPanner();pn.pan.value=sd*0.55;pn.connect(dest);const g=ctx.createGain();g.gain.value=0;g.connect(pn);
    // body: the kerb's teeth hitting the tyre (square at the stripe rate, low-passed into a thud) ...
    const o=ctx.createOscillator();o.type='square';o.frequency.value=20;const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=220;lp.Q.value=2;o.connect(lp);lp.connect(g);o.start();
    // ... and a rattle on top (noise gated by the same pulse)
    const s=noise(),bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=380;bp.Q.value=1.2;const ng=ctx.createGain();ng.gain.value=0;
    const am=ctx.createGain();am.gain.value=0.5;o.connect(am);am.connect(ng.gain);s.connect(bp);bp.connect(ng);ng.connect(g);
    return{g,o,lp}});
  // ---- off the road: grass (a soft swish + low thumps) and gravel (crunch: a noise band and grains added in update) ----
  const grass=bed('lowpass',420,0.9),grassHi=bed('bandpass',1400,1.4),grav=bed('bandpass',2300,0.8),gravLo=bed('lowpass',260,1);
  const wind=bed('bandpass',520,0.5);
  // ---- crowd: a murmur of many voices - noise through three vowel formants, each breathing with its own slow wobble ----
  const crowd=ctx.createGain();crowd.gain.value=0;crowd.connect(crowdDest);const cv=[];
  for(const[f,q,l]of[[520,3,1],[1150,4,0.7],[2500,5,0.35],[260,1.5,0.5]]){const b=bed('bandpass',f,q,crowd);b.g.gain.value=l;
    const lo=ctx.createOscillator();lo.frequency.value=0.13+Math.random()*0.3;const lg=ctx.createGain();lg.gain.value=l*0.35;lo.connect(lg);lg.connect(b.g.gain);lo.start();cv.push(b)}
  return{tyre,sqT,sqB,sqO,sq,sq2,scrub,lkT,lkB,lkO,jud,kerb,grass,grassHi,grav,gravLo,wind,crowd,cv,grain:0,thump:0};
}

// crowd cheer: a swell of the voice bands, brighter, with whistles and air horns scattered through it
function cheer(vol,dur=4,kind='roar'){const a=A,ctx=a.ctx,T=ctx.currentTime;if(vol<0.02)return;
  if(playSmp(kind,vol*1.6,a.crowdBus,0,0.96+Math.random()*0.08))return;
  const g=ctx.createGain();g.gain.setValueAtTime(0.0001,T);g.gain.exponentialRampToValueAtTime(vol,T+0.35);g.gain.setValueAtTime(vol,T+dur*0.45);g.gain.exponentialRampToValueAtTime(0.001,T+dur);g.connect(a.crowdBus);
  for(const[f,q,l]of[[700,2.2,1],[1500,3,0.8],[3000,3.5,0.45]]){const s=ctx.createBufferSource();s.buffer=a.nb;s.loop=true;const b=ctx.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=q;
    const lg=ctx.createGain();lg.gain.value=l*3.2;s.connect(b);b.connect(lg);lg.connect(g);s.start(T,Math.random());s.stop(T+dur+0.1)}
  // whistles: short sine glides
  for(let i=0;i<7;i++){const t0=T+0.2+Math.random()*dur*0.6,f=1800+Math.random()*1400,o=ctx.createOscillator();o.type='sine';o.frequency.setValueAtTime(f*0.85,t0);o.frequency.linearRampToValueAtTime(f,t0+0.12);o.frequency.setValueAtTime(f,t0+0.4);o.frequency.linearRampToValueAtTime(f*0.9,t0+0.6);
    const og=ctx.createGain();og.gain.setValueAtTime(0.0001,t0);og.gain.exponentialRampToValueAtTime(0.05,t0+0.05);og.gain.exponentialRampToValueAtTime(0.001,t0+0.6);o.connect(og);og.connect(g);o.start(t0);o.stop(t0+0.65)}
  // air horns: two brassy blasts
  for(let i=0;i<2;i++){const t0=T+0.3+Math.random()*dur*0.4,f=330+Math.random()*80,lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1800;const og=ctx.createGain();
    og.gain.setValueAtTime(0.0001,t0);og.gain.exponentialRampToValueAtTime(0.06,t0+0.04);og.gain.setValueAtTime(0.06,t0+0.7);og.gain.exponentialRampToValueAtTime(0.001,t0+0.9);lp.connect(og);og.connect(g);
    for(const m of[1,1.26]){const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=f*m;o.connect(lp);o.start(t0);o.stop(t0+0.95)}}}
// one grain of gravel / a thump on the grass
function grain(vol,f,len){const a=A,ctx=a.ctx,T=ctx.currentTime+Math.random()*0.02,s=ctx.createBufferSource();s.buffer=a.nb;const b=ctx.createBiquadFilter();b.type='bandpass';b.frequency.value=f*(0.7+Math.random()*0.6);b.Q.value=1.5;
  const g=ctx.createGain();g.gain.setValueAtTime(vol*(0.4+Math.random()*0.6),T);g.gain.exponentialRampToValueAtTime(0.001,T+len);s.connect(b);b.connect(g);g.connect(a.trkBus);s.start(T,Math.random()*1.5);s.stop(T+len+0.02)}
// one-off sounds: impact (low thump + crunch), crackle pops
// a firework bursting d metres away: the bang arrives late, duller the farther it is (recorded; the synthesised thump and crackle stand in)
export function fireworkSound(d){const a=A;if(!a||a.ctx.state!=='running')return;const ctx=a.ctx,T=ctx.currentTime+d/343,k=Math.min(1,160/d);
  const rb=a.smp&&a.smp[Math.random()<.5?'burst1':'burst2'];if(rb){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),p=ctx.createStereoPanner();s.buffer=rb;s.playbackRate.value=.82+Math.random()*.34;f.type='lowpass';f.frequency.value=Math.max(1800,9000-d*17);g.gain.value=.95*k*(.7+Math.random()*.4);p.pan.value=Math.random()*1.2-.6;s.connect(f);f.connect(g);g.connect(p);p.connect(a.crowdBus);s.start(T);return}
  const s=ctx.createBufferSource();s.buffer=a.nb;const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(700,T);f.frequency.exponentialRampToValueAtTime(70,T+.7);const g=ctx.createGain();g.gain.setValueAtTime(0,T);g.gain.linearRampToValueAtTime(.9*k,T+.012);g.gain.exponentialRampToValueAtTime(.001,T+1.1);
  s.connect(f);f.connect(g);g.connect(a.crowdBus);s.start(T,Math.random()*.5,1.2);
  if(Math.random()<.5){const c=ctx.createBufferSource();c.buffer=a.nb;const h=ctx.createBiquadFilter();h.type='highpass';h.frequency.value=3200;const v=ctx.createGain();v.gain.setValueAtTime(0,T);for(let t=.35;t<1.5;t+=.03+Math.random()*.06){v.gain.setValueAtTime(.10*k*Math.random(),T+t);v.gain.setValueAtTime(0,T+t+.008)}c.connect(h);h.connect(v);v.connect(a.crowdBus);c.start(T,0,1.6)}}
// the podium ceremony (ui/podium.js says when): the crowd below, confetti cannons, corks, champagne. 'crowd': only the crowd, while the podium loads; 'low': the result is up, the crowd goes on quietly; 'end': silence
let pod=null;
const showLevel=()=>{if(A)A.show.gain.setTargetAtTime(pod&&!cfg.mute?(cfg.vSfx??.8)*pod.k:0,A.ctx.currentTime,pod?.25:.12)};
addEventListener('mute',showLevel);
export function podiumSound(k){
  if(k==='end'){if(!pod)return;const p=pod;pod=null;showLevel();setTimeout(()=>p.on.forEach(s=>{try{s.stop()}catch(e){}}),700);return}
  const a=A;if(!a||a.ctx.state!=='running')return;const ctx=a.ctx,T=ctx.currentTime,cv=(cfg.vCrowd??.8)*1.25;
  const src=(b,loop,rate=1)=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=loop;s.playbackRate.value=rate;pod.on.push(s);return s},flt=(type,f,Q=.7)=>{const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=Q;return b},gain=v=>{const g=ctx.createGain();g.gain.value=v;return g},pan=v=>{const p=ctx.createStereoPanner();p.pan.value=v;return p},run=(...n)=>{for(let i=1;i<n.length;i++)n[i-1].connect(n[i]);n[n.length-1].connect(a.show)};
  const smp=(n,v,rate=1,at=0)=>{const b=a.smp&&a.smp[n];if(!b)return;const s=src(b,false,rate);run(s,gain(v*cv));s.start(T+at)};
  if(!pod)pod={k:1,on:[]};if(!pod.bed){const b=a.smp&&a.smp.bed;if(b){pod.bed=1;const s=src(b,true),g=gain(0);g.gain.linearRampToValueAtTime(.55*cv,T+1.2);run(s,g);s.start(T,Math.random()*b.duration)}}
  if(k==='low'){pod.k=.3;podiumSound('dry')}
  else if(k==='start')smp('swell',.5);
  else if(k==='lift'){smp(a.smp&&a.smp.cele?'cele':'roar',1);for(const s of[-1,1]){const b=a.smp&&a.smp.confetti;if(b){const n=src(b,false,1+s*.05);run(n,gain(.75),pan(s*.7));n.start(T+(s>0?.05:0));continue}const n=src(a.nb,false),f=flt('lowpass',2600),g=gain(0);f.frequency.exponentialRampToValueAtTime(160,T+.3);g.gain.setValueAtTime(.9,T+.004);g.gain.exponentialRampToValueAtTime(.001,T+.5);run(n,f,g,pan(s*.7));n.start(T,Math.random(),.6)}}   // both cannons
  else if(k==='fireworks')smp('fwshow',.6);   // over the podium, on the circuits that have them
  else if(k==='cheer')smp('swell',.8,.96+Math.random()*.1);
  else if(k==='cork'&&a.smp&&a.smp.cork1&&a.smp.cork2){const c=pod.c=(pod.c||0)+1,n=src(a.smp[c===2?'cork1':'cork2'],false,[1,1.06,.93][c-1]||1);run(n,gain(1.1),pan(c===1?0:c===2?-.5:.5));n.start(T);if(c===1)smp('roar',.75,1.05,.1)}
  else if(k==='cork'){const o=ctx.createOscillator(),g=gain(0),x=pan((pod.c=(pod.c||0)+1)===1?0:pod.c===2?-.5:.5);o.frequency.setValueAtTime(980,T);o.frequency.exponentialRampToValueAtTime(210,T+.07);g.gain.setValueAtTime(.8,T+.002);g.gain.exponentialRampToValueAtTime(.001,T+.13);run(o,g,x);o.start(T);o.stop(T+.15);
    const n=src(a.nb,false),f=flt('bandpass',1500,1.2),h=gain(0);h.gain.setValueAtTime(.7,T+.001);h.gain.exponentialRampToValueAtTime(.001,T+.06);run(n,f,h,x);n.start(T,Math.random(),.1);if(pod.c===1)smp('roar',.75,1.05,.1)}
  else if(k==='spray'){const g=pod.wet=gain(0);g.gain.linearRampToValueAtTime(.16,T+.05);g.connect(a.show);if(a.smp&&a.smp.spray)[[-.5,1.06],[0,.94],[.5,1.15]].forEach(([p,w])=>{const l=loopOf(a.smp.spray),n=src(l.buf,true,w);n.loopStart=l.a;n.loopEnd=l.b;n.connect(gain(1.3)).connect(pan(p)).connect(g);n.start(T,l.a+Math.random()*(l.b-l.a))});
    else[[-.5,5200,2.1],[0,4300,1.7],[.5,6000,2.5]].forEach(([p,f,w])=>{const n=src(a.nb,true,.8+Math.random()*.3),v=gain(.7),o=ctx.createOscillator(),d=gain(.3);o.frequency.value=w;o.connect(d);d.connect(v.gain);pod.on.push(o);o.start();const q=pan(p);n.connect(flt('highpass',1800)).connect(flt('bandpass',f,.6)).connect(v).connect(q).connect(g);n.start(T,Math.random())})}
  else if(k==='dry'){if(pod.wet)pod.wet.gain.setTargetAtTime(0,T,.2)}
  else if(k==='finale'){smp('roar',.9,.97);smp('cele',.5,1.04,.8);smp('horns',.4,1,.6)}
  showLevel()}
// where a point in the world sits for the camera: distance and stereo place
const hear=(x,z)=>{const dx=x-(A.cx||0),dz=z-(A.cz||0),d=Math.hypot(dx,dz);return[d,(dx*-_f[2]+dz*_f[0])/Math.max(4,d)]};
// a wheel gun on a nut for dur seconds, at world x, z (pitcrew.js: pit stops and work in the garage)
export function gunSound(x,z,dur,i=0){const a=A;if(!a||a.ctx.state!=='running'||!a.smp||!a.smp.gun1)return;const[d,pn]=hear(x,z);if(d>70)return;
  const ctx=a.ctx,g=ctx.createGain(),p=ctx.createStereoPanner(),lp=ctx.createBiquadFilter();g.gain.value=.5*Math.min(1,5/Math.max(1,d));p.pan.value=Math.max(-.9,Math.min(.9,pn));lp.type='lowpass';lp.frequency.value=Math.max(2500,14000-d*250);lp.connect(g);g.connect(p);p.connect(a.trkBus);
  for(let t=0,n=0;t<dur-.05&&n<4;n++){const b=a.smp[['gun2','gun3','gun1'][(i+n)%3]],r=.94+Math.random()*.14,len=Math.min(b.duration/r,dur-t+.06),s=ctx.createBufferSource(),e=ctx.createGain(),T=ctx.currentTime+t;s.buffer=b;s.playbackRate.value=r;s.connect(e);e.connect(lp);e.gain.setValueAtTime(1,T+Math.max(.01,len-.06));e.gain.linearRampToValueAtTime(0,T+len);s.start(T);s.stop(T+len+.02);t+=len+.12}}
// a car flying past a camera that is slow or standing: the recorded pass, timed so that its loudest moment is the car going by
const PASS_AT=1.1;
function passes(a,cars,own,dt){const vx=(a.cx-(a.px??a.cx))/dt,vz=(a.cz-(a.pz??a.cz))/dt;a.px=a.cx;a.pz=a.cz;if(!a.smp||!a.smp.pass1||Math.hypot(vx,vz)>25||own&&Math.hypot(own.vx,own.vy)>25)return;const T=a.ctx.currentTime;if(T<(a.passT||0))return;
  for(const c of cars){if(c===own||c.gone||T<(c.passT||0))continue;const rx=c.x-a.cx,rz=c.y-a.cz,ux=c.vx-vx,uz=c.vy-vz,u=Math.hypot(ux,uz);if(u<38)continue;const tc=-(rx*ux+rz*uz)/(u*u);if(tc<.1||tc>.9)continue;const nx=rx+ux*tc,nz=rz+uz*tc,m=Math.hypot(nx,nz);if(m>40)continue;
    c.passT=T+5;a.passT=T+.35;const s=a.ctx.createBufferSource(),g=a.ctx.createGain(),p=a.ctx.createStereoPanner(),r=.92+u/600+Math.random()*.06,side=(ux*-_f[2]+uz*_f[0])/u;s.buffer=a.smp[Math.random()<.5?'pass1':'pass2'];s.playbackRate.value=r;g.gain.value=.55*Math.min(1,9/Math.max(5,m));
    p.pan.setValueAtTime(-.8*side,T);p.pan.setValueAtTime(-.8*side,T+Math.max(0,tc-.25));p.pan.linearRampToValueAtTime(.8*side,T+tc+.35);s.connect(g);g.connect(p);p.connect(a.wall);s.start(T,Math.max(0,PASS_AT-tc*r));return}}
// ---- engines in the garage: off while the crew works on the car and while it is pushed back in; the starter turns it over when it goes out ----
const resting=c=>!!c.pit&&(c.pit.phase==='garage'&&!c.go||c.pit.phase==='back');
// t seconds after the starter: turned over, it catches with a flare of revs, settles to idle -> [rpm, throttle, level]
const FIRED=2.2,ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
function firing(t){if(t<.55)return[1500+1300*t/.55,0,.45];if(t<.85){const k=ease((t-.55)/.3);return[2800+5200*k,.55*k,.45+.55*k]}const k=ease((t-.85)/1.2);return[8000-3800*k,.55*(1-k),1]}
function starter(){const a=A,ctx=a.ctx,T=ctx.currentTime,o=ctx.createOscillator(),b=ctx.createBiquadFilter(),g=ctx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(170,T);o.frequency.exponentialRampToValueAtTime(620,T+.5);b.type='bandpass';b.frequency.value=1300;b.Q.value=.9;
  g.gain.setValueAtTime(.0001,T);g.gain.exponentialRampToValueAtTime(.16,T+.06);g.gain.setValueAtTime(.16,T+.5);g.gain.exponentialRampToValueAtTime(.0001,T+.75);o.connect(b);b.connect(g);g.connect(a.engBus);o.start(T);o.stop(T+.8)}
function impact(imp,vol,pan){const a=A,ctx=a.ctx,T=ctx.currentTime;if(vol<0.01)return;
  // recorded: a light knock, a crunch with debris, or the big one (with the debris falling after it)
  const r=0.9+Math.random()*0.2;
  if(a.smp&&a.smp.heavy){if(imp<9)playSmp('light',vol*Math.min(1.2,0.5+imp*0.08),a.trkBus,pan,r);
    else if(imp<18)playSmp('debris',vol*1.1,a.trkBus,pan,r),playSmp('light',vol*0.6,a.trkBus,pan,r);
    else playSmp('heavy',vol*1.2,a.trkBus,pan,r),playSmp('debris',vol*0.5,a.trkBus,pan,r*0.95);return}
  const dest=ctx.createGain();dest.gain.value=vol;if(pan){const p=ctx.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));dest.connect(p);p.connect(a.trkBus)}else dest.connect(a.trkBus);
  const o=ctx.createOscillator();o.type='sine';o.frequency.setValueAtTime(90,T);o.frequency.exponentialRampToValueAtTime(38,T+0.35);
  const og=ctx.createGain();og.gain.setValueAtTime(Math.min(1,0.25+imp*0.03),T);og.gain.exponentialRampToValueAtTime(0.001,T+0.45);o.connect(og);og.connect(dest);o.start(T);o.stop(T+0.5);
  const s=ctx.createBufferSource();s.buffer=a.nb;const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=900;
  const sg=ctx.createGain();sg.gain.setValueAtTime(Math.min(0.9,0.15+imp*0.025),T);sg.gain.exponentialRampToValueAtTime(0.001,T+0.25+Math.min(0.5,imp*0.015));
  s.connect(hp);hp.connect(sg);sg.connect(dest);s.start(T,Math.random());s.stop(T+0.8)}
// start lights, cinematic: each red light lands as a bold hit - sub boom, a thick detuned tone that steps up with every
// light (tension), a sharp transient - all into a hall reverb; lights out is the biggest hit (sub drop, crack, swell)
function hitBus(vol){const a=A,ctx=a.ctx,g=ctx.createGain();g.gain.value=vol;g.connect(a.master);g.connect(a.verbIn);return g}
function beep(n=1){const a=A,ctx=a.ctx,T=ctx.currentTime,bus=hitBus(0.9),f=220*Math.pow(2,(n-1)*2/12);
  // sub boom
  const b=ctx.createOscillator();b.type='sine';b.frequency.setValueAtTime(72,T);b.frequency.exponentialRampToValueAtTime(34,T+0.7);
  const bg=ctx.createGain();bg.gain.setValueAtTime(0.0001,T);bg.gain.exponentialRampToValueAtTime(0.75,T+0.012);bg.gain.exponentialRampToValueAtTime(0.001,T+0.9);b.connect(bg);bg.connect(bus);b.start(T);b.stop(T+1);
  // tone: two detuned saws an octave apart plus a fifth, through a filter that closes as it decays
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.Q.value=2;lp.frequency.setValueAtTime(3800,T);lp.frequency.exponentialRampToValueAtTime(700,T+1.1);
  const tg=ctx.createGain();tg.gain.setValueAtTime(0.0001,T);tg.gain.exponentialRampToValueAtTime(0.22,T+0.01);tg.gain.setValueAtTime(0.22,T+0.18);tg.gain.exponentialRampToValueAtTime(0.001,T+1.3);lp.connect(tg);tg.connect(bus);
  for(const[fr,ty]of[[f,'sawtooth'],[f*1.006,'sawtooth'],[f*2,'sawtooth'],[f*1.5,'triangle']]){const o=ctx.createOscillator();o.type=ty;o.frequency.value=fr;o.connect(lp);o.start(T);o.stop(T+1.4)}
  // transient: a short bright click of noise
  const s=ctx.createBufferSource();s.buffer=a.nb;const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=2500;const sg=ctx.createGain();
  sg.gain.setValueAtTime(0.35,T);sg.gain.exponentialRampToValueAtTime(0.001,T+0.05);s.connect(hp);hp.connect(sg);sg.connect(bus);s.start(T,Math.random());s.stop(T+0.08)}
// lights out: the hit, and the grandstands erupt
function goCheer(a){lightsOut();cheer(0.3+0.45*(a.cn||0),5,'roar')}
function lightsOut(){const a=A,ctx=a.ctx,T=ctx.currentTime,bus=hitBus(1);
  const b=ctx.createOscillator();b.type='sine';b.frequency.setValueAtTime(95,T);b.frequency.exponentialRampToValueAtTime(28,T+1.4);
  const bg=ctx.createGain();bg.gain.setValueAtTime(0.0001,T);bg.gain.exponentialRampToValueAtTime(0.95,T+0.01);bg.gain.exponentialRampToValueAtTime(0.001,T+1.6);b.connect(bg);bg.connect(bus);b.start(T);b.stop(T+1.7);
  const s=ctx.createBufferSource();s.buffer=a.nb;const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.Q.value=0.9;bp.frequency.setValueAtTime(3000,T);bp.frequency.exponentialRampToValueAtTime(400,T+1.2);
  const g=ctx.createGain();g.gain.setValueAtTime(0.0001,T);g.gain.exponentialRampToValueAtTime(0.6,T+0.008);g.gain.exponentialRampToValueAtTime(0.001,T+1.3);s.connect(bp);bp.connect(g);g.connect(bus);s.start(T,Math.random());s.stop(T+1.4)}
function pop(vol){const a=A,ctx=a.ctx,T=ctx.currentTime+Math.random()*0.03;const s=ctx.createBufferSource();s.buffer=a.nb;
  const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.value=500+Math.random()*900;bp.Q.value=2;const g=ctx.createGain();
  g.gain.setValueAtTime(vol*(0.2+Math.random()*0.3),T);g.gain.exponentialRampToValueAtTime(0.001,T+0.05);s.connect(bp);bp.connect(g);g.connect(a.engBus);s.start(T,Math.random());s.stop(T+0.08)}

// how close the camera is to the grandstands (T.crowd: clustered crowd spots from the circuit model), 0..1
function crowdNear(T,x,z){const C=T&&T.crowd;if(!C||!C.length)return 0;let s=0;for(const[cx,cz,n]of C){const d2=(cx-x)**2+(cz-z)**2;s+=n/(1+d2/1600)}return Math.min(1,s/30)}
const _f=[0,0,0];
export function updateSfx(R,dt,camera,paused){
  const a=A;if(!a||!a.ctx)return;const ctx=a.ctx,T=ctx.currentTime,p=R.player;
  const live=!paused&&p&&(R.state==='race'||R.state==='count'||R.state==='end');
  a.master.gain.setTargetAtTime(live&&!cfg.mute?(cfg.vSfx??0.8):0,T,0.15);if(!p)a.rest=false;if(!live)return;
  a.engBus.gain.setTargetAtTime((cfg.vEngine??0.8)*1.25,T,0.1);a.trkBus.gain.setTargetAtTime((cfg.vTrack??0.8)*1.25,T,0.1);a.crowdBus.gain.setTargetAtTime((cfg.vCrowd??0.8)*1.25,T,0.1);
  // listener = the camera
  const L=ctx.listener;camera.getWorldDirection(_dir);_f[0]=_dir.x;_f[1]=_dir.y;_f[2]=_dir.z;
  if(L.positionX){L.positionX.value=camera.position.x;L.positionY.value=camera.position.y;L.positionZ.value=camera.position.z;L.forwardX.value=_f[0];L.forwardY.value=_f[1];L.forwardZ.value=_f[2];L.upX.value=0;L.upY.value=1;L.upZ.value=0}
  else{L.setPosition(camera.position.x,camera.position.y,camera.position.z);L.setOrientation(_f[0],_f[1],_f[2],0,1,0)}
  a.cx=camera.position.x;a.cz=camera.position.z;if(dt>0)passes(a,R.cars,R.form?null:p,dt);
  // ---- start lights: beeps, engines held down until lights out ----
  const cd=R.state==='count'&&!(R.intro>0);
  if(cd){const n=Math.max(0,Math.min(5,Math.floor((R.cd0??5.6)-R.cdown))),lit=R.cdown>0?n:0;   // a light a second, then the hold
    if(lit>a.lights)beep(lit);else if(lit===0&&a.lights>0)goCheer(a);a.lights=lit}
  else{if(a.lights>0&&R.state==='race')goCheer(a);a.lights=0}
  a.duck+=((cd&&R.cdown>0?0.3:1)-a.duck)*Math.min(1,dt*(cd?3:2.2));
  // the grid around you: engines being revved until the lights go out
  if(a.smp&&a.smp.revs){const on=R.state==='count'&&!R.form?.5*Math.max(.35,a.duck):0;if(on&&!a.revG){const l=loopOf(a.smp.revs),s=ctx.createBufferSource();s.buffer=l.buf;s.loop=true;s.loopStart=l.a;s.loopEnd=l.b;a.revG=ctx.createGain();a.revG.gain.value=0;s.connect(a.revG);a.revG.connect(a.engBus);s.start(0,l.a)}if(a.revG)a.revG.gain.setTargetAtTime(on,T,on?.4:.8)}
  // ---- player engine ----
  const tv=!!R.form,sp=tv?0:Math.hypot(p.vx,p.vy),kmh=sp*3.6,thr=p.done||p.dnf?0:(p.gasIn||0);
  let gi=gearInfo(kmh),rpm=gi.rpm;
  if(R.state==='count'||kmh<2)rpm=4200+thr*6500;   // on the grid: idle and revs
  if((p.dnf&&sp<2)||tv)rpm=0;   // formation lap on TV: your car is one of the cars around the camera
  const rest=!tv&&resting(p);if(a.rest&&!rest){a.fireT=T;starter()}a.rest=rest;   // out of the garage, or from it straight to the formation lap
  a.own=rest?Math.max(0,(a.own??0)-dt*3):1;if(rest)rpm*=.45+.55*a.own;
  const ft=T-(a.fireT??-9);let fl=1,ft2=thr;if(ft<FIRED&&!rest&&kmh<2+(tv?1e3:0)){const F=firing(ft);rpm=Math.max(F[0],thr*rpm);ft2=Math.max(thr,F[1]);fl=F[2]*(tv?1-ease((ft-1.2)/1):1)}
  const garage=!!R.sess&&!tv&&!!p.pit&&p.pit.phase==='garage';a.wall.frequency.setTargetAtTime(garage?650:a.open,T,garage?.12:.35);a.wallG.gain.setTargetAtTime(garage?.4:1,T,.3);
  if(gi.gear!==a.lastGear){if(a.lastGear!=='N'&&gi.gear!=='N'&&gi.gear>a.lastGear){a.eng.cut();if(a.seng)a.seng.cut()}a.lastGear=gi.gear}   // upshift: a short cut
  const ev=rpm?0.55*a.duck*a.own*fl:0;a.eng.set(Math.max(rpm,1),ft2,a.seng?ev*SYNTH_UNDER:ev);if(a.seng)a.seng.set(Math.max(rpm,1),ft2,ev);
  // lift at high rpm: crackles
  if(thr<0.1&&rpm>9000&&sp>30){a.pop+=dt*14;while(a.pop>1){a.pop--;if(Math.random()<0.5)pop(0.5)}}else a.pop=0;
  // ---- nearest AI cars: 3D engines with Doppler ----
  const near=R.cars.filter(c=>(c!==p||tv)&&!c.gone&&!resting(c)).map(c=>({c,d:Math.hypot(c.x-camera.position.x,c.y-camera.position.z)})).filter(o=>o.d<180).sort((x,y)=>x.d-y.d).slice(0,AI_VOICES);
  a.ai.forEach((v,i)=>{const sv=a.sai&&a.sai[i],o=near[i];if(!o){v.out.gain.setTargetAtTime(0,T,0.1);if(sv)sv.out.gain.setTargetAtTime(0,T,0.1);return}const c=o.c,s=Math.hypot(c.vx,c.vy);
    const dx=camera.position.x-c.x,dz=camera.position.z-c.y,dd=Math.max(1,Math.hypot(dx,dz)),toward=(c.vx*dx+c.vy*dz)/dd-((p.vx*dx+p.vy*dz)/dd)*0.0;
    const dop=Math.max(0.7,Math.min(1.4,343/(343-Math.max(-120,Math.min(120,toward)))));
    const ga=gearInfo(s*3.6),ct=c.done||c.dnf?0.15:(c.brakeIn>0.3?0.1:0.85);
    for(const P of sv?[v.pan,sv.pan]:[v.pan]){if(P.positionX){P.positionX.value=c.x;P.positionY.value=(c.zVis??c.z)+0.6;P.positionZ.value=c.y}else P.setPosition(c.x,(c.zVis??c.z)+0.6,c.y)}
    const av=(s<0.5&&c.dnf?0:0.9)*a.duck,ar=s<1?4200:ga.rpm;v.set(ar,ct,sv?av*SYNTH_UNDER:av,dop);if(sv)sv.set(ar,ct,av,dop)});
  // ---- rain on the car and the road, and the hiss of water off the tyres ----
  {const W=R.wx,rn=W?W.rain:0,wt=W?p.wetHere||0:0;if(!a.rainS&&(rn||wt)){const mk=(ty,f,Q)=>{const s=a.noise(),b=ctx.createBiquadFilter(),g=ctx.createGain();b.type=ty;b.frequency.value=f;b.Q.value=Q;g.gain.value=0;s.connect(b);b.connect(g);g.connect(a.trkBus);return{b,g}};a.rainS={hi:mk('highpass',3800,.5),lo:mk('bandpass',750,.5),sp:mk('bandpass',1700,.6)}}
   if(a.rainS){const q=a.rainS,v=Math.min(1,sp/70),off=p.inPit?.5:1;q.hi.g.gain.setTargetAtTime(rn*.05,T,.4);q.lo.g.gain.setTargetAtTime(rn*rn*.07,T,.4);q.sp.g.gain.setTargetAtTime(wt*v*v*.16*off,T,.12);q.sp.b.frequency.setTargetAtTime(1100+v*1500,T,.15)}}
  // ---- tyres, kerbs, gravel, wind (player) ----
  const B=a.bed,vl=Math.abs(-p.vx*Math.sin(p.h)+p.vy*Math.cos(p.h)),onTar=!p.off&&p.surf!=='s'&&p.surf!=='g';
  // slide (oversteer, spins): lateral speed; at the limit (c.load ~1) the tyres start to sing; past it (understeer) they scrub
  const ld=p.load||0,slide=Math.max(0,(vl-1.8)/5),edge=Math.max(0,(ld-0.9)/0.25);
  // lock-up: very hard braking at speed (a stab on the brake locks them for a moment; trail-braking into a turn keeps them
  // locked); not with the auto-brake assist, which brakes like ABS
  const bk=p.brakeIn||0,hard=bk>0.85&&sp>22&&R.autoBrake!==true;
  if(hard&&!a.bkWas&&sp>45)a.lkHold=0.45;a.bkWas=hard;a.lkHold=Math.max(0,(a.lkHold||0)-dt);
  const lock=onTar&&hard?Math.min(1,0.25+(a.lkHold>0?0.6:0)+Math.max(0,ld-0.6)*1.2+Math.max(0,1-Math.min(...(p.tw||[1])))*0.4):0;
  const sq=onTar&&sp>6?Math.min(1,slide+edge*0.45):0,scr=onTar&&sp>8?Math.min(1,Math.max(0,ld-1)*2.5):0;
  B.sqT.gain.setTargetAtTime(sq*0.09,T,0.04);B.sq.g.gain.setTargetAtTime(sq*0.16,T,0.05);B.sq2.g.gain.setTargetAtTime(sq*0.08,T,0.05);
  const sf=950+Math.min(500,vl*30)+edge*80;for(const[i,o]of B.sqO.entries())o.frequency.setTargetAtTime(sf*(i?1.013:1),T,0.06);
  B.sqB.frequency.setTargetAtTime(sf*1.15,T,0.06);B.sq.b.frequency.setTargetAtTime(sf*1.8+Math.random()*120,T,0.05);
  B.scrub.g.gain.setTargetAtTime(scr*Math.min(1,sp/40)*0.22,T,0.06);B.scrub.b.frequency.setTargetAtTime(450+sp*3,T,0.1);
  B.lkT.gain.setTargetAtTime(lock*0.13,T,lock?0.02:0.06);B.lkO.frequency.setTargetAtTime(620+sp*5,T,0.05);B.lkB.frequency.setTargetAtTime(1500+sp*9,T,0.05);
  B.jud.frequency.setTargetAtTime(Math.max(4,sp*0.48),T,0.05);
  // kerbs: which side's wheels are on one (the ground under each side's tyres, ~0.85 m either side of the centre line;
  // track s grows to the right), a pulse at speed / ~1.1 m stripe, louder and tighter with speed
  const G=R.track&&R.track.ground,kOn=[0,0];
  const ribs=!!(R.track&&R.track.__kerb)&&p.kerbOn!==undefined;   // built kerbs: the tyres' own kerb contact, one beat per rib (42 cm)
  if(ribs){if(!p.inPit&&sp>3){kOn[0]=p.kerbOn&5?1:0;kOn[1]=p.kerbOn&10?1:0}}
  else if(G&&!p.inPit&&sp>3){for(const k of[0,1]){const g=G.at(p.idx,p.t||0,(p.s||0)+(k?0.85:-0.85),R.track.step);kOn[k]=g&&g.kind==='k'?1:0}}
  else if(p.surf==='k'&&sp>3)kOn[0]=kOn[1]=1;
  B.lastK=kOn;
  B.kerb.forEach((K,k)=>{K.g.gain.setTargetAtTime(kOn[k]?(p.kerbSaus?0.5:0.34)*Math.min(1,0.3+sp/40):0,T,0.015);K.o.frequency.setTargetAtTime(Math.max(8,sp/(ribs?0.42*(p.kerbSaus?3:1):1.1)),T,0.03);K.lp.frequency.setTargetAtTime(140+sp*2.5,T,0.05)});
  // grass: a soft swish and the odd thump; gravel: a crunching band, a low rumble and grains of stone flicked up
  const grassOn=(p.surf==='g'||(p.off&&p.surf!=='s'))&&!p.inPit&&sp>2,gravOn=p.surf==='s'&&sp>1;
  const gv=Math.min(1,sp/45);
  B.grass.g.gain.setTargetAtTime(grassOn?0.1+0.2*gv:0,T,0.06);B.grassHi.g.gain.setTargetAtTime(grassOn?0.05*gv:0,T,0.06);
  B.grav.g.gain.setTargetAtTime(gravOn?0.08+0.2*gv:0,T,0.05);B.gravLo.g.gain.setTargetAtTime(gravOn?0.18+0.25*gv:0,T,0.05);
  if(gravOn){B.grain+=dt*(8+sp*2.2);while(B.grain>1){B.grain--;grain(0.12+0.18*gv,2600,0.025)}}else B.grain=0;
  if(grassOn){B.thump+=dt*(1+sp/10);while(B.thump>1){B.thump--;grain(0.25*gv+0.05,140,0.09)}}else B.thump=0;
  B.wind.g.gain.setTargetAtTime(Math.min(0.2,(sp/90)**2*0.2),T,0.2);B.wind.b.frequency.setTargetAtTime(380+sp*6,T,0.2);
  // ---- crowd: a bed that grows near the grandstands (main straight, first chicane, Parabolica); cheers at lights out
  // and as the player takes the flag (not before: it would give the winner away) ----
  const cn=crowdNear(R.track,camera.position.x,camera.position.z);a.cn=cn;
  // (narrow noise bands carry little energy: these gains are high on purpose)
  B.crowd.gain.setTargetAtTime(a.bedRec?0:0.05+cn*1.5,T,0.4);if(a.bedRec)a.bedRec.gain.setTargetAtTime(0.06+cn*0.95,T,0.4);
  // driving past a grandstand: the fans there cheer you by (once per stand, not more than every 6 s); an overtake in
  // front of them gets a bigger one
  const pos=position(p),now=ctx.currentTime;
  if(R.state==='race'&&!p.done&&!p.dnf&&Math.hypot(p.vx,p.vy)>15){
    if(cn>0.5&&(a.cnWas||0)<=0.5&&now>(a.cheerT||0)){a.cheerT=now+6;cheer(0.25+0.45*cn,3.5,'swell')}
    if(a.pos&&pos<a.pos&&cn>0.3&&now>(a.ovtT||0)){a.ovtT=now+4;a.cheerT=now+6;cheer(0.35+0.5*cn,4,'roar')}}
  a.cnWas=cn;a.pos=pos;
  if(a.gen!==R.gen){a.gen=R.gen;a.fin=new Set()}
  for(const c of R.cars)if(c.done&&!a.fin.has(c)){const first=!a.fin.size;a.fin.add(c);if(c===p)cheer(0.25+0.5*cn,first?6:4,first?'roar':'horns')}
  // ---- impacts: every car within ~150 m (louder for the player) ----
  for(const c of R.cars){const seq=c.impSeq||0,last=a.lastHit.get(c);if(seq===last)continue;a.lastHit.set(c,seq);if(last===undefined)continue;
    const d=Math.hypot(c.x-camera.position.x,c.y-camera.position.z),vol=c===p?1:Math.max(0,1-d/150)*0.8;
    const side=(c.x-camera.position.x)*-_f[2]+(c.y-camera.position.z)*_f[0];impact(c.impLast||8,vol,c===p?0:side/Math.max(8,d))}
}
export const sfxState=()=>A;   // debugging
