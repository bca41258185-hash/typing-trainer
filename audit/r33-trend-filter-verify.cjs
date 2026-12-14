const assert=require('node:assert/strict');
const {launch,open}=require('./lib.cjs');
const {finish}=require('./r33-test.cjs');
function seed(){
  const games=[{}, {mode:'主題練習'}, {mode:'主題練習',difficulty:'rapid'},
    {mode:'訓練任務',difficulty:'standard'}, {mode:'無盡模式',endlessDifficulty:76},
    {mode:'無盡模式',endlessDifficulty:76,unit:'鍵／分'}, {mode:'無盡模式',endlessDifficulty:75},
    {mode:'無盡模式',shareMode:'無盡模式 · 詞語 · 難度 76'}]
    .map((row,i)=>({...row,at:new Date(Date.UTC(2025,1,i+1)).toISOString(),total:101+i}));
  window.seedGames=games;
  localStorage.setItem('typing-trainer:v1',JSON.stringify({games}));
}
(async()=>{
  const browser=await launch();
  try{
    for(const result of [false,true]){
      const p=await open(browser,'?debug=1&renderer=2d',result?'#endless':'#records',undefined,{init:seed});
      const chart=p.locator(result?'#flight-trend':'#sortie-history .sortie-trend');
      async function check(title,expected){
        assert.equal(await chart.locator('h3').textContent(),'走勢：'+title);
        const points=await chart.locator('.sortie-trend-point').evaluateAll(nodes=>nodes.map(n=>Number(n.ariaLabel.split(' ').pop().replaceAll(',',''))));
        assert.deepEqual(points,expected);
      }
      if(result){
        await p.fill('#endless-difficulty','76');
        await p.selectOption('#endless-input','ime');
        await p.click('[data-drill=han]');
        const last=await p.evaluate(()=>{
          Object.assign(__flightDebug,{playedTime:10,correct:8,scoredUnits:8});
          __radarAudit.finish(false,false);
          return JSON.parse(localStorage['typing-trainer:v1']).games.at(-1);
        });
        assert.equal(last.difficulty,76);
        await check('無盡模式 · 詞語・難度 76',[105,108,last.total]);
      }else{
        await check('無盡模式 · 詞語・難度 76',[105,108]);
        await p.selectOption('#trend-difficulty','難度 75');
        await check('無盡模式 · 詞語・難度 75',[107]);
        await p.selectOption('#trend-mode','主題練習');
        await p.selectOption('#trend-difficulty','標準');
        await check('主題練習・標準',[101,102]);
        await p.selectOption('#trend-difficulty','極速');
        await check('主題練習・極速',[103]);
        assert.equal(await p.locator('.sortie-history-row').count(),8);
      }
      assert.ok(await p.evaluate(()=>JSON.stringify(JSON.parse(localStorage['typing-trainer:v1']).games.slice(0,8))===JSON.stringify(seedGames)));
      await finish(p);
    }
    console.log('PASS trend groups, labels, filters, legacy records and result');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
