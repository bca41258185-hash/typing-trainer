const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {launch,open} = require('./lib.cjs');

const content = name => fs.readFileSync(path.join(__dirname,'content',name),'utf8');
const generated = vm.runInNewContext(content('generated.js') +
  '\nJSON.stringify({ZHUYIN_GEN, READ_OVERRIDES, TOPICS})');
const {ZHUYIN_GEN,READ_OVERRIDES,TOPICS} = JSON.parse(generated);
const fields = ['words','sentences','passages'];
const ids = ['mix',...Object.keys(TOPICS)];
const independent = new Set(['daily_spoken','stocks','arena','exhibition']);
const screenshot = name => path.join(__dirname,'..','review',`r24-topic-${name}.png`);
const storage = 'typing-trainer:v1';

function play({limit = Infinity, idle = false} = {}) {
  const g = __flightDebug;
  const observed = new Map();
  const input = document.getElementById('flight-input');
  const type = enemy => {
    if (g.raw) {
      const code = enemy.codes[enemy.rawOffset];
      if (code) input.dispatchEvent(new KeyboardEvent('keydown',{
        code,key:code === 'Space' ? ' ' : 'a',bubbles:true,cancelable:true
      }));
    } else {
      const ch = (enemy.line ?? enemy.text)[enemy.progress];
      if (ch != null) __simulateIME({reading:'',text:ch});
    }
  };
  // Use the same in-page stepping and input events as the perfect-play bot.
  let steps = 0;
  while (g.phase === 'active' && steps++ < 4000) {
    for (const enemy of g.enemies) {
      if (!enemy.extra && enemy.type !== 'battleship') {
        observed.set(enemy,{text:enemy.line?.join('') ?? enemy.text,cruiser:!!enemy.units});
      }
    }
    if (observed.size >= limit) break;
    if (idle) {
      stepFlight(1);
      continue;
    }
    const enemy = g.lock ?? g.enemies.reduce((a,b) => !a || a.z > b.z ? b : a,null);
    if (enemy) {
      g.movementAudit.setFlightLock(enemy);
      type(enemy);
      // Passage targets need a frame to skip ignored spaces and refresh their plate.
      if (/\s/u.test((enemy.line ?? enemy.text)[enemy.progress] ?? '')) stepFlight(.05);
      if (steps % 8 === 0) stepFlight(.05);
    } else stepFlight(.25);
  }
  return {steps,enemies:[...observed.values()],topic:g.topic,hp:g.hp,phase:g.phase,result:g.result};
}

