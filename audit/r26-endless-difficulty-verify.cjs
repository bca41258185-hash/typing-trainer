const assert = require('node:assert/strict');
const path = require('node:path');
const {launch, open} = require('./lib.cjs');

const storageKey = 'typing-trainer:v1';
const review = name => path.join(__dirname, '..', 'review', 'r26-endless-' + name + '.png');
const variants = ['weaver', 'kamikaze', 'shielded', 'launcher', 'splitter'];
const curves = {
  arrivalMin: [-1, .60], arrivalMax: [-1, .60], needTimeMultiplier: [-1, .012],
  capacity: [1, .12], spawnInterval: [-1, .05], replacementInterval: [-1, .025],
  impactSpacing: [-1, .06], tempo: [1, .005], cruiserRate: [1, .012],
  wordLengthBias: [1, .06], sentenceLengthBias: [1, .06], rawKeyBias: [1, .07],
  ramMinTime: [-1, .10], launcherInterval: [-1, .11],
  ...Object.fromEntries(variants.map(key => [key, [1, .04]]))
};

function verifyCurves(grid, byTime) {
  for (const series of grid) {
    for (let i = 0; i < series.length; i++) {
      const row = series[i];
      assert.deepEqual(Object.keys(row).sort(), Object.keys(curves).sort());
      for (const [key, [direction, maxStep]] of Object.entries(curves)) {
        assert.ok(Number.isFinite(row[key]), key);
        if (i === 0) continue;
        const change = (row[key] - series[i - 1][key]) * direction;
        assert.ok(change >= -1e-10 && change <= maxStep,
          `${key}, ${byTime ? 't' : 'd'} step ${i}: ${change}`);
      }
      assert.ok(row.arrivalMax > row.arrivalMin && row.capacity <= 8);
      assert.ok(variants.every(key => row[key] >= 0));
      assert.ok(variants.reduce((total, key) => total + row[key], 0) <= 1);
    }
  }
}

async function briefing(browser) {
  const page = await open(browser, '?debug=1', '#endless');
  const slider = page.getByRole('slider', {name: '無盡難度'});
  const data = await page.evaluate(() => ({
    byDifficulty: [0, 30, 60, 90].map(t => Array.from({length: 100}, (_, i) => __endlessParams(i + 1, t))),
    byTime: [1, 25, 50, 75, 100].map(d => Array.from({length: 301}, (_, t) => __endlessParams(d, t)))
  }));
  verifyCurves(data.byDifficulty, false);
  verifyCurves(data.byTime, true);
  const [opening, , at60] = data.byDifficulty;
  assert.equal(opening[0].capacity, 1);
  assert.ok(data.byTime[0].every(row => variants.every(key => row[key] === 0)));
  assert.ok(opening[49].capacity >= 2.9 && opening[49].capacity <= 3.1);
  assert.ok(opening[99].capacity >= 7 && opening[99].arrivalMin < 9 && opening[99].arrivalMax < 14);
  for (const [t, slice] of [[0, opening], [60, at60]]) {
    console.table([1, 25, 50, 75, 100].map(d => ({
      d, t, ...Object.fromEntries(Object.entries(slice[d - 1]).map(([key, value]) => [key, +value.toFixed(3)]))
    })));
  }

  assert.equal(await slider.inputValue(), '50');
  assert.equal(await slider.getAttribute('aria-valuemin'), '1');
  assert.equal(await slider.getAttribute('aria-valuemax'), '100');
  await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  await page.screenshot({path: review('slider')});
  for (const [key, value] of [['ArrowRight', 51], ['ArrowUp', 52], ['ArrowDown', 51],
    ['ArrowLeft', 50], ['PageDown', 40], ['PageUp', 50]]) {
    await slider.press(key);
    assert.equal(await slider.getAttribute('aria-valuenow'), String(value));
  }
  await slider.fill('7');
  await page.reload();
  assert.equal(await slider.inputValue(), '7');
  for (const badValue of ['garbage', null, -1, 101]) {
    await page.evaluate(([key, value]) => {
      const save = JSON.parse(localStorage.getItem(key));
      save.settings.endlessDifficulty = value;
      localStorage.setItem(key, JSON.stringify(save));
    }, [storageKey, badValue]);
    await page.reload();
    assert.equal(await slider.inputValue(), '50');
  }
  await page.goto(page.url().split('#')[0] + '#brief/0');
  await page.locator('#flight-start').waitFor({state: 'visible'});
  assert.equal(await slider.count(), 0);
  await page.goto(page.url().split('#')[0] + '#settings');
  await page.locator('#flight-difficulty').waitFor({state: 'visible'});
  assert.equal(await slider.count(), 0);
  assert.deepEqual(await page.locator('#flight-difficulty option').allTextContents(), ['休閒', '標準', '極速']);
  await page.locator('#flight-difficulty').selectOption('rapid');
  await page.goto(page.url().split('#')[0] + '#brief/0');
  await page.locator('#flight-start').click();
  assert.deepEqual(await page.evaluate(() => __flightDebug.difficulty), {capacity: 5, arrivalRange: [9, 14]});
  assert.equal(await page.evaluate(() => __flightDebug.endlessDifficulty), undefined);
  assert.deepEqual(page.logs, []);
  await page.context().close();
}

