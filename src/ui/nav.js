// Moving a highlight about a screen with the arrow keys, the d-pad or the left stick (menus, settings, garage, grid, results).
const box=e=>(e.closest('.bar,.tgl')||e).getBoundingClientRect();
export const focusables=s=>s?[...s.querySelectorAll('button:not([disabled]),input:not([type=file]),[data-scroll]')].filter(b=>b.offsetParent!==null&&getComputedStyle(b).visibility!=='hidden'):[];
// the nearest one in a direction: the gap between the edges first, then how far it is out of line
export function pick(els,a,dx,dy){const r=box(a);let best=null,bd=1/0;
  for(const e of els){if(e===a)continue;const q=box(e),h=!!dx;
    const c=h?(q.left+q.right-r.left-r.right)/2*dx:(q.top+q.bottom-r.top-r.bottom)/2*dy;if(c<=4)continue;
    const gap=h?(dx>0?q.left-r.right:r.left-q.right):(dy>0?q.top-r.bottom:r.top-q.bottom);
    const off=h?Math.max(0,q.top-r.bottom,r.top-q.bottom):Math.max(0,q.left-r.right,r.left-q.right),mid=h?Math.abs(q.top+q.bottom-r.top-r.bottom)/2:Math.abs(q.left+q.right-r.left-r.right)/2;
    if(gap<-Math.min(h?r.width:r.height,h?q.width:q.height)*.6)continue;   // the two lie over each other in this direction
    const d=Math.max(0,gap)+off*2.5+mid*.3;if(d<bd){bd=d;best=e}}
  return best}
export const stepRange=(s,k)=>{k>0?s.stepUp():s.stepDown();s.dispatchEvent(new Event('input',{bubbles:true}))};
