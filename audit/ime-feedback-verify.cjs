const assert = require('node:assert/strict');
process.env.BASE ||= 'http://127.0.0.1:8772/index.html';
const {launch,open} = require('./lib.cjs');

async function verify(browser,device) {
  const canvas=device==='2d';
  const p=await open(browser,'?debug=1&unlock=all'+(canvas?'&renderer=2d':''),'#brief/13',
    device==='phone'?{width:390,height:844}:{width:1280,height:720});
  const shot=phase=>p.screenshot({path:'review/ime-feedback-'+phase+'-'+device+'.png'});
  try {
    await p.locator('#flight-start').waitFor({state:'visible'});
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(()=>window.__renderer),canvas?'canvas2d':'webgl');
    await p.evaluate(()=>{
      document.querySelector('#flight-debug').open=false;
      const g=__flightDebug;
      stepFlight(.5);
      for(const e of [...g.enemies]) g.movementAudit.removeEnemy(e);
      Object.assign(g,{capacity:12,unspawned:6,spawnAt:Infinity,combo:3});
      const target=__spawnVariant('weaver');
      target.text='飛船';
      target.readings=['ㄈㄟ','ㄔㄨㄢˊ'];
      stepFlight(1);
      g.movementAudit.setFlightLock(target);
      window.sendIME=(type,data)=>document.querySelector('#flight-input')
        .dispatchEvent(new CompositionEvent('composition'+type,{data,bubbles:true}));
      sendIME('start','');
      const initial=parseFloat(target.tag.style.getPropertyValue('--charge-glow'));
      sendIME('update','ㄈ');
      testFrame(16);
      if(!g.composing || !g.partialMatch || g.combo!==3 ||
         !(parseFloat(target.tag.style.getPropertyValue('--charge-glow'))>initial))
        throw Error('Missing prefix feedback or lost combo');
    });
    assert(await p.isVisible('.charging .ime-sight'));
    assert.equal(await p.innerText('.charging .typed-ch.composing'),'ㄈ');
    if(!canvas) await shot('composing');
    await p.evaluate(()=>{
      sendIME('end','飛');
      testFrame(16);
      // Freeze the short confirmation so slow GPU readbacks capture the same phase.
      for(const a of document.querySelector('.ime-confirm').getAnimations({subtree:true})) {
        a.pause();
        a.currentTime=165;
      }
    });
    assert.equal(await p.locator('.ime-confirm i').count(),12);
    assert.equal(await p.evaluate(()=>__flightDebug.combo),4);
    if(!canvas) await shot('confirm');
    await p.evaluate(()=>{
      document.querySelector('.ime-confirm').remove();
      sendIME('start','');
      sendIME('update','ㄔㄨㄢˊ');
      testFrame(16);
      sendIME('end','傳');
      testFrame(16);
    });
    assert.match(await p.innerText('.wrong-pick .target-compose'),/應為 船.*你選了 傳/);
    if(device!=='phone') await shot('wrong');
    const d=await p.evaluate(()=>{
      __radarAudit.finish();
      return JSON.parse(localStorage.getItem('typing-trainer:clinic:v1'));
    });
    assert.equal(d.sessions.at(-1).mode,'戰役');
    assert.equal(d.ime.船.pickErrors,1);
    assert.equal(d.ime.船.errors,1);
    assert(d.pairs.some(x=>x.expected==='船' && x.actual==='傳' && x.count===1));
    assert.deepEqual(p.logs.filter(x=>/^(error:|PAGEERROR:)/.test(x)),[]);
  } finally {await p.context().close();}
}
(async()=>{
  const browser=await launch();
  try {
    for(const device of ['desktop','phone','2d']) await verify(browser,device);
    console.log('ime-feedback FAIL=0');
  } finally {await browser.close();}
})().catch(e=>{console.error('ime-feedback FAIL=1',e);process.exitCode=1;});
