const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ||
  '/home/box/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const base = process.env.BASE || 'http://127.0.0.1:8766/index.html';
const review = name => path.join(__dirname, '..', 'review', 'r28-' + name + '.png');
const at = (hour, minute) => new Date('2026-12-13T' + String(hour).padStart(2,'0') + ':' +
  String(minute).padStart(2,'0') + ':00+08:00').toISOString();
const axes = {speed: 88, accuracy: 100, combo: 85, reaction: 84, pick: 100, pressure: 70};
const newest = {at: at(16, 5), mode: '建築結構', shareMode: '戰役 · 建築結構', stars: 3, axes,
  total: 2384, speed: 51, acc: 100, combo: 26, reactionMs: 690, kills: 9};
const raw = {at: at(10, 7), mode: '無盡模式', endlessDifficulty: 45, unit: '鍵／分',
  speed: 78, acc: 91, combo: 17, shieldLeft: 65, reactionMs: 900, kills: 4};
const legacy = {at: at(9, 3), mode: '訓練任務', speed: 31, acc: 90, combo: 12, final: 64};
const runs = [newest, ...Array.from({length: 8}, (_,i) => ({
  ...newest, at: at(11,i*6), total: 1790 + i*(i%2 ? 58 : 32)
})), legacy, raw];

async function open(browser, games, {phone = false, route = 'records'} = {}) {
  const page = await browser.newPage({
    viewport: phone ? {width:390,height:844} : {width:1280,height:900},
    ...(phone ? {isMobile:true,hasTouch:true} : {}), reducedMotion:'reduce', timezoneId:'Asia/Taipei'
  });
  page.errors = [];
  page.on('pageerror', error => page.errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') page.errors.push(message.text()); });
  await page.addInitScript(games => {
    localStorage.setItem('typing-trainer:v1',JSON.stringify({games}));
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => callback.name === 'animateFlight' ? 0 : raf(callback);
  }, games);
  await page.goto(base + '?debug=1&renderer=2d#' + route);
  await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  return page;
}

const shot = (page, name) => page.screenshot({path:review(name),animations:'disabled'});
async function layout(page, locator) {
  const bounds = await locator.boundingBox();
  const {width,height} = page.viewportSize();
  assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width + 1 &&
    bounds.y + bounds.height <= height + 1, JSON.stringify(bounds));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),0);
}

async function tier(page, prefix, phone) {
  const trigger = page.locator('[popovertarget="' + prefix + 'title-tier-popover"]');
  const popover = page.locator('#' + prefix + 'title-tier-popover');
  assert.ok(await popover.isHidden());
  if (!phone) await trigger.hover();
  assert.ok(await popover.isHidden());
  const toggle = () => phone ? trigger.tap() : trigger.click();
  await toggle();
  assert.ok(await popover.isVisible());
  assert.equal(await popover.locator('li').count(),8);
  assert.equal(await popover.locator('[aria-current]').count(),1);
  assert.match(await popover.innerText(),/上一階.*\s+下一階/);
  await layout(page,popover);
  if (!phone && !prefix) await shot(page,'title-tier-popover');
  await page.keyboard.press('Escape');
  assert.ok(await popover.isHidden());
  assert.ok(await trigger.isVisible());
  await toggle();
  await toggle();
  assert.ok(await popover.isHidden());
  await toggle();
  const {width,height} = page.viewportSize();
  if (phone) await page.touchscreen.tap(width-4,height-4);
  else await page.mouse.click(width-4,height-4);
  assert.ok(await popover.isHidden());
  assert.ok(await trigger.isVisible());
}

