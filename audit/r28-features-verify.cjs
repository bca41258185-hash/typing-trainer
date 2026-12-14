const assert = require('node:assert/strict');
const path = require('node:path');
const {launch, open} = require('./lib.cjs');

const topics = {
  daily_spoken: ['日常口語詞語', 80, 'daily-spoken'],
  stocks: ['熱門台股美股', 70, 'stocks'],
  arena: ['傳說對決', 40, 'arena'],
  exhibition: ['展場企劃', 80, 'exhibition']
};
const phase = page => page.evaluate(() => __flightDebug.phase);
const shot = (page, name) => page.screenshot({
  path: path.join(__dirname, '..', 'review', 'r28-' + name + '.png'),
  animations: 'disabled',
  style: '#flight-debug { visibility:hidden; }'
});

async function visit(browser, hash, renderer = '', phone = false) {
  const page = await open(browser, '?debug=1' + renderer, hash,
    phone ? {width: 390, height: 844} : undefined,
    {ctx: phone ? {isMobile: true, hasTouch: true, deviceScaleFactor: 1} : {}});
  await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  return page;
}

async function close(page) {
  assert.deepEqual(page.logs, []);
  await page.context().close();
}

async function finish(page) {
  await page.evaluate(() => {
    const g = __flightDebug;
    assertActive();
    Object.assign(g, {playedTime: 30, kills: 9, hp: 90, completed: g.required, correct: 28, errors: 0,
      scoredUnits: 25, wrongPicks: 0, bestCombo: 19, killTimeSum: 54, killTimeCount: 9});
    __radarAudit.finish();
    function assertActive() {
      if (g.phase !== 'active') throw Error('Expected active sortie');
    }
  });
  assert.equal(await phase(page), 'ended');
}

async function enterGuard(page, selector) {
  await page.keyboard.press('Enter');
  assert.equal(await phase(page), 'ended');
  await page.waitForTimeout(2100);
  await page.keyboard.press('Enter');
  assert.equal(await phase(page), 'ended');
  await page.locator(selector).focus();
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.waitForTimeout(120);
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.equal(await phase(page), 'ended');
  await page.locator(selector).press('Enter');
  assert.equal(await phase(page), 'ended');
}

async function checkTip(page, expected) {
  const tip = page.locator('#sortie-tip');
  assert.ok(await tip.isVisible());
  assert.match(await tip.textContent(), expected);
  const fits = await tip.evaluate(el => {
    const tip = el.getBoundingClientRect();
    const score = document.querySelector('.sortie-score').getBoundingClientRect();
    return tip.left >= 0 && tip.right <= innerWidth && tip.top >= score.bottom && tip.bottom <= innerHeight;
  });
  assert.ok(fits);
}

async function results(browser) {
  const page = await visit(browser, '#brief/13');
  await page.keyboard.press('Enter');
  await page.keyboard.down('Enter');
  await finish(page);
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  assert.equal(await phase(page), 'ended');
  await enterGuard(page, '#flight-next');
  assert.doesNotMatch(await page.locator('#flight-next').textContent(), /Space/);
  await page.locator('text[data-axis=speed]').hover();
  await checkTip(page, /每分鐘/);
  await page.locator('.sortie-zones [data-axis=accuracy]').hover();
  await checkTip(page, /打對的比例/);
  await page.locator('circle[data-axis=reaction]').hover();
  await checkTip(page, /切換反應速度/);
  await shot(page, 'radar-tooltip');
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => __flightDebug.phase), 'ended');
  await page.locator('#flight-next').click();
  assert.equal(await phase(page), 'active');
  assert.equal(await page.evaluate(() => __flightDebug.lessonIndex), 14);
  await finish(page);
  await page.locator('#flight-next').click();
  assert.equal(await phase(page), 'active');
  assert.equal(await page.evaluate(() => __flightDebug.lessonIndex), 15);
  await close(page);

  const phone = await visit(browser, '#endless', '&renderer=2d', true);
  await phone.locator('#endless-input').selectOption('raw');
  await phone.locator('[data-drill=han]').click();
  await finish(phone);
  await enterGuard(phone, '#flight-start');
  await phone.locator('text[data-axis=pick]').tap();
  await checkTip(phone, /鍵位模式不適用/);
  await phone.keyboard.press('Space');
  assert.equal(await phone.evaluate(() => __flightDebug.phase), 'ended');
  await phone.locator('#flight-start').click();
  assert.equal(await phase(phone), 'active');
  await finish(phone);
  await phone.locator('#flight-start').click();
  assert.equal(await phase(phone), 'active');
  await close(phone);
  console.log('PASS campaign and endless result controls, hover zones and phone tap tooltip');
}

