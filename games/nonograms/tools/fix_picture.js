// node tools/fix_picture.js drawing.txt   Checks each picture in a file (format: tools/lib.js) and prints a line-solvable
// version with the fewest cells changed (at most 4%), its difficulty and its par time.
const {readPics,picText,fixPicture,analyse}=require('./lib.js');
if(!process.argv[2]){ console.log('usage: node tools/fix_picture.js drawing.txt'); process.exit(1); }
for(const p of readPics(process.argv[2])){ const f=fixPicture(p.sol,p.R,p.C); if(!f){ console.log(`${p.key}: can't be fixed within 4%, redraw it\n`); continue; }
  const cells=[...p.cells]; for(const i of f.flips){ const ch=cells[i]; cells[i]=ch==='.'?'A':ch>='a'?ch.toUpperCase():ch.toLowerCase(); }
  const a=analyse(f.sol,p.R,p.C); p.rows=p.rows.map((_,r)=>cells.slice(r*p.C,(r+1)*p.C).join(''));
  console.log(`${p.key}: ${f.flips.length?`${f.flips.length} cell(s) changed: ${f.flips.map(i=>`row ${(i/p.C|0)+1} column ${i%p.C+1}`).join(', ')}`:'already solvable'} · ${a.grade} · par ${a.par/60} min\n${picText(p)}`); }
