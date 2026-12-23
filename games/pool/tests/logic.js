// node tests/logic.js : rules, opponents, levels, Dailies, saves and the Arcade summary. PART=rules|ai|levels|dailies|core runs one part.
const fs=require('fs'),path=require('path'),X=require('./lib.js'),{Physics:P,Rules,AI,Tasks}=X;
const src=['daily_data.js','daily.js','core.js'],G={exports:{}};
new Function('module',X.src+'\n'+['levels.js',...src,'i18n_0_ui.js','i18n_1_game.js'].map(f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8')).join('\n')+';module.exports={LEVELS,dailyCfg,dayStr,dayNum,DAILY_START,DAILY_BALLS,weekdayOf,defSave,loadSave,addXP,levelOf,LVXP,MAXL,rewardsAt,matchRecord,vsOf,rackXP,starsFor,campaignResult,campStars,campOpen,unlocked,totalStars,dailyFor,dailyResult,streakNow,refreshHints,useHint,shareLine,ACH,checkAch,shotAch,COS,COS_KINDS,owned,backupPlain,parseBackup,summary,applyShared,readArcade,I18N_ROWS,CAMPS}')(G);
const C=G.exports,part=n=>!process.env.PART||process.env.PART===n;let ok=0,bad=0;const t=(n,c,x='')=>{c?ok++:bad++;console.log((c?'  ok  ':'FAIL  ')+n+(x!==''?'  ['+x+']':''))};
const tb=P.table('bar'),rnd=Tasks.rng('logic');

if(part('rules')){
// hand-written shots: ev is what the table reports, so every rule is tested alone
const pots=(...n)=>n.map(([a,p=0],i)=>({k:'pot',a,p,t:.5+i*.1,x:0,y:0})),hit=n=>({k:'hit',a:0,b:n,t:.2,v:1}),rail=(...n)=>n.map((a,i)=>({k:'rail',a,t:.6+i*.01,x:0,y:0}));
const lay=ns=>[{n:0,x:.5,y:1.7},...ns.map((n,i)=>({n,x:.08+(i%8)*.11,y:.2+(i>>3)*.2}))];
const go=(m,ns,ev,shot={})=>{const b=lay(ns),r=b.map(o=>({...o,out:ev.some(e=>e.k==='pot'&&e.a===o.n)}));return Rules.apply(m,tb,b,{ev,balls:r,t:3,paths:[]},shot)};
const m8=(o={},opts)=>({...Rules.newMatch({game:'8',opts}),phase:'play',hand:'',...o}),m9=(o={},opts)=>({...Rules.newMatch({game:'9',opts}),phase:'play',hand:'',...o}),all8=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],all9=[1,2,3,4,5,6,7,8,9],gr={groups:['solid','stripe']};
let o;
o=go(m8(),all8,[hit(1),...pots([1])]);t('8: first pot sets the groups and keeps the turn',o.m.groups[0]==='solid'&&o.m.turn===0&&o.notes.includes('groups'));
o=go(m8(),all8,[hit(9),...pots([9],[1])]);t('8: with one of each, the first to drop decides',o.m.groups[0]==='stripe');
o=go(m8(gr),all8,[hit(1),...rail(1)]);t('8: a legal miss passes the turn, no ball in hand',!o.foul&&o.m.turn===1&&o.m.hand==='');
o=go(m8(gr),all8,[hit(1)]);t('8: no cushion after the hit is a foul',o.foul==='norail'&&o.m.hand==='any'&&o.m.turn===1);
o=go(m8(gr),all8,[]);t('8: hitting nothing is a foul',o.foul==='nohit');
o=go(m8(gr),all8,[hit(9),...rail(9)]);t('8: the other group first is a foul',o.foul==='group');
o=go(m8(gr),all8,[hit(8),...rail(8)]);t('8: the 8 first is a foul',o.foul==='eightfirst');
o=go(m8(),all8,[hit(8),...rail(8)]);t('8: on an open table the 8 first is a foul',o.foul==='eightfirst');
o=go(m8(gr),[8,9,10],[hit(9),...rail(9)]);t('8: on the 8, anything else first is a foul',o.foul==='need8');
o=go(m8(gr),all8,[hit(1),...pots([1],[0])]);t('8: potting the cue ball is a foul',o.foul==='scratch'&&o.m.hand==='any'&&o.m.turn===1);
o=go(m8(gr,{line:true}),all8,[hit(1),...pots([0])]);t('8: behind the line if that was chosen',o.m.hand==='line');
o=go(m8(gr),all8,[hit(1),...pots([9])]);t('8: potting only their ball passes the turn, no foul',!o.foul&&o.m.turn===1);
o=go(m8(gr),[8,9],[hit(8),...pots([8,3])],{call:3});t('8: the 8 in the called pocket wins',o.m.winner===0&&o.m.rack.why==='eight');
o=go(m8(gr),[8,9],[hit(8),...pots([8,3])],{call:2});t('8: the 8 in another pocket loses',o.m.winner===1&&o.m.rack.why==='eightpocket');
o=go(m8(gr),[8,9],[hit(8),...pots([8,3],[0])],{call:3});t('8: the 8 with the cue ball loses',o.m.winner===1&&o.m.rack.why==='eightfoul');
o=go(m8(gr),all8,[hit(1),...pots([1],[8])]);t('8: the 8 too early loses',o.m.winner===1&&o.m.rack.why==='eightearly');
o=go(m8(gr,{callAll:true}),all8,[hit(1),...pots([1,2])],{call:4});t('8: call every shot: the wrong pocket passes the turn',o.m.turn===1&&o.notes.includes('uncalled'));
o=go(m8(gr,{callAll:true}),all8,[hit(1),...pots([1,4])],{call:4});t('8: call every shot: the right pocket stays',o.m.turn===0);
o=go(Rules.newMatch({game:'8'}),all8,[hit(1),...pots([8])]);t('8: the 8 on the break is spotted and play goes on',!o.m.rack&&!o.balls.find(b=>b.n===8).out&&o.m.turn===0);
o=go(Rules.newMatch({game:'8'}),all8,[hit(1),...rail(1,2)]);t('8: a weak break gives the other player a choice',o.m.choice&&o.m.choice.kind==='break'&&o.m.choice.by===1);{const c=Rules.choose(o.m,true);t('8: they may rack again and break',c.rerack&&c.m.turn===1&&c.m.phase==='break');const d=Rules.choose(o.m,false);t('8: or play on',!d.rerack&&d.m.turn===1&&!d.m.choice)}
o=go(Rules.newMatch({game:'8'}),all8,[hit(1),...pots([3])]);t('8: a pot on the break keeps the turn, table still open',o.m.turn===0&&!o.m.groups);
o=go(m9(),all9,[hit(1),...pots([5])]);t('9: any ball counts after the lowest is hit',!o.foul&&o.m.turn===0);
o=go(m9(),all9,[hit(2),...pots([5])]);t('9: the wrong ball first is a foul',o.foul==='low'&&o.m.turn===1&&o.m.hand==='any');
o=go(m9(),all9,[hit(1),...pots([9])]);t('9: the 9 by combination wins',o.m.winner===0&&o.m.rack.why==='nine');
o=go(m9(),all9,[hit(2),...pots([9])]);t('9: the 9 on a foul comes back',!o.m.rack&&!o.balls.find(b=>b.n===9).out&&o.notes.includes('spot9'));
o=go(Rules.newMatch({game:'9'}),all9,[hit(1),...pots([9])]);t('9: the 9 on the break wins',o.m.rack.why==='golden');
o=go(Rules.newMatch({game:'9'}),all9,[hit(1),...rail(1,2,3)]);t('9: a weak break is a foul',o.foul==='weak'&&o.m.turn===1);
o=go(m9({fouls:[1,0]}),all9,[hit(2),...rail(2)]);t('9: two fouls in a row warn',o.notes.includes('two'));
o=go(m9({fouls:[2,0]}),all9,[hit(2),...rail(2)]);t('9: three fouls in a row lose the rack',o.m.winner===1&&o.m.rack.why==='three');
o=go(m9({fouls:[2,0]}),all9,[hit(1),...rail(1)]);t('9: a legal shot clears the count',o.m.fouls[0]===0);
o=go(Rules.newMatch({game:'9',opts:{push:true}}),all9,[hit(1),...pots([3])]);t('9: push out offered after the break',o.m.push===true);{const p=go({...o.m},all9,[hit(5)],{push:true});t('9: a push out is no foul and gives a choice',!p.foul&&p.m.choice.kind==='push'&&p.m.choice.by===1);t('9: they play it, or hand it back',Rules.choose(p.m,true).m.turn===1&&Rules.choose(p.m,false).m.turn===0)}
o=go(m8({...gr,safe:19}),all8,[hit(1),...rail(1)]);t('twenty shots without a pot offer a new rack',o.m.choice&&o.m.choice.kind==='stale');
{let m=Rules.newMatch({game:'8',racks:3});m={...m,phase:'play',hand:'',...gr};o=go(m,[8,9],[hit(8),...pots([8,0])],{call:0});t('best of 3 needs two racks',o.m.winner===null&&o.m.score[0]===1);const n=Rules.nextRack(o.m);t('the break alternates',n.turn===1&&n.phase==='break'&&!n.groups)}
{const m=Rules.timeout(m9({fouls:[2,0]}));t('the clock running out is a foul, and the third loses',m.rack&&m.rack.winner===1);t('after a timeout the other player has ball in hand',Rules.timeout(m8(gr)).turn===1&&Rules.timeout(m8(gr)).hand==='any')}
{let c=Rules.newClear(true);o=go(c,[1,2,3],[hit(2),...pots([2])]);t('clearing: a foul costs two shots and the ball comes back',o.m.shots===2&&o.foul==='low'&&!o.balls.find(b=>b.n===2).out);o=go(c,[1],[hit(1),...pots([1])]);t('clearing: the last ball ends it',o.m.winner===0)}
{const r=Rules.rack(Rules.newMatch({game:'9'}),tb,rnd);t('9: 1 in front, 9 in the middle',r.length===10&&r.find(b=>b.n===1).y===Math.max(...r.slice(1).map(b=>b.y))&&Math.abs(r.find(b=>b.n===9).x-tb.W/2)<.001);
 let good=1;for(let i=0;i<200;i++){const q=Rules.rack(Rules.newMatch({game:'8'}),tb,rnd);if(q.length!==16||Math.abs(q.find(b=>b.n===8).x-tb.W/2)>.001)good=0;const back=q.slice(1).sort((a,b)=>a.y-b.y).slice(0,5).sort((a,b)=>a.x-b.x);if(Rules.kind(back[0].n)===Rules.kind(back[4].n))good=0}t('8: 8 in the middle, one of each group in the back corners',good)}
t('behind the line means behind the line',!Rules.canPlace({hand:'line'},tb,lay([1]),.5,1)&&Rules.canPlace({hand:'line'},tb,lay([1]),.3,1.8));
}

if(part('ai')){
// whole racks between every level: always a finish, always a legal placing, never a slice over 12 ms
const sl=[];let racks=0,shots=0,stuck=0,badPlace=0,worst=0,slow=0,t0=Date.now(),fouls=0;const seen={};
for(const g of ['8','9'])for(let lv=0;lv<6;lv++)for(let k=0;k<4;k++){let m=Rules.newMatch({game:g,opts:{callAll:k===1,line:k===2,push:k===3},breaker:k%2}),b=Rules.rack(m,tb,rnd),n=0;
  while(!m.rack&&n++<250){if(m.choice){const c=Rules.choose(m,AI.decide(tb,b,m,lv));m=c.m;if(c.rerack)b=Rules.rack(m,tb,rnd);continue}
    const gen=AI.think({tb,balls:b,m,level:lv,rnd});let r,a=performance.now(),total=0;do{const s=performance.now();r=gen.next();const d=performance.now()-s;total+=d;sl.push(d)}while(!r.done);slow=Math.max(slow,total);r=r.value;
    if(m.hand){if(!Rules.canPlace(m,tb,b,r.x,r.y))badPlace++;b=b.map(o=>o.n?o:{n:0,x:r.x,y:r.y})}
    const s=AI.err(r.shot,AI.LEVELS[lv],rnd);s.call=r.shot.call;const o=Rules.apply(m,tb,b,P.simulate(tb,b,s,{paths:false}),s);shots++;if(o.foul){fouls++;seen[o.foul]=1}m=o.m;b=o.balls;
    if(b[0].out){let y=tb.headY;while(!P.free(tb,b,tb.W/2,y,0))y+=.01;b[0]={n:0,x:tb.W/2,y,out:false}}}
  racks++;if(!m.rack)stuck++}
t(`${racks} racks at every strength all finish`,!stuck,`${shots} shots, ${fouls} fouls: ${Object.keys(seen)}`);t('the cue ball is always placed where it is allowed',!badPlace);sl.sort((a,b)=>b-a);worst=sl[sl.length/1000|0];t('999 of 1,000 slices of thinking are short',worst<12,worst.toFixed(1)+' ms');t('a whole shot is worked out in time',slow<4000,Math.round(slow)+' ms at most');
{const m={...Rules.newMatch({game:'9'}),phase:'play',hand:''},b=[{n:0,x:.5,y:1.5},{n:1,x:.3,y:.5},{n:9,x:.6,y:.3}],ctl={},g=AI.think({tb,balls:b,m,level:5,rnd,ctl});for(let i=0;i<6;i++)g.next();ctl.stop=true;let k=0,r;do{r=g.next();k++}while(!r.done&&k<500);t('stopping early still gives a shot',r.done&&r.value.shot.p>0,k+' more steps')}
{const b=[{n:0,x:.68,y:1.2},{n:1,x:.25,y:.5}],m={...Rules.newMatch({game:'9'}),phase:'play',hand:''};let n=0;for(let i=0;i<20;i++){const r=AI.all(AI.think({tb,balls:b,m,level:5,rnd,sure:true})),q=P.simulate(tb,b,r.shot,{paths:false});if(q.balls[1].out&&!q.balls[0].out)n++}t('hints pot a plain ball',n>=19,n+'/20')}
}

if(part('levels')){
let bads=[],k=0;for(const L of C.LEVELS){const lim=L.pmax||1000;if(L.kind==='set')for(const s of L.stages){const b=Tasks.toBalls(s.l),sh={a:s.sol[0],p:s.sol[1],x:s.sol[2],y:s.sol[3]};k++;if(!Tasks.check(s.goal,tb,b,P.simulate(tb,b,sh,{paths:false}))||sh.p>lim)bads.push(L.id);if(L.nospin&&(sh.x||sh.y))bads.push(L.id+' spin')}
  if(L.kind!=='match'){const b=Tasks.toBalls(L.kind==='set'?L.stages[0].l:L.l);if(!b.every(o=>P.free(tb,b,o.x,o.y,o.n)))bads.push(L.id+' overlap');if(!(L.par>=1))bads.push(L.id+' par')}}
t(`every stored solution works (${k} shots)`,!bads.length,bads.join(' '));t('45 levels, 15 each, last ones are matches',C.LEVELS.length===45&&[0,1,2].every(c=>C.LEVELS.filter(L=>L.camp===c).length===15&&C.LEVELS.find(L=>L.camp===c&&L.n===15).kind==='match'));
// a run-out: the strongest player clears it within the target
const {clear}=require('../tools/solve.js');for(const L of C.LEVELS.filter(L=>L.kind==='clear')){const T=P.table('bar',L.tight?'tight':'standard'),lim={};if(L.pmax)lim.p=L.pmax;if(L.nospin)lim.spin=false;let best=99;for(let i=0;i<(L.strict?40:8)&&best>L.par;i++)best=Math.min(best,clear(T,L.l,L.order,5,rnd,lim)||99);t(`${L.id} ${L.name} can be cleared in ${L.par}`,best<=L.par,best)}
}

if(part('dailies')){
const n0=C.dayNum(C.DAILY_START);let bads=[],trick=0,seen=new Set();for(let i=-7;i<728*2+7;i++){const d=C.dayStr(n0+i),c=C.dailyCfg(d),b=Tasks.toBalls(c.l),wd=C.weekdayOf(d);if(!b.every(o=>P.free(tb,b,o.x,o.y,o.n)))bads.push(d+' overlap');if(!(c.par>=1&&c.par<40))bads.push(d+' par');
  if(wd===3){trick++;const s=c.sol;if(c.kind!=='set'||!Tasks.check(c.goal,tb,b,P.simulate(tb,b,{a:s[0],p:s[1],x:s[2],y:s[3]},{paths:false})))bads.push(d+' trick')}else if(c.kind!=='clear'||b.length!==C.DAILY_BALLS[wd]+1||c.par<b.length-1)bads.push(d+' balls');seen.add(JSON.stringify(c.l))}
t(`1,470 days: balls fit, targets make sense, all ${trick} trick shots work, mirrored ones too`,!bads.length,bads.slice(0,6).join(' '));t('no two of four years are the same',seen.size===728*2,seen.size);t('the same day gives the same table',JSON.stringify(C.dailyCfg('2027-02-03'))===JSON.stringify(C.dailyCfg('2027-02-03')));
const {clear}=require('../tools/solve.js');let miss=[];for(let i=0;i<728;i+=31){const d=C.dayStr(n0+i),c=C.dailyCfg(d);if(c.kind!=='clear')continue;let best=99;for(let k=0;k<8&&best>c.par;k++)best=Math.min(best,clear(tb,c.l,c.order,5,rnd)||99);if(best>c.par)miss.push(d)}t('a sample of Dailies is cleared within the target',!miss.length,miss.join(' '))
}

if(part('core')){
let S=C.defSave(false);t('a new save reads back the same',JSON.stringify(C.loadSave(JSON.stringify(S)))===JSON.stringify(S));t('broken or old saves still load',C.loadSave('{oops').xp===0&&C.loadSave('{"xp":60,"look":{"cloth":"blue"}}').look.frame==='walnut');
const a=C.addXP(S,60);t('60 XP is level 2, with rewards and a hint',a.after===2&&a.rewards.length>0&&S.hints===6);t('every level has a reward',[2,3,4,5,6,7,8,9,10].every(l=>C.rewardsAt(l).length));
S.hints=1;C.refreshHints(S,'2027-01-01');t('hints refill to 5 a day',S.hints===5);S.hints=9;C.refreshHints(S,'2027-01-02');t('extra hints are kept',S.hints===9);
t('stars: win, second, no hints',''+C.starsFor(true,false,true)==='1,0,0'&&''+C.starsFor(true,true,false)==='1,1,1'&&''+C.starsFor(false,true,false)==='0,0,0');
C.matchRecord(S,'8',2,true);C.matchRecord(S,'8',2,true);C.matchRecord(S,'8',2,false);t('records count wins, losses and streaks',C.vsOf(S,'8',2).w===2&&C.vsOf(S,'8',2).p===3&&C.vsOf(S,'8',2).best===2&&C.vsOf(S,'8',2).cur===0);t('rack XP: three racks at most, half with a hint',C.rackXP(5,3,false)===32&&C.rackXP(5,4,false)===0&&C.rackXP(5,1,true)===16);
t('later campaigns start locked',!C.campOpen(S,1)&&C.unlocked(S,C.LEVELS[0])&&!C.unlocked(S,C.LEVELS[1]));for(const L of C.LEVELS)C.campaignResult(S,L,true,[1,1,1],5);t('all campaigns finished: 135 stars and every star reward',C.totalStars(S)===135&&C.campOpen(S,2)&&C.COS.room.every(i=>!i.stars||C.owned(S,i)));
const r2=C.campaignResult(S,C.LEVELS[0],true,[1,1,1],5);t('stars pay XP only once',r2.xp===0);
const d=C.dailyResult(S,'2026-12-24',true,5,[1,1,1],false,'2026-12-24');t('a Daily counts once, with a bonus on the day',d.xp===40&&C.dailyResult(S,'2026-12-24',true,5,[1,1,1],false,'2026-12-24')===null);C.dailyResult(S,'2026-12-25',true,5,[1,0,1],false,'2026-12-25');t('days in a row make a streak',S.dstreak.cur===2&&C.streakNow(S,'2026-12-28')===0);
t('the share line has no spoilers',/^Pool Daily · Fri 25 Dec · 5 balls in 6 shots · ★★☆$/.test(C.shareLine('2026-12-25',2,6,true,false)),C.shareLine('2026-12-25',2,6,true,false));
S.tot.pots=100;const got=C.checkAch(S,{opp:0,spotless:true});t('achievements are given once',got.includes('p100')&&got.includes('opp0')&&!C.checkAch(S,{opp:0}).length);
t('a backup restores',C.parseBackup('hello '+C.backupPlain(S)).xp===S.xp&&C.parseBackup('POOL1.zzz')===null&&C.parseBackup('FROTH1.abc')===null);
const s=C.summary(S);t('the Arcade summary has what the Arcade reads',s.v===1&&s.game==='pool'&&s.ach.length===35&&s.ach.every(x=>x.length===3)&&s.hi.length===3);t('shared settings apply without being saved',C.applyShared(S,{set:{lefty:true,lang:'de'},name:'Ann'}).lefty===true&&S.lefty===false);
const cos=C.COS_KINDS.flatMap(([k])=>C.COS[k]);t('every reward from an achievement exists',cos.filter(c=>c.req).every(c=>C.ACH.some(a=>a.id===c.req&&a.reward)));
const n=x=>(x.match(/\{\d\}/g)||[]).sort().join(),seen=new Set();let e=[];for(const r of C.I18N_ROWS){if(r.length!==5||r.some(v=>!v)||r.some(v=>n(v)!==n(r[0]))||seen.has(r[0]))e.push(r[0]);seen.add(r[0])}t(`${seen.size} translated lines are complete`,!e.length,e.join(' | '));
}
console.log(`\n${ok} passed, ${bad} failed`);process.exit(bad?1:0);
