const assert = require('node:assert/strict');
const {launch,open} = require('./lib.cjs');

async function verify(browser,endless) {
  const page = await open(browser,endless ? '?debug=1&renderer=2d' : '?debug=1',endless ? '#endless' : '#brief/13',
    endless ? {width:360,height:740} : {width:1280,height:720},
    {ctx:{isMobile:endless,hasTouch:endless}});
  page.setDefaultTimeout(5000);
  await page.locator('#flight-debug').evaluate(el => el.open = false);
  const click = selector => endless ? page.tap(selector) : page.click(selector);
  const esc = () => page.keyboard.press('Escape');
  async function check(modal) {
    assert.equal(await page.evaluate(() => __flightDebug.phase),'ended');
    assert.equal(await page.isVisible('#flight-result'),true);
    assert.equal(await page.isVisible('#leave-confirm'),modal);
  }
  await click(endless ? '[data-drill=han]' : '#flight-start');
  assert.equal(await page.evaluate(() => window.__renderer),endless ? 'canvas2d' : 'webgl');
  const floats = await page.evaluate(() => {
    const g = __flightDebug;
    testFrame();
    const ctx = document.querySelector(g.use3d ? '#flight-projection' : '#flight-canvas').getContext('2d');
    const original = ctx.fillText;
    const drawn = [];
    ctx.fillText = function(text,...args) {
      if (/^[+−]\d/.test(text) && this.globalAlpha > 0) drawn.push(text);
      return original.call(this,text,...args);
    };
    const hit = {x:0,y:0,z:12,age:0,amount:1};
    g.damage.push(hit,{...hit,bonus:4182});
    testFrame(16);
    const before = drawn.splice(0);
    Object.assign(g,{playedTime:30,kills:9,hp:80,completed:g.required,correct:40,errors:0,
      scoredUnits:24,wrongPicks:0,bestCombo:26,killTimeSum:54,killTimeCount:9,reactionCount:9,reactionSumMs:5400});
    __radarAudit.finish(false,false);
    testFrame(50);
    ctx.fillText = original;
    return {before,after:drawn,pending:g.damage.length};
  });
  await check(false);
  assert.deepEqual(floats.before,['−1','+4182']);
  assert.deepEqual(floats.after,[],'No combat text should be drawn on the result panel');
  assert.equal(floats.pending,0);
  assert.doesNotMatch(await page.textContent('#flight-message > .flight-actions'),/Space|Enter|空白鍵/i);
  for (const button of endless ? ['#flight-start'] : ['#flight-start','#flight-next']) {
    await page.focus(button);
    for (const key of ['Space','Enter']) {
      await page.keyboard.press(key);
      await check(false);
    }
  }
  const tips = [['.title-tier-trigger','#title-tier-popover']];
  if (!endless) tips.push(['#sortie-progress-info','#sortie-progress-tip']);
  for (const [trigger,tip] of tips) {
    await click(trigger);
    assert.ok(await page.isVisible(tip));
    await esc();
    assert.ok(await page.isHidden(tip));
    await check(false);
    await esc();
    await check(true);
    await esc();
    await check(false);
  }
  for (const button of ['#flight-return','#flight-back']) {
    await click(button);
    await check(true);
    assert.ok(await page.evaluate(() => ['leave-stay','leave-go'].every(id => {
      const r = document.getElementById(id).getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && r.height >= 44;
    })));
    await click('#leave-stay');
    await check(false);
  }
  await click('#flight-return');
  await check(true);
  await click('#leave-go');
  assert.deepEqual(await page.evaluate(() => [__flightDebug.phase,__flightDebug.panel]),['ready',endless?'endless':'map']);
  assert.ok(await page.isHidden('#leave-confirm'));
  assert.deepEqual(page.logs.filter(line => /^(error:|PAGEERROR:)/.test(line)),[]);
  console.log('PASS',endless?'phone endless':'desktop campaign','result keys, popovers, stay and leave');
  await page.close();
}
(async () => {
  const browser = await launch();
  try { for (const endless of [false,true]) await verify(browser,endless); }
  finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
