const assert = require('node:assert/strict');
const path = require('node:path');
const {launch, open} = require('./lib.cjs');

const desktop = {width: 1280, height: 720};
const cases = [
  ['desktop WebGL', '', desktop, 'r25-composing-preedit.png'],
  ['desktop Canvas 2D', '&renderer=2d', desktop],
  ['phone WebGL', '', {width: 390, height: 844}, 'r25-composing-preedit-phone.png']
];

async function verify(browser, [label, query, viewport, screenshot]) {
  const page = await open(browser, '?debug=1&unlock=all' + query, '#brief/13', viewport);
  try {
    await page.locator('#flight-start').waitFor({state: 'visible'});
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => window.__renderer), query ? 'canvas2d' : 'webgl');

    await page.evaluate(() => {
      const g = __flightDebug;
      const input = document.getElementById('flight-input');
      const check = (ok, message) => { if (!ok) throw Error(message); };
      const rect = el => {
        const {x, y, width, height} = el.getBoundingClientRect();
        return JSON.stringify({x, y, width, height});
      };
      const contains = (outer, inner) => inner.width > 0 && inner.height > 0 &&
        inner.left >= outer.left && inner.right <= outer.right &&
        inner.top >= outer.top && inner.bottom <= outer.bottom;
      const send = (type, data) => input.dispatchEvent(new CompositionEvent(type, {data, bubbles: true}));
      const update = data => send('compositionupdate', data);

      document.getElementById('flight-debug').open = false;
      stepFlight(.5);
      for (const enemy of [...g.enemies]) g.movementAudit.removeEnemy(enemy);
      g.capacity = 12;
      g.unspawned = 6;
      g.spawnAt = Infinity;
      const target = __spawnVariant('weaver');
      target.text = '高度';
      stepFlight(1);
      g.movementAudit.setFlightLock(target);
      // Start before the normal layout has had a chance to position the input.
      __simulateCompose('ㄍㄠ');
      const row = target.typing.querySelector('.typed-input-row');
      const anchor = input.getBoundingClientRect();
      const rowBox = row.getBoundingClientRect();
      check(row.querySelector('.typed-blank') && rowBox.height > 0, 'Missing reserved cell at compositionstart');
      for (const key of ['x', 'y', 'width', 'height']) {
        check(Math.abs(anchor[key] - rowBox[key]) <= 1, 'Input did not anchor over reserved row: ' + key);
      }
      check(target.tag.classList.contains('pinned'), 'Plate did not pin at compositionstart');

      const inputRect = rect(input);
      const plateRect = rect(target.tag);
      const observer = new MutationObserver(() => {});
      observer.observe(input, {attributes: true, attributeFilter: ['style']});
      const correct = g.correct;
      const frozen = () => {
        check(rect(input) === inputRect, 'Input rect changed');
        check(rect(target.tag) === plateRect, 'Plate rect changed');
        check(observer.takeRecords().length === 0, 'Input style was written');
      };
      const visible = expected => {
        testFrame(16);
        const cell = target.typing.querySelector('.typed-ch.composing');
        check(cell?.textContent.includes(expected), 'Missing preedit ' + expected);
        check(cell.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}), 'Hidden preedit ' + expected);
        check(contains(target.tag.getBoundingClientRect(), cell.getBoundingClientRect()),
          'Preedit cell is outside the plate: ' + expected);
        check(cell.scrollWidth <= cell.clientWidth, 'Preedit text is clipped: ' + expected);
        check(g.correct === correct && target.progress === 0, 'Preedit was committed');
        frozen();
      };

      visible('ㄍㄠ');
      for (const value of ['ㄍ', 'ㄍㄠ', 'ㄍㄠˇ']) {
        update(value);
        visible(value);
      }
      input.value = 'ㄍㄠˇ';
      update('ㄍ');
      visible('ㄍ');
      update('');
      visible('ㄍㄠˇ');
      input.value = '高';
      update('');
      visible('高');
      input.value = 'ㄍㄠ';
      input.dispatchEvent(new InputEvent('input', {
        data: '', inputType: 'insertCompositionText', isComposing: true, bubbles: true
      }));
      visible('ㄍㄠ');

      const before = target.typing.querySelector('.typed-ch.composing');
      update('ㄍ');
      update('ㄍㄠ');
      update('ㄍㄠˇ');
      check(target.typing.querySelector('.typed-ch.composing') === before &&
        before.textContent === 'ㄍㄠ', 'Preedit changed before the next animation frame');
      visible('ㄍㄠˇ');
      input.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Escape', isComposing: true, bubbles: true, cancelable: true
      }));
      check(g.phase === 'active', 'Esc paused during composition');
      update('ㄍㄠ');
      visible('ㄍㄠ');

      // Leave the composition on screen for the screenshot, then exercise the commit grace frame.
      window.finishPreeditAudit = () => {
        __simulateIME({reading: 'ㄍㄠ', text: '高'});
        testFrame(16);
        frozen();
        observer.disconnect();
        check(!g.composing && !target.typing.querySelector('.typed-ch.composing'), 'Preedit survived commit');
        check(target.typing.querySelector('.typed-ch.ok')?.textContent === '高' && g.correct === correct + 1,
          'Committed candidate was not styled as a normal hit');
      };
    });

    if (screenshot) await page.screenshot({path: path.join(__dirname, '..', 'review', screenshot)});
    await page.evaluate(() => finishPreeditAudit());
    assert.deepEqual(page.logs, []);
    console.log(`PASS ${label}: visible preedit, value fallback, input-only updates, frame coalescing, Esc, and stable geometry through commit`);
  } finally {
    await page.context().close();
  }
}

(async () => {
  const browser = await launch();
  try {
    for (const configuration of cases) await verify(browser, configuration);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
