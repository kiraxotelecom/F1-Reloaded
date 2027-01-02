// Formation lap, shown as a TV broadcast before the start lights: the field leaves the grid in order, weaves to warm the
// tyres and comes back to the same boxes. An edited lap: it cuts forward from corner to corner (SHOTS), about 50 seconds in
// all; race again shows the last corner and the grid only. The player watches, and can skip it at any moment.
// The cars run on a path, not on the car physics: nothing here can wear, damage or time anything. Every car is put back
// exactly as it stood before (snapshot), so the race starts the same with the lap or without it.
import{WB,steerMax}from'./physics.js';
import{pitLat}from'./pit.js';
import{startU}from'./data/tracks.js';

// one shot: t seconds; at = where the car in shot is when the shot starts (track sample; none: the field carries on from the last shot)
// who: 'pole', 'player', 'near' (the car ahead of or behind the player), 'mid', 'sc' (the safety car); only: 'dry' / 'wet'
// (the safety car follows the last car and turns into the pits as the grid forms; in heavy rain it leads the lap); again: also in the short version; name: the corner, for the graphic
// cam: pan  = a fixed long lens at [track sample, lateral m, height] that follows the car, w = metres of road across the picture
//      move = from one spot to another, looking from one point to another, each [sample, lateral, height], fov
//      box  = in front of the player's grid box, off: [samples ahead, metres outwards, height]
//      fly  = a drone: smoothly through the points of path, looking along the points of look, each [sample, lateral, height], fov
//      air  = the drone over the whole circuit (AIR, below)
//      heli = travels with the field: from one place to another, each [metres ahead of the car, lateral m from the middle of the road, height], look likewise, fov
//      onboard = the T-cam of the player's car
// every camera has a clear view of the cars from its first to its last moment (measured: car pixels seen / car pixels without
// anything in the way), mostly from above the road, looking along the line of cars. Check a new one the same way.
const SHOTS={vegas:[
  {id:'grid',t:5.5,run:'hold',who:'track',cam:'move',from:[-3,-9,12.5],to:[-11,-7.5,3],look:[[-16,0,0],[-22,.5,.5]],fov:[52,44]},
  {id:'away',t:4.8,run:'go',who:'pole',cam:'pan',pos:[13,-6.6,1.3],w:10,name:'Lights out next time round'},
  {id:'t1',t:4.2,at:30,who:'lead',cam:'pan',pos:[49,13,7.5],w:15,name:'Turn 1'},
  {id:'koval',t:5.2,at:186,who:'mid',cam:'heli',from:[-30,6.5,10],to:[8,4.6,2.8],look:[1,0,.5],fov:[44,46],name:'Koval Lane'},
  {id:'sphere',t:8,at:318,who:'mid',again:1,cam:'fly',path:[[292,7,34],[303,7,27],[314,7,19]],look:[[334,-46,20],[338,-40,18],[344,-28,12]],fov:[72,62],name:'The Sphere'},
  {id:'tail',t:5,at:600,who:'sc',cam:'heli',from:[-24,4,11],to:[-12,3,5],look:[3,0,.8],fov:[46,46],name:'Turn 12'},
  {id:'weave',t:6,at:690,who:'lead',cam:'heli',from:[19,-2.6,2.3],to:[9.5,2.5,.85],look:[-3,0,.9],fov:[31,38],name:'Las Vegas Boulevard'},
  {id:'ride',t:5.5,at:800,who:'player',cam:'ride',from:[4.5,-4,.5],to:[5,-3.6,.42],look:[.2,-.35,1.02],fov:[50,45],tilt:.11,name:'The Strip'},
  {id:'fountains',t:7,at:862,who:'mid',cam:'fly',path:[[866,-9,20],[878,-7,16],[890,-4,12]],look:[[912,30,10],[922,26,8],[932,8,4]],fov:[62,56],name:'The fountains'},
  {id:'chicane',t:5,at:996,who:'player',cam:'heli',from:[22,-4,11],to:[12,3,5],look:[-2,0,.8],fov:[42,42],name:'Turn 14'},
  {id:'pitin',t:4.2,only:'wet',at:1160,who:'sc',cam:'pan',pos:[1192,9,7],w:16,name:'Safety car in'},
  {id:'arrive',t:5.5,at:-34,who:'pole',again:1,cap:20,gap:13,cam:'pan',pos:[-5.6,-.7,8.5],w:14,name:'Back to the grid'},
  {id:'scin',t:4.5,only:'dry',at:-80,who:'sc',again:1,cap:20,gap:13,cam:'pan',pos:[1192,9,7],w:17,name:'Safety car in'},
  {id:'box',t:5.2,run:'park',who:'player',again:1,cap:17,cam:'box',off:[1.5,2.8,1.6],name:'Back to the grid'}],
 monza:[
  {id:'grid',t:5.5,run:'hold',who:'track',cam:'move',from:[-1.2,-10,9],to:[-9,-7.5,3],look:[[-14,0,0],[-19,.5,.5]],fov:[50,44]},
  {id:'away',t:4.8,run:'go',who:'pole',cam:'pan',pos:[13,-6.6,1.1],w:10,name:'Lights out next time round'},
  {id:'t1',t:5.5,at:122,who:'lead',cam:'pan',pos:[148,11.2,6.4],w:13,name:'Variante del Rettifilo'},
  {id:'weave',t:6,at:548,who:'lead',cam:'heli',from:[19,-2.6,2.3],to:[9.5,2.5,.85],look:[-3,0,.9],fov:[31,38],name:'Warming the tyres'},
  {id:'tail',t:4.8,at:586,who:'sc',cam:'pan',pos:[615,7.6,4.4],w:14,name:'Serraglio'},
  {id:'ascari',t:5.2,at:736,who:'player',cam:'pan',pos:[756,-8.3,7.1],w:12,name:'Variante Ascari'},
  {id:'heli',t:6,at:840,who:'mid',cam:'heli',from:[-30,6.5,10],to:[10,4.6,2.6],look:[1,0,.5],fov:[42,46],name:'Back straight'},
  {id:'parabolica',t:5.2,at:1004,who:'pole',again:1,cam:'pan',pos:[1024,-10.4,7.9],w:13,name:'Curva Alboreto'},
  {id:'pitin',t:4,only:'wet',at:1046,who:'sc',cam:'pan',pos:[1075.7,2.9,6.8],w:16,name:'Safety car in'},
  {id:'arrive',t:5.5,at:-30,who:'pole',again:1,cap:20,gap:13,cam:'pan',pos:[-5.6,-.7,8.5],w:14,name:'Back to the grid'},
  {id:'scin',t:4.5,only:'dry',at:-124,who:'sc',again:1,cap:20,gap:13,cam:'pan',pos:[1075.7,2.9,6.8],w:17,name:'Safety car in'},
  {id:'box',t:5.2,run:'park',who:'player',again:1,cap:17,cam:'box',off:[1.5,2.8,1.6],name:'Back to the grid'}],
 yas_marina:[
  {id:'grid',t:5.5,run:'hold',who:'track',cam:'move',from:[21,-9,12.5],to:[13,-7.5,3],look:[[8,0,0],[2,.5,.5]],fov:[52,44]},
  {id:'away',t:4.8,run:'go',who:'pole',cam:'pan',pos:[37,-7.4,1.1],w:10,name:'Lights out next time round'},
  {id:'t1',t:4.7,at:71,who:'lead',cam:'pan',pos:[88,6,8.5],w:13,name:'Turn 1'},
  {id:'hairpin',t:5.4,at:277,who:'mid',cam:'pan',pos:[300,-9,11],w:14,name:'North hairpin'},
  {id:'weave',t:6,at:345,who:'lead',cam:'heli',from:[19,-2.6,2.3],to:[9.5,2.5,.85],look:[-3,0,.9],fov:[31,38],name:'Warming the tyres'},
  {id:'heli',t:6,at:612,who:'mid',cam:'heli',from:[-30,6.5,10],to:[10,4.6,2.6],look:[1,0,.5],fov:[42,46],name:'Second straight'},
  {id:'tail',t:4.8,at:722,who:'sc',cam:'pan',pos:[744,6,6],w:14,name:'Marina corner'},
  {id:'drone',t:8,at:901,who:'mid',again:1,cam:'fly',path:[[945,60,60],[934,75,42],[927,42,20]],look:[[905,0,8],[908,0,6],[914,0,2]],fov:[55,50],name:'Yas Marina and the W Hotel'},
  {id:'hotel',t:4.6,at:901,who:'player',cam:'pan',pos:[922,6.5,4],w:14,name:'Under the W Hotel'},
  {id:'pitin',t:4.2,only:'wet',at:1000,who:'sc',cam:'pan',pos:[1026,-5,7],w:16,name:'Safety car in'},
  {id:'arrive',t:5.5,at:-10,who:'pole',again:1,cap:20,gap:13,cam:'pan',pos:[18.4,-.7,8.5],w:14,name:'Back to the grid'},
  {id:'scin',t:4.5,only:'dry',at:-54,who:'sc',again:1,cap:20,gap:13,cam:'pan',pos:[1026,-5,7],w:17,name:'Safety car in'},
  {id:'box',t:5.2,run:'park',who:'player',again:1,cap:17,cam:'box',off:[1.5,2.8,1.6],name:'Back to the grid'}],
 bahrain:[
  {id:'grid',t:5.5,run:'hold',who:'track',cam:'move',from:[-3,-9,12.5],to:[-11,-7.5,3],look:[[-16,0,0],[-22,.5,.5]],fov:[52,44]},
  {id:'away',t:4.8,run:'go',who:'pole',cam:'pan',pos:[13,-7.4,1.1],w:10,name:'Lights out next time round'},
  {id:'drone',t:8,at:26,who:'mid',again:1,cam:'fly',path:[[24,-36,50],[42,-24,31],[57,-11,14]],look:[[66,80,18],[70,56,14],[74,12,4]],fov:[55,50],name:'Sakhir tower'},
  {id:'t1',t:4.8,at:84,who:'lead',cam:'pan',pos:[100,-14,3.6],w:14,name:'Turn 1'},
  {id:'ride',t:5.5,at:127,who:'player',cam:'ride',from:[4.5,-4,.5],to:[5,-3.6,.42],look:[.2,-.35,1.02],fov:[50,45],tilt:.11,name:'Sakhir tower'},
  {id:'weave',t:6,at:165,who:'lead',cam:'heli',from:[19,-2.6,2.3],to:[9.5,2.5,.85],look:[-3,0,.9],fov:[31,38],name:'Warming the tyres'},
  {id:'t4',t:5,at:236,who:'mid',cam:'pan',pos:[258,-14,6.5],w:14,name:'Turn 4'},
  {id:'t10',t:4.8,at:480,who:'sc',cam:'pan',pos:[500,14,4.5],w:14,name:'Turn 10'},
  {id:'heli',t:6,at:535,who:'mid',cam:'heli',from:[-30,6.5,10],to:[10,4.6,2.6],look:[1,0,.5],fov:[42,46],name:'Back straight'},
  {id:'t13',t:5,at:752,who:'player',cam:'pan',pos:[780,-13,6.5],w:14,name:'Turn 13'},
  {id:'pitin',t:4.2,only:'wet',at:972,who:'sc',cam:'pan',pos:[1012,-5,7],w:16,name:'Safety car in'},
  {id:'arrive',t:5.5,at:-34,who:'pole',again:1,cap:20,gap:13,cam:'pan',pos:[-5.6,-.7,8.5],w:14,name:'Back to the grid'},
  {id:'scin',t:4.5,only:'dry',at:-106,who:'sc',again:1,cap:20,gap:13,cam:'pan',pos:[1012,-5,7],w:17,name:'Safety car in'},
  {id:'box',t:5.2,run:'park',who:'player',again:1,cap:17,cam:'box',off:[1.5,2.8,1.6],name:'Back to the grid'}],
 marina_bay:[
  {id:'grid',t:5.5,run:'hold',who:'track',cam:'move',from:[24,-9,12.5],to:[16,-7.5,3],look:[[11,0,0],[5,.5,.5]],fov:[52,44]},
  {id:'away',t:4.8,run:'go',who:'pole',cam:'pan',pos:[40,-7.4,1.3],w:10,name:'Lights out next time round'},
  {id:'t1',t:4.8,at:64,who:'lead',cam:'pan',pos:[87,8,7.5],w:14,name:'Turn 1'},
  {id:'weave',t:6,at:262,who:'lead',cam:'heli',from:[19,-2.6,2.3],to:[9.5,2.5,.85],look:[-3,0,.9],fov:[31,38],name:'Raffles Boulevard'},
  {id:'t7',t:4.8,at:338,who:'mid',cam:'pan',pos:[356,13,7],w:14,name:'Turn 7'},
  {id:'tail',t:4.8,at:478,who:'sc',cam:'pan',pos:[505,-6,6],w:14,name:'The Padang'},
  {id:'ride',t:5.5,at:572,who:'player',cam:'ride',from:[4.5,-4,.5],to:[5,-3.6,.42],look:[.2,-.35,1.02],fov:[50,45],tilt:.11,name:'Anderson Bridge'},
  {id:'bay',t:5.5,at:785,who:'mid',cam:'heli',from:[-26,-6,9],to:[-9,-5.4,3],look:[8,3,2.4],fov:[52,50],name:'Marina Bay'},
  {id:'drone',t:8,at:898,who:'mid',again:1,cam:'fly',path:[[944,13,17],[938,9,11],[932,5,6]],look:[[900,-10,13],[904,-8,10],[908,-4,5]],fov:[66,56],name:'Singapore Flyer'},
  {id:'pitin',t:4.2,only:'wet',at:912,who:'sc',cam:'pan',pos:[930,10,6.5],w:16,name:'Safety car in'},
  {id:'arrive',t:5.5,at:-7,who:'pole',again:1,cap:20,gap:13,cam:'pan',pos:[21.4,-.7,8.5],w:14,name:'Back to the grid'},
  {id:'scin',t:4.5,only:'dry',at:-61,who:'sc',again:1,cap:20,gap:13,cam:'pan',pos:[930,10,6.5],w:17,name:'Safety car in'},
  {id:'box',t:5.2,run:'park',who:'player',again:1,cap:17,cam:'box',off:[1.5,2.8,1.6],name:'Back to the grid'}],
 mara_de_aris:[
  {id:'grid',t:5.5,run:'hold',who:'track',cam:'move',from:[-3,-9,12.5],to:[-11,-7.5,3],look:[[-16,0,0],[-22,.5,.5]],fov:[52,44]},
  {id:'away',t:4.8,run:'go',who:'pole',cam:'pan',pos:[13,-7.4,1.3],w:10,name:'Lights out next time round'},
  {id:'stands',t:6,at:36,who:'mid',cam:'fly',path:[[26,0,17],[44,-3,13],[60,-10,8]],look:[[58,-6,10],[76,-30,12],[84,-12,3]],fov:[62,54],name:'Namaganda'},
  {id:'mosque',t:5,at:164,who:'mid',cam:'fly',path:[[165,14,17],[170,15,14],[175,15,11]],look:[[185,-62,16],[187,-54,14],[189,-44,10]],fov:[60,56],name:'The mosque on the hill'},
  {id:'clock',t:5,at:231,who:'mid',cam:'fly',path:[[220,0,17],[227,0,16],[233.5,-1,15.5]],look:[[250,14,9],[251,20,10],[252,26,9]],fov:[58,54],name:'Clock Tower flyover'},
  {id:'ride',t:5.5,at:297,who:'player',cam:'ride',from:[4.5,-4,.5],to:[5,-3.6,.42],look:[.2,-.35,1.02],fov:[50,45],tilt:.11,name:'Kampala streets'},
  {id:'weave',t:6,at:412,who:'lead',cam:'heli',from:[19,-2.6,2.3],to:[9.5,2.5,.85],look:[-3,0,.9],fov:[31,38],name:'Along Lake Victoria'},
  {id:'drone',t:8,at:503,who:'mid',again:1,cam:'fly',path:[[578,70,58],[569,48,38],[562,26,19]],look:[[522,0,14],[531,0,10],[544,0,3]],fov:[58,50],name:'The bridge on the lake'},
  {id:'tail',t:4.8,at:600,who:'sc',cam:'pan',pos:[624,-9,10],w:12,name:'Turn 11'},
  {id:'hills',t:6,at:690,who:'player',cam:'heli',from:[-30,6.5,13],to:[9,4.6,3],look:[1,0,.5],fov:[50,46],name:'Into the hills'},
  {id:'pitin',t:4.2,only:'wet',at:994,who:'sc',cam:'pan',pos:[1034,-5,7],w:16,name:'Safety car in'},
  {id:'arrive',t:5.5,at:-34,who:'pole',again:1,cap:20,gap:13,cam:'pan',pos:[-5.6,-.7,8.5],w:14,name:'Back to the grid'},
  {id:'scin',t:4.5,only:'dry',at:-93,who:'sc',again:1,cap:20,gap:13,cam:'pan',pos:[1034,-5,7],w:17,name:'Safety car in'},
  {id:'box',t:5.2,run:'park',who:'player',again:1,cap:17,cam:'box',off:[1.5,2.8,1.6],name:'Back to the grid'}],
 interlagos:[
  {id:'grid',t:5.5,run:'hold',who:'track',cam:'move',from:[-3,-9,12.5],to:[-11,-7.5,3],look:[[-16,0,0],[-22,.5,.5]],fov:[52,44]},
  {id:'away',t:4.8,run:'go',who:'pole',cam:'pan',pos:[13,-7.4,1.3],w:10,name:'Lights out next time round'},
  {id:'drone',t:8,at:44,who:'mid',again:1,cam:'fly',path:[[44,8,36],[54,20,26],[62,25,17]],look:[[76,-18,0],[84,-14,0],[90,-4,0]],fov:[60,52],name:'S do Senna'},
  {id:'ride',t:5.5,at:120,who:'player',cam:'ride',from:[4.5,-4,.5],to:[5,-3.6,.42],look:[.2,-.35,1.02],fov:[50,45],tilt:.11,name:'Reta Oposta'},
  {id:'weave',t:6,at:190,who:'lead',cam:'heli',from:[19,-2.6,2.3],to:[9.5,2.5,.85],look:[-3,0,.9],fov:[31,38],name:'Warming the tyres'},
  {id:'lago',t:6,at:258,who:'mid',cam:'fly',path:[[252,8,24],[261,8,17],[269,8,11]],look:[[292,10,0],[296,6,0],[302,2,1]],fov:[60,52],name:'Descida do Lago'},
  {id:'pinheiro',t:4.4,at:490,who:'mid',cam:'pan',pos:[512,9,7.5],w:14,name:'Pinheirinho'},
  {id:'tail',t:4.6,at:582,who:'sc',cam:'pan',pos:[612,8,8],w:16,name:'Mergulho'},
  {id:'juncao',t:5,at:630,who:'player',cam:'pan',pos:[654,11,7],w:14,name:'Junção'},
  {id:'subida',t:6,at:705,who:'mid',cam:'heli',from:[-32,-6,12],to:[-9,-5.2,3],look:[8,2,1.6],fov:[50,50],name:'Subida dos Boxes'},
  {id:'pitin',t:4.2,only:'wet',at:758,who:'sc',cam:'pan',pos:[800,-5,7],w:16,name:'Safety car in'},
  {id:'arrive',t:5.5,at:-34,who:'pole',again:1,cap:20,gap:13,cam:'pan',pos:[-5.6,-.7,8.5],w:14,name:'Back to the grid'},
  {id:'scin',t:4.5,only:'dry',at:-103,who:'sc',again:1,cap:20,gap:13,cam:'pan',pos:[800,-5,7],w:17,name:'Safety car in'},
  {id:'box',t:5.2,run:'park',who:'player',again:1,cap:17,cam:'box',off:[1.5,2.8,1.6],name:'Back to the grid'}],
 mexico:[
  {id:'grid',t:5.5,run:'hold',who:'track',cam:'move',from:[-3,-9,12.5],to:[-11,-7.5,3],look:[[-16,0,0],[-22,.5,.5]],fov:[52,44]},
  {id:'away',t:4.8,run:'go',who:'pole',cam:'pan',pos:[13,-7.4,1.3],w:10,name:'Lights out next time round'},
  {id:'moises',t:6,at:214,who:'mid',cam:'fly',path:[[204,-14,26],[214,-8,19],[224,0,13]],look:[[232,6,0],[240,2,0],[250,0,0]],fov:[62,54],name:'Moisés Solana'},
  {id:'ride',t:5.5,at:290,who:'player',cam:'ride',from:[4.5,-4,.5],to:[5,-3.6,.42],look:[.2,-.35,1.02],fov:[50,45],tilt:.11,name:'Magdalena Mixiuhca'},
  {id:'lago',t:4.6,at:383,who:'mid',cam:'pan',pos:[405,-9,7.5],w:14,name:'Turn 4'},
  {id:'eses',t:6,at:495,who:'mid',cam:'fly',path:[[492,-18,26],[503,-12,20],[514,-6,14]],look:[[518,4,0],[528,0,0],[540,0,0]],fov:[60,54],name:'The Esses'},
  {id:'tail',t:4.6,at:576,who:'sc',cam:'pan',pos:[612,-8,7.5],w:16,name:'Turn 11'},
  {id:'weave',t:6,at:620,who:'lead',cam:'heli',from:[19,-2.6,2.3],to:[9.5,2.5,.85],look:[-3,0,.9],fov:[31,38],name:'Warming the tyres'},
  {id:'foro',t:8.5,at:716,who:'mid',again:1,cam:'fly',path:[[690,-6,44],[704,2,34],[716,6,24]],look:[[728,-6,2],[736,-10,3],[746,-8,4]],fov:[60,54],name:'Foro Sol'},
  {id:'mansell',t:5.5,at:796,who:'player',cam:'heli',from:[-32,-5,12],to:[-9,-5,3],look:[8,1,1.6],fov:[50,50],name:'Nigel Mansell'},
  {id:'pitin',t:4.2,only:'wet',at:780,who:'sc',cam:'pan',pos:[804,-9,7],w:16,name:'Safety car in'},
  {id:'arrive',t:5.5,at:-34,who:'pole',again:1,cap:20,gap:13,cam:'pan',pos:[-5.6,-.7,8.5],w:14,name:'Back to the grid'},
  {id:'scin',t:4.5,only:'dry',at:-78,who:'sc',again:1,cap:20,gap:13,cam:'pan',pos:[806,-9,7],w:17,name:'Safety car in'},
  {id:'box',t:5.2,run:'park',who:'player',again:1,cap:17,cam:'box',off:[1.5,2.8,1.6],name:'Back to the grid'}],
 spa:[
  {id:'grid',t:5.5,run:'hold',who:'track',cam:'move',from:[22,-9,12.5],to:[14,-7.5,3],look:[[9,0,0],[3,.5,.5]],fov:[52,44]},
  {id:'away',t:4.8,run:'go',who:'pole',cam:'pan',pos:[38,-7.4,1.3],w:10,name:'Lights out next time round'},
  {id:'source',t:4.8,at:62,who:'lead',cam:'pan',pos:[79,14,7.5],w:19,name:'La Source'},
  {id:'drone',t:8,at:200,who:'mid',again:1,cam:'fly',path:[[180,-4,20],[197,1,14],[214,5,8]],look:[[208,-8,4],[226,-3,3],[246,0,3]],fov:[56,48],name:'Eau Rouge and Raidillon'},
  {id:'ride',t:5.5,at:252,who:'player',cam:'ride',from:[4.5,-4,.5],to:[5,-3.6,.42],look:[.2,-.35,1.02],fov:[50,45],tilt:.11,name:'Over the top of Raidillon'},
  {id:'weave',t:6,at:330,who:'lead',cam:'heli',from:[19,-2.6,2.3],to:[9.5,2.5,.85],look:[-3,0,.9],fov:[31,38],name:'Kemmel straight'},
  {id:'combes',t:5,at:482,who:'mid',cam:'pan',pos:[501,-14,7.5],w:14,name:'Les Combes'},
  {id:'brux',t:4.8,at:592,who:'player',cam:'pan',pos:[609,-12,7.5],w:14,name:'Bruxelles'},
  {id:'pouhon',t:6,at:750,who:'mid',cam:'heli',from:[-30,6.5,12],to:[8,4.6,3],look:[1,0,.5],fov:[44,46],name:'Pouhon'},
  {id:'tail',t:4.8,at:962,who:'sc',cam:'pan',pos:[988,-8,6],w:14,name:'Stavelot'},
  {id:'pitin',t:4.2,only:'wet',at:1340,who:'sc',cam:'pan',pos:[1361,-8,8],w:16,name:'Safety car in'},
  {id:'arrive',t:5.5,at:-9,who:'pole',again:1,cap:20,gap:13,cam:'pan',pos:[19.4,-.7,8.5],w:14,name:'Back to the grid'},
  {id:'scin',t:4.5,only:'dry',at:-57,who:'sc',again:1,cap:20,gap:13,cam:'pan',pos:[1361,-8,8],w:17,name:'Safety car in'},
  {id:'box',t:5.2,run:'park',who:'player',again:1,cap:17,cam:'box',off:[1.5,2.8,1.6],name:'Back to the grid'}]};
