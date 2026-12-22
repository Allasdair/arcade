// ===================== Starling campaigns, Classic and the Daily Mission =====================
// The pilot comes home from beyond the system by Pluto and fights inward, world by world, to the Sun. Ten campaigns: Pluto
// (an 8-level tutorial with a small boss), then nine worlds of 25 levels in three chapters (10, 10 and 5 levels) with a boss
// every 5 levels. Every world fields the same enemy roles under its own faction's names and look, plus one unique unit.
// Each campaign has its own difficulty curve (heat start → peak). Worlds not built yet are listed but locked.
const fmtTime=s=>{ s=Math.max(0,Math.floor(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };
const fmtNum=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
// roles (the engine's unit types): krill = swarmer, dart = diver, nautilus = leader (drops a power-up), jelly = splitter,
// spout = bomber, shellback = front shield, mini = a boss hangar's drone; siren is Neptune's unique unit
const ROLES=['krill','dart','nautilus','jelly','spout','shellback'];
const CAMPAIGNS=[
 {id:'pluto',code:'pl',name:'Pluto',faction:'Plutonians',sub:'The edge of the system, where the pilot comes home',n:8,heat:[0,15],playable:1,bosses:{8:'charon'},
  units:{krill:'Mite',dart:'Shard',nautilus:'Warden',jelly:'Floe',spout:'Sleet',shellback:'Crust',mini:'Mite'},unique:null,
  chapters:[{name:'Homecoming',sub:'Pluto and Charon',to:8}],
  names:['Arrival','Thin Ice','Roll Call','Supply Line','Cracks','Hailstones','Hard Crust','Charon']},
 {id:'neptune',code:'ne',name:'Neptune',faction:'Neptonians',sub:'The ice giant and its moons',n:25,heat:[10,60],dens:[1.3,2],playable:1,
  bosses:{5:'thalassa',10:'despina',15:'proteus',20:'triton',25:'neso'},
  units:{krill:'Krill',dart:'Dart',nautilus:'Nautilus',jelly:'Jelly',spout:'Spout',shellback:'Shellback',siren:'Siren',mini:'Krill'},unique:'siren',
  twists:{7:'noroll',14:'dark',22:'onelife'},
  chapters:[{name:'The Rings',sub:'The inner moons, among Neptune\'s ring arcs',to:10},{name:'The Deep',sub:'The larger moons, inside Neptune\'s storms',to:20},{name:'The Far Reaches',sub:'The distant, irregular outer moons',to:25}],
  names:['First Light','Ring Dust','Siren Song','Shepherd Moons','Thalassa','Spiral Shells','Standing Ground','Through the Arcs','Ringfall','Despina',
   'Undertow','Pressure','Current Run','Lights Out','Proteus','Bloom','Squall','Rip Current','The Great Dark Spot','Triton',
   'Long Orbit','Last Chance','Night Side','The Long Dark','Neso']},
 // Uranus spins on its side (its axis is tipped about 98°), so its thin, dark rings stand on end; its moons are named for
 // characters from Shakespeare and Pope
 {id:'uranus',code:'ur',name:'Uranus',faction:'Uranians',sub:'The tilted ice giant',n:25,heat:[14,63],dens:[1.3,2],playable:1,
  bosses:{5:'miranda',10:'ariel',15:'umbriel',20:'titania',25:'oberon'},
  units:{krill:'Gyro',dart:'Spindle',nautilus:'Pivot',jelly:'Twinling',spout:'Hailer',shellback:'Bulwark',tumbler:'Tumbler',mini:'Gyro'},unique:'tumbler',
  twists:{7:'nopups',14:'storm',22:'dark'},
  chapters:[{name:'Tipped Over',sub:'An ice giant that spins on its side',to:10},{name:'The Dark Rings',sub:'Thin rings of dark ice, standing on end',to:20},{name:'Oberon\'s Reach',sub:'Out to the farthest of the five great moons',to:25}],
  names:['Cold Approach','Methane Blue','Sideways Spin','Epsilon Ring','Miranda','Verona Rupes','Ninety-Eight Degrees','Long Polar Night','Ring Dance','Ariel',
   'Herschel\'s Comet','Diamond Rain','Dark Ice','Polar Hood','Umbriel','Wunda','The Coldest Sky','Upright Rings','Twenty-Year Summer','Titania',
   'Messina Chasma','Last Light','The Crooked Field','Ice Giant Storm','Oberon']},
 // Saturn: rings mostly tens of metres thick split by the Cassini Division, a six-sided storm at the north pole, and Titan's haze
 {id:'saturn',code:'sa',name:'Saturn',faction:'Saturnians',sub:'The ringed giant',n:25,heat:[18,66],dens:[1.3,2],playable:1,
  bosses:{5:'mimas',10:'enceladus',15:'tethys',20:'rhea',25:'titan'},
  units:{krill:'Pebble',dart:'Sliver',nautilus:'Herald',jelly:'Fracture',spout:'Hexer',shellback:'Ringguard',hooper:'Hooper',mini:'Pebble'},unique:'hooper',
  twists:{7:'noroll',14:'dark',22:'onelife'},
  chapters:[{name:'Ring Plane',sub:'Ice from dust grains to boulders, in a sheet mostly tens of metres thick',to:10},{name:'The Hexagon',sub:'Above the six-sided storm at the north pole',to:20},{name:'Titan\'s Haze',sub:'An orange moon under a thick, hazy sky',to:25}],
  names:['Golden Hour','Lighter Than Water','Prometheus','Ring Plane Crossing','Mimas','Herschel Crater','Cassini Division','Spokes','The F Ring','Enceladus',
   'Tiger Stripes','The Hexagon','Encke Gap','The Long Season','Tethys','Ithaca Chasma','Odysseus','Two-Faced Iapetus','The Great White Spot','Rhea',
   'Methane Seas','Kraken Mare','Orange Haze','Under the Clouds','Titan']},
 // Jupiter: belts and zones of cloud, the Great Red Spot (a storm wider than Earth), and the four Galilean moons
 {id:'jupiter',code:'ju',name:'Jupiter',faction:'Jovians',sub:'The storm giant',n:25,heat:[22,70],dens:[1.3,2],playable:1,
  bosses:{5:'amalthea',10:'io',15:'europa',20:'callisto',25:'ganymede'},
  units:{krill:'Cirrus',dart:'Bolt',nautilus:'Tempest',jelly:'Gust',spout:'Thunderhead',shellback:'Anvil',stormcell:'Stormcell',mini:'Cirrus'},unique:'stormcell',
  twists:{7:'storm',14:'nopups',22:'onelife'},
  chapters:[{name:'The Belts',sub:'Bands of cloud racing in opposite directions',to:10},{name:'The Great Red Spot',sub:'A storm wider than Earth',to:20},{name:'The Galilean Moons',sub:'Io, Europa, Ganymede and Callisto',to:25}],
  names:['King of Planets','Cloud Belts','Zones and Belts','Jet Streams','Amalthea','Lightning','Ammonia Ice','Ten-Hour Day','The Faint Rings','Io',
   'Loki Patera','Tvashtar','Sulphur Snow','The Red Spot','Europa','Under the Ice','Conamara Chaos','Valhalla','Radiation Belts','Callisto',
   'Magnetosphere','Galileo\'s Moons','Aurora','The Storm Below','Ganymede']},
 // Mars: rust dust over old lava plains, Valles Marineris, the Tharsis volcanoes and Olympus Mons, polar ice, blue sunsets
 {id:'mars',code:'ma',name:'Mars',faction:'Martians',sub:'The red world',n:25,heat:[26,74],dens:[1.3,2],playable:1,
  bosses:{5:'deimos',10:'phobos',15:'valles',20:'tharsis',25:'olympus'},
  units:{krill:'Scrapper',dart:'Lancer',nautilus:'Marshal',jelly:'Cluster',spout:'Mortar',shellback:'Bastion',sapper:'Sapper',mini:'Scrapper'},unique:'sapper',
  twists:{7:'dark',14:'noroll',22:'onelife'},
  chapters:[{name:'The Red Plains',sub:'Rust-coloured dust over old lava plains',to:10},{name:'Valles Marineris',sub:'A canyon that would stretch across the United States',to:20},{name:'Olympus Mons',sub:'The tallest volcano in the solar system',to:25}],
  names:['Red Planet','Thin Air','Utopia Planitia','Dust Devils','Deimos','Acidalia','Blue Sunset','Gale Crater','Stickney','Phobos',
   'Hellas Basin','Jezero','Global Dust Storm','Noctis Labyrinthus','Valles','Syrtis Major','Arsia Mons','Pavonis Mons','Ascraeus Mons','Tharsis',
   'Polar Cap','Elysium','Long Shadows','Roof of the World','Olympus']},
 // The Moon: Earthrise, the dark seas of old lava, Tycho's rays, the far side, ice in shadowed craters, and Tranquility Base
 {id:'moon',code:'mo',name:'Moon & Earth',faction:'Lunarians',sub:'Cleanse the Moon, with Earth in sight',n:25,heat:[30,78],dens:[1.3,2],playable:1,
  bosses:{5:'nubium',10:'crisium',15:'imbrium',20:'serenity',25:'tranquility'},
  units:{krill:'Dustling',dart:'Glider',nautilus:'Crescent',jelly:'Halfmoon',spout:'Crater',shellback:'Regolith',eclipser:'Eclipser',mini:'Dustling'},unique:'eclipser',
  twists:{7:'dark',14:'nopups',22:'noroll'},
  chapters:[{name:'Earthrise',sub:'Home in sight, beyond the Moon',to:10},{name:'The Seas',sub:'Dark plains of old lava that early astronomers took for seas',to:20},{name:'Tranquility',sub:'Where people first walked on the Moon',to:25}],
  names:['Earthrise','Earthshine','Shadowed Craters','Lunar Highlands','Nubium','Copernicus','New Moon','Tycho\'s Rays','Ocean of Storms','Crisium',
   'The Far Side','Tidal Lock','Rilles','Lunar Night','Imbrium','South Pole','Shackleton','Moonquake','Ice in the Dark','Serenity',
   'Apennine Mountains','Hadley Rille','Eagle','Footprints','Tranquility']},
 // Venus: sulphuric acid clouds that circle the planet in four days, crushing air, the hottest surface, and a backwards spin
 {id:'venus',code:'ve',name:'Venus',faction:'Venusians',sub:'Under the acid clouds',n:25,heat:[34,83],dens:[1.3,2],playable:1,
  bosses:{5:'lada',10:'alpha',15:'aphrodite',20:'ishtar',25:'vesper'},
  units:{krill:'Wisp',dart:'Stinger',nautilus:'Matriarch',jelly:'Spore',spout:'Blister',shellback:'Carapace',smogger:'Smogger',mini:'Wisp'},unique:'smogger',
  twists:{7:'noroll',14:'storm',23:'dark'},
  chapters:[{name:'The Cloud Tops',sub:'Sulphuric acid clouds that circle the planet in four days',to:10},{name:'Under the Veil',sub:'Air ninety times as heavy as Earth\'s',to:20},{name:'The Furnace',sub:'The hottest surface of any planet',to:25}],
  names:['Morning Star','Acid Clouds','Sulphuric Rain','Super-Rotation','Lada','The Y Cloud','Backwards Sunrise','Greenhouse','Ninety Atmospheres','Alpha',
   'Longer Than a Year','Pancake Domes','Phases','Hottest Planet','Aphrodite','Venera','Maat Mons','Ashen Light','Coronae','Ishtar',
   'Maxwell Montes','Transit','Under the Veil','Furnace','Vesper']},
 // Mercury: the smallest planet and the fastest round the Sun; cratered, shrunken into cliffs, with bright hollows, the vast
 // Caloris basin, ice in polar shadows, and a Sun three times as wide as ours in its sky
 {id:'mercury',code:'me',name:'Mercury',faction:'Mercurians',sub:'Closest to the Sun',n:25,heat:[38,88],dens:[1.3,2],playable:1,
  bosses:{5:'borealis',10:'hollows',15:'perihelion',20:'caloris',25:'quicksilver'},
  units:{krill:'Spark',dart:'Streak',nautilus:'Courier',jelly:'Droplet',spout:'Cinder',shellback:'Slag',blinker:'Blinker',mini:'Spark'},unique:'blinker',
  twists:{7:'storm',14:'nopups',22:'onelife'},
  chapters:[{name:'The Swift Planet',sub:'The smallest planet, and the fastest round the Sun',to:10},{name:'The Scarps',sub:'Cliffs raised as the planet shrank while it cooled',to:20},{name:'Into the Glare',sub:'Where the Sun looks three times as wide as from Earth',to:25}],
  names:['Swift Messenger','Closest to the Sun','Twin Sunrise','Bright Rays','Borealis','Ice at the Poles','Hot Poles','Three Spins, Two Years','Discovery Rupes','Hollows',
   'Shrinking World','Iron Heart','The Spider','The Long Day','Perihelion','Einstein\'s Orbit','Weird Terrain','Terminator Line','Messenger','Caloris',
   'BepiColombo','Four Hundred Degrees','Sunward','The Glare','Quicksilver']},
 // The Sun: the solar wind, a corona hotter than a million degrees, sunspots, prominences and flares, and the boiling surface
 {id:'sun',code:'su',name:'The Sun',faction:'Solarians',sub:'The last stand',n:25,heat:[45,90],dens:[1.3,2],playable:1,
  bosses:{5:'prominence',10:'chromos',15:'corona',20:'helios',25:'sol'},
  units:{krill:'Ember',dart:'Comet',nautilus:'Sunspot',jelly:'Fission',spout:'Nova',shellback:'Aegis',flare:'Flare',mini:'Ember'},unique:'flare',
  twists:{7:'storm',14:'noroll',22:'onelife'},
  chapters:[{name:'Solar Wind',sub:'A stream of charged particles blowing out past every planet',to:10},{name:'The Corona',sub:'A crown of gas over a million degrees, far hotter than the surface below',to:20},{name:'The Photosphere',sub:'The visible surface, boiling at about 5,500 °C',to:25}],
  names:['Eight Minutes','Solar Wind','First Flare','Granulation','Prominence','Sunspots','Solar Maximum','Helium','Spicules','Chromos',
   'Magnetic Loops','Coronal Rain','Sunspot Cycle','Carrington','Corona','Million Degrees','Mass Ejection','Parker\'s Wake','Supergranules','Helios',
   'Photosphere','Ninety-Nine Percent','Convection Zone','Heart of the Sun','Sol']}];
const CAMP_BY={}; CAMPAIGNS.forEach((C,i)=>{ C.ci=i; CAMP_BY[C.id]=C; });
const unitName=(k,ci)=>{ const C=CAMPAIGNS[ci==null?1:ci]; return (C.units&&C.units[k])||CAMPAIGNS[1].units[k]||k; };
const TWIST_NAMES={noroll:'No roll',onelife:'One life',nopups:'No power-ups',storm:'Bullet storm',dark:'Darkness'};
const TYPE_NAMES={krill:'Krill',dart:'Dart',nautilus:'Nautilus',jelly:'Jelly',spout:'Spout',shellback:'Shellback',siren:'Siren',mini:'Krill'};
const PUP_NAMES={spread:'Spread',rapid:'Rapid',lance:'Lance',shield:'Shield',bomb:'Bomb',wing:'Wingman'};
// per-level accuracy targets for the third star, from the casual bot (tests/sim.js levels, 8 runs, 2026-11-29; Mercury and the Sun 2026-12-03): its median
// accuracy with aimed auto-fire rounded down to 5% and capped at 90%; Pluto (the tutorial) is capped at 70%.
// ACC_TARGETS (in heat.js) is the fallback for a level with no measured value.
const ACC_LEVEL={pl1:0.7,pl2:0.7,pl3:0.7,pl4:0.7,pl5:0.7,pl6:0.7,pl7:0.7,pl8:0.7,ne1:0.9,ne2:0.8,ne3:0.85,ne4:0.9,ne5:0.9,ne6:0.9,ne7:0.9,ne8:0.8,ne9:0.8,ne10:0.9,ne11:0.85,ne12:0.9,ne13:0.85,ne14:0.85,ne15:0.9,ne16:0.85,ne17:0.85,ne18:0.9,ne19:0.85,ne20:0.9,ne21:0.9,ne22:0.9,ne23:0.9,ne24:0.8,ne25:0.8,
 ur1:0.9,ur2:0.75,ur3:0.8,ur4:0.75,ur5:0.9,ur6:0.9,ur7:0.85,ur8:0.9,ur9:0.9,ur10:0.9,ur11:0.75,ur12:0.8,ur13:0.9,ur14:0.8,ur15:0.85,ur16:0.85,ur17:0.8,ur18:0.85,ur19:0.8,ur20:0.9,ur21:0.8,ur22:0.9,ur23:0.85,ur24:0.85,ur25:0.85,sa1:0.9,sa2:0.7,sa3:0.9,sa4:0.85,sa5:0.9,sa6:0.9,sa7:0.9,sa8:0.85,sa9:0.9,sa10:0.9,sa11:0.85,sa12:0.9,sa13:0.85,sa14:0.9,sa15:0.85,sa16:0.85,sa17:0.85,sa18:0.85,sa19:0.85,sa20:0.9,sa21:0.85,sa22:0.8,sa23:0.85,sa24:0.85,sa25:0.9,ju1:0.8,ju2:0.75,ju3:0.9,ju4:0.9,ju5:0.65,ju6:0.9,ju7:0.85,ju8:0.8,ju9:0.9,ju10:0.9,ju11:0.85,ju12:0.85,ju13:0.75,ju14:0.9,ju15:0.9,ju16:0.85,ju17:0.85,ju18:0.9,ju19:0.8,ju20:0.9,ju21:0.9,ju22:0.9,ju23:0.85,ju24:0.8,ju25:0.9,
 ma1:0.9,ma2:0.85,ma3:0.9,ma4:0.8,ma5:0.75,ma6:0.9,ma7:0.85,ma8:0.85,ma9:0.85,ma10:0.65,ma11:0.9,ma12:0.85,ma13:0.9,ma14:0.85,ma15:0.9,ma16:0.9,ma17:0.8,ma18:0.8,ma19:0.85,ma20:0.9,ma21:0.85,ma22:0.8,ma23:0.8,ma24:0.8,ma25:0.9,mo1:0.85,mo2:0.7,mo3:0.85,mo4:0.85,mo5:0.85,mo6:0.85,mo7:0.9,mo8:0.85,mo9:0.9,mo10:0.85,mo11:0.8,mo12:0.9,mo13:0.9,mo14:0.9,mo15:0.9,mo16:0.9,mo17:0.85,mo18:0.9,mo19:0.85,mo20:0.9,mo21:0.8,mo22:0.85,mo23:0.85,mo24:0.85,mo25:0.9,ve1:0.75,ve2:0.75,ve3:0.9,ve4:0.85,ve5:0.9,ve6:0.85,ve7:0.9,ve8:0.8,ve9:0.85,ve10:0.9,ve11:0.85,ve12:0.85,ve13:0.85,ve14:0.8,ve15:0.9,ve16:0.8,ve17:0.9,ve18:0.85,ve19:0.85,ve20:0.9,ve21:0.85,ve22:0.85,ve23:0.85,ve24:0.85,ve25:0.9,
 me1:0.9,me2:0.8,me3:0.8,me4:0.85,me5:0.65,me6:0.9,me7:0.9,me8:0.85,me9:0.75,me10:0.65,me11:0.85,me12:0.9,me13:0.85,me14:0.85,me15:0.9,me16:0.85,me17:0.8,me18:0.85,me19:0.8,me20:0.85,me21:0.85,me22:0.8,me23:0.85,me24:0.85,me25:0.8,su1:0.9,su2:0.8,su3:0.9,su4:0.75,su5:0.9,su6:0.9,su7:0.9,su8:0.85,su9:0.8,su10:0.9,su11:0.85,su12:0.9,su13:0.75,su14:0.85,su15:0.9,su16:0.85,su17:0.85,su18:0.85,su19:0.8,su20:0.9,su21:0.85,su22:0.9,su23:0.8,su24:0.9,su25:0.85};
const chapterOf=(C,n)=>C.chapters.findIndex(ch=>n<=ch.to);

// Pluto: one idea a level, in this order (the tip says what's new); the roles arrive one by one
const PLUTO=[{types:['krill'],st:1},{types:['krill','dart'],st:2,intro:'dart'},{types:['krill','dart'],st:2,lesson:'roll'},
 {types:['krill','dart','nautilus'],st:2,intro:'nautilus',pk:['spread','rapid','shield']},{types:['krill','dart','nautilus','jelly'],st:2,intro:'jelly',pk:['spread','rapid','shield']},
 {types:['krill','dart','nautilus','spout'],st:2,intro:'spout',pk:['spread','rapid','shield','bomb']},{types:['krill','dart','nautilus','jelly','spout','shellback'],st:1,g:1,intro:'shellback',pk:['spread','rapid','shield','bomb','lance']},
 {boss:1,pk:['spread','rapid','shield','bomb','lance']}];
function plutoRecipe(C,n){ const P=PLUTO[n-1], heat=n===8?15:Math.round(12*(n-1)/6), id=C.code+n, N=h=>({t:'n',heat:h,types:P.types});
  const stages=P.boss?[{t:'b',heat,boss:C.bosses[8]}]:[...Array(P.st)].map((_,i)=>N(heat+i)).concat(P.g?[{t:'g',heat,types:P.types}]:[]);
  if(P.intro&&!P.boss) stages[0].only={0:P.intro,1:P.intro};
  return {id,ci:C.ci,n,ch:0,camp:C.id,name:C.names[n-1],heat,stages,pupKinds:P.pk||[],nopupsTut:!P.pk,twist:null,boss:P.boss?C.bosses[8]:null,
    seed:`STC2|${id}`,dens:null,acc:ACC_LEVEL[id]||ACC_TARGETS[0],intro:P.intro||null,lesson:P.lesson||null}; }
// a 25-level world: the roles arrive over the first chapter (the unique unit at 3; splitter, bomber and shield at 6, 7 and 8), a Gauntlet at 4, 9, 13, 18 and 23,
// a boss every 5 levels, twists at the levels the world names, four rising stages at 12 and 19, four swarm stages at 24
const ARRIVE={1:['krill','dart'],2:['nautilus'],3:['unique'],6:['jelly'],7:['spout'],8:['shellback']};
const SWARM_CAP=90; // past this a full swarm stops being a fight (Mercury and the Sun would reach 94-101)
function worldRecipe(C,n){ const id=C.code+n, h0=C.heat[0], h1=C.heat[1], dip=(n>5&&n%5===1)?3:0, heat=Math.round(h0+(h1-h0)*(n-1)/24-dip);
  const types=[]; let intro=null; for(let k=1;k<=n;k++) for(const r of ARRIVE[k]||[]){ const t=r==='unique'?C.unique:r; if(t){ types.push(t); if(k===n&&n>1) intro=t; } }
  const N=(h,o)=>Object.assign({t:'n',heat:h,types},o||{}), G=h=>({t:'g',heat:h,types:types.filter(t=>t!=='siren')}), B=()=>({t:'b',heat,boss:C.bosses[n]});
  let stages;
  switch(n){
    case 1: stages=[N(heat)]; break;
    case 2: case 6: case 7: case 16: stages=[N(heat),N(heat+2)]; break;
    case 3: stages=[N(heat),N(heat+2)]; break;
    case 4: case 13: stages=[G(heat)]; break;
    case 9: case 18: stages=[N(heat),G(heat+2)]; break;
    case 12: case 19: stages=[N(heat),N(heat+3),N(heat+6),N(heat+9)]; break;
    case 23: stages=[N(heat),N(heat+2),G(heat+4)]; break;
    case 24: stages=[2,4,6,8].map(d=>N(Math.min(heat+d,SWARM_CAP),{swarm:1})); break; // the hardest regular level; swarms top out at SWARM_CAP
    default: stages=n%5===0?[B()]:[N(heat),N(heat+2),N(heat+4)]; }
  if(intro&&stages[0].t==='n') stages[0].only={0:intro,1:intro};
  const twist=(C.twists||{})[n]||null;
  if(twist==='onelife') stages=[N(heat-6)]; // one life: a single, slightly cooler stage
  return {id,ci:C.ci,n,ch:chapterOf(C,n),camp:C.id,name:C.names[n-1],heat,stages,pupKinds:['spread','rapid','shield','lance','bomb','wing'],twist,boss:n%5===0?C.bosses[n]:null,
    seed:`STC2|${id}`,dens:C.dens||null,acc:ACC_LEVEL[id]||ACC_TARGETS[Math.min(2,Math.floor(3*(n-1)/25))],intro}; }
const recipe=(ci,n)=>{ const C=CAMPAIGNS[ci]; return C.n===8?plutoRecipe(C,n):worldRecipe(C,n); };
const LEVELS=[]; for(const C of CAMPAIGNS) if(C.playable) for(let n=1;n<=C.n;n++) LEVELS.push(recipe(C.ci,n));
const LEVEL_BY={}; for(const L of LEVELS) LEVEL_BY[L.id]=L;
const lastLevelId=ci=>CAMPAIGNS[ci].code+CAMPAIGNS[ci].n;
function levelCfg(L,extra){ const tw=L.twist;
  return Object.assign({mode:'campaign',lid:L.id,world:L.camp,stages:L.stages,lives:tw==='onelife'?1:3,pups:tw!=='nopups'&&L.pupKinds.length>0,pupKinds:L.pupKinds,roll:tw!=='noroll',
    storm:tw==='storm',dark:tw==='dark',speed:1,mult:1,seed:L.seed,dens:L.dens},extra||{}); }
function levelLabel(L){ const s=L.stages, g=s.filter(x=>x.t==='g').length, n=s.filter(x=>x.t==='n').length;
  if(L.boss) return 'Boss';
  const p=[]; if(n) p.push(n===1?'1 stage':`${n} stages`); if(g) p.push('Gauntlet'); if(L.twist) p.push(TWIST_NAMES[L.twist]); if(L.intro) p.push('New: '+unitName(L.intro,L.ci)); return p.join(' · '); }
function levelTip(L){ if(L.boss) return BOSS_TIPS[L.boss];
  if(L.ci===0) return TUT_TIPS[L.n-1];
  if(L.twist) return TWIST_TIPS[L.twist];
  if(L.intro) return (ROLE_TIPS[L.intro]||'').replace('{0}',unitName(L.intro,L.ci));
  if(L.stages.some(s=>s.t==='g')&&L.stages.length===1) return 'A Gauntlet: waves fly through without firing. Shoot as many as you can; you can\'t lose a life here.';
  return 'Clear every stage to clear the level.'; }
// Pluto's lessons (the tutorial)
const TUT_TIPS=['Move with the D-pad and fire with A (or hold it for auto-fire). Enemies fly in, take their places in the formation, then dive at you. Clear every enemy to clear the level.',
 'Shards break from the formation and dive fast and straight at where you are. Keep moving.',
 'Roll with B: a quick sidestep, and nothing can hit you while you roll. It needs a moment to recharge, so save it for when a shot is about to land.',
 'A Warden leads the formation and always drops a power-up. Fly into it to collect it: Spread fires three ways, Rapid fires faster, Shield takes one hit for you.',
 'Floes split into two small, fast Mites when you destroy them.',
 'Sleets drop slow bombs that burst into a small spread. A Bomb power-up goes in the Select slot: it clears enemy shots and damages everything on screen.',
 'Crusts have a hard shell on their front: hit them from the side or while they turn. Then a Gauntlet: waves fly through without firing. Shoot as many as you can.',
 'Charon, a Plutonian flagship. Bosses are built from parts: break the turrets and hangars, then the core.'];
const BOSS_TIPS={charon:'Small and quick. Take out its two turrets and its hangar, then its core.',thalassa:'Two halves that weave around each other. Break one half and the other gets angry.',
 despina:'Ring plates orbit it. Shoot through the gaps. Its shield generators must fall before the core.',
 proteus:'It changes shape each phase: turrets, then hangars, then it charges down to the flight line.',triton:'Geysers erupt across the field (they glow first) and its conch blast pushes you away.',
 neso:'The last moon. Four phases that bring back every trick, and a dark storm that bends its shots.',
 miranda:'A patchwork of armour over its guns, like the jumbled face of the moon it\'s named for. Break through, then the core.',
 ariel:'Named for the brightest of Uranus\'s moons. It sweeps a beam and launches Tumblers.',
 umbriel:'Named for the darkest of Uranus\'s great moons. In its second phase a dark storm bends its shots.',
 titania:'The largest Uranian moon. It holds the line low and sweeps a beam, then hides its core behind shield generators.',
 oberon:'The Uranians\' flagship, named for their farthest great moon. Four phases that bring back every Uranian trick.',
 mimas:'Its huge core stares like Herschel, the crater a third as wide as Mimas itself. Break the turrets first.',
 enceladus:'Like the ice geysers on Enceladus, jets erupt across the field (they glow first). Hoopers guard it.',
 tethys:'A beam sweeps the field like the canyon that runs most of the way around Tethys. Then orbiting plates and a shielded core.',
 rhea:'Rings of plates circle it. Shoot through the gaps; its Hoopers stop shots.',
 titan:'The Saturnians\' flagship, named for the moon hidden under orange haze. Four phases with every Saturnian trick, and a haze that bends its shots.',
 amalthea:'Small, red and quick, like Jupiter\'s little inner moon. Keep up with it.',
 io:'Io is the most volcanic world in the solar system. Plumes erupt across the field: watch for the glow.',
 europa:'An ice shell over a hidden ocean: shield generators cover the core until they fall.',
 callisto:'One of the most heavily cratered worlds in the solar system, and heavily armoured. It charges down at you.',
 deimos:'Small and quick, like the little outer moon of Mars whose name means dread. Its hangar launches Scrappers.',
 phobos:'Named for the moon that is spiralling slowly in toward Mars. It darts close and launches Sappers.',
 valles:'As long as the great canyon it\'s named for. A beam runs down its length, and armour lines its sides.',
 tharsis:'Three turrets in a row, like the Tharsis volcanoes, and eruptions across the field. Sappers mine your flight zone.',
 olympus:'The Martians\' flagship, named for the tallest volcano in the solar system. Four phases, every Martian trick, and a dust storm that bends its shots.',
 nubium:'A quiet first sea. Break its two turrets and its hangar, then the core.',
 crisium:'Ringed like the walled sea it\'s named for. Shoot through the gaps in its plates.',
 imbrium:'Named for the great impact basin. Shield generators cover its core, and it launches Eclipsers you can\'t see until they\'re lit.',
 serenity:'Calm, steady beams. Watch where each one starts before it fires.',
 tranquility:'The Lunarians\' flagship, named for the sea where people first landed on the Moon. Four phases with every Lunarian trick.',
 lada:'Small and quick. Its hangar launches Wisps.',
 alpha:'Named for one of the first features found on Venus\'s hidden surface by radar. Shield generators guard its core.',
 aphrodite:'Like Venus\'s volcanoes, vents erupt across the field, and Smoggers hide its shots in acid cloud.',
 ishtar:'It holds the line low and sweeps a beam, like heat rising off Ishtar\'s highlands.',
 vesper:'The Venusians\' flagship, named for the evening star. Four phases, every Venusian trick, and winds that bend its shots.',
 borealis:'Named for the plains around Mercury\'s north pole, where ice hides in craters the Sun never reaches. Quick and cold.',
 hollows:'Named for the bright, shallow pits found only on Mercury. Blinkers hop around it.',
 perihelion:'Named for the closest point of Mercury\'s orbit to the Sun, which drifts in a way only Einstein\'s relativity explained. Orbiting plates and sweeping beams.',
 caloris:'As broad as the great basin it\'s named for. Eruptions across the field, and shield generators over its core.',
 quicksilver:'The Mercurians\' flagship, named for the old name of mercury the metal. Four phases, every Mercurian trick, and Blinkers everywhere.',
 prominence:'Like the loops of plasma that arch off the Sun\'s edge. Break its turrets, then the core.',
 chromos:'Named for the chromosphere, the thin red layer above the Sun\'s surface. Flares burst when it falls apart.',
 corona:'Hotter than the surface beneath it, like the Sun\'s corona. Plates circle it, and its storm bends shots.',
 helios:'Named for the Greek sun. Low, hot and heavy: beams, eruptions and shields.',
 sol:'The Solarians\' flagship, and the last. Five phases that bring back a trick from every world you\'ve crossed.',
 ganymede:'The Jovians\' flagship, named for the largest moon in the solar system, which has its own magnetic field. In its last phase a storm bends its shots.'};
const TWIST_TIPS={noroll:'No roll on this level: dodge by moving.',onelife:'One life. Any hit ends the level.',nopups:'No power-ups drop on this level.',storm:'Bullet storm: enemies fire half as often again.',
 dark:'Darkness: only a circle around your ship and enemy muzzle flashes are lit.'};
// what each role does, with this world's name for it in {0}
const ROLE_TIPS={dart:'The {0} dives fast and straight at where you are.',nautilus:'The {0} leads the formation, dives with two escorts and always drops a power-up. Shoot the escorts first for more points.',
 jelly:'The {0} splits into two small, fast swarmers when destroyed.',spout:'The {0} drops slow bombs that burst into a small spread.',
 shellback:'The {0} has a shell on its front. Hit it from the side, or while it turns during a dive.',
 siren:'Sirens try to steal your Wingman with their tendrils. Destroy the Siren to set it free.',
 tumbler:'Tumblers fly on their side and roll from side to side in the formation, and weave as they dive. Lead your shots.',
 hooper:'Hoopers keep two rings circling them that each stop one shot (it still counts as a hit). The rings grow back.',
 stormcell:'Stormcells bend your shots toward themselves, pulling them off other targets. Take them out first.',
 sapper:'Sappers drop a mine in your flight zone on each dive. Mines clear themselves after a few seconds, or shoot them.',
 eclipser:'Eclipsers can\'t be seen in the dark: they show when a shot passes close, when they fire, or when hit. Auto-fire ignores them while they\'re hidden.',
 smogger:'Smoggers leave acid clouds that drift down and hide enemy shots inside them.',
 blinker:'Blinkers hop sideways without warning, in formation and in dives. Watch where they land.',
 flare:'Flares burst into a ring of slow shots when destroyed. Don\'t shoot one at close range.'};

// ---------- Classic ----------
function classicCfg(diff,mods,extra){ const D=DIFFS[diff], m=Object.assign(defMods(),mods||{});
  return Object.assign({mode:'classic',diff,heat0:D.heat0,rise:D.rise,lives:+m.lives,pups:m.pups==='on',speed:m.speed==='fast'?SPEED_FAST:1,storm:m.storm==='on',
    glass:m.glass==='on',roll:m.roll==='on',wingStart:m.wing==='on',swarm:m.swarm==='on',dark:false,mult:D.mult*modMult(m),mods:m,seed:randSeed()},extra||{}); }

// ---------- the Daily Mission: STD1|YYYY-MM-DD picks the mission, its targets, the stage seeds and 1-3 modifiers ----------
const DAILY_MODS={fast:'Enemy speed: Fast',storm:'Bullet storm',swarm:'Swarm',noroll:'No roll',dark:'Darkness',nopups:'No power-ups',wing:'Wingman start'};
// curated combinations only (the bots check them, tests/sim.js daily)
const DAILY_COMBOS={1:[['fast'],['storm'],['swarm'],['noroll'],['dark'],['nopups'],['wing']],
 2:[['fast','storm'],['swarm','noroll'],['storm','nopups'],['fast','swarm'],['dark','wing'],['noroll','storm'],['swarm','dark']],
 3:[['fast','storm','noroll'],['swarm','dark','wing'],['storm','nopups','swarm'],['fast','swarm','dark']]};
// days the casual bot couldn't complete get the next combination (tests/sim.js daily 120, from 2026-11-28; 0 left failing)
const DAILY_REROLL={'2026-12-12':1,'2027-02-14':1};
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], WDN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const weekdayOf=date=>{ const [y,m,d]=date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
const dayNum=date=>{ const [y,m,d]=date.split('-').map(Number); return Math.round(Date.UTC(y,m-1,d)/864e5); };
const dayDate=n=>{ const t=new Date(n*864e5); return t.getUTCFullYear()+'-'+String(t.getUTCMonth()+1).padStart(2,'0')+'-'+String(t.getUTCDate()).padStart(2,'0'); };
const DAILY_WORLDS_FROM='2026-12-24'; // the first day of the daily world tour (a Neptune day), just after the expansion went live
function dailyMission(date,reroll){ const wd=weekdayOf(date), D=DAILY_DAYS[wd], R=rngFrom('STD1|'+date), seed='STD1|'+date;
  let type=D.type; if(type==='either') type=rnd(R)<0.5?'eliminate':'survive';
  const lo=D.mods[0], hi=D.mods[1], nm=lo+rint(R,hi-lo+1), base=rint(R,97);
  const k=reroll===undefined?(DAILY_REROLL[date]||0):reroll;
  const mods=nm?DAILY_COMBOS[nm][(base+k)%DAILY_COMBOS[nm].length].slice():[];
  // the day's world, in turn: Pluto, Neptune … the Sun, then round again (it sets the look, the unique unit and the flagship's name);
  // days before DAILY_WORLDS_FROM stay over Neptune, so missions already played don't change under anyone
  const heat=D.heat, world=date<DAILY_WORLDS_FROM?'neptune':CAMPAIGNS[((dayNum(date)%CAMPAIGNS.length)+CAMPAIGNS.length)%CAMPAIGNS.length].id, m={type,heat,mods,seed,wd,world};
  if(type==='survive') m.secs=[120,150,180,210,240][Math.min(4,Math.floor(heat/20)+rint(R,2))];
  if(type==='eliminate') m.n=Math.round((60+heat*1.1+rint(R,3)*10)/10)*10;
  if(type==='boss'){ const def=assembleBoss(seed+'|boss',heat,world); m.bossName=def.name; m.par=def.par; }
  return m; }
function dailyCfg(date,extra,reroll){ const m=dailyMission(date,reroll), has=k=>m.mods.includes(k);
  return Object.assign({mode:'daily',date,world:m.world,heat0:m.heat,mission:m,lives:3,pups:!has('nopups'),speed:has('fast')?SPEED_FAST:1,storm:has('storm'),swarm:has('swarm'),
    roll:!has('noroll'),dark:has('dark'),wingStart:has('wing'),mult:1,seed:m.seed},extra||{}); }
function missionLabel(m){ return m.type==='survive'?`Survive ${fmtTime(m.secs)}`:m.type==='eliminate'?`Eliminate ${m.n}`:`Boss "${m.bossName}"`; }
const dailyAcc=m=>accTargetFor(m.heat);
