const assert = require('node:assert/strict');
const {launch,open} = require('./lib.cjs');

const names = {bridge:'首頁總覽',map:'戰役星圖',endless:'無盡模式',records:'飛行員紀錄',settings:'設定'};
async function verify(browser,phone,flat) {
  const viewport = phone ? {width:390,height:844} : {width:1440,height:900};
  const p = await open(browser,'?debug=1'+(flat?'&renderer=2d':''),'',viewport,
    {ctx:{isMobile:phone,hasTouch:phone}});
  p.setDefaultTimeout(6000);
  await p.locator('#flight-debug').evaluate(el => el.open=false);
  const click = selector => p.locator(selector).click();
  const nav = key => '#main-nav [data-route='+key+']';
  async function layout() {
    const overflow = await p.evaluate(() => {
      const nodes = [document.documentElement,document.body,...document.querySelectorAll(
        '#main-nav,.flight-navigation,#flight-panel,#flight-settings,#flight-message,.bridge-links article,#leave-confirm')];
      return nodes.filter(el => el.clientWidth && el.scrollWidth > el.clientWidth)
        .map(el => [el.id || el.tagName,el.scrollWidth,el.clientWidth]);
    });
    assert.deepEqual(overflow,[]);
  }
  async function location(key,back='首頁') {
    assert.equal(await p.locator('#main-nav [aria-current=page]').innerText(),names[key]);
    assert.equal(await p.isVisible('#flight-back'),key!=='bridge');
    if (key!=='bridge') assert.ok((await p.innerText('#flight-back')).includes('返回'+back));
    assert.equal(await p.evaluate(() => __flightDebug.panel),key);
    await layout();
  }
  assert.deepEqual(await p.locator('#main-nav button').allTextContents(),Object.values(names));
  await location('bridge');
  assert.equal(await p.locator('.bridge-links article').count(),4);
  assert.ok(await p.locator('.bridge-links article').evaluateAll(cards => cards.every(card => {
    const title = card.querySelector('h3').getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(card.querySelector('h3'));
    const action = card.querySelector('button').getBoundingClientRect();
    return action.bottom <= innerHeight && action.right <= innerWidth &&
      (title.bottom <= action.top || range.getBoundingClientRect().right <= action.left);
  })));
  for (const key of ['map','endless','records','settings']) {
    await click('.bridge-links [data-route='+key+']');
    await location(key);
    assert.ok(await p.isVisible(key==='settings'?'#flight-settings':'#flight-panel[data-view='+key+']'));
    if (key==='settings') {
      await p.selectOption('#default-input','raw');
      await click('#sound-toggle');
      assert.equal(await p.getAttribute('#sound-toggle','aria-pressed'),'true');
    }
    await click('#flight-back');
    await location('bridge');
  }
  await click(nav('endless'));
  assert.equal(await p.inputValue('#endless-input'),'raw');
  await p.selectOption('#endless-input','ime');
  assert.equal(await p.locator('#endless-topic option:not([value=mix])').count(),16);
  await click(nav('settings'));
  await location('settings','無盡模式設定');
  await click('#flight-settings-done');
  await location('endless');
  for (const target of ['records','endless','settings']) {
    await click('[data-drill=han]');
    assert.equal(await p.isVisible('#main-nav'),false);
    assert.equal(await p.evaluate(() => window.__renderer),flat?'canvas2d':'webgl');
    await p.evaluate(() => {
      testFrame();
      Object.assign(__flightDebug,{playedTime:30,kills:10,correct:32,scoredUnits:32});
      __radarAudit.finish(false);
      testFrame(50);
    });
    await layout();
    const guard = async selector => {
      await click(selector);
      assert.ok(await p.isVisible('#leave-confirm'));
      assert.equal(await p.evaluate(() => __flightDebug.phase),'ended');
    };
    for (const button of [nav('bridge'),nav('map'),nav('endless'),nav('records'),nav('settings'),
      '#flight-back','#flight-return',...(phone?[]:['#flight-crumbs [data-route=bridge]'])]) {
      await guard(button);
      await click('#leave-stay');
      assert.ok(await p.isVisible('#flight-result'));
      assert.ok(await p.isHidden('#leave-confirm'));
      assert.equal(await p.evaluate(() => __flightDebug.phase),'ended');
    }
    await guard(target==='endless'?'#flight-return':nav(target));
    await click('#leave-go');
    await location(target,target==='settings'?'無盡模式設定':'首頁');
    assert.equal(await p.evaluate(() => __flightDebug.phase),'ready');
    if (target==='records') {
      await p.locator('.sortie-history-row').first().click();
      await location('records','飛行員紀錄');
      await click('#flight-back');
      await location('records');
      await click(nav('endless'));
    }
  }
  if (!flat) {
    await p.selectOption('#display-mode','2d');
    await p.selectOption('#flight-quality','low');
    await click(nav('bridge'));
    await click('.bridge-hero [data-mission]');
    assert.match(await p.innerText('#flight-back'),/返回戰役星圖/);
    assert.equal(await p.getAttribute(nav('map'),'aria-current'),'page');
    await click('#flight-start');
    assert.equal(await p.evaluate(() => window.__renderer),'canvas2d');
    await p.evaluate(() => __radarAudit.finish(false));
    await click(nav('records'));
    await click('#leave-stay');
    assert.ok(await p.isVisible('#flight-result'));
    await click('#flight-back');
    await click('#leave-go');
    await location('map');
  }
  assert.deepEqual(await p.evaluate(() => performance.getEntriesByType('resource')
    .filter(r=>/^https?:/.test(r.name) && new URL(r.name).origin!==location.origin).map(r=>r.name)),[]);
  assert.deepEqual(p.logs.filter(line => /^(error:|PAGEERROR:|REQFAIL:)/.test(line)),[]);
  console.log('PASS',viewport,flat?'2D':'WebGL','navigation, result guard, layout, console');
  await p.close();
}
(async () => {
  const browser = await launch();
  try {
    for (const phone of [false,true]) for (const flat of [true,false]) await verify(browser,phone,flat);
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