// the whole circuit from the air, before the grid: a drone that starts where all of it is in the picture and spirals down to
// the grid. from, to: [compass angle, angle above the ground, metres away] (degrees); from without metres: as far as the circuit
// needs on this screen; wet: metres in heavy rain, which hides everything from high up; aim: 0 looks at the grid, 1 at the middle of the circuit
const AIR={monza:{from:[200,17,900],to:[232,20,240],aim:.45,wet:560},yas_marina:{from:[135,30],to:[160,22,300],wet:900},bahrain:{from:[215,30],to:[245,22,300],wet:900},
  marina_bay:{from:[35,28],to:[60,20,300],wet:900},mara_de_aris:{from:[98,30],to:[126,22,320],wet:900},spa:{from:[330,24],to:[300,22,320],wet:800},interlagos:{from:[195,30],to:[243,21,300],wet:850},mexico:{from:[150,30],to:[195,21,300],wet:850},vegas:{from:[150,26],to:[120,21,320],wet:900}};
export const hasForm=T=>!!(T&&T.info&&SHOTS[T.info.id]);

const GAP=16,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>t*t*(3-2*t);
const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
const KEEP=['x','y','z','h','vx','vy','idx','t','s','prog','steer','ax','ay','off','surf','pitch','roll'];

// formation pace, and where the road is straight enough to weave (both per track sample)
const paths=new WeakMap();
function path(T){let P=paths.get(T);if(P)return P;const N=T.N,M=T.M,v=new Float32Array(N),st=new Float32Array(N),raw=new Float32Array(N);
  for(let i=0;i<N;i++){let k=0;for(let q=-2;q<=2;q++)k=Math.max(k,Math.abs(T.line.curv[M(i+q)]));v[i]=Math.min(37,Math.sqrt(8.5/Math.max(k,1e-4)));
    let m=0;for(let q=-5;q<=12;q++)m=Math.max(m,Math.abs(T.curv[M(i+q)]));raw[i]=clamp(1.6-m/.0045,0,1)}
  for(let p=0;p<2;p++){for(let q=N-1;q>=0;q--)v[q]=Math.min(v[q],Math.sqrt(v[M(q+1)]**2+2*4*T.step));for(let q=0;q<N;q++){const j=M(q+1);v[j]=Math.min(v[j],Math.sqrt(v[q]**2+2*4*T.step))}}
  for(let i=0;i<N;i++){let s=0;for(let q=-8;q<=8;q++)s+=raw[M(i+q)];st[i]=s/17}
  // room to weave beside the line: the narrowest nearby, smoothed (a step here would jerk the car)
  const O=T.line.off,rm=new Float32Array(N),rs=new Float32Array(N);
  for(let i=0;i<N;i++){const mid=O[i]*(1-.75*st[i]);rm[i]=Math.max(0,Math.min(T.wl[i]+mid,T.wr[i]-mid)-1.4)}
  for(let i=0;i<N;i++){let a=0;for(let q=-6;q<=6;q++){let m=9;for(let w=-6;w<=6;w++)m=Math.min(m,rm[M(i+q+w)]);a+=m}rs[i]=a/13}
  P={v,st,rm:rs};paths.set(T,P);return P}
