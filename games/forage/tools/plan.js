// The campaign plan (hand-written): 3 campaigns x 15 levels. tools/grade.js adds each level's three targets from the
// casual bot and writes src/levels.js. Goal kinds: gather (find N words), harvest (reach a score), rush (N words in a
// short time), long (N words of L+ letters), prize (one word of L+ letters, faster each star), basket (N words, an
// invalid word ends the round), full (Full Basket: every common 4+ word of a small untimed grid), gathering (two goals).
// Twists: gold (Golden stones), og (Overgrowth), moss (Mossy tiles). 3+ letters everywhere in the campaign.
const CAMPS=[{id:'m',name:'Meadow',n:4},{id:'w',name:'Woodland',n:5},{id:'x',name:'Wildwood',n:6}];
const PLAN=[
 // Meadow (4x4)
 ['m',1,'Dew Drops',{k:'gather'},4,180,'','Trace words through touching stones. Any word of 3 letters or more goes in your basket.'],
 ['m',2,'Clover Patch',{k:'gather'},4,180,'','Short words add up. Look for endings like -ED, -ER and -S.'],
 ['m',3,'Buttercups',{k:'gather'},4,180,'','Every word you can make counts, plurals too.'],
 ['m',4,'Wild Thyme',{k:'harvest'},4,180,'','Longer words score more: 1 point for 3 letters, 2 for 4, 4 for 5, 6 for 6.'],
 ['m',5,'Bee Line',{k:'rush'},4,90,'','Ninety seconds. Grab the quick ones.'],
 ['m',6,'Daisy Chain',{k:'harvest'},4,180,'','A word outside the everyday list earns a bonus point.'],
 ['m',7,'Golden Hour',{k:'harvest'},4,180,'gold','Three golden stones double the score of any word that passes through them.'],
 ['m',8,'Long Grass',{k:'long',L:4},4,180,'','Only words of 4 letters or more count toward this goal.'],
 ['m',9,'Hedgerow',{k:'long',L:4},4,180,'','Build on short words: CAT, CART, CARTS.'],
 ['m',10,'Seed Pod',{k:'full'},3,0,'','A tiny untimed patch. Find every everyday word of 4 letters or more.'],
 ['m',11,'Four-Leaf Find',{k:'prize',L:5},4,180,'','Find one word of 5 letters or more. The faster, the more stars.'],
 ['m',12,'Bramble Basket',{k:'basket'},4,180,'','Careful: one word that isn\'t in the list ends the round.'],
 ['m',13,'Honey Hunt',{k:'prize',L:6},4,180,'','One word of 6 letters or more. Look for -ING and -ER endings.'],
 ['m',14,'Mossy Stones',{k:'gather'},4,180,'moss','Moss covers some stones. Use a stone next to one to clear it.'],
 ['m',15,'The Gathering',{k:'gathering',parts:[{k:'harvest'},{k:'long',L:4}]},4,210,'','Two goals at once. Each star needs both.'],
 // Woodland (5x5)
 ['w',1,'Acorn Trail',{k:'gather'},5,180,'','A bigger patch with more to find.'],
 ['w',2,'Fern Hollow',{k:'harvest'},5,180,'','Points come quickly from 5- and 6-letter words.'],
 ['w',3,'Bluebell Wood',{k:'gather'},5,180,'','Sweep the edges: words can bend in any direction.'],
 ['w',4,'Squirrel Dash',{k:'rush'},5,90,'','Ninety seconds on a big patch.'],
 ['w',5,'Tall Ferns',{k:'long',L:5},5,180,'','Words of 5 letters or more.'],
 ['w',6,'Hare Run',{k:'rush'},5,90,'','Quick finds again, a little faster.'],
 ['w',7,'Creeping Ivy',{k:'gather'},5,180,'og','Every 30 seconds, three stones you haven\'t used change letter.'],
 ['w',8,'Truffle',{k:'prize',L:6},5,180,'','One word of 6 letters or more, the faster the better.'],
 ['w',9,'Chanterelle',{k:'prize',L:7},5,180,'','One word of 7 letters or more.'],
 ['w',10,'Hazel Knot',{k:'full'},4,0,'','Untimed. Find every everyday word of 4 letters or more.'],
 ['w',11,'Berry Basket',{k:'basket'},5,180,'','One word that isn\'t in the list ends the round.'],
 ['w',12,'Woodsmoke',{k:'harvest'},5,180,'','A bigger score this time.'],
 ['w',13,'Nut Store',{k:'basket'},5,180,'','A fuller basket, still no mistakes.'],
 ['w',14,'Sunbeam Glade',{k:'harvest'},5,180,'gold','Golden stones double a word\'s score.'],
 ['w',15,'The Gathering',{k:'gathering',parts:[{k:'harvest'},{k:'long',L:5}]},5,210,'','Two goals at once. Each star needs both.'],
 // Wildwood (6x6, with some 5x5)
 ['x',1,'Old Oak',{k:'harvest'},5,180,'','The deep woods begin.'],
 ['x',2,'Bracken Deep',{k:'long',L:5},6,240,'','The biggest patch: words of 5 letters or more.'],
 ['x',3,'Wolf Moon',{k:'harvest'},6,240,'','A big score on a big patch.'],
 ['x',4,'Fox Run',{k:'rush'},5,90,'','Ninety seconds.'],
 ['x',5,'Elder Root',{k:'prize',L:7},6,240,'','One word of 7 letters or more.'],
 ['x',6,'Owl Flight',{k:'rush'},6,120,'','Two minutes on the biggest patch.'],
 ['x',7,'Moss Hollow',{k:'gather'},6,240,'moss','Moss covers some stones. Use a stone next to one to clear it.'],
 ['x',8,'Thorn Basket',{k:'basket'},5,180,'','One word that isn\'t in the list ends the round.'],
 ['x',9,'Bark Basket',{k:'basket'},6,240,'','A big basket, no mistakes.'],
 ['x',10,'Tangle Root',{k:'full'},4,0,'','Untimed. Find every everyday word of 4 letters or more.'],
 ['x',11,'Ancient Yew',{k:'harvest'},6,240,'','The biggest score yet.'],
 ['x',12,'Giant Ferns',{k:'long',L:6},6,240,'','Words of 6 letters or more.'],
 ['x',13,'Deep Thicket',{k:'harvest'},6,240,'','Keep the points coming.'],
 ['x',14,'Wild Growth',{k:'harvest'},6,240,'og','Every 30 seconds, three unused stones change letter.'],
 ['x',15,'The Gathering',{k:'gathering',parts:[{k:'harvest'},{k:'long',L:6}]},6,270,'','Two goals at once. Each star needs both.']];
module.exports={CAMPS,PLAN};
