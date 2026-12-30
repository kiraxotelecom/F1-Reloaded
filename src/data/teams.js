// 2026 teams (ratings follow the 2026 constructors' result: Mercedes 734 champions, Ferrari 545 second). pw = engine power, gr = downforce/grip (1.00 = best; edit to taste).
// model = file in assets/cars/ (built by tools/build_cars.sh); tint = repaint of another team's car.
// All car models are CC BY 4.0 - credited in Settings > About.
const TD={author:'Dave Love (Tyler_Dave)',authorUrl:'https://sketchfab.com/Tyler_Dave'};
const REAL=[
  {id:'red_bull',pw:0.99,gr:0.99,name:'Red Bull',car:'RB22',model:'red_bull',color:'#1e2a55',accent:'#ffcc00',
    credit:{...TD,title:'2026 Redbull RB22',url:'https://sketchfab.com/3d-models/2026-redbull-rb22-0a3d24a58e0549d591a5a48c22eec383'}},
  {id:'racing_bulls',pw:0.99,gr:0.98,name:'Racing Bulls',car:'VCARB 03',model:'racing_bulls',color:'#f4f4f4',accent:'#1634cc',
    credit:{author:'ktototam9',authorUrl:'https://sketchfab.com/ktototam9',title:'Racing Bulls 2026 Arvid Lindblad',url:'https://sketchfab.com/3d-models/racing-bulls-2026-arvid-limbland-303e8dc1b861449988c5d7fc0831de79'}},
  {id:'mercedes',pw:1.0,gr:1.0,name:'Mercedes',car:'W17',model:'mercedes',color:'#00d7b6',accent:'#c0c0c0',
    credit:{...TD,title:'2026 Mercedes W17',url:'https://sketchfab.com/3d-models/2026-mercedes-w17-b806f1e70aa343219e7158169549b97b'}},
  {id:'ferrari',pw:0.995,gr:0.995,name:'Ferrari',car:'SF-26',model:'ferrari',color:'#e8002d',accent:'#ffffff',
    credit:{...TD,title:'2026 Ferrari SF-26',url:'https://sketchfab.com/3d-models/2026-ferrari-sf-26-e5ca6cecdc42449283f4bed27360f2a7'}},
  {id:'mclaren',pw:0.99,gr:0.99,name:'McLaren',car:'MCL40 (repaint)',model:'cadillac',tint:0x1f7a82,tintMat:'mirror',livery:'mclaren',parts:true,gloss:{coat:.3,rough:.16,env:.55},hideMat:'_decals$',
    rims:[[0,'#2f6fd6'],[.3,'#2f7be0'],[.4,'#12a37a'],[.48,'#35b34a'],[.55,'#e8e21c'],[.63,'#ff8a1c'],[.7,'#e8322e'],[.78,'#8a4ec4'],[.84,'#2f6fd6'],[1,'#2f6fd6']],color:'#ff8000',accent:'#111111',
    credit:{author:'Abu Saif',authorUrl:'https://sketchfab.com/abuhossain844',title:'2025 McLaren MCL39',url:'https://sketchfab.com/3d-models/2025-mclaren-mcl39-710fc591067848d0b3068ae3fb160ede'}},
  {id:'aston_martin',pw:0.985,gr:0.985,name:'Aston Martin',car:'AMR26',model:'aston_martin',color:'#229971',accent:'#cedc00',
    credit:{...TD,title:'2026 Aston Martin AMR26',url:'https://sketchfab.com/3d-models/2026-aston-martin-amr26-a50d1c7bc086455c9412470d93fc3fc7'}},
  {id:'alpine',pw:1.0,gr:0.975,name:'Alpine',car:'A526 (repaint)',model:'cadillac',tint:0xf06db0,tintMat:'mirror',livery:'alpine',wingColor:'#0a6fd0',hideMat:'_decals$',color:'#0093cc',accent:'#ff87bc',
    credit:{author:'Redgrund',authorUrl:'https://sketchfab.com/redgrund',title:'Alpine A523 2023',url:'https://sketchfab.com/3d-models/alpine-a523-2023-e97c2bb620d8461c92a03d007d63188c'}},
  {id:'williams',pw:1.0,gr:0.98,name:'Williams',car:'FW48 (repaint)',model:'cadillac',tint:0x3aa6e8,tintMat:'mirror',livery:'williams',parts:true,hideMat:'_decals$',
    rims:[...Array(18)].flatMap((_,i)=>[[i/18,i%2?'#f1f0f6':'#6a3cc0'],[(i+.96)/18,i%2?'#f1f0f6':'#6a3cc0']]),color:'#1868db',accent:'#ffffff',credit:null},
  {id:'haas',pw:0.995,gr:0.975,name:'Haas',car:'VF-26',model:'haas',color:'#b6babd',accent:'#e6002b',
    credit:{...TD,title:'2026 Haas VF-26',url:'https://sketchfab.com/3d-models/2026-haas-vf-26-1f41e03886724bc6acd16c92402989bc'}},
  {id:'audi',pw:0.985,gr:0.97,name:'Audi',car:'R26',model:'audi',color:'#8e9093',accent:'#f50537',
    credit:{...TD,title:'2026 Audi R26',url:'https://sketchfab.com/3d-models/2026-audi-r26-32bf228264b047669b100b0f1b8769ac'}},
  {id:'cadillac',pw:0.995,gr:0.965,name:'Cadillac',car:'MAC-26',model:'cadillac',color:'#2b2b2b',accent:'#d4d4d4',
    credit:{...TD,title:'2026 Cadillac MAC-26',url:'https://sketchfab.com/3d-models/2026-cadillac-mac-26-95bcd37aa7c649779efc33b90b6c023e'}},
];
// Kiraxo Motorsports, the player's own team: it races only when one of its drivers (or cars) is picked, in the place of
// one real team, so a full grid stays 22 cars. TEAMS = the eleven on the grid; ALL_TEAMS = every team there is to pick.
export const KIRAXO={id:'kiraxo',pw:0.995,gr:0.99,name:'Kiraxo',car:'KX-26',model:'cadillac',livery:'kiraxo_kir',liveries:{KIR:'kiraxo_kir',NAK:'kiraxo_nak'},parts:true,hideMat:'_decals$|number',
  color:'#0b8f86',accent:'#7b3fd0',credit:null};
export const ALL_TEAMS=[...REAL,KIRAXO];
export const TEAMS=[...REAL];
// out: the real team that sits this one out (null: Kiraxo is not racing)
export function seatKiraxo(out){TEAMS.splice(0,TEAMS.length,...REAL.map(t=>t.id===out?KIRAXO:t))}
export const team=id=>ALL_TEAMS.find(t=>t.id===id)||ALL_TEAMS[0];
