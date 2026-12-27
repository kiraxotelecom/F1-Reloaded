// Small national flags as inline SVG (own simplified drawings, 3:2), so they render the same on every OS
// (Windows browsers show flag emoji as two letters). Used by the timing tower, driver cards and circuits (tracks.js).
const H=(...c)=>c.map((col,i)=>`<rect y="${i*20/c.length}" width="30" height="${20/c.length+0.1}" fill="${col}"/>`).join('');
const V=(...c)=>c.map((col,i)=>`<rect x="${i*10}" width="10.1" height="20" fill="${col}"/>`).join('');
const UJ=(w,h)=>`<g transform="scale(${w/30},${h/20})"><rect width="30" height="20" fill="#012169"/><path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.5"/>
 <path d="M15 0V20M0 10H30" stroke="#fff" stroke-width="6"/><path d="M15 0V20M0 10H30" stroke="#c8102e" stroke-width="3.4"/></g>`;
const star=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const F={
  BEL:V('#000','#fdda24','#ef3340'),  NED:H('#ae1c28','#fff','#21468b'),FRA:V('#0055a4','#fff','#ef4135'),ITA:V('#009246','#fff','#ce2b37'),MON:H('#ce1126','#fff'),
  GER:H('#000','#dd0000','#ffce00'),ESP:`<rect width="30" height="20" fill="#aa151b"/><rect y="5" width="30" height="10" fill="#f1bf00"/>`,
  ARG:H('#74acdf','#fff','#74acdf')+star(15,10,1.8,'#f6b40e'),MEX:V('#006847','#fff','#ce1126')+star(15,10,2,'#8c6239'),
  THA:`<rect width="30" height="20" fill="#a51931"/><rect y="3.3" width="30" height="13.4" fill="#f4f5f8"/><rect y="6.7" width="30" height="6.6" fill="#2d2a4a"/>`,
  FIN:`<rect width="30" height="20" fill="#fff"/><path d="M11 0V20M0 10H30" stroke="#002f6c" stroke-width="5"/>`,
  CAN:`<rect width="30" height="20" fill="#fff"/><rect width="7.5" height="20" fill="#d52b1e"/><rect x="22.5" width="7.5" height="20" fill="#d52b1e"/><path d="M15 4l2 4 2-1-1 4 2 1-5 3-5-3 2-1-1-4 2 1z" fill="#d52b1e"/>`,
  BRA:`<rect width="30" height="20" fill="#009c3b"/><path d="M15 2.5L27 10 15 17.5 3 10z" fill="#ffdf00"/>${star(15,10,4.2,'#002776')}`,
  BRN:`<rect width="30" height="20" fill="#ce1126"/><path d="M0 0H8L13 2 8 4 13 6 8 8 13 10 8 12 13 14 8 16 13 18 8 20H0z" fill="#fff"/>`,
  SGP:`<rect width="30" height="20" fill="#fff"/><rect width="30" height="10" fill="#ee2536"/><circle cx="6.6" cy="5" r="3.7" fill="#fff"/><circle cx="8.3" cy="5" r="3.7" fill="#ee2536"/>`+[0,1,2,3,4].map(i=>{const a=i*1.2566-1.5708,P=[];for(let k=0;k<10;k++){const b=k*.6283-1.5708,r=k%2?.4:1;P.push((9.9+2.2*Math.cos(a)+r*Math.cos(b)).toFixed(2)+' '+(5.1+2.2*Math.sin(a)+r*Math.sin(b)).toFixed(2))}return`<path d="M${P.join('L')}z" fill="#fff"/>`}).join(''),
  UAE:H('#00732f','#fff','#000')+'<rect width="8" height="20" fill="#f00"/>',
  GBR:UJ(30,20),
  UGA:H('#000','#fcdc04','#d90000','#000','#fcdc04','#d90000')+'<circle cx="15" cy="10" r="4" fill="#fff"/><path d="M13.6 8.2q-.8-1 .3-1.4.9 0 .7 1.3l.5 1.3q2.4 0 2.3 2l-1.7 0 .1 1.6-.5 0-.2-1.6q-1.6-.3-1.5-3.2z" fill="#3a3d45"/><path d="M13.9 6.6l-.7-.7.9.3.2-.8.2.8.8-.3-.6.7z" fill="#d9a400"/>',
  AUS:`<rect width="30" height="20" fill="#012169"/>${UJ(15,10)}${star(7.5,15.5,1.8,'#fff')}${star(22.5,4,1,'#fff')}${star(19.5,9,1,'#fff')}${star(25.5,8,1,'#fff')}${star(22.5,16,1.1,'#fff')}`,
  NZL:`<rect width="30" height="20" fill="#012169"/>${UJ(15,10)}${star(22.5,4.5,1.1,'#c8102e')}${star(19.5,9.5,1.1,'#c8102e')}${star(25.5,8.5,1.1,'#c8102e')}${star(22.5,16,1.2,'#c8102e')}`,
};
export const flagSVG=code=>F[code]?`<svg class="flag" viewBox="0 0 30 20" preserveAspectRatio="none">${F[code]}</svg>`:'';
