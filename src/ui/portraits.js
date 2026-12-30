// Head-and-shoulders pictures of the drivers, one sheet of 6 x 4 (assets/ui/drivers/portraits.webp), used on the results and the podium's screens.
const ORDER='VER HAD LAW LIN LEC HAM RUS ANT NOR PIA ALO STR GAS COL ALB SAI HUL BOR OCO BEA PER BOT KIR NAK'.split(' '),URL_='assets/ui/drivers/portraits.webp',S=288;
let sheet=null;
export const portraitSheet=()=>sheet||(sheet=new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>{sheet=null;no(new Error('portraits'))};i.src=URL_}));
export const hasPortrait=code=>ORDER.includes(code);
export const drawPortrait=(g,img,code,x,y,s)=>{const k=ORDER.indexOf(code);if(k>=0)g.drawImage(img,k%6*S,(k/6|0)*S,S,S,x,y,s,s)};
// an element showing one of them; the class sets its size
export const portraitTag=(code,cls,bg='')=>{const k=ORDER.indexOf(code);return k<0?'':`<u class="${cls}" style="${bg}"><s style="background-image:url(${URL_});background-position:${k%6*20}% ${(k/6|0)*100/3}%"></s></u>`};
