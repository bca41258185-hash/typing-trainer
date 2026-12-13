const assert = require('node:assert/strict');
const {launch,open} = require('./lib.cjs');

async function verify(browser,renderer) {
  const page = await open(browser,'?debug=1&variants=none'+(renderer==='webgl'?'':'&renderer=2d'),
    '#endless',{width:1280,height:720},{init:() => {
      let seed = 29;
      Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296;
      // Observe actual text draws in the WebGL overlay or the 2D scene.
      const proto = CanvasRenderingContext2D.prototype;
      const fill = proto.fillText;
      window.drawnScores = [];
      proto.fillText = function(text,x,y,...rest) {
        if (/^\+\d+$/.test(text) && this.globalAlpha > 0 && this.canvas.offsetWidth) {
          const point = this.getTransform().transformPoint({x,y});
          if (point.x > 0 && point.x < this.canvas.width && point.y > 0 && point.y < this.canvas.height)
            drawnScores.push(Number(text));
        }
        return fill.call(this,text,x,y,...rest);
      };
    }});
  await page.locator('#flight-debug').evaluate(el => el.open = false);
  await page.fill('#endless-difficulty','76');
  await page.selectOption('#endless-input','ime');
  await page.selectOption('#endless-topic','daily_spoken');
  await page.click('[data-drill=han]');
  assert.equal(await page.evaluate(() => window.__renderer),renderer);
  const values = await page.evaluate(() => {
    const g = __flightDebug;
    const base = (type,text,d=76) => g.movementAudit.enemyBaseScore({type,text},{...g,endlessDifficulty:d});
    advanceFlightTest(2.7);
    return [base('foe','星',1),base('foe','星'),base('foe','星空'),
      base('cruiser','星空'),base('battleship','星空'),base('battleship','星空閃閃發亮')];
  });
  assert.ok(values.every((n,i) => !i || n > values[i-1]),JSON.stringify(values));
  for (const flagship of [false,true]) {
    await page.evaluate(flagship => {
      const g = __flightDebug;
      if (flagship) {
        for (const e of [...g.enemies]) g.movementAudit.removeEnemy(e);
        window.target = __spawnBattleship();
        stepFlight(3);
      } else window.target = g.enemies.find(e => !e.units && e.text.length < 6);
      g.movementAudit.setFlightLock(target);
      stepFlight(.1);
      target.tag.dataset.audit = 'target';
    },flagship);
    const badge = page.locator('[data-audit=target] .enemy-base-score');
    assert.ok(await badge.isVisible());
    assert.match(await badge.textContent(),/^\+\d+$/);
    const base = Number(await badge.textContent());
    const result = await page.evaluate(() => {
      const g = __flightDebug;
      const input = document.querySelector('#flight-input');
      g.combo = 3;
      let before;
      drawnScores.length = 0;
      for (const ch of target.text) {
        before = g.score;
        input.value = ch;
        input.dispatchEvent(new InputEvent('input',{bubbles:true,data:ch}));
        if (!g.enemies.includes(target)) break;
      }
      const delta = g.score-before;
      stepFlight(.2);
      return {delta,combo:g.combo,dead:!g.enemies.includes(target),drawn:[...new Set(drawnScores)]};
    });
    assert.ok(result.dead);
    assert.equal(result.delta,Math.round(base*Math.min(3,1+Math.floor(result.combo/4)*.25)));
    assert.deepEqual(result.drawn,[result.delta]);
    console.log('PASS',renderer,flagship?'battleship':'fighter',{base,...result});
  }
  assert.deepEqual(page.logs.filter(line => /^(error:|PAGEERROR:)/.test(line)),[]);
  await page.close();
}
(async () => {
  const browser = await launch();
  try { for (const renderer of ['webgl','canvas2d']) await verify(browser,renderer); }
  finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
