// ===================== Why a play is best =====================
// Only facts counted on the position itself: hits, points made, rolls that hit you, checkers off, back checkers away,
// the race. Returns [template, …values] rows; the page translates the template and fills in the values.
const longestWall=(p,s)=>{ let b=0,r=0; for(let i=0;i<24;i++){ if(p[s*25+i]>=2){ if(++r>b) b=r; } else r=0; } return b; };
const homeMade=(p,s)=>{ let n=0; for(let i=0;i<6;i++) if(p[s*25+i]>=2) n++; return n; };
const backMen=(p,s)=>{ let n=0; for(let i=18;i<25;i++) n+=p[s*25+i]; return n; };
const blotsOf=(p,s)=>{ let n=0; for(let i=0;i<24;i++) if(p[s*25+i]===1) n++; return n; };
const enterRolls=(p,s)=>{ let k=0; for(let x=1;x<=6;x++) if(p[25-s*25+x-1]>=2) k++; return 36-k*k; }; // rolls that bring at least one checker in
// how many of the 36 rolls hit, by listing every legal play. hitRolls() is the quick count the networks use: it can count
// a hit that the both-dice rule forbids, which is rare, but what the player reads has to be exact.
function shotsExact(p,s,list){ let n=0; for(let a=1;a<7;a++) for(let c=1;c<=a;c++) if(genPlays(p,s,a,c).some(x=>x.m.some(q=>q[2]))){ n+=a===c?1:2; if(list) list.push([a,c]); } return n; }
function playFacts(b,s,x){ const q=x.p, o=1-s, f={hits:0,made:[],shots:shotsExact(q,o),off:borneOff(q,s)-borneOff(b,s),away:backMen(b,s)-backMen(q,s),wall:longestWall(q,s),wallB:longestWall(b,s),home:homeMade(q,s),lead:pips(q,o)-pips(q,s),blots:blotsOf(q,s),contact:inContact(q),race:inContact(b)&&!inContact(q),enter:b[s*25+BAR]-q[s*25+BAR],bar:q[o*25+BAR],inRolls:enterRolls(q,o),spread:0};
  f.hits=q[o*25+BAR]-b[o*25+BAR]; for(let i=0;i<24;i++){ if(q[s*25+i]>=2&&b[s*25+i]<2) f.made.push(i+1); if(i<6&&!q[s*25+i]) f.spread++; } f.gaps=f.spread; return f; }
// x: the best play; y: the play it's compared with (the player's own, or the next best), may be null
function explainPlay(b,s,x,y){ const f=playFacts(b,s,x), g=y?playFacts(b,s,y):null, out=[], T=playText;
  if(f.hits>1) out.push(['It hits two checkers, so both have to come in from the bar before anything else moves.']); else if(f.hits===1) out.push(['It hits, so they lose {0} pips and have to come in from the bar first.',pips(x.p,1-s)-pips(b,1-s)]);
  if(f.off>1) out.push(['It takes {0} checkers off.',f.off]); else if(f.off===1) out.push(['It takes a checker off.']);
  const m=f.made.filter(i=>i>2); if(m.length>1) out.push(['It makes two points: your {0}-point and your {1}-point.',m[m.length-1],m[0]]); else if(m.length===1) out.push(m[0]>18?['It makes a safe point in their home, your {0}-point.',m[0]]:['It makes your {0}-point, where they can no longer land.',m[0]]);
  if(f.wall>f.wallB&&f.wall>=4) out.push(['That gives you a wall of {0} points in a row.',f.wall]);
  if(f.away>0&&f.race) out.push(['It gets your last back checker past them, so now it is a pure race.']); else if(f.away>0) out.push(['It gets a back checker out of their home.']); else if(f.race) out.push(['It breaks contact, so nothing can be hit any more.']);
  if(f.hits&&f.home>=3) out.push(['With {0} points closed in your home, only {1} of 36 rolls bring them in.',f.home,f.inRolls]);
  if(f.contact){ if(!f.shots) out.push([f.blots?'No roll can hit you afterwards.':'It leaves no checker alone, so nothing can be hit.']);
    else if(g&&g.shots>=f.shots+2) out.push(['It leaves {0} of 36 rolls that hit you; {1} leaves {2}.',f.shots,T(y.m),g.shots]); else out.push(['It leaves {0} of 36 rolls that hit you.',f.shots]);
    if(g&&f.shots>g.shots+2) out.push(['That is more risk than {0} ({1} rolls), and the gain is worth it.',T(y.m),g.shots]); }
  if(g){ if(!f.off&&g.off) out.push(['Taking a checker off can wait: {0} would leave a worse position.',T(y.m)]); if(g.off&&f.off<g.off&&f.off) out.push(['{0} takes more off now, but leaves a worse position.',T(y.m)]); if(!f.contact&&!f.off&&!f.race&&f.spread<g.spread) out.push(['It fills a gap, so fewer later rolls are wasted.']); }
  if(!f.contact&&!f.race&&out.length<2){ if(f.lead>0) out.push(['You are {0} pips ahead in the race.',f.lead]); else if(f.lead<0) out.push(['You are {0} pips behind in the race.',-f.lead]); }
  if(f.contact&&f.lead>=20&&out.length<3) out.push(['You are {0} pips ahead, so getting home safely is the plan.',f.lead]); else if(f.contact&&f.lead<=-20&&out.length<3) out.push(['You are {0} pips behind, so you want to hit or block, not race.',-f.lead]);
  return out.slice(0,4); }
// what a wrong play gave away, against the best one
function wrongPlay(b,s,mine,best){ const f=playFacts(b,s,mine), g=playFacts(b,s,best); if(f.contact&&f.shots>=g.shots+2) return ['This leaves {0} rolls that hit you; the best play leaves {1}.',f.shots,g.shots];
  if(g.hits>f.hits) return ['There is a better play: look for a hit.']; if(g.made.filter(i=>i>2).length>f.made.filter(i=>i>2).length) return ['There is a better play: look for a point you can make.'];
  if(g.off>f.off) return ['There is a better play: you can take more checkers off.']; if(g.away>f.away) return ['There is a better play: think about your back checkers.']; if(f.contact&&g.shots>f.shots) return ['Too careful: a little more risk pays off here.']; return ['Not the best play. Try again.']; }
// cube puzzles: q {act:'D','W' (roll on), 'T','P'}, y the winning chances of the side that rolls
function explainCube(act,y){ const w=Math.round(y[0]*100), g=Math.round(y[1]*100), out=[];
  if(act==='D') out.push(['You win about {0}% of games from here, so make them count double.',w],[y[0]<.8?'They can still take it: they win about {0}%.':'Most players would drop: they win only about {0}%.',100-w]);
  else if(act==='W') out.push(['You win about {0}% of games from here.',w],y[0]>.78?['That is so strong that playing on for a gammon ({0}%) is worth more than one point now.',g]:['That is not enough yet: they would get the cube, and with it the last word.']);
  else if(act==='T') out.push(['You win about {0}% of games from here. Dropping costs a point for sure.',100-w],['As a rule, take with 25% or more, unless you lose many gammons.']);
  else out.push(['You win only about {0}% of games from here.',100-w],g>=25?['And {0}% of games would end in a gammon, which costs four points with the cube at 2.',g]:['Below about 22 to 25%, losing one point now is cheaper than playing on for two.']);
  return out; }
