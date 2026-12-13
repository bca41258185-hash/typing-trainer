const assert = require('node:assert/strict');
const {launch,open} = require('./lib.cjs');

function seedRandom() {
  let seed = 32;
  Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296;
}

async function checkWarp(page,flat,reduced=false) {
  const run = await page.evaluate(()=>{
    const samples = [];
    for (let i=0;i<22;i++) {
      stepFlight(.05);
      const s = __r32;
      samples.push({z:s.warpZ,returns:s.warpReturns,fov:s.fovCurrent,
        lines:s.warpStreaks,pool:s.debrisPool,active:s.activeDebris});
    }
    return {samples,sky:__r32};
  });
  const {samples,sky} = run;
  assert.equal(sky.reducedMotion,reduced);
  assert.ok(sky.warpSpeed>0);
  if (!flat) {
    assert.equal(sky.debrisPool,9);
    assert.ok(samples.every(s=>s.pool===sky.debrisPool && s.active<=s.pool));
    if (reduced) {
      assert.ok(samples.every(s=>s.fov===sky.fovBase && !s.lines && !s.active));
      return;
    }
    const passing = samples.findIndex(s=>s.active>0);
    assert.ok(passing>=0 && samples.slice(passing+1).some(s=>!s.active));
    assert.ok(sky.low ? sky.warpStreaks<=200 : sky.warpStreaks>200);
    const peak = Math.max(...samples.map(s=>s.fov));
    assert.ok(peak>sky.fovBase+3 && peak<=sky.fovBase+8);
  }
  assert.ok(samples.every(s=>s.lines>0 && Number.isFinite(s.z)));
  const sign = flat ? -1 : 1;
  const delta = samples.slice(1).map((s,i)=>sign*(s.z-samples[i].z));
  assert.ok(delta.some(d=>d>0) && delta.some(d=>d<0),'Expected forward motion and wrap');
  assert.ok(sky.warpReturns>samples[0].returns);
  console.log('warp',flat?'2d':sky.low?'low':'high',sky.warpStreaks,sky.warpReturns,
    flat?'':Math.max(...samples.map(s=>s.fov)));
}

async function verifySettings(browser) {
  const page = await open(browser,'?debug=1&variants=none&renderer=2d','#endless',
    {width:1440,height:900},{init:seedRandom});
  const toggle = page.locator('#endless-long-sentences');
  for (const [width,height] of [[1440,900],[390,844]]) {
    await page.setViewportSize({width,height});
    assert.ok(await toggle.isChecked());
    assert.ok(await toggle.evaluate(el=>{
      const panel = el.closest('#flight-panel'), box = el.parentElement.getBoundingClientRect();
      return document.documentElement.scrollWidth<=innerWidth && panel.scrollWidth<=panel.clientWidth &&
        box.left>=0 && box.right<=innerWidth && box.top>=0 && box.bottom<=innerHeight;
    }));
  }
  await page.selectOption('#endless-input','sentence');
  await toggle.uncheck();
  assert.equal(await page.inputValue('#endless-input'),'ime');
  await page.reload();
  assert.equal(await toggle.isChecked(),false);
  assert.ok(await page.locator('#endless-input option[value=sentence]').evaluate(o=>o.disabled && o.matches(':disabled')));
  assert.equal(await page.inputValue('#endless-input'),'ime');
  await page.fill('#endless-difficulty','76');
  await page.click('[data-drill=han]');
  const run = await page.evaluate(()=>{
    const g = __flightDebug, seen = new Set();
    for (let i=0;i<200;i++) {
      stepFlight(.1);
      for (const e of g.enemies) {
        if (e.type==='battleship' || e.text.length>=6) throw Error('Unexpected sentence '+e.text);
        seen.add(e);
      }
      if (i%5===4 && g.enemies.length) g.movementAudit.removeEnemy(g.enemies[0]);
    }
    return {elapsed:g.playedTime,types:[...seen].map(e=>e.type),forced:!!__spawnBattleship()};
  });
  assert.ok(run.elapsed>19.99 && run.types.length>10 && run.types.includes('cruiser'));
  assert.equal(run.forced,false);
  assert.deepEqual(page.logs.filter(line=>/^(error:|PAGEERROR:|REQFAIL:)/.test(line)),[]);
  console.log('PASS settings, short targets',run.types.length);
  await page.context().close();

  const reduced = await open(browser,'?debug=1','#endless',{width:720,height:480},
    {ctx:{reducedMotion:'reduce'},init:seedRandom});
  await reduced.click('[data-drill=han]');
  await reduced.evaluate(()=>{__flightDebug.combo=35;});
  await checkWarp(reduced,false,true);
  assert.deepEqual(reduced.logs.filter(line=>/^(error:|PAGEERROR:|REQFAIL:)/.test(line)),[]);
  await reduced.context().close();
  console.log('PASS reduced motion');
}

