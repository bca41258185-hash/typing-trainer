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
    // t206u/t209u/t211u: the whole sentence is shown once in a single fixed HUD box; no formation ship
    // (including the one under attack) carries a floating word/zhuyin card.
    for(const quality of ['high','2d']){
      const page=await start(browser,quality,true,'ime');
      const checks=await page.evaluate(()=>{
        clearField();
        const e=__spawnBattleship();
        stepFlight(1.6);
        const out=[];
        const shown=t=>!t.hidden && getComputedStyle(t).display!=='none' && t.style.visibility!=='hidden';
        const visibleReserves=()=>[...document.querySelectorAll('#flight-labels .flight-tag.reserve')].filter(shown).map(t=>t.textContent);
        for(let s=0;s<e.squad.parts.length;s++){
          if(s>0){ send(e,e.text.slice(e.progress,e.squad.parts[s-1].end)); stepFlight(.3); }
          const segs=[...e.word.querySelectorAll('.squad-seg')];
          const stage=document.getElementById('flight-stage').getBoundingClientRect(), box=e.tag.getBoundingClientRect();
          out.push({stage:s+1,current:e.squad.current,hud:e.tag.classList.contains('squad-hud'),
            text:segs.map(x=>x.textContent).join(''),full:e.text,
            done:segs.filter(x=>x.classList.contains('seg-done')).length,
            active:segs.map((x,i)=>x.classList.contains('seg-active')?i:-1).filter(i=>i>=0),
            next:segs.filter(x=>x.classList.contains('seg-next')).length,
            currentChar:e.word.querySelectorAll('.ch-current').length,
            hint:e.hint.hidden?'':e.hint.textContent,
            top:Math.round(box.top-stage.top),cx:Math.round((box.left+box.right)/2-stage.left),mid:Math.round(stage.width/2),
            reserve:visibleReserves()});
        }
        return out;
      });
      for(const c of checks){
        assert.equal(c.current,c.stage-1,quality+' stage did not advance');
        assert.ok(c.hud,quality+' sentence box is not the unified HUD');
        assert.equal(c.text,c.full,quality+' HUD does not show the whole sentence: '+c.text);
        assert.equal(c.done,c.current,quality+' done segments mismatch');
        assert.deepEqual(c.active,[c.current],quality+' active segment mismatch');
        assert.equal(c.currentChar,1,quality+' current character not highlighted');
        assert.ok(c.top>=0 && c.top<=12 && Math.abs(c.cx-c.mid)<=3,quality+' HUD not fixed at top centre '+c.top+' '+c.cx+'/'+c.mid);
        assert.deepEqual(c.reserve,[],quality+' formation ships still show word cards: '+c.reserve.join('/'));
      }
      const tops=new Set(checks.map(c=>c.top));
      assert.equal(tops.size,1,quality+' HUD moved between stages');
      console.log('PASS',quality,'single fixed HUD shows whole sentence',checks.map(c=>c.text+' ['+c.hint+']'));
      await finish(page);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
