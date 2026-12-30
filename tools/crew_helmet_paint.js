// paints one crew helmet (1024 x 512, u = 180..-180 degrees round the head, v = +90..-60 up and down)
const W=1024,H=512,X=t=>(180-t)/360*W,Y=p=>(90-p)/150*H,cos=p=>Math.cos(p*Math.PI/180);
// base, second, line, chin, visor (light, dark), strip, strip ink, style
export const PAINT={
 ferrari:{b:'#c00a18',s:'#f4f2ee',l:'#ffcf0a',c:'#a00814',v:['#c96a2a','#2a0a10'],k:'#f4f2ee',i:'#111',m:'crown'},
 red_bull:{b:'#121c3d',s:'#d81f2c',l:'#fdb913',c:'#0b1228',v:['#5a7ad8','#0a1230'],k:'#0b1228',i:'#fff',m:'slash'},
 racing_bulls:{b:'#f2f3f6',s:'#1b43c0',l:'#e0202c',c:'#e4e6ea',v:['#4f86e8','#0a1a46'],k:'#1b43c0',i:'#fff',m:'slash'},
 mercedes:{b:'#0c0e12',s:'#00c8ae',l:'#c9ced4',c:'#14171c',v:['#2fc9b8','#04201f'],k:'#0c0e12',i:'#00d7b6',m:'halo'},
 mclaren:{b:'#f2700c',s:'#111317',l:'#35b8e8',c:'#111317',v:['#e0a040','#1a1008'],k:'#111317',i:'#ff8000',m:'slash'},
 aston_martin:{b:'#03544d',s:'#0a2f2c',l:'#cedc00',c:'#023a36',v:['#9fc83a','#06201a'],k:'#cedc00',i:'#02332f',m:'halo'},
 alpine:{b:'#0a62b0',s:'#f07fb4',l:'#ffffff',c:'#084a8a',v:['#e07ab8','#1a1440'],k:'#f07fb4',i:'#0a2a55',m:'crown'},
 williams:{b:'#0d2350',s:'#1f7ae0',l:'#eef2f8',c:'#0a1a3c',v:['#4aa8f0','#08183a'],k:'#eef2f8',i:'#0d2350',m:'slash'},
 haas:{b:'#f1f1ef',s:'#16181b',l:'#dc0a24',c:'#16181b',v:['#c04a4a','#170a0c'],k:'#dc0a24',i:'#fff',m:'crown'},
 audi:{b:'#b9bcc0',s:'#15171a',l:'#f50537',c:'#15171a',v:['#d06050','#160808'],k:'#15171a',i:'#fff',m:'halo'},
 kiraxo:{b:'#0a2c40',s:'#6b3fc0',l:'#22c4c0',c:'#071a2a',v:['#35c8d8','#140a3a'],k:'#eef2f8',i:'#0a1440',m:'slash'},
 cadillac:{b:'#121316',s:'#eceef0',l:'#b99a4a',c:'#1b1d21',v:['#c9b070','#15120a'],k:'#eceef0',i:'#121316',m:'split'}};
