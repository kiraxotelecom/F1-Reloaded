// Las Vegas at night: the pictures on the Sphere, the dancing fountains of the hotel lake, the lit wheel and the light beams
import * as THREE from 'three';
const END='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',now=()=>performance.now()/1000%3600;
// the words that run round the Sphere, drawn once
function words(own){const c=document.createElement('canvas');c.width=2048;c.height=256;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,2048,256);g.fillStyle='#fff';g.textBaseline='middle';g.textAlign='center';g.font='900 150px Gotham,Montserrat,Arial,sans-serif';g.fillText('LAS VEGAS',512,134,900);g.fillText('GRAND PRIX',1536,134,900);
  const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.anisotropy=8;own.push(t);return t}
const SPHERE=`uniform float t;uniform sampler2D w;varying vec2 q;varying vec3 P;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float no(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=dot(i,vec3(1.,57.,113.));
  vec4 a=fract(sin(vec4(n,n+1.,n+57.,n+58.))*43758.5453),b=fract(sin(vec4(n,n+1.,n+57.,n+58.)+113.)*43758.5453);vec4 c=mix(a,b,f.z);vec2 d=mix(c.xy,c.zw,f.y);return mix(d.x,d.y,f.x);}
float fb(vec3 p){return no(p)*.55+no(p*2.1+3.1)*.28+no(p*4.3+7.7)*.17;}
// 0 flowing neon
vec3 flow(){float a=fb(P*2.2+vec3(0.,-t*.10,t*.07)),b=fb(P*2.6+a*2.4+vec3(t*.05,0.,4.));vec3 c=mix(vec3(.10,.02,.55),vec3(.95,.03,.55),smoothstep(.35,.62,b));c=mix(c,vec3(.0,.62,1.),smoothstep(.55,.72,a));return c*(.35+1.3*smoothstep(.3,.75,b));}
// 1 the moon, turning slowly
vec3 moon(){float a=t*.03;vec3 p=vec3(P.x*cos(a)-P.z*sin(a),P.y,P.x*sin(a)+P.z*cos(a));float m=fb(p*2.3),f=fb(p*8.);vec3 c=mix(vec3(.17,.19,.26),vec3(.86,.88,.95),smoothstep(.36,.60,m)*.8+.2*f);
  for(int i=0;i<7;i++){float k=float(i);vec3 d=normalize(vec3(h2(vec2(k,1.))-.5,h2(vec2(k,2.))*1.1-.35,h2(vec2(k,3.))-.5));float r=.10+.12*h2(vec2(k,4.)),e=length(p-d)/r;c*=1.-.45*smoothstep(1.,.72,e);c+=.30*smoothstep(.16,0.,abs(e-1.));}return c*.78;}
// 2 a smiling face to four sides, which looks about and winks
vec3 face(){float u=fract(q.x*4.+.5)-.5,v=(q.y-.60)*3.1;vec2 p=vec2(u*1.45,v),lo=vec2(sin(t*.7)*.07,0.);vec3 c=mix(vec3(1.,.42,.01),vec3(1.,.74,.05),smoothstep(-.9,.7,v));
  float wk=step(.93,sin(t*.9)),ey=min(length((p-lo-vec2(-.24,.16))*vec2(1.,.62)),wk>.5?max(abs(p.y-.16-.04*cos((p.x-.24)*12.))*3.2,abs(p.x-.24)*.85):length((p-lo-vec2(.24,.16))*vec2(1.,.62)))-.085;
  c=mix(c,vec3(.07,.025,.01),1.-smoothstep(0.,.02,ey));float m=length(p-vec2(0.,-.02)),mo=max(m-.46,p.y+.12);c=mix(c,vec3(.24,.01,.02),1.-smoothstep(0.,.02,mo));c=mix(c,vec3(1.,.95,.9),(1.-smoothstep(0.,.02,max(mo,-p.y-.24))));
  float ck=min(length((p-vec2(-.50,-.08))*vec2(1.,1.3)),length((p-vec2(.50,-.08))*vec2(1.,1.3)));c=mix(c,vec3(1.,.12,.10),.55*(1.-smoothstep(.06,.16,ck)));return c*.92;}
// 3 a chequered flag in the wind with the words round it
vec3 flag(){float s=sin(q.x*50.+t*1.6)*.010+sin(q.x*19.-t*1.1)*.016;vec2 p=vec2(q.x*44.,(q.y+s)*24.);float k=mod(floor(p.x)+floor(p.y),2.);vec3 c=mix(vec3(.02,.02,.035),vec3(.88),k)*(.72+.28*sin(q.x*50.+t*1.6));
  float b=(q.y-.56)/.13;if(b>0.&&b<1.){float x=texture2D(w,vec2(q.x*2.-t*.012,b)).r;c=mix(vec3(.60,.0,.16),vec3(1.),x);}c=mix(c,vec3(1.,.05,.45),smoothstep(.008,0.,min(abs(q.y-.555),abs(q.y-.695))));return c;}
// 4 fireworks
vec3 works(){vec3 c=mix(vec3(.010,.008,.05),vec3(.04,.01,.10),q.y);for(int i=0;i<9;i++){float k=float(i),T=t*.42+k*.37,n=floor(T),f=fract(T);vec2 o=vec2(h2(vec2(k,n)),.56+.28*h2(vec2(n,k+5.))),d=(q-o);d.x=(fract(d.x+.5)-.5)*2.6;float r=length(d),a=atan(d.y,d.x),R=.20*sqrt(f),sp=pow(abs(cos(a*9.+k)),22.);
   vec3 h=.55+.45*cos(6.283*(h2(vec2(k,n+9.))+vec3(0.,.33,.67)));c+=h*(sp*smoothstep(R,R*.35,r)*smoothstep(0.,R*.5+.001,r)*1.5+.10*smoothstep(.03,0.,abs(r-R)))*(1.-f)*(1.-f)*1.9;}return c;}
vec3 art(float n){return n<.5?flow():n<1.5?moon():n<2.5?face():n<3.5?flag():works();}
void main(){float T=t/14.,n=mod(floor(T),5.),f=fract(T);vec3 c=art(n);float x=smoothstep(.90,1.,f);if(x>0.){float e=step(h2(floor(q*vec2(160.,80.))),x);c=mix(c,art(mod(n+1.,5.)),e);}
  vec2 g=fract(q*vec2(520.,300.))-.5;float px=fwidth(q.x*520.);c*=mix(1.12*smoothstep(.55,.28,length(g)),.74,smoothstep(.10,.38,px));   // the lamps of the skin, close by
  c*=1.22*mix(.62,1.,smoothstep(.10,.30,q.y));gl_FragColor=vec4(c,1.);`+END;