async function verify(browser,quality) {
  const flat = quality==='2d';
  const page = await open(browser,'?debug=1&variants=none'+(flat?'&renderer=2d':''),'#endless',
    {width:720,height:480},{init:seedRandom});
  await page.addStyleTag({content:'#flight-debug{display:none!important}'});
  if (!flat) await page.locator('#flight-quality').evaluate((el,value)=>{
    el.value = value;
    el.dispatchEvent(new Event('change'));
  },quality);
  await page.fill('#endless-difficulty','76');
  await page.selectOption('#endless-input','ime');
  await page.selectOption('#endless-topic','daily_spoken');
  await page.click('[data-drill=han]');
  await checkWarp(page,flat);
  const state = await page.evaluate(()=>{
    advanceFlightTest(3.3);
    const g = __flightDebug;
    return {phase:g.phase,mode:__renderer,count:g.enemies.length,sky:__r32,
      baked:g.backdrop?.base.width,readonly:!Object.getOwnPropertyDescriptor(window,'__r32').set &&
      Object.isFrozen(__r32) && Object.isFrozen(__r32?.starTiers)};
  });
  assert.equal(state.phase,'active');
  assert.equal(state.mode,flat?'canvas2d':'webgl');
  assert.ok(state.count>0);
  const sky = state.sky;
  if (flat) {
    assert.ok(state.baked>0);
  } else {
    const low = quality!=='high';
    assert.equal(await page.evaluate(()=>__flightQuality.automaticLow),quality==='auto');
    assert.equal(state.readonly,true);
    assert.equal(sky.low,low);
    assert.deepEqual(sky.objects,['nebula','stellar-field','photon-trails']);
    assert.ok(sky.temperatureClasses>=4 && sky.colorCount>4);
    assert.ok(sky.nebulaLayers>=2 && sky.nebulaLayers<=3);
    assert.ok(sky.meteorPool>0);
    assert.deepEqual(sky.starTiers,[.90,.09,.01].map(r=>Math.round(r*sky.starCount)));
    if (low) {
      assert.ok(sky.starCount>0 && sky.starCount<1800);
      assert.equal(sky.spikeStars,0);
      assert.equal(sky.dustLayers,2);
      assert.equal(sky.ribbons,0);
    } else {
      assert.ok(sky.starCount>=1800 && sky.starCount<=2500);
      assert.ok(sky.spikeStars/sky.starCount>=.003 && sky.spikeStars/sky.starCount<=.005);
      assert.equal(sky.dustLayers,4);
      assert.ok(sky.ribbons>=30 && sky.ribbons<=60);
      // No forced launch. Observe the actual ribbon draw range and pool on each transition.
      const run = await page.evaluate(()=>{
        const g = __flightDebug, input = document.querySelector('#flight-input');
        const memory = [], events = [], start = g.playedTime, skySpeed = __r32.warpSpeed;
        let active = 0, flagship = false, boosted = false;
        for (let i=0;i<300;i++) {
          const enemy = g.enemies[0];
          if (enemy && i%5===0) {
            g.movementAudit.setFlightLock(enemy);
            for (const ch of enemy.text.slice(enemy.progress)) {
              input.value = ch;
              input.dispatchEvent(new InputEvent('input',{bubbles:true,data:ch}));
            }
          }
          stepFlight(.10);
          if (__renderer!=='webgl' || g.phase!=='active') throw Error('Battle stopped');
          const s = __r32;
          if (s.debrisPool!==9) throw Error('Debris pool changed');
          flagship ||= g.enemies.some(e=>e.type==='battleship' && e.text.length>=6);
          boosted ||= g.combo>=20 && s.fovCurrent>s.fovBase+3 && s.warpSpeed>skySpeed;
          if (s.activeMeteors!==active) {
            active = s.activeMeteors;
            events.push({time:g.playedTime,active,ribbons:s.ribbons,capacity:s.meteorPool});
          }
          if (i%50===49) memory.push(s.memory);
        }
        return {events,memory,flagship,boosted,dust:__r32.dustX,elapsed:g.playedTime-start,kills:g.kills};
      });
      console.table(run.memory);
      assert.ok(run.flagship && run.boosted,JSON.stringify(run));
      console.table(run.events);
      assert.ok(run.elapsed>=29.999 && run.kills>10);
      assert.notEqual(run.dust,sky.dustX);
      assert.ok(run.events.length>=4,'Expected multiple meteor launches and returns');
      for (const [i,e] of run.events.entries()) {
        assert.equal(e.capacity,sky.meteorPool);
        assert.equal(e.active,i%2===0?1:0);
        assert.equal(e.ribbons,sky.ribbons+e.active);
        if (!e.active) {
          const life = e.time-run.events[i-1].time;
          assert.ok(life>=.29 && life<=1.01,'Meteor lifetime outside sampling tolerance');
        }
      }
      for (const key of ['geometries','textures']) {
        const samples = run.memory.map(m=>m[key]);
        assert.ok(samples.every(n=>n>0 && n<=(key==='geometries'?48:18)));
        assert.equal(new Set(samples.slice(-4)).size,1,key+' failed to stabilize');
      }
    }
  }
  assert.deepEqual(await page.evaluate(()=>performance.getEntriesByType('resource')
    .filter(r=>/^https?:/.test(r.name) && new URL(r.name).origin!==location.origin).map(r=>r.name)),[]);
  assert.deepEqual(page.logs.filter(line=>/^(error:|PAGEERROR:|REQFAIL:)/.test(line)),[]);
  console.log('PASS R32',quality,sky?.starTiers || 'Canvas');
  await page.context().close();
}
(async()=>{
  const browser = await launch();
  try {
    await verifySettings(browser);
    for (const quality of ['low','auto','2d','high']) await verify(browser,quality);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
