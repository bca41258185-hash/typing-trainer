const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ||
  '/home/box/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const base = process.env.BASE || 'http://127.0.0.1:8766/index.html';

async function open(browser, query, hash, viewport = {width: 1280, height: 720}, {ctx} = {}) {
  const page = await browser.newPage({viewport, ...ctx});
  page.logs = [];
  page.on('pageerror', error => page.logs.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error') page.logs.push(message.text());
  });
  await page.addInitScript(() => {
    // Freeze simulator ticks for injected runs while keeping SVG animations live.
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => callback.name === 'animateFlight' ? 0 : raf(callback);
  });
  await page.goto(base + query + hash);
  return page;
}

const key = 'typing-trainer:v1';
const shot = (page, name) => page.screenshot({
  path: path.join(__dirname, '..', 'review', 'r27-share-result-' + name + '.png'),
  animations: 'disabled'
});
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).pilot.radarBest, key);

async function rules(page) {
  const {scores, titles} = await page.evaluate(() => {
    const {score, title, axes} = __radarAudit;
    const played = {playedTime: 10, kills: 2, hp: 100};
    const scores = [
      score(), score({playedTime: 1, hp: 100, kills: 0}),
      score({...played, speed: 60, acc: 98, attempts: 20, bestCombo: 30, reactionMs: 250, pickCorrect: 9, wrongPicks: 1}),
      score({...played, raw: true, speed: 60, acc: 100, attempts: 0}),
      score({...played, endless: true, endlessDifficulty: 1, hp: 0}),
      score({...played, endless: true, endlessDifficulty: 100}),
      score({...played, lessonIndex: 0}), score({...played, lessonIndex: 21}),
      score({speed: Infinity, acc: NaN, attempts: 1, reactionMs: Infinity, bestCombo: NaN})
    ];
    const name = (values, raw) => title(Object.fromEntries(
      Object.keys(axes).map((axis, i) => [axis, values[i]])
    ), raw).title;
    const dominant = Object.keys(axes).map((_, i) =>
      name(Object.keys(axes).map((_, j) => i === j ? 90 : 50)));
    const titles = [
      name([30, 30, 30, 30, 30, 30]), name([90, 82, 85, 80, 83, 82]),
      ...dominant, name([80, 80, 50, 50, 50, 50]),
      name([97, 100, 86, 88, 100, 71]), name([90, 65, 79, 76, 75, 75]),
      name([100, 100, 55, 55, 55, 55]), name([100, 99, 88, 81, 80, 74]),
      name([65, 60, 55, 50, 45, 40]), name([80, 50, 50, 50, 100, 50], true)
    ];
    return {scores, titles};
  });
  for (const score of scores) {
    assert.equal(Object.keys(score).length, 6);
    assert.ok(Object.values(score).every(n => Number.isFinite(n) && n >= 0 && n <= 100));
  }
  for (const i of [0, 1, 8]) assert.ok(Object.values(scores[i]).every(n => n === 0));
  assert.deepEqual(Object.values(scores[2]).slice(0, 5), [100, 98, 100, 100, 90]);
  assert.equal(scores[3].speed, 50);
  assert.equal(scores[3].accuracy, 0);
  assert.equal(scores[3].pick, 100);
  assert.ok(Math.abs(scores[4].pressure - 6.14) < 1e-9);
  assert.equal(scores[5].pressure, 100);
  assert.ok(Math.abs(scores[6].pressure - 100*(.3 + .7/22)) < 1e-9);
  assert.equal(scores[7].pressure, 100);
  assert.deepEqual(titles, ['新兵', '鈦金戰艦', '閃電突擊手', '精準狙擊手', '連擊狂人',
    '迅雷反射', '選字名家', '鐵壁艦長', '鈦金戰艦', '鈦金戰艦', '鈦金戰艦',
    '鈦金戰艦', '閃電突擊手', '鈦金戰艦', '閃電突擊手']);
}

