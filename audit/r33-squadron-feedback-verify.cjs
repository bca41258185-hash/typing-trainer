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
    // t212u: inside the single fixed HUD the player must see what they typed ("你打的") and the
    // live IME composition (zhuyin / candidate) while choosing characters.
    for(const quality of ['high','2d']){
      const page=await start(browser,quality,true,'ime');
      const res=await page.evaluate(()=>{
        clearField();
        const e=__spawnBattleship();
        stepFlight(1.6);
        a.setFlightLock(e); stepFlight(.3);
        const input=document.querySelector('#flight-input');
        const vis=el=>{ if(!el) return false; const cs=getComputedStyle(el); const r=el.getBoundingClientRect();
          for(let n=el;n&&n!==document.body;n=n.parentElement){const c=getComputedStyle(n); if(c.display==='none'||c.visibility==='hidden'||Number(c.opacity)===0) return false;}
          return cs.display!=='none' && r.width>0 && r.height>0; };
        const inside=(outer,inner)=>inner.left>=outer.left-1&&inner.right<=outer.right+1&&inner.top>=outer.top-1&&inner.bottom<=outer.bottom+1;
        const snap=()=>{
          const typing=e.typing, row=typing.querySelector('.typed-input-row');
          const box=e.tag.getBoundingClientRect(), stage=document.getElementById('flight-stage').getBoundingClientRect();
          const ir=input.getBoundingClientRect();
          const cells=row?[...row.querySelectorAll('.typed-ch')]:[];
          return {typingVisible:vis(typing),rowVisible:vis(row),
            label:row?.querySelector('.typed-k')?.textContent||'',
            typed:cells.map(c=>c.textContent).join(''),
            ok:cells.filter(c=>c.classList.contains('ok')).map(c=>c.textContent).join(''),
            composing:cells.filter(c=>c.classList.contains('composing')).map(c=>c.textContent).join(''),
            wrong:cells.filter(c=>c.matches('.wrong,.homophone')).map(c=>c.textContent).join(''),
            rowInHud:row?inside(box,row.getBoundingClientRect()):false,
            inputOverRow:row?(Math.abs(ir.top-row.getBoundingClientRect().top)<=2&&Math.abs(ir.left-row.getBoundingClientRect().left)<=2):false,
            inputInStage:ir.top>=stage.top&&ir.bottom<=stage.bottom&&ir.left>=stage.left&&ir.right<=stage.right,
            goalVisible:vis(typing.querySelector('.typed-goal-row'))};
        };
        const out={};
        send(e,e.text.slice(0,3)); stepFlight(.2);
        out.typed=snap(); out.typed.expected=e.text.slice(0,3);
        const compose=(type,data)=>input.dispatchEvent(new CompositionEvent(type,{data,bubbles:true}));
        compose('compositionstart','');
        compose('compositionupdate','ㄇ');
        compose('compositionupdate','ㄇㄚ');
        compose('compositionupdate','ㄇㄚˊ');
        stepFlight(.05);
        out.zhuyin=snap();
        compose('compositionupdate','麻');
        stepFlight(.05);
        out.candidate=snap();
        compose('compositionupdate','');
        compose('compositionend','');
        stepFlight(.1);
        return out;
      });
      for(const [k,c] of Object.entries(res)){
        assert.ok(c.typingVisible&&c.rowVisible,quality+' '+k+': 你打的 row not visible in HUD '+JSON.stringify(c));
        assert.equal(c.label,'你打的',quality+' '+k+': missing 你打的 label');
        assert.ok(c.rowInHud,quality+' '+k+': input row outside the HUD box');
        assert.ok(!c.goalVisible,quality+' '+k+': duplicate 目標 row visible');
        assert.ok(c.inputInStage,quality+' '+k+': IME input outside the stage');
      }
      assert.ok(res.typed.ok.length>0 && res.typed.expected.endsWith(res.typed.ok),quality+' typed characters not shown: '+JSON.stringify(res.typed));
      assert.ok(res.zhuyin.composing.includes('ㄇㄚˊ'),quality+' zhuyin composition not shown: '+JSON.stringify(res.zhuyin));
      assert.ok(res.candidate.composing.includes('麻'),quality+' candidate character not shown: '+JSON.stringify(res.candidate));
      assert.ok(res.zhuyin.inputOverRow||res.candidate.inputOverRow,quality+' IME input not anchored on the visible input row '+JSON.stringify(res.zhuyin));
      console.log('PASS',quality,'HUD shows typed text and IME composition',JSON.stringify({typed:res.typed.typed,zhuyin:res.zhuyin.composing,candidate:res.candidate.composing,inputOverRow:res.zhuyin.inputOverRow}));
      await finish(page);
    }
    // t219u: the "你打的" mirror row must sit directly under the target sentence, and each typed
    // glyph must be in the column of its goal character (old 目標/你打的 comparison look).
    for(const [quality,phone] of [['high',false],['2d',false],['high',true]]){
      const page=await start(browser,quality,true,'ime');
      const tag=quality+(phone?' phone':'');
      if(phone){ await page.setViewportSize({width:390,height:844}); await page.waitForTimeout(400); }
      const res=await page.evaluate(()=>{
        clearField();
        const e=__spawnBattleship();
        stepFlight(1.6);
        a.setFlightLock(e); stepFlight(.3);
        send(e,e.text.slice(0,7)); stepFlight(.2);
        const input=document.querySelector('#flight-input');
        const compose=(type,data)=>input.dispatchEvent(new CompositionEvent(type,{data,bubbles:true}));
        compose('compositionstart','');
        compose('compositionupdate','ㄇ');
        compose('compositionupdate','ㄇㄚ');
        compose('compositionupdate','ㄇㄚˊ');
        stepFlight(.05);
        const row=e.typing.querySelector('.typed-input-row');
        const strong=e.word.getBoundingClientRect(), rr=row.getBoundingClientRect();
        const goals=[...e.word.querySelectorAll('.squad-ch')];
        const cells=[...row.querySelectorAll('.squad-ch')];
        const cx=r=>(r.left+r.right)/2, cy=r=>(r.top+r.bottom)/2;
        const offsets=cells.map((c,i)=>{
          const g=goals[i].getBoundingClientRect(), b=c.getBoundingClientRect();
          return {dx:+Math.abs(cx(b)-cx(g)).toFixed(2), dy:+(cy(b)-cy(g)).toFixed(1), sameLine:Math.abs(cy(b)-cy(g))<2};
        });
        const comp=row.querySelector('.mir-typed.composing');
        const cr=comp&&comp.getBoundingClientRect();
        const stage=document.getElementById('flight-stage').getBoundingClientRect();
        const ir=input.getBoundingClientRect();
        return {gap:+(rr.top-strong.bottom).toFixed(1), n:cells.length, goals:goals.length,
          maxDx:Math.max(...offsets.map(o=>o.dx)), lines:[...new Set(goals.map(g=>Math.round(g.getBoundingClientRect().top)))].length,
          mirrorLines:[...new Set(cells.map(c=>Math.round(c.getBoundingClientRect().top)))].length,
          fontGoal:parseFloat(getComputedStyle(e.word).fontSize), fontRow:parseFloat(getComputedStyle(row).fontSize),
          composing:comp?comp.textContent:'', composingVisible:!!cr&&cr.width>0&&getComputedStyle(comp).visibility!=='hidden',
          inputTopDelta:+Math.abs(ir.top-rr.top).toFixed(1),
          rowInStage:rr.left>=stage.left-1&&rr.right<=stage.right+1&&rr.bottom<=stage.bottom+1,
          label:row.querySelector('.typed-k')?.textContent||''};
      });
      assert.equal(res.n,res.goals,tag+' mirror row does not have one cell per goal character');
      assert.ok(res.gap>=0 && res.gap<=10,tag+' input row too far below the target sentence: '+res.gap+'px');
      assert.ok(res.maxDx<=3,tag+' typed characters not aligned under goal characters: max dx '+res.maxDx);
      assert.equal(res.mirrorLines,res.lines,tag+' mirror row wraps differently from the sentence');
      assert.ok(Math.abs(res.fontGoal-res.fontRow)<=1,tag+' font size differs '+res.fontGoal+' vs '+res.fontRow);
      assert.ok(res.composing.includes('ㄇㄚˊ')&&res.composingVisible,tag+' zhuyin composition not visible in mirror row');
      assert.ok(res.inputTopDelta<=2,tag+' IME input not on the input row');
      assert.ok(res.rowInStage,tag+' input row outside the stage');
      assert.equal(res.label,'你打的',tag+' missing 你打的 label');
      console.log('PASS',tag,'你打的 mirror row hugs and aligns with the target sentence',JSON.stringify(res));
      await finish(page);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