const at=(A,T,u)=>{const i=Math.floor(u),f=u-i;return A[T.M(i)]*(1-f)+A[T.M(i+1)]*f};

// a point beside the centreline: u track samples (any lap), lat metres (+ = right)
export function spot(T,u,lat,o={}){const i=Math.floor(u),f=u-i,M=T.M,A=T.pts[M(i-1)],B=T.pts[M(i)],C=T.pts[M(i+1)],D=T.pts[M(i+2)];
  const na=T.nrm(i),nb=T.nrm(i+1),nx=na[0]+(nb[0]-na[0])*f,ny=na[1]+(nb[1]-na[1])*f;
  o.x=cr(A[0],B[0],C[0],D[0],f)+nx*lat;o.y=cr(A[1],B[1],C[1],D[1],f)+ny*lat;return o}

// ---- the field ----
export function startForm(R,again){const T=R.track;if(!hasForm(T))return null;
  const wet=!!(R.wx&&R.wx.rain>.7&&T.info.pit),n=R.cars.length;
  const F={t:0,k:-1,shot:null,shots:[...(AIR[T.info.id]&&!again?[{id:'air',t:9,run:'hold',who:'track',cam:'air',...AIR[T.info.id]}]:[]),...SHOTS[T.info.id].filter(s=>(!s.only||(s.only==='wet')===wet)&&(!again||s.again))],wet,again:!!again,free:false,skip:false,cut:0,camIdx:0,nextIdx:0,home:0,
    s:new Float64Array(n),v:new Float64Array(n),slot:R.cars.map(c=>(c.prog+(c.t||0))*T.step),lane:R.cars.map(c=>c.s),
    // each driver's own way of weaving
    w:R.cars.map(()=>({a:.75+Math.random()*.35,l:64+Math.random()*14,p:Math.random()*6.28,q:Math.random()*6.28,r:1.15+Math.random()*.5})),
    was:R.cars.map(c=>{const o={};for(const k of KEEP)o[k]=c[k];return o})};
  F.home=R.player.idx;for(let j=0;j<n;j++)F.s[j]=F.slot[j];
  if(T.info.pit)R.sc={phase:'form',v:0,s:wet?(startU(T)+5)*T.step:Math.min(...F.slot)-16,x:null};
  F.R=R;next(F);return F}

