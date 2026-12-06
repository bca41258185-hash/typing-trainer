const assert = require('node:assert/strict');
const path = require('node:path');
const {launch, open} = require('./lib.cjs');

const review = path.join(__dirname, '..', 'review');
const desktop = {width: 1280, height: 720};
const phone = {width: 390, height: 844};

async function start(browser, mission, viewport, renderer) {
  const page = await open(browser, '?unlock=all&debug=1' + (renderer === '2d' ? '&renderer=2d' : ''),
    '#brief/' + mission, viewport);
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    document.getElementById('flight-debug').open = false;
    advanceFlightTest(3.4);
  });
  assert.equal(await page.evaluate(() => window.__renderer), renderer === '2d' ? 'canvas2d' : renderer);
  return page;
}

async function snapshot(page) {
  return page.evaluate(() => {
    const g = window.__flightDebug;
    const enemy = g.lock;
    const tag = enemy.tag;
    const typing = enemy.typing;
    const stage = document.getElementById('flight-stage').getBoundingClientRect();
    const rect = element => {
      const {left, right, top, bottom} = element.getBoundingClientRect();
      return {left: left-stage.left, right: right-stage.left, top: top-stage.top, bottom: bottom-stage.top};
    };
    const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const box = rect(tag);
    const row = rect(typing.querySelector('.typed-input-row'));
    const input = document.getElementById('flight-input');
    const compose = typing.querySelector('.composing');
    const previous = typing.querySelector('.typed-input-row .ok');
    const wrong = typing.querySelector('.typed-input-row :is(.wrong,.homophone)');
    const expected = wrong?.querySelector('small');
    const goal = typing.querySelector('.typed-goal-row');
    const cells = goal ? [...goal.querySelectorAll('.typed-ch')] : [];
    const current = goal?.querySelector('.current');
    const inside = (a, b) => a.left >= b.left-1 && a.top >= b.top-1 &&
      a.right <= b.right+1 && a.bottom <= b.bottom+1;
    const target = rect(enemy.line ? enemy.passage : enemy.word);
    const inputBox = rect(input);
    const inputCenterDistance = Math.hypot(
      (row.left+row.right-inputBox.left-inputBox.right)/2,
      (row.top+row.bottom-inputBox.top-inputBox.bottom)/2);
    return {
      inline: !typing.hidden && typing.closest('.flight-tag') === tag &&
        inside(rect(typing), box) && inside(row, box) && target.bottom <= rect(typing).top,
      inStage: inside(box, {left: 0, top: 0, right: stage.width, bottom: stage.height}),
      plateOverlap: g.enemies.some(other => other !== enemy && overlaps(box, rect(other.tag))),
      otherTyping: g.enemies.some(other => other !== enemy && !other.typing.hidden),
      playerOverlap: overlaps(box, g.playerBounds),
      hullOverlap: overlaps(box, enemy.screen.hull),
      oldUI: Boolean(document.querySelector('#flight-typed,#flight-typed-link')),
      compose: {
        text: compose?.textContent, state: g.composing && g.compositionText,
        font: compose && parseFloat(getComputedStyle(compose).fontSize)
      },
      input: {
        overlaps: overlaps(inputBox, row), distance: inputCenterDistance,
        widthDifference: Math.abs(inputBox.right-inputBox.left-(row.right-row.left)),
        heightDifference: Math.abs(inputBox.bottom-inputBox.top-(row.bottom-row.top)),
        color: getComputedStyle(input).color,
        focused: document.activeElement === input
      },
      position: {x: enemy.screen.x, y: enemy.screen.y, rowX: row.left, rowY: row.top},
      previous: previous && {ch: previous.textContent, color: getComputedStyle(previous).color},
      wrong: wrong && {ch: wrong.lastChild.textContent, color: getComputedStyle(wrong).color},
      expected: expected && {
        ch: expected.textContent, smaller: parseFloat(getComputedStyle(expected).fontSize) < parseFloat(getComputedStyle(wrong).fontSize),
        above: rect(expected).bottom <= rect(wrong.lastElementChild).top+1
      },
      passage: tag.matches('.flight-tag.passage') && Boolean(tag.querySelector('.target-line')),
      current: current?.textContent, slot: cells.indexOf(current), count: cells.length,
      progress: enemy.progress,
      spaces: [...typing.querySelectorAll('.typed-ch.space')].map(cell => cell.textContent)
    };
  });
}

function checkPlate(state) {
  assert.ok(state.inline, JSON.stringify(state));
  assert.ok(state.inStage, JSON.stringify(state));
  assert.ok(!state.oldUI && !state.otherTyping, JSON.stringify(state));
  // The frozen plate cannot move away from ships or labels crossing its position.
  if (state.compose.state === false) {
    assert.ok(!state.plateOverlap && !state.playerOverlap && !state.hullOverlap, JSON.stringify(state));
  }
}