export function paint(id,logo){const P=PAINT[id],cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const fill=(c,pts)=>{g.fillStyle=c;for(const o of[-W,0,W]){g.beginPath();pts.forEach(([t,p],i)=>g[i?'lineTo':'moveTo'](X(t)+o,Y(p)));g.closePath();g.fill()}},
    line=(c,w,pts)=>{g.strokeStyle=c;g.lineWidth=w;g.lineJoin='round';for(const o of[-W,0,W]){g.beginPath();pts.forEach(([t,p],i)=>g[i?'lineTo':'moveTo'](X(t)+o,Y(p)));g.stroke()}},
    both=f=>{f(1);f(-1)},smooth=(P,n=10)=>{const o=[];for(let i=0;i<P.length-1;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(P.length-1,i+2)];for(let k=0;k<n;k++){const t=k/n,q=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);o.push([q(0),q(1)])}}o.push(P[P.length-1]);return o};
  // a band over the crown: keeps its width although the picture narrows to the top; w0 at the brow, w1 at the back
  const band=(c,w0,w1,from=18,to=6)=>{const L=[],Q=[];const top=w=>Math.acos(w/90)*180/Math.PI,m=(w0+w1)/2,pt=top(m);for(let p=from;p<pt;p+=2){const w=w0+(m-w0)*(p-from)/(pt-from);L.push([w/cos(p),p])}L.push([90,pt]);fill(c,[...L,[180,89],[180,90],[-180,90],[-180,89],...L.map(([t,p])=>[-t,p]).reverse()]);
      Q.push([90,pt]);for(let p=Math.floor(pt);p>=to;p-=2){const w=w1+(m-w1)*(p-to)/(pt-to);Q.push([180-w/cos(p),p])}Q.push([180-w1/cos(to),to]);const q=Q.filter(q=>q[0]>=90);fill(c,[...q,[180,to],[180,90],[90,90]]);fill(c,[...q.map(([t,p])=>[-t,p]),[-180,to],[-180,90],[-90,90]])};
  g.fillStyle=P.b;g.fillRect(0,0,W,H);
  if(P.m==='crown'){band(P.l,16.2,21.5);band(P.b,14.8,20);band(P.s,13,18);
    both(s=>{fill(P.s,smooth([[s*62,-15],[s*95,-12],[s*130,-19],[s*160,-34]]).concat([[s*160,-37],[s*120,-28],[s*92,-20],[s*62,-19]]));line(P.l,2.4,smooth([[s*62,-22],[s*92,-23.5],[s*122,-32],[s*150,-41]]))})}
  if(P.m==='slash'){both(s=>{fill(P.s,[...smooth([[s*50,24],[s*84,27],[s*118,38],[s*150,54],[s*180,64]]),[s*180,40],...smooth([[s*180,40],[s*150,30],[s*118,12],[s*96,-2],[s*88,-14]]),[s*88,14]]);
      line(P.l,4,smooth([[s*50,27],[s*84,30.5],[s*118,42],[s*150,59],[s*180,70]]));line(P.l,2.4,smooth([[s*92,-18],[s*100,-4.5],[s*120,8],[s*150,25.5],[s*180,35]]));
      fill(P.s,[[s*70,-20],[s*104,-16],[s*140,-30],[s*140,-60],[s*60,-60]])});band(P.l,3.4,3.4);band(P.b,2,2)}
  if(P.m==='halo'){both(s=>{fill(P.s,[...smooth([[s*0,25],[s*40,26],[s*78,25],[s*98,14],[s*108,2],[s*128,-6],[s*180,-9]]),[s*180,-3],...smooth([[s*180,-3],[s*130,1],[s*113,9],[s*102,21],[s*80,32],[s*40,33.5],[s*0,32]])]);
      line(P.l,2.6,smooth([[s*0,36],[s*40,37.4],[s*82,36],[s*106,24],[s*117,12.5],[s*132,5],[s*180,1]]));fill(P.s,[[s*62,-21],[s*100,-18],[s*150,-31],[s*150,-34],[s*100,-22.5],[s*62,-24.5]])});band(P.l,5.2,8,37);band(P.b,3.8,6.6,37)}
  if(P.m==='split'){fill(P.s,[[0,90],[180,90],[180,-60],[0,-60]]);line(P.l,5,[[0,90],[0,-60]]);line(P.l,5,[[180,90],[180,-60]]);line(P.l,5,[[-180,90],[-180,-60]])}
  // chin bar in its own colour, and a fine line over it
  if(P.m!=='split')both(s=>fill(P.c,[[0,-15],[s*50,-15],...smooth([[s*50,-15],[s*60,-22],[s*58,-34],[s*64,-60]]),[0,-60]]));
  both(s=>line(P.l,2.4,smooth([[s*52,-14],[s*62,-22],[s*60,-34],[s*66,-52]])));
  // shade at the edge below, as if the lacquer were a little dirty there
  {const q=g.createLinearGradient(0,Y(-20),0,Y(-46));q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(0,0,0,.34)');g.fillStyle=q;g.fillRect(0,Y(-20),W,H)}
  // logo on both sides, behind the visor, and names
  const badge=(t,p,r)=>{const rx=r/360*W/cos(p),ry=r/150*H;for(const o of[-W,0,W]){g.save();g.translate(X(t)+o,Y(p));g.beginPath();g.ellipse(0,0,rx*1.09,ry*1.09,0,0,7);g.fillStyle='rgba(255,255,255,.95)';g.fill();g.beginPath();g.ellipse(0,0,rx,ry,0,0,7);g.clip();g.drawImage(logo,-rx,-ry,rx*2,ry*2);g.restore()}};badge(121,13.5,12.5);badge(-121,13.5,12.5);
  const text=(s,t,p,h,c,o={})=>{const px=h/150*H;for(const q of[-W,0,W]){g.save();g.translate(X(t)+q,Y(p));g.scale(W/360/(H/150)/cos(p),1);g.font=`${px}px "Gotham Black"`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;g.fillText(s,0,px*.05);g.restore()}};
  // visor: tinted, lighter above, and the strip along its top
  {const a=Y(26),b=Y(-14),q=g.createLinearGradient(0,a,0,b);q.addColorStop(0,P.v[0]);q.addColorStop(.42,P.v[0]);q.addColorStop(.75,P.v[1]);q.addColorStop(1,P.v[1]);g.save();g.beginPath();
    const e=[];for(let t=-92;t<=92;t+=2){const u=Math.abs(t),cy=4.2+.00081*Math.min(u,90)**2-2*Math.max(0,Math.min(1,(u-55)/40)),hh=17.5-3.2*Math.max(0,Math.min(1,(u-40)/52));e.push([t,cy,hh])}
    e.forEach(([t,c,h],i)=>g[i?'lineTo':'moveTo'](X(t),Y(c+h+.6)));e.reverse().forEach(([t,c,h])=>g.lineTo(X(t),Y(c-h-.6)));g.closePath();g.clip();g.fillStyle=q;g.fillRect(0,a-9,W,b-a+30);g.fillStyle=P.k;g.fillRect(0,0,W,Y(15.1));g.fillStyle=P.l;g.fillRect(0,Y(15.1)-1.5,W,2.4);g.restore()}
  text('KiraVault',0,18.3,5.4,P.i);
  const dark=c=>{const n=parseInt(c.slice(1),16);return(n>>16)*.3+(n>>8&255)*.59+(n&255)*.11<120};
  return cv}
