// Mist between the trees (Spa): soft banks that hang over the forest and in the hollows and drift slowly. Thin on a dry
// day, thick in the rain. Trees in front of a bank hide it, so the hills fall apart into layers.
// env.mist = [strength on a dry day, in full rain]; scene.userData.wx (weather.js) says how much rain there is
import * as THREE from 'three';
import{scene}from'../render.js';
function noise(){const N=128,D=new Uint8Array(N*N*4),rnd=(()=>{let s=77;return()=>(s=(s*16807)%2147483647)/2147483647})();let F=new Float32Array(N*N);
  for(let o=0,n=4,a=.5;o<5;o++,n*=2,a*=.55){const G=Float32Array.from({length:n*n},rnd),at=(i,j)=>G[(j%n)*n+i%n];for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*n,v=y/N*n,i=u|0,j=v|0,f=u-i,g=v-j,s=f*f*(3-2*f),t=g*g*(3-2*g);F[y*N+x]+=a*((at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t)}}
  F.forEach((v,i)=>{D[i*4]=D[i*4+1]=D[i*4+2]=D[i*4+3]=Math.min(255,v/1.1*255)});const t=new THREE.DataTexture(D,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
// A: the planting list (x,z 1/8 m, ground 1/32 m, height 1/64 m, kind), T: the track
export function buildMist(A,T,k){
  let s=4711;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,n=A.length/5,L=[],lap=T.pts.filter((_,i)=>i%6===0),got=new Map();
  for(let t=0;t<9000&&L.length<300;t++){const i=(rnd()*n|0)*5,x=A[i]/8,z=A[i+1]/8;let d=1e9;for(const p of lap)d=Math.min(d,Math.hypot(p[0]-x,p[1]-z));if(d<48||d>850)continue;
    const c=Math.round(x/95)+','+Math.round(z/95);if(got.has(c))continue;got.set(c,1);const g=A[i+2]/32,h=A[i+3]/64;L.push([x,g+h*(.35+rnd()*.5),z,90+rnd()*110,20+rnd()*22,rnd()])}
  const g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
  g.setAttribute('aP',new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(a=>a.slice(0,3))),3));g.setAttribute('aS',new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(a=>a.slice(3))),3));g.instanceCount=L.length;
  const tex=noise(),U={map:{value:tex},uCol:{value:new THREE.Color()},uK:{value:0},uT:{value:0},uFar:{value:2000}};
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:U,
    vertexShader:`attribute vec3 aP,aS;uniform float uT,uFar;varying vec2 vUv,vN;varying float vA;
      void main(){vUv=uv;vec3 p=aP+vec3(sin(uT*.021+aS.z*40.)*16.,sin(uT*.05+aS.z*17.)*1.5,cos(uT*.017+aS.z*23.)*16.);vec2 w=cameraPosition.xz-p.xz;float d=length(w);w/=max(d,1.);
        p+=vec3(w.y,0.,-w.x)*position.x*aS.x+vec3(0.,position.y*aS.y,0.);vN=vec2(uv.x*aS.x/75.+aS.z*9.+uT*.006,uv.y*aS.y/60.+aS.z*5.-uT*.002);
        vA=smoothstep(45.,150.,d)*(1.-smoothstep(uFar*.55,uFar,d));gl_Position=vA>.004?projectionMatrix*viewMatrix*vec4(p,1.):vec4(0.,0.,-2.,1.);}`,
    fragmentShader:`uniform sampler2D map;uniform vec3 uCol;uniform float uK;varying vec2 vUv,vN;varying float vA;
      void main(){vec2 e=vUv*2.-1.;float m=(1.-smoothstep(.25,1.,abs(e.x)))*(1.-smoothstep(.05,1.,abs(e.y)));float n=texture2D(map,vN).r*.65+texture2D(map,vN*2.3+.4).r*.35;
        float a=m*smoothstep(.28,.72,n+.18*m)*vA*uK;if(a<.004)discard;gl_FragColor=vec4(uCol,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  const o=new THREE.Mesh(g,m);o.name='mist';o.frustumCulled=false;o.renderOrder=3;o.userData.shadowSet=true;
  o.onBeforeRender=(r,sc,cam)=>{const w=scene.userData.wx||0;U.uT.value=performance.now()/1000%36000;U.uK.value=k[0]+(k[1]-k[0])*w;U.uFar.value=2600-1200*w;U.uCol.value.copy(scene.fog.color).multiplyScalar(1.12)};
  return{mesh:o,dispose(){g.dispose();m.dispose();tex.dispose()}}}
