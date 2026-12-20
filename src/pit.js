// Pit stops. A car that has asked to box (c.boxReq) is taken over at the pit entry and driven down the pit lane:
// limiter on (80 km/h), stop in its team's box, new tyres (and a new front wing when it's broken), back out to the exit.
// The pit lane is described by the circuit (info.pit): a path of [track sample (unwrapped past the line), lateral m]
// points, the box row, and where the speed limit starts / ends.
import{COMPOUND}from'./physics.js';
import{TEAMS}from'./data/teams.js';

const unwrap=(T,i,from)=>{let u=i;while(u<from-T.N/2)u+=T.N;return u};
// lateral offset of the pit lane at a (fractional) track position
export function pitLat(T,u){const P=T.info.pit.path;if(u<=P[0][0])return P[0][1];
  for(let k=0;k<P.length-1;k++){const[a,la]=P[k],[b,lb]=P[k+1];if(u<=b)return la+(lb-la)*(u-a)/(b-a)}return P[P.length-1][1]}

// tyres for the rest of the race: the softest compound that lasts (to the cliff) the laps that are left
export function pickCompound(R,c){const left=Math.max(1,R.laps-c.lap-(c.prog%R.track.N)/R.track.N);
  for(const k of['soft','mid','hard'])if(COMPOUND[k].life*(R.tyreScale||1)*0.95>=left)return k;return 'hard'}

export function boxOf(T,c){const B=T.info.pit.box,i=Math.max(0,TEAMS.findIndex(t=>t.id===c.team));return B.from+(B.to-B.from)*(i+0.5)/TEAMS.length}

// called every physics step for each car; returns controls when the pit has the car, else null
export function pitControl(c,R,dt){
  const T=R.track,I=T.info.pit;if(!I)return null;
  const sp=Math.hypot(c.vx,c.vy),u=unwrap(T,c.idx+(c.t||0),I.path[0][0]);
  if(!c.pit){   // take the car in at the entry if it asked to box
    // taken over at the entry; or, if the car is already in the entry lane (you drove in yourself), right there
    // anywhere in the pit lane (the player drove in, called or not): the lane takes the car - to its box if it can still
    // stop there, else straight through and out
    const last=I.path[I.path.length-1][0],inLane=u>=I.path[0][0]&&u<last&&pitLat(T,u)>=3.5&&Math.abs((c.s||0)-pitLat(T,u))<4;
    if(!c.done&&!c.dnf&&((c.boxReq&&u>=I.path[0][0]-1&&u<I.path[0][0]+2)||(inLane&&(c.boxReq||!c.ai)))){
      const bu=boxOf(T,c);c.pit={phase:u<bu-1.5?'in':'out',boxU:bu};c.inPit=true;c.boxReq=false;
      if(!c.nextComp)c.nextComp=pickCompound(R,c)}
    else return null}
  const P=c.pit,box=P.boxU,lim=I.limit;
  // steer: aim at the pit-lane line a little ahead (or the box lane next to it near our box)
  const Ld=Math.max(6,sp*0.6)/T.step,ua=u+Ld,near=P.phase!=='out'&&ua>box-4&&ua<box+1;   // into the box in the last ~20 m
  let lat=pitLat(T,ua);if(near||P.phase==='box')lat=I.box.lat;
  const k=T.M(Math.round(ua)),q=T.pts[k],n=T.nrm(k),tx=q[0]+n[0]*lat,ty=q[1]+n[1]*lat;
  let al=Math.atan2(ty-c.y,tx-c.x)-c.h;while(al>Math.PI)al-=2*Math.PI;while(al<-Math.PI)al+=2*Math.PI;
  const steer=Math.max(-1,Math.min(1,al*2.2));
  // speed: limiter between the lines, a stop at the box, racing speed outside
  let want=80;const inLimit=u>=lim[0]&&u<=lim[1];if(inLimit)want=I.speed;
  else if(u<lim[0])want=Math.min(want,Math.sqrt(I.speed*I.speed+2*14*Math.max(0,(lim[0]-u)*T.step-4)));   // down to the limit by the line
  if(P.phase==='in'){const toBox=(box-u)*T.step;want=Math.min(want,Math.sqrt(Math.max(0,2*9*(toBox-1))));
    if(toBox<1.5&&sp<2){P.phase='box';P.t=0;P.dur=2.4+(c.dmg&&c.dmg.fw>=0.25?4:0)+Math.random()*0.6;c.vx=c.vy=0}}
  if(P.phase==='box'){P.t+=dt;want=0;
    // safe release: wait while a car is coming down the lane close behind
    const traffic=R.cars.some(o=>o!==c&&o.pit&&o.pit.phase!=='box'&&(()=>{const uo=unwrap(T,o.idx+(o.t||0),I.path[0][0]);return uo<u&&uo>u-6})());
    if(P.t>=P.dur&&!traffic){// the stop: tyres, a new front wing
      const was=c.comp;c.comp=c.nextComp||pickCompound(R,c);
      // pit-stop notice for the timing tower
      R.pitFeed={code:c.code,team:c.team,from:was,to:c.comp,dur:P.t,t:performance.now()};c.tw=[1,1,1,1];c.flat=[0,0,0,0];if(c.dmg&&c.dmg.fw>=0.25)c.dmg.fw=0;
      c.stops=(c.stops||0)+1;c.pitDone={t:P.t,comp:c.comp};P.phase='out'}}
  if(P.phase==='out'&&u>lim[1]+2){c.pit=null;c.inPit=false;c.nextComp=null}   // past the exit line: racing again
  return{steer,gas:sp<want-0.5?(want>30?true:0.6):0,brake:sp>want+0.8?Math.min(1,(sp-want)/6):0};
}
