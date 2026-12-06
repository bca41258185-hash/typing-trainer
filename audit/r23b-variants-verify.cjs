const assert = require('node:assert/strict');
const path = require('node:path');
const {launch, open} = require('./lib.cjs');

const desktop = {width:1280, height:720};
const phone = {width:390, height:844};
const recovery = 'typing-trainer:flight-checkpoint';
const review = name => path.join(__dirname, '..', 'review', 'r23-' + name + '.png');

function countResources() {
  window.resourceCounts = {};
  const counts = window.resourceCounts;
  for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const kind of ['Texture','Buffer','Program','Framebuffer','Renderbuffer','VertexArray','Shader']) {
      for (const [prefix,delta] of [['create',1],['delete',-1]]) {
        const key = prefix + kind;
        if (!Object.hasOwn(Context.prototype,key)) continue;
        const method = Context.prototype[key];
        Context.prototype[key] = function (...args) {
          const result = method.apply(this,args);
          if ((delta > 0 ? result : args[0])) counts[kind] = (counts[kind] || 0)+delta;
          return result;
        };
      }
    }
  }
  const listeners = new Map();
  for (const target of [window,document]) {
    const byType = new Map();
    listeners.set(target,byType);
    const add = target.addEventListener;
    const remove = target.removeEventListener;
    target.addEventListener = function (type, listener, options) {
      if (!byType.has(type)) byType.set(type,[new Set(),new Set()]);
      byType.get(type)[Number(Boolean(options?.capture ?? options))].add(listener);
      return add.call(this,type,listener,options);
    };
    target.removeEventListener = function (type, listener, options) {
      byType.get(type)?.[Number(Boolean(options?.capture ?? options))].delete(listener);
      return remove.call(this,type,listener,options);
    };
  }
  window.listenerCount = () => [...listeners.values()].flatMap(types => [...types.values()])
    .reduce((sum, [bubble,capture]) => sum+bubble.size+capture.size,0);
}

async function start(browser, index, {fallback = false, viewport = desktop, init, query = ''} = {}) {
  const page = await open(browser,'?debug=1'+(fallback ? '&renderer=2d' : '')+query,'#brief/'+index,viewport,{init});
  await page.locator('#flight-start').waitFor({state:'visible'});
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    document.getElementById('flight-debug').open = false;
    stepFlight(.1);
  });
  assert.equal(await page.evaluate(() => window.__renderer),fallback ? 'canvas2d' : 'webgl');
  return page;
}

function fixture(kind) {
  const g = __flightDebug;
  for (const enemy of [...g.enemies]) g.movementAudit.removeEnemy(enemy);
  g.spawnAt = Infinity;
  g.unspawned = 6;
  g.lastImpactAt = -Infinity;
  g.capacity = 4;
  const enemy = __spawnVariant(kind);
  g.spawnAt = Infinity;
  if (!enemy) throw Error('Cannot force: '+kind);
  window.target = enemy;
  testFrame(16);
  return {badge:enemy.badge.textContent, marker:enemy.dangerMarker.hidden, time:g.time};
}

function installInputHelpers() {
  const g = __flightDebug;
  const input = document.getElementById('flight-input');
  window.typeTarget = (enemy = window.target) => {
    if (g.raw) {
      const code = enemy.codes[enemy.rawOffset];
      input.dispatchEvent(new KeyboardEvent('keydown',{
        code,key:code === 'Space' ? ' ' : 'a',bubbles:true,cancelable:true
      }));
    } else __simulateIME({reading:'',text:enemy.text[enemy.progress]});
  };
  window.nextToken = enemy => g.raw ? enemy.codes[enemy.rawOffset] : enemy.text[enemy.progress];
  window.uniqueExtras = () => g.enemies.filter(e => e.extra).every(extra =>
    g.enemies.every(other => extra === other || nextToken(extra) !== nextToken(other)));
}

