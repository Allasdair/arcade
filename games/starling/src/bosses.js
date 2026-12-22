// ===================== Starling bosses: a modular kit =====================
// A boss is built from parts, so the nine campaign bosses (and the seeded Daily and Classic bosses) are data:
//   core    the weak point: immune until its cover falls (the other parts, or the shield generators), and only in the last phase
//   turret  aimed shots, spreads, fans, rings, or a sweeping beam that glows for 1 s before it fires
//   hangar  deploys units (Krill, Darts, Jellies, Spouts, Sirens) in small squads, up to a cap
//   armor   soaks hits and breaks to expose what's behind it (orbiting rings of plates too)
//   shield  a generator: the core is immune while one stands
//   arc     an orbiting shield that counts toward the phase (Galatea's arcs)
//   frag    a fragment that fights on its own (Halimede)
// Each phase lists its parts. A phase ends when all its vital parts are destroyed; the health bar is the vital health left
// across every phase, with a pip at each phase boundary. Offsets are from the boss's centre (y grows downward).
const PART_PTS={turret:300,hangar:400,armor:100,shield:500,arc:300,frag:600,core:2000};
const PART_VITAL={turret:1,hangar:1,armor:0,shield:1,arc:1,frag:1,core:1};
const BEAM_TELE=60, BEAM_FIRE=48, BEAM_W=12, BEAM_SWEEP=0.12; // the sweep is slow enough to outrun (≈2 units a tick at the flight zone)
const ring=(n,rad,spd,hp,skip)=>{ const o=[]; for(let i=0;i<n;i++){ if(skip&&skip.includes(i)) continue; o.push({k:'armor',r:24,hp,orb:{rad,a:Math.round(i*256/n),spd},seg:1}); } return o; };
const arcs=(rad,spd,hp)=>['Liberté','Égalité','Fraternité','Courage'].map((name,i)=>({k:'arc',name,r:28,hp,orb:{rad,a:32+i*64,spd}}));
const BOSS_DEFS={
 charon:{id:'charon',name:'Charon',R:66,y:190,w:250,par:35,phases:[
   {move:'dart',spd:1,parts:[{k:'turret',ox:-46,oy:40,r:18,hp:8,atk:'spread',cd:110},{k:'turret',ox:46,oy:40,r:18,hp:8,atk:'spread',cd:110},{k:'hangar',ox:0,oy:58,r:20,hp:10,unit:'krill',n:2,cd:280}]},
   {move:'dart',spd:1.4,cover:'none',parts:[{k:'core',ox:0,oy:18,r:26,hp:18},{k:'turret',ox:-50,oy:30,r:17,hp:6,atk:'aim',cd:70,vital:0},{k:'turret',ox:50,oy:30,r:17,hp:6,atk:'aim',cd:70,vital:0}]}]},
 thalassa:{id:'thalassa',name:'Thalassa',R:56,y:200,w:120,halves:110,enrage:1,par:35,phases:[
   {move:'weave',spd:1,parts:[{k:'turret',half:0,ox:0,oy:44,r:18,hp:8,atk:'aim',cd:95},{k:'hangar',half:0,ox:-30,oy:30,r:18,hp:10,unit:'dart',n:2,cd:320},
     {k:'turret',half:1,ox:0,oy:44,r:18,hp:8,atk:'aim',cd:95},{k:'hangar',half:1,ox:30,oy:30,r:18,hp:10,unit:'dart',n:2,cd:320}]},
   {move:'weave',spd:1.3,cover:'none',parts:[{k:'core',half:0,ox:0,oy:10,r:26,hp:14},{k:'turret',half:0,ox:0,oy:46,r:17,hp:6,atk:'spread',cd:110,vital:0},
     {k:'core',half:1,ox:0,oy:10,r:26,hp:14},{k:'turret',half:1,ox:0,oy:46,r:17,hp:6,atk:'spread',cd:110,vital:0}]}]},
 despina:{id:'despina',name:'Despina',R:82,y:200,w:200,par:60,phases:[
   {move:'sweep',spd:0.6,parts:[...ring(11,128,0.5,6,[2,6,9]),{k:'turret',ox:-38,oy:40,r:18,hp:8,atk:'fan',cd:130},{k:'turret',ox:38,oy:40,r:18,hp:8,atk:'fan',cd:130}]},
   {move:'sweep',spd:0.8,ringSpd:0.8,parts:[{k:'hangar',ox:0,oy:62,r:20,hp:10,unit:'krill',n:3,cd:300},{k:'turret',ox:-50,oy:20,r:17,hp:8,atk:'aim',cd:80},{k:'turret',ox:50,oy:20,r:17,hp:8,atk:'aim',cd:80}]},
   {move:'sweep',spd:1,ringSpd:1.1,cover:'shield',parts:[{k:'shield',ox:-56,oy:36,r:19,hp:10},{k:'shield',ox:56,oy:36,r:19,hp:10},{k:'core',ox:0,oy:14,r:31,hp:24,atk:'ring',cd:150}]}]},
 proteus:{id:'proteus',name:'Proteus',R:80,y:190,w:220,par:60,phases:[
   {move:'sweep',spd:0.8,form:0,parts:[{k:'turret',ox:-62,oy:28,r:18,hp:7,atk:'aim',cd:100},{k:'turret',ox:62,oy:28,r:18,hp:7,atk:'aim',cd:100},{k:'turret',ox:-28,oy:62,r:18,hp:7,atk:'spread',cd:130},{k:'turret',ox:28,oy:62,r:18,hp:7,atk:'spread',cd:130}]},
   {move:'hover',spd:1,form:1,parts:[{k:'hangar',ox:-56,oy:40,r:20,hp:10,unit:'dart',n:2,cd:250},{k:'hangar',ox:0,oy:64,r:20,hp:10,unit:'dart',n:2,cd:250},{k:'hangar',ox:56,oy:40,r:20,hp:10,unit:'dart',n:2,cd:250},{k:'armor',ox:-30,oy:78,r:19,hp:8},{k:'armor',ox:30,oy:78,r:19,hp:8}]},
   {move:'charge',spd:1,form:2,cover:'none',parts:[{k:'core',ox:0,oy:28,r:31,hp:26,atk:'spread',cd:120},{k:'armor',ox:-24,oy:70,r:19,hp:8},{k:'armor',ox:24,oy:70,r:19,hp:8}]}]},
 triton:{id:'triton',name:'Triton',R:104,y:180,w:200,zone:0.38,par:75,phases:[
   {move:'counter',spd:1,fx:{geyser:[260,2]},parts:[{k:'turret',ox:-72,oy:46,r:19,hp:9,atk:'spread',cd:120},{k:'turret',ox:72,oy:46,r:19,hp:9,atk:'spread',cd:120},{k:'hangar',ox:-36,oy:84,r:22,hp:11,unit:'spout',n:1,cd:330},{k:'hangar',ox:36,oy:84,r:22,hp:11,unit:'spout',n:1,cd:330}]},
   {move:'counter',spd:1.2,fx:{geyser:[210,3],conch:420},parts:[{k:'turret',ox:0,oy:96,r:19,hp:10,atk:'beam',cd:270},{k:'turret',ox:-80,oy:30,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:80,oy:30,r:18,hp:8,atk:'aim',cd:100},{k:'armor',ox:-44,oy:92,r:20,hp:8},{k:'armor',ox:44,oy:92,r:20,hp:8}]},
   {move:'counter',spd:1.4,cover:'parts',fx:{geyser:[190,3],conch:380},parts:[{k:'core',ox:0,oy:30,r:36,hp:30},{k:'turret',ox:-62,oy:56,r:18,hp:8,atk:'aim',cd:85},{k:'turret',ox:62,oy:56,r:18,hp:8,atk:'aim',cd:85}]}]},
 neso:{id:'neso',name:'Neso',R:116,y:190,w:160,zone:0.38,par:130,phases:[
   // phase 1 eased after playtesting (2026-11-28): 8 shields of 5 hits (was 10 of 7), hangars send 1 Dart every 420 ticks (was 2 every 300), turrets fire every 180 (was 120)
   {move:'sweep',spd:0.5,parts:[...ring(12,150,0.6,5,[1,4,7,10]),{k:'turret',ox:-60,oy:52,r:19,hp:9,atk:'spread',cd:180},{k:'turret',ox:60,oy:52,r:19,hp:9,atk:'spread',cd:180},{k:'hangar',ox:-96,oy:20,r:20,hp:10,unit:'dart',n:1,cd:420},{k:'hangar',ox:96,oy:20,r:20,hp:10,unit:'dart',n:1,cd:420}]},
   {move:'sweep',spd:0.7,clear:1,emit:{by:'arcs',t:{4:['aim',95],3:['spread',95],2:['fan',80],1:['ring',110]}},parts:[...arcs(140,0.8,10),{k:'turret',ox:0,oy:100,r:19,hp:10,atk:'beam',cd:280}]},
   {move:'charge',spd:1,fx:{geyser:[230,2]},parts:[{k:'shield',ox:-70,oy:44,r:20,hp:12},{k:'shield',ox:70,oy:44,r:20,hp:12},{k:'hangar',ox:0,oy:96,r:20,hp:11,unit:'siren',n:1,cd:360},{k:'turret',ox:-100,oy:10,r:18,hp:8,atk:'aim',cd:95},{k:'turret',ox:100,oy:10,r:18,hp:8,atk:'aim',cd:95}]},
   {move:'sweep',spd:0.9,cover:'parts',fx:{storm:1},parts:[{k:'core',ox:0,oy:22,r:38,hp:34,atk:'ring',cd:170},{k:'turret',ox:-58,oy:58,r:18,hp:9,atk:'spread',cd:100},{k:'turret',ox:58,oy:58,r:18,hp:9,atk:'spread',cd:100}]}]},
 // ---------- Uranians: they weave and slide sideways, hide behind patchwork armour, sweep beams and launch Tumblers ----------
 miranda:{id:'miranda',name:'Miranda',R:70,y:195,w:230,par:30,phases:[
   {move:'weave',spd:0.9,parts:[{k:'turret',ox:-44,oy:40,r:18,hp:8,atk:'aim',cd:105},{k:'turret',ox:44,oy:40,r:18,hp:8,atk:'aim',cd:105},{k:'armor',ox:-22,oy:66,r:18,hp:6},{k:'armor',ox:22,oy:66,r:18,hp:6},{k:'armor',ox:0,oy:24,r:18,hp:6},{k:'hangar',ox:0,oy:-30,r:19,hp:9,unit:'krill',n:2,cd:300}]},
   {move:'weave',spd:1.25,cover:'none',parts:[{k:'core',ox:0,oy:16,r:27,hp:18},{k:'turret',ox:-50,oy:34,r:17,hp:6,atk:'spread',cd:110,vital:0},{k:'turret',ox:50,oy:34,r:17,hp:6,atk:'spread',cd:110,vital:0}]}]},
 ariel:{id:'ariel',name:'Ariel',R:78,y:195,w:220,par:45,phases:[
   {move:'hover',spd:1,parts:[{k:'turret',ox:0,oy:72,r:19,hp:9,atk:'beam',cd:290},{k:'turret',ox:-56,oy:36,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:56,oy:36,r:18,hp:8,atk:'aim',cd:100}]},
   {move:'weave',spd:1,parts:[{k:'hangar',ox:-48,oy:44,r:20,hp:10,unit:'tumbler',n:1,cd:340},{k:'hangar',ox:48,oy:44,r:20,hp:10,unit:'tumbler',n:1,cd:340},{k:'turret',ox:0,oy:70,r:18,hp:8,atk:'fan',cd:140}]},
   {move:'weave',spd:1.2,cover:'parts',parts:[{k:'core',ox:0,oy:20,r:30,hp:22,atk:'aim',cd:120},{k:'turret',ox:-54,oy:50,r:17,hp:8,atk:'spread',cd:115},{k:'turret',ox:54,oy:50,r:17,hp:8,atk:'spread',cd:115}]}]},
 umbriel:{id:'umbriel',name:'Umbriel',R:80,y:195,w:200,par:65,phases:[
   {move:'sweep',spd:0.6,parts:[...ring(9,126,0.55,6,[2,6]),{k:'turret',ox:-40,oy:44,r:18,hp:8,atk:'spread',cd:130},{k:'turret',ox:40,oy:44,r:18,hp:8,atk:'spread',cd:130}]},
   {move:'weave',spd:0.9,fx:{storm:1},parts:[{k:'hangar',ox:-52,oy:40,r:20,hp:10,unit:'dart',n:2,cd:320},{k:'hangar',ox:52,oy:40,r:20,hp:10,unit:'dart',n:2,cd:320},{k:'turret',ox:0,oy:72,r:18,hp:9,atk:'fan',cd:140}]},
   {move:'sweep',spd:1,cover:'shield',parts:[{k:'shield',ox:-58,oy:36,r:19,hp:10},{k:'shield',ox:58,oy:36,r:19,hp:10},{k:'core',ox:0,oy:16,r:31,hp:24,atk:'ring',cd:160}]}]},
 titania:{id:'titania',name:'Titania',R:96,y:185,w:200,zone:0.38,par:70,phases:[
   {move:'counter',spd:1,parts:[{k:'turret',ox:-74,oy:40,r:18,hp:9,atk:'aim',cd:105},{k:'turret',ox:74,oy:40,r:18,hp:9,atk:'aim',cd:105},{k:'turret',ox:-32,oy:80,r:18,hp:9,atk:'spread',cd:130},{k:'turret',ox:32,oy:80,r:18,hp:9,atk:'spread',cd:130}]},
   {move:'counter',spd:1.1,parts:[{k:'turret',ox:0,oy:92,r:19,hp:10,atk:'beam',cd:280},{k:'hangar',ox:-70,oy:30,r:20,hp:10,unit:'tumbler',n:1,cd:330},{k:'hangar',ox:70,oy:30,r:20,hp:10,unit:'tumbler',n:1,cd:330},{k:'armor',ox:-40,oy:88,r:20,hp:8},{k:'armor',ox:40,oy:88,r:20,hp:8}]},
   {move:'counter',spd:1.3,cover:'shield',parts:[{k:'shield',ox:-64,oy:46,r:19,hp:11},{k:'shield',ox:64,oy:46,r:19,hp:11},{k:'core',ox:0,oy:24,r:35,hp:28,atk:'spread',cd:130}]}]},
 oberon:{id:'oberon',name:'Oberon',R:112,y:190,w:170,zone:0.38,par:110,phases:[
   {move:'weave',spd:0.6,parts:[...ring(10,146,0.6,5,[2,7]),{k:'turret',ox:-56,oy:52,r:19,hp:9,atk:'aim',cd:150},{k:'turret',ox:56,oy:52,r:19,hp:9,atk:'aim',cd:150},{k:'armor',ox:0,oy:78,r:19,hp:6},{k:'hangar',ox:0,oy:-40,r:20,hp:10,unit:'tumbler',n:1,cd:420}]},
   {move:'hover',spd:0.9,fx:{storm:1},parts:[{k:'turret',ox:0,oy:100,r:19,hp:10,atk:'beam',cd:290},{k:'turret',ox:-80,oy:40,r:18,hp:9,atk:'fan',cd:150},{k:'turret',ox:80,oy:40,r:18,hp:9,atk:'fan',cd:150}]},
   {move:'counter',spd:1,parts:[{k:'shield',ox:-72,oy:44,r:20,hp:12},{k:'shield',ox:72,oy:44,r:20,hp:12},{k:'hangar',ox:0,oy:96,r:20,hp:11,unit:'tumbler',n:2,cd:380},{k:'turret',ox:-100,oy:10,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:100,oy:10,r:18,hp:8,atk:'aim',cd:100}]},
   {move:'weave',spd:1,cover:'parts',fx:{storm:1},parts:[{k:'core',ox:0,oy:22,r:38,hp:34,atk:'ring',cd:170},{k:'turret',ox:-58,oy:58,r:18,hp:9,atk:'spread',cd:105},{k:'turret',ox:58,oy:58,r:18,hp:9,atk:'spread',cd:105}]}]},
 // ---------- Saturnians: rings of plates, geysers, a stare from one great core, and Hoopers ----------
 mimas:{id:'mimas',name:'Mimas',R:72,y:195,w:230,par:25,phases:[
   {move:'sweep',spd:0.9,parts:[{k:'turret',ox:-48,oy:38,r:18,hp:8,atk:'spread',cd:120},{k:'turret',ox:48,oy:38,r:18,hp:8,atk:'spread',cd:120},{k:'hangar',ox:0,oy:62,r:20,hp:10,unit:'krill',n:2,cd:290}]},
   {move:'sweep',spd:1.2,cover:'none',parts:[{k:'core',ox:0,oy:16,r:34,hp:20,atk:'fan',cd:150},{k:'turret',ox:-56,oy:30,r:17,hp:6,atk:'aim',cd:80,vital:0},{k:'turret',ox:56,oy:30,r:17,hp:6,atk:'aim',cd:80,vital:0}]}]},
 enceladus:{id:'enceladus',name:'Enceladus',R:78,y:195,w:210,par:55,phases:[
   {move:'hover',spd:1,fx:{geyser:[270,2]},parts:[{k:'turret',ox:-50,oy:40,r:18,hp:8,atk:'aim',cd:105},{k:'turret',ox:50,oy:40,r:18,hp:8,atk:'aim',cd:105},{k:'hangar',ox:0,oy:66,r:20,hp:10,unit:'hooper',n:1,cd:360}]},
   {move:'hover',spd:1.1,fx:{geyser:[230,3]},parts:[{k:'turret',ox:0,oy:70,r:18,hp:9,atk:'fan',cd:140},{k:'armor',ox:-34,oy:70,r:19,hp:7},{k:'armor',ox:34,oy:70,r:19,hp:7},{k:'turret',ox:-62,oy:24,r:17,hp:8,atk:'aim',cd:110},{k:'turret',ox:62,oy:24,r:17,hp:8,atk:'aim',cd:110}]},
   {move:'sweep',spd:1.2,cover:'parts',parts:[{k:'core',ox:0,oy:20,r:30,hp:22},{k:'turret',ox:-54,oy:48,r:17,hp:8,atk:'spread',cd:115},{k:'turret',ox:54,oy:48,r:17,hp:8,atk:'spread',cd:115}]}]},
 tethys:{id:'tethys',name:'Tethys',R:82,y:195,w:210,par:60,phases:[
   {move:'sweep',spd:0.8,parts:[{k:'turret',ox:0,oy:76,r:19,hp:10,atk:'beam',cd:280},{k:'turret',ox:-58,oy:36,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:58,oy:36,r:18,hp:8,atk:'aim',cd:100}]},
   {move:'sweep',spd:0.7,ringSpd:0.8,parts:[...ring(10,130,0.6,6,[3,8]),{k:'turret',ox:-40,oy:46,r:18,hp:8,atk:'fan',cd:140},{k:'turret',ox:40,oy:46,r:18,hp:8,atk:'fan',cd:140}]},
   {move:'sweep',spd:1,cover:'shield',parts:[{k:'shield',ox:-58,oy:36,r:19,hp:10},{k:'shield',ox:58,oy:36,r:19,hp:10},{k:'core',ox:0,oy:16,r:31,hp:24,atk:'ring',cd:160}]}]},
 rhea:{id:'rhea',name:'Rhea',R:90,y:190,w:200,zone:0.38,par:95,phases:[
   {move:'sweep',spd:0.6,parts:[...ring(10,132,0.55,6,[2,7]),{k:'turret',ox:-44,oy:50,r:18,hp:9,atk:'spread',cd:130},{k:'turret',ox:44,oy:50,r:18,hp:9,atk:'spread',cd:130},{k:'hangar',ox:0,oy:-36,r:20,hp:10,unit:'hooper',n:1,cd:380}]},
   {move:'sweep',spd:0.8,ringSpd:1,parts:[...ring(12,150,-0.5,6,[1,5,9]),{k:'turret',ox:0,oy:86,r:19,hp:10,atk:'beam',cd:290},{k:'turret',ox:-60,oy:30,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:60,oy:30,r:18,hp:8,atk:'aim',cd:100}]},
   {move:'sweep',spd:1.1,cover:'shield',parts:[{k:'shield',ox:-62,oy:42,r:19,hp:11},{k:'shield',ox:62,oy:42,r:19,hp:11},{k:'hangar',ox:0,oy:80,r:20,hp:10,unit:'hooper',n:1,cd:400,vital:0},{k:'core',ox:0,oy:20,r:33,hp:26,atk:'fan',cd:150}]}]},
 titan:{id:'titan',name:'Titan',R:116,y:190,w:160,zone:0.38,par:110,phases:[
   {move:'sweep',spd:0.5,parts:[...ring(12,150,0.6,5,[1,4,7,10]),{k:'turret',ox:-60,oy:52,r:19,hp:9,atk:'spread',cd:180},{k:'turret',ox:60,oy:52,r:19,hp:9,atk:'spread',cd:180},{k:'hangar',ox:0,oy:-46,r:20,hp:10,unit:'hooper',n:1,cd:440}]},
   {move:'hover',spd:0.9,fx:{geyser:[220,3]},parts:[{k:'turret',ox:0,oy:100,r:19,hp:10,atk:'beam',cd:290},{k:'turret',ox:-84,oy:40,r:18,hp:9,atk:'aim',cd:110},{k:'turret',ox:84,oy:40,r:18,hp:9,atk:'aim',cd:110}]},
   {move:'sweep',spd:0.9,parts:[{k:'shield',ox:-72,oy:44,r:20,hp:12},{k:'shield',ox:72,oy:44,r:20,hp:12},{k:'hangar',ox:0,oy:96,r:20,hp:11,unit:'hooper',n:1,cd:360},{k:'turret',ox:-104,oy:10,r:18,hp:8,atk:'fan',cd:125},{k:'turret',ox:104,oy:10,r:18,hp:8,atk:'fan',cd:125}]},
   {move:'sweep',spd:0.9,cover:'parts',fx:{storm:1},parts:[{k:'core',ox:0,oy:22,r:40,hp:34,atk:'ring',cd:160},{k:'hangar',ox:0,oy:-50,r:20,hp:10,unit:'hooper',n:1,cd:400,vital:0},{k:'turret',ox:-60,oy:58,r:18,hp:9,atk:'spread',cd:105},{k:'turret',ox:60,oy:58,r:18,hp:9,atk:'spread',cd:105}]}]},
 // ---------- Jovians: speed, volcanic plumes, shields over an ocean, heavy armour, and Stormcells ----------
 amalthea:{id:'amalthea',name:'Amalthea',R:64,y:195,w:260,par:55,phases:[
   {move:'dart',spd:1.15,parts:[{k:'turret',ox:-44,oy:36,r:18,hp:8,atk:'aim',cd:95},{k:'turret',ox:44,oy:36,r:18,hp:8,atk:'aim',cd:95},{k:'hangar',ox:0,oy:56,r:19,hp:9,unit:'dart',n:2,cd:300}]},
   {move:'dart',spd:1.5,cover:'none',parts:[{k:'core',ox:0,oy:16,r:26,hp:18,atk:'spread',cd:120},{k:'turret',ox:-48,oy:28,r:16,hp:6,atk:'aim',cd:75,vital:0},{k:'turret',ox:48,oy:28,r:16,hp:6,atk:'aim',cd:75,vital:0}]}]},
 io:{id:'io',name:'Io',R:80,y:195,w:210,par:45,phases:[
   {move:'sweep',spd:0.9,fx:{geyser:[260,2]},parts:[{k:'turret',ox:-52,oy:40,r:18,hp:8,atk:'spread',cd:125},{k:'turret',ox:52,oy:40,r:18,hp:8,atk:'spread',cd:125}]},
   {move:'sweep',spd:1,fx:{geyser:[220,3]},parts:[{k:'turret',ox:0,oy:70,r:18,hp:9,atk:'fan',cd:140},{k:'hangar',ox:-56,oy:36,r:20,hp:10,unit:'stormcell',n:1,cd:380},{k:'hangar',ox:56,oy:36,r:20,hp:10,unit:'dart',n:2,cd:320}]},
   {move:'sweep',spd:1.2,cover:'parts',fx:{geyser:[260,2]},parts:[{k:'core',ox:0,oy:20,r:30,hp:22},{k:'turret',ox:-54,oy:48,r:17,hp:8,atk:'aim',cd:100},{k:'turret',ox:54,oy:48,r:17,hp:8,atk:'aim',cd:100}]}]},
 europa:{id:'europa',name:'Europa',R:84,y:195,w:200,par:75,phases:[
   {move:'sweep',spd:0.6,parts:[...ring(10,128,0.55,6,[2,7]),{k:'turret',ox:-42,oy:44,r:18,hp:8,atk:'aim',cd:110},{k:'turret',ox:42,oy:44,r:18,hp:8,atk:'aim',cd:110}]},
   {move:'hover',spd:1,parts:[{k:'hangar',ox:-54,oy:40,r:20,hp:10,unit:'krill',n:3,cd:310},{k:'hangar',ox:54,oy:40,r:20,hp:10,unit:'stormcell',n:1,cd:400},{k:'turret',ox:0,oy:72,r:18,hp:9,atk:'fan',cd:140}]},
   {move:'sweep',spd:1,cover:'shield',parts:[{k:'shield',ox:-60,oy:38,r:19,hp:11},{k:'shield',ox:60,oy:38,r:19,hp:11},{k:'shield',ox:0,oy:70,r:19,hp:11},{k:'core',ox:0,oy:16,r:31,hp:24,atk:'ring',cd:160}]}]},
 callisto:{id:'callisto',name:'Callisto',R:96,y:185,w:200,zone:0.38,par:80,phases:[
   {move:'sweep',spd:0.7,parts:[{k:'armor',ox:-30,oy:84,r:20,hp:9},{k:'armor',ox:30,oy:84,r:20,hp:9},{k:'armor',ox:-76,oy:50,r:20,hp:9},{k:'armor',ox:76,oy:50,r:20,hp:9},{k:'turret',ox:-50,oy:60,r:18,hp:9,atk:'spread',cd:130},{k:'turret',ox:50,oy:60,r:18,hp:9,atk:'spread',cd:130},{k:'turret',ox:0,oy:40,r:18,hp:9,atk:'aim',cd:100}]},
   {move:'charge',spd:1,parts:[{k:'hangar',ox:-64,oy:36,r:20,hp:10,unit:'stormcell',n:1,cd:360},{k:'turret',ox:0,oy:94,r:19,hp:10,atk:'beam',cd:290},{k:'hangar',ox:64,oy:36,r:20,hp:10,unit:'dart',n:2,cd:320},{k:'armor',ox:-34,oy:96,r:19,hp:8},{k:'armor',ox:34,oy:96,r:19,hp:8}]},
   {move:'charge',spd:1.1,cover:'parts',parts:[{k:'core',ox:0,oy:26,r:35,hp:28,atk:'spread',cd:130},{k:'armor',ox:-28,oy:74,r:19,hp:8},{k:'armor',ox:28,oy:74,r:19,hp:8},{k:'turret',ox:-66,oy:44,r:18,hp:8,atk:'aim',cd:95},{k:'turret',ox:66,oy:44,r:18,hp:8,atk:'aim',cd:95}]}]},
 ganymede:{id:'ganymede',name:'Ganymede',R:118,y:190,w:160,zone:0.38,par:115,phases:[
   {move:'sweep',spd:0.5,parts:[...ring(12,152,0.6,5,[1,4,7,10]),{k:'turret',ox:-60,oy:54,r:19,hp:9,atk:'spread',cd:180},{k:'turret',ox:60,oy:54,r:19,hp:9,atk:'spread',cd:180},{k:'hangar',ox:-98,oy:20,r:20,hp:10,unit:'dart',n:1,cd:420},{k:'hangar',ox:98,oy:20,r:20,hp:10,unit:'dart',n:1,cd:420}]},
   {move:'hover',spd:0.9,fx:{geyser:[220,3]},parts:[{k:'turret',ox:0,oy:102,r:19,hp:10,atk:'beam',cd:290},{k:'turret',ox:-84,oy:40,r:18,hp:9,atk:'aim',cd:110},{k:'turret',ox:84,oy:40,r:18,hp:9,atk:'aim',cd:110}]},
   {move:'charge',spd:1,parts:[{k:'shield',ox:-72,oy:44,r:20,hp:12},{k:'shield',ox:72,oy:44,r:20,hp:12},{k:'hangar',ox:0,oy:96,r:20,hp:11,unit:'stormcell',n:1,cd:380},{k:'turret',ox:-104,oy:10,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:104,oy:10,r:18,hp:8,atk:'aim',cd:100}]},
   {move:'sweep',spd:0.9,cover:'parts',fx:{storm:1},parts:[{k:'core',ox:0,oy:22,r:40,hp:34,atk:'ring',cd:170},{k:'turret',ox:-60,oy:58,r:18,hp:9,atk:'spread',cd:105},{k:'turret',ox:60,oy:58,r:18,hp:9,atk:'spread',cd:105}]}]},
 // ---------- Martians: war machines. Heavy armour, mortars, beams down long hulls, mines from Sapper hangars ----------
 deimos:{id:'deimos',name:'Deimos',R:66,y:195,w:250,par:50,phases:[
   {move:'dart',spd:1,parts:[{k:'turret',ox:-44,oy:38,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:44,oy:38,r:18,hp:8,atk:'aim',cd:100},{k:'hangar',ox:0,oy:58,r:19,hp:9,unit:'krill',n:3,cd:300}]},
   {move:'dart',spd:1.35,cover:'none',parts:[{k:'core',ox:0,oy:14,r:27,hp:18,atk:'spread',cd:125},{k:'armor',ox:-30,oy:50,r:17,hp:6},{k:'armor',ox:30,oy:50,r:17,hp:6},{k:'turret',ox:-50,oy:22,r:16,hp:6,atk:'aim',cd:80,vital:0},{k:'turret',ox:50,oy:22,r:16,hp:6,atk:'aim',cd:80,vital:0}]}]},
 phobos:{id:'phobos',name:'Phobos',R:76,y:195,w:220,par:110,phases:[
   {move:'dart',spd:1.1,parts:[{k:'turret',ox:-52,oy:40,r:18,hp:8,atk:'spread',cd:125},{k:'turret',ox:52,oy:40,r:18,hp:8,atk:'spread',cd:125},{k:'hangar',ox:0,oy:66,r:20,hp:10,unit:'sapper',n:1,cd:360}]},
   {move:'hover',spd:1,parts:[{k:'turret',ox:0,oy:74,r:19,hp:9,atk:'beam',cd:290},{k:'armor',ox:-36,oy:70,r:19,hp:7},{k:'armor',ox:36,oy:70,r:19,hp:7},{k:'turret',ox:-62,oy:26,r:17,hp:8,atk:'aim',cd:105},{k:'turret',ox:62,oy:26,r:17,hp:8,atk:'aim',cd:105}]},
   {move:'dart',spd:1.3,cover:'parts',parts:[{k:'core',ox:0,oy:20,r:30,hp:22,atk:'aim',cd:120},{k:'turret',ox:-54,oy:48,r:17,hp:8,atk:'fan',cd:140},{k:'turret',ox:54,oy:48,r:17,hp:8,atk:'fan',cd:140}]}]},
 valles:{id:'valles',name:'Valles',R:58,y:200,w:120,halves:118,enrage:1,par:50,phases:[
   {move:'sweep',spd:0.9,parts:[{k:'turret',half:0,ox:0,oy:46,r:18,hp:9,atk:'beam',cd:300},{k:'armor',half:0,ox:-34,oy:30,r:18,hp:7},{k:'hangar',half:0,ox:30,oy:28,r:18,hp:10,unit:'sapper',n:1,cd:380},
     {k:'turret',half:1,ox:0,oy:46,r:18,hp:9,atk:'spread',cd:125},{k:'armor',half:1,ox:34,oy:30,r:18,hp:7},{k:'hangar',half:1,ox:-30,oy:28,r:18,hp:10,unit:'dart',n:2,cd:330}]},
   {move:'sweep',spd:1.2,cover:'none',parts:[{k:'core',half:0,ox:0,oy:10,r:27,hp:16},{k:'turret',half:0,ox:0,oy:48,r:17,hp:7,atk:'fan',cd:140,vital:0},
     {k:'core',half:1,ox:0,oy:10,r:27,hp:16},{k:'turret',half:1,ox:0,oy:48,r:17,hp:7,atk:'aim',cd:100,vital:0}]}]},
 tharsis:{id:'tharsis',name:'Tharsis',R:94,y:185,w:200,zone:0.38,par:65,phases:[
   {move:'sweep',spd:0.8,fx:{geyser:[260,2]},parts:[{k:'turret',ox:-56,oy:70,r:18,hp:9,atk:'spread',cd:135},{k:'turret',ox:0,oy:88,r:18,hp:9,atk:'aim',cd:105},{k:'turret',ox:56,oy:70,r:18,hp:9,atk:'spread',cd:135},{k:'armor',ox:-28,oy:84,r:18,hp:7},{k:'armor',ox:28,oy:84,r:18,hp:7}]},
   {move:'counter',spd:1,parts:[{k:'hangar',ox:-70,oy:34,r:20,hp:10,unit:'sapper',n:1,cd:360},{k:'turret',ox:0,oy:92,r:19,hp:10,atk:'beam',cd:290},{k:'hangar',ox:70,oy:34,r:20,hp:10,unit:'sapper',n:1,cd:360}]},
   {move:'counter',spd:1.2,cover:'shield',fx:{geyser:[240,2]},parts:[{k:'shield',ox:-64,oy:46,r:19,hp:11},{k:'shield',ox:64,oy:46,r:19,hp:11},{k:'core',ox:0,oy:24,r:35,hp:28,atk:'fan',cd:145}]}]},
 olympus:{id:'olympus',name:'Olympus',R:118,y:190,w:160,zone:0.38,par:110,phases:[
   {move:'sweep',spd:0.5,parts:[{k:'armor',ox:-36,oy:100,r:20,hp:7},{k:'armor',ox:36,oy:100,r:20,hp:7},{k:'armor',ox:-90,oy:60,r:20,hp:7},{k:'armor',ox:90,oy:60,r:20,hp:7},{k:'turret',ox:-60,oy:70,r:19,hp:9,atk:'spread',cd:170},{k:'turret',ox:60,oy:70,r:19,hp:9,atk:'spread',cd:170},{k:'hangar',ox:0,oy:-46,r:20,hp:10,unit:'sapper',n:1,cd:440}]},
   {move:'hover',spd:0.9,fx:{geyser:[230,3]},parts:[{k:'turret',ox:0,oy:104,r:19,hp:10,atk:'beam',cd:290},{k:'turret',ox:-86,oy:40,r:18,hp:9,atk:'aim',cd:110},{k:'turret',ox:86,oy:40,r:18,hp:9,atk:'aim',cd:110}]},
   {move:'charge',spd:1,parts:[{k:'shield',ox:-72,oy:44,r:20,hp:12},{k:'shield',ox:72,oy:44,r:20,hp:12},{k:'hangar',ox:0,oy:96,r:20,hp:11,unit:'sapper',n:1,cd:380},{k:'turret',ox:-104,oy:10,r:18,hp:8,atk:'fan',cd:140},{k:'turret',ox:104,oy:10,r:18,hp:8,atk:'fan',cd:140}]},
   {move:'sweep',spd:0.9,cover:'parts',fx:{storm:1},parts:[{k:'core',ox:0,oy:22,r:40,hp:34,atk:'ring',cd:165},{k:'turret',ox:-60,oy:58,r:18,hp:9,atk:'spread',cd:105},{k:'turret',ox:60,oy:58,r:18,hp:9,atk:'spread',cd:105}]}]},
 // ---------- Lunarians: crescent hulls, crater-rim plates, shields, calm beams and Eclipsers in the dark ----------
 nubium:{id:'nubium',name:'Nubium',R:68,y:195,w:230,par:25,phases:[
   {move:'sweep',spd:0.9,parts:[{k:'turret',ox:-46,oy:38,r:18,hp:8,atk:'aim',cd:105},{k:'turret',ox:46,oy:38,r:18,hp:8,atk:'aim',cd:105},{k:'hangar',ox:0,oy:60,r:19,hp:9,unit:'krill',n:3,cd:300}]},
   {move:'sweep',spd:1.25,cover:'none',parts:[{k:'core',ox:0,oy:16,r:28,hp:18,atk:'spread',cd:125},{k:'turret',ox:-52,oy:30,r:17,hp:6,atk:'fan',cd:140,vital:0},{k:'turret',ox:52,oy:30,r:17,hp:6,atk:'fan',cd:140,vital:0}]}]},
 crisium:{id:'crisium',name:'Crisium',R:78,y:195,w:210,par:65,phases:[
   {move:'sweep',spd:0.6,parts:[...ring(10,124,0.6,6,[2,7]),{k:'turret',ox:-40,oy:44,r:18,hp:8,atk:'fan',cd:140},{k:'turret',ox:40,oy:44,r:18,hp:8,atk:'fan',cd:140}]},
   {move:'weave',spd:1,parts:[{k:'hangar',ox:-50,oy:42,r:20,hp:10,unit:'dart',n:2,cd:320},{k:'hangar',ox:50,oy:42,r:20,hp:10,unit:'dart',n:2,cd:320},{k:'turret',ox:0,oy:72,r:18,hp:9,atk:'aim',cd:100}]},
   {move:'sweep',spd:1.1,cover:'parts',parts:[{k:'core',ox:0,oy:20,r:30,hp:22,atk:'ring',cd:160},{k:'turret',ox:-54,oy:48,r:17,hp:8,atk:'spread',cd:120},{k:'turret',ox:54,oy:48,r:17,hp:8,atk:'spread',cd:120}]}]},
 imbrium:{id:'imbrium',name:'Imbrium',R:84,y:195,w:200,par:70,phases:[
   {move:'hover',spd:1,parts:[{k:'hangar',ox:-54,oy:40,r:20,hp:10,unit:'eclipser',n:1,cd:360},{k:'hangar',ox:54,oy:40,r:20,hp:10,unit:'eclipser',n:1,cd:360},{k:'turret',ox:0,oy:72,r:18,hp:9,atk:'spread',cd:130}]},
   {move:'sweep',spd:0.7,ringSpd:0.8,parts:[...ring(10,132,0.55,6,[3,8]),{k:'turret',ox:-42,oy:46,r:18,hp:8,atk:'aim',cd:105},{k:'turret',ox:42,oy:46,r:18,hp:8,atk:'aim',cd:105}]},
   {move:'sweep',spd:1,cover:'shield',parts:[{k:'shield',ox:-60,oy:38,r:19,hp:11},{k:'shield',ox:60,oy:38,r:19,hp:11},{k:'shield',ox:0,oy:70,r:19,hp:11},{k:'core',ox:0,oy:16,r:31,hp:24,atk:'fan',cd:150}]}]},
 serenity:{id:'serenity',name:'Serenity',R:92,y:185,w:200,zone:0.38,par:80,phases:[
   {move:'hover',spd:0.9,parts:[{k:'turret',ox:-46,oy:86,r:19,hp:10,atk:'beam',cd:300},{k:'turret',ox:46,oy:86,r:19,hp:10,atk:'beam',cd:300},{k:'turret',ox:-80,oy:36,r:18,hp:9,atk:'aim',cd:105},{k:'turret',ox:80,oy:36,r:18,hp:9,atk:'aim',cd:105}]},
   {move:'hover',spd:1,parts:[{k:'hangar',ox:-70,oy:34,r:20,hp:10,unit:'eclipser',n:1,cd:360},{k:'turret',ox:0,oy:92,r:19,hp:10,atk:'beam',cd:280},{k:'hangar',ox:70,oy:34,r:20,hp:10,unit:'eclipser',n:1,cd:360},{k:'armor',ox:-40,oy:88,r:20,hp:8},{k:'armor',ox:40,oy:88,r:20,hp:8}]},
   {move:'sweep',spd:1.2,cover:'shield',parts:[{k:'shield',ox:-64,oy:46,r:19,hp:11},{k:'shield',ox:64,oy:46,r:19,hp:11},{k:'core',ox:0,oy:24,r:35,hp:28,atk:'spread',cd:130}]}]},
 tranquility:{id:'tranquility',name:'Tranquility',R:116,y:190,w:160,zone:0.38,par:115,phases:[
   {move:'sweep',spd:0.5,parts:[...ring(12,150,0.6,5,[1,4,7,10]),{k:'turret',ox:-60,oy:52,r:19,hp:9,atk:'fan',cd:175},{k:'turret',ox:60,oy:52,r:19,hp:9,atk:'fan',cd:175},{k:'hangar',ox:0,oy:-46,r:20,hp:10,unit:'eclipser',n:1,cd:440}]},
   {move:'hover',spd:0.9,parts:[{k:'turret',ox:-50,oy:100,r:19,hp:10,atk:'beam',cd:300},{k:'turret',ox:50,oy:100,r:19,hp:10,atk:'beam',cd:300},{k:'turret',ox:-90,oy:40,r:18,hp:9,atk:'aim',cd:110},{k:'turret',ox:90,oy:40,r:18,hp:9,atk:'aim',cd:110}]},
   {move:'sweep',spd:0.9,parts:[{k:'shield',ox:-72,oy:44,r:20,hp:12},{k:'shield',ox:72,oy:44,r:20,hp:12},{k:'hangar',ox:0,oy:96,r:20,hp:11,unit:'eclipser',n:2,cd:380},{k:'turret',ox:-104,oy:10,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:104,oy:10,r:18,hp:8,atk:'aim',cd:100}]},
   {move:'sweep',spd:0.9,cover:'parts',fx:{storm:1},parts:[{k:'core',ox:0,oy:22,r:40,hp:34,atk:'ring',cd:165},{k:'turret',ox:-60,oy:58,r:18,hp:9,atk:'spread',cd:105},{k:'turret',ox:60,oy:58,r:18,hp:9,atk:'spread',cd:105}]}]},
 // ---------- Venusians: cloud-wrapped hulls, eruptions, shields, heat beams, winds that bend shots, and Smoggers ----------
 lada:{id:'lada',name:'Lada',R:66,y:195,w:240,par:25,phases:[
   {move:'weave',spd:1,parts:[{k:'turret',ox:-44,oy:38,r:18,hp:8,atk:'spread',cd:120},{k:'turret',ox:44,oy:38,r:18,hp:8,atk:'spread',cd:120},{k:'hangar',ox:0,oy:58,r:19,hp:9,unit:'krill',n:3,cd:300}]},
   {move:'weave',spd:1.3,cover:'none',parts:[{k:'core',ox:0,oy:16,r:27,hp:18,atk:'fan',cd:140},{k:'turret',ox:-50,oy:28,r:16,hp:6,atk:'aim',cd:80,vital:0},{k:'turret',ox:50,oy:28,r:16,hp:6,atk:'aim',cd:80,vital:0}]}]},
 alpha:{id:'alpha',name:'Alpha',R:78,y:195,w:210,par:55,phases:[
   {move:'sweep',spd:0.9,parts:[{k:'turret',ox:-56,oy:36,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:56,oy:36,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:0,oy:70,r:18,hp:9,atk:'fan',cd:140}]},
   {move:'hover',spd:1,parts:[{k:'hangar',ox:-50,oy:44,r:20,hp:10,unit:'smogger',n:1,cd:380},{k:'hangar',ox:50,oy:44,r:20,hp:10,unit:'dart',n:2,cd:320},{k:'armor',ox:0,oy:72,r:19,hp:8}]},
   {move:'sweep',spd:1.1,cover:'shield',parts:[{k:'shield',ox:-58,oy:36,r:19,hp:10},{k:'shield',ox:58,oy:36,r:19,hp:10},{k:'core',ox:0,oy:16,r:31,hp:24,atk:'ring',cd:160}]}]},
 aphrodite:{id:'aphrodite',name:'Aphrodite',R:84,y:195,w:200,par:60,phases:[
   {move:'sweep',spd:0.9,fx:{geyser:[260,2]},parts:[{k:'turret',ox:-52,oy:40,r:18,hp:8,atk:'spread',cd:125},{k:'turret',ox:52,oy:40,r:18,hp:8,atk:'spread',cd:125},{k:'hangar',ox:0,oy:68,r:20,hp:10,unit:'smogger',n:1,cd:380}]},
   {move:'weave',spd:1,fx:{geyser:[230,3]},parts:[{k:'turret',ox:0,oy:72,r:18,hp:9,atk:'fan',cd:140},{k:'armor',ox:-36,oy:70,r:19,hp:7},{k:'armor',ox:36,oy:70,r:19,hp:7},{k:'turret',ox:-62,oy:26,r:17,hp:8,atk:'aim',cd:105},{k:'turret',ox:62,oy:26,r:17,hp:8,atk:'aim',cd:105}]},
   {move:'sweep',spd:1.2,cover:'parts',parts:[{k:'core',ox:0,oy:20,r:31,hp:24},{k:'turret',ox:-54,oy:48,r:17,hp:8,atk:'spread',cd:115},{k:'turret',ox:54,oy:48,r:17,hp:8,atk:'spread',cd:115}]}]},
 ishtar:{id:'ishtar',name:'Ishtar',R:94,y:185,w:200,zone:0.36,par:75,phases:[
   {move:'counter',spd:1,parts:[{k:'turret',ox:-74,oy:40,r:18,hp:9,atk:'aim',cd:100},{k:'turret',ox:74,oy:40,r:18,hp:9,atk:'aim',cd:100},{k:'turret',ox:-32,oy:80,r:18,hp:9,atk:'fan',cd:140},{k:'turret',ox:32,oy:80,r:18,hp:9,atk:'fan',cd:140}]},
   {move:'counter',spd:1.1,fx:{storm:1},parts:[{k:'turret',ox:0,oy:92,r:19,hp:10,atk:'beam',cd:280},{k:'hangar',ox:-70,oy:30,r:20,hp:10,unit:'smogger',n:1,cd:360},{k:'hangar',ox:70,oy:30,r:20,hp:10,unit:'smogger',n:1,cd:360}]},
   {move:'counter',spd:1.3,cover:'shield',parts:[{k:'shield',ox:-64,oy:46,r:19,hp:11},{k:'shield',ox:64,oy:46,r:19,hp:11},{k:'core',ox:0,oy:24,r:35,hp:28,atk:'spread',cd:125}]}]},
 vesper:{id:'vesper',name:'Vesper',R:118,y:190,w:160,zone:0.38,par:105,phases:[
   {move:'weave',spd:0.6,parts:[...ring(12,152,0.6,5,[1,4,7,10]),{k:'turret',ox:-60,oy:54,r:19,hp:9,atk:'spread',cd:175},{k:'turret',ox:60,oy:54,r:19,hp:9,atk:'spread',cd:175},{k:'hangar',ox:0,oy:-46,r:20,hp:10,unit:'smogger',n:1,cd:440}]},
   {move:'hover',spd:0.9,fx:{geyser:[230,3]},parts:[{k:'turret',ox:0,oy:104,r:19,hp:10,atk:'beam',cd:290},{k:'turret',ox:-86,oy:40,r:18,hp:9,atk:'aim',cd:110},{k:'turret',ox:86,oy:40,r:18,hp:9,atk:'aim',cd:110}]},
   {move:'weave',spd:1,fx:{storm:1},parts:[{k:'shield',ox:-72,oy:44,r:20,hp:12},{k:'shield',ox:72,oy:44,r:20,hp:12},{k:'hangar',ox:0,oy:96,r:20,hp:11,unit:'smogger',n:1,cd:380},{k:'turret',ox:-104,oy:10,r:18,hp:8,atk:'fan',cd:140},{k:'turret',ox:104,oy:10,r:18,hp:8,atk:'fan',cd:140}]},
   {move:'sweep',spd:0.9,cover:'parts',fx:{storm:1},parts:[{k:'core',ox:0,oy:22,r:40,hp:34,atk:'ring',cd:165},{k:'turret',ox:-60,oy:58,r:18,hp:9,atk:'spread',cd:105},{k:'turret',ox:60,oy:58,r:18,hp:9,atk:'spread',cd:105}]}]},
 // ---------- Mercurians: quicksilver speed, Blinker hangars, darting hulls and sweeping beams ----------
 borealis:{id:'borealis',name:'Borealis',R:66,y:195,w:250,par:50,phases:[
   {move:'dart',spd:1.2,parts:[{k:'turret',ox:-44,oy:38,r:18,hp:8,atk:'aim',cd:95},{k:'turret',ox:44,oy:38,r:18,hp:8,atk:'aim',cd:95},{k:'hangar',ox:0,oy:58,r:19,hp:9,unit:'krill',n:3,cd:290}]},
   {move:'dart',spd:1.55,cover:'none',parts:[{k:'core',ox:0,oy:14,r:27,hp:18,atk:'spread',cd:120},{k:'turret',ox:-50,oy:24,r:16,hp:6,atk:'aim',cd:75,vital:0},{k:'turret',ox:50,oy:24,r:16,hp:6,atk:'aim',cd:75,vital:0}]}]},
 hollows:{id:'hollows',name:'Hollows',R:76,y:195,w:220,par:105,phases:[
   {move:'dart',spd:1.1,parts:[{k:'hangar',ox:-50,oy:42,r:20,hp:10,unit:'blinker',n:1,cd:340},{k:'hangar',ox:50,oy:42,r:20,hp:10,unit:'blinker',n:1,cd:340},{k:'turret',ox:0,oy:70,r:18,hp:9,atk:'spread',cd:125}]},
   {move:'weave',spd:1.1,parts:[{k:'turret',ox:0,oy:74,r:19,hp:9,atk:'beam',cd:290},{k:'turret',ox:-60,oy:30,r:17,hp:8,atk:'aim',cd:100},{k:'turret',ox:60,oy:30,r:17,hp:8,atk:'aim',cd:100}]},
   {move:'dart',spd:1.35,cover:'parts',parts:[{k:'core',ox:0,oy:20,r:30,hp:22,atk:'fan',cd:140},{k:'turret',ox:-54,oy:48,r:17,hp:8,atk:'aim',cd:105},{k:'turret',ox:54,oy:48,r:17,hp:8,atk:'aim',cd:105}]}]},
 perihelion:{id:'perihelion',name:'Perihelion',R:82,y:195,w:210,par:75,phases:[
   {move:'sweep',spd:0.75,ringSpd:1,parts:[...ring(10,130,0.75,6,[2,7]),{k:'turret',ox:-40,oy:46,r:18,hp:8,atk:'spread',cd:125},{k:'turret',ox:40,oy:46,r:18,hp:8,atk:'spread',cd:125}]},
   {move:'hover',spd:1,parts:[{k:'turret',ox:-44,oy:80,r:19,hp:10,atk:'beam',cd:300},{k:'turret',ox:44,oy:80,r:19,hp:10,atk:'beam',cd:300},{k:'hangar',ox:0,oy:-36,r:20,hp:10,unit:'blinker',n:1,cd:360}]},
   {move:'sweep',spd:1.1,cover:'shield',parts:[{k:'shield',ox:-58,oy:36,r:19,hp:10},{k:'shield',ox:58,oy:36,r:19,hp:10},{k:'core',ox:0,oy:16,r:31,hp:24,atk:'ring',cd:155}]}]},
 caloris:{id:'caloris',name:'Caloris',R:96,y:185,w:200,zone:0.38,par:105,phases:[
   {move:'sweep',spd:0.8,fx:{geyser:[250,2]},parts:[{k:'turret',ox:-70,oy:44,r:18,hp:9,atk:'aim',cd:100},{k:'turret',ox:70,oy:44,r:18,hp:9,atk:'aim',cd:100},{k:'turret',ox:-30,oy:84,r:18,hp:9,atk:'fan',cd:140},{k:'turret',ox:30,oy:84,r:18,hp:9,atk:'fan',cd:140}]},
   {move:'dart',spd:1.1,parts:[{k:'hangar',ox:-70,oy:34,r:20,hp:10,unit:'blinker',n:1,cd:340},{k:'turret',ox:0,oy:92,r:19,hp:10,atk:'beam',cd:280},{k:'hangar',ox:70,oy:34,r:20,hp:10,unit:'dart',n:2,cd:320},{k:'armor',ox:-40,oy:88,r:20,hp:8},{k:'armor',ox:40,oy:88,r:20,hp:8}]},
   {move:'sweep',spd:1.2,cover:'shield',fx:{geyser:[240,2]},parts:[{k:'shield',ox:-64,oy:46,r:19,hp:11},{k:'shield',ox:64,oy:46,r:19,hp:11},{k:'core',ox:0,oy:24,r:35,hp:28,atk:'spread',cd:125}]}]},
 quicksilver:{id:'quicksilver',name:'Quicksilver',R:116,y:190,w:160,zone:0.38,par:145,phases:[
   {move:'dart',spd:0.7,parts:[...ring(12,150,0.75,5,[1,4,7,10]),{k:'turret',ox:-60,oy:52,r:19,hp:9,atk:'spread',cd:170},{k:'turret',ox:60,oy:52,r:19,hp:9,atk:'spread',cd:170},{k:'hangar',ox:0,oy:-46,r:20,hp:10,unit:'blinker',n:1,cd:430}]},
   {move:'hover',spd:1,parts:[{k:'turret',ox:-50,oy:100,r:19,hp:10,atk:'beam',cd:300},{k:'turret',ox:50,oy:100,r:19,hp:10,atk:'beam',cd:300},{k:'turret',ox:-90,oy:40,r:18,hp:9,atk:'aim',cd:105},{k:'turret',ox:90,oy:40,r:18,hp:9,atk:'aim',cd:105}]},
   {move:'dart',spd:1,parts:[{k:'shield',ox:-72,oy:44,r:20,hp:12},{k:'shield',ox:72,oy:44,r:20,hp:12},{k:'hangar',ox:0,oy:96,r:20,hp:11,unit:'blinker',n:1,cd:400},{k:'turret',ox:-104,oy:10,r:18,hp:8,atk:'fan',cd:160},{k:'turret',ox:104,oy:10,r:18,hp:8,atk:'fan',cd:160}]},
   {move:'sweep',spd:1,cover:'parts',fx:{storm:1},parts:[{k:'core',ox:0,oy:22,r:40,hp:30,atk:'ring',cd:175},{k:'turret',ox:-60,oy:58,r:18,hp:9,atk:'spread',cd:125},{k:'turret',ox:60,oy:58,r:18,hp:9,atk:'spread',cd:125}]}]},
 // ---------- Solarians: plasma and fire. Flares, rings, eruptions, storms, and finally Sol ----------
 prominence:{id:'prominence',name:'Prominence',R:68,y:195,w:240,par:30,phases:[
   {move:'sweep',spd:1,parts:[{k:'turret',ox:-46,oy:38,r:18,hp:8,atk:'spread',cd:115},{k:'turret',ox:46,oy:38,r:18,hp:8,atk:'spread',cd:115},{k:'hangar',ox:0,oy:60,r:19,hp:9,unit:'krill',n:3,cd:290}]},
   {move:'weave',spd:1.3,cover:'none',parts:[{k:'core',ox:0,oy:16,r:28,hp:18,atk:'ring',cd:150},{k:'turret',ox:-52,oy:30,r:17,hp:6,atk:'aim',cd:80,vital:0},{k:'turret',ox:52,oy:30,r:17,hp:6,atk:'aim',cd:80,vital:0}]}]},
 chromos:{id:'chromos',name:'Chromos',R:78,y:195,w:210,par:65,phases:[
   {move:'sweep',spd:0.9,parts:[{k:'hangar',ox:-50,oy:42,r:20,hp:10,unit:'flare',n:1,cd:340},{k:'hangar',ox:50,oy:42,r:20,hp:10,unit:'flare',n:1,cd:340},{k:'turret',ox:0,oy:70,r:18,hp:9,atk:'fan',cd:135}]},
   {move:'hover',spd:1,parts:[{k:'turret',ox:0,oy:74,r:19,hp:9,atk:'beam',cd:290},{k:'armor',ox:-36,oy:70,r:19,hp:7},{k:'armor',ox:36,oy:70,r:19,hp:7},{k:'turret',ox:-62,oy:26,r:17,hp:8,atk:'aim',cd:100},{k:'turret',ox:62,oy:26,r:17,hp:8,atk:'aim',cd:100}]},
   {move:'sweep',spd:1.2,cover:'parts',parts:[{k:'core',ox:0,oy:20,r:30,hp:22,atk:'ring',cd:155},{k:'turret',ox:-54,oy:48,r:17,hp:8,atk:'spread',cd:115},{k:'turret',ox:54,oy:48,r:17,hp:8,atk:'spread',cd:115}]}]},
 corona:{id:'corona',name:'Corona',R:84,y:195,w:200,par:85,phases:[
   {move:'sweep',spd:0.6,ringSpd:0.9,parts:[...ring(12,134,0.65,6,[1,5,9]),{k:'turret',ox:-42,oy:46,r:18,hp:8,atk:'spread',cd:125},{k:'turret',ox:42,oy:46,r:18,hp:8,atk:'spread',cd:125}]},
   {move:'hover',spd:1,fx:{storm:1},parts:[{k:'hangar',ox:-54,oy:40,r:20,hp:10,unit:'flare',n:1,cd:360},{k:'hangar',ox:54,oy:40,r:20,hp:10,unit:'flare',n:1,cd:360},{k:'turret',ox:0,oy:72,r:18,hp:9,atk:'aim',cd:95}]},
   {move:'sweep',spd:1.05,cover:'shield',parts:[{k:'shield',ox:-60,oy:38,r:19,hp:11},{k:'shield',ox:60,oy:38,r:19,hp:11},{k:'shield',ox:0,oy:70,r:19,hp:11},{k:'core',ox:0,oy:16,r:31,hp:24,atk:'fan',cd:145}]}]},
 helios:{id:'helios',name:'Helios',R:96,y:185,w:200,zone:0.36,par:80,phases:[
   {move:'counter',spd:1,fx:{geyser:[250,2]},parts:[{k:'turret',ox:-74,oy:40,r:18,hp:9,atk:'aim',cd:100},{k:'turret',ox:74,oy:40,r:18,hp:9,atk:'aim',cd:100},{k:'turret',ox:-32,oy:80,r:18,hp:9,atk:'spread',cd:130},{k:'turret',ox:32,oy:80,r:18,hp:9,atk:'spread',cd:130}]},
   {move:'counter',spd:1.1,parts:[{k:'turret',ox:0,oy:92,r:19,hp:10,atk:'beam',cd:280},{k:'hangar',ox:-70,oy:30,r:20,hp:10,unit:'flare',n:1,cd:350},{k:'hangar',ox:70,oy:30,r:20,hp:10,unit:'flare',n:1,cd:350},{k:'armor',ox:-40,oy:88,r:20,hp:8},{k:'armor',ox:40,oy:88,r:20,hp:8}]},
   {move:'counter',spd:1.3,cover:'shield',parts:[{k:'shield',ox:-64,oy:46,r:19,hp:11},{k:'shield',ox:64,oy:46,r:19,hp:11},{k:'core',ox:0,oy:24,r:35,hp:28,atk:'ring',cd:150}]}]},
 // Sol, the last boss: five phases, each bringing back a trick from the worlds behind you
 sol:{id:'sol',name:'Sol',R:120,y:190,w:150,zone:0.38,par:195,phases:[
   // Pluto and Neptune's orbiting plates, Uranus's Tumblers and Saturn's Hoopers
   {move:'sweep',spd:0.5,parts:[...ring(12,154,0.6,5,[1,4,7,10]),{k:'turret',ox:-60,oy:54,r:19,hp:9,atk:'spread',cd:180},{k:'turret',ox:60,oy:54,r:19,hp:9,atk:'spread',cd:180},{k:'hangar',ox:-100,oy:20,r:20,hp:10,unit:'tumbler',n:1,cd:440},{k:'hangar',ox:100,oy:20,r:20,hp:10,unit:'hooper',n:1,cd:440}]},
   // Jupiter's Stormcells and Mars's Sappers, with eruptions and a beam
   {move:'hover',spd:0.9,fx:{geyser:[240,2]},parts:[{k:'turret',ox:0,oy:104,r:19,hp:10,atk:'beam',cd:300},{k:'hangar',ox:-86,oy:40,r:20,hp:10,unit:'stormcell',n:1,cd:420},{k:'hangar',ox:86,oy:40,r:20,hp:10,unit:'sapper',n:1,cd:400}]},
   // the Moon's Eclipsers and Venus's Smoggers, behind shields
   {move:'charge',spd:1,parts:[{k:'shield',ox:-72,oy:44,r:20,hp:12},{k:'shield',ox:72,oy:44,r:20,hp:12},{k:'hangar',ox:-30,oy:96,r:20,hp:11,unit:'eclipser',n:1,cd:400},{k:'hangar',ox:30,oy:96,r:20,hp:11,unit:'smogger',n:1,cd:420},{k:'turret',ox:-104,oy:10,r:18,hp:8,atk:'aim',cd:100},{k:'turret',ox:104,oy:10,r:18,hp:8,atk:'aim',cd:100}]},
   // Neso's arcs, with Mercury's Blinkers
   {move:'sweep',spd:0.7,clear:1,emit:{by:'arcs',t:{4:['aim',100],3:['spread',100],2:['fan',85],1:['ring',115]}},parts:[...arcs(144,0.8,10),{k:'hangar',ox:0,oy:100,r:20,hp:10,unit:'blinker',n:1,cd:380}]},
   // the Sun itself: its core, Flares, and a storm that bends its shots
   {move:'sweep',spd:0.9,cover:'parts',fx:{storm:1},parts:[{k:'core',ox:0,oy:22,r:42,hp:36,atk:'ring',cd:165},{k:'hangar',ox:0,oy:-52,r:20,hp:10,unit:'flare',n:1,cd:400,vital:0},{k:'turret',ox:-62,oy:58,r:18,hp:9,atk:'spread',cd:105},{k:'turret',ox:62,oy:58,r:18,hp:9,atk:'spread',cd:105}]}]}};