const focusOf=(F,w)=>{const R=F.R,n=R.cars.length,p=R.player,i=R.cars.indexOf(p);
  if(w==='lead')w=F.wet?'sc':'pole';
  return w==='sc'||w==='track'?null:w==='player'?p:w==='near'?R.cars[i>0?i-1:1]:w==='mid'?(i===(n>>1)?R.cars[(n>>1)-1]:R.cars[n>>1]):i===0&&n>1&&w!=='pole'?R.cars[1]:R.cars[0]};
const camU=s=>s.pos?s.pos[0]:s.cam==='move'?s.to[0]:null;   // none: the camera travels with the cars
function next(F){const T=F.R.track,R=F.R,n=R.cars.length;F.k++;const s=F.shot=F.shots[F.k];if(!s)return false;
  F.t=0;F.cut++;F.focus=focusOf(F,s.who);F.sc=s.who==='sc'||(s.who==='lead'&&F.wet);F.aim=null;F.fov=0;
  const j=F.focus?R.cars.indexOf(F.focus):0,L=T.N*T.step,gap=s.gap||GAP;
  if(s.run==='park'){const me=R.cars.indexOf(R.player),d=j=>F.slot[j]-(28+3.1*(j-me)-(j<me?22:0));   // the player's car arrives in this shot; the ones ahead are in their boxes, out of the way
    for(let q=0;q<n;q++){F.s[q]=Math.min(F.slot[q],d(q));F.v[q]=F.s[q]<F.slot[q]?11:0}}
  else if(s.at!=null){const u0=s.at*T.step,lead=F.sc?(F.wet?u0-(s.id==='pitin'?70:22):u0+22+(n-1)*gap):u0+j*gap,on=s.id==='arrive';
    if(R.sc&&F.wet)if(on)R.sc=null;else{R.sc.s=F.sc?u0:lead+22;R.sc.v=at(path(T).v,T,R.sc.s/T.step)*.9}
    for(let q=0;q<n;q++){F.s[q]=lead-q*gap;F.v[q]=Math.min(s.cap||99,at(path(T).v,T,F.s[q]/T.step)*(F.wet?.82:.95))}
    if(R.sc&&!F.wet){R.sc.s=lead-(n-1)*gap-22;R.sc.v=F.v[n-1]}}
  if(s.run==='park')R.sc=null;   // in the pits by now
  // off the grid: the lap counts from the line, the way back in from the lap before it (slots lie behind the line)
  if(s.run==='go'||s.run==='hold')for(let q=0;q<n;q++){F.s[q]=F.slot[q];F.v[q]=0}
  if((s.run==='go'||s.run==='hold')&&R.sc){R.sc.s=F.wet?(startU(T)+5)*T.step:Math.min(...F.slot)-16;R.sc.v=0}
  F.go=s.run==='go'?0:null;for(const c of R.cars){c._rb=c._rp=c._rr=null}
  const nx=F.shots[F.k+1],cu=camU(s);F.camIdx=cu==null?null:T.M(Math.round(cu));F.nextIdx=nx&&(camU(nx)??nx.at)!=null?T.M(Math.round(camU(nx)??nx.at)):F.home;
  place(F,0);return true}

