// Even motion on screen. The physics runs in fixed 1/120 s steps, so a drawn frame used to land up to one step early or
// late (0.7 m of road at full speed): a fine judder of the whole world. Each frame is drawn between the last two steps instead.
const K=['x','y','z','zs','dp','dr','steer'];
const turn=d=>Math.atan2(Math.sin(d),Math.cos(d));
const all=(cars,sc)=>sc&&sc.x!=null?[...cars,sc]:cars;
export function keepPose(cars,sc){for(const c of all(cars,sc)){const q=c._pose||(c._pose={});for(const k of K)q[k]=c[k];q.h=c.h}}
// put the cars between the last two steps (a = 0..1 towards the newest); returns the function that puts them back
// The nose also takes a moment to start and stop turning, as something with weight does. Only drawn that way: it catches up
// within a few tenths, never by more than 2 degrees, and the car drives exactly as before.
let last=0;
export function blendPose(cars,a,sc){const L=[],now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;
  for(const c of all(cars,sc)){const q=c._pose;if(!q||Math.abs(c.x-q.x)+Math.abs(c.y-q.y)>4)continue;   // placed somewhere else: no glide across the map
    const r={h:c.h};let d=c.h-q.h;d=Math.atan2(Math.sin(d),Math.cos(d));if(Math.abs(d)>.6)continue;c.h=c.h-d*(1-a);
    if(c!==sc){if(q.hv==null||c.inPit||Math.abs(c.spin||0)>.4||Math.abs(turn(c.h-q.hv))>.12){q.hv=c.h;q.wv=q.w0=0}else if(dt>0){const w=turn(c.h-q.h0)/dt;q.wv+=(w-q.wv)*(1-Math.exp(-dt/.09));q.hv+=q.wv*dt;
        let e=turn(c.h-q.hv);e*=Math.exp(-dt*6);q.hv=c.h-Math.max(-.035,Math.min(.035,e))}q.h0=c.h;c.h=q.hv}
    for(const k of K){r[k]=c[k];if(q[k]!=null&&c[k]!=null)c[k]=q[k]+(c[k]-q[k])*a}L.push([c,r])}
  return()=>{for(const[c,r]of L)Object.assign(c,r)}}
