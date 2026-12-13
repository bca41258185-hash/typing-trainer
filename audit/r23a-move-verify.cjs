const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {launch, open} = require('./lib.cjs');

const desktop = {width: 1280, height: 720};
const phone = {width: 390, height: 844};
const review = name => path.join(__dirname, '..', 'review', 'r23-move-' + name + '.png');

async function start(browser, viewport, fallback = false, debugPanel = false) {
  const page = await open(browser, '?debug=1' + (fallback ? '&renderer=2d' : ''), '#brief/13', viewport);
  await page.keyboard.press('Enter');
  await page.evaluate(debugPanel => {
    if (!debugPanel) document.getElementById('flight-debug').open = false;
    stepFlight(.05);
  }, debugPanel);
  assert.equal(await page.evaluate(() => window.__renderer), fallback ? 'canvas2d' : 'webgl');
  return page;
}

async function arrivalTable(page) {
  return page.evaluate(() => {
    const g = __flightDebug;
    const {missions, profiles, needTime, rawEnemyCodes, missionPool, scheduleImpact} = g.movementAudit;
    const original = {lessonIndex:g.lessonIndex, mission:g.mission, raw:g.raw, difficulty:g.difficulty};
    let seed = 23;
    const random = Math.random;
    const rows = [];
    try {
      Math.random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 2**32);
      for (const [level, mission] of [...missions.entries(), [-1, {type:'words',kind:'ime',endless:true}]]) {
        Object.assign(g, {lessonIndex:level, mission, raw:mission.kind === 'raw'});
        // Passage rows only exercise the scheduler hypothetically. The line state
        // machine never calls it. Use rapid for the shortest difficulty window.
        g.difficulty = {arrivalRange:[9,14]};
        const pool = g.raw ? missionPool(mission).sort((a,b) => rawEnemyCodes(b).length-rawEnemyCodes(a).length) : ['建','築','環','境'];
        for (const type of Object.keys(profiles)) {
          const group = type === 'cruiser' ? pool.slice(0, g.raw ? (level <= 6 || level === 11 ? 2 : 3) : level === 12 ? 2 : 4) : null;
          const enemy = {type, text:group?.join('') ?? pool[0], units:group};
          if (g.raw) enemy.codes = (group ?? [enemy.text]).flatMap(rawEnemyCodes);
          const need = needTime(enemy);
          const arrivals = Array.from({length:200}, () => scheduleImpact(enemy, Math.random(), []) - g.time);
          rows.push({level,type,need,min:Math.min(...arrivals),max:Math.max(...arrivals),
            mean:arrivals.reduce((sum, n) => sum+n,0)/arrivals.length});
        }
      }
    } finally {
      Math.random = random;
      Object.assign(g, original);
    }
    return rows;
  });
}