const home=s=>s.run==='park'||s.id==='arrive'||s.id==='scin',pits=s=>s.id==='pitin'||s.id==='scin';
export function stepForm(R,dt,ctl){const F=R.form,T=R.track;if(!F)return;F.t+=dt;
  // skip: the button (main.js), or the throttle once it has been let go
  const gas=ctl&&+ctl.gas>.5;if(!gas)F.free=true;if(F.skip||(gas&&F.free)){endForm(R);return}
  const s=F.shot,n=R.cars.length,P=path(T),cap=s.cap||(F.wet?30:37),park=home(s),k=F.wet?.86:1,live=!park&&s.run!=='go'&&s.id!=='pitin';
  if(s.run!=='hold'){
    let as=Infinity,av=0;
    if(R.sc){const S=R.sc,u=T.M(Math.floor(S.s/T.step)),I=T.info.pit,inn=pits(s)&&u>I.path[0][0]-1,z=n-1;let want=Math.min(cap,at(P.v,T,S.s/T.step)*k*1.02);
      if(!F.wet&&!inn)want=Math.min(want,Math.max(0,F.v[z]+(F.s[z]-S.s-(s.run==='go'?14:22))*.5));if(pits(s)&&u>I.limit[0]-14)want=I.speed;
      S.v+=clamp(want-S.v,-7*dt,(s.run==='go'?4.5:5)*dt);S.s+=S.v*dt;if(F.wet&&!inn){as=S.s;av=S.v}}
    for(let q=0;q<n;q++){let want=Math.min(cap,at(P.v,T,F.s[q]/T.step)*k),lim=5.5,gp=q||!F.wet||!R.sc?GAP*(s.gap?s.gap/GAP:1):22;
      // on the straights each driver drops back, then spurts up to the car ahead and brakes: heat for tyres and brakes
      if(live){const W=F.w[q],b=Math.sin(F.t*W.r+W.q)*at(P.st,T,F.s[q]/T.step);want*=1+(b>0?.16:.22)*b;lim=9;if(q)gp+=(b>0?-3.5:7)*Math.abs(b)}
      const g=as-F.s[q];if(g<1e6)want=Math.min(want,Math.max(g>9.5&&s.run!=='go'&&!park?want*.4:0,av+(g-gp*clamp(.45+F.v[q]/55,.62,1))*.6));
      if(s.run==='go'){lim=4.2;if(F.v[q]===0&&g<(q?11:14))want=0}   // each car waits for the one ahead to be clear of its box
      if(park){const d=F.slot[q]-F.s[q];want=d<.02?0:s.run==='park'?Math.min(cap,Math.sqrt(2*3.6*d)+.25):Math.min(want===0&&d>1?2:Math.max(want,d<60?3:0),Math.sqrt(2*3.6*d)+.25);
        if(d<.02){F.s[q]=F.slot[q];F.v[q]=0;as=F.s[q]+GAP;av=0;continue}}
      F.v[q]+=clamp(want-F.v[q],-11*dt,lim*dt);F.s[q]+=F.v[q]*dt;if(park&&F.s[q]>F.slot[q])F.s[q]=F.slot[q];
      // on the way into the boxes the car ahead steers aside to its own box: keep rolling behind it
      as=F.s[q];av=F.v[q];if(park&&F.slot[q]-F.s[q]<14)as=1e9}
  }
  place(F,dt);
  if(F.t>=s.t&&(s.run!=='park'||F.t>s.t+4||F.v.every(v=>v===0)))if(!next(F))endForm(R)}