async function verifyVariants(browser, options) {
  const page = await start(browser,13,options);
  await page.evaluate(installInputHelpers);
  await page.evaluate(new Function(fixture.toString()+';window.fixture=fixture'));
  const screenshot = options.viewport === phone ? 'phone' : !options.fallback ? 'desktop' : '';

  assert.equal((await page.evaluate(fixture,'weaver')).badge,'蛇行');
  const weave = await page.evaluate(() => {
    const e = target;
    let amplitude = 0;
    for (let i=0;i<60;i++) {
      testFrame(50);
      amplitude = Math.max(amplitude,Math.abs(e.aim.x-e.aim.baseX));
    }
    __flightDebug.movementAudit.setFlightLock(e);
    stepFlight(.8);
    return [amplitude,e.aim.weaveMix];
  });
  assert.ok(weave[0] > 30 && weave[1] < .2,JSON.stringify(weave));

  assert.equal((await page.evaluate(fixture,'kamikaze')).badge,'衝撞');
  const kamikaze = await page.evaluate(() => {
    const e = target;
    const g = __flightDebug;
    const early = e.warnAt == null && e.dangerMarker.hidden;
    for (let i=0;i<900 && e.warnAt == null;i++) testFrame(50);
    return {early,visible:!e.dangerMarker.hidden, label:e.dangerMarker.textContent,
      pulse:e.tag.classList.contains('attack-warning'),alive:g.enemies.includes(e)};
  });
  assert.deepEqual(kamikaze,{early:true,visible:true,label:'▼ 衝撞',pulse:true,alive:true});
  const ram = await page.evaluate(() => {
    const e = target;
    const g = __flightDebug;
    const hp = g.hp;
    const unspawned = g.unspawned;
    for (let i=0;i<160 && g.enemies.includes(e);i++) testFrame(50);
    return {hp:hp-g.hp, replacement:g.unspawned-unspawned, lead:g.time-e.warnAt};
  });
  assert.equal(ram.hp,12);
  assert.equal(ram.replacement,1);
  assert.ok(ram.lead >= 2,JSON.stringify(ram));

  assert.equal((await page.evaluate(fixture,'shielded')).badge,'護盾');
  assert.equal(await page.locator('.variant-ring.shield:visible').count(),1);
  assert.equal(await page.locator('[data-variant="shielded"] .armor-unit').count(),2);
  if (screenshot === 'desktop') {
    await page.evaluate(() => stepFlight(2));
    await page.screenshot({path:review('shielded')});
  }
  const shield = await page.evaluate(() => {
    const g = __flightDebug;
    const before = g.completed;
    const e = target;
    typeTarget(e);
    const intermediate = e.progress === 1 && e.ring.hidden && g.enemies.includes(e) && g.completed === before;
    typeTarget(e);
    return {intermediate,finished:!g.enemies.includes(e),completed:g.completed-before};
  });
  assert.deepEqual(shield,{intermediate:true,finished:true,completed:1});

  assert.equal((await page.evaluate(fixture,'launcher')).badge,'飛彈艦');
  const warning = await page.evaluate(() => {
    const g = __flightDebug;
    const e = target;
    const firstShot = e.launchAt-e.spawnedAt;
    for (let i=0;i<250 && e.missileToken == null;i++) testFrame(50);
    return {firstShot, lead:e.launchAt-e.warnAt, pulse:e.tag.classList.contains('attack-warning'),
      toast:document.getElementById('flight-toast').textContent,
      marker:e.dangerMarker.textContent, missiles:g.enemies.filter(e => e.extra).length};
  });
  assert.ok(warning.firstShot >= 9 && warning.firstShot <= 12);
  assert.ok(Math.abs(warning.lead-1) < 1e-6);
  assert.deepEqual([warning.pulse,warning.toast,warning.marker,warning.missiles],[true,'⚠ 發射飛彈','⚠ 發射飛彈',0]);
  if (screenshot === 'desktop') await page.screenshot({path:review('warning-telegraph')});
  const missile = await page.evaluate(() => {
    const g = __flightDebug;
    const launcher = target;
    let e;
    for (let i=0;i<23 && !e;i++) {
      testFrame(50);
      e = g.enemies.find(enemy => enemy.variant === 'missile');
    }
    if (!e) throw Error('Missile did not launch');
    window.missile = e;
    return {owner:e.owner === launcher.spawned, lead:e.spawnedAt-launcher.warnAt,
      lifetime:e.approachDuration,afterWarn:!launcher.tag.classList.contains('attack-warning'),
      unique:uniqueExtras(),char:e.word.textContent, glow:!e.ring.hidden,
      origin:Math.hypot(e.screen.x-launcher.screen.x,e.screen.y-launcher.screen.y)};
  });
  assert.ok(missile.owner && missile.unique && missile.afterWarn && missile.glow);
  assert.ok(missile.lead >= 1 && missile.lead < 1.06 && missile.lifetime >= 7 && missile.origin < 5,JSON.stringify(missile));
  assert.equal([...missile.char].length,1);
  if (screenshot === 'desktop') {
    await page.evaluate(() => stepFlight(.7));
    await page.screenshot({path:review('missile')});
  }
  if (screenshot === 'phone') {
    const typed = await page.evaluate(() => {
      __flightDebug.movementAudit.setFlightLock(window.missile);
      const hint = window.missile.hint.textContent;
      __simulateCompose(hint);
      testFrame(16);
      const tag = window.missile.tag.getBoundingClientRect();
      const input = document.getElementById('flight-input').getBoundingClientRect();
      return {inline:!window.missile.typing.hidden, visible:tag.left >= 0 && tag.right <= innerWidth,
        tracked:Math.abs((tag.left+tag.right-input.left-input.right)*.5) <= 8};
    });
    assert.deepEqual(typed,{inline:true,visible:true,tracked:true});
    await page.screenshot({path:review('phone')});
  }
  const intercepted = await page.evaluate(() => {
    const g = __flightDebug;
    const e = window.missile;
    const {kills,completed,scoredUnits,correct,combo,score} = g;
    typeTarget(e);
    return [g.kills-kills,g.completed-completed,g.scoredUnits-scoredUnits,g.correct-correct,
      g.combo-combo,g.score>score,!g.enemies.includes(e)];
  });
  assert.deepEqual(intercepted,[1,0,1,1,1,true,true]);

  await page.evaluate(fixture,'missile');
  const impact = await page.evaluate(() => {
    const g = __flightDebug;
    const e = target;
    const {hp,unspawned,kills,completed} = g;
    stepFlight(e.approachDuration+.06);
    return {hp:hp-g.hp, unspawned:g.unspawned-unspawned,kills:g.kills-kills,
      completed:g.completed-completed,alive:g.enemies.includes(e)};
  });
  assert.deepEqual(impact,{hp:5,unspawned:0,kills:0,completed:0,alive:false});

  assert.equal((await page.evaluate(fixture,'splitter')).badge,'分裂');
  const split = await page.evaluate(() => {
    const g = __flightDebug;
    const before = g.completed;
    const e = target;
    g.unspawned = 0;
    g.completed = g.required-1;
    while (g.enemies.includes(e)) typeTarget(e);
    stepFlight(.7);
    const subs = g.enemies.filter(e => e.variant === 'sub');
    return {subs:subs.length, lifetime:Math.min(...subs.map(e => e.approachDuration)),
      counted:g.completed === g.required && g.completed > before, unique:uniqueExtras(),
      waiting:g.nextWaveAt == null && g.phase === 'active',small:subs.every(e => e.scale < .5)};
  });
  assert.deepEqual(split,{subs:2,lifetime:8,counted:true,unique:true,waiting:true,small:true});
  if (screenshot === 'desktop') await page.screenshot({path:review('splitter')});
  const children = await page.evaluate(() => {
    const g = __flightDebug;
    const {hp,kills,completed} = g;
    const [first,second] = g.enemies;
    typeTarget(first);
    stepFlight(second.impactAt-g.time+.06);
    return {hp:hp-g.hp,kills:g.kills-kills,completed:g.completed-completed,
      remaining:g.enemies.length,waveReady:g.nextWaveAt != null,unspawned:g.unspawned};
  });
  assert.deepEqual(children,{hp:4,kills:1,completed:0,remaining:0,waveReady:true,unspawned:0});

  // Use a known pair to exercise the normal homophone correction on a one-character extra.
  await page.evaluate(() => { __flightDebug.extraPool = ['樓']; });
  await page.evaluate(fixture,'missile');
  const picks = await page.evaluate(() => {
    const g = __flightDebug;
    const {errors,wrongPicks,correct} = g;
    g.movementAudit.setFlightLock(target);
    __simulateIME({reading:'ㄌㄡˊ',text:'婁'});
    const marked = target.tag.classList.contains('wrong-pick');
    __simulateBackspace();
    typeTarget();
    return {marked,errors:g.errors-errors,wrong:g.wrongPicks-wrongPicks,correct:g.correct-correct};
  });
  assert.deepEqual(picks,{marked:true,errors:0,wrong:1,correct:1});
  assert.deepEqual(page.logs,[]);
  console.log('PASS',options.fallback ? 'Canvas 2D desktop' : options.viewport === phone ? 'WebGL phone' : 'WebGL desktop');
  await page.context().close();
}