// time targets (par, seconds): the casual bot's median clear time × 1.25, rounded to 5 s (tests/sim.js levels, 2026-11-29)
const BOSS_IDS=['charon','thalassa','despina','proteus','triton','neso','miranda','ariel','umbriel','titania','oberon','mimas','enceladus','tethys','rhea','titan','amalthea','io','europa','callisto','ganymede','deimos','phobos','valles','tharsis','olympus','nubium','crisium','imbrium','serenity','tranquility','lada','alpha','aphrodite','ishtar','vesper','borealis','hollows','perihelion','caloris','quicksilver','prominence','chromos','corona','helios','sol'];
// retired in the expansion (2026-11-29): Naiad (its design became Charon), Galatea, Nereid and Halimede
const SEEDED_NAMES=['Larissa','Hippocamp','Sao','Laomedeia','Psamathe'];
// Classic and the Daily name their seeded flagships from the world they're flying through: small moons, regions and features
const SEEDED_W={pluto:['Nix','Hydra','Kerberos','Styx'],neptune:SEEDED_NAMES,uranus:['Puck','Cordelia','Ophelia','Bianca','Cressida','Portia','Rosalind','Belinda'],
 saturn:['Pan','Daphnis','Atlas','Janus','Epimetheus','Hyperion','Phoebe','Helene'],jupiter:['Metis','Adrastea','Thebe','Himalia','Elara','Carme','Ananke'],
 mars:['Hellas','Argyre','Arabia','Tempe','Chryse','Amazonis'],moon:['Humorum','Nectaris','Frigoris','Vaporum','Cognitum','Fecunditatis'],
 venus:['Beta','Themis','Atla','Lakshmi','Sedna','Guinevere'],mercury:['Suisei','Odin','Tir','Sobkou','Budh'],sun:['Spicule','Facula','Plage','Filament','Penumbra','Granule']};

