const assert = require('node:assert/strict');
process.env.BASE ||= 'http://127.0.0.1:8772/index.html';
const {launch,open} = require('./lib.cjs');
const desktop={width:1440,height:940}, phone={width:390,height:844};
const click=(p,id)=>p.click('[data-clinic="'+id+'"]');
const state=p=>p.evaluate(()=>__clinic.gameState());
const step=(p,seconds)=>p.evaluate(s=>stepFlight(s),seconds);
async function shot(p,name) {
  assert(await p.evaluate(()=>['html','#flight-panel','.cl-wrap','#flight-hud'].every(sel=>{
    const el=document.querySelector(sel);
    return !el || !el.clientWidth || el.scrollWidth<=el.clientWidth+1;
  })),name+' overflow');
  await p.screenshot({path:'review/clinic-game-'+name+'.png'});
}
async function target(p) {
  return p.evaluate(()=>{
    const g=__flightDebug, e=g.enemies[0];
    if(g.phase!=='active'||!e) throw Error('Missing live target');
    return {text:e.text,code:e.codes?.[0],raw:g.raw,type:e.type};
  });
}
async function answer(p,e) {
  if(e.raw) await p.keyboard.press(e.code);
  else await p.evaluate(text=>__simulateIME({text,reading:''}),e.text);
}
async function begin(p) {
  await click(p,'game');
  await step(p,1.5);
  assert.equal((await state(p)).phase,'active');
  assert((await target(p)).raw);
}
async function verify(p,canvas) {
  await p.evaluate(()=>document.querySelector('#flight-debug').open=false);
  await p.click('.bridge-clinic');
  if(!canvas) await shot(p,'entry-desktop');
  await begin(p);
  const plan=(await state(p)).plan;
  const keys=plan[0].questions.map(q=>q.text);
  for(const x of [...'ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙㄧㄨㄩㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦˊˇˋ˙','一聲'])
    assert(keys.filter(k=>k===x).length>=3,x);
  for(const pair of ['ㄓㄗ','ㄔㄘ','ㄕㄙ','ㄖㄗ','ㄣㄥ','ㄢㄤ','ㄈㄏ','ㄅㄆ','ㄉㄊ'])
    assert(plan[1].questions.some(q=>q.pair===pair),pair);
  const common=a=>a[2].questions.filter(q=>q.category==='常用字').map(q=>q.text).sort();
  assert(common(plan).length>=60);
  assert.notDeepEqual(common(plan),common(await p.evaluate(()=>__clinic.gamePlan())));
  assert(plan[3].questions.every(q=>q.text.length>=2));
  assert(plan[4].questions.some(q=>q.text.length>15));
  if(!canvas) {
    await shot(p,'raw-desktop');
    for(let i=0;i<6;i++) await answer(p,await target(p));
    await p.setViewportSize(phone);
    await step(p,.5);
    await p.click('#flight-back');
    await p.click('#flight-return');
    assert.match(await p.innerText('#flight-panel'),/部分診斷[\s\S]*尚未診斷/);
    const partial=await p.evaluate(()=>__clinic.lastDiagnosis());
    assert(partial.partial);
    assert.equal(Object.values(partial.categories).reduce((n,s)=>n+s.samples,0),6);
    await shot(p,'partial-phone');
    await p.setViewportSize(desktop);
    await p.evaluate(()=>__clinic.seed({raw:{ㄓ:{hits:3,errors:25}},ime:{船:{hits:2,errors:18,pickErrors:15}}}));
    for(const [mode,weak] of [['raw','ㄓ'],['ime','船']]) {
      await click(p,'battle-'+mode);
      await step(p,1.5);
      if(mode==='raw') await shot(p,'drill-desktop');
      const seen=[];
      for(let i=0;i<16;i++) {
        const e=await target(p);
        assert.equal(e.raw,mode==='raw');
        seen.push(e.text);
        await answer(p,e);
        await step(p,.05);
      }
      assert(seen.filter(x=>x===weak).length>=4,seen.join(''));
      await step(p,1);
      assert.match(await p.innerText('#flight-panel'),/再診斷[\s\S]*訓練前[\s\S]*訓練後/);
      await click(p,'exit');
    }
    return;
  }
  assert.equal(await p.evaluate(()=>__renderer),'canvas2d');
  for(const [i,w] of plan.entries()) {
    if(i===2) await p.setViewportSize(phone);
    if(i===4) await p.setViewportSize(desktop);
    await step(p,1.6);
    assert.equal((await state(p)).wave,i+1);
    if(i===4) await shot(p,'sentence-2d');
    for(const [j,q] of w.questions.entries()) {
      const e=await target(p);
      assert.equal(e.text,q.text);
      if(i===4) assert.equal(e.type,'battleship');
      if(i===0 && j<3) await p.keyboard.press(e.code==='KeyY'?'Digit5':'KeyY');
      if(q.category==='選字' && e.text==='船') {
        await p.evaluate(()=>__simulateIME({text:'傳',reading:'ㄔㄨㄢˊ'}));
        await step(p,.25);
        assert.equal(await p.evaluate(()=>__flightDebug.wrongPick?.kind),'homophone');
        await shot(p,'ime-phone');
        await p.keyboard.press('Backspace');
      }
      await answer(p,e);
      await step(p,.05);
    }
    assert.equal(await p.evaluate(()=>__flightDebug.hp),100);
  }
  await step(p,1);
  const result=await p.evaluate(()=>__clinic.lastDiagnosis());
  assert.equal(result.partial,false);
  assert.equal(Object.keys(result.categories).length,10);
  for(const c of Object.values(result.categories))
    assert(c.samples>0 && c.ms>0 && ['普通','充足'].includes(c.confidence));
  assert.equal(result.categories.選字.pickErrors,1);
  assert.equal(Object.values(result.categories).reduce((n,s)=>n+s.errors,0),4);
  assert(await p.evaluate(()=>__clinic.data().sessions.some(s=>s.mode==='遊戲診斷')));
  await shot(p,'report-desktop');
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>__clinic.lastDiagnosis()),result);
}
(async()=>{
  const b=await launch();
  try {
    for(const canvas of [false,true]) {
      const p=await open(b,'?debug=1'+(canvas?'&renderer=2d':''),'',desktop);
      try {
        await verify(p,canvas);
        assert.deepEqual(p.logs.filter(x=>/^(error:|PAGEERROR:)/.test(x)),[]);
      } finally {await p.context().close();}
    }
    console.log('clinic-game FAIL=0');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
