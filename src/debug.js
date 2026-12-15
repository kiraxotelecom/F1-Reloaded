// ?debug overlay: fps, worst frame, draw calls, triangles, GPU objects, pixel ratio.
export function initDebug(renderer){
  if(!/[?&]debug\b/.test(location.search))return()=>{};
  const el=document.createElement('div');el.id='dbg';document.getElementById('game').appendChild(el);
  let frames=0,t0=performance.now(),prev=t0,worst=0;
  return()=>{const now=performance.now();worst=Math.max(worst,now-prev);prev=now;frames++;
    if(now-t0<500)return;
    const i=renderer.info,fps=frames*1000/(now-t0);
    el.textContent=`${fps.toFixed(0)} fps · worst ${worst.toFixed(0)} ms\n${i.render.calls} calls · ${(i.render.triangles/1000).toFixed(1)}k tris\n${i.memory.geometries} geo · ${i.memory.textures} tex · dpr ${renderer.getPixelRatio()}`;
    frames=0;t0=now;worst=0};
}