// ---------- seeded bosses: assembled from the kit by seed, within limits set by heat ----------
function assembleBoss(seed,heat,world){ const R=rngFrom(seed), H=heatAt(heat), NM=SEEDED_W[world]||SEEDED_NAMES, name=NM[rint(R,NM.length)]+'-'+(1+rint(R,9));
  const nph=heat<45?2:3, atks=['aim','spread'].concat(heat>=30?['fan']:[],heat>=45?['beam']:[],heat>=70?['ring']:[]);
  const units=['krill','dart'].concat(heat>=30?['jelly']:[],heat>=45?['spout']:[]), moves=['sweep','hover','dart'].concat(heat>=40?['charge']:[],heat>=60?['swoop']:[]);
  const Rb=70+rint(R,24), phases=[];
  for(let p=0;p<nph;p++){ const last=p===nph-1, n=Math.max(1,H.bossParts-(last?1:0)), kinds=['turret'];
    while(kinds.length<n) kinds.push(pickW(R,[['turret',3],['hangar',2],['armor',1]]));
    if(!kinds.some(k=>PART_VITAL[k])) kinds[0]='turret';
    const parts=kinds.map((k,i)=>{ const a=128+(i-(kinds.length-1)/2)*30, rad=Rb*0.78, o={k,ox:Math.round(dirX(a)*rad),oy:Math.round(dirY(a)*rad),r:k==='hangar'?20:18};
      if(k==='turret'){ o.hp=8; o.atk=atks[rint(R,atks.length)]; o.cd=o.atk==='beam'?260:o.atk==='ring'?160:100+rint(R,40); }
      if(k==='hangar'){ o.hp=10; o.unit=units[rint(R,units.length)]; o.n=o.unit==='jelly'||o.unit==='spout'?1:2; o.cd=300; }
      if(k==='armor') o.hp=7;
      if(last&&k!=='armor') o.vital=0;
      return o; });
    const ph={move:moves[rint(R,moves.length)],spd:0.8+0.15*p,parts};
    if(last){ const sh=heat>=50&&rnd(R)<0.5; ph.cover=sh?'shield':'parts'; parts.forEach(o=>{ if(o.k!=='armor') o.vital=1; });
      if(sh){ parts.forEach(o=>{ if(o.k!=='armor') o.vital=0; }); parts.push({k:'shield',ox:-Math.round(Rb*0.7),oy:10,r:19,hp:10},{k:'shield',ox:Math.round(Rb*0.7),oy:10,r:19,hp:10}); }
      parts.unshift({k:'core',ox:0,oy:16,r:28,hp:18+Math.round(heat/6)});
      if(heat>=55&&rnd(R)<0.4) ph.fx={geyser:[260,2]}; else if(heat>=70&&rnd(R)<0.4) ph.fx={conch:420}; }
    phases.push(ph); }
  const def={id:'seeded',name,R:Rb,y:190,w:220,seeded:1,phases};
  def.par=bossParEstimate(def,heat); return def; }
