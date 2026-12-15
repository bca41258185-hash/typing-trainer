const assert = require('node:assert/strict');
process.env.BASE ||= 'http://127.0.0.1:8772/index.html';
const {launch,open} = require('./lib.cjs');

const sample = {
  raw:{
    ㄓ:{hits:5,errors:12,timeSum:18300,timeCount:15},
    ㄗ:{hits:25,errors:1,timeSum:5800,timeCount:22,streak:12}
  },
  ime:{船:{hits:4,errors:6,pickErrors:3,timeSum:21000,timeCount:8}},
  pairs:[
    {mode:'raw',expected:'ㄓ',actual:'ㄗ',count:9},
    {mode:'ime',expected:'船',actual:'傳',count:5}
  ],
  sessions:Array.from({length:16},(_,i)=>({
    time:Date.now()-(16-i)*60000,mode:'無盡',input:['raw','ime','raw','sentence'][i%4],
    length:['單字','詞語','單字','長句'][i%4],hits:20+i,errors:9-i%7,speed:(i%2?22:50)+i+i%5
  }))
};

async function shot(p,name) {
  assert(await p.evaluate(()=>['html','#flight-panel','.cl-wrap'].every(selector=>{
    const el=document.querySelector(selector);
    return el.scrollWidth<=el.clientWidth+1;
  })),name+' overflow');
  await p.screenshot({path:'review/clinic-'+name+'.png'});
}
async function test(b,device) {
  const phone=device==='phone';
  const p=await open(b,'?debug=1'+(device==='2d'?'&renderer=2d':''),'',
    phone?{width:390,height:844}:{width:1440,height:940});
  const click=action=>p.click('[data-clinic="'+action+'"]');
  const data=()=>p.evaluate(()=>__clinic.data());
  const entry=p.locator('.bridge-clinic');
  assert(await entry.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.top>=0 && r.bottom<=innerHeight && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }));
  await entry.click();
  assert.match(await p.innerText('#flight-panel'),/尚無診療資料/);
  assert(await p.isVisible('[data-clinic=test]'));
  if(device==='desktop') {
    await shot(p,'empty-desktop');
  }
  if(phone || device==='desktop') {
    await click('test');
    for(let i=0;i<12;i++) {
      const x=await p.innerText('#cl-question');
      await p.click('[data-symbol="'+x+'"]');
    }
    assert(await p.evaluate(()=>document.activeElement.id==='cl-input'));
    for(let i=0;i<8;i++) await p.evaluate(()=>__simulateIME({text:document.querySelector('#cl-question').textContent}));
    assert.deepEqual((await data()).sessions.map(s=>s.hits),[12,8]);
    assert.match(await p.innerText('#flight-panel'),/首次練習/);
    await click('exit');
  }
  await p.evaluate(()=>__clinic.seed({ime:{船:{hits:4,errors:1,timeSum:900,timeCount:3}}}));
  assert.equal((await data()).ime.船.pickErrors,0);
  assert.match(await p.innerText('#flight-panel'),/目前沒有特別慢的項目/);
  await p.evaluate(d=>__clinic.seed(d),sample);
  await p.reload();
  const report=await p.innerText('#flight-panel');
  for(const label of ['最弱項目','ㄓ','常見混淆對','ㄗ','翹舌音','反應較慢','已掌握','長句','選字錯誤較多','注音打錯','選字選錯']) assert(report.includes(label),label);
  assert.equal(await p.locator('.cl-trend svg polyline').count(),3);
  assert.deepEqual(await p.evaluate(()=>__clinic.diagnose().slow.map(u=>u.x)),['ㄓ']);
  assert.equal((await data()).ime.船.pickErrors,3);
  await shot(p,'report-'+device);
  const check=await p.evaluate(()=>{
    const {questions,weights}=__clinic.buildDrill({mode:'raw',count:1000});
    return {rate:questions.filter(x=>x==='ㄓ').length/questions.length,
      reduced:weights.ㄗ<1 && weights.ㄓ>1,first:__clinic.diagnose().weak[0].x};
  });
  assert(check.rate>.25 && check.reduced && check.first==='ㄓ');
  if(phone) {
    await click('raw');
    await shot(p,'drill-phone');
    assert(await p.isVisible('.cl-keys button'));
    await click('exit');
    await click('ime');
    await p.setViewportSize({width:390,height:420});
    assert(await p.evaluate(()=>['cl-question','cl-input'].every(id=>{
      const r=document.getElementById(id).getBoundingClientRect();
      return r.top>=0 && r.bottom<=innerHeight && document.activeElement.id==='cl-input';
    })));
    await p.evaluate(()=>__simulateIME({text:document.querySelector('#cl-question').textContent}));
    assert.match(await p.innerText('#cl-progress'),/2/);
  }
  if(device==='desktop') {
    await click('ime');
    for(let i=0;i<16;i++) {
      if(i<3) await p.evaluate(()=>__simulateIME({text:'傳'}));
      await p.evaluate(()=>__simulateIME({text:document.querySelector('#cl-question').textContent}));
    }
    const result=await p.innerText('#flight-panel');
    for(const label of ['再診斷','訓練前','訓練後','正確率','錯誤數','船']) assert(result.includes(label));
    assert.match(result,/進步 \+44 個百分點/);
    assert.match(result,/弱點項目[\s\S]*船/);
    assert.equal(await p.locator('.cl-wrap details:not([open])').count(),1);
    assert.match(await p.textContent('.cl-wrap details'),/首次/);
    const after=await data();
    assert(after.ime.船.pickErrors>=4);
    assert.equal(after.sessions.length,17);
    assert.equal(after.sessions.at(-1).errors,3);
    assert(after.ime.船.hits>4);
    await shot(p,'drill-result-desktop');
    await click('exit');
    const other=()=>p.evaluate(()=>Object.keys(localStorage).filter(k=>!k.includes(':clinic:')).map(k=>[k,localStorage[k]]));
    const before=await other();
    for(const accept of [false,true]) {
      let shown=false;
      p.once('dialog',async d=>{shown=d.type()==='confirm'; await (accept?d.accept():d.dismiss());});
      await click('clear');
      assert(shown);
      assert.equal((await data()).sessions.length,accept?0:17);
    }
    assert.deepEqual(await other(),before);
    await p.evaluate(()=>localStorage.setItem('typing-trainer:clinic:v1','{bad'));
    await p.reload();
    assert.match(await p.innerText('#flight-panel'),/尚無診療資料/);
  }
  assert.deepEqual(p.logs.filter(x=>/^(error:|PAGEERROR:)/.test(x)),[]);
  await p.context().close();
}
async function sortie(b,endless) {
  const p=await open(b,'?debug=1&unlock=all&renderer=2d',endless?'#endless':'#brief/13');
  if(endless) {
    await p.selectOption('#endless-input','ime');
    await p.click('[data-drill=han]');
  } else {
    await p.locator('#flight-start').waitFor({state:'visible'});
    await p.keyboard.press('Enter');
  }
  const row=await p.evaluate(()=>{
    stepFlight(2);
    const g=__flightDebug;
    const e=g.lock || g.enemies[0];
    __simulateIME({text:e.text[0],reading:e.readings[0]});
    __radarAudit.finish();
    return JSON.parse(localStorage.getItem('typing-trainer:clinic:v1')).sessions.at(-1);
  });
  assert.equal(row.mode,endless?'無盡':'戰役');
  assert.equal(row.hits,1);
  assert.deepEqual(p.logs.filter(x=>/^(error:|PAGEERROR:)/.test(x)),[]);
  await p.context().close();
}
(async()=>{
  const browser=await launch();
  try {
    for(const device of ['desktop','phone','2d']) await test(browser,device);
    for(const endless of [false,true]) await sortie(browser,endless);
    console.log('clinic FAIL=0');
  } finally {await browser.close();}
})().catch(err=>{console.error('clinic FAIL=1',err);process.exitCode=1;});
