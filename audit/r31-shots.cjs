const assert = require('node:assert/strict');
const path = require('node:path');
const {launch,open} = require('./lib.cjs');

function seedRandom() {
  let seed = 29;
  Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296;
}

async function capture(browser) {
  for (const phone of [false,true]) {
    const home = await open(browser,'','',phone ? {width:390,height:844} : {width:1440,height:900},
      {init:seedRandom,hijack:false,ctx:{isMobile:phone,hasTouch:phone}});
    const snapshot = async name => {
      await home.waitForTimeout(550);
      await home.screenshot({path:path.join(__dirname,'../review/r31-'+name+'.png')});
    };
    await snapshot(phone ? 'home-phone' : 'home');
    assert.deepEqual(home.logs.filter(line => /^(error:|PAGEERROR:)/.test(line)),[]);
    await home.close();
  }
  const page = await open(browser,'?debug=1&variants=none','#endless',{width:1440,height:900},{
    init:seedRandom
  });
  const shot = async name => {
    await page.waitForTimeout(450);
    await page.screenshot({path:path.join(__dirname,'../review/r31-'+name+'.png')});
    console.log('Captured',name);
  };
  await page.addStyleTag({content:'#flight-debug{display:none!important}'});
  await page.locator('#flight-quality').evaluate(el => {
    el.value = 'high';
    el.dispatchEvent(new Event('change'));
  });
  await page.fill('#endless-difficulty','76');
  await page.selectOption('#endless-input','ime');
  await page.selectOption('#endless-topic','daily_spoken');
  await page.click('[data-drill=han]');
  await page.waitForTimeout(650);
  assert.equal(await page.evaluate(() => window.__renderer),'webgl');
  await page.evaluate(() => {
    const g = __flightDebug;
    advanceFlightTest(2.7);
    const input = document.querySelector('#flight-input');
    window.shoot = (enemy,text) => {
      g.movementAudit.setFlightLock(enemy);
      for (const ch of text) {
        input.value = ch;
        input.dispatchEvent(new InputEvent('input',{bubbles:true,data:ch}));
      }
    };
    const target = g.enemies[0];
    shoot(target,target.text);
    if (g.enemies.includes(target)) throw Error('No fighter explosion');
    stepFlight(.18);
    g.movementAudit.setFlightLock(g.enemies[0]);
    stepFlight(.10);
  });
  await shot('battle-3d');
  await page.evaluate(() => {
    const g = __flightDebug;
    g.combo = 22;
    for (const e of [...g.enemies]) g.movementAudit.removeEnemy(e);
    const ship = __spawnBattleship();
    if (!ship) throw Error('No battleship');
    g.movementAudit.setFlightLock(ship);
    stepFlight(4);
    shoot(ship,ship.text.slice(0,3));
    stepFlight(.48);
  });
  assert.ok(await page.evaluate(() => __r31.enemies.some(e => e.shield === 'ShaderMaterial')));
  await shot('battleship-fx');
  const combo = await page.evaluate(() => {
    const g = __flightDebug;
    const [ship,escort] = g.enemies;
    shoot(ship,ship.text.slice(ship.progress));
    if (g.enemies.includes(ship)) throw Error('No explosion');
    stepFlight(.22);
    shoot(escort,escort.text[0]);
    stepFlight(.145);
    return g.combo;
  });
  assert.ok(combo >= 20);
  await shot('combat-fx');
  await page.evaluate(() => {
    Object.assign(__flightDebug,{playedTime:60,kills:24,correct:56,errors:2,scoredUnits:56,
      bestCombo:__flightDebug.bestCombo,killTimeSum:54,killTimeCount:24,reactionSumMs:9800,reactionCount:24});
    __radarAudit.finish(false);
    testFrame(50);
  });
  await page.click('#flight-return');
  await page.waitForSelector('#leave-confirm');
  await shot('result-check');
  assert.deepEqual(page.logs.filter(line => /^(error:|PAGEERROR:)/.test(line)),[]);
  console.log('PASS WebGL, combo',combo);
}
(async () => {
  const browser = await launch();
  try { await capture(browser); } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