async function finish(page, overrides = {}, flags = {}) {
  await page.evaluate(({overrides, flags}) => {
    const g = __flightDebug;
    if (g.phase !== 'active') throw Error('Expected active sortie');
    Object.assign(g, {
      playedTime: 30, kills: 9, hp: 100, completed: g.required, correct: 28, errors: 0,
      scoredUnits: 20, wrongPicks: 0, bestCombo: 13, killTimeSum: 54, killTimeCount: 9,
      ...overrides
    });
    __radarAudit.finish(false, flags.abandoned);
  }, {overrides, flags});
}

async function result(page, renderer, endless = false) {
  assert.equal(await page.evaluate(() => window.__renderer), renderer);
  const radar = page.locator('#sortie-radar');
  assert.ok(await radar.isVisible());
  assert.match(await radar.getAttribute('aria-label'), /速度.*正確率.*連擊.*反應.*選字準度.*抗壓/);
  const data = await page.evaluate(() => {
    const {raw, lessonIndex, endlessDifficulty, mission, result} = __flightDebug;
    const {radar, bestCombo, kills, speed, stars} = result;
    const total = __radarAudit.totalScore({scores: radar.scores, raw, bestCombo, kills,
      speed,
      difficulty: mission.endless ? endlessDifficulty/100 : (lessonIndex+1)/22});
    const baseTitle = __radarAudit.title(radar.scores, raw).title;
    const prefix = !mission.endless && stars ? ['', '一', '二', '三'][stars] + '星' : '';
    return {total, previous: radar.previousTotal, title: prefix + baseTitle};
  });
  const format = n => n.toLocaleString('zh-TW');
  assert.equal(await page.locator('.sortie-radar figcaption strong').textContent(), data.title);
  assert.equal(await page.locator('.sortie-score-value').textContent(), format(data.total));
  const status = data.total > data.previous ? '刷新綜合紀錄' :
    data.total === data.previous ? '追平最佳' : '距最佳 ' + format(data.previous - data.total) + ' 分';
  assert.equal(await page.locator('.sortie-score-record').textContent(), data.previous === undefined ?
    '首次紀錄' : status + ' · 最佳 ' + format(data.previous));
  if (endless) {
    assert.match(await page.locator('#flight-description').textContent(), /難度 80/);
  } else {
    assert.match(data.title, /^[一二三]星/);
    assert.ok(await page.locator('.pass-progress').isVisible());
    assert.ok(await page.locator('#flight-next').isVisible());
  }
  assert.ok(await page.locator('#flight-start').isVisible());
  for (const name of ['分享戰績', '下載圖片', '複製挑戰']) {
    assert.ok(await page.getByRole('button', {name, exact: true}).isVisible());
  }
  assert.deepEqual(page.logs, []);
}

async function shareCard(page, filename, endless = false) {
  const {type, width, height, data, challenge, title, speed} = await page.evaluate(async () => {
    const blob = await __shareCard.toBlob();
    const bitmap = await createImageBitmap(blob);
    const {width, height} = bitmap;
    bitmap.close();
    return {type: blob.type, width, height, data: await __shareCard.toDataURL(),
      challenge: __shareCard.challengeText(), speed: __flightDebug.result.speed,
      title: document.querySelector('.sortie-radar strong').textContent};
  });
  assert.equal(type, 'image/png');
  assert.deepEqual([width, height], [1080, 1350]);
  assert.match(data, /^data:image\/png;base64,/);
  const png = Buffer.from(data.split(',')[1], 'base64');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350]);
  assert.ok(challenge.includes(title));
  assert.ok(challenge.includes('宇宙戰艦打字訓練'));
  assert.ok(challenge.includes('https://bca41258185-hash.github.io/typing-trainer/'));
  assert.ok(challenge.includes('每分鐘 ' + speed + (endless ? ' 鍵' : ' 字')));
  if (endless) assert.match(challenge, /無盡難度 80/);
  if (filename) await fs.writeFile(path.join(__dirname, '..', 'review', filename), png);
  assert.deepEqual(page.logs, []);
}

