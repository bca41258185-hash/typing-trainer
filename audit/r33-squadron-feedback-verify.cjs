const assert=require('node:assert/strict');
const {launch}=require('./lib.cjs');
const {start,finish}=require('./r33-test.cjs');
(async()=>{
  const browser=await launch();
  try{
    const off=await start(browser,'2d',false);
    assert.deepEqual(await off.evaluate(()=>{stepFlight(14);clearField();return [!!__spawnBattleship(),__r33.squadron.count]}),[false,0]);
    await finish(off);
    for(const raw of [false,true]){
      const page=await start(browser,'high',true,raw?'raw':'ime');
      const result=await page.evaluate(raw=>{
        clearField();
        const e=__spawnBattleship();
        stepFlight(1.6);
        const snap=__r33.squadron;
        const capacity=__r33.pools;
        const seq=raw?e.codes:Array.from(e.text),sizes=[],stages=[];
        let previous=0,points=0;
        const base=Math.round((500+30*(e.text.length-1))*1.38);
        for (const key of seq){
          const last=__r33;
          const final=g.combo+1===seq.length;
          points+=Math.round((final?base:15)*Math.min(3,1+Math.floor((g.combo+1)/4)*.25));
          send(e,key);
          const curr=__r33;
          const completed=snap.parts.filter(p=>p.end<=e.progress).length;
          if(curr.feedback.shots!==last.feedback.shots+1 || curr.feedback.ripples!==last.feedback.ripples+1 ||
            curr.pools.tracers.active!==last.pools.tracers.active+1)throw Error('Missing feedback '+key);
          if(previous===completed){
            const target=curr.physics.enemies.find(o=>o.text===e.text);
            if(Math.hypot(...target.angVel)<.001 || target.ripples<1)throw Error('No angular impulse/ripple');
          }else{
            sizes.push(curr.pools.debris.active-last.pools.debris.active);
            stages.push(completed);
          }
          if(g.score!==points || g.kills!==Number(final) || g.enemies.includes(e)===final ||
             curr.squadron.flagships!==Number(final) || curr.squadron.destroyed!==Math.min(completed,snap.count-1))
            throw Error('Wrong score, kill or stage '+key);
          previous=completed;
          stepFlight(.065);
        }
        stepFlight(3.4);
        return {snap,stages,text:e.text,sizes,points,shots:__r33.feedback.shots,n:seq.length,capacity,end:__r33.pools};
      },raw);
      const {snap,stages,text,sizes,capacity,end}=result;
      assert.ok(snap.count>=2 && snap.count<=5);
      assert.equal(snap.parts.map(p=>p.text).join(''),text);
      assert.equal(snap.parts.at(-1).role,'旗艦');
      assert.deepEqual(stages,snap.parts.map((_,i)=>i+1));
      assert.ok(sizes.every(n=>n>=8&&n<=16));
      assert.equal(sizes.at(-1),16);
      assert.equal(result.shots,result.n);
      for(const [key,pool] of Object.entries(capacity)){
        assert.equal(end[key].total,pool.total);
        assert.equal(end[key].free,pool.total);
      }
      console.log('PASS',raw?'raw':'IME',text,stages,result.points,result.shots);
      await finish(page);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
