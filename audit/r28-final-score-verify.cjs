const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ||
  '/home/box/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const base = process.env.BASE || 'http://127.0.0.1:8766/index.html';
const key = 'typing-trainer:v1';
const review = name => path.join(__dirname, '..', 'review', 'r28-' + name + '.png');
const format = value => value.toLocaleString('zh-TW');
const bests = page => page.evaluate(() => __radarAudit.bests());

async function open(browser, {endless = false, phone = false, legacy = false} = {}) {
  const page = await browser.newPage(phone ?
    {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'} :
    {viewport: {width: 1280, height: 720}});
  page.logs = [];
  page.on('pageerror', error => page.logs.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error') page.logs.push(message.text());
  });
  await page.addInitScript(({key, legacy}) => {
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => callback.name === 'animateFlight' ? 0 : raf(callback);
    if (legacy && !localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({pilot: {radarBest: {
        overall: {axes: {speed: 100}}, byKey: {endless: {axes: {accuracy: 100}}}
      }}}));
    }
  }, {key, legacy});
  await page.goto(base + '?debug=1' + (phone || endless ? '&renderer=2d' : '') +
    (endless ? '#endless' : '#brief/13'));
  await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  return page;
}

async function formula(page) {
  const values = await page.evaluate(() => {
    const {finalScore} = __radarAudit;
    const axes = {speed: 21, accuracy: 31, combo: 41, reaction: 51, pick: 100, pressure: 61};
    const rounding = {...axes, pressure: 59};
    return [finalScore(axes), finalScore(axes, true), finalScore(rounding, true),
      finalScore(), finalScore({}), finalScore({speed: NaN, accuracy: Infinity, pick: 60})];
  });
  assert.deepEqual(values, [51, 41, 41, 0, 0, 10]);
  assert.ok(values.every(value => Number.isInteger(value) && value >= 0 && value <= 100));
}

async function finish(page, overrides = {}, abandoned = false) {
  return page.evaluate(({overrides, abandoned}) => {
    const g = __flightDebug;
    if (g.phase !== 'active') throw Error('Expected active sortie');
    Object.assign(g, {playedTime: 30, kills: 9, hp: 59, completed: g.required, correct: 28, errors: 0,
      scoredUnits: 20, wrongPicks: 1, bestCombo: 13, killTimeSum: 54, killTimeCount: 9, ...overrides});
    __radarAudit.finish(false, abandoned);
    return g.mission.endless ? 'endless' : 'campaign:' + g.mission.id;
  }, {overrides, abandoned});
}

async function result(page, record, endless = false) {
  const data = await page.evaluate(() => {
    const {raw, lessonIndex, endlessDifficulty, scoredUnits, result, mission} = __flightDebug;
    const {radar, playedTime, bestCombo, kills, stars} = result;
    const speed = scoredUnits*60/Math.max(1, playedTime);
    const difficulty = mission.endless ? endlessDifficulty/100 : (lessonIndex+1)/22;
    return {raw, scores: radar.scores, final: radar.final, total: radar.total, stars, speed, bestCombo, kills,
      difficulty, calculated: __radarAudit.totalScore({scores: radar.scores, raw, speed, bestCombo, kills, difficulty})};
  });
  const axes = Object.entries(data.scores).filter(([axis]) => !data.raw || axis !== 'pick');
  const mean = axes.reduce((total, [, score]) => total + score, 0) / axes.length;
  assert.equal(data.final, Math.round(mean));
  const expected = Math.round((mean*10 + Math.round(data.speed*6) + data.bestCombo*25 + data.kills*20) *
    (1 + data.difficulty));
  assert.equal(data.calculated, expected);
  assert.equal(data.total, expected);
  assert.equal(await page.locator('.sortie-score-value').textContent(), format(expected));
  assert.equal(await page.locator('.sortie-score-record').textContent(),
    typeof record === 'function' ? record(expected) : record);
  const title = await page.locator('.sortie-radar strong').textContent();
  assert.match(title, endless ? /^(?![一二三]星).+/ : new RegExp('^' + ['','一','二','三'][data.stars] + '星'));
  const selectors = ['.sortie-radar figcaption', '#sortie-radar', '.sortie-score-value',
    '#flight-start', '#flight-return', '#share-image', '#share-download', '#share-challenge',
    ...(endless ? ['#flight-description'] : ['.pass-progress', '#flight-next'])];
  if (data.raw) assert.ok(await page.locator('#sortie-radar .sortie-score').filter({hasText: '不適用'}).isVisible());
  if (endless) assert.match(await page.locator('#flight-description').textContent(), /難度 80/);
  const layout = await page.evaluate(selectors => {
    const card = document.querySelector('#flight-message').getBoundingClientRect();
    const rects = selectors.map(selector => document.querySelector(selector).getBoundingClientRect());
    return {overflow: document.documentElement.scrollWidth - innerWidth,
      fits: rects.every(rect => rect.width > 0 && rect.height > 0 && rect.left >= 0 &&
        rect.right <= innerWidth && rect.top >= card.top && rect.bottom <= Math.min(innerHeight, card.bottom)),
      scoreAboveRadar: rects[0].bottom <= rects[1].top};
  }, selectors);
  assert.ok(layout.overflow <= 2 && layout.fits && layout.scoreAboveRadar, JSON.stringify(layout));
  assert.deepEqual(page.logs, []);
  return expected;
}