async function trace(page, types) {
  return page.evaluate(types => {
    const g = __flightDebug;
    const {profiles, addEnemy, removeEnemy, scheduleImpact, setFlightLock} = g.movementAudit;
    const samples = [];
    const overlap = (a,b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    for (const type of types ?? Object.keys(profiles)) {
      g.unspawned = 0;
      for (const enemy of [...g.enemies]) removeEnemy(enemy);
      g.lastImpactAt = null;
      const enemy = addEnemy(type === 'cruiser' ? '建築' : '建',0,0,60,type,1);
      if (type === 'cruiser') enemy.units = [{text:'建',codes:[]},{text:'築',codes:[]}];
      enemy.approachProgress = 0;
      enemy.impactAt = scheduleImpact(enemy,.5);
      enemy.approachDuration = enemy.impactAt-g.time;
      enemy.seed = .7;
      let roll = 0, burst = 0, coast = 0, sprint = 0, delta = 0, bounds = true, playerClear = true;
      let previousDepth, previousX, previousY, free = 0, locked = 0, lockMix, impactDistance, jump, overlapAt;
      const profile = profiles[type];
      const opening = Math.min(.12,1.5/enemy.approachDuration);
      const middle = opening+(profile.sprint-opening)*profile.burstAt;
      for (let i = 0; i < 2000 && g.enemies.includes(enemy); i++) {
        const p = enemy.approachProgress;
        const wasLocked = g.lock === enemy;
        if (p >= .25 && p < .43 && !wasLocked) setFlightLock(enemy);
        if (p >= .43 && wasLocked) setFlightLock(null);
        // The typed row changes the plate dimensions when it opens or closes.
        const lockChanged = wasLocked !== (g.lock === enemy);
        testFrame(50);
        if (!g.enemies.includes(enemy)) break;
        const v = (previousDepth-enemy.z)*20;
        const p2 = enemy.approachProgress;
        const secondsFromBurst = (p2-middle)*enemy.approachDuration;
        if (Math.abs(secondsFromBurst) < profile.burstSeconds/2) burst = Math.max(burst,v);
        if (Math.abs(secondsFromBurst) < 2 && Math.abs(secondsFromBurst) > profile.burstSeconds/2+.08) coast = Math.max(coast,v);
        if (p2 > profile.sprint) sprint = Math.max(sprint,v);
        previousDepth = enemy.z;
        const plate = enemy.plate;
        const stage = document.getElementById('flight-stage').getBoundingClientRect();
        const box = enemy.tag.getBoundingClientRect();
        const tag = {left:box.left-stage.left,right:box.right-stage.left,top:box.top-stage.top,bottom:box.bottom-stage.top};
        bounds &&= tag.left >= -1 && tag.top >= -1 && tag.right <= g.width+1 && tag.bottom <= g.height+1;
        if (overlap(tag,g.playerBounds)) {
          playerClear = false;
          overlapAt ??= {p:p2,tag, player:g.playerBounds, plate, stage:[g.width,g.height], danger:enemy.screen.danger};
        }
        const shift = Math.hypot(plate.x-previousX,plate.y-previousY);
        if (p2 > .06 && !lockChanged && shift > delta) {
          delta = shift;
          jump = {p:p2, from:[previousX,previousY], to:[plate.x,plate.y], danger:enemy.screen.danger, lock:g.lock===enemy,
            toast:g.toastAnimation?.playState, toastTarget:g.toastTarget===enemy};
        }
        previousX = plate.x;
        previousY = plate.y;
        const offset = Math.abs(enemy.aim.x-enemy.aim.baseX);
        const envelope = Math.min(1,g.width/720,g.height/720)*(1-.62*p2/.75)**1.35;
        if (p2 > .15 && p2 < .25) free = Math.max(free,offset);
        if (p2 > .36 && p2 < .43) {
          locked = Math.max(locked,offset/envelope);
          lockMix = enemy.aim.weaveMix;
        }
        roll = Math.max(roll,Math.abs(enemy.roll));
        impactDistance = Math.hypot(enemy.screen.x-g.playerScreen.x,enemy.screen.y-g.playerScreen.y);
      }
      samples.push({type,burst,coast,sprint,mean:(60-5)/(enemy.approachDuration-1.5),
        free,locked,lockMix,expected:profile.weavePx,delta,bounds,playerClear,roll,impactDistance,jump,overlapAt});
    }
    return samples;
  }, types);
}

async function gallery(page) {
  // Three real enemies, frozen at staggered approach points with established roll.
  await page.evaluate(() => {
    stepFlight(3);
    const g = __flightDebug;
    const {setFlightLock} = g.movementAudit;
    setFlightLock(null);
    for (const [i, enemy] of g.enemies.entries()) {
      enemy.approachProgress = [.52,.45,.57,.39][i] ?? .45;
      enemy.impactAt = g.time+enemy.approachDuration*(1-enemy.approachProgress);
    }
    stepFlight(.35);
  });
  await page.screenshot({path:review('weave')});
  const fleet = await page.evaluate(() => {
    const g = __flightDebug;
    const previous = new Map(g.enemies.map(enemy => [enemy, enemy.plate]));
    let maxDelta = 0, clear = true;
    for (let i = 0; i < 60; i++) {
      testFrame(1000/60);
      for (const enemy of g.enemies) {
        const plate = enemy.plate;
        const last = previous.get(enemy);
        if (last) maxDelta = Math.max(maxDelta, Math.hypot(last.x-plate.x, last.y-plate.y));
        previous.set(enemy,plate);
        const player = g.playerBounds;
        clear &&= plate.left >= 0 && plate.top >= 0 && plate.right <= g.width && plate.bottom <= g.height &&
          !(plate.left < player.right && player.left < plate.right && plate.top < player.bottom && player.top < plate.bottom);
      }
    }
    return {maxDelta,clear,ships:g.enemies.length};
  });
  assert.ok(fleet.ships >= 3 && fleet.clear && fleet.maxDelta <= 10, JSON.stringify(fleet));
  console.log('PASS 60 Hz multi-enemy weave with stable plates', fleet);
  await page.evaluate(() => {
    const g = __flightDebug;
    const enemy = g.enemies.at(-1);
    enemy.approachProgress = .945;
    enemy.impactAt = g.time+enemy.approachDuration*(1-enemy.approachProgress);
    stepFlight(.12);
  });
  await page.screenshot({path:review('sprint')});
}

(async () => {
  const browser = await launch();
  try {
    const page = await start(browser, desktop);
    const arrivals = await arrivalTable(page);
    for (const row of arrivals) {
      assert.ok(row.min/1.16 >= row.need, JSON.stringify(row));
      if (row.level >= 0 && row.level <= 6) assert.ok(row.min >= (row.level <= 2 ? 32 : 24));
    }
    const table = '\n| Level | Type | Min (s) | Mean (s) | Max (s) | needTime (s) |\n' +
      '|---:|---|---:|---:|---:|---:|\n' + arrivals.map(({level,type,min,mean,max,need}) =>
        '| '+ [level,type,...[min,mean,max,need].map(n => n.toFixed(2))].join(' | ')+' |').join('\n')+'\n';
    const notes = path.join(__dirname,'R23-NOTES.md');
    const heading = '## Arrival samples';
    fs.writeFileSync(notes, fs.readFileSync(notes,'utf8').split(heading)[0]+heading+table);
    console.log('PASS 200 arrival samples × ' + arrivals.length + ' level/type pairs including maximum tempo');
    for (const [label, viewport, fallback] of [['3D desktop',desktop,false], ['2D desktop',desktop,true],
      ['3D phone',phone,false], ['2D phone',phone,true]]) {
      const target = label === '3D desktop' ? page : await start(browser, viewport, fallback, viewport === phone && !fallback);
      const samples = await trace(target, label === '3D desktop' ? null : ['drone','cruiser']);
      for (const sample of samples) {
        const s = JSON.stringify(sample);
        assert.ok(sample.burst >= 1.4*sample.coast && sample.sprint >= 1.4*sample.mean, s);
        assert.ok(sample.impactDistance < 40, s);
        assert.ok(sample.free >= 6 && sample.locked <= sample.expected*.5 && sample.lockMix <= .5, s);
        assert.ok(sample.delta <= 16 && sample.bounds && sample.playerClear, s);
        assert.ok(sample.roll >= .055, s);
      }
      assert.deepEqual(target.logs, []);
      console.log(`PASS ${label} (${samples.length} types), plate shift ≤ ${Math.max(...samples.map(s => s.delta)).toFixed(1)} px, ` +
        `final aim error ≤ ${Math.max(...samples.map(s => s.impactDistance)).toFixed(2)} px`);
      await target.context().close();
    }
    const pictures = await start(browser, desktop);
    await gallery(pictures);
    assert.deepEqual(pictures.logs, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