function jets(L,own){   // one strip for every jet, turned to the camera: foot, lean, height, place in the dance
  const P=[],A=[],S=[],I=[],n=7;L.forEach((j,i)=>{for(let k=0;k<=n;k++)for(const s of[-1,1]){P.push(j[0],j[1],j[2]);A.push(j[3],j[4],j[5],j[6]);S.push(s,k/n,j[7])}const b=i*2*(n+1);for(let k=0;k<n;k++){const v=b+k*2;I.push(v,v+1,v+2,v+2,v+1,v+3)}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('a',new THREE.Float32BufferAttribute(A,4));g.setAttribute('s',new THREE.Float32BufferAttribute(S,3));g.setIndex(I);
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{t:{value:0}},
    vertexShader:`attribute vec4 a;attribute vec3 s;uniform float t;varying vec3 v;void main(){float u=s.y,big=s.z,ph=a.w,beat=mod(t,48.);
      float w=beat<16.?.5+.5*sin(ph*6.283*2.-t*1.5):beat<32.?pow(.5+.5*sin(ph*6.283+t*.9),2.):.55+.45*sin(t*1.9)*cos(ph*6.283*4.);
      if(big>.5)w=smoothstep(.55,1.,sin(t*.45+floor(ph*3.)*1.4));float H=a.z*(.16+.84*w),sway=sin(t*1.1+ph*9.)*.5+.5;
      vec3 p=position;p.y+=H*(1.-(1.-u)*(1.-u));p.xz+=a.xy*H*u*u*(.16+.30*sway);vec3 d=normalize(cross(vec3(0.,1.,0.),cameraPosition-p));p+=d*s.x*(.45+u*(big>.5?3.4:1.9));v=vec3(s.x,u,H/a.z);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float t;varying vec3 v;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}void main(){float e=1.-v.x*v.x,g=.7+.3*h(floor(vec2(v.x*3.,v.y*22.-t*9.)));float k=e*g*(1.-smoothstep(.62,1.,v.y))*mix(1.15,.42,v.y);gl_FragColor=vec4(vec3(1.,.84,.60)*k*.50*smoothstep(.02,.2,v.z),1.);`+END});
  const o=new THREE.Mesh(g,m);o.name='fountains';o.frustumCulled=false;o.renderOrder=4;o.onBeforeRender=()=>{m.uniforms.t.value=now()};own.push(g,m);return o}
