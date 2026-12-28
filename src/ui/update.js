// "Update available" on the home screen and the What's new panel. The changes stand in news.json, newest first: add an entry
// {id, date, items: [["new" | "better" | "fixed", title, text]]} before every publish.
//  - the game is open and a new version comes out: the notice, once its code is on the device; Update now restarts the game
//  - the game has updated itself since the last visit: the panel, once
import{newVersion,initVersion}from'../offline.js';
import{introOn}from'./intro.js';
import{profile}from'../rewards.js';
const KEY='f1r.news',MAX=5,EVERY=15*60e3,esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const seen=v=>{try{if(v)localStorage.setItem(KEY,v);return localStorage.getItem(KEY)}catch(e){return v||'-'}};
const load=async q=>{const r=await fetch('news.json'+q,{cache:'no-cache'});if(!r.ok)throw 0;return r.json()};
// what the player has not read yet (somebody who has never seen the panel: all of it), the newest changes only
const unread=L=>{const s=seen(),i=L.findIndex(n=>n.id===s);return i<0?L:L.slice(0,i)};
export function initUpdate(root,home){
  const box=document.createElement('div');box.id='upw';box.setAttribute('role','dialog');box.setAttribute('aria-label','What’s new');root.append(box);
  let on=false,from=null,next=null,busy=false,last=0;
  const main=home.querySelector('.hme'),bar=document.createElement('div');bar.className='upn';bar.setAttribute('role','status');main.before(bar);
  const count=L=>L.reduce((a,n)=>a+n.items.length,0);
  function open(L,upd){if(!L.length)return;const it=L.flatMap(n=>n.items).slice(0,MAX);from=document.activeElement;on=true;
    box.innerHTML=`<div class="bx"><i class="hbar"></i><i class="hbar r"></i><h2 class="wd">What’s new</h2><p class="upd">Update of ${esc(L[0].date)}</p><ul>${it.map(([k,t,s])=>`<li><em class="wd ${k==='new'?'':'f'}">${k==='new'?'New':k==='fixed'?'Fixed':'Better'}</em><div><b>${esc(t)}</b><span>${esc(s)}</span></div></li>`).join('')}</ul><div class="ft">${upd?'<button class="wd" data-uplater>Later</button><button class="wd go" data-upnow>Update now</button>':'<button class="wd go" data-uplater>Continue</button>'}</div></div>`;
    box.classList.add('on');box.querySelector('.go').focus({preventScroll:true});if(!upd)seen(L[0].id)}
  function close(){on=false;box.classList.remove('on');box.innerHTML='';if(from&&from.isConnected)from.focus({preventScroll:true})}
  function notice(L){const n=count(L);bar.innerHTML=`<i></i><p><b class="wd">Update available</b><small>${n?n+(n>1?' changes':' change')+', ready to use':'Ready to use'}</small></p><button class="wd" data-upd>${n?'What’s new':'Update now'} ›</button>`;bar.classList.add('on')}
  const go=()=>{if(next&&next.length)seen(next[0].id);location.reload()};
  root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.upd!=null)next&&next.length?open(next,true):go();else if(d.uplater!=null)close();else if(d.upnow!=null){b.textContent='Restarting…';go()}});
  const atHome=()=>root.classList.contains('on')&&home.classList.contains('on')&&!introOn()&&!window.bindCapture&&document.getElementById('set').style.display!=='block';
  // only while the menus are open: a race is never disturbed, and nothing is downloaded beside it
  async function look(force){if(next||busy||!root.classList.contains('on')||document.hidden||(!force&&Date.now()-last<60e3))return;busy=true;last=Date.now();
    try{if(await newVersion()){let L=[];try{L=unread(await load('?new'))}catch(e){}next=L;notice(L)}}finally{busy=false}}
  addEventListener('online',()=>look(true));document.addEventListener('visibilitychange',()=>look());setInterval(()=>{if(Date.now()-last>EVERY)look(true)},30e3);
  (async()=>{await new Promise(r=>setTimeout(r,2500));await initVersion();
    try{const L=await load('');if(L.length){const n=unread(L);if(!seen()&&!profile.races)seen(L[0].id);   // a new player: nothing to compare with
      else if(n.length){const t=setInterval(()=>{if(on||!atHome())return;clearInterval(t);open(n,false)},700)}}}catch(e){}
    setTimeout(()=>look(true),20e3)})();
  return{box,get on(){return on},close}}
