// ===================== Keystone tuning: every speed, multiplier and drop rate in one place =====================
// The field is 600 × 750 units. The top 44 are the HUD strip, so the ball's ceiling is TOP. Logic runs at 60 ticks a second.
const HZ=60, FW=600, FH=750, TOP=44;
const COLS=12, ROWS=18, BW=48, BH=22, GX=12, GY=66;          // the brick grid
const BR=8;                                                   // ball radius
const PAD_Y=690, PAD_H=14, PAD_MAXV=48, PAD_REACH=16;         // the paddle's line, height, top speed a tick, and how far a Strike jabs
const KEY_V0=4.5, KEY_V1=11.5, KEY_RAMP=9;                    // D-pad and keyboard: speed ramps up over 9 ticks (0.15 s)
const DIFFS={easy:{name:'Easy',v0:370,vmax:540,pad:120,mult:0.8},normal:{name:'Normal',v0:440,vmax:640,pad:96,mult:1},hard:{name:'Hard',v0:510,vmax:720,pad:84,mult:1.3}};
const DIFF_IDS=['easy','normal','hard'];
const SPEED_STEP=0.02, SPEED_EVERY=10;                        // +2% every 10 paddle hits
const PAD_ANG=60, MIN_SIN=0.258819, MIN_COS=0.965926;         // paddle bounce up to 60° either side of straight up; never flatter than 15°
const LAUNCH_T=360, AIM_ANG=48, AIM_PERIOD=200;               // a waiting ball launches itself after 6 s
const LOOP_T=480;                                             // 8 s without a brick or the paddle: the next bounce is turned 4-8°
const HELP_N=5, HELP_T=300, HELP_DEG=36;                      // last-brick help: 5 or fewer left, none hit for 5 s, up to 36° a second
const GIVE_T=1200;                                            // still nothing hit for 20 s: the last bricks crack and fall by themselves
const STRIKE_T=9, STRIKE_CD=72, STRIKE_LATE=4;                // the jab (0.15 s), its cooldown (1.2 s), and the grace just after a bounce
const FALL_STEP=4, FALL_MAX=48;                               // a collapse spreads from the keystone and ends within 0.8 s
const REACH=5;                                                // a keystone holds bricks up to this many steps away (a level can say more)
const COMBO_STEP=0.1, COMBO_MAX=3, FALL_MUL=1.5;
const WALL_SPEED=0.035;                                       // Classic: the ball starts 3.5% faster on each wall
const LIFE_EVERY=20000, LIFE_MAX=5, CLEAR_BONUS=1000, CLEAR_LIFE=250;
const CLEAR_T=100, OVER_T=70;
// hits, points
const KINDS={clay:{hp:1,pts:50},stone:{hp:2,pts:80},key:{hp:3,pts:300},glass:{hp:1,pts:60},powder:{hp:1,pts:60},granite:{hp:3,pts:120},iron:{hp:1,pts:0},
  rail:{hp:2,pts:90},mortar:{hp:2,pts:100},gate:{hp:1,pts:0},core:{hp:10,pts:2000}};
const SYM={c:'clay',s:'stone',g:'glass',p:'powder',n:'granite',i:'iron',r:'rail',m:'mortar'};
const POWDER_T=7, MORTAR_T=720, MORTAR_MAX=4, RAIL_V=1.0;
const DROP_P=0.06, TOK_V=130/60, TOK_R=15, TOK_MAX=2, BALL_MAX=9;
const PUPS={wide:{name:'Wide',w:3},split:{name:'Split',w:3},slow:{name:'Slow',w:2},catch:{name:'Catch',w:2},net:{name:'Net',w:2,held:1},pierce:{name:'Pierce',w:1.5,held:1},cannon:{name:'Cannon',w:2,held:1}};
const CURSES={narrow:{name:'Narrow',w:2.5},fast:{name:'Fast',w:2.5}};
const EFF_T={wide:900,slow:600,catch:900,pierce:360,narrow:600,fast:600};
const NET_Y=738, BOLT_V=13, BOLT_N=12, BOLT_CD=14;
const SINK_T=1800, SINK_LINE=640, SINK_BACK=8;                // the sinking wall drops a row every 30 s; reaching the line costs a ball
const VAULT_EVERY=5, VAULT_T=1800;                            // every 5th Classic wall is a Vault: 30 s, no life at risk
// score multipliers for the Classic modifiers: [value, label, multiplier]
const MODS={lives:{name:'Lives',def:'3',opts:[['3','3',1],['1','1',1.5]]},pups:{name:'Power-ups',def:'on',opts:[['on','On',1],['off','Off',1.2]]},speed:{name:'Ball speed',def:'normal',opts:[['normal','Normal',1],['fast','Fast',1.25]]},
  strike:{name:'Strike',def:'on',opts:[['on','On',1],['off','Off',1.1]]},paddle:{name:'Paddle',def:'normal',opts:[['normal','Normal',1],['narrow','Narrow',1.2]]},
  cursed:{name:'Cursed tokens',def:'off',opts:[['off','Off',1],['on','On',1.15]]},sink:{name:'Sinking wall',def:'off',opts:[['off','Off',1],['on','On',1.3]]}};
const MOD_IDS=Object.keys(MODS);
const FAST_MUL=1.2, NARROW_MUL=0.72;