// a seeded boss's time target (seconds), fitted to the casual bot's clear times with generous slack (tests/sim.js):
// 12 s, plus half a second per point of vital health, plus 5 s a phase, rounded to 5 s
function bossParEstimate(def,heat){ const m=heatAt(heat).bossHp; let hp=0; for(const ph of def.phases) for(const p of ph.parts) if(p.vital!==0&&(p.vital||PART_VITAL[p.k])) hp+=p.hp*m;
  return Math.round((12+hp*0.5+def.phases.length*5)/5)*5; }

// ---------- spawning ----------
function spawnBoss(st,def,H){ const d=JSON.parse(JSON.stringify(def));
  const b={id:st.nid++,name:d.name,def:d,x:FW/2,y:-d.R-60,baseY:d.y,R:d.R,t:0,phase:-1,entering:150,inv:0,parts:[],hpMul:H.bossHp,rate:H.bossRate,cap:H.hangarCap,
    mv:{tx:FW/2,ty:d.y,mt:0,ch:null},fxT:{g:120,c:200},em:{cd:120,bm:null},enr:0,sh:{t:0,rj:0},hpMax:0,future:0,pips:[],form:0};
  let tot=0; const per=d.phases.map(ph=>ph.parts.filter(isVital).reduce((a,p)=>a+Math.ceil(p.hp*b.hpMul),0)); tot=per.reduce((a,b)=>a+b,0);
  b.hpMax=tot; let acc=0; for(let i=0;i<per.length-1;i++){ acc+=per[i]; b.pips.push(1-acc/tot); }
  st.boss=b; nextPhase(st,b); b.entering=150; st.ev.push({e:'bossIn',name:b.name,id:d.id}); }