async function playTopics(browser) {
  for (const [id, [name, minimum, screenshot]] of Object.entries(topics)) {
    const topic = require('./content/topics/' + id + '.json');
    assert.equal(topic.name, name);
    assert.ok(topic.words.length >= minimum);
    for (const string of [...topic.words, ...topic.sentences, ...topic.passages]) {
      assert.doesNotMatch(string, /[A-Za-z0-9]/);
    }
    const page = await visit(browser, '#brief/13', '&renderer=2d');
    const picker = page.locator('#brief-topic');
    assert.ok((await picker.locator('option').allTextContents()).some(option => option.startsWith(name + ' · ')));
    await picker.selectOption(id);
    assert.equal(await picker.inputValue(), id);
    await page.locator('#flight-start').click();
    const spawned = await page.evaluate(() => {
      stepFlight(3);
      return __flightDebug.enemies.filter(enemy => !enemy.extra).map(enemy => enemy.text);
    });
    assert.ok(spawned.length > 0 && spawned.every(text => topic.words.includes(text)), spawned.join('、'));
    await shot(page, screenshot);
    for (const [level, field] of [[14, 'sentences'], [15, 'passages']]) {
      await page.goto(page.url().split('#')[0] + '#brief/' + level);
      assert.equal(await picker.inputValue(), id);
      await page.locator('#flight-start').click();
      const line = await page.evaluate(() => __flightDebug.enemies[0].line.join(''));
      assert.ok(topic[field].includes(line));
    }
    await page.goto(page.url().split('#')[0] + '#endless');
    await page.locator('#endless-input').selectOption('ime');
    await page.locator('#endless-topic').selectOption(id);
    await page.locator('[data-drill=han]').click();
    assert.ok(topic.words.includes(await page.evaluate(() => __flightDebug.enemies[0].text)));
    await close(page);
  }
  console.log('PASS four pure Chinese topics in campaign and endless, with word, sentence and essay targets');
}