// lateral place on the road: the racing line through corners, weaving on the straights, the own box at the grid
function lat(F,q,s){const T=F.R.track,P=path(T),u=s/T.step,st=at(P.st,T,u),i=Math.floor(u),f=u-i,O=T.line.off,M=T.M,W=F.w[q];
  const line=cr(O[M(i-1)],O[M(i)],O[M(i+1)],O[M(i+2)],f),env=ease(clamp(.8+.7*Math.sin(s/150+W.q),0,1));
  const mid=line*(1-.75*st),room=at(P.rm,T,u);
  let l=mid+(F.wet?.65:1)*W.a*2.3*room/(room+.9)*1.25*st*env*Math.sin(s*6.283/W.l+W.p);l=clamp(l,-(at(T.wl,T,u)-1.3),at(T.wr,T,u)-1.3);
  const d=Math.abs(s-F.slot[q]),k=1-ease(clamp((d-(home(F.shot)?4:3))/(home(F.shot)?34:40),0,1));return l+(F.lane[q]-l)*k}
const scLat=(T,u,inn)=>{const e=T.info.pit.path[0][0],o=at(T.line.off,T,u)*.5;u=((u%T.N)+T.N)%T.N;return!inn||u<e?o:o+(pitLat(T,u)-o)*ease(clamp((u-e)/8,0,1))};
const A={},B={},C={};
function pose(T,s,L){spot(T,s/T.step,L(s),A);spot(T,(s-1)/T.step,L(s-1),B);spot(T,(s+1)/T.step,L(s+1),C);const h=Math.atan2(C.y-B.y,C.x-B.x);
  let d=Math.atan2(C.y-A.y,C.x-A.x)-Math.atan2(A.y-B.y,A.x-B.x);d=Math.atan2(Math.sin(d),Math.cos(d));return{h,k:d}}   // k: bend of the path (1/m)
