// A full grid with Kiraxo on it: one of the eleven real teams has to stay at home. The last choice is preselected.
import{cfg,saveCfg,playerDriver,playerTeam}from'../state.js';
import{ALL_TEAMS}from'../data/teams.js';
const CSS=`#m-sit{position:fixed;inset:0;z-index:40;display:none;align-items:center;justify-content:center;background:rgba(5,7,16,.86);font-family:inherit}
#m-sit.on{display:flex}#m-sit .bx{width:min(92vw,900px);text-align:center;color:#fff}
#m-sit h2{margin:0;font-size:clamp(22px,4vmin,40px);text-transform:uppercase}#m-sit p{margin:.5em 0 1.4em;opacity:.7;font-size:clamp(13px,2vmin,18px)}
#m-sit .ls{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
#m-sit .tm{width:clamp(96px,14vmin,132px);padding:12px 6px;background:rgba(255,255,255,.06);border:2px solid transparent;border-radius:10px;color:#fff;font:inherit;font-size:13px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:8px}
#m-sit .tm img{width:62%;aspect-ratio:1}#m-sit .tm.on{border-color:#19c8b4;background:rgba(25,200,180,.18)}
#m-sit button:focus-visible,#m-sit .tm:focus{outline:3px solid #fff;outline-offset:2px}
#m-sit .go{margin-top:1.6em;padding:14px 44px;font:inherit;font-weight:700;font-size:18px;text-transform:uppercase;border:0;border-radius:8px;background:#19c8b4;color:#04121c;cursor:pointer}`;
export function createSitOut(root){
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const box=document.createElement('div');box.id='m-sit';root.appendChild(box);
  let next=null,pick='',asked='';
  const key=()=>playerDriver().code+'/'+playerTeam();
  const close=()=>{box.classList.remove('on');box.innerHTML='';next=null};
  box.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;
    if(b.dataset.out){pick=b.dataset.out;box.querySelectorAll('.tm').forEach(x=>x.classList.toggle('on',x===b));box.querySelector('.go').focus({preventScroll:true});return}
    const then=next;cfg.sitOut=pick;saveCfg();asked=key();close();then&&then()});
  return{box,close,
    get on(){return box.classList.contains('on')},
    // full: the race about to be set up has all 22 cars. then() carries on, at once when there is nothing to ask
    ask(full,then,again){const me=playerTeam(),home=playerDriver().team;
      if(!full||(me!=='kiraxo'&&home!=='kiraxo')||(!again&&asked===key())){then&&then();return}
      const L=ALL_TEAMS.filter(t=>t.id!=='kiraxo'&&t.id!==me&&t.id!==home);pick=L.some(t=>t.id===cfg.sitOut)?cfg.sitOut:L.some(t=>t.id==='cadillac')?'cadillac':L.at(-1).id;next=then||null;
      box.innerHTML=`<div class="bx" role="dialog" aria-label="Which team sits out?"><h2 class="wd">Which team sits out?</h2><p>Kiraxo takes its place on the 22-car grid.</p><div class="ls">${L.map(t=>`<button class="tm${t.id===pick?' on':''}" data-out="${t.id}"><img src="assets/ui/teams/round/${t.id}.webp" alt="">${t.name}</button>`).join('')}</div><button class="go">Confirm</button></div>`;
      box.classList.add('on');box.querySelector('.go').focus({preventScroll:true})}};
}