async function verifyRaw(browser) {
  const page = await start(browser,10,{fallback:true});
  await page.evaluate(installInputHelpers);
  await page.evaluate(new Function(fixture.toString()+';window.fixture=fixture'));
  const raw = await page.evaluate(() => {
    const g = __flightDebug;
    const allowed = new Set(g.pool.flatMap(g.movementAudit.rawEnemyCodes));
    const check = enemy => enemy.codes.length === 1 && allowed.has(enemy.codes[0]);
    let correct = 0;
    for (const kind of ['weaver','kamikaze','shielded','launcher','splitter','missile']) {
      fixture(kind);
      const body = target;
      const before = g.correct;
      const {completed} = g;
      if (kind === 'launcher') {
        stepFlight(body.launchAt-g.time+.06);
        const missile = g.enemies.find(e => e.variant === 'missile');
        if (!missile || missile.approachDuration !== 6 || !check(missile) || !uniqueExtras()) return false;
        typeTarget(missile);
      }
      while (g.enemies.includes(body)) typeTarget(body);
      if (kind === 'splitter') {
        if (g.enemies.length !== 2 || !uniqueExtras()) return false;
        for (const sub of [...g.enemies]) {
          if (sub.approachDuration !== 7 || !check(sub)) return false;
          typeTarget(sub);
        }
      }
      if (kind === 'missile' && !check(body)) return false;
      if (g.completed-completed !== Number(kind !== 'missile')) return false;
      correct += g.correct-before;
    }
    return correct > 8 && g.errors === 0;
  });
  assert.ok(raw);
  assert.deepEqual(page.logs,[]);
  await page.context().close();
  console.log('PASS all five behaviours and extras accept raw mission keys');
}