export function vegasShow(T,root,LK,own){
  const at=(m)=>{const i=T.M(Math.round(m/5)),p=T.pts[i],q=T.pts[T.M(i+1)],l=Math.hypot(q[0]-p[0],q[1]-p[1]);return[p[0],p[1],-(q[1]-p[1])/l,(q[0]-p[0])/l,T.elev[i]]};   // place, unit vector to the right, height
  const g0=x=>x*.99918;
  root.traverse(o=>{if(!o.isMesh||o.material.name!=='sphere_art')return;const old=o.material,m=new THREE.ShaderMaterial({uniforms:{t:{value:0},w:{value:words(own)}},vertexShader:'varying vec2 q;varying vec3 P;void main(){q=vec2(uv.x,1.-uv.y);float a=uv.x*6.28318,e=(.5-uv.y)*3.14159;P=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:SPHERE,toneMapped:true});
    m.name='sphere_live';o.material=m;old.dispose();own.push(m);o.castShadow=false;o.onBeforeRender=()=>{m.uniforms.t.value=now()}});
  const w=LK.water;if(w){const[x,y,z]=w,L=[];
    for(let i=0;i<84;i++){const a=(i/83-.5)*2.5;L.push([x+18+Math.cos(a)*34,y,z+Math.sin(a)*112,Math.cos(a)*.5,Math.sin(a)*.5,24,i/84,0])}      // the long arc towards the Strip
    for(const[c,r,n]of[[-62,20,30],[0,27,40],[62,20,30]])for(let i=0;i<n;i++){const a=i/n*6.2832;L.push([x+8+Math.cos(a)*r,y,z+c+Math.sin(a)*r,-Math.cos(a)*.7,-Math.sin(a)*.7,19,i/n,0])}
    for(let i=0;i<15;i++)L.push([x+14+((i%2)*7),y,z-98+i*14,0,0,66,i/15,1]);root.add(jets(L,own))}
  const b=at(-20),c=at(60),B=[];for(const[q,o,lx,lz]of[[b,-34,-.35,.30],[b,-40,.30,-.25],[c,-34,-.15,-.40],[c,-40,.45,.20]])B.push([q[0]+q[2]*o,q[4]+21,q[1]+q[3]*o,lx,lz,760]);
  B.push([g0(-864),105,g0(2287),0,0,2600],[g0(-864),105,g0(2287),.01,0,2600]);
  LK.show={wheel:{at:[g0(-150),LK.hub,g0(-262)],n:[1,0],r:77,c:[.50,.16,1]},beamC:[.34,.46,1],beams:B};
}
