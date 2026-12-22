// Every physical value in one place. SI units (metres, seconds). Change a value here and nowhere else.
const TUNE={
  version:1,            // physics version: raise on any change after release
  R:.028575,            // ball radius (2.25 in balls)
  g:9.81,
  slide:.20,            // sliding friction, ball on cloth
  roll:{slow:.014,normal:.010,fast:.007}, // rolling resistance
  spinDown:10,          // side spin lost per second, rad/s
  ballE:.95,            // bounce, ball on ball
  railE:.82,railEv:.02,railMin:.6, // bounce off a cushion, how much it falls per m/s, and its floor
  railMu:.2,            // cushion grip: how strongly side spin bites
  railKeep:.05,         // forward roll left after a cushion (the cushion nose sits above the ball's middle and kills the rest)
  jawE:.8,              // pocket jaws bounce this much less than cushions
  vMin:.2,vMax:9,       // cue ball speed at the softest and hardest shot, m/s
  tip:.5,               // furthest the tip can hit from the ball's centre, in ball radii
  tables:{bar:[.9906,1.9812],nine:[1.27,2.54]},          // 7-foot bar table, 9-foot table: playing surface
  pockets:{generous:[5.3,5.8],standard:[4.9,5.4],tight:[4.5,5.0]}, // corner and side openings, inches
  cornerShelf:.038,sideShelf:.005,cornerHole:.060,sideHole:.042,
  cushion:.045,         // cushion depth
  hz:480
};