async function battleship(browser, renderer, phone = false, raw = false) {
  const page = await visit(browser, '#endless', renderer === 'canvas2d' ? '&renderer=2d' : '', phone);
  await page.locator('#endless-input').selectOption('ime');
  await page.locator('#endless-topic').selectOption('daily_spoken');
  if (raw) await page.locator('#endless-input').selectOption('raw');
  await page.locator('[data-drill=han]').click();
  assert.equal(await page.evaluate(() => window.__renderer), renderer);
  const spawn = await page.evaluate(() => {
    const g = __flightDebug;
    advanceFlightTest(4);
    const normal = g.enemies.find(enemy => !enemy.extra && !enemy.units);
    const normalWidth = normal.screen.hull.right - normal.screen.hull.left;
    advanceFlightTest(11.99);
    const early = g.enemies.some(enemy => enemy.type === 'battleship');
    // Clear a lane via the input path to make room in the standard-difficulty sortie.
    // A splitter replaces itself with two escorts and leaves no room for the
    // flagship. Clear a non-splitting lane using the same input path.
    const target = g.enemies.find(enemy => !enemy.extra && enemy.variant !== 'splitter');
    const input = document.querySelector('#flight-input');
    g.movementAudit.setFlightLock(target);
    if (g.raw) {
      for (const code of target.codes) {
        input.dispatchEvent(new KeyboardEvent('keydown', {key: 'a', code, bubbles: true, cancelable: true}));
      }
    } else {
      input.value = target.text;
      input.dispatchEvent(new InputEvent('input', {bubbles: true, data: target.text}));
    }
    advanceFlightTest(12.5);
    const ship = g.enemies.find(enemy => enemy.type === 'battleship');
    return {early, normalWidth, text: ship?.text, duration: ship?.approachDuration,
      live: g.enemies.map(({text,type,variant}) => ({text,type,variant})), errors: g.errors};
  });
  assert.ok(!spawn.early && spawn.duration >= 45, JSON.stringify(spawn));
  assert.ok(topics.daily_spoken && require('./content/topics/daily_spoken.json').sentences.includes(spawn.text));
  assert.match(spawn.text, /^.{12,26}[。！？]$/u);
  const layout = await page.evaluate(() => {
    stepFlight(4);
    const g = __flightDebug;
    const ship = g.enemies.find(enemy => enemy.type === 'battleship');
    const width = hull => hull.right - hull.left;
    const bounds = ship.screen.hull;
    const stage = document.querySelector('#flight-stage').getBoundingClientRect();
    const tag = ship.tag.getBoundingClientRect();
    const overlaps = (a, b) => Math.min(a.right,b.right) > Math.max(a.left,b.left) &&
      Math.min(a.bottom,b.bottom) > Math.max(a.top,b.top);
    return {
      width: width(bounds),
      hullFits: bounds.left >= 0 && bounds.right <= stage.width && bounds.top >= 0 && bounds.bottom <= stage.height,
      tagFits: tag.left >= 0 && tag.right <= innerWidth && tag.top >= 0 && tag.bottom <= innerHeight,
      covered: g.enemies.some(enemy => enemy !== ship && overlaps(tag, enemy.tag.getBoundingClientRect())),
      progress: ship.approachProgress
    };
  });
  if (!phone && !raw && renderer === 'webgl') await shot(page, 'endless-battleship');
  assert.ok(layout.width > spawn.normalWidth * 1.2 && layout.hullFits && layout.tagFits && !layout.covered && layout.progress < .2,
    JSON.stringify({...layout, normalWidth: spawn.normalWidth}));
  const damage = await page.evaluate(() => {
    const g = __flightDebug;
    const ship = g.enemies.find(enemy => enemy.type === 'battleship');
    const before = {score: g.score, kills: g.kills};
    g.movementAudit.setFlightLock(ship);
    const input = document.querySelector('#flight-input');
    const send = value => {
      if (g.raw) input.dispatchEvent(new KeyboardEvent('keydown', {key:'a', code:value, bubbles:true, cancelable:true}));
      else {
        input.value = value;
        input.dispatchEvent(new InputEvent('input', {bubbles:true, data:value}));
      }
    };
    const sequence = g.raw ? ship.codes : Array.from(ship.text);
    sequence.slice(0, -1).forEach(send);
    const survived = g.enemies.includes(ship);
    send(sequence.at(-1));
    return {survived, destroyed: !g.enemies.includes(ship), score: g.score - before.score,
      kills: g.kills - before.kills, feedback: document.querySelector('#flight-toast').textContent};
  });
  assert.ok(damage.survived && damage.destroyed && damage.score >= 500 && damage.kills === 1,
    JSON.stringify(damage));
  assert.match(damage.feedback, /大戰艦擊墜/);
  await close(page);
  console.log('PASS normal endless battleship spawn, scale, approach and full sentence in ' +
    renderer + (phone ? ' at 390×844' : '') + (raw ? ' with raw keys' : ' with IME'));
}

(async () => {
  const browser = await launch();
  try {
    if (!process.argv.includes('--battleship-only')) {
      await results(browser);
      await playTopics(browser);
    }
    await battleship(browser, 'webgl');
    await battleship(browser, 'canvas2d');
    await battleship(browser, 'webgl', true);
    await battleship(browser, 'canvas2d', true, true);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