function place(F,dt){const R=F.R,T=R.track;
  R.cars.forEach((c,q)=>{const s=F.s[q],v=F.v[q],u=s/T.step,i=Math.floor(u),L=x=>lat(F,q,x),{h,k}=pose(T,s,L),was=Math.hypot(c.vx,c.vy);
    c.x=A.x;c.y=A.y;c.h=h;c.vx=Math.cos(h)*v;c.vy=Math.sin(h)*v;c.idx=T.M(i);c.t=u-i;c.s=L(s);c.off=false;c.surf='a';
    const z=T.ground?T.ground.at(c.idx,c.t,c.s,T.step).z:T.elev[c.idx];c.z=z;c.pitch=c.roll=0;
    const st=clamp(Math.atan(k*WB)/steerMax(v),-1,1);c.steer=dt?c.steer+(st-c.steer)*Math.min(1,dt*9):st;
    c.ax=dt?c.ax+(clamp((v-was)/dt,-12,6)-c.ax)*Math.min(1,dt*8):0;c.ay=v*v*k;
    c.roll=clamp(c.ay*.0009,-.02,.02);c.pitch=clamp(c.ax*.002,-.02,.012)});
  const S=R.sc;if(S&&S.phase==='form'){const L=x=>scLat(T,x/T.step,pits(F.shot)),{h}=pose(T,S.s,L);S.x=A.x;S.y=A.y;S.h=h;S.idx=T.M(Math.floor(S.s/T.step))}}

export function endForm(R){const F=R.form;if(!F)return;R.cars.forEach((c,q)=>{Object.assign(c,F.was[q],{_rb:null,_rp:null,_rr:null})});
  if(R.sc&&R.sc.phase==='form')R.sc=null;R.form=null;R.intro=0}

// ---- the pictures ----
const lvl=(T,u)=>at(T.elev,T,u);   // height of the road, without steps
const _v={x:0,y:0,z:0};
const hgt=(T,u,x,y)=>{const e=T.elev[T.M(Math.round(u))];return(T.__surfY&&T.__surfY(x,y,e))??e};
function point(T,p,o){spot(T,p[0],p[1],o);o.z=T.elev[T.M(Math.round(p[0]))]+p[2];return o}
// the drone over the circuit: distance and angles run evenly, the aim moves from the circuit to the grid
const airV=(az,el)=>{az/=57.2958;el/=57.2958;return[Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el)]};
function airShot(F,cam,t){const T=F.R.track,s=F.shot,g=startU(T),G=[...T.pts[g].slice(0,2),T.elev[g]],P=T.pts.map((p,i)=>[p[0],p[1],T.elev[i]]);
  if(!F.air||F.air.asp!==cam.aspect){const m=k=>{let a=1e9,b=-1e9;for(const p of P){a=Math.min(a,p[k]);b=Math.max(b,p[k])}return(a+b)/2},C=[m(0),m(1),m(2)],k=s.aim??1,A=G.map((v,i)=>v+(C[i]-v)*k);let d=s.from[2];
    if(!d){const V=airV(s.from[0],s.from[1]),h=Math.hypot(V[0],V[1]),R=[V[1]/h,-V[0]/h,0],U=[-V[2]*V[0]/h,-V[2]*V[1]/h,h],q=Math.tan(21/57.2958),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];d=0;
      for(const p of P){const w=p.map((v,i)=>v-A[i]);d=Math.max(d,dot(w,V)+Math.abs(dot(w,U))/(q*.9),dot(w,V)+Math.abs(dot(w,R))/(q*cam.aspect*.94))}}
    F.air={asp:cam.aspect,A,d:F.wet?Math.min(d,s.wet):d}}
  const e=ease(t)*.75+t*.25,a=F.air,mix=(p,q)=>p+(q-p)*e,V=airV(mix(s.from[0],s.to[0]),mix(s.from[1],s.to[1])),d=a.d*Math.pow(s.to[2]/a.d,e),L=a.A.map((v,i)=>mix(v,G[i]));
  cam.position.set(L[0]+V[0]*d,L[2]+V[2]*d,L[1]+V[1]*d);cam.near=2;cam.fov=42;cam.lookAt(L[0],L[2],L[1]);_v.x=G[0];_v.y=G[1];_v.z=G[2];return _v}
