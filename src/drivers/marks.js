// Team marks drawn as shapes (sharp at any size, no font needed). mark(g,name,x,y,w,h,colour,edge): fitted into the box, centred.
const ALPINE_A=[[[127,365],[378,198],[338,302],[495,302],[900,18],[992,18],[888,302],[1050,302],[960,365],[863,365],[828,466],[735,466],[770,365],[525,365],[388,466],[268,466],[405,365]],[[620,302],[850,143],[795,302]]];
const poly=(p,sh,s,dx,dy)=>{for(const c of sh){c.forEach(([x,y],i)=>p[i?'lineTo':'moveTo'](dx+x*s,dy+y*s));p.closePath()}};
// wide capitals, 126 high: [advance, shapes]
const T=26,L={A:[196,[[[0,126],[82,0],[114,0],[196,126],[162,126],[143,96],[53,96],[34,126]],[[69,72],[127,72],[98,26]]]],L:[136,[[[0,0],[28,0],[28,102],[136,102],[136,126],[0,126]]]],I:[28,[[[0,0],[28,0],[28,126],[0,126]]]],
  P:[168,[[[0,0],[130,0],[156,10],[168,30],[168,56],[156,76],[130,86],[28,86],[28,126],[0,126]],[[28,23],[28,63],[126,63],[140,54],[140,32],[126,23]]]],
  N:[168,[[[0,0],[32,0],[140,88],[140,0],[168,0],[168,126],[136,126],[28,38],[28,126],[0,126]]]],E:[152,[[[0,0],[152,0],[152,23],[28,23],[28,51],[148,51],[148,74],[28,74],[28,103],[152,103],[152,126],[0,126]]]]};
export function mark(g,name,x,y,w,h,col='#fff',edge=null,ew=0){
  const p=new Path2D();
  if(name==='alpineA'){const s=Math.min(w/923,h/448);poly(p,ALPINE_A,s,x+(w-923*s)/2-127*s,y+(h-448*s)/2-18*s)}
  else{const gap=62,W=[...name].reduce((a,c)=>a+L[c][0]+gap,-gap),s=Math.min(w/W,h/126);let cx=x+(w-W*s)/2;const y0=y+(h-126*s)/2;for(const c of name){poly(p,L[c][1],s,cx,y0);cx+=(L[c][0]+gap)*s}}
  if(edge){g.save();g.lineJoin='round';g.strokeStyle=edge;g.lineWidth=ew;g.stroke(p);g.restore()}
  g.fillStyle=col;g.fill(p,'evenodd')}
