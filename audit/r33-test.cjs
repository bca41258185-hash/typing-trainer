const assert=require('node:assert/strict');
const {open,BASE}=require('./lib.cjs');
async function start(browser,quality='high',enabled=true,input='ime'){
  const p=await open(browser,'?debug=1&variants=none'+(quality==='2d'?'&renderer=2d':''),'#endless',{width:720,height:480},{
    init:()=>{let x=712;Math.random=()=>(x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296}});
  await p.addStyleTag({content:'#flight-debug{display:none!important}'});
  await p.locator('#flight-quality').evaluate((el,q)=>{el.value=q;el.dispatchEvent(new Event('change'))},quality==='2d'?'low':quality);
  await p.fill('#endless-difficulty','76');
  await p.selectOption('#endless-time','180');
  await p.selectOption('#endless-topic','daily_spoken');
  await p.selectOption('#endless-input',input);
  if(!enabled) await p.uncheck('#endless-long-sentences');
  await p.click('[data-drill=han]');
  assert.equal(await p.evaluate(()=>{
    window.g=__flightDebug;
    window.a=g.movementAudit;
    window.clearField=()=>[...g.enemies].forEach(e=>a.removeEnemy(e));
    window.send=(e,text)=>{
      a.setFlightLock(e);
      const el=document.querySelector('#flight-input');
      if(g.raw)el.dispatchEvent(new KeyboardEvent('keydown',{key:'a',code:text,bubbles:true,cancelable:true}));
      else {el.value=text;el.dispatchEvent(new InputEvent('input',{bubbles:true,data:text}))}
    };
    testFrame();
    return __renderer;
  }),quality==='2d'?'canvas2d':'webgl');
  return p;
}
async function finish(p){
  assert.deepEqual(await p.evaluate(origin=>performance.getEntriesByType('resource').map(r=>r.name)
    .filter(s=>/^https?:/.test(s)&&new URL(s).origin!==origin),new URL(BASE).origin),[]);
  assert.deepEqual(p.logs.filter(t=>/^(error:|PAGEERROR:|REQFAIL:)|WebGL flight unavailable/.test(t)),[]);
  await p.context().close();
}
module.exports={start,finish};
