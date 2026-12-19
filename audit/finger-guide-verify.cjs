// Ten-finger guide audit: 指法圖 modal (home + practice, desktop + phone),
// live finger hint during practice, diagnosis 錯誤率/指法分區 toggle.
//   node audit/finger-guide-verify.cjs      (BASE defaults to 127.0.0.1:8772)
// Screenshots: review/finger-guide-modal.png, finger-guide-practice.png, finger-guide-clinic.png (no debug panel).
const assert = require('node:assert/strict');
const fs = require('node:fs');
process.env.BASE ||= 'http://127.0.0.1:8772/index.html';
const {launch,open} = require('./lib.cjs');
let fails=0, passes=0;
function check(ok,msg){ if(ok){passes++; console.log('PASS',msg);} else {fails++; console.log('FAIL',msg);} }
const seedSrc = fs.readFileSync(__dirname+'/clinic-readable-shots.cjs','utf8');
const clinicData = new Function(seedSrc.slice(seedSrc.indexOf('const keys'), seedSrc.indexOf('const views'))+'; return data;')();

const visible = (p,sel)=>p.evaluate(s=>{const e=document.querySelector(s); if(!e) return false; const r=e.getBoundingClientRect(); return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden';},sel);
const guideOpen = p=>p.evaluate(()=>document.getElementById('finger-guide').open);
const noOverflow = p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
async function endless(p){
  await p.evaluate(()=>{location.hash="#endless";});
  await p.waitForTimeout(500);
  await p.selectOption('#endless-input','raw'); await p.click('[data-drill=han]');
  await p.waitForFunction(()=>window.__flightDebug && window.__flightDebug.phase==="active",{timeout:8000});
  await p.waitForTimeout(600);
}
const state = p=>p.evaluate(()=>{const g=window.__flightDebug; return {phase:g.phase, open:document.getElementById('finger-guide').open,
  msgHidden:document.getElementById('flight-message').hidden, hash:location.hash, lock:g.lock?g.lock.text:null,
  target:document.getElementById('finger-target').textContent,
  lit:[...document.querySelectorAll('#finger-mini .lit')].map(e=>e.dataset.code||e.dataset.finger),
  toggle:document.getElementById('finger-toggle').textContent, miniHidden:document.getElementById('finger-mini').hidden,
  ls:localStorage.getItem('typing-trainer:finger-hint'), hintShown:getComputedStyle(document.getElementById('finger-hint')).display!=='none' && !document.getElementById('finger-hint').hidden};});

async function modalChecks(p,label,shot){
  check(await guideOpen(p), label+': 指法圖 opens');
  const info = await p.evaluate(()=>{const g=document.getElementById('finger-guide');
    return {keys:g.querySelectorAll('#finger-chart .fg-key').length, fingers:new Set([...g.querySelectorAll('#finger-chart .fg-key')].map(e=>e.dataset.finger)).size,
      hands:g.querySelectorAll('.fg-hands g[data-finger]').length, bumps:g.querySelectorAll('#finger-chart .fg-key i').length,
      lettersChecked:document.getElementById('finger-letters').checked,
      smallVisible:[...g.querySelectorAll('#finger-chart .fg-key small')].some(e=>getComputedStyle(e).display!=='none'),
      handsText:g.querySelector('.fg-hands').textContent, r:g.getBoundingClientRect().toJSON(), sw:g.scrollWidth, cw:g.clientWidth};});
  check(info.keys===51, label+': modal keyboard has 51 keys incl. space ('+info.keys+')');
  check(info.fingers===9, label+': 9 finger zones ('+info.fingers+')');
  check(info.hands===10, label+': two-hand SVG has 10 fingers ('+info.hands+')');
  check(info.bumps===2, label+': F/J bump markers');
  check(/左手/.test(info.handsText)&&/右手/.test(info.handsText), label+': hands labelled 左手/右手');
  check(info.lettersChecked && info.smallVisible, label+': English/number labels ON by default');
  check(info.sw<=info.cw+1 && info.r.left>=-1 && info.r.right<=p.viewportSize().width+1, label+': modal fits viewport');
  // click a key
  await p.locator('#finger-chart .fg-key[data-code=Semicolon]').click();
  let r = await p.evaluate(()=>({info:document.getElementById('finger-info').textContent,
    litKeys:[...document.querySelectorAll('#finger-chart .fg-key.lit')].map(e=>e.dataset.finger),
    litHands:[...document.querySelectorAll('#finger-chart .fg-hands .lit')].map(e=>e.dataset.finger)}));
  check(/^右小指/.test(r.info) && /基準鍵 ;/.test(r.info), label+': clicking ; shows 右小指 info ('+r.info+')');
  check(r.litKeys.length>3 && r.litKeys.every(f=>f==='rp') && r.litHands.length===1 && r.litHands[0]==='rp', label+': key click lights 右小指 keys + finger');
  // click a finger on the SVG
  await p.locator('#finger-chart .fg-hands g[data-finger=lr]').click();
  r = await p.evaluate(()=>({info:document.getElementById('finger-info').textContent,
    litKeys:[...document.querySelectorAll('#finger-chart .fg-key.lit')].map(e=>e.dataset.code)}));
  check(/^左無名指/.test(r.info) && ['Digit2','KeyW','KeyS','KeyX'].every(c=>r.litKeys.includes(c)) && r.litKeys.length===4, label+': finger click lights 左無名指 keys ('+r.litKeys+')');
  if (shot) await p.screenshot({path:shot});
  // toggle letters off/on
  await p.locator('#finger-letters').uncheck();
  check(await p.evaluate(()=>[...document.querySelectorAll('#finger-chart .fg-key small')].every(e=>getComputedStyle(e).display==='none')), label+': toggle hides English labels');
  await p.locator('#finger-letters').check();
  check(await p.evaluate(()=>[...document.querySelectorAll('#finger-chart .fg-key small')].some(e=>getComputedStyle(e).display!=='none')), label+': toggle shows English labels again');
}

(async()=>{
  const b = await launch();
  // ---------- desktop ----------
  {
    const p = await open(b,'?debug=1','',{width:1440,height:900},{hijack:false});
    await p.waitForTimeout(700);
    check(await visible(p,'.bridge-hero [data-finger-guide]'), 'desktop home: 指法圖 button visible');
    check(!(await visible(p,'#flight-guide')), 'desktop home: header 指法圖 hidden on home (no duplicate)');
    await p.locator('.bridge-hero [data-finger-guide]').click(); await p.waitForTimeout(250);
    await modalChecks(p,'desktop home modal');

    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    check(!(await guideOpen(p)), 'desktop home modal: Esc closes');
    await p.locator('.bridge-hero [data-finger-guide]').click(); await p.waitForTimeout(200);
    await p.locator('#finger-close').click(); await p.waitForTimeout(200);
    check(!(await guideOpen(p)), 'desktop home modal: X closes');
    await p.locator('.bridge-hero [data-finger-guide]').click(); await p.waitForTimeout(200);
    await p.mouse.click(8,880); await p.waitForTimeout(200);
    check(!(await guideOpen(p)), 'desktop home modal: backdrop click closes');
    check(await noOverflow(p), 'desktop home: no horizontal overflow');

    // practice
    await endless(p);
    check(await visible(p,'#flight-guide'), 'desktop practice: header 指法圖 visible');
    let s = await state(p);
    check(s.hintShown, 'desktop practice: live finger hint bar shown');
    check(/開/.test(s.toggle), 'desktop practice: hint default ON ('+s.toggle+')');
    // lock a multi-key enemy by typing its first code
    const first = await p.evaluate(()=>{const e=window.__flightDebug.enemies.find(e=>e.codes&&e.codes.length>1); return e&&e.codes[0];});
    check(!!first, 'desktop practice: found multi-key enemy');
    if (first) await p.keyboard.press(first);
    await p.waitForTimeout(300);
    s = await state(p);
    const expect = await p.evaluate(()=>{const g=window.__flightDebug; return g.lock? g.lock.codes[g.lock.rawOffset]:null;});
    check(!!s.lock && !!expect, 'desktop practice: enemy locked, next key '+expect);
    check(/指 → /.test(s.target) && /\(.+\)/.test(s.target), 'desktop practice: readout like 右食指 → ㄧ (U): '+s.target);
    check(s.lit.includes(expect) && s.lit.filter(x=>x!==expect).length>=1 && s.lit.filter(x=>x!==expect).every(x=>['lp','lr','lm','li','ri','rm','rr','rp','th'].includes(x)), 'desktop practice: target key + finger lit ('+s.lit+')');
    check(await noOverflow(p), 'desktop practice: no horizontal overflow');
    await p.evaluate(()=>{const d=document.getElementById('flight-debug'); if(d) d.open=false;});
    await p.screenshot({path:'review/finger-guide-practice.png'});
    // toggle off / on / persistence
    await p.click('#finger-toggle'); await p.waitForTimeout(200);
    s = await state(p);
    check(/關/.test(s.toggle) && s.miniHidden && s.ls==='off', 'desktop practice: toggle OFF hides mini keyboard/hands');
    await p.click('#finger-toggle'); await p.waitForTimeout(200);
    s = await state(p);
    check(/開/.test(s.toggle) && !s.miniHidden && s.ls==='on', 'desktop practice: toggle ON restores hint');
    // modal during practice: Esc / backdrop / X must not leave or pause the battle, keys must not fire
    await p.click('#flight-guide'); await p.waitForTimeout(200);
    check(await guideOpen(p), 'desktop practice: 指法圖 opens during battle');
    const before = await p.evaluate(()=>JSON.stringify(window.__flightDebug.enemies.map(e=>[e.text,e.rawOffset])));
    await p.keyboard.press('KeyJ'); await p.keyboard.press('KeyK');
    const after = await p.evaluate(()=>JSON.stringify(window.__flightDebug.enemies.map(e=>[e.text,e.rawOffset])));
    check(before===after, 'desktop practice: typing while modal open does not shoot');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    s = await state(p);
    check(!s.open && s.phase==='active' && s.msgHidden && s.hash==='#endless', 'desktop practice: Esc closes modal only, battle continues '+JSON.stringify(s));
    await p.click('#flight-guide'); await p.waitForTimeout(200);
    await p.mouse.click(6,500); await p.waitForTimeout(300);
    s = await state(p);
    check(!s.open && s.phase==='active' && s.msgHidden, 'desktop practice: backdrop closes modal, battle continues');
    await p.click('#flight-guide'); await p.waitForTimeout(200);
    await p.click('#finger-close'); await p.waitForTimeout(300);
    s = await state(p);
    check(!s.open && s.phase==='active' && s.msgHidden, 'desktop practice: X closes modal, battle continues');
    // after closing, typing works again
    const nx = await p.evaluate(()=>{const g=window.__flightDebug; return g.lock? g.lock.codes[g.lock.rawOffset]:null;});
    if (nx) { await p.keyboard.press(nx); await p.waitForTimeout(250); }
    check(await p.evaluate(()=>document.activeElement && document.activeElement.id==='flight-input'), 'desktop practice: input refocused after closing modal');
    check(p.logs.filter(l=>/PAGEERROR/.test(l)).length===0, 'desktop: no page errors '+p.logs.join(' | '));
    await p.context().close();
  }
  // clean modal screenshot without the debug panel
  {
    const p = await open(b,'','',{width:1440,height:900},{hijack:false});
    await p.waitForTimeout(700);
    await p.locator('.bridge-hero [data-finger-guide]').click(); await p.waitForTimeout(250);
    await p.locator('#finger-chart .fg-key[data-code=Semicolon]').click(); await p.waitForTimeout(150);
    check(await guideOpen(p) && await p.locator('#flight-debug').count()===0, 'desktop modal screenshot: open, no debug panel');
    await p.screenshot({path:'review/finger-guide-modal.png'});
    await p.context().close();
  }
  // persistence of OFF across reload
  {
    const p = await open(b,'?debug=1','',{width:1440,height:900},{hijack:false});
    await p.evaluate(()=>localStorage.setItem('typing-trainer:finger-hint','off'));
    await p.reload(); await p.waitForTimeout(600);
    await endless(p);
    const s = await state(p);
    check(/關/.test(s.toggle) && s.miniHidden, 'desktop: OFF setting persists after reload');
    await p.context().close();
  }
  // ---------- phone ----------
  for (const [label,vw] of [['phone portrait',{width:390,height:844}],['phone landscape',{width:844,height:390}]]) {
    const p = await open(b,'?debug=1','',vw,{hijack:false,ctx:{hasTouch:true,isMobile:true}});
    await p.waitForTimeout(700);
    check(await visible(p,'.bridge-hero [data-finger-guide]'), label+' home: 指法圖 button visible');
    check(await noOverflow(p), label+' home: no horizontal overflow');
    await p.locator('.bridge-hero [data-finger-guide]').tap(); await p.waitForTimeout(250);
    await modalChecks(p,label+' modal');
    await p.locator('#finger-close').tap(); await p.waitForTimeout(200);
    check(!(await guideOpen(p)), label+' modal: X closes');
    await endless(p);
    check(await visible(p,'#flight-guide'), label+' practice: header 指法圖 visible');
    const s = await state(p);
    check(!s.hintShown, label+' practice: live finger hint auto-hidden');
    check(await noOverflow(p), label+' practice: no horizontal overflow');
    const hdr = await p.evaluate(()=>[...document.querySelectorAll('.flight-navigation button,#flight-battle-actions button')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [e.textContent.trim(),r.left,r.right,r.top,r.bottom];}));
    const g = hdr.find(h=>h[0]==='指法圖');
    const clipped = hdr.some(h=>h[1]<-1 || h[2]>vw.width+1);
    const overlap = g && hdr.some(h=>h!==g && h[1]<g[2]-1 && h[2]>g[1]+1 && h[3]<g[4]-1 && h[4]>g[3]+1);
    check(!!g && !clipped && !overlap, label+' practice: header buttons not clipped/overlapping '+JSON.stringify(hdr));
    await p.locator('#flight-guide').tap(); await p.waitForTimeout(250);
    check(await guideOpen(p), label+' practice: 指法圖 opens');
    await p.screenshot({path:'review/finger-guide-'+label.replace(' ','_')+'-practice-modal.png'});
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    const s2 = await state(p);
    check(!s2.open && s2.phase==='active', label+' practice: Esc closes modal, battle continues');
    check(p.logs.filter(l=>/PAGEERROR/.test(l)).length===0, label+': no page errors '+p.logs.join(' | '));
    await p.context().close();
  }
  // ---------- clinic ----------
  for (const [label,vw] of [['desktop',{width:1440,height:940}],['phone',{width:390,height:844}]]) {
    const p = await open(b,'','',vw,{hijack:false});
    await p.waitForTimeout(600);
    await p.click('.bridge-clinic');
    await p.evaluate(d=>__clinic.seed(d),clinicData);
    await p.waitForTimeout(300);
    check(await p.locator('.cl-heat [data-heat]').count()===2, label+' clinic: 2-way toggle present');
    check(await p.locator('.cl-heat [data-chart=accuracy] span').first().isVisible(), label+' clinic: 錯誤率 view default');
    check(!(await p.locator('.cl-fingers').isVisible()), label+' clinic: finger summary hidden by default');
    await p.click('[data-heat=finger]'); await p.waitForTimeout(200);
    check(await p.locator('.cl-fingers').isVisible() && !(await p.locator('.cl-heat [data-chart=accuracy] span').first().isVisible()), label+' clinic: 指法分區 view shown');
    check(await p.locator('[data-heat=finger]').getAttribute('aria-pressed')==='true', label+' clinic: toggle state');
    const summary = await p.locator('.cl-fingers').innerText();
    check(/左食指 · 82%/.test(summary) && /拇指 · 資料不足/.test(summary), label+' clinic: per-finger summary ('+summary.replace(/\s+/g,' ')+')');
    const tips = await p.locator('.cl-tips').innerText();
    check(/左食指 正確率 82%/.test(tips), label+' clinic: weakest finger in tip cards');
    const ov = await p.evaluate(()=>[document.documentElement,document.querySelector('#flight-panel'),...document.querySelectorAll('.cl-wrap section,.cl-tips')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.tagName));
    check(ov.length===0, label+' clinic: no horizontal overflow '+JSON.stringify(ov));
    if (label==='desktop') {
      await p.locator('.cl-tips').first().evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
      await p.screenshot({path:'review/finger-guide-clinic.png'});
    } else await p.screenshot({path:'review/finger-guide-clinic-phone.png'});
    await p.click('[data-heat=accuracy]'); await p.waitForTimeout(200);
    check(await p.locator('.cl-heat [data-chart=accuracy] span').first().isVisible() && !(await p.locator('.cl-fingers').isVisible()), label+' clinic: back to 錯誤率 view');
    check(p.logs.filter(l=>/PAGEERROR/.test(l)).length===0, label+' clinic: no page errors '+p.logs.join(' | '));
    await p.context().close();
  }
  // clinic with little data: no fabricated numbers
  {
    const p = await open(b,'','',{width:1440,height:940},{hijack:false});
    await p.waitForTimeout(600);
    await p.click('.bridge-clinic');
    await p.evaluate(()=>__clinic.seed({sessions:[],diagnoses:[],ime:{},pairs:[],raw:{'ㄐ':{hits:2,errors:1,timeSum:900,timeCount:3,streak:0}}}));
    await p.waitForTimeout(300);
    if (await p.locator('[data-heat=finger]').count()) {
      await p.click('[data-heat=finger]');
      const summary = await p.locator('.cl-fingers').innerText();
      check(!/\d+%/.test(summary) && /資料不足/.test(summary), 'clinic sparse data: all fingers 資料不足 ('+summary.replace(/\s+/g,' ')+')');
      check(!/指 正確率/.test(await p.locator('.cl-tips').innerText()), 'clinic sparse data: no weakest-finger tip');
    } else check(false, 'clinic sparse data: toggle missing');
    await p.context().close();
  }
  await b.close();
  console.log('finger-guide PASS='+passes+' FAIL='+fails);
  process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