async function shareActions(page) {
  await page.evaluate(() => {
    Object.defineProperties(navigator, {
      canShare: {configurable: true, value: ({files}) => files[0]?.type === 'image/png'},
      share: {configurable: true, value: ({files, text}) => {
        window.sharedResult = {name: files[0].name, text};
      }},
      clipboard: {configurable: true, value: {
        write: async ([item]) => { window.copiedType = (await item.getType('image/png')).type; },
        writeText: async text => { window.copiedResult = text; }
      }}
    });
  });
  const image = page.getByRole('button', {name: '分享戰績', exact: true});
  await image.click();
  assert.match(await page.evaluate(() => sharedResult.name), /^宇宙戰艦-.+\.png$/);
  assert.equal(await page.evaluate(() => sharedResult.text), await page.evaluate(() => __shareCard.challengeText()));
  await page.evaluate(() => { delete navigator.canShare; delete navigator.share; });
  await image.click();
  await page.waitForFunction(() => document.querySelector('#share-status').textContent === '已複製圖片');
  assert.equal(await page.evaluate(() => copiedType), 'image/png');
  const copy = page.getByRole('button', {name: '複製挑戰', exact: true});
  await copy.press('Enter');
  assert.equal(await page.evaluate(() => typeof globalThis.copiedResult), 'undefined');
  await copy.click();
  assert.equal(await page.evaluate(() => copiedResult), await page.evaluate(() => __shareCard.challengeText()));
  const [download] = await Promise.all([page.waitForEvent('download'),
    page.getByRole('button', {name: '下載圖片', exact: true}).click()]);
  assert.match(download.suggestedFilename(), /^宇宙戰艦-.+\.png$/);
  assert.equal(await download.failure(), null);
  assert.deepEqual(page.logs, []);
}

async function layout(page, selectors) {
  const boxes = await page.evaluate(selectors => {
    const rect = selector => {
      const {top, bottom, left, right} = document.querySelector(selector).getBoundingClientRect();
      return {top, bottom, left, right};
    };
    return {
      width: document.documentElement.scrollWidth - innerWidth,
      height: innerHeight, screenWidth: innerWidth, hud: rect('#flight-hud'), card: rect('#flight-message'),
      children: selectors.map(rect)
    };
  }, selectors);
  const {card, children, hud, height, screenWidth} = boxes;
  for (const share of ['#share-image', '#share-download', '#share-challenge']) {
    assert.ok(await page.locator(share).evaluate(el =>
      document.elementFromPoint(el.getBoundingClientRect().x + el.offsetWidth/2,
        el.getBoundingClientRect().y + el.offsetHeight/2) === el));
  }
  assert.ok(boxes.width <= 2 && card.top >= hud.bottom && card.bottom <= height, JSON.stringify(boxes));
  for (const box of children) {
    assert.ok(box.top >= card.top && box.bottom <= card.bottom && box.left >= 0 && box.right <= screenWidth,
      JSON.stringify(boxes));
  }
}

