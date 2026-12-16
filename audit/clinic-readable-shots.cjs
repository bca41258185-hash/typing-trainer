// Realistic seeded screenshots for the readable diagnosis report (no debug panel).
process.env.BASE ||= 'http://127.0.0.1:8772/index.html';
const {launch,open} = require('./lib.cjs');
const keys = 'ㄅㄆㄇㄈㄉㄊㄋㄌㄍㄎㄏㄐㄑㄒㄓㄔㄕㄖㄗㄘㄙㄧㄨㄩㄚㄛㄜㄝㄞㄟㄠㄡㄢㄣㄤㄥㄦˊˇˋ˙'.split('');
let seed=7; const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
const raw={};
for (const k of keys) {
  const n=3+Math.floor(rnd()*25);
  let bad = Math.floor(rnd()*3);
  if ('ㄓㄔㄕㄣㄥˇ'.includes(k)) bad += 3+Math.floor(rnd()*4);
  if (rnd()<0.15) continue;
  const slow = 'ㄕㄖ'.includes(k);
  raw[k]={hits:Math.max(0,n-bad),errors:bad,timeSum:n*(slow?1500:500+Math.floor(rnd()*300)),timeCount:n,streak:bad?0:n};
}
raw['ㄅ']={hits:1,errors:0,timeSum:600,timeCount:1};
const han='的一是在不了有和人這中大來上國個到說們為子和'.split('');
const ime={};
for (const h of new Set(han)) { const n=4+Math.floor(rnd()*20); const e=Math.floor(rnd()*3); ime[h]={hits:n-e,errors:e,pickErrors:0,timeSum:n*900,timeCount:n,streak:e?0:3}; }
ime['船']={hits:6,errors:5,pickErrors:4,timeSum:12000,timeCount:10};
ime['在']={hits:14,errors:3,pickErrors:3,timeSum:14000,timeCount:16};
const data={raw,ime,pairs:[
  {mode:'raw',expected:'ㄓ',actual:'ㄗ',count:9},{mode:'raw',expected:'ㄥ',actual:'ㄣ',count:6},
  {mode:'raw',expected:'ㄔ',actual:'ㄘ',count:4},{mode:'ime',expected:'船',actual:'傳',count:4}],
  sessions:Array.from({length:24},(_,i)=>({time:Date.now()-(24-i)*3600000,mode:'戰役',input:['raw','ime','sentence','ime'][i%4],
    length:['單字','詞語','長句','單字'][i%4],hits:18+Math.floor(i*0.6)+Math.floor(rnd()*4),errors:Math.max(0,8-Math.floor(i/3))+Math.floor(rnd()*2),
    speed:(i%4===0?45:25)+Math.floor(i*0.7)+Math.floor(rnd()*5)})),
  diagnoses:[{time:Date.now()-86400000*2,partial:false,categories:{
    聲母:{samples:63,errors:7,timeSum:31500},介音:{samples:9,errors:0,timeSum:4500},韻母:{samples:39,errors:3,timeSum:19500},
    聲調:{samples:25,errors:4,timeSum:15000},易混淆組合:{samples:26,errors:6,timeSum:18200},常用字:{samples:60,errors:3,timeSum:54000},
    選字:{samples:12,errors:3,pickErrors:2,timeSum:12000},詞語:{samples:12,errors:1,timeSum:14400},短句:{samples:4,errors:0,timeSum:4800},長句:{samples:3,errors:1,timeSum:6000}}}]};
const views={desktop:{width:1440,height:940},phone:{width:390,height:844},'phone-landscape':{width:844,height:390}};
(async()=>{
  const b=await launch();
  for (const [name,vw] of Object.entries(views)) {
    const p=await open(b,'','',vw);
    await p.click('.bridge-clinic');
    await p.evaluate(d=>__clinic.seed(d),data);
    const panel='#flight-panel';
    const top=async sel=>p.locator(sel).first().evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
    await p.evaluate(()=>document.querySelector('#flight-panel').scrollTop=0);
    await p.screenshot({path:'review/clinic-readable-'+name+'-top.png'});
    await top('.cl-heat'); await p.screenshot({path:'review/clinic-readable-'+name+'-keyboard.png'});
    await top('.cl-coverage'); await p.screenshot({path:'review/clinic-readable-'+name+'-coverage.png'});
    await top('.cl-trend'); await p.screenshot({path:'review/clinic-readable-'+name+'-trend.png'});
    const ov=await p.evaluate(()=>[document.documentElement,document.querySelector('#flight-panel'),...document.querySelectorAll('.cl-wrap section')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.tagName));
    console.log(name,'overflow',JSON.stringify(ov),'logs',p.logs.join(' | '));
    if (name!=='phone-landscape') { await p.evaluate(()=>document.querySelector('#flight-panel').scrollTop=0);
      await p.screenshot({path:'review/clinic-readable-'+name+'-full.png',fullPage:true}); }
    await p.context().close();
  }
  // home
  for (const [name,vw] of Object.entries({desktop:views.desktop,phone:views.phone})) {
    const p=await open(b,'','',vw);
    await p.evaluate(d=>{localStorage.setItem('typing-trainer:clinic:v1',JSON.stringify(d));},data);
    await p.reload(); await p.waitForTimeout(800);
    await p.locator('#home-analysis').scrollIntoViewIfNeeded();
    await p.screenshot({path:'review/clinic-readable-'+name+'-home.png'});
    await p.context().close();
  }
  await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