const isVital=p=>p.vital===undefined?!!PART_VITAL[p.k]:!!p.vital;
function nextPhase(st,b){ b.phase++; const ph=b.def.phases[b.phase];
  b.parts=ph.clear?[]:b.parts.filter(p=>p.alive&&!isVital(p));
  for(const pd of ph.parts){ const p=Object.assign({id:st.nid++,alive:true,flash:0,x:b.x,y:b.y,ph:b.phase},JSON.parse(JSON.stringify(pd)));
    p.hp=p.maxHp=Math.ceil(pd.hp*b.hpMul); p.cd0=pd.cd||0; p.cd=p.cd?Math.round(p.cd*0.6+rint(st.rng,30)):0; p.vit=isVital(p); b.parts.push(p); }
  b.future=b.def.phases.slice(b.phase+1).reduce((a,ph)=>a+ph.parts.filter(isVital).reduce((x,p)=>x+Math.ceil(p.hp*b.hpMul),0),0);
  b.form=ph.form!==undefined?ph.form:b.phase; b.em={cd:90,bm:null}; b.sh={t:ph.fx&&ph.fx.shatter?ph.fx.shatter[0]:0,rj:0};
  if(b.phase>0){ b.inv=60; st.ev.push({e:'bossPhase',n:b.phase,of:b.def.phases.length,x:b.x,y:b.y}); }
  placeParts(st,b); }
