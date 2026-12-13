const assert=require('node:assert/strict');
const {launch,open}=require('./lib.cjs');
const {start,finish}=require('./r33-test.cjs');
const norm=v=>Math.hypot(...v);
(async()=>{
  const b=await launch();
  try {
    const normal=await open(b,'','#endless');
    assert.equal(await normal.evaluate(()=>('__r33' in window)),false);
    await finish(normal);
    for(const mode of ['2d','low','high']){
      const p=await start(b,mode,false);
      const info=await p.evaluate(()=>{stepFlight(.15);return [__r33.post,__r33.stats(),g.phase,__r33.physics]});
      const [post,stats,phase,state]=info;
      assert.equal(phase,'active');
      assert.equal(post.enabled,mode==='high');
      if(mode!=='2d')assert.equal(stats.atlas,mode==='low'?256:1024);
      if(mode!=='high'){await finish(p);continue}
      assert.ok(post.bloomLevels>=2);
      assert.match(post.hdrType,/^(HalfFloatType|UnsignedByteType)$/);
      assert.equal(state.fixedDt,1/120);
      assert.equal(state.substeps,6);
      const data=await p.evaluate(()=>{
        stepFlight(1.5);
        const e=g.enemies[0];
        const before=__r33.physics.player;
        send(e,e.text[0]);
        const impact=__r33.physics;
        send(e,e.text.slice(e.progress));
        const debris=__r33.pools.debris;
        stepFlight(3.1);
        return {before,impact,debris,after:__r33.physics.player,pools:__r33.pools};
      });
      assert.ok(data.impact.player.vel[2]>data.before.vel[2]+.5);
      assert.ok(norm(data.impact.player.angVel)>.05 && norm(data.impact.enemies[0].angVel)>.05);
      assert.ok(norm(data.after.angVel)<.01 && norm(data.after.vel)<.01);
      assert.ok(data.debris.active>=8 && data.debris.active<=16);
      assert.equal(data.pools.debris.free,data.debris.total);
      const samples=await p.evaluate(()=>{
        const samples=[],start=g.kills;
        for(let i=0;i<60;i++){
          clearField();
          const e=a.addEnemy('星河',0,0,32,i%2?'elite':'foe',0);
          e.impactAt=a.scheduleImpact(e,.5); e.approachDuration=e.impactAt-g.time; e.approachProgress=0; e.entry=1;
          stepFlight(.05);
          if(!Number.isFinite(e.screen?.x)) throw Error("Missing projected hull");
          send(e,e.text);
          stepFlight(.1);
          if(__renderer!=='webgl'||g.kills!==start+i+1)throw Error('kill failed '+i);
          if(i%10===9)samples.push({pools:__r33.pools,...__r33.stats().memory});
        }
        stepFlight(3.2);
        samples.push({pools:__r33.pools,...__r33.stats().memory});
        return samples;
      });
      console.table(samples.map(({pools,...m})=>({...m,active:pools.debris.active})));
      for(const [name,pool] of Object.entries(data.pools)){
        for(const sample of samples){
          const s=sample.pools[name];
          assert.equal(s.total,pool.total);
          assert.equal(s.active+s.free,s.total);
        }
        assert.equal(samples.at(-1).pools[name].free,pool.total,name);
      }
      for(const key of ['geometries','textures']){
        assert.ok(samples[0][key]>0);
        assert.equal(new Set(samples.slice(2,6).map(s=>s[key])).size,1);
      }
      await p.setViewportSize({width:850,height:528});
      await p.waitForTimeout(150);
      assert.equal(await p.evaluate(()=>{stepFlight(.1);return __r33.stats().memory.textures}),samples.at(-1).textures);
      await finish(p);
    }
    console.log('PASS R33 rendering, physics, 60 kills, resize, cleanup and offline');
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
