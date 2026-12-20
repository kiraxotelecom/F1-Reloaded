// Rewards: XP and coins earned in every finished race, kept in a profile for career mode (coins buy things there later).
// Pay scales with the finishing position against the field size and with the race length (% of the real Grand Prix).
const KEY='f1r.profile';
export const profile=(()=>{let p={};try{p=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
  return{xp:0,coins:0,races:0,wins:0,podiums:0,fastest:0,...p}})();
const save=()=>localStorage.setItem(KEY,JSON.stringify(profile));

// level n needs 250·n² XP in total: 1 → 2 at 250, 2 → 3 at 1000, 3 → 4 at 2250 ...
export const levelOf=xp=>Math.floor(Math.sqrt(xp/250))+1;
export const levelSpan=l=>[250*(l-1)**2,250*l**2];

// R: finished race; pos: classified position (1 = winner); fl: car with the race's fastest lap; pct: race length %
export function raceRewards(R,pos,fl,pct){
  const p=R.player,N=R.cars.length,grid=R.cars.indexOf(p)+1,gained=Math.max(0,grid-pos);
  const len=1+(Math.max(5,pct)-5)/20;   // 5 % = x1, 15 % = x1.5, 50 % = x3.25, 100 % = x5.75
  const share=N>1?(N-pos)/(N-1):1;      // 1 for the winner, 0 for last
  const d=p.dmg||{},clean=Math.max(d.fw||0,d.rw||0,d.fl||0,d.su||0)<0.25;
  const L=[];
  const add=(label,xp,coins)=>{xp=Math.round(xp*len);coins=Math.round(coins*len);if(xp||coins)L.push({label,xp,coins})};
  add('Race finish',120,60);
  add(`Position P${pos} of ${N}`,share*260,share*240);
  if(pos===1)add('Victory',150,200);else if(pos<=3)add('Podium',80,90);
  if(gained)add(`${gained} place${gained>1?'s':''} gained`,gained*25,gained*15);
  if(p===fl)add('Fastest lap',60,50);
  if(clean)add('Clean race (no damage)',50,40);
  const xp=L.reduce((s,l)=>s+l.xp,0),coins=L.reduce((s,l)=>s+l.coins,0);
  const before=levelOf(profile.xp);
  Object.assign(profile,{xp:profile.xp+xp,coins:profile.coins+coins,races:profile.races+1,wins:profile.wins+(pos===1),podiums:profile.podiums+(pos<=3),fastest:profile.fastest+(p===fl)});
  save();
  return{lines:L,xp,coins,level:levelOf(profile.xp),levelUp:levelOf(profile.xp)>before};
}
