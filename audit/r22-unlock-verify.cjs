const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { launch, open, BASE } = require('/workspace/typing-trainer/audit/lib.cjs');

const root = path.resolve(__dirname, '..');
const key = 'typing-trainer:v1';
const desktop = { width: 1280, height: 720 };
const phone = { width: 390, height: 844 };
const partial = {
  campaign: { stars: { 'zy-01': 3 } },
  lessons: { zy: { 'zy2-02': { passed: true } } }
};

function verifySource() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const head = execFileSync('git', ['show', '8918432:index.html'], { cwd: root, encoding: 'utf8' });
  const three = /<script id="three-lib"[^>]*>[\s\S]*?<\/script>/;
  assert.ok(three.test(html));
  assert.equal(html.match(three)[0], head.match(three)[0]);
  const arch = /const ARCH_CONTENT = (\{[\s\S]*?\n  \});/;
  assert.equal(html.match(arch)[0], head.match(arch)[0]);
  assert.deepEqual(JSON.parse(html.match(arch)[1]),
    JSON.parse(fs.readFileSync(path.join(root, 'arch-content.json'), 'utf8')));
  assert.match(html, /function lastUnlocked\(\) \{\s*return MISSIONS\.length - 1;/);
  assert.ok(html.includes(`const STORAGE_KEY = "${key}";`));
  assert.doesNotMatch(html.replace(three, ''), /解鎖|🔒|\.mission-node:disabled|\.map-route\.locked/);
  console.log('PASS source invariants: three-lib, ARCH_CONTENT, storage key, full campaign access');
}

function mapNode(page, index) {
  return page.locator(`.mission-node[data-mission="${index}"]`);
}

async function assertBrief(page, index) {
  await page.waitForFunction(index => location.hash === '#brief/' + index
    && window.__flightDebug?.phase === 'briefing'
    && window.__flightDebug.lessonIndex === index, index, { timeout: 5000 });
}

async function cleanClose(page) {
  assert.deepEqual(page.logs, []);
  await page.context().close();
}

async function verifyMap(browser, label, save, suggested) {
  const storageState = save === undefined ? undefined : {
    cookies: [],
    origins: [{ origin: new URL(BASE).origin, localStorage: [{ name: key, value: JSON.stringify(save) }] }]
  };
  const page = await open(browser, '?debug=1', '#map', desktop,
    { ctx: { storageState, reducedMotion: 'reduce' } });
  await page.locator('#flight-debug').evaluate(details => { details.open = false; });
  const panel = page.locator('#flight-panel');
  await page.locator('.star-map').waitFor();
  assert.equal(await panel.locator('.mission-node').count(), 22);
  assert.equal(await panel.locator('.locked,.mission-node:is([disabled],[aria-disabled],[title],[aria-description])').count(), 0);
  assert.doesNotMatch(await panel.textContent(), /🔒|解鎖|先完成/);
  assert.equal(await panel.locator('.frontier').getAttribute('data-mission'), String(suggested));

  for (let index = 0; index < 22; index++) {
    await mapNode(page, index).click({ timeout: 5000 });
    await assertBrief(page, index);
    await page.locator('#flight-return').click();
    await page.locator('.star-map').waitFor();
  }

  // Force a save through the real view toggle and check both legacy record formats.
  await page.locator('#map-view-toggle').click();
  assert.equal(await panel.locator('.mission-grid .mission-node').count(), 22);
  assert.equal(await panel.locator('.mission-node:is([disabled],[aria-disabled])').count(), 0);
  if (save === partial) {
    assert.equal(await mapNode(page, 0).locator('small').textContent(), '★★★');
    assert.equal(await mapNode(page, 1).locator('small').textContent(), '★ 舊課程已完成');
  }
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  assert.deepEqual(stored.campaign.stars, save?.campaign?.stars ?? {});
  assert.deepEqual(stored.lessons.zy, save?.lessons?.zy ?? {});
  await mapNode(page, 21).click();
  await assertBrief(page, 21);
  await cleanClose(page);
  console.log(`PASS ${label}: all 22 star-map nodes open, list enabled, records preserved`);
}