async function records(browser, phone) {
  const page = await open(browser,runs,{phone});
  const section = page.locator('#sortie-history');
  const chart = section.locator('.sortie-trend');
  const series = chart.getByRole('combobox',{name:'趨勢指標'});
  assert.deepEqual(await series.locator('option').allTextContents(),
    ['綜合分數','速度','正確率','連擊','反應','選字準度','抗壓']);
  assert.equal(await series.inputValue(),'total');
  const history = section.locator('.sortie-history-row');
  assert.equal(await history.count(),runs.length);
  assert.match(await history.first().innerText(),/2026-12-13 16:05.*[\s\S]*綜合分數 2,384/);
  assert.match(await history.last().innerText(),/2026-12-13 09:03[\s\S]*綜合分數 640/);
  const rawRow = history.filter({hasText:'無盡模式'});
  assert.match(await rawRow.innerText(),/速度 65[\s\S]*正確率 91[\s\S]*選字準度 不適用/);
  const rawTotal = await page.evaluate(raw => {
    const scores = __radarAudit.score({...raw,raw:true,endless:true,playedTime:3,attempts:1,hp:65,bestCombo:17});
    return __radarAudit.totalScore({...raw,raw:true,scores,bestCombo:17,difficulty:.45}).toLocaleString('zh-TW');
  },raw);
  assert.ok((await rawRow.innerText()).includes('綜合分數 ' + rawTotal));
  assert.ok(await section.locator('.sortie-history-list').evaluate(el => el.scrollHeight > el.clientHeight));
  const ticks = await chart.locator('.sortie-trend-ticks time').allTextContents();
  assert.equal(ticks[0],'11:00');
  assert.equal(ticks.at(-1),'16:05');
  assert.ok(ticks.every(tick => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(tick)));
  assert.equal(await chart.locator('polyline').count(),1);
  await series.selectOption('speed');
  let point = chart.locator('.sortie-trend-point').last();
  if (phone) await point.tap();
  else await point.hover();
  const tooltip = chart.getByRole('tooltip');
  assert.match(await tooltip.innerText(),/2026-12-13 16:05 · 戰役 · 建築結構 · 速度 88/);
  await layout(page,tooltip);
  await series.selectOption('pick');
  assert.equal(await chart.locator('.sortie-trend-point').count(),runs.filter(run=>run.mode===newest.mode).length);
  await series.selectOption('total');
  await layout(page,chart);
  if (!phone) await shot(page,'records-trend');

  await history.first().click();
  const heading = page.locator('.sortie-history-detail .title-tier-trigger strong');
  assert.match(await heading.innerText(),/^三星/);
  assert.equal(await page.locator('.sortie-history-detail .sortie-score-value').innerText(),'2,384');
  assert.match(await page.locator('.sortie-history-detail').innerText(),/切換反應 0.69 秒/);
  const radarAxis = page.locator('#history-sortie-radar text[data-axis=reaction]');
  if (phone) await radarAxis.tap();
  else await radarAxis.hover();
  assert.match(await page.locator('#history-sortie-tip').innerText(),/反應：.*切換反應速度/);
  assert.deepEqual(await page.locator('#history-share-preview canvas').evaluate(canvas => [canvas.width,canvas.height]),[1080,1350]);
  await page.waitForFunction(() => !document.querySelector('#history-share-image').disabled);
  assert.ok(await page.locator('#history-share-image').isVisible());
  const [download] = await Promise.all([page.waitForEvent('download'),page.locator('#history-share-download').click()]);
  assert.match(download.suggestedFilename(),/三星.*\.png$/);
  await tier(page,'history-',phone);
  if (!phone) await shot(page,'record-detail');
  await page.locator('.history-back').click();
  assert.equal(await history.count(),runs.length);
  if (!phone) {
    await rawRow.click();
    await page.locator('[popovertarget="history-title-tier-popover"]').click();
    const tiers = page.locator('#history-title-tier-popover');
    assert.match(await tiers.locator('[aria-current]').innerText(),/精準狙擊手/);
    assert.match(await tiers.locator('[aria-disabled]').innerText(),/選字名家.*注音鍵位模式/);
    assert.match(await tiers.innerText(),/下一階.*鈦金戰艦.*還差/);
    await page.keyboard.press('Escape');
    await page.locator('.history-back').click();
  }
  assert.deepEqual(page.errors,[]);
  await page.close();
}

async function finish(page) {
  await page.locator('#flight-start').click();
  await page.evaluate(() => {
    const g = __flightDebug;
    Object.assign(g,{playedTime:30,kills:9,hp:80,completed:g.required,correct:40,errors:0,
      scoredUnits:24,wrongPicks:0,bestCombo:26,killTimeSum:54,killTimeCount:9,reactionCount:9,reactionSumMs:5400});
    __radarAudit.finish(false,false);
  });
}

async function result(browser, phone) {
  const page = await open(browser,runs,{phone,route:'brief/13'});
  await page.clock.setFixedTime(new Date(at(18,42)));
  await finish(page);
  const chart = page.locator('#flight-trend');
  assert.ok(await chart.evaluate(el => el.offsetTop >= document.querySelector('#flight-share').offsetTop +
    document.querySelector('#flight-share').offsetHeight));
  const selectors = ['#flight-start','#flight-next','#flight-return'];
  const buttons = await Promise.all(selectors.map(s => page.locator(s).boundingBox()));
  assert.ok(buttons.every(rect => Math.abs(rect.y - buttons[0].y) <= 1));
  await layout(page,chart);
  assert.ok(await chart.evaluate(el => el.getBoundingClientRect().bottom <= el.parentElement.getBoundingClientRect().bottom));
  assert.equal(await chart.locator('.sortie-trend-ticks time').last().innerText(),'18:42');
  const series = chart.getByRole('combobox',{name:'趨勢指標'});
  await series.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => __flightDebug.phase),'ended');
  assert.equal(await series.inputValue(),'total');
  await series.selectOption('reaction');
  assert.match(await chart.locator('.sortie-trend-point').last().getAttribute('aria-label'),/18:42.*反應 87/);
  await series.selectOption('total');
  await page.locator('.title-tier-trigger').focus();
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#title-tier-popover').isHidden());
  await page.evaluate(() => document.activeElement.blur());
  await shot(page,phone ? 'result-phone' : 'result-desktop');
  if (!phone) {
    const data = await page.evaluate(() => __shareCard.toDataURL());
    const png = Buffer.from(data.split(',')[1],'base64');
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1080,1350]);
    await fs.writeFile(review('share-card'),png);
  }
  await tier(page,'',phone);
  assert.equal(await page.evaluate(() => __flightDebug.phase),'ended');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => __flightDebug.phase), 'ended');
  await page.locator('#flight-next').click();
  await page.waitForFunction(() => __flightDebug.phase === 'active');
  assert.deepEqual(page.errors,[]);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || '/usr/bin/google-chrome',
    headless:true,args:['--no-sandbox']});
  try {
    for (const games of [[],[legacy]]) {
      const page = await open(browser,games);
      const chart = page.locator('#sortie-history .sortie-trend');
      assert.equal(await chart.locator('.sortie-trend-point').count(),games.length);
      assert.equal(await chart.locator('polyline').count(),0);
      if (!games.length) assert.match(await chart.innerText(),/完成一場出擊後/);
      else assert.equal(await chart.locator('.sortie-trend-ticks').innerText(),'09:03');
      assert.deepEqual(page.errors,[]);
      await page.close();
    }
    for (const phone of [false,true]) {
      await records(browser,phone);
      await result(browser,phone);
    }
    console.log('PASS R28 history, legacy reconstruction, trend, title popovers, result controls, and screenshots on desktop and 390×844 with no console errors');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