// from up there the usual haze would hide the circuit: thinner for this shot, back to normal on the way down. Returns the way back
export function airHaze(R,fog,cam){const F=R.form,s=F.shot,t=clamp(F.t/s.t,0,1),k=1-t*t*t,n=fog.near,f=fog.far,c=cam.far,[a,b]=F.wet?[500,Math.max(f,4200)]:[1500,Math.max(f,11000)];
  fog.near=n+(a-n)*k;fog.far=f+(b-f)*k;cam.far=9000;cam.updateProjectionMatrix();return()=>{fog.near=n;fog.far=f;cam.far=c;cam.updateProjectionMatrix()}}
// places the camera; returns the point it looks at (the shadows are drawn around it)
export function formShot(R,cam,dt){const F=R.form,T=R.track,s=F.shot,t=clamp(F.t/s.t,0,1);
  const S=F.sc&&R.sc?R.sc:null,c=F.focus||R.cars[0],near=.6;let P,L,fov;if(s.cam==='air')return airShot(F,cam,t);
  if(s.cam==='move'){const e=ease(t),a=point(T,s.from,{}),b=point(T,s.to,{}),la=point(T,s.look[0],{}),lb=point(T,s.look[1],{}),m=(p,q,k)=>p[k]+(q[k]-p[k])*e;
    P={x:m(a,b,'x'),y:m(a,b,'y'),z:m(a,b,'z')};L={x:m(la,lb,'x'),y:m(la,lb,'y'),z:m(la,lb,'z')};fov=s.fov[0]+(s.fov[1]-s.fov[0])*e}
  else if(s.cam==='fly'){const e=t*t*(3-2*t)*.6+t*.4,run=p=>{const q=p.map(v=>point(T,v,{})),n=q.length-1,x=e*n,i=Math.min(n-1,Math.floor(x)),f=x-i,g=j=>q[clamp(j,0,n)],o={};
      for(const k of['x','y','z'])o[k]=cr(g(i-1)[k],g(i)[k],g(i+1)[k],g(i+2)[k],f);return o};P=run(s.path);L=run(s.look);fov=s.fov[0]+(s.fov[1]-s.fov[0])*e}
  else{const o=S||c,z=S?hgt(T,S.idx,S.x,S.y):(c.zVis??c.z);
    if(s.cam==='heli'){const e=ease(t),m=(S?S.s:F.s[R.cars.indexOf(c)]),w=i=>s.from[i]+(s.to[i]-s.from[i])*e,n=F.t,
        pt=(d,l,h)=>{const u=(m+d)/T.step,q=spot(T,u,l,{});q.z=lvl(T,u)+h;return q};
      // the flight wanders a little and leans into its turn, as a real one does
      P=pt(w(0)+.5*Math.sin(n*.9),w(1)+.22*Math.sin(n*1.3+1),w(2)+.12*Math.sin(n*1.7));L=pt(s.look[0],s.look[1]+(o===c?.35*c.s:0),s.look[2]);
      cam.position.set(P.x,P.z,P.y);cam.near=.3;cam.fov=s.fov[0]+(s.fov[1]-s.fov[0])*e;cam.lookAt(L.x,L.z,L.y);cam.rotateZ(.045*Math.sin(Math.PI*t)*Math.sign(s.to[1]-s.from[1]));_v.x=L.x;_v.y=L.y;_v.z=L.z;return _v}
    if(s.cam==='box'){const q=R.cars.indexOf(c),u=F.slot[q]/T.step,sd=Math.sign(F.lane[q])||1,[du,out,h]=s.off;P=point(T,[u+du,F.lane[q]+sd*out,h],{});L={x:o.x,y:o.y,z:z+.55}}
    // riding along low beside the front wheel (metres ahead of the car, to its right, up): the view turns with the car
    else if(s.cam==='ride'){const e=ease(t),q=k=>s.from[k]+(s.to[k]-s.from[k])*e,X=Math.cos(o.h),Y=Math.sin(o.h),W=(a,b,h)=>({x:o.x+X*a-Y*b,y:o.y+Y*a+X*b,z:z+h});
      P=W(q(0),q(1),q(2));L=W(...s.look);cam.position.set(P.x,P.z,P.y);cam.near=.2;cam.fov=s.fov[0]+(s.fov[1]-s.fov[0])*e;cam.lookAt(L.x,L.z,L.y);cam.rotateZ(s.tilt||0);_v.x=L.x;_v.y=L.y;_v.z=L.z;return _v}
    else{const e=ease(t);P=point(T,s.pos,{});const Q=spot(T,s.pos[0]+(e-.5)*1.1,s.pos[1],{});P.x=Q.x;P.y=Q.y;P.z+=1.5*e;L={x:o.x,y:o.y,z:z+.6}}
    // the operator: a touch behind the car, a little unsteady on the long lens
    if(!F.aim||F.aimCut!==F.cut){F.aim={...L};F.aimCut=F.cut}const k=1-Math.exp(-dt*9);for(const a of['x','y','z'])F.aim[a]+=(L[a]-F.aim[a])*k;L=F.aim;
    const d=Math.hypot(L.x-P.x,L.y-P.y,L.z-P.z),w=(s.w||8)*(s.cam==='pan'?1.4-.62*ease(t):1);let f=2*Math.atan(w/2/cam.aspect/Math.max(2,d))*57.3;f=clamp(f,3.4,s.cam==='box'?46:52);F.fov=F.fov?F.fov+(f-F.fov)*(1-Math.exp(-dt*5)):f;fov=F.fov;
    const j=d*Math.tan(fov/115)*.02,n=F.t*1.7;L={x:L.x+j*Math.sin(n*2.1),y:L.y+j*Math.sin(n*1.7+2),z:L.z+j*Math.sin(n*2.9+1)}}
  cam.position.set(P.x,P.z,P.y);cam.near=near;cam.fov=fov;cam.lookAt(L.x,L.z,L.y);_v.x=L.x;_v.y=L.y;_v.z=L.z;return _v}
