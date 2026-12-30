// Paddock news: the stories of the last session of a Grand Prix weekend, written from what really happened in it (results,
// knockouts, penalties, crashes). No DOM here (the screen is ui/weekend.js). The quotes are made up; the page says so.
import{DRIVERS}from'./data/drivers.js';
import{ALL_TEAMS as TEAMS,team}from'./data/teams.js';
import{trackInfo}from'./data/tracks.js';
import{format,gridFor}from'./weekend.js';

const D=c=>DRIVERS.find(d=>d.code===c)||{name:c,code:c,skill:.9},N=c=>D(c).name.split(' ').slice(1).join(' ')||D(c).name;
const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th'),WORD=['no','one','two','three','four','five','six','seven','eight','nine','ten'],num=n=>WORD[n]||String(n);
const lap=t=>`${t/60|0}:${(t%60).toFixed(3).padStart(6,'0')}`,sec=x=>`${Math.abs(x).toFixed(3)} seconds`,pl=(n,w)=>`${num(n)} ${w}${n===1?'':'s'}`,cap=s=>s[0].toUpperCase()+s.slice(1);

// who says what. d: the driver, e: the race engineer
const SAY={
  fast:['d',['The car felt good from the first lap. There is still a little more to find.','Everything came together on that lap. Now we have to do it again.','The balance is where I want it. We keep working and see what comes next.','A clean lap at the right moment. That is all you can ask for.']],
  pole:['d',['That lap was right on the limit. The best place to start is the front.','I knew it was a good one at the last corner. Now the real work begins.','The team gave me a great car today. We finish the job on race day.']],
  win:['d',['What a race. The car was there every time I needed it.','We did everything right today: the start, the tyres, the pace. Perfect.','I could hear the crowd on the last lap. A day to remember.','It looked easy from outside. It was not. Thank you to the whole team.']],
  out:['d',['There was more in the car, but not in that lap.','We missed the right moment on track. It is a small margin, but it hurts.','Not the day we wanted. We start further back and we fight from there.','I was not happy with the grip. We will look at it tonight.']],
  teamout:['e',['We were not quick enough on one lap. The long runs look better.','Both cars had the same problem in the slow corners. We know where to look.']],
  pen:['d',['I saw a gap and I went for it. The stewards saw it another way.','It was close racing. I accept the decision and we move on.','I had nowhere to go. We talk about it with the team.']],
  limits:['e',['The laps were good, the white lines were not. We will be more careful.','We push to the limit. Today it was a little over it.']],
  crash:['e',['We have the parts here. It will be close, but the car will be ready.','The driver is fine, and that is what counts. The rest we can repair.','It is a long evening for the mechanics, but they have done it before.']],
  retired:['e',['The damage was too big to go on. We bring the car home and look at it.','It is a shame, there were points out there today.','Stopping was the safe call. We come back stronger.']],
  me:['e',['Good job today. We know where the next tenths are.','The feedback was spot on. We work on the setup overnight.','That is a solid base. We build on it from here.']],
  mebad:['e',['We take what we learned and make the car quicker.','It was not the plan, but nothing is lost yet.','We look at the data tonight. There is more in this car.']],
  up:['d',['We overtook more cars than I can count. That was fun.','The start was good and the pace was even better.','Every lap there was somebody to chase. I love races like this.']],
  good:['d',['Nobody expected us up here. We did.','The car likes this circuit, and so do I.','A great result for us. Now we have to keep it.']]};
const WHY={wheel:['A lost wheel','lost a wheel'],suspension:['Broken suspension','stopped with broken suspension'],impact:['A heavy crash','crashed heavily'],damage:['Damage','stopped with too much damage'],stopped:['A stopped car','stopped on the track'],reversing:['A stopped car','was told to stop'],wrongway:['The stewards','was told to stop']};
const DONE={'CAUSING A COLLISION':'causing a collision','MOVING ACROSS':'moving across on another car','FORCING A CAR OFF THE TRACK':'forcing a car off the track','TRACK LIMITS':'leaving the track too often','OVERTAKING UNDER SAFETY CAR':'overtaking behind the safety car','OVERTAKING UNDER VSC':'overtaking under the virtual safety car','OVERTAKING UNDER YELLOW':'overtaking under yellow flags'};

