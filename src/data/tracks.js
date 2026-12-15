// Circuit registry, in 2026 calendar order. `sectors` = S1/S2 end as a fraction of the lap (approximate).
// Centrelines: TUMFTM racetrack-database (LGPL-3.0), converted by tools/track2json.py.
export const TRACKS=[
  {id:'albert_park',name:'Albert Park',country:'Australia',flag:'🇦🇺',laps:58,sectors:[0.33,0.66]},
  {id:'suzuka',name:'Suzuka',country:'Japan',flag:'🇯🇵',laps:53,sectors:[0.3,0.68]},
  {id:'bahrain',name:'Bahrain',country:'Bahrain',flag:'🇧🇭',laps:57,sectors:[0.33,0.66]},
  {id:'silverstone',name:'Silverstone',country:'Great Britain',flag:'🇬🇧',laps:52,sectors:[0.33,0.66]},
  {id:'spa',name:'Spa-Francorchamps',country:'Belgium',flag:'🇧🇪',laps:44,sectors:[0.3,0.7]},
  {id:'hungaroring',name:'Hungaroring',country:'Hungary',flag:'🇭🇺',laps:70,sectors:[0.33,0.66]},
  {id:'zandvoort',name:'Zandvoort',country:'Netherlands',flag:'🇳🇱',laps:72,sectors:[0.33,0.66]},
  {id:'monza',name:'Monza',country:'Italy',flag:'🇮🇹',laps:53,sectors:[0.35,0.68]},
  {id:'marina_bay',name:'Marina Bay',country:'Singapore',flag:'🇸🇬',laps:62,sectors:[0.33,0.66],soon:true},
  {id:'cota',name:'Circuit of the Americas',country:'USA',flag:'🇺🇸',laps:56,sectors:[0.33,0.66]},
  {id:'yas_marina',name:'Yas Marina',country:'Abu Dhabi',flag:'🇦🇪',laps:58,sectors:[0.33,0.66]},
];
export const trackInfo=id=>TRACKS.find(t=>t.id===id);
