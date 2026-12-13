const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE ||
  '/home/box/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const base = process.env.BASE || 'http://127.0.0.1:8766/index.html';
const review = name => path.join(__dirname, '..', 'review', name + '.png');

async function open(browser, {endless = false, phone = false} = {}) {
  const page = await browser.newPage(phone ?
    {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'} :
    {viewport: {width: 1280, height: 720}, reducedMotion: 'reduce'});
  page.logs = [];
  page.on('pageerror', e => page.logs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') page.logs.push(m.text()); });
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => cb.name === 'animateFlight' ? 0 : raf(cb);
  });
  await page.goto(base + '?debug=1' + (phone || endless ? '&renderer=2d' : '') + (endless ? '#endless' : '#brief/13'));
  await page.locator('#flight-debug').evaluate(el => { el.open = false; });
  if (endless) {
    await page.locator('#endless-input').selectOption('ime');
    await page.locator('[data-drill=han]').click();
  } else await page.locator('#flight-start').click();
  await page.waitForFunction(() => __flightDebug.phase === 'active');
  return page;
}
const finish = (page, extra = {}) => page.evaluate(extra => {
  const g = __flightDebug;
  Object.assign(g, {playedTime: 30, kills: 9, hp: 80, completed: g.required, correct: 40, errors: 0,
    scoredUnits: 24, wrongPicks: 0, bestCombo: 26, killTimeSum: 54, killTimeCount: 9,
    reactionCount: 9, reactionSumMs: 5400, ...extra});
  __radarAudit.finish(false, false);
}, extra);

(async () => {
  const browser = await require('./lib.cjs').launch();
  try {
    // formula
    const p0 = await open(browser);
    const calc = await p0.evaluate(() => __radarAudit.totalScore({
      scores: {speed: 80, accuracy: 100, combo: 80, reaction: 70, pick: 100, pressure: 60},
      speed: 58, bestCombo: 26, kills: 9, difficulty: .5}));
    // mean 81.67*10=816.67 + 348 + 650 + 180 = 1994.67 ×1.5 = 2992
    assert.equal(calc, 2992);
    assert.ok(calc > 100);
    await finish(p0);
    await p0.waitForSelector('.sortie-score-value');
    const value = await p0.locator('.sortie-score-value').textContent();
    assert.match(value, /^[\d,]+$/);
    assert.ok(Number(value.replaceAll(',', '')) > 100, value);
    assert.equal(await p0.locator('.sortie-final').count(), 0);
    assert.equal(await p0.locator('.flight-stars').count(), 0);
    const title = await p0.locator('.sortie-radar strong').first().textContent();
    assert.match(title, /^(一|二|三)星/, title);
    // threshold hidden by default, shown on hover and click
    assert.equal(await p0.locator('#sortie-progress-tip').isHidden(), true);
    assert.ok(!(await p0.locator('#flight-result').innerText()).includes('過關門檻'));
    await p0.locator('#sortie-progress-info').hover();
    assert.equal(await p0.locator('#sortie-progress-tip').isVisible(), true);
    await p0.mouse.move(5, 5);
    assert.equal(await p0.locator('#sortie-progress-tip').isHidden(), true);
    await p0.locator('#sortie-progress-info').click();
    assert.equal(await p0.locator('#sortie-progress-tip').isVisible(), true);
    await p0.keyboard.press('Escape');
    assert.equal(await p0.locator('#sortie-progress-tip').isHidden(), true);
    assert.equal(await p0.evaluate(() => __flightDebug.phase), 'ended');
    // Enter and Space inert, click advances
    await p0.keyboard.press('Enter');
    assert.equal(await p0.evaluate(() => __flightDebug.phase), 'ended');
    await p0.evaluate(() => document.activeElement?.blur());
    await p0.screenshot({path: review('r28-result-desktop')});
    // share card
    const card = await p0.evaluate(async () => (await __shareCard.toDataURL()));
    await fs.writeFile(review('r28-share-card'), Buffer.from(card.split(',')[1], 'base64'));
    const challenge = await p0.evaluate(() => __shareCard.challengeText());
    assert.match(challenge, /綜合分數 [\d,]{4,}/);
    assert.match(challenge, /三星|二星|一星/);
    await p0.keyboard.press('Space');
    assert.equal(await p0.evaluate(() => __flightDebug.phase), 'ended');
    await p0.locator('#flight-next').click();
    await p0.waitForFunction(() => __flightDebug.phase === 'active');
    assert.deepEqual(p0.logs, []);
    // best-run stored with total, legacy compatibility
    const saved = JSON.parse(await p0.evaluate(() => localStorage.getItem('typing-trainer:v1')));
    assert.ok(Number.isFinite(saved.games.at(-1).total) || Number.isFinite(saved.pilot.radarBest.overall.total));
    // endless: no star prefix, score in same place
    const pe = await open(browser, {endless: true});
    await finish(pe);
    await pe.waitForSelector('.sortie-score-value');
    const et = await pe.locator('.sortie-radar strong').first().textContent();
    assert.doesNotMatch(et, /星/);
    assert.equal(await pe.locator('.sortie-progress .sortie-score-value').count(), 1);
    assert.deepEqual(pe.logs, []);
    // phone layout
    const pp = await open(browser, {phone: true});
    await finish(pp);
    await pp.waitForSelector('.sortie-score-value');
    const over = await pp.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(over <= 1, 'phone overflow ' + over);
    await pp.screenshot({path: review('r28-result-phone')});
    assert.deepEqual(pp.logs, []);
    // legacy save with only final
    const pl = await browser.newPage({viewport: {width: 1280, height: 720}});
    pl.logs = [];
    pl.on('pageerror', e => pl.logs.push(String(e)));
    await pl.addInitScript(() => localStorage.setItem('typing-trainer:v1', JSON.stringify({pilot: {radarBest: {
      overall: {final: 70, axes: {speed: 70}}, byKey: {}}}})));
    await pl.goto(base + '?debug=1#brief/13');
    const best = await pl.evaluate(() => __radarAudit.bests());
    assert.equal(best.overall.total, 700);
    assert.deepEqual(pl.logs, []);
    console.log('PASS phase1: uncapped score, star prefix, hover/click threshold, score position, Enter inert, endless, phone, legacy');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
