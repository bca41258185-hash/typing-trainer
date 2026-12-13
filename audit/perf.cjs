// Frame-cost benchmark. node audit/perf.cjs [label]
// 1) per-frame wall ms of animateFlight (rAF hijacked, deterministic 1/20s steps) for several missions
// 2) real rAF cadence + CDP script/task time over 8s of live play (idle: no input)
const {launch,open}=require('./lib.cjs');
const label=process.argv[2]||'run';
(async()=>{
 const b=await launch();
 const out={label,missions:{}};
 for(const idx of [3,13,14,18]){
  const p=await open(b,'?unlock=all&debug=1','#brief/'+idx);
  await p.waitForTimeout(400); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  const r=await p.evaluate(()=>{
   const g=__flightDebug; const times=[]; stepFlight(6);
   // ~600 frames of deterministic stepping with perfect-ish typing so more enemies/effects exist
   let objs=0;
   for(let i=0;i<600&&g.phase==='active';i++){
     const t0=performance.now(); testFrame(50); times.push(performance.now()-t0);
     if(i%12===0){const e=g.enemies.filter(e=>e.entry>=1)[0]; if(e&&!g.raw){const ch=e.line?e.line[e.progress]:e.text[e.progress]; if(ch&&!/\s/.test(ch)) __simulateIME({reading:'',text:ch});}}
   }
   times.sort((a,b)=>a-b); const n=times.length;
   return {frames:n,mean:times.reduce((a,b)=>a+b,0)/n,p50:times[n>>1],p95:times[Math.floor(n*.95)],max:times[n-1],dom:document.getElementsByTagName('*').length,enemies:g.enemies.length};
  });
  out.missions[idx]=r; await p.context().close();
 }
 // live cadence
 const p=await open(b,'?unlock=all&debug=1','#brief/13',undefined,{hijack:false});
 await p.waitForTimeout(400); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
 const cdp=await p.context().newCDPSession(p); await cdp.send('Performance.enable');
 const m0=await cdp.send('Performance.getMetrics');
 const live=await p.evaluate(()=>new Promise(res=>{const ts=[];let last=performance.now();const t0=last;function f(n){ts.push(n-last);last=n;if(n-t0<8000)requestAnimationFrame(f);else res(ts)}requestAnimationFrame(f)}));
 const m1=await cdp.send('Performance.getMetrics');
 const get=(m,k)=>m.metrics.find(x=>x.name===k).value;
 live.sort((a,b)=>a-b);
 out.live={frames:live.length,meanMs:live.reduce((a,b)=>a+b,0)/live.length,p95Ms:live[Math.floor(live.length*.95)],
   scriptSec:get(m1,'ScriptDuration')-get(m0,'ScriptDuration'),taskSec:get(m1,'TaskDuration')-get(m0,'TaskDuration'),
   jsHeapMB:get(m1,'JSHeapUsedSize')/1e6};
 console.log(JSON.stringify(out,null,1));
 await b.close();
})();