const bossHp=b=>b.parts.filter(p=>p.alive&&p.vit).reduce((a,p)=>a+p.hp,0)+b.future;

// ---------- the boss each tick ----------
function bossStep(st,b){ const ph=b.def.phases[b.phase]; b.t++; if(b.inv>0) b.inv--;
  for(const p of b.parts) if(p.flash>0) p.flash--;
  if(b.entering>0){ b.entering--; b.y+=(b.baseY-b.y)*0.04; placeParts(st,b); return; }
  bossMove(st,b,ph); placeParts(st,b);
  // Thalassa: breaking one half makes the other enrage
  if(b.def.enrage&&!b.enr){ for(const h of [0,1]){ const mine=b.parts.filter(p=>p.half===h&&p.vit), other=b.parts.filter(p=>p.half===1-h&&p.vit&&p.alive);
    if(mine.length&&mine.every(p=>!p.alive)&&other.length){ b.enr=1; st.ev.push({e:'enrage',x:b.x,y:b.y}); } } }
  const rate=b.rate*(b.enr?0.6:1)*(ph.spd>1.2?0.9:1), sh=st.ship;
  // parts attack
  for(const p of b.parts){ if(!p.alive) continue;
    if(p.bm){ beamStep(st,b,p,p.bm); if(!p.bm.done) continue; p.bm=null; }
    if(p.k==='hangar'){ if(--p.cd<=0){ p.cd=Math.round((p.cd0||300)*rate); launchUnits(st,b,p); } continue; }
    if(!p.atk||p.rejoin) continue;
    if(--p.cd<=0){ p.cd=Math.round((p.cd0||100)*rate*(0.85+0.3*rnd(st.rng))); attack(st,b,p,p.atk); } }
  // an emitter at the core whose attack follows the arcs left (Galatea, Neso)
  if(ph.emit){ const E=b.em, cx=b.x, cy=b.y+b.R*0.45;
    if(E.bm){ beamStep(st,b,{x:cx,y:cy},E.bm); if(E.bm.done) E.bm=null; }
    else if(--E.cd<=0){ let atk=ph.emit.atk, cd=ph.emit.cd; if(ph.emit.by==='arcs'){ const n=b.parts.filter(p=>p.k==='arc'&&p.alive).length, row=ph.emit.t[n]||ph.emit.t[1]||['aim',100]; atk=row[0]; cd=row[1]; }
      E.cd=Math.round(cd*rate); if(atk==='beam'&&st.hazards.length) E.cd=30; else if(atk==='beam') E.bm={st:'tele',t:BEAM_TELE,a:128+clamp(angDiff(128,angOf(sh.x-cx,sh.y-cy)),-28,28)}; else attack(st,b,{x:cx,y:cy},atk); } }
  // effects
  const fx=ph.fx||{};
  const beaming=b.parts.some(p=>p.alive&&p.bm)||!!b.em.bm;
  if(fx.geyser&&!b.conch&&!beaming&&--b.fxT.g<=0){ b.fxT.g=Math.round(fx.geyser[0]*rate); const n=fx.geyser[1], xs=[];
    for(let i=0;i<n;i++){ let x, tries=0; do{ x=60+rnd(st.rng)*(FW-120); tries++; } while(tries<10&&xs.some(o=>Math.abs(o-x)<120)); xs.push(x); }
    if(rnd(st.rng)<0.5&&!sh.dead) xs[0]=clamp(sh.x+(rnd(st.rng)-0.5)*60,40,FW-40); // one column always goes for you
    for(const x of xs) st.hazards.push({k:'geyser',x,w:48,st:'warn',t:60,on:42}); st.ev.push({e:'geyserWarn'}); }
  // the conch blast pushes the ship down and away (it never fires while a geyser is erupting)
  if(fx.conch){ if(b.conch){ if(b.conch>1||!st.hazards.length) b.conch--; if(b.conch<=0){ b.conch=0; if(!sh.dead){ const d=sh.x>=b.x?1:-1; sh.push={vx:d*3,vy:7,t:22}; } st.ev.push({e:'conch',x:b.x,y:b.y}); } }
    else if(--b.fxT.c<=0){ b.fxT.c=Math.round(fx.conch*rate); b.conch=45; st.ev.push({e:'conchWarn',x:b.x,y:b.y}); } }
  st.storm=fx.storm?{x:b.x,y:b.y,r:b.R*2.4}:null;
  if(fx.shatter){ const fr=b.parts.filter(p=>p.k==='frag');
    if(b.sh.rj>0){ b.sh.rj--; if(b.sh.rj===0) for(const p of fr) p.rejoin=0; }
    else if(--b.sh.t<=0&&fr.some(p=>p.alive)){ b.sh.t=fx.shatter[0]; b.sh.rj=70; for(const p of fr){ if(!p.alive){ p.alive=true; p.hp=Math.ceil(p.maxHp*fx.shatter[1]); } p.rejoin=1; } st.ev.push({e:'rejoin',x:b.x,y:b.y}); } }
  // a phase ends when its vital parts are gone
  if(!b.parts.some(p=>p.alive&&p.vit)){ if(b.phase>=b.def.phases.length-1) bossDefeated(st,b); else nextPhase(st,b); } }
