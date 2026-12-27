// After a pause the race stands still for three seconds more, so that the player can get back on the controls (main.js)
const CSS=`.h-resume{position:absolute;left:50%;top:calc(var(--my) + 152*var(--u));transform:translateX(-50%);box-sizing:border-box;width:calc(212*var(--u));padding:calc(16*var(--u)) calc(18*var(--u)) calc(18*var(--u));border-radius:10px;background:#0b0c0f;border:1px solid rgba(255,255,255,.12);box-shadow:0 10px 30px rgba(0,0,0,.5);text-align:center;color:#fff;display:none}
.h-resume.on{display:block}.h-resume span{display:block;font:700 max(calc(16*var(--u)),10px)/1 var(--uf);color:#c9ccd8}
.h-resume b{display:block;margin:calc(8*var(--u)) 0 calc(12*var(--u));font:900 calc(112*var(--u))/1 var(--uf);font-variant-numeric:tabular-nums}
.h-resume div{display:flex;gap:calc(8*var(--u))}.h-resume i{flex:1;height:calc(10*var(--u));border-radius:2px;background:#2a0505}.h-resume i.lit{background:#ff1a0a}
#hud:has(.h-resume.on) :is(.h-lights,.h-pitsel,.h-banner){visibility:hidden}`;   // they stand in the same place
let box=null,shown=0;
// n: the seconds left, 3 2 1; 0 takes it away
export function showResume(n){if(n===shown)return;shown=n;
  if(!box){const c=document.createElement('style');c.textContent=CSS;document.head.append(c);box=document.createElement('div');box.className='h-resume';box.innerHTML='<span>Get ready</span><b></b><div><i></i><i></i><i></i></div>';document.getElementById('hud').append(box)}
  box.classList.toggle('on',n>0);if(n){box.querySelector('b').textContent=n;box.querySelectorAll('i').forEach((e,i)=>e.classList.toggle('lit',i<n))}}
