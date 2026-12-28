// Opening film "Lights Out", before the home screen: start picture and prompt, 33 s film, title, home menu.
//  - assets/ui/intro/film.mp4 holds picture and sound; the title is live text that lands on the home screen's own logo
//  - the press on the start picture also gives the browser its go for sound. After that any key, click or controller button skips
//  - whole film every time the game is opened, only the title when an open game is reloaded. ?intro=1 plays it, ?intro=0 leaves it out
// While it runs, window.bindCapture keeps menus and controller handling still (the switch used when binding keys).
import{cfg}from'../state.js';
import{activePad,padButtons}from'../input.js';

const DIR='assets/ui/intro/',KEY='f1r.intro',TITLE=25.8,HAND=30.92,FADE=900;
const CSS=`#intro{--u:min(.0926vh,.066vw);position:fixed;inset:0;z-index:90;overflow:hidden;cursor:none;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
html.wf #intro{font-family:"Reloaded UI","Segoe UI",Roboto,Helvetica,Arial,sans-serif}
#intro>*{position:absolute}#intro :is(.st,video){inset:0;width:100%;height:100%;object-fit:cover}
#introbk{position:fixed;inset:0;z-index:89;background:#030304;transition:opacity ${FADE}ms cubic-bezier(.4,0,.3,1)}#introbk.out{opacity:0}#intro.out{mix-blend-mode:screen}#intro .st{opacity:0;transition:opacity .9s}#intro .st.on{opacity:1}
#intro video{opacity:0}#intro video.on{opacity:1}
#intro .pr{left:0;right:0;bottom:calc(92*var(--u));text-align:center;font-size:max(15px,calc(30*var(--u)));font-weight:600;color:#e9ebef;animation:inpr 2.6s ease-in-out .5s infinite both}
#intro .sk{right:calc(72*var(--u));bottom:calc(50*var(--u));font-size:max(13px,calc(26*var(--u)));line-height:1.2;font-weight:600;color:#e9ebef;opacity:0;transition:opacity .6s}#intro .sk.on{opacity:.8}
@keyframes inpr{0%,100%{opacity:.35}45%,60%{opacity:1}}
#intro .ti{left:0;right:0;top:50%;margin-top:-.5em;text-align:center;font-size:min(9.25vw,17vh);font-weight:900;font-stretch:150%;font-variation-settings:"wdth" 150;line-height:1;white-space:nowrap;opacity:0;text-shadow:0 0 .4em #0008}
html.wf #intro .ti{font-variation-settings:"opsz" 14;letter-spacing:.022em;font-size:min(8.6vw,17vh)}
#intro .by{left:50%;top:calc(50% + 125*var(--u));width:calc(800*var(--u));margin-left:calc(-400*var(--u));opacity:0}
#intro .ti span{display:inline-block;transform-origin:0 0}#intro .ti .f{color:#ff1e12;margin-right:.3em}
#intro.cut,#introbk.cut{transition:opacity .35s;opacity:0}`;

let on=false;
export const introOn=()=>on;   // the menu music waits for the end