async function campaign(browser, phone = false) {
  const renderer = phone ? 'canvas2d' : 'webgl';
  const page = await open(browser, '?debug=1' + (phone ? '&renderer=2d' : ''), '#brief/13',
    phone ? {width: 390, height: 844} : undefined,
    {ctx: phone ? {isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: 'reduce'} : {}});
  await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  await rules(page);
  await page.locator('#flight-start').click();
  await finish(page, {hp: 59, wrongPicks: 1});
  await result(page, renderer);
  assert.equal(await page.locator('.sortie-best polygon').getAttribute('points'),
    await page.locator('.sortie-scores polygon').getAttribute('points'));
  const storedFirst = await saved(page);
  const missionKey = await page.evaluate(() => 'campaign:' + __flightDebug.mission.id);
  assert.ok(storedFirst.byKey[missionKey].axes.pressure > 0);
  await page.locator('#flight-start').click();
  await finish(page, {scoredUnits: 29, bestCombo: 26, hp: 100, killTimeSum: 37});
  await result(page, renderer);
  assert.ok(await page.locator('.sortie-best polygon').isVisible());
  assert.notEqual(await page.locator('.sortie-best').evaluate(el => getComputedStyle(el).strokeDasharray), 'none');
  assert.match(await page.locator('#sortie-radar').getAttribute('aria-label'), /速度 97（新紀錄）/);
  if (phone) assert.equal(await page.locator('.sortie-reveal').count(), 0);
  else assert.equal(await page.locator('.sortie-sweep').evaluate(el => getComputedStyle(el).animationName), 'sortie-scan');
  await layout(page, ['#sortie-radar', '.sortie-radar figcaption', '.sortie-legend', '.sortie-score-value', '#flight-start', '#flight-next', '#flight-return', '#share-image', '#share-download', '#share-challenge']);
  await shareCard(page, phone ? null : 'r27-share-card.png');
  await shot(page, phone ? 'phone' : 'desktop');
  if (!phone) await shareActions(page);
  const storedSecond = await saved(page);
  assert.equal(storedSecond.byKey[missionKey].axes.speed, 29/30*100);
  await page.reload();
  assert.deepEqual(await saved(page), storedSecond);
  await result(page, renderer);
  assert.deepEqual(await page.evaluate(() => __flightDebug.result.radar.best), storedSecond.byKey[missionKey].axes);
  await page.locator('#flight-start').click();
  await finish(page, {scoredUnits: 50, bestCombo: 99}, {abandoned: true});
  assert.deepEqual(await saved(page), storedSecond);
  await page.goto(base + '?debug=1#records');
  assert.ok(await page.locator('#pilot-radar').isVisible());
  assert.deepEqual(page.logs, []);
  await page.context().close();
}

async function endless(browser, phone = false) {
  const renderer = phone ? 'webgl' : 'canvas2d';
  const page = await open(browser, '?debug=1' + (phone ? '' : '&renderer=2d'), '#endless',
    phone ? {width: 390, height: 844} : undefined,
    {ctx: phone ? {isMobile: true, hasTouch: true, deviceScaleFactor: 1} : {}});
  await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  await page.getByRole('slider', {name: '無盡難度'}).fill('80');
  await page.locator('#endless-input').selectOption('raw');
  await page.locator('[data-drill=han]').click();
  await finish(page, {scoredUnits: 53, bestCombo: 20, hp: 59});
  await result(page, renderer, true);
  assert.match(await page.locator('#sortie-radar').getAttribute('aria-label'), /選字準度 100（不適用）/);
  const record = await saved(page);
  assert.equal(record.byKey.endless.axes.pick,100);
  assert.equal(record.overall.axes.pick,100);
  assert.equal(record.byKey.endless.final, await page.evaluate(() =>
    __radarAudit.finalScore(__flightDebug.result.radar.scores,true)));
  await page.locator('#flight-start').click();
  await finish(page, {scoredUnits: 60, bestCombo: 25});
  await result(page, renderer, true);
  assert.ok(await page.locator('.sortie-best polygon').isVisible());
  await layout(page, ['#sortie-radar', '.sortie-legend', '#flight-description', '#flight-start', '#flight-return', '#share-image', '#share-download', '#share-challenge']);
  await shareCard(page, phone ? null : 'r27-share-card-endless.png', true);
  if (!phone) await shot(page, 'endless');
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
    await endless(browser);
    await endless(browser, true);
    console.log('PASS R27 radar scoring, titles, bests, reload/abandon, desktop WebGL, 2D endless, and 390×844 campaign/endless including reduced motion, PNG exports and share actions');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