function bossMove(st,b,ph){ const d=b.def, sp=(ph.spd||1)*(b.enr?1.3:1), t=b.t, M=b.mv, Rb=b.R, lo=Rb+30, hi=FW-Rb-30;
  let tx=b.x, ty=b.baseY;
  switch(ph.move){
  case 'sweep': tx=FW/2+Math.min(d.w,FW/2-Rb-20)*sinI(t*0.36*sp); ty=b.baseY+12*cosI(t*0.9*sp); break;
  case 'counter': tx=FW/2-Math.min(d.w,FW/2-Rb-20)*sinI(st.form.t*0.4*sp); ty=b.baseY+10*cosI(t*0.7); break;
  case 'weave': tx=FW/2+Math.min(d.w,FW/2-Rb-(d.halves||0)-10)*sinI(t*0.35*sp); ty=b.baseY; break;
  case 'swoop': tx=FW/2+(FW/2-70)*sinI(t*0.36*sp); ty=110+230*cosI(t*0.54*sp); break;
  case 'dart': if(--M.mt<=0){ M.mt=Math.round(110/sp); M.tx=lo+rnd(st.rng)*(hi-lo); } M.v=clamp((M.v||0)+clamp((M.tx-b.x)*0.01,-0.25,0.25),-3.4*sp,3.4*sp); if(Math.abs(M.tx-b.x)<40) M.v*=0.9; b.x=clamp(b.x+M.v,lo,hi); b.y=b.baseY+8*cosI(t*1.4); return;
  case 'hover': if(--M.mt<=0){ M.mt=Math.round(220/sp); M.tx=lo+rnd(st.rng)*(hi-lo); M.ty=b.baseY-30+rnd(st.rng)*60; } b.x+=clamp((M.tx-b.x)*0.025*sp,-2.2*sp,2.2*sp); b.y+=clamp(((M.ty||b.baseY)-b.y)*0.025*sp,-1.5,1.5); return;
  case 'charge': { const C=M.ch; if(!C){ if(--M.mt<=0){ M.mt=Math.round(330/sp); M.ch={st:'tele',t:45}; st.ev.push({e:'chargeWarn',x:b.x,y:b.y}); }
      if(!M.tx||Math.abs(M.tx-b.x)<4) M.tx=lo+rnd(st.rng)*(hi-lo); b.x+=clamp(M.tx-b.x,-1.6*sp,1.6*sp); b.y+=(b.baseY-b.y)*0.05; return; }
    if(C.st==='tele'){ if(--C.t<=0){ C.st='down'; } return; }
    if(C.st==='down'){ b.y+=7; b.x+=clamp(st.ship.x-b.x,-2,2); if(b.y>=st.zoneTop-Rb*0.5){ b.y=st.zoneTop-Rb*0.5; C.st='hold'; C.t=20; } return; }
    if(C.st==='hold'){ if(--C.t<=0) C.st='up'; return; }
    b.y-=4; if(b.y<=b.baseY){ b.y=b.baseY; M.ch=null; } return; } }
  const dx=tx-b.x, dy=ty-b.y, n=hyp(dx,dy), v=4*sp; if(n>v){ b.x+=dx/n*v; b.y+=dy/n*v; } else { b.x=tx; b.y=ty; } }