async function run() {
  const browser = await launch();
  const errors = [];
  const pages = [];
  const create = async (hash,query='',viewport,options) => {
    const page = await open(browser,'?debug=1'+query,hash,viewport,options);
    pages.push(page);
    return page;
  };
  const goto = async (page,hash) => {
    await page.evaluate(value => {
      if (location.hash === value) window.dispatchEvent(new HashChangeEvent('hashchange'));
      else location.hash = value;
    },hash);
    await page.waitForFunction(value => location.hash === value &&
      (value.startsWith('#brief/') ? __flightDebug.phase === 'briefing' &&
        __flightDebug.lessonIndex === Number(value.slice(7)) : __flightDebug.panel === value.slice(1)),hash);
  };
  const start = async (page,level,id) => {
    await goto(page,`#brief/${level}`);
    await page.evaluate(topic => { __setTopic(topic); document.querySelector('#flight-start').click(); },id);
  };
  const checkPool = (flight,pool,count,topic) => {
    assert.equal(flight.topic,topic);
    const texts = flight.enemies.map(enemy => enemy.text);
    assert.equal(texts.length,count);
    assert.equal(new Set(texts).size,texts.length);
    for (const text of texts) assert.ok(pool.includes(text),`${topic}: ${text}`);
  };

  try {
    const page = await create('#bridge','&renderer=2d&variants=none');
    const data = await page.evaluate(() => {
      const {dictionary,topics,overrides,contextReadings,commonHan} = __contentAudit;
      const readings = {};
      for (const topic of Object.values(topics)) {
        for (const field of ['words','sentences','passages']) {
          for (const text of topic[field]) readings[text] = contextReadings(text);
        }
      }
      return {dictionary,topics,overrides,readings,commonHan};
    });
    assert.deepEqual(data.overrides,READ_OVERRIDES);
    assert.deepEqual(data.commonHan,Array.from(content('common_chars.txt').trim()));
    const counts = {};
    const report = content('report.md');
    for (const id of ids) {
      const {name,...topic} = data.topics[id];
      counts[name] = Object.fromEntries(fields.map(field => [field,topic[field].length]));
      if (id !== 'mix') {
        assert.deepEqual({name,...topic},TOPICS[id]);
        assert.ok(report.includes(`| ${name} | ${fields.map(field => topic[field].length).join(' | ')} |`),name);
      }
      for (const field of fields) {
        const union = new Set(ids.filter(id => id !== 'mix' && !independent.has(id))
          .flatMap(id => TOPICS[id][field]));
        if (id === 'mix') assert.deepEqual(new Set(topic[field]),union);
        for (const text of topic[field]) {
          for (const ch of text) {
            if (/\p{Script=Han}/u.test(ch)) assert.equal(data.dictionary[ch],ZHUYIN_GEN[ch],`${text}: ${ch}`);
          }
          assert.deepEqual(data.readings[text],READ_OVERRIDES[text] ?? Array.from(text,ch => ZHUYIN_GEN[ch] ?? ''),text);
        }
      }
    }
    console.table(counts);
    console.log('PASS authored pools, report counts, common characters and aligned context readings');

    for (const id of ids) {
      const topic = data.topics[id];
      await start(page,13,id);
      const word = await page.evaluate(play,{limit:12});
      checkPool(word,topic.words,12,id);
      assert.ok(word.enemies.some(enemy => enemy.cruiser));
      await goto(page,'#endless');
      await page.evaluate(() => document.querySelector('[data-drill="han"]').click());
      const endless = await page.evaluate(play,{limit:13});
      checkPool(endless,topic.words,13,id);
      assert.ok(endless.enemies.some(enemy => enemy.cruiser));
      assert.equal(endless.enemies.some(e => word.enemies.some(w => w.text === e.text)),false);
      for (const [level,field] of [[14,'sentences'],[15,'passages']]) {
        const texts = [];
        const total = Math.min(12,topic[field].length);
        for (let i=0;i<total;i++) {
          await start(page,level,id);
          const flight = await page.evaluate(play,{limit:1});
          checkPool(flight,topic[field],1,id);
          texts.push(flight.enemies[0].text);
        }
        assert.equal(new Set(texts).size,total,`${id}: level ${level} cursor`);
      }
    }
    await goto(page,'#endless');
    await page.selectOption('#endless-input','sentence');
    await page.selectOption('#endless-topic','history');
    await page.locator('[data-drill="han"]').click();
    checkPool(await page.evaluate(play,{limit:12}),data.topics.history.sentences,12,'history');
    console.log('PASS topic mission and endless pools, replay variety, cruisers and line cursors');

    await start(page,12,'mix');
    const picks = await page.evaluate(() => {
      const g = __flightDebug;
      const {dictionary,homophones} = __contentAudit;
      const {addEnemy,removeEnemy,setFlightLock} = g.movementAudit;
      const pairs = [];
      for (const group of homophones) {
        for (const ch of group) {
          const partner = Array.from(group).find(other => other !== ch && dictionary[other] === dictionary[ch]);
          if (dictionary[ch] && partner) pairs.push([ch,partner]);
        }
      }
      let seed = 24;
      for (let i=pairs.length-1;i>0;i--) {
        seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
        const j = seed % (i+1);
        [pairs[i],pairs[j]] = [pairs[j],pairs[i]];
      }
      let correct = 0;
      for (const [ch,partner] of pairs.slice(0,30)) {
        for (const enemy of [...g.enemies]) removeEnemy(enemy);
        const enemy = addEnemy(ch,0,0,46);
        setFlightLock(enemy);
        const before = g.errors;
        __simulateIME({reading:dictionary[partner],text:partner});
        if (g.wrongPick?.enemy === enemy && g.wrongPick.kind === 'homophone' && g.errors === before) correct++;
        __simulateBackspace();
      }
      for (const enemy of [...g.enemies]) removeEnemy(enemy);
      setFlightLock(addEnemy('高',0,0,46));
      const before = g.errors;
      __simulateIME({reading:'ㄇㄚ',text:'媽'});
      return {correct,errors:g.errors-before,wrongPick:!!g.wrongPick};
    });
    assert.deepEqual(picks,{correct:30,errors:1,wrongPick:false});
    console.log('PASS 30 homophone picks and separate wrong-reading error');

    for (const id of ['mix','classics_world','business']) {
      for (let level=0;level<22;level++) {
        await start(page,level,id);
        const flight = await page.evaluate(play,{});
        assert.equal(flight.result?.stars,3,JSON.stringify({id,level,...flight,enemies:flight.enemies.length}));
        assert.equal(flight.result.won,true);
      }
      console.log(`PASS 3-star perfect play, levels 0–21, ${id}`);
    }
    for (const level of [12,13,14,15]) {
      await start(page,level,'mix');
      const flight = await page.evaluate(play,{idle:true});
      assert.equal(flight.phase,'ended');
      assert.equal(flight.hp,0);
    }
    console.log('PASS idle shield depletion, levels 12–15');

    const desktop = await create('#brief/13');
    for (const level of [13,14,15]) {
      await goto(desktop,`#brief/${level}`);
      assert.ok(await desktop.getByRole('combobox',{name:'主題',exact:true}).isVisible());
    }
    await goto(desktop,'#brief/13');
    await desktop.selectOption('#brief-topic','classics_world');
    await desktop.reload();
    assert.equal(await desktop.inputValue('#brief-topic'),'classics_world');
    await desktop.screenshot({path:screenshot('picker')});
    await desktop.locator('#flight-start').click();
    await desktop.evaluate(() => stepFlight(3));
    assert.equal(await desktop.evaluate(() => __flightDebug.topic),'classics_world');
    await desktop.screenshot({path:screenshot('words')});

    for (const junk of ['constructor',{id:'arch'},null]) {
      await desktop.evaluate(({storage,junk}) => {
        localStorage.setItem(storage,JSON.stringify({settings:{topic:junk},campaign:{lines:{'zy2-15':7}}}));
        location.hash = '#brief/14';
      },{storage,junk});
      await desktop.reload();
      assert.equal(await desktop.inputValue('#brief-topic'),'mix');
      await desktop.locator('#flight-start').click();
      assert.equal(await desktop.evaluate(() => __flightDebug.enemies[0].line.join('')),
        await desktop.evaluate(() => __contentAudit.passageOrder('mix','sentence')[7]));
      await goto(desktop,'#bridge');
    }

    const phone = await create('#brief/13','',{width:390,height:844},{ctx:{isMobile:true,hasTouch:true}});
    await phone.selectOption('#brief-topic','business');
    await phone.screenshot({path:screenshot('picker-phone')});
    const picker = phone.getByRole('combobox',{name:'主題',exact:true});
    const bounds = await picker.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x+bounds.width <= 390 && bounds.y+bounds.height <= 844);
    await phone.locator('#flight-start').click();
    await phone.evaluate(() => stepFlight(3));
    console.log('PASS picker, phone bounds, reload, invalid save migration and legacy cursor');
    for (const item of pages) errors.push(...item.logs);
    assert.deepEqual(errors,[]);
    console.log('PASS clean console on desktop WebGL, desktop 2D and phone');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
