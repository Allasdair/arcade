// node tests/heatcurve.js [stages] [kinds]: lives lost per stage at fixed heats (infinite lives), for tuning src/heat.js
const {load}=require('./lib.js'); const X=load();
const N=+process.argv[2]||6, kinds=(process.argv[3]||'casual,strong').split(','), heats=(process.argv[4]||'10,30,50,70,90,100').split(',').map(Number);
for(const kind of kinds){ const row=[];
  for(const h of heats){ const cfg=Object.assign(X.classicCfg('normal',{}),{heat0:h,rise:0,lives:99,seed:'HC|'+h,fire:kind==='casual'?'on':'hold',_noBoss:1});
    // normal stages only (no Gauntlets or bosses): a campaign-style list
    cfg.mode='campaign'; cfg.stages=Array.from({length:N},()=>({t:'n',heat:h,types:X.ENEMY_IDS.filter(k=>X.TYPE_HEAT[k]<=h)}));
    const st=X.botPlay(cfg,kind,60*60*30,null,1); row.push(`h${h}: ${(st.stats.livesLost/Math.max(1,st.stats.stages)).toFixed(2)}`); }
  console.log(kind.padEnd(7),'lives lost per stage',row.join('  ')); }
