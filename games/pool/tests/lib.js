// loads the pure files the way the page does, tune.js to ai.js, in one scope
const fs=require('fs'),path=require('path');
const src=['tune.js','physics.js','rules.js','ai.js','tasks.js'].map(f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8')).join('\n');
const m={exports:{}};new Function('module',src)(m);
let seed=1;const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647;
module.exports={...m.exports,src,rnd,reseed:s=>seed=s};