// where each part is now
function placeParts(st,b){ const d=b.def, wa=b.t*0.6, ph=d.phases[Math.max(0,b.phase)]||{};
  b.bodies=ph.nobody?[]:d.halves?[0,1].map(h=>({x:b.x+(h?-1:1)*d.halves*sinI(wa),y:b.y+22*cosI(wa)*(h?-1:1),r:b.R*0.8,h})):[{x:b.x,y:b.y,r:b.R*0.8}];
  for(const p of b.parts){ p.ox0=p.x; p.oy0=p.y; }
  for(const p of b.parts){
    if(p.orb){ p.orb.a=(p.orb.a+(ph.ringSpd&&p.seg?ph.ringSpd:p.orb.spd)+256)%256; p.x=b.x+dirX(p.orb.a)*p.orb.rad; p.y=b.y+dirY(p.orb.a)*p.orb.rad*0.82; continue; }
    if(p.frag){ p.frag.a=(p.frag.a+p.frag.spd)%256; const r=b.sh&&b.sh.rj>0?p.frag.rad*Math.abs(b.sh.rj-35)/35:p.frag.rad; p.x=clamp(b.x+dirX(p.frag.a)*r,40,FW-40); p.y=clamp(b.y+dirY(p.frag.a)*r*0.55+40,60,st.zoneTop-60); continue; }
    if(p.half!==undefined&&d.halves){ const B=b.bodies[p.half]; p.x=B.x+p.ox; p.y=B.y+p.oy; continue; }
    p.x=b.x+(p.ox||0); p.y=b.y+(p.oy||0); }
  for(const p of b.parts){ const ovx=p.vx||0; p.vx=p.x-p.ox0; p.vy=p.y-p.oy0; if(Math.abs(p.vx)>30) p.vx=0; if(Math.abs(p.vy)>30) p.vy=0; p.ax=clamp(p.vx-ovx,-1,1); }
  // cover: the core is immune outside the last phase, and while its cover stands
  const last=b.phase===d.phases.length-1;
  for(const p of b.parts){ if(p.k!=='core'){ p.covered=b.entering>0||b.inv>0||!!p.rejoin; continue; }
    const cv=ph.cover||'none', others=b.parts.some(o=>o!==p&&o.alive&&o.vit&&o.k!=='core'&&(o.half===undefined||o.half===p.half)), shields=b.parts.some(o=>o.alive&&o.k==='shield');
    p.covered=b.entering>0||b.inv>0||!last||(cv==='parts'&&others)||(cv==='shield'&&shields); } }
function attack(st,b,p,atk){ const sh=st.ship, x=p.x, y=p.y+(p.r||10)*0.6; if(sh.dead) return;
  const a0=angOf(sh.x-x,sh.y-y), v=st.stage.H.shotV;
  const fan=(das,kind)=>{ let any=false; for(const da of das){ let a=a0+da; if(kind==='down') a=128+da; if(Math.abs(angDiff(128,a))>70) continue; st.ebul.push({k:'drop',x,y,vx:dirX(a)*v,vy:dirY(a)*v,r:5,t:0}); any=true; } if(any) st.ev.push({e:'eshot',x,y,k:'boss'}); };
  const room=st.stage.H.bulletCap+4-st.ebul.filter(q=>q.k!=='beam').length; if(room<=0&&atk!=='beam') return;
  if(atk==='aim') eFire(st,x,y,'drop',1,true);
  else if(atk==='spread') fan([-14,0,14]);
  else if(atk==='fan') fan([-30,-15,0,15,30],'down');
  else if(atk==='ring'){ for(let i=0;i<8;i++){ const a=16+i*32; st.ebul.push({k:'shard',x,y,vx:dirX(a)*v*0.8,vy:dirY(a)*v*0.8,r:4,t:0}); } st.ev.push({e:'eshot',x,y,k:'ring'}); }
  else if(atk==='drops'){ for(const dx of [-10,10]) st.ebul.push({k:'drop',x:x+dx,y,vx:0,vy:v,r:5,t:0}); }
  else if(atk==='beam'&&!p.bm){ if(st.hazards.length){ p.cd=30; return; } p.bm={st:'tele',t:BEAM_TELE,a:128+clamp(angDiff(128,a0),-28,28)}; st.ev.push({e:'beamWarn',x,y}); } }
// a beam glows (telegraph) for 1 s, then fires for a moment while it sweeps slowly toward the ship
function beamStep(st,b,p,B){ const sh=st.ship;
  if(B.st==='tele'){ if(--B.t<=0){ B.st='fire'; B.t=BEAM_FIRE; st.ev.push({e:'beam',x:p.x,y:p.y}); } return; }
  if(B.st==='fire'){ const want=angOf(sh.x-p.x,sh.y-p.y); B.a=(B.a+clamp(angDiff(B.a,want),-BEAM_SWEEP,BEAM_SWEEP)+256)%256; if(Math.abs(angDiff(128,B.a))>28) B.a=128+Math.sign(angDiff(128,B.a))*28;
    if(--B.t<=0){ B.done=1; B.st='off'; } } }
function launchUnits(st,b,p){ const mine=st.enemies.filter(e=>e.unit&&e.from===b.id).length; if(mine>=b.cap) return;
  const n=Math.min(p.n||1,b.cap-mine);
  for(let i=0;i<n;i++){ const e=mkEnemy(st,p.unit,{unit:1,from:b.id}); st.enemies.push(e); unitDive(st,e,p.x+(i-(n-1)/2)*18,p.y+p.r); if(e.dv) e.dv.delay=i*14; }
  st.ev.push({e:'launch',x:p.x,y:p.y,k:p.unit}); }
// bullets: the front-most part they touch takes the hit; the body absorbs the rest
function bossBulletHit(st,b,bl){ if(b.y<-b.R) return;
  let best=null, by=-1e9;
  for(const p of b.parts){ if(!p.alive||bl.hit.includes(p.id)) continue; const rr=p.r+BUL_R; if((bl.x-p.x)*(bl.x-p.x)+(bl.y-p.y)*(bl.y-p.y)>rr*rr) continue; if(p.y+p.r>by){ by=p.y+p.r; best=p; } }
  if(best){ bl.hit.push(best.id);
    if(best.covered){ best.flash=2; st.ev.push({e:'clank',x:bl.x,y:bl.y}); bl.dead=1; return; }
    volleyHit(st,bl.vid); damagePart(st,b,best,1,bl); if(!bl.lance) bl.dead=1; return; }
  if(bl.lance) return;
  // the body only stops shots with no part above them in their column (so parts inside the body can still be reached)
  for(const B of b.bodies) if((bl.x-B.x)*(bl.x-B.x)+(bl.y-B.y)*(bl.y-B.y)<B.r*B.r){
    if(b.parts.some(p=>p.alive&&Math.abs(p.x-bl.x)<p.r+BUL_R&&p.y<bl.y&&p.y>B.y-B.r)) return;
    bl.dead=1; st.ev.push({e:'absorb',x:bl.x,y:bl.y}); return; } }
function damagePart(st,b,p,n,bl){ if(!p.alive||p.covered) return; p.hp-=n; p.flash=5;
  if(p.hp>0){ st.ev.push({e:'partHit',x:p.x,y:p.y,k:p.k}); return; }
  p.alive=false; p.hp=0; const pts=Math.round((PART_PTS[p.k]||200)*st.cfg.mult/10)*10; st.score+=pts; checkLife(st);
  st.ev.push({e:'partDown',x:p.x,y:p.y,k:p.k,pts,name:p.name||''}); }
function bossBodyHit(st,b){ const sh=st.ship; if(b.entering>0) return;
  for(const B of b.bodies){ const rr=B.r*0.85+SHIP_HR; if((sh.x-B.x)*(sh.x-B.x)+(sh.y-B.y)*(sh.y-B.y)<rr*rr){ shipHit(st,'boss'); return; } }
  for(const p of b.parts){ if(p.alive&&p.k==='frag'&&!p.rejoin){ const rr=p.r*0.8+SHIP_HR; if((sh.x-p.x)*(sh.x-p.x)+(sh.y-p.y)*(sh.y-p.y)<rr*rr){ shipHit(st,'boss'); return; } } }
  const beams=b.parts.filter(p=>p.alive&&p.bm&&p.bm.st==='fire').map(p=>[p.x,p.y,p.bm.a]); if(b.em.bm&&b.em.bm.st==='fire') beams.push([b.x,b.y+b.R*0.45,b.em.bm.a]);
  for(const [x,y,a] of beams){ const hitAt=(px,py,r)=>{ const dx=px-x, dy=py-y, along=dx*dirX(a)+dy*dirY(a); return along>0&&Math.abs(dx*dirY(a)-dy*dirX(a))<BEAM_W+r; };
    if(!sh.dead&&hitAt(sh.x,sh.y,SHIP_HR)) shipHit(st,'beam'); if(st.wing&&st.wing.state==='on'&&hitAt(st.wing.x,st.wing.y,WING_R)) loseWing(st); } }
function bossDefeated(st,b){ const pts=Math.round(3000*st.cfg.mult/10)*10; st.score+=pts; checkLife(st);
  const S=st.stage, par=b.def.par||bossParEstimate(b.def,S.heat), fast=S.bossT<=par*ST_HZ;
  st.stats.bossKills.push(b.def.seeded?'seeded':b.def.id); if(!S.hit) st.stats.bossNoHit.push(b.def.seeded?'seeded':b.def.id); if(fast) st.stats.bossFast.push(b.def.seeded?'seeded':b.def.id); st.stats.bossTicks=S.bossT;
  st.ev.push({e:'bossDown',name:b.name,id:b.def.id,x:b.x,y:b.y,pts,fast});
  for(const e of st.enemies.slice()) killEnemy(st,e,'boss');
  st.boss=null; st.storm=null; st.hazards=[]; }