async function verifyCheckpoint(browser) {
  const page = await start(browser,13,{fallback:true});
  await page.evaluate(fixture,'launcher');
  await page.evaluate(() => {
    stepFlight(target.launchAt-__flightDebug.time+.06);
    const split = __spawnVariant('splitter');
    if (!split) throw Error('Split setup failed');
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
  });
  const saved = await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)).checkpoint.enemies
    .map(e => [e.variant,e.text,e.impactAt]),recovery);
  assert.deepEqual(saved.map(row => row[0]),['launcher','missile','splitter']);
  await page.reload();
  const restored = await page.evaluate(() => {
    stepFlight(.05);
    return __flightDebug.enemies.map(e => [e.variant,e.text,e.impactAt,e.tag.isConnected]);
  });
  assert.deepEqual(restored.map(row => row.slice(0,2)),saved.map(row => row.slice(0,2)));
  assert.ok(restored.every(([,,impactAt,connected],i) => connected && Math.abs(impactAt-saved[i][2]) < .1));
  assert.deepEqual(page.logs,[]);
  await page.context().close();
  console.log('PASS reload with a live missile and a reserved splitter');
}

async function verifyPools(browser) {
  const page = await start(browser,13,{init:countResources});
  await page.evaluate(installInputHelpers);
  const samples = [];
  const plates = [];
  for (let round=0;round<10;round++) {
    if (round) {
      await page.evaluate(() => { location.hash = '#brief/13'; });
      await page.locator('#flight-start').waitFor({state:'visible'});
      await page.keyboard.press('Enter');
    }
    await page.evaluate(fixture,'splitter');
    const sample = await page.evaluate(() => {
      const g = __flightDebug;
      window.knownPlates ??= new Set();
      window.pooledSeen ??= 0;
      let guard = 0;
      while (g.enemies.some(enemy => enemy.variant === 'splitter') &&
             !g.enemies.some(enemy => enemy.extra) && guard++ < 8) {
        typeTarget(g.enemies.find(enemy => enemy.variant === 'splitter') || window.target);
        testFrame(50);
      }
      const missile = __spawnVariant('missile');
      if (!missile || g.enemies.length !== 3) throw Error('Pool setup failed: '+g.enemies.map(e=>e.variant+':'+e.text).join(','));
      for (const e of g.enemies) {
        if (window.knownPlates.has(e.tag)) window.pooledSeen++;
        window.knownPlates.add(e.tag);
      }
      stepFlight(.35);
      for (const e of [...g.enemies]) typeTarget(e);
      stepFlight(.75);
      location.hash = '#map';
      return window.pooledSeen;
    });
    plates.push(sample);
    await page.waitForFunction(() => document.getElementById('view-game').dataset.panel === 'map');
    samples.push(await page.evaluate(() => ({
      dom:document.getElementsByTagName('*').length, labels:document.querySelectorAll('.flight-tag').length,
      gl:{...window.resourceCounts}, listeners:window.listenerCount()
    })));
  }
  // DOM, labels and listeners must stay flat after warm-up. WebGL create/delete
  // counters can tick once when Three first uploads into a live context, then stay put.
  const after = samples.slice(2);
  for (const sample of after) {
    assert.equal(sample.dom, after[0].dom);
    assert.equal(sample.labels, after[0].labels);
    assert.equal(sample.listeners, after[0].listeners);
    assert.deepEqual(sample.gl, after[0].gl);
  }
  assert.ok(plates.at(-1) >= 24,JSON.stringify(plates));
  assert.deepEqual(page.logs,[]);
  console.log('PASS 8 repeated sorties after warm-up',JSON.stringify(samples));
  await page.context().close();
}