export function playIntro(){
  const ask=new URLSearchParams(location.search).get('intro');
  if(ask==='0')return;
  // the mark goes when the window closes; a browser that brings closed windows back keeps it, so the page must also be a reload
  let seen=false;try{seen=!!sessionStorage.getItem(KEY)&&performance.getEntriesByType('navigation')[0]?.type==='reload'}catch(e){}
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,full=ask==='1'||!calm&&!seen;
  const css=document.createElement('style');css.textContent=CSS;document.head.append(css);
  const el=document.createElement('div');el.id='intro';
  const bk=document.createElement('div');bk.id='introbk';   // the black behind it, apart: the film's light is laid over the menu while this fades
  el.innerHTML=`${full?`<img class="st" alt=""><video playsinline preload="auto"></video><div class="pr">Press any button to start</div><div class="sk">Press any button to skip</div>`:''}<div class="ti" role="img" aria-label="F1 Reloaded"><span class="f">F1</span><span class="r">RELOADED</span></div><img class="by" src="${DIR}by.webp" alt="A game by Kirabo Isa Bilal">`;
  document.getElementById('game').append(bk,el);
  const q=s=>el.querySelector(s),ti=q('.ti'),v=q('video');
  on=true;window.bindCapture=true;
  let stage='wait',raf=0,pad=null,t0=0,last=0,moved=0,titled=false,keyDown='';

  function title(){if(titled)return;titled=true;q('.sk')?.classList.remove('on');
    ti.animate([{opacity:0,transform:'scale(1.5)',filter:'blur(14px)'},{opacity:1,filter:'blur(0)',offset:.3},{opacity:1,transform:'scale(1)',filter:'blur(0)'}],{duration:900,easing:'cubic-bezier(.08,.8,.16,1)',fill:'forwards'});
    q('.by').animate([{opacity:0,transform:'translateY(45%)'},{opacity:1,transform:'none'}],{duration:700,easing:'ease-out',delay:full&&stage==='film'?2200:900,fill:'forwards'})}
  // the title flies onto the logo of the home screen, which plays its own entrance underneath
  function hand(){if(stage==='hand')return;stage='hand';
    const home=document.getElementById('m-main'),a=document.activeElement;
    if(home.classList.contains('on')){home.classList.remove('on');void home.offsetWidth;home.classList.add('on');if(home.contains(a))a.focus({preventScroll:true})}
    const logo=home.querySelector('.logo'),to=logo&&logo.querySelector('span'),r=q('.ti .r');
    if(to&&to.offsetWidth){const A=r.getBoundingClientRect(),B=to.getBoundingClientRect(),k=B.width/A.width,opt={duration:FADE,easing:'cubic-bezier(.6,0,.1,1)',fill:'forwards'};
      ti.style.textShadow='none';q('.by').animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'});
      r.animate([{transform:'none'},{transform:`translate(${B.left-A.left}px,${B.top-A.top}px) scale(${k})`}],opt);
      q('.ti .f').animate([{opacity:1},{opacity:0,offset:.35},{opacity:0}],opt);
      logo.animate([{opacity:0},{opacity:0,offset:.93},{opacity:1}],{duration:FADE})}
    el.classList.add('out');bk.classList.add('out');setTimeout(end,FADE+30)}
  function end(){if(stage==='end')return;stage='end';ti.style.display=q('.by').style.display='none';on=false;window.bindCapture=false;bk.remove();el.style.pointerEvents='none';el.style.cursor='';
    // the launch rings out under the menu
    const done=()=>{cancelAnimationFrame(raf);if(v){v.pause();v.removeAttribute('src');v.load()}el.remove();css.remove();for(const[k,f]of L)removeEventListener(k,f,true)};
    if(v&&!v.paused&&!v.ended&&!el.classList.contains('cut')){v.onended=done;setTimeout(done,2500)}else done()}
  function skip(){if(stage==='hand'||stage==='end'||stage==='cut')return;stage='cut';el.classList.add('cut');bk.classList.add('cut');
    if(v){const g=v.volume,s=performance.now(),f=()=>{const k=1-(performance.now()-s)/300;v.volume=Math.max(0,g*k);if(k>0)requestAnimationFrame(f)};f()}
    setTimeout(end,360)}
  function start(){stage='film';t0=last=performance.now();q('.pr').remove();v.muted=!!cfg.mute;v.volume=Math.min(1,cfg.vSfx??.8);
    const go=()=>{if(stage!=='film')return;v.classList.add('on');q('.st')?.remove();try{sessionStorage.setItem(KEY,'1')}catch(e){}};
    v.play().then(go,()=>{v.muted=true;v.play().then(go,brief)})}   // no sound allowed yet (some controllers): silent rather than nothing
  function brief(){if(stage!=='film'&&stage!=='wait')return;stage='brief';t0=performance.now();if(v){v.pause();v.classList.remove('on')}const s=q('.st'),p=q('.pr');if(s)s.remove();if(p)p.remove();title()}
  function press(){if(stage==='wait')start();else skip()}

  // every key, click and controller button belongs to the intro until it has gone
  const eat=e=>{e.stopImmediatePropagation();if(e.cancelable&&e.type!=='touchstart')e.preventDefault()};
  const L=[['keydown',e=>{if(!on&&!(e.repeat&&e.key===keyDown))return;if(e.metaKey||e.ctrlKey||e.altKey||/^(Meta|Control|Alt|Shift|F\d+)$/.test(e.key))return;eat(e);if(on&&!e.repeat){keyDown=e.key;press()}}],
    ['pointerdown',e=>{if(on){eat(e);press()}}],...['pointerup','click','wheel','contextmenu'].map(k=>[k,e=>{if(on)eat(e)}])];
  for(const[k,f]of L)addEventListener(k,f,{capture:true,passive:false});

  function tick(now){raf=requestAnimationFrame(tick);
    const gp=activePad(),B=gp?padButtons(gp).map(Boolean):[];if(on&&pad&&B.some((b,i)=>b&&!pad[i])){document.body.classList.add('pad');press()}pad=gp?B:pad&&[];
    if(stage==='brief'&&now-t0>3000)hand();
    if(stage==='film'){const t=v.currentTime;if(t!==moved){moved=t;last=now}
      if(t>1.2&&t<TITLE)q('.sk').classList.add('on');   // in the black bar under the film, gone when the title arrives
      if(t>=TITLE)title();if(t>=HAND||v.ended)hand();
      else if(now-last>(t?2500:4000)&&!document.hidden)t>TITLE?hand():brief()}}   // the film is not coming: the title alone
  raf=requestAnimationFrame(tick);
  if(full){const s=q('.st');s.onload=()=>s.classList.add('on');s.src=DIR+'start.jpg';v.onerror=()=>brief();v.src=DIR+'film.mp4'}
  else brief()}
