const assert = require('node:assert/strict');
process.env.BASE = process.env.BASE || 'http://127.0.0.1:8772/index.html';
const {launch,open} = require('./lib.cjs');

function seed(kind) {
  const now = new Date();
  const date = [now.getFullYear(),now.getMonth()+1,now.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
  const store = {xp:450,streak:{last:date,count:kind==='streak'?12:3},games:[]};
  const clinic = {sessions:[],raw:{},ime:{}};
  for(let i=0;i<10;i++) {
    const time = new Date(now);
    time.setDate(now.getDate()-20+i);
    time.setHours(kind==='night'?1:12,0,0,0);
    const input = kind==='long'?'sentence':kind==='raw' || (kind==='cover' && i%2)?'raw':'ime';
    const hits = ({sharp:98,rush:78,careful:99,steady:93,swing:i%2?96:68,
      growth:i<5?72:94,cover:i<5?84:94})[kind] ?? 89+i%5;
    const speed = ({sharp:110,rush:108,careful:19,raw:79,cover:i%2?90+i:50-i})[kind] ?? 44;
    const stamp=kind==='cover' && i>=7 ? +now-(9-i) : +time;
    clinic.sessions.push({time:stamp,mode:'戰役',input,length:kind==='long'?'長句':'單字',hits,errors:100-hits,speed});
    if(kind==='retry' || kind==='cover') store.games.push({at:new Date(stamp).toISOString(),
      raw:input==='raw',won:kind!=='retry' || i!==7,speed,acc:hits});
  }
  if(kind==='picks') clinic.ime.船={hits:3,errors:7,pickErrors:6};
  if(kind==='cover') {
    clinic.raw={ㄓ:{hits:2,errors:12},ㄕ:{hits:8,errors:2},ㄅ:{hits:20},ㄆ:{hits:19},'ˇ':{hits:49,errors:1}};
    clinic.ime.船={hits:6,errors:4,pickErrors:4};
    clinic.pairs=[{mode:'raw',expected:'ㄓ',actual:'ㄗ',count:12}];
    clinic.diagnoses=[{time:+now,partial:true,categories:{聲母:{samples:10},介音:{samples:5}}}];
  }
  return {'typing-trainer:v1':JSON.stringify(store),'typing-trainer:clinic:v1':JSON.stringify(clinic)};
}
async function install(p,kind) {
  const data=await p.evaluate(seed,kind);
  await p.evaluate(values=>{for(const [k,v] of Object.entries(values)) localStorage.setItem(k,v);},data);
  await p.reload();
  await p.waitForSelector('#home-plan');
  return p.evaluate(()=>__home.summary());
}
async function shot(p,name) {
  assert.deepEqual(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll(
    '#view-game,#flight-panel,.home-grid section,.bridge-links article,#home-book,.book-grid')]
    .filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(el=>(el.id || el.className)+':'+el.clientWidth+'/'+el.scrollWidth+' '+el.outerHTML.slice(0,300))),[]);
  // The game has a fixed-height viewport and its own scroll container.
  const height=await p.evaluate(()=>document.querySelector('#flight-panel').scrollHeight+
    document.querySelector('#flight-panel').getBoundingClientRect().top);
  const style=await p.addStyleTag({content:'#view-game{height:'+Math.ceil(height+2)+'px!important}'});
  await p.evaluate(()=>document.querySelector('#flight-panel').scrollTop=0);
  await p.screenshot({path:'review/home-'+name+'.png',fullPage:true});
  await style.evaluate(el=>el.remove());
}
function clean(p) {
  assert.deepEqual(p.logs.filter(x=>/^(error|PAGEERROR):/.test(x)),[]);
}
async function checkCard(p,id) {
  assert(await p.locator('#home-title svg.crew').evaluate((svg,id)=>{
    const template=document.createElement('template');
    template.innerHTML=__home.portrait(id);
    return svg.isEqualNode(template.content.firstElementChild);
  },id),id);
}
async function portraitSheet(p,catalog) {
  const portraits=await p.evaluate(()=>__home.portraits());
  assert.equal(portraits.length,201);
  assert.deepEqual(portraits.map(t=>t.id),catalog.map(t=>t.id));
  const {createHash}=require('node:crypto');
  assert.equal(new Set(portraits.map(t=>createHash('sha256').update(t.svg).digest('hex'))).size,201);
  for(const {svg} of portraits) assert.doesNotMatch(svg,/<image|href\s*=|url\(\s*["']?http/i);
  assert.deepEqual(await p.evaluate(rows=>{
    const parser=new DOMParser();
    return rows.filter(({id,svg})=>{
      const doc=parser.parseFromString(svg,'image/svg+xml'), root=doc.documentElement;
      return doc.querySelector('parsererror') || root.localName!=='svg' || !root.getAttribute('viewBox') ||
        root.getAttribute('aria-hidden')!=='true' || svg!==__home.portrait(id);
    }).map(t=>t.id);
  },portraits),[]);
  const sheet=await p.context().newPage();
  await sheet.setViewportSize({width:1600,height:900});
  const css=await p.evaluate(()=>Array.from(document.styleSheets,s=>Array.from(s.cssRules,
    r=>r.cssText).filter(text=>text.includes('.crew') || text.includes('crew-shine')).join('\n')).join('\n'));
  const rows=catalog.map((t,i)=>({...t,svg:portraits[i].svg}));
  const roles=[...new Set(rows.map(t=>t.dimension))];
  const cells=roles.map(role=>rows.filter(t=>t.dimension===role).map(t=>
    `<article>${t.svg}<b>${t.name}</b><small>${t.rarity}</small></article>`).join('')).join('');
  await sheet.setContent(`<!doctype html><meta charset="utf-8"><style>${css}
    body{background:#071326;color:white;font:14px sans-serif;display:grid;grid-template-columns:repeat(10,1fr);gap:6px}
    article{background:#112742;border-radius:10px;text-align:center;padding:10px 0}
    article:first-child{grid-column:1/-1}
    article .crew{width:100px;margin:0 auto 6px}
    small{display:block;color:#bbd7ee;margin-top:3px}
  </style>${cells}`);
  const glints=sheet.locator('svg[data-rarity="傳說"] .crew-glint');
  assert.equal(await glints.count(),catalog.filter(t=>t.rarity==='傳說').length);
  await sheet.emulateMedia({reducedMotion:'no-preference'});
  assert(await glints.evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).animationName==='crew-shine')));
  await sheet.emulateMedia({reducedMotion:'reduce'});
  assert(await sheet.locator('svg[data-rarity="傳說"]').evaluateAll(nodes=>
    nodes.every(n=>!n.getAnimations({subtree:true}).length)));
  await sheet.screenshot({path:'review/title-portraits-sheet.png',fullPage:true});
  await sheet.close();
}
async function verify(browser,size) {
  const phone=size==='phone', viewport=phone?{width:390,height:844}:{width:1280,height:800};
  const p=await open(browser,size==='2d'?'?renderer=2d':'','',viewport,{ctx:{isMobile:phone,hasTouch:phone}});
  p.setDefaultTimeout(7000);
  for(const id of ['plan','status','analysis','title']) assert(await p.isVisible('#home-'+id));
  assert.equal(await p.locator('.bridge-links article').count(),4);
  assert(await p.isVisible('.bridge-hero [data-mission]'));
  assert(await p.isVisible('#main-nav'));
  assert.match(await p.innerText('#home-status'),/尚未診斷/);
  assert.match(await p.innerText('#home-title'),/剛報到的見習艦員/);
  assert.match(await p.innerText('[data-home-start]'),/開始遊戲診斷/);
  const catalog=await p.evaluate(()=>__home.titles());
  assert(catalog.length>=200);
  await checkCard(p,'rookie');
  if(size==='desktop') await portraitSheet(p,catalog);
  for(const key of ['name','id']) assert.equal(new Set(catalog.map(t=>t[key])).size,catalog.length);
  for(const t of catalog) {
    assert(/^\p{Script=Han}+$/u.test(t.name) && !/[舰员见习刚报领护跃飞师测绘图译码传编远寻宝银无环]/u.test(t.name),t.name);
    assert(['普通','稀有','史詩','傳說'].includes(t.rarity) && t.dimension && t.description);
  }
  await shot(p,'empty-'+size);
  await p.click('[data-home-start]');
  assert.deepEqual(await p.evaluate(()=>[__clinic.gameState().phase,__clinic.gameState().drill]),['active',false]);
  await p.evaluate(()=>history.replaceState(null,'',location.pathname+location.search));
  await p.reload();
  await p.waitForSelector('#home-plan');
  const s=await install(p,'cover');
  assert.deepEqual([s.level,s.rank,s.streak,s.weekly,s.weeklyPercent,s.milestone.remaining],[4,'中尉',3,4,80,270]);
  assert.equal(await p.locator('#home-plan progress').first().getAttribute('value'),'80');
  assert.equal(s.diagnosis.date,await p.evaluate(()=>new Date().toLocaleDateString('sv-SE').replaceAll('-','/')));
  assert.equal(s.accuracy.value,94);
  assert(s.raw.delta>0 && s.ime.delta<0);
  const status=await p.innerText('#home-status');
  for(const str of ['等級 4','中尉','94%',String(s.raw.value),String(s.ime.value),'鍵／分','字／分','↑','↓',s.diagnosis.date,'2/10','部分']) assert(status.includes(str),str);
  for(const str of ['連續練習 3 天','270 XP','ㄓ','4/5','80%']) assert((await p.innerText('#home-plan')).includes(str),str);
  for(const ul of await p.locator('#home-analysis ul').all()) assert.equal(await ul.locator('li').count(),3);
  assert.match(await p.innerText('#home-analysis'),/ㄓ 打成 ㄗ/);
  assert.match(await p.innerText('#home-analysis'),/聲調 ˇ 很穩，正確率 98%/);
  await shot(p,'seeded-'+size);
  await checkCard(p,s.title.id);
  await shot(p,'portrait-'+size);
  await p.click('[data-home-book]');
  assert.equal(await p.locator('[data-title]').count(),catalog.length);
  const unlocked=await p.evaluate(()=>__home.unlocked());
  assert.equal(await p.locator('[data-title]:enabled').count(),unlocked.length);
  assert((await p.innerText('#book-heading')).includes(unlocked.length+'/'+catalog.length));
  assert.equal(await p.evaluate(()=>__home.equip(document.querySelector('[data-title]:disabled').dataset.title)),false);
  assert(unlocked.length>0 && unlocked.length<201);
  assert.equal(await p.locator('.book-grid [data-title] > svg.crew').count(),201);
  assert.deepEqual(await p.locator('.book-grid [data-title]').evaluateAll((buttons,ids)=>
    buttons.filter(b=>{
      const svg=b.querySelector('svg.crew');
      return !svg || b.disabled===ids.includes(b.dataset.title) ||
        svg.classList.contains('silhouette')!==b.disabled;
    }).map(b=>b.dataset.title),unlocked),[]);
  assert.match(await p.innerText('[data-title="'+s.title.id+'"]'),/已裝備/);
  if(size!=='2d') {
    await shot(p,'titles-'+size);
    await p.screenshot({path:'review/home-portrait-book-'+size+'.png'});
  }
  await p.keyboard.press('Escape');
  assert(!(await p.isVisible('#home-book')));
  await p.click('[data-home-book]');
  await p.click('[data-close]');
  await p.click('[data-home-book]');
  const before=await p.locator('#home-title svg.crew').evaluate(el=>el.outerHTML);
  assert.notEqual(s.title.id,'rookie');
  await p.click('[data-title="rookie"]');
  await checkCard(p,'rookie');
  assert.notEqual(await p.locator('#home-title svg.crew').evaluate(el=>el.outerHTML),before);
  await p.reload();
  assert.match(await p.innerText('#home-title strong'),/見習艦員/);
  await p.click('[data-home-start]');
  assert.deepEqual(await p.evaluate(()=>{const g=__clinic.gameState();return [g.phase,g.drill,g.plan[0].mode];}),['active',true,'raw']);
  clean(p);
  await p.context().close();
}
const kinds=['sharp','rush','careful','steady','swing','streak','night','picks','growth','long','raw','retry'];
async function main() {
  const browser=await launch();
  try {
    for(const size of ['desktop','phone','2d']) await verify(browser,size);
    const p=await open(browser,'?renderer=2d');
    const ids=new Set();
    for(const kind of kinds) {
      const {title}=await install(p,kind);
      assert.equal(title.dimension,kind);
      ids.add(title.id);
      await p.reload();
      assert.deepEqual(await p.evaluate(()=>__home.title()),title);
    }
    assert(ids.size>=8);
    await p.evaluate(()=>__clinic.seed({ime:{船:{hits:2,errors:8,pickErrors:6}}}));
    assert.equal(await p.evaluate(()=>__home.plan().mode),'ime');
    await p.click('[data-home-start]');
    assert.equal(await p.evaluate(()=>__clinic.gameState().plan[0].mode),'ime');
    await p.evaluate(()=>history.replaceState(null,'',location.pathname+location.search));
    await p.reload();
    await p.evaluate(()=>__clinic.seed({raw:{ㄅ:{hits:12}}}));
    assert.equal(await p.evaluate(()=>__home.plan().action),'campaign');
    await p.click('[data-home-start]');
    assert.match(new URL(p.url()).hash,/^#brief\/\d+/);
    for (const disabled of [false,true]) {
      const test=await open(browser,'?renderer=2d','',{width:390,height:844},{init:disabled?
        ()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}):
        ()=>{for(const k of ['typing-trainer:v1','typing-trainer:clinic:v1','typing-trainer:titles:v1']) localStorage.setItem(k,'{bad');}});
      assert(await test.isVisible('#home-plan'));
      assert.equal(await test.evaluate(()=>__home.title().id),'rookie');
      clean(test);
      await test.context().close();
    }
    clean(p);
    console.log('Home verified',ids.size,'distinct profiles');
  } finally { await browser.close(); }
}
if(require.main===module) main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={seed,kinds};