async function sortie(browser, d, renderer, mode = 'ime') {
  const query = '?debug=1' + (renderer === 'canvas2d' ? '&renderer=2d' : '');
  const page = await open(browser, query, '#endless');
  await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  await page.getByRole('slider', {name: '無盡難度'}).fill(String(d));
  await page.locator('#endless-input').selectOption(mode);
  await page.locator('[data-drill=han]').click();
  assert.equal(await page.evaluate(() => window.__renderer), renderer);
  const run = await page.evaluate(() => {
    advanceFlightTest(5);
    const g = __flightDebug;
    return {
      difficulty: g.endlessDifficulty, params: g.endlessParams, capacity: g.capacity,
      expected: __endlessParams(g.endlessDifficulty, g.playedTime),
      enemies: g.enemies.map(e => ({text: e.text, variant: e.variant, approach: e.approachDuration}))
    };
  });
  assert.equal(run.difficulty, d);
  assert.deepEqual(run.params, run.expected);
  assert.equal(run.capacity, run.params.capacity);
  if (d === 1) {
    assert.equal(run.capacity, 1);
    assert.equal(run.enemies.length, 1);
    assert.ok(run.enemies[0].approach >= 24);
    assert.ok(run.enemies.every(e => !e.variant && (mode !== 'ime' || e.text.length === 2)));
  } else {
    assert.ok(run.capacity >= 7 && run.enemies.length >= 4);
    assert.ok(variants.reduce((total, key) => total + run.params[key], 0) >= .75);
    if (mode === 'sentence') assert.ok(run.enemies.every(e => !e.variant));
  }
  if (renderer === 'webgl' && mode === 'ime') {
    await page.screenshot({path: review(d === 1 ? 'low' : 'high')});
    // The saved preference can change independently of the running sortie.
    await page.evaluate(key => {
      const save = JSON.parse(localStorage.getItem(key));
      save.settings.endlessDifficulty = 57;
      localStorage.setItem(key, JSON.stringify(save));
    }, storageKey);
    await page.reload();
    assert.equal(await page.evaluate(() => __flightDebug.endlessDifficulty), d);
  }
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#flight-finish').click();
  assert.match(await page.locator('#flight-description').textContent(), new RegExp('難度 ' + d + '(?!\\d)'));
  const difficulties = await page.evaluate(key => {
    const {games, pilot} = JSON.parse(localStorage.getItem(key));
    return [games.at(-1).endlessDifficulty, pilot.recent.at(-1).endlessDifficulty];
  }, storageKey);
  assert.deepEqual(difficulties, [d, d]);
  assert.deepEqual(page.logs, []);
  await page.context().close();
  console.log(`PASS ${renderer} ${mode}, d=${d}, ${run.enemies.length} live ship(s)`);
}

async function phone(browser) {
  const page = await open(browser, '?debug=1', '#endless', {width: 390, height: 844},
    {ctx: {isMobile: true, hasTouch: true, deviceScaleFactor: 1}});
  await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  const box = await page.getByRole('slider', {name: '無盡難度'}).boundingBox();
  assert.ok(box && box.width >= 160 && box.x >= 0 && box.x + box.width <= 390);
  assert.ok(box.y >= 0 && box.y + box.height <= 844);
  await page.screenshot({path: review('slider-phone')});
  assert.deepEqual(page.logs, []);
  await page.context().close();
}

(async () => {
  const browser = await launch();
  try {
    await briefing(browser);
    await phone(browser);
    for (const renderer of ['webgl', 'canvas2d']) {
      for (const d of [1, 100]) await sortie(browser, d, renderer);
    }
    await sortie(browser, 100, 'canvas2d', 'sentence');
    await sortie(browser, 100, 'canvas2d', 'raw');
    console.log('PASS R26 continuous endless difficulty');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
