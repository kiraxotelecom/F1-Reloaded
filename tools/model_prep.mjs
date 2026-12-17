// Cut a circuit model down to the phone budget before gltf-transform optimize (textures, quantize, join).
//   GT_DEPS=<folder with @gltf-transform/core,functions,extensions + meshoptimizer installed> \
//   node tools/model_prep.mjs <source.glb> <out.glb> <track id>
// then: npx @gltf-transform/cli@4 optimize <out.glb> assets/tracks/<id>.glb --compress quantize --texture-compress webp
//         --texture-size 512 --simplify false
// Settings per track in tools/model_tracks.json (prep; material names): drop = removed; ratio = simplify to that share of triangles (normals dropped first so
// hard-edged parts weld and collapse, then recomputed); thin = [share, near m]: separate pieces (tree cards, poles,
// marshal posts) further than `near` from the track keep only that share; sloppy = ratio with the topology-ignoring
// simplifier (far buildings); keep = never simplified (road, kerbs, lines).
// Everything else is simplified at DEFAULT ratio (terrain: locked borders, no gaps between pieces); simplify:false = none.
import{createRequire}from'module';
import{readFileSync}from'fs';
const req=createRequire((process.env.GT_DEPS||'.')+'/');
const{NodeIO}=req('@gltf-transform/core'),{ALL_EXTENSIONS}=req('@gltf-transform/extensions');
const{simplifyPrimitive,weldPrimitive,prune,normals}=req('@gltf-transform/functions'),{MeshoptSimplifier}=req('meshoptimizer');

const PREP=Object.fromEntries(Object.entries(JSON.parse(readFileSync(new URL('./model_tracks.json',import.meta.url)))).filter(([k,v])=>v.prep).map(([k,v])=>[k,{...v.prep,scale:v.scale}]));
const DEFAULT=0.5;

const[,,src,out,id]=process.argv,cfg=PREP[id];if(!cfg)throw new Error('no PREP entry for '+id);
const track=JSON.parse(readFileSync(new URL(`../src/track/data/${id}.json`,import.meta.url)));
const BK=50,buckets=new Set();for(const[x,z]of track.pts)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)buckets.add(Math.floor(x/BK+dx)*100003+Math.floor(z/BK+dz));
const near=(x,z,NEAR)=>{if(NEAR<=0)return false;if(!buckets.has(Math.floor(x/BK)*100003+Math.floor(z/BK)))return false;for(const p of track.pts)if((p[0]-x)**2+(p[1]-z)**2<NEAR*NEAR)return true;return false};

await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),doc=await io.read(src),root=doc.getRoot();
const tris=p=>{const i=p.getIndices();return(i?i.getCount():p.getAttribute('POSITION').getCount())/3};
let before=0,after=0;const per={};
const owner=new Map();for(const n of root.listNodes()){const m=n.getMesh();if(m)owner.set(m,n)}
for(const mesh of root.listMeshes())for(const prim of mesh.listPrimitives()){
  const name=prim.getMaterial()?.getName()||'',t0=tris(prim);before+=t0;
  if((cfg.drop||[]).includes(name)){prim.dispose();per[name]=[t0,0];continue}
  if(cfg.ratio?.[name]){prim.setAttribute('NORMAL',null);prim.setAttribute('TANGENT',null)}
  if(cfg.plain?.includes(name))for(const s of prim.listSemantics())if(s.startsWith('TEXCOORD')){const a=prim.getAttribute(s),z=new Float32Array(a.getCount()*2).fill(0.5);a.setArray(z)}
  weldPrimitive(prim,{});
  if(cfg.sloppy?.[name]){sloppy(prim,cfg.sloppy[name])}
  else if(cfg.thin?.[name]){thin(prim,owner.get(mesh),...cfg.thin[name])}
  else if(cfg.simplify!==false&&!(cfg.keep||[]).includes(name)){const r=cfg.ratio?.[name]??DEFAULT;
    const lock=(cfg.terrain||[]).includes(name);   // terrain pieces meet each other: keep their borders (no gaps)
    simplifyPrimitive(prim,{simplifier:MeshoptSimplifier,ratio:r,error:lock?0.002:0.01,lockBorder:lock})}
  const t1=tris(prim);after+=t1;per[name]=[(per[name]?.[0]||0)+t0,(per[name]?.[1]||0)+t1]}
// sloppy: meshoptimizer's topology-ignoring simplifier (buildings whose UV seams stop the normal one); vertices stay
function sloppy(prim,ratio){
  const idx=prim.getIndices(),pos=prim.getAttribute('POSITION'),n=pos.getCount(),P=new Float32Array(n*3),v=[0,0,0];
  for(let i=0;i<n;i++){pos.getElement(i,v);P[3*i]=v[0];P[3*i+1]=v[1];P[3*i+2]=v[2]}
  const I=Uint32Array.from(idx.getArray()),target=Math.max(3,Math.floor(I.length*ratio/3)*3);
  const[out]=MeshoptSimplifier.simplifySloppy(I,P,3,null,target,0.01);
  idx.setArray(n<65536?Uint16Array.from(out):Uint32Array.from(out));
}
// cards: connected islands (shared vertices after welding); far islands kept by a stable hash
function thin(prim,node,keep,NEAR){
  const idx=prim.getIndices(),pos=prim.getAttribute('POSITION'),M=node?node.getWorldMatrix():[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  const n=pos.getCount(),par=new Int32Array(n).map((_,i)=>i),f=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
  const I=idx.getArray();for(let t=0;t<I.length;t+=3){const a=f(I[t]);par[f(I[t+1])]=a;par[f(I[t+2])]=a}
  const cx=new Map(),v=[0,0,0];
  for(let i=0;i<n;i++){pos.getElement(i,v);const x=M[0]*v[0]+M[4]*v[1]+M[8]*v[2]+M[12],z=M[2]*v[0]+M[6]*v[1]+M[10]*v[2]+M[14],r=f(i);
    const c=cx.get(r);if(c){c[0]+=x;c[1]+=z;c[2]++}else cx.set(r,[x,z,1])}
  const ok=new Map();for(const[r,c]of cx){const x=c[0]/c[2],z=c[1]/c[2],h=((Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))>>>0)/4294967296;ok.set(r,near(x,z,NEAR)||h<keep)}
  const outI=[];for(let t=0;t<I.length;t+=3)if(ok.get(f(I[t])))outI.push(I[t],I[t+1],I[t+2]);
  idx.setArray(new(I.constructor)(outI));
}
if(cfg.scale)for(const sc of root.listScenes())for(const n of sc.listChildren()){   // model built at the wrong size: scale about the origin
  n.setScale(n.getScale().map(v=>v*cfg.scale));n.setTranslation(n.getTranslation().map(v=>v*cfg.scale))}
await doc.transform(prune(),normals({overwrite:false}));
for(const[k,[a,b]]of Object.entries(per).sort((x,y)=>y[1][1]-x[1][1]).slice(0,70))console.log(String(b).padStart(7),'/',String(a).padStart(7),k);
console.log('TRIS',before,'->',after);
await io.write(out,doc);
