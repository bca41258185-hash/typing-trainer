const assert=require('node:assert/strict');
const path=require('node:path');
const {launch,open}=require('./lib.cjs');
function seedRandom(){
  let seed=29;
  Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}
async function capture(browser,phone){
  const viewport=phone?{width:390,height:844}:{width:1440,height:900};
  const suffix=phone?'-phone':'';
  async function shot(page,name){
    await page.waitForTimeout(300);
    if(!['home','campaign-3d'].includes(name)) assert.equal(await page.evaluate(()=>__renderer),'webgl',page.logs.join(' '));
    await page.screenshot({path:path.join(__dirname,'../review/r33-'+name+suffix+'.png')});
    console.log(name+suffix);
    assert.deepEqual(page.logs.filter(t=>/^(error:|PAGEERROR:|REQFAIL:)|WebGL flight unavailable/.test(t)),[]);
  }
  const home=await open(browser,'','',viewport,{init:seedRandom,hijack:false});
  assert.equal(await home.evaluate(()=>('__r33' in window)),false);
  await shot(home,'home');
  await home.context().close();
  const map=await open(browser,'','#map',viewport,{init:()=>{
    localStorage.setItem('typing-trainer:v1',JSON.stringify({campaign:{stars:{'zy-01':3,'zy2-02':2,'zy2-03':1,'zy2-04':3}}}));
  }});
  await map.waitForSelector('.atlas canvas');
  for(const state of ['done','open','locked'])assert.ok(await map.locator('.atlas [data-state='+state+']').count());
  await shot(map,'campaign-3d');
  await map.context().close();
  const page=await open(browser,'?debug=1&variants=none','#endless',viewport,{init:seedRandom});
  await page.addStyleTag({content:'#flight-debug{display:none!important}'});
  await page.locator('#flight-quality').evaluate(el=>{el.value='high';el.dispatchEvent(new Event('change'))});
  if(!phone) await page.evaluate(()=>{
    const games=[460,890,670,1380,931].map((total,i)=>({at:new Date(2025,4,1,14,i*7).toISOString(),mode:'無盡模式',
      endlessDifficulty:i===3?49:76,shareMode:'無盡模式 · 詞語 · 難度 '+(i===3?49:76),total}));
    const data=JSON.parse(localStorage.getItem('typing-trainer:v1')||'{}');
    localStorage.setItem('typing-trainer:v1',JSON.stringify({...data,games}));
  });
  if(!phone){
    await page.reload();
    await page.addStyleTag({content:'#flight-debug{display:none!important}'});
  }
  await page.fill('#endless-difficulty',phone?'46':'76');
  await page.selectOption('#endless-topic','daily_spoken');
  await page.selectOption('#endless-input','ime');
  await page.click('[data-drill=han]');
  await page.waitForTimeout(560);
  await page.evaluate(()=>{
    const g=window.g=__flightDebug;
    window.shoot=(e,n=e.text.length-e.progress)=>{
      g.movementAudit.setFlightLock(e);
      const input=document.querySelector('#flight-input');
      const text=e.text.slice(e.progress,e.progress+n);
      input.value=text;
      input.dispatchEvent(new InputEvent('input',{data:text,bubbles:true}));
    };
    window.clearField=()=>{for(const e of [...g.enemies])g.movementAudit.removeEnemy(e)};
    advanceFlightTest(3.3);
    g.movementAudit.setFlightLock(g.enemies[0]);
    stepFlight(.37);
  });
  assert.ok(await page.evaluate(()=>__renderer==='webgl' && __r33.post.enabled));
  await shot(page,'battle-3d');
  if(!phone) {
    await page.evaluate(()=>{
      const e=g.enemies.find(e=>e.text.length>=3)||g.enemies[0];
      shoot(e,1);
      stepFlight(.105);
    });
    await shot(page,'keystroke-fx');
    await page.evaluate(()=>{
      clearField();
      g.combo=21;
      window.fleet=__spawnBattleship();
      if(!fleet) throw Error('No flagship');
      g.spawnAt=g.sentenceSpawnAt=Infinity;
      stepFlight(2.65);
      g.movementAudit.setFlightLock(fleet);
      stepFlight(.64);
      shoot(fleet,1);
      stepFlight(.48);
    });
    await shot(page,'capital-scale');
    await page.evaluate(()=>{
      fleet.attack.left=2.62;
      stepFlight(.2);
      if(fleet.attack.phase!=='incoming')throw Error('No plasma');
    });
    await shot(page,'attack-missile');
    await page.evaluate(()=>{
      shoot(fleet,fleet.squad.parts[0].end-fleet.progress);
      stepFlight(.25);
    });
    await shot(page,'squadron');
    await page.evaluate(()=>{
      const parts=fleet.squad.parts;
      shoot(fleet,parts.at(-1).start-fleet.progress);
      stepFlight(.95);
      fleet.attack.left=fleet.attack.duration*.34;
      stepFlight(.15);
      if(fleet.attack.phase!=='charge')throw Error('No charge');
    });
    await shot(page,'attack-charge');
    await page.evaluate(()=>{
      shoot(fleet,1);
      stepFlight(.22);
      shoot(fleet,1);
      stepFlight(.125);
    });
    await shot(page,'battleship-fx');
    await page.evaluate(()=>{
      shoot(fleet);
      if(g.enemies.includes(fleet)) throw Error('Flagship survived');
      stepFlight(.78);
    });
    await shot(page,'explosion-debris');
    await page.evaluate(()=>{
      g.spawnAt=g.sentenceSpawnAt=g.time;stepFlight(.25);
      __r32Meteor();
      shoot(g.enemies[0],1);
      stepFlight(.138);
    });
    await shot(page,'combat-fx');
    await page.evaluate(()=>{__radarAudit.finish(false,false);testFrame(50)});
    assert.equal(await page.locator('#flight-trend .sortie-trend-point').count(),5);
    await shot(page,'result-check');
  }
  await page.context().close();
}
(async()=>{const browser=await launch();try{for(const phone of [false,true]) await capture(browser,phone)}finally{await browser.close()}})()
.catch(e=>{console.error(e);process.exitCode=1});
