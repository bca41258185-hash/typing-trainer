const assert = require('node:assert/strict');
const {launch, open} = require('./lib.cjs');

async function measure(browser, renderer) {
  const page = await open(browser, '?debug=1&variants=none' + (renderer === 'webgl' ? '' : '&renderer=2d'),
    '#endless', {width: 720, height: 480});
  await page.locator('#flight-debug').evaluate(el => el.open = false);
  await page.getByRole('slider', {name:'無盡難度'}).fill('90');
  await page.selectOption('#endless-input','ime');
  await page.selectOption('#endless-topic','daily_spoken');
  await page.click('[data-drill=han]');
  assert.equal(await page.evaluate(() => window.__renderer), renderer);
  const data = await page.evaluate(() => {
    const g = __flightDebug;
    const {removeEnemy, setFlightLock} = g.movementAudit;
    const escorts = () => g.enemies.filter(e => e.type !== 'battleship' && e.text.length < 6);
    // Isolate the spawn clock from kill replacements and capacity during sampling.
    const clear = () => escorts().forEach(e => removeEnemy(e));
    function sample() {
      const times = [];
      for (let i = 0; i < 200 && times.length < 6; i++) {
        testFrame(50);
        for (const e of escorts()) times.push(e.spawnedAt);
        clear();
      }
      if (times.length !== 6) throw Error('spawn stalled');
      return (times.at(-1)-times[0])/5;
    }
    testFrame();
    const before = sample();
    const ship = __spawnBattleship();
    if (!ship) throw Error('missing battleship');
    const during = sample();
    let peak = 0;
    for (let i = 0; i < 80; i++) {
      testFrame(50);
      peak = Math.max(peak, escorts().length);
    }
    const progress = ship.approachProgress;
    clear();
    setFlightLock(ship);
    const input = document.querySelector('#flight-input');
    for (const ch of ship.text) {
      input.value = ch;
      input.dispatchEvent(new InputEvent('input',{data:ch,bubbles:true}));
    }
    if (g.enemies.includes(ship)) throw Error('battleship survived input');
    const after = sample();
    stepFlight(2);
    const restored = escorts().length;
    if (__spawnBattleship()) throw Error('flagship entered a crowded field');
    // Reuse a normal ship with a six-character target, then simulate departure without a kill.
    const long = escorts().at(-1);
    long.text = ship.text.slice(0,6);
    clear();
    const longInterval = sample();
    if (!g.enemies.includes(long)) throw Error('long target departed too early');
    removeEnemy(long);
    const departed = sample();
    return {before,during,after,ratio:during/before,peak,progress,restored,longInterval,departed};
  });
  assert.ok(data.ratio >= 1.8 && Math.abs(data.after/data.before-1) < .2, JSON.stringify(data));
  assert.ok(data.peak === 2 && data.progress > 0 && data.restored > 2, JSON.stringify(data));
  assert.ok(data.longInterval >= 1.8*data.departed && Math.abs(data.departed/data.after-1) < .2, JSON.stringify(data));
  assert.deepEqual(page.logs.filter(line => /^(error:|PAGEERROR:)/.test(line)), []);
  await page.context().close();
  console.log('PASS', renderer, Object.fromEntries(Object.entries(data).map(([k,v]) => [k,+v.toFixed(3)])));
}

(async () => {
  const browser = await launch();
  try {
    for (const renderer of ['webgl','canvas2d']) await measure(browser,renderer);
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
