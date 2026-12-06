const assert = require('node:assert/strict');
const path = require('node:path');
const {launch, open} = require('./lib.cjs');

const configurations = [
  ['desktop WebGL', '', {width:1280,height:720}],
  ['desktop Canvas 2D', '&renderer=2d', {width:1280,height:720}],
  ['phone WebGL', '', {width:390,height:844}]
];

async function verify(browser, label, query, viewport) {
  const page = await open(browser, '?debug=1'+query, '#brief/13', viewport, {init:() => {
    let seed = 42;
    Math.random = () => {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      return seed / 4294967296;
    };
  }});
  try {
    await page.locator('#flight-start').waitFor({state:'visible'});
    await page.keyboard.press('Enter');
    await page.evaluate(() => {
      const g = __flightDebug;
      const input = document.getElementById('flight-input');
      const stage = document.getElementById('flight-stage');
      const rect = el => {
        const {x,y,width,height} = el.getBoundingClientRect();
        return [x,y,width,height];
      };
      const check = (ok, message) => { if (!ok) throw Error(message); };
      const same = (a,b) => a.every((n,i) => n === b[i]);
      const send = (type,data) => input.dispatchEvent(new CompositionEvent(type,{data,bubbles:true}));
      const observer = new MutationObserver(() => {});
      observer.observe(input,{attributes:true,attributeFilter:['style']});
      const writes = () => observer.takeRecords().length;
      const stepSizes = target => Array.from(target.hint.children, step => rect(step).slice(2).join('/')).join(' ');
      document.getElementById('flight-debug').open = false;
      stepFlight(.5);
      window.jitterAudit = {run(kind) {
        g.movementAudit.setFlightLock(null);
        for (const enemy of [...g.enemies]) g.movementAudit.removeEnemy(enemy);
        g.capacity = 12;
        g.unspawned = 6;
        g.spawnAt = Infinity;
        g.lastImpactAt = -Infinity;
        const target = __spawnVariant(kind);
        const moving = __spawnVariant(kind === 'weaver' ? 'kamikaze' : 'weaver');
        check(target && moving,'Could not spawn fixture: '+kind);
        // Keep the primary ship alive after a correct character to test its release.
        if (kind !== 'missile') target.text = '高度';
        g.spawnAt = Infinity;
        stepFlight(1);
        g.movementAudit.setFlightLock(target);
        testFrame(16);
        __simulateCompose('ㄍ');
        check(g.lock === target && g.composing, 'Composition did not lock '+kind);
        const inputStart = rect(input), plateStart = rect(target.tag);
        const hints = stepSizes(target);
        if (kind !== 'missile') check(hints && target.hint.querySelector('.current'),'Missing active hint steps');
        const shipStart = [moving.screen.x,moving.screen.y];
        const checkFrozen = () => {
          check(g.composing && g.lock === target, 'Lost composing lock on '+kind);
          check(same(inputStart,rect(input)), 'Input rect moved on '+kind);
          check(same(plateStart,rect(target.tag)), 'Plate rect moved on '+kind);
        };
        if (kind === 'kamikaze') {
          target.tag.classList.add('danger','attack-warning','wrong-pick');
          checkFrozen();
          target.tag.classList.remove('danger','attack-warning','wrong-pick');
        }
        writes();
        const hintPositions = new Set();
        for (const text of ['ㄍ','ㄍㄠ','ㄍㄠˇ']) {
          send('compositionupdate',text);
          checkFrozen();
          check(hints === stepSizes(target), 'Hint step dimensions changed on '+kind);
          hintPositions.add(Array.from(target.hint.children).findIndex(step => step.classList.contains('current')));
          for (let i=0;i<90;i++) {
            testFrame(16);
            checkFrozen();
            if (kind === 'weaver' && i === 9) {
              check(target.aim.weaveMix < .04 && Math.abs(target.roll) < .04, 'Weave or bank did not settle');
            }
          }
        }
        if (kind !== 'missile') check(hintPositions.size > 1,'Hint highlight did not advance');
        send('compositionupdate','ㄍㄨㄤˇ');
        checkFrozen();
        send('compositionupdate','ㄍㄠˇ');
        checkFrozen();
        check(writes() === 0, 'Input style was written while composing on '+kind);
        check(!same(shipStart,[moving.screen.x,moving.screen.y]), 'Other ship did not move');
        if (kind === 'weaver') {
          window.endWeaver = () => finish(target, '高');
        } else {
          finish(target, kind === 'missile' ? target.text : '高');
        }
      }};

      function release(target, char) {
        const prior = rect(target.tag), oldInput = rect(input);
        writes();
        send('compositionend',char);
        testFrame(16);
        check(same(oldInput,rect(input)) && writes() === 0, 'Commit-frame input freeze failed');
        if (!target.tag.isConnected) return;
        check(same(prior,rect(target.tag)), 'Commit-frame plate freeze failed');
        let previous = prior;
        for (let i=0;i<42;i++) {
          testFrame(16);
          const next = rect(target.tag);
          const shift = Math.hypot(next[0]-previous[0],next[1]-previous[1]);
          check(shift <= 12, 'Plate jumped '+shift+'px after '+char+' on '+target.variant);
          previous = next;
          if (i >= 16 && !target.plateEase) return;
        }
        throw Error('Plate did not settle after '+char+' on '+target.variant);
      }

      function finish(target, correct) {
        const errors = g.errors + g.wrongPicks;
        release(target,'龘');
        check(g.errors + g.wrongPicks === errors+1, 'Wrong char was not judged');
        __simulateCompose('ㄍ');
        const kills = g.kills;
        release(target,correct);
        check(target.progress === 1 || g.kills === kills+1, 'Correct char was not judged');
      }

      window.verifyInputRate = () => {
        const target = g.lock;
        check(target?.variant === 'weaver', 'Missing weaver after partial hit');
        // Keep this ship in flight for the five-second tracking measurement.
        target.impactAt = g.time+9;
        target.approachDuration = 12;
        const times = [];
        let previous = rect(input);
        writes();
        for (let i=0;i<313;i++) {
          testFrame(16);
          const n = writes();
          if (!n) continue;
          const next = rect(input);
          check(n === 1, 'Geometry update was split across style mutations');
          check(Math.hypot(next[0]-previous[0],next[1]-previous[1]) > 24 ||
            Math.max(Math.abs(next[2]-previous[2]),Math.abs(next[3]-previous[3])) > 8,
            'Input update without crossing position or size threshold');
          times.push(g.time);
          previous = next;
        }
        check(times.length > 0, 'Rate check never exercised a geometry update');
        for (let i=8;i<times.length;i++) check(times[i]-times[i-8] >= 1,'Over 8 writes in a second');
        check(stage.contains(input),'Input left the stage');
        return times.length;
      };
    });
    assert.equal(await page.evaluate(() => window.__renderer), query ? 'canvas2d' : 'webgl');
    await page.evaluate(() => jitterAudit.run('weaver'));
    if (label === 'desktop WebGL') {
      await page.screenshot({path:path.join(__dirname,'..','review','r24-composing-stable.png')});
    }
    const updates = await page.evaluate(() => { endWeaver(); return verifyInputRate(); });
    for (const kind of ['kamikaze','missile']) await page.evaluate(kind => jitterAudit.run(kind),kind);
    assert.deepEqual(page.logs,[]);
    console.log(`PASS ${label}: weaver, kamikaze, missile; ${updates} input updates over 5 s`);
  } finally {
    await page.context().close();
  }
}

(async () => {
  const browser = await launch();
  try {
    for (const configuration of configurations) await verify(browser,...configuration);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
