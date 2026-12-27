// Drivers' hair: unpacks hair_<name>.hz (tools/driver_v3/pack_hair.py) into the plain glTF file the loader knows
// packed: the file's bytes, im: the strand picture (hair_strands.webp, the same for all). Pauses between parts, so that nothing on screen stops
export async function unpackHair(packed,im){
  const D=new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const hl=new DataView(D.buffer).getUint32(0,true),{j,a:A}=JSON.parse(new TextDecoder().decode(D.subarray(4,4+hl))),SZ={5126:4,5125:4,5123:2},up=n=>n+3&~3;
  let off=0;j.bufferViews=A.map((a,i)=>{const n=a.n*(a.pal?4:a.c)*SZ[a.t],v={buffer:0,byteOffset:off,byteLength:n};j.accessors[i].bufferView=i;off+=up(n);return v});
  j.images[0].bufferView=A.length;j.bufferViews.push({buffer:0,byteOffset:off,byteLength:im.byteLength});off+=up(im.byteLength);j.buffers=[{byteLength:off}];
  let t=new TextEncoder().encode(JSON.stringify(j));const jl=up(t.length),G=new ArrayBuffer(28+jl+off),H=new DataView(G),B=new Uint8Array(G),b0=28+jl;
  [0x46546C67,2,G.byteLength,jl,0x4E4F534A].forEach((x,i)=>H.setUint32(i*4,x,true));B.fill(32,20,20+jl);B.set(t,20);H.setUint32(20+jl,off,true);H.setUint32(24+jl,0x4E4942,true);
  let p=4+hl;for(const[i,a]of A.entries()){await new Promise(r=>setTimeout(r,0));const{n,c,s,o,pal}=a,T=n*c,O=new({5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.t])(G,b0+j.bufferViews[i].byteOffset,pal?n*4:T),m=p+T,h=m+T;
    for(let k=0;k<c;k++){let q=0;for(let v=0,x=k*n;v<n;v++,x++){const z=D[p+x]|D[m+x]<<8|D[h+x]<<16;q+=z&1?-(z+1>>1):z>>1;
      if(pal)for(let w=0;w<4;w++)O[v*4+w]=pal[q*4+w];else O[v*c+k]=s?q*s+o[k]:q}}
    p=h+T}
  B.set(new Uint8Array(im),b0+j.bufferViews[A.length].byteOffset);return G}
