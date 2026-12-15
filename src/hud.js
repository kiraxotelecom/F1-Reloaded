// In-race HUD on the 2D canvas.
import{position}from'./state.js';

export function fmt(t){if(t==null)return'--:--.---';const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(3)}
const fs=t=>t==null?'--.---':t.toFixed(3);

let mapFor=null,mapPath=null,mapScale=null;
function minimap(ctx,W,R){
  const T=R.track,mw=130,mh=130,mx=W-mw-10,my=10,b=T.bounds;
  if(mapFor!==T){mapFor=T;const s=Math.min((mw-14)/(b.maxx-b.minx),(mh-14)/(b.maxy-b.miny));
    const ox=(mw-(b.maxx-b.minx)*s)/2,oy=(mh-(b.maxy-b.miny)*s)/2;
    mapScale={X:x=>ox+(x-b.minx)*s,Y:y=>oy+(y-b.miny)*s};
    mapPath=new Path2D();T.pts.forEach((q,i)=>i?mapPath.lineTo(mapScale.X(q[0]),mapScale.Y(q[1])):mapPath.moveTo(mapScale.X(q[0]),mapScale.Y(q[1])));mapPath.closePath()}
  ctx.fillStyle='rgba(10,22,38,.66)';ctx.fillRect(mx,my,mw,mh);
  ctx.save();ctx.translate(mx,my);ctx.strokeStyle='#ccc';ctx.lineWidth=2.5;ctx.stroke(mapPath);
  const s0=T.pts[0];ctx.fillStyle='#fff';ctx.fillRect(mapScale.X(s0[0])-3,mapScale.Y(s0[1])-3,6,6);
  for(const c of[...R.cars].reverse()){ctx.fillStyle=c.color;ctx.beginPath();ctx.arc(mapScale.X(c.x),mapScale.Y(c.y),4,0,7);ctx.fill()}
  ctx.restore();
}

function sectors(ctx,W,R){
  const p=R.player,x=W-140-10-200,y=10,live=R.state==='race'||R.state==='end';
  ctx.fillStyle='rgba(10,22,38,.66)';ctx.fillRect(x,y,190,74);
  ctx.font='600 12px monospace';ctx.textAlign='center';
  for(let k=0;k<3;k++){const cx=x+32+k*63;
    let t=p.cur[k],col='#fff';
    if(t==null&&k===p.sec&&live)t=R.raceT-p.secStart,col='#9ab';                 // running sector
    else if(t==null&&p.last)t=p.last[k],col='#9ab';                                // previous lap
    if(t!=null&&col==='#fff'&&p.bestSec[k]!=null&&t<=p.bestSec[k]+1e-6)col='#3ddc5a'; // personal best
    ctx.fillStyle='#f2e91a';ctx.fillText('S'+(k+1),cx,y+18);
    ctx.fillStyle=col;ctx.fillText(fs(t),cx,y+36);
    ctx.fillStyle='#bbb';ctx.fillText(fs(p.bestSec[k]),cx,y+54)}
  ctx.fillStyle='#bbb';ctx.textAlign='left';ctx.font='600 11px sans-serif';ctx.fillText('best',x+4,y+68);
}

export function drawHud(ctx,view,R){
  const{W,H,DPR}=view,p=R.player;
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  if(!p)return;
  const kmh=Math.round(Math.hypot(p.vx,p.vy)*3.6);
  ctx.fillStyle='rgba(10,22,38,.66)';ctx.fillRect(10,10,210,118);
  ctx.textAlign='left';ctx.fillStyle='#fff';ctx.font='600 12px sans-serif';
  ctx.fillText((R.track.info.flag||'')+' '+R.track.name.toUpperCase(),20,28);
  ctx.fillStyle='#f2e91a';ctx.font='700 16px sans-serif';
  ctx.fillText('LAP '+Math.min(p.lap+1,R.laps)+'/'+R.laps,20,50);
  ctx.fillStyle='#fff';ctx.font='600 15px monospace';
  ctx.fillText('Time '+fmt(R.state==='race'||R.state==='end'?R.raceT-p.lapStart:0),20,72);
  ctx.fillText('Best '+fmt(p.best),20,92);
  ctx.fillText('P'+position(p)+'/'+R.cars.length+'   '+kmh+' km/h',20,114);
  if(p.off){ctx.fillStyle='#e82536';ctx.fillText('OFF TRACK',140,50)}
  else if(p.boost){ctx.fillStyle='#38d7ff';ctx.font='700 13px sans-serif';ctx.fillText('OVERTAKE',140,50)}
  else if(p.tow){ctx.fillStyle='#9ab';ctx.font='700 13px sans-serif';ctx.fillText('SLIPSTREAM',132,50)}
  minimap(ctx,W,R);
  if(W>=640)sectors(ctx,W,R);
  ctx.textAlign='center';
  if(R.state==='count'){ctx.fillStyle='#fff';ctx.font='800 90px sans-serif';ctx.fillText(R.cdown>0.2?Math.ceil(R.cdown-0.2)||'GO':'GO',W/2,H*0.35)}
  else if(R.state==='race'&&R.raceT<1){ctx.fillStyle='#0aa64c';ctx.font='800 80px sans-serif';ctx.fillText('GO!',W/2,H*0.35)}
  if(R.state==='end'){ctx.fillStyle='rgba(10,22,38,.8)';ctx.fillRect(0,H*0.2,W,H*0.35);
    const pos=p.finPos||position(p);
    ctx.fillStyle='#f2e91a';ctx.font='800 44px sans-serif';ctx.fillText(pos===1?'YOU WIN! P1':'FINISHED P'+pos+' / '+R.cars.length,W/2,H*0.31);
    ctx.fillStyle='#fff';ctx.font='600 18px sans-serif';ctx.fillText('Race '+fmt(p.finT)+'  ·  Best lap '+fmt(p.best),W/2,H*0.38);
    ctx.fillText('Tap here or press R to race again',W/2,H*0.46)}
}
