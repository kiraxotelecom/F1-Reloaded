// Canadian flag, shared by the race suits and the car numbers
const LEAF=[[0,-0.5],[0.09,-0.335],[0.19,-0.365],[0.135,-0.07],[0.16,-0.055],[0.285,-0.195],[0.32,-0.12],[0.475,-0.145],[0.43,0.01],[0.5,0.06],[0.25,0.26],[0.27,0.36],[0.022,0.325],[0.022,0.5]];
export function canada(g,x,y,w,h,red='#d8202c',white='#f4f5f7'){
  g.fillStyle=white;g.fillRect(x,y,w,h);g.fillStyle=red;g.fillRect(x,y,w*0.25,h);g.fillRect(x+w*0.75,y,w*0.25,h);
  const s=Math.min(h*0.84,w*0.46),X=x+w/2,Y=y+h/2;g.beginPath();LEAF.forEach(([a,b],i)=>g[i?'lineTo':'moveTo'](X+a*s,Y+b*s));[...LEAF].reverse().forEach(([a,b])=>g.lineTo(X-a*s,Y+b*s));g.closePath();g.fill()}