let memo=null,key='';
// [{d: driver shown, tm: that driver's team, k: what it is about, h: headline, t: the story, q: quote, w: who says it}], at most five
export function stories(w){if(!w)return[];const F=format(w),s=[...F].reverse().find(q=>w.res[q.id]);if(!s)return[];
  const L=w.res[s.id],k=`${w.track}${s.id}${L[0].code}${L[0].t}${L.length}`;if(k===key)return memo;
  // the same story keeps the same quote
  let seed=0;for(const c of k)seed=(seed*31+c.charCodeAt(0))>>>0;const used=new Set(),out=[],T=trackInfo(w.track),spot=T.name.replace(/-.*/,'');
  const tm=c=>(L.find(q=>q.code===c)||{}).team||D(c).team,at=c=>L.findIndex(q=>q.code===c),part=s.type==='practice'?'practice':s.type==='race'?s.sprint?'the sprint':'the race':s.id,me=w.driver;
  const add=(c,kind,h,t,say,rank)=>{const[who,Q]=SAY[say],q=Q[(seed>>>(out.length*3+2))%Q.length];out.push({d:c,tm:tm(c),k:kind,h,t,q:Q.find((x,i)=>x===q&&!used.has(x))||Q.find(x=>!used.has(x))||q,w:who==='d'?`${D(c).name}, ${team(tm(c)).name}`:`Race engineer, ${team(tm(c)).name}`,r:rank});used.add(out[out.length-1].q)};
  // the order one would expect from cars and drivers, to know a surprise
  const worth=q=>{const X=TEAMS.find(t=>t.id===q.team)||{pw:.97,gr:.97};return X.pw+X.gr+D(q.code).skill*.5},guess=[...L].sort((a,b)=>worth(b)-worth(a)).map(q=>q.code),over=q=>guess.indexOf(q.code)-L.indexOf(q);
  const seen=new Set(),mate=c=>L.find(q=>q.code!==c&&q.team===tm(c));
  const A=L[0],B=L[1];

  if(s.type==='race'){const G=gridFor(s,w),from=c=>G.indexOf(c)+1,home=L.filter(q=>!q.dnf),P=(w.dec||{})[s.id]||[];
    const won=!A.dnf&&B&&!B.dnf&&(A.laps===B.laps?`${sec(B.gap)} ahead of ${N(B.code)}`:`a lap ahead of ${N(B.code)}`);
    add(A.code,s.sprint?'Sprint':'Race',s.sprint?`${N(A.code)} wins the sprint`:`${N(A.code)} wins at ${spot}`,`${N(A.code)} started ${from(A.code)===1?'from pole':nth(from(A.code))} and won${won?' '+won:''}.${L[2]&&!L[2].dnf?` ${N(L[2].code)} finished third.`:''}`,'win',0);seen.add(A.code);
    // penalties: what for, and what they cost
    const pens=P.filter(p=>p.sec).sort((a,b)=>(b.c===me)-(a.c===me)||b.sec-a.sec);const done=new Set();
    for(const p of pens){if(done.has(p.c)||done.size>1)continue;done.add(p.c);const q=L[at(p.c)];if(!q)continue;const all=P.filter(x=>x.c===p.c&&x.sec),sum=all.reduce((a,x)=>a+x.sec,0),now=at(p.c)+1;
      const was=q.dnf||q.time==null?now:1+home.filter(o=>o!==q&&(o.laps>q.laps||o.laps===q.laps&&o.time<q.time-(q.pen||0))).length,lost=now-was;
      add(p.c,'Stewards',`${cap(sum===5?'five':sum===10?'ten':String(sum))}-second penalty for ${N(p.c)}`,`The stewards gave ${N(p.c)} the penalty for ${p.o&&p.why==='CAUSING A COLLISION'?`a collision with ${N(p.o)}`:DONE[p.why]||'breaking the rules'} on lap ${p.lap}.${lost>0?` It cost ${pl(lost,'place')}: ${nth(was)} became ${nth(now)}.`:q.dnf?'':` ${N(p.c)} still finished ${nth(now)}.`}`,p.why==='TRACK LIMITS'?'limits':'pen',p.c===me?1:2);seen.add(p.c)}
    // cars that did not finish
    const O=L.filter(q=>q.dnf).sort((a,b)=>(b.code===me)-(a.code===me)||from(a.code)-from(b.code));
    O.slice(0,2).forEach((q,i)=>{const y=WHY[q.why]||['Trouble','had to stop'];
      add(q.code,'Car trouble',q.why&&WHY[q.why]&&!['wrongway','reversing','stopped'].includes(q.why)?`${y[0]} stops ${N(q.code)}`:`${N(q.code)} is out of ${part}`,`${N(q.code)} started ${nth(from(q.code))} and ${y[1]} on lap ${Math.max(1,(q.laps||0)+1)}.${!i&&O.length>1?` ${cap(num(O.length))} cars did not finish.`:''}`,'retired',q.code===me?1:3+i);seen.add(q.code)});
    // the player's race
    const m=L[at(me)];if(m&&!m.dnf&&!seen.has(me)){const p=at(me)+1,g=from(me)-p;seen.add(me);
      add(me,'Your race',p<4?`${N(me)} finishes ${nth(p)}`:g>0?`${N(me)} gains ${pl(g,'place')}`:g<0?`${N(me)} drops to ${nth(p)}`:`${N(me)} brings home ${nth(p)}`,`From ${nth(from(me))} on the grid to ${nth(p)} at the flag${g>0?`, a gain of ${pl(g,'place')}`:g<0?`, a loss of ${pl(-g,'place')}`:''}.${m.t?` The best lap was ${lap(m.t)}.`:''}`,g<0?'mebad':'me',2)}
    const up=home.filter(q=>!seen.has(q.code)).map(q=>[from(q.code)-at(q.code)-1,q]).sort((a,b)=>b[0]-a[0])[0];
    if(up&&up[0]>2){const c=up[1].code;seen.add(c);add(c,'Drive of the day',`${N(c)} gains ${pl(up[0],'place')}`,`${N(c)} started ${nth(from(c))} and finished ${nth(at(c)+1)}, the biggest gain of ${part}.`,'up',4)}
    const f=home.filter(q=>q.t).sort((a,b)=>a.t-b.t)[0];if(f&&!seen.has(f.code)){seen.add(f.code);add(f.code,'Fastest lap',`Fastest lap for ${N(f.code)}`,`${N(f.code)} set the quickest lap of ${part}: ${lap(f.t)}.`,'fast',5)}
    if(B&&!B.dnf&&!seen.has(B.code)){add(B.code,'Podium',`${N(B.code)} second at the flag`,`${N(B.code)} started ${nth(from(B.code))} and finished${A.laps===B.laps?` ${sec(B.gap)} behind the winner`:' second'}.`,'good',6)}
  }else{
    const last=s.type==='quali'&&!s.cut,sprintPole=/^SQ/.test(s.id),gap=B&&A.t&&B.t?`, ${sec(B.t-A.t)} ahead of ${B.team===A.team?'team-mate ':''}${N(B.code)}`:'';
    if(A.t){add(A.code,s.type==='practice'?'Practice':s.name,last?sprintPole?`Sprint pole for ${N(A.code)}`:`Pole position for ${N(A.code)}`:s.type==='practice'?`${N(A.code)} fastest in practice`:`${N(A.code)} sets the pace at ${spot}`,`A lap of ${lap(A.t)} put ${N(A.code)} ${last?'on pole':`first in ${part}`}${gap}.`,last?'pole':'fast',0);seen.add(A.code)}
    // crashes
    L.filter(q=>q.crash).sort((a,b)=>(b.code===me)-(a.code===me)||at(a.code)-at(b.code)).slice(0,2).forEach((q,i)=>{const y=WHY[q.crash]||WHY.impact;seen.add(q.code);
      add(q.code,'Car trouble',`${N(q.code)} crashes in ${part}`,`${N(q.code)} ${y[1]} and went back to the garage for repairs. The final place: ${nth(at(q.code)+1)}.`,'crash',q.code===me?1:2+i)});
    // out of qualifying: whole teams, and the biggest name
    if(s.cut&&L.length>s.cut){const O=L.slice(s.cut),E=L[s.cut-1],nx=s.id.replace(/\d/,x=>+x+1);
      if(at(me)>=s.cut&&!seen.has(me)){const q=L[at(me)];seen.add(me);add(me,'Knocked out',`${N(me)} is out in ${s.id}`,`${q.t&&E.t?`${N(me)} missed ${nx} by ${sec(q.t-E.t)}`:`${N(me)} missed ${nx}`} and starts ${nth(at(me)+1)}.`,'mebad',1)}
      const X=O.filter(q=>!seen.has(q.code)).sort((a,b)=>worth(b)-worth(a))[0];
      if(X){seen.add(X.code);const m=mate(X.code),both=m&&O.includes(m)&&!seen.has(m.code)&&m.code!==me;
        if(both){seen.add(m.code);add(X.code,'Knocked out',`Both ${team(X.team).name} cars out in ${s.id}`,`${N(X.code)} finished ${nth(at(X.code)+1)} and ${N(m.code)} ${nth(at(m.code)+1)}. Only the first ${s.cut} go on to ${nx}.`,'teamout',3)}
        else add(X.code,'Knocked out',`${N(X.code)} is out in ${s.id}`,`${X.t&&E.t?`${N(X.code)} was ${sec(X.t-E.t)} too slow to reach ${nx}`:`${N(X.code)} did not reach ${nx}`}${m&&at(m.code)<s.cut?`. Team-mate ${N(m.code)} goes through in ${nth(at(m.code)+1)}`:''}.`,'out',3)}}
    // the player
    const i=at(me),m=L[i];if(m&&!seen.has(me)){seen.add(me);const t=mate(me),v=t&&m.t&&t.t?m.t-t.t:null;
      add(me,'Your team',v!=null&&v<0?`${N(me)} beats team-mate ${N(t.code)}`:last?`${N(me)} starts ${nth(i+1)}`:s.cut?`${N(me)} goes through in ${nth(i+1)}`:`${N(me)} ${nth(i+1)} in practice`,`${N(me)} was ${nth(i+1)} in ${part}${m.t&&A.t?` with a lap of ${lap(m.t)}`:''}${v!=null?`, ${sec(v)} ${v<0?'ahead of':'behind'} ${N(t.code)}`:''}.${m.del?` ${cap(pl(m.del,'lap'))} did not count, because the car left the track.`:''}`,i<=guess.indexOf(me)?'me':'mebad',2)}
    // a surprise at the front
    const up=L.slice(0,last?6:10).filter(q=>q.t&&!seen.has(q.code)).sort((a,b)=>over(b)-over(a))[0];
    if(up&&over(up)>2){seen.add(up.code);add(up.code,'Surprise',`${N(up.code)} surprises in ${nth(at(up.code)+1)}`,`${N(up.code)} was ${nth(at(up.code)+1)} in ${part}, much better than expected.${A.t?` The gap to first was ${sec(up.t-A.t)}.`:''}`,'good',4)}
    if(B&&B.t&&!seen.has(B.code)){seen.add(B.code);add(B.code,s.type==='practice'?'Practice':s.name,`${N(B.code)} close behind in second`,`${N(B.code)} finished ${part} second, ${sec(B.t-A.t)} behind ${N(A.code)}.`,'good',5)}
  }
  key=k;return memo=out.sort((a,b)=>a.r-b.r).slice(0,5)}
