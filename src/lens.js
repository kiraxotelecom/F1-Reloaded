// Water on the camera lens in the rain: irregular drops, dense towards the edges of the screen and rare in the middle, that
// bend and flip the picture behind them, come and go, and are blown outwards at speed. Drawn over the finished frame
// (a copy of it is what the drops refract), so it works at every quality level.
import * as THREE from 'three';
const S=512;
// one tileable sheet of drops: RG surface slope, B when the drop appears (0 first .. 1 only when soaked), A its shape
function dropSheet(){const D=new Uint8Array(S*S*4),F=new Float32Array(S*S);let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<S*S;i++){D[i*4]=D[i*4+1]=128;D[i*4+2]=255}
  for(let k=0;k<620;k++){const R=2.2+22*Math.pow(r(),5),cx=r()*S,cy=r()*S,when=r()*225|0,L=[[0,0,R]];
    for(let q=0,n=R>5?2+r()*4|0:1;q<n;q++){const a=r()*6.283,d=R*(.35+r()*.75);L.push([Math.cos(a)*d,Math.sin(a)*d*1.15,R*(.35+r()*.5)])}
    const B=Math.ceil(R*2.1);for(let y=-B;y<=B;y++)for(let x=-B;x<=B;x++){let f=0,gx=0,gy=0;
      for(const[a,b,q]of L){const dx=x-a,dy=y-b,u=1-(dx*dx+dy*dy)/(q*q*1.5);if(u>0){f+=u*u;gx+=4*u*dx/(q*q*1.5);gy+=4*u*dy/(q*q*1.5)}}
      if(f<.12)continue;const i=(((cy+y|0)+S)%S)*S+((cx+x|0)+S)%S;if(f<F[i])continue;F[i]=f;const m=Math.min(1,(f-.12)/Math.min(.3,1.6/R)),g=Math.hypot(gx,gy)*R*.42,e=g>1?1/g:1,o=i*4;
      D[o]=128+127*Math.max(-1,Math.min(1,gx*R*.42*e));D[o+1]=128+127*Math.max(-1,Math.min(1,gy*R*.42*e));D[o+2]=when;D[o+3]=255*m}}
  const t=new THREE.DataTexture(D,S,S);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t}

export function createLens(renderer){
  const sheet=dropSheet(),size=new THREE.Vector2(),zero=new THREE.Vector2();let copy=null,k=0,t=0;
  const U={tF:{value:null},tD:{value:sheet},uK:{value:0},uT:{value:0},uV:{value:0},uA:{value:1.6}};
  const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D tF,tD;uniform float uK,uT,uV,uA;varying vec2 vUv;
      vec3 drops(vec2 p,float sc,float i,float amt){float q=uT/7.+i*.37,n=floor(q),f=fract(q);vec2 o=fract(sin(vec2(n*12.99+i*7.1,n*78.23+i*3.7))*43758.5);
        vec4 d=texture2D(tD,p*sc*(1.-.10*f*uV)+o+vec2(0.,f*.03));float a=d.a*smoothstep(d.b,d.b+.05,amt*smoothstep(0.,.12,f)*smoothstep(1.,.8,f));return vec3(d.rg*2.-1.,a);}
      void main(){vec2 c=vUv-.5,p=c*vec2(uA,1.);float e=smoothstep(.5,1.22,length(c*vec2(2.,1.75))),amt=uK*mix(.035,1.05,e*e*(1.6-.6*e));
        vec2 n=vec2(0.);float a=0.;vec3 d;
        d=drops(p,2.1,0.,amt);n=mix(n,d.xy,d.z);a=max(a,d.z);
        d=drops(p.yx,1.3,1.,amt*.85);n=mix(n,d.yx,d.z);a=max(a,d.z);
        d=drops(p,.62,2.,(amt-.25)*1.1);n=mix(n,d.xy,d.z);a=max(a,d.z);
        if(a<.01)discard;
        vec3 q=texture2D(tF,clamp(vUv-n*vec2(1./uA,1.)*.11,.002,.998)).rgb;float r=dot(n,n);
        q=q*(1.06-.42*r*r)+vec3(.30)*pow(max(dot(n,normalize(vec2(-.5,.85))),0.),7.);gl_FragColor=vec4(q,a*.94);}`});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m);mesh.frustumCulled=false;const sc=new THREE.Scene();sc.add(mesh);const cam=new THREE.Camera();
  // rain 0..1, v: speed m/s, extra: spray from a car close ahead 0..1. Call after the frame is drawn, before the mirror
  return{draw(dt,rain,v,extra=0){const to=Math.min(1,(rain>.03?.12+.88*Math.max(rain*.45,(rain-.15)/.85):0)+extra*.35);k+=(to-k)*Math.min(1,dt/(to>k?2.5:5));if(k<.02)return;
      t+=dt*(1+Math.min(1,v/70));renderer.getDrawingBufferSize(size);const w=size.x|0,h=size.y|0;
      if(!copy||copy.image.width!==w||copy.image.height!==h){copy&&copy.dispose();copy=new THREE.FramebufferTexture(w,h);copy.minFilter=copy.magFilter=THREE.LinearFilter;U.tF.value=copy}
      renderer.copyFramebufferToTexture(zero,copy);U.uK.value=k;U.uT.value=t;U.uV.value=Math.min(1,v/70);U.uA.value=w/h;
      const ac=renderer.autoClear;renderer.autoClear=false;renderer.render(sc,cam);renderer.autoClear=ac},
    dispose(){copy&&copy.dispose();sheet.dispose();m.dispose();mesh.geometry.dispose()}}}
