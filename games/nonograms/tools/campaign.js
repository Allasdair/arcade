// The 45 campaign levels by hand: [picture key, twist]. Level 10 of each campaign is a technique puzzle: a part-solved
// picture, cut by tools/build_levels.js where the next step needs that technique.
// twists: noauto (no auto-cross), nogrey (finished clues don't fade), limit (3 mistakes allowed), nocheck (mistakes aren't shown)
module.exports=[
 ['goblet-5x5'],['house-5x5'],['strawberry-10x10'],['shape-heart-9x9'],['palm-tree-10x10'],['flag-in-hole-10x10'],['mushroom-10x10','noauto'],['shape-diamond-9x9'],['cat-face-10x10'],
 {tech:'overlap',size:'10x10'},['teddy-bear-10x10'],['shape-cross-10x10'],['house-10x10'],['lady-beetle-10x10','limit'],['whale-10x10'],
 ['cactus-10x15'],['soft-ice-cream-10x15'],['vertical-traffic-light-10x15'],['shape-ring-13x13'],['mushroom-15x15'],['fox-15x15'],['bus-15x15','nogrey'],['shape-hourglass-13x15'],['rhinoceros-15x15'],
 {tech:'edge',size:'15x15'},['snail-15x15'],['shape-islands-15x13'],['crown-15x15'],['umbrella-15x15','nocheck'],['dragon-face-15x15'],
 ['raccoon-15x15'],['backpack-15x20'],['christmas-tree-15x20'],['shape-swiss-15x15'],['giraffe-15x20'],['cityscape-20x20'],['tiger-20x20','limit'],['shape-heart-19x17'],['bathtub-20x20'],
 {tech:'compare',size:'15x20'},['flamingo-20x20'],['shape-ring-19x19'],['dragon-20x20'],['ferris-wheel-20x20','noauto'],['masterpiece-20x20']];
