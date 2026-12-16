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

sample.diagnoses=[{time:Date.now(),partial:true,categories:{
  聲母:{samples:8,errors:2,timeSum:8000},聲調:{samples:2,errors:0,timeSum:800}
}}];

async function test(browser,name,width,height,flat) {
  const p=await open(browser,flat?'?renderer=2d&debug=1':'?debug=1','',{width,height},
    {ctx:{reducedMotion:flat?'reduce':'no-preference'}});
  async function shot(selector,label) {
    await p.locator(selector).first().evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
    const overflow=await p.evaluate(()=>Array.from(document.querySelectorAll(
      'html,#flight-panel,.cl-wrap,.cl-wrap section,.cl-skills,.cl-skills>div,.cl-skill-head,.cl-tips,.cl-heat span,.cl-scan,.cl-next'
    )).filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.tagName));
    assert.deepEqual(overflow,[],name+' '+label+' overflow');
    await p.screenshot({path:'review/clinic-readable-'+name+'-'+(flat?'2d':'default')+'-'+label+'.png'});
  }
  try {
    await p.click('.bridge-clinic');
    assert.match(await p.innerText('.cl-wrap'),/尚無診療資料/);
    await p.evaluate(()=>__clinic.seed({raw:{ㄅ:{hits:2}}}));
    assert.equal(await p.locator('.cl-grade').count(),0);
    assert.match(await p.innerText('.cl-reaction'),/資料不足/);
    await p.evaluate(d=>__clinic.seed(d),sample);
    assert(await p.isVisible('.cl-card svg.crew'));
    assert.deepEqual(await p.locator('.cl-grade').allTextContents(),['C · 待加強','D · 待加強','C · 待加強']);
    assert.match(await p.innerText('.cl-reaction'),/平均 651 毫秒 · 普通/);
    assert.match(await p.innerText('.cl-reaction'),/0\.6 秒內算快.*越快條越長/);
    const weak=p.locator('.cl-grid section').filter({hasText:'最弱項目 · 錯誤率'});
    assert.match(await weak.innerText(),/ㄓ\s*錯 12／17 次\s*71% · 待加強/);
    assert.equal(await weak.locator('.cl-warn').first().innerText(),'71% · 待加強');
    assert.equal(await p.locator('.cl-next + .cl-heat + .cl-head [data-clinic="game"]').count(),1);
    const tips=await p.innerText('.cl-tips');
    assert.match(tips,/ㄓ 打成 ㄗ（9 次）/);
    assert.match(tips,/船.*3 次/);
    assert.match(tips,/ㄓ.*反應較慢/);
    assert.equal(await p.locator('.cl-heat span').count(),42);
    assert.match(await p.innerText('.cl-heat span.cl-warn'),/ㄓ/);
    assert.match(await p.innerText('.cl-heat span.cl-good'),/ㄗ/);
    assert.equal(await p.locator('.cl-trend polyline').count(),3);
    assert.match(await p.innerText('.cl-coverage'),/部分診斷[\s\S]*尚未診斷/);
    assert.equal(await p.locator('.cl-scan>div').count(),10);
    assert.equal(await p.locator('.cl-scan .cl-bar').count(),1);
    assert.equal(await p.locator('.cl-scan .cl-warn i').evaluate(el=>el.style.width),'75%');
    assert.match(await p.innerText('.cl-scan'),/聲調 · 2 題\s*可信度 · 樣本不足/);
    assert(await p.locator('.cl-scan .cl-line b').evaluateAll(nodes=>
      nodes.length===10 && nodes.every(el=>getComputedStyle(el).color==='rgb(159, 194, 223)')));
    await shot('.cl-card','card');
    await shot('.cl-heat','keys');
    await shot('.cl-coverage','coverage');
    await p.click('[data-clinic=ime]');
    for(let i=0;i<16;i++) {
      await p.evaluate(()=>__simulateIME({text:document.querySelector('#cl-question').textContent}));
    }
    assert.match(await p.innerText('.cl-compare'),/訓練前 40%[\s\S]*訓練後 100%/);
    await shot('.cl-wrap','comparison');
    await p.click('[data-clinic=exit]');
    await p.evaluate(d=>__clinic.seed(d),sample);
    const next=p.locator('.cl-next button');
    assert.match(await next.innerText(),/下一步/);
    await next.click();
    const state=await p.evaluate(()=>{stepFlight(1.5);return __clinic.gameState();});
    assert(state.drill && state.phase==='active');
    assert.equal(state.plan[0].mode,'raw');
    assert.equal(state.plan[0].questions.length,16);
    assert.deepEqual(p.logs.filter(x=>/^(error:|PAGEERROR:)/.test(x)),[]);
  } finally {await p.context().close();}
}
(async()=>{
  const browser=await launch();
  try {
    for(const flat of [false,true]) {
      await test(browser,'desktop',1440,940,flat);
      await test(browser,'phone',390,844,flat);
      await test(browser,'phone-landscape',844,390,flat);
    }
    console.log('clinic-readable FAIL=0');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