const run = async (page, overrides) => {
  await page.locator('#flight-start').click();
  return finish(page, overrides);
};
const shot = (page, name) => page.screenshot({path: review(name), animations: 'disabled'});

async function campaign(browser, phone = false) {
  const page = await open(browser, {phone});
  await formula(page);
  const mission = await run(page);
  assert.equal(await page.evaluate(() => window.__renderer), phone ? 'canvas2d' : 'webgl');
  const first = await result(page, '首次紀錄');
  const improved = {scoredUnits: 29, bestCombo: 26, hp: 100, killTimeSum: 37, wrongPicks: 0};
  if (!phone) await page.context().setOffline(true);
  await run(page, improved);
  const high = await result(page, '刷新綜合紀錄 · 最佳 ' + format(first));
  assert.ok(high > first);
  await shot(page, phone ? 'result-phone' : 'result-desktop');
  if (!phone) {
    const card = await page.evaluate(async () => ({
      bytes: Array.from(new Uint8Array(await (await __shareCard.toBlob()).arrayBuffer())),
      challenge: __shareCard.challengeText()
    }));
    const png = Buffer.from(card.bytes);
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350]);
    assert.ok(card.challenge.includes('綜合分數 ' + format(high)));
    await fs.writeFile(review('share-card'), png);
    await page.context().setOffline(false);
  }
  await run(page, improved);
  await result(page, '追平最佳 · 最佳 ' + format(high));
  // A lower total with a higher combo must not turn the single-run best into mixed axis maxima.
  await run(page, {bestCombo: 30});
  await result(page, score => {
    assert.ok(score < high);
    return '距最佳 ' + format(high - score) + ' 分 · 最佳 ' + format(high);
  });
  const recorded = await bests(page);
  assert.equal(recorded.byKey[mission].total, high);
  assert.equal(recorded.overall.total, high);
  assert.ok(await page.evaluate(mission => {
    const {axes, final} = __radarAudit.bests().byKey[mission];
    const lowerRun = __flightDebug.result.radar.scores;
    const mixed = Object.fromEntries(Object.entries(axes).map(([key, score]) => [key, Math.max(score, lowerRun[key])]));
    return lowerRun.combo > axes.combo && __radarAudit.finalScore(axes) === final &&
      __radarAudit.finalScore(mixed) > final;
  }, mission));
  await page.reload();
  await page.locator('.sortie-score-value').waitFor();
  assert.deepEqual(await bests(page), recorded);
  await page.locator('#flight-start').click();
  await finish(page, {scoredUnits: 60, bestCombo: 30}, true);
  assert.deepEqual(await bests(page), recorded);
  assert.deepEqual(page.logs, []);
  await page.context().close();
}

async function endless(browser, legacy) {
  const page = await open(browser, {endless: true, legacy});
  if (legacy) {
    const old = await bests(page);
    assert.deepEqual(old.overall, {axes: {speed: 100}, final: 17, total: 170});
    assert.deepEqual(old.byKey.endless, {axes: {accuracy: 100}, final: 17, total: 170});
  } else {
    // The key already has an axis record, but both entries store only a legacy composite.
    await page.evaluate(key => {
      const save = JSON.parse(localStorage.getItem(key) || '{}');
      save.pilot = {radarBest: {overall: {final: 100}, byKey: {endless: {final: 100, axes: {accuracy: 100}}}}};
      localStorage.setItem(key, JSON.stringify(save));
    }, key);
    await page.reload();
    await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  }
  await page.getByRole('slider', {name: '無盡難度'}).fill('80');
  await page.locator('#endless-input').selectOption('raw');
  await page.locator('[data-drill=han]').click();
  await finish(page, {scoredUnits: 53, bestCombo: 20});
  assert.equal(await page.evaluate(() => window.__renderer), 'canvas2d');
  const score = await result(page, '刷新綜合紀錄 · 最佳 ' + (legacy ? '170' : '1,000'), true);
  assert.equal((await bests(page)).byKey.endless.total, score);
  assert.equal((await bests(page)).overall.total, score);
  if (legacy) await shot(page, 'result-endless');
  await page.context().close();
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  try {
    await campaign(browser);
    await campaign(browser, true);
    await endless(browser, true);
    await endless(browser, false);
    console.log('PASS R28 composite formula, campaign and raw endless results, records, legacy saves, offline PNG, and desktop/2D/phone layout');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