async function verifyIdleAndFlags(browser) {
  for (const level of [5,6,7,8,9,10,11,12,13]) {
    const page = await start(browser,level,{fallback:true});
    const result = await page.evaluate(() => {
      stepFlight(300);
      const g = __flightDebug;
      return [g.phase,g.hp,g.playedTime,document.getElementById('flight-title').textContent];
    });
    assert.deepEqual(result.slice(0,2),['ended',0],JSON.stringify({level,result}));
    assert.ok(result[2] < 300 && /護盾/.test(result[3]),JSON.stringify(result));
    assert.deepEqual(page.logs,[]);
    await page.context().close();
  }
  for (const [level,query,enabled] of [[13,'&variants=none',false],[13,'&variants=all',true],[14,'&variants=all',false]]) {
    const page = await start(browser,level,{fallback:true,query});
    assert.equal(await page.evaluate(() => __flightDebug.enemies.some(e => e.variant)),enabled);
    if (!enabled) assert.equal(await page.evaluate(() => Boolean(__spawnVariant('missile'))),false);
    assert.deepEqual(page.logs,[]);
    await page.context().close();
  }
  const page = await open(browser,'?variants=all','#brief/13');
  assert.equal(await page.evaluate(() => typeof window.__spawnVariant),'undefined');
  await page.context().close();
  console.log('PASS idle termination on levels 5–13, variant flags and mothership exclusion');
}

(async () => {
  const browser = await launch();
  try {
    await verifyVariants(browser,{});
    await verifyVariants(browser,{fallback:true});
    await verifyVariants(browser,{viewport:phone});
    await verifyRaw(browser);
    await verifyCheckpoint(browser);
    await verifyPools(browser);
    await verifyIdleAndFlags(browser);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
