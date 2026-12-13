const assert = require('node:assert/strict');
const {launch,open} = require('./lib.cjs');

async function verify(browser,quality) {
  const flat = quality === '2d';
  const page = await open(browser,'?debug=1&variants=none'+(flat?'&renderer=2d':''),'#endless',
    {width:720,height:480},{init:() => {
      let seed = 31;
      Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296;
    }});
  await page.addStyleTag({content:'#flight-debug{display:none!important}'});
  if (!flat) await page.locator('#flight-quality').evaluate((el,value) => {
    el.value = value;
    el.dispatchEvent(new Event('change'));
  },quality);
  await page.fill('#endless-difficulty','76');
  await page.selectOption('#endless-input','ime');
  await page.selectOption('#endless-topic','daily_spoken');
  await page.click('[data-drill=han]');
  const state = await page.evaluate(() => {
    advanceFlightTest(2.7);
    return {mode:__renderer,phase:__flightDebug.phase,count:__flightDebug.enemies.length,
      aces:THREE.ACESFilmicToneMapping,srgb:THREE.sRGBEncoding,info:__r31};
  });
  assert.equal(state.mode,flat?'canvas2d':'webgl');
  assert.equal(state.phase,'active');
  assert.ok(state.count>0);
  if (!flat) {
    const r = state.info;
    const low = quality === 'low';
    assert.equal(r.low,low);
    assert.equal(r.tone,state.aces);
    assert.equal(r.encoding,state.srgb);
    assert.ok(r.environment);
    assert.deepEqual(r.objects,['primary-star','atmosphere','nebula']);
    assert.equal(r.lights,low?1:3);
    assert.equal(r.enemies.length,state.count);
    function checkHull(hull) {
      assert.match(hull.material,/^Mesh(Standard|Physical)Material$/);
      assert.ok(hull.map && hull.roughness && hull.emission,hull.type);
      assert.equal(hull.size,low?128:512);
      assert.equal(hull.bump,!low);
    }
    [r.player,...r.enemies].forEach(checkHull);
    const impact = await page.evaluate(() => {
      const g = __flightDebug;
      for (const e of [...g.enemies]) g.movementAudit.removeEnemy(e);
      const ship = __spawnBattleship();
      g.movementAudit.setFlightLock(ship);
      stepFlight(2);
      const input = document.querySelector('#flight-input');
      window.fire = (e,text) => {
        g.movementAudit.setFlightLock(e);
        for (const ch of text) {
          input.value = ch;
          input.dispatchEvent(new InputEvent('input',{bubbles:true,data:ch}));
        }
      };
      fire(ship,ship.text[0]);
      stepFlight(.2);
      return __r31;
    });
    const flagship = impact.enemies.find(e => e.type === 'battleship');
    checkHull(flagship);
    if (!low) assert.equal(flagship.shield,'ShaderMaterial');
    assert.ok(impact.flash);
    if (!low) {
      // Cycle the pools repeatedly, including replacement spawns and simultaneous impacts.
      const samples = await page.evaluate(() => {
        const g = __flightDebug, samples = [];
        for (let i=0;i<60;i++) {
          const e = g.enemies[0];
          if (e) fire(e,e.text.slice(e.progress));
          stepFlight(.5);
          if (__renderer !== 'webgl' || g.phase !== 'active') throw Error('Battle stopped');
          if (i%10 === 9) samples.push({...__r31.memory,lights:__r31.lights,kills:g.kills});
        }
        return samples;
      });
      console.table(samples);
      assert.ok(samples.at(-1).kills>samples[0].kills+10);
      for (const sample of samples) {
        assert.equal(sample.lights,3);
        assert.ok(sample.geometries>0 && sample.geometries<=48);
        assert.ok(sample.textures>0 && sample.textures<=18);
      }
      for (const key of ['geometries','textures']) {
        const last = samples.slice(-3).map(s=>s[key]);
        assert.equal(Math.max(...last),Math.min(...last),key+' did not stabilize');
      }
    }
  }
  assert.deepEqual(page.logs.filter(line=>/^(error:|PAGEERROR:|REQFAIL:)/.test(line)),[]);
  console.log('PASS R31',quality);
  await page.context().close();
}
(async () => {
  const browser = await launch();
  try {
    for (const quality of ['low','2d','high']) await verify(browser,quality);
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
