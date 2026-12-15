// In-race HUD on the 2D canvas.
import{position}from'./state.js';

export function fmt(t){if(t==null)return'--:--.---';const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(3)}

export function drawHud(ctx,view,R){
  const{W,H,DPR}=view,p=R.player,r=R.rival,T=R.track;
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);
  if(!p)return;
  const kmh=Math.round(Math.hypot(p.vx,p.vy)*3.6);
  ctx.fillStyle='rgba(10,22,38,.66)';ctx.fillRect(10,10,200,98);
  ctx.fillStyle='#f2e91a';ctx.font='700 16px sans-serif';ctx.textAlign='left';
  ctx.fillText('LAP '+Math.min(p.lap+1,R.laps)+'/'+R.laps,20,32);
  ctx.fillStyle='#fff';ctx.font='600 15px monospace';
  ctx.fillText('Time '+fmt(R.state==='race'||R.state==='end'?R.raceT-p.lapStart:0),20,54);
  ctx.fillText('Best '+fmt(p.best),20,74);
  ctx.fillText('P'+position(p)+'/'+R.cars.length+'   '+kmh+' km/h',20,94);
  if(p.off){ctx.fillStyle='#e82536';ctx.fillText('OFF TRACK',140,32)}
  // minimap
  {const mw=110,mh=110,mx=W-mw-10,my=10,b=T.bounds;
    const s=Math.min((mw-10)/(b.maxx-b.minx),(mh-10)/(b.maxy-b.miny)),X=x=>mx+5+(x-b.minx)*s,Y=y=>my+5+(y-b.miny)*s;
    ctx.fillStyle='rgba(10,22,38,.66)';ctx.fillRect(mx,my,mw,mh);ctx.strokeStyle='#999';ctx.lineWidth=2;ctx.beginPath();
    T.pts.forEach((q,i)=>i?ctx.lineTo(X(q[0]),Y(q[1])):ctx.moveTo(X(q[0]),Y(q[1])));ctx.closePath();ctx.stroke();
    for(const c of[...R.cars].reverse()){ctx.fillStyle=c.color;ctx.beginPath();ctx.arc(X(c.x),Y(c.y),4,0,7);ctx.fill()}}
  ctx.textAlign='center';
  if(R.state==='count'){ctx.fillStyle='#fff';ctx.font='800 90px sans-serif';ctx.fillText(R.cdown>0.2?Math.ceil(R.cdown-0.2)||'GO':'GO',W/2,H*0.35)}
  else if(R.state==='race'&&R.raceT<1){ctx.fillStyle='#0aa64c';ctx.font='800 80px sans-serif';ctx.fillText('GO!',W/2,H*0.35)}
  if(R.state==='end'){ctx.fillStyle='rgba(10,22,38,.8)';ctx.fillRect(0,H*0.2,W,H*0.35);
    const won=!r.done||p.finT<=r.finT;
    ctx.fillStyle='#f2e91a';ctx.font='800 44px sans-serif';ctx.fillText(won?'YOU WIN! P1':'FINISHED P2',W/2,H*0.31);
    ctx.fillStyle='#fff';ctx.font='600 18px sans-serif';ctx.fillText('Race '+fmt(p.finT)+'  ·  Best lap '+fmt(p.best),W/2,H*0.38);
    ctx.fillText('Tap here or press R to race again',W/2,H*0.46)}
}