async function verifyResult(browser, { query, index, win }) {
  const page = await open(browser, query, '#brief/' + index, desktop);
  await assertBrief(page, index);
  await page.locator('#flight-debug').evaluate(details => { details.open = false; });
  await page.locator('#flight-start').click();
  const result = await page.evaluate(win => {
    const game = window.__flightDebug;
    const input = document.getElementById('flight-input');
    if (!win) {
      window.stepFlight(4);
      const impact = document.getElementById('flight-sim-impact');
      for (let hit = 0; hit < 10 && game.phase === 'active'; hit++) impact.click();
      return game.result;
    }
    // The perfect bot from /tmp/a2.cjs, using actual raw-key input for mission 0.
    for (let step = 0; game.phase === 'active' && step < 4000; step++) {
      window.stepFlight(.25);
      if (game.phase !== 'active') break;
      const enemy = game.lock || game.enemies.filter(e => e.entry >= 0).sort((a, b) => a.z - b.z)[0];
      const code = enemy?.codes[enemy.rawOffset];
      if (code) input.dispatchEvent(new KeyboardEvent('keydown', {
        code, key: code === 'Space' ? ' ' : 'a', bubbles: true, cancelable: true
      }));
    }
    return game.result;
  }, win);
  assert.equal(result?.won, win);
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  assert.equal(stored.games.length, 1);
  assert.equal(stored.games[0].won, win);
  if (win) assert.deepEqual(stored.campaign.stars, { 'zy-01': 3 });
  else assert.deepEqual(stored.campaign.stars, {});
  const progress = page.getByRole('progressbar', { name: /過關進度/ });
  assert.equal(await progress.getAttribute('aria-valuenow'), Math.min(result.completion, result.acc).toFixed(2));
  const next = page.locator('#flight-next');
  assert.ok(await next.isVisible());
  if (index === 21) {
    assert.ok(await next.isDisabled());
    assert.equal(await next.getAttribute('title'), '已是戰役最終關');
  } else {
    await next.click();
    await assertBrief(page, index + 1);
  }
  await cleanClose(page);
  console.log(`PASS ${query} mission ${index}: ${win ? 'win, 3 stars saved' : 'loss'}, next ${index === 21 ? 'disabled' : 'opens briefing'}`);
}

async function screenshots(browser) {
  const desktopPage = await open(browser, '', '#map', desktop);
  await desktopPage.locator('.star-map').waitFor();
  await desktopPage.screenshot({ path: path.join(root, 'review/r22-map-open.png') });
  // Exercise the regular star-map travel animation to a previously locked node.
  await mapNode(desktopPage, 21).click();
  await desktopPage.waitForURL('**/index.html#brief/21');
  await cleanClose(desktopPage);

  const phonePage = await open(browser, '', '#map', phone,
    { ctx: { isMobile: true, hasTouch: true } });
  await phonePage.locator('.mission-grid').first().waitFor();
  await phonePage.locator('#map-view-toggle').tap();
  await phonePage.locator('.star-map').waitFor();
  await phonePage.screenshot({ path: path.join(root, 'review/r22-map-open-phone.png') });
  await cleanClose(phonePage);
  console.log('PASS animated travel and desktop / phone star-map screenshots');
}

async function verifyResume(browser) {
  const page = await open(browser, '?debug=1&renderer=2d', '#brief/10', desktop);
  await assertBrief(page, 10);
  await page.locator('#flight-debug').evaluate(details => { details.open = false; });
  await page.locator('#flight-start').click();
  const before = await page.evaluate(() => {
    window.stepFlight(4);
    return window.__flightDebug.playedTime;
  });
  await page.reload();
  const after = await page.evaluate(() => {
    const game = window.__flightDebug;
    const restored = game.playedTime;
    window.stepFlight(1);
    return { restored, advanced: game.playedTime, phase: game.phase, index: game.lessonIndex,
      renderer: window.__renderer };
  });
  assert.equal(after.restored, before);
  assert.ok(after.advanced > before && Number.isFinite(after.advanced));
  assert.equal(after.phase, 'active');
  assert.equal(after.index, 10);
  assert.equal(after.renderer, 'canvas2d');
  await cleanClose(page);
  console.log('PASS fresh mission 10 reloads and resumes in Canvas 2D');
}

async function main() {
  verifySource();
  const browser = await launch();
  try {
    await verifyMap(browser, 'fresh storage', undefined, 0);
    await verifyMap(browser, 'partial legacy save', partial, 2);
    await verifyMap(browser, 'empty save', {}, 0);
    for (const index of [21, 10]) {
      const page = await open(browser, '?debug=1', '#brief/' + index, desktop);
      await assertBrief(page, index);
      await cleanClose(page);
    }
    console.log('PASS fresh direct briefings #brief/21 and #brief/10');
    await verifyResume(browser);
    await verifyResult(browser, { query: '?debug=1', index: 0, win: true });
    await verifyResult(browser, { query: '?debug=1&unlock=all', index: 0, win: true });
    await verifyResult(browser, { query: '?debug=1&renderer=2d', index: 0, win: false });
    await verifyResult(browser, { query: '?debug=1', index: 21, win: false });
    await screenshots(browser);
    console.log('PASS all browser console checks');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