async function checkComposing(page, screenshot) {
  await page.evaluate(() => {
    const g = window.__flightDebug;
    const small = g.enemies.find(enemy => !enemy.units && !enemy.line);
    if (!small) throw Error('Expected a small enemy in mission 12');
    // The composition hook locks the nearest enemy. Pick a small ship regardless of the random wave.
    small.z = Math.min(...g.enemies.map(enemy => enemy.z))-1;
    window.__simulateCompose('');
    testFrame(16);
  });
  assert.ok(await page.evaluate(() => __flightDebug.lock.typing.querySelector('.typed-blank')));
  await page.evaluate(() => {
    const input = document.getElementById('flight-input');
    const oldStyle = input.style.cssText;
    window.__simulateCompose('ㄍㄠ');
    if (input.style.cssText !== oldStyle) throw Error('Input moved during compositionupdate');
    testFrame(16);
    for (const data of ['ㄍ', 'ㄍㄠ']) {
      const style = input.style.cssText;
      input.dispatchEvent(new CompositionEvent('compositionupdate', {data, bubbles: true}));
      if (input.style.cssText !== style) throw Error('Input moved during an ongoing composition update');
      testFrame(16);
      if (!__flightDebug.composing || __flightDebug.compositionText !== data) throw Error('Composition was interrupted');
    }
  });

  let first;
  let last;
  for (let frame = 0; frame < 5; frame++) {
    const state = await snapshot(page);
    checkPlate(state);
    assert.equal(state.compose.text, 'ㄍㄠ');
    assert.equal(state.compose.state, 'ㄍㄠ');
    assert.ok(state.compose.font >= 22);
    assert.ok(state.input.overlaps && state.input.distance <= 12 && state.input.focused, JSON.stringify(state.input));
    assert.ok(state.input.widthDifference <= 1 && state.input.heightDifference <= 1);
    assert.equal(state.input.color, 'rgba(0, 0, 0, 0)');
    first ??= state.position;
    last = state.position;
    await page.evaluate(() => testFrame(45));
  }
  assert.ok(first.x !== last.x || first.y !== last.y, 'Enemy should move during the tracking check');
  if (screenshot) await page.screenshot({path: path.join(review, screenshot)});
}

async function checkWrongPick(page) {
  const expected = await page.evaluate(() => {
    const g = window.__flightDebug;
    const word = g.enemies.find(enemy => enemy.units?.length > 1);
    if (!word) throw Error('Expected a cruiser in mission 13');
    word.z = Math.min(...g.enemies.map(enemy => enemy.z))-1;
    window.__simulateIME({reading: '', text: word.units[0].text});
    testFrame(16);
    if (g.lock !== word) throw Error('First committed character did not lock the cruiser');
    document.getElementById('flight-sim-pick').click();
    // Let the post-commit plate ease finish so a larger topic-word cruiser can clear its hull.
    for (let i=0;i<20;i++) testFrame(16);
    return {correct: word.units[0].text, expected: word.units[1].text, wrong: g.wrongPick?.ch};
  });
  assert.ok(expected.wrong, 'Debug button should enter a homophone');
  const state = await snapshot(page);
  checkPlate(state);
  assert.deepEqual(state.previous, {ch: expected.correct, color: 'rgb(125, 255, 201)'});
  assert.deepEqual(state.wrong, {ch: expected.wrong, color: 'rgb(255, 106, 77)'});
  assert.deepEqual(state.expected, {ch: expected.expected, smaller: true, above: true});
  await page.screenshot({path: path.join(review, 'r22-wrongpick-multichar.png')});
}

async function checkMothership(page) {
  await page.evaluate(() => {
    window.__simulateIME({reading: '', text: '高度達2５層或 90 公尺'});
    window.__simulateCompose('ㄍㄠ');
    stepFlight(.42);
  });
  const state = await snapshot(page);
  checkPlate(state);
  assert.ok(state.passage && state.progress >= 14);
  assert.equal(state.current, await page.evaluate(() => __flightDebug.lock.line[__flightDebug.lock.progress]));
  assert.equal(state.slot, Math.floor(state.count/2));
  assert.ok(state.spaces.length && state.spaces.every(ch => ch === '〔空格〕'));
  assert.equal(state.compose.text, 'ㄍㄠ');
  await page.screenshot({path: path.join(review, 'r22-mothership-sentence.png')});
}

(async () => {
  const browser = await launch();
  async function verify(mission, viewport, renderer, name, check) {
    const page = await start(browser, mission, viewport, renderer);
    try {
      await check(page);
      assert.deepEqual(page.logs, []);
      console.log('PASS', name);
    } finally {
      await page.context().close();
    }
  }
  try {
    await verify(12, desktop, 'webgl', 'desktop composing and input tracking',
      page => checkComposing(page, 'r22-composing-small-enemy.png'));
    await verify(12, desktop, '2d', '2D composing and input tracking', page => checkComposing(page));
    await verify(12, phone, 'webgl', 'phone composing and input tracking',
      page => checkComposing(page, 'r22-phone.png'));
    await verify(13, desktop, 'webgl', 'cruiser wrong pick', checkWrongPick);
    await verify(20, desktop, 'webgl', 'mothership comparison and centered window', checkMothership);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
