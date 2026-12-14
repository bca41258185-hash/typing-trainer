const assert=require('node:assert/strict');
const {launch,open}=require('./lib.cjs');
const {finish}=require('./r33-test.cjs');
(async()=>{
  const browser=await launch();
  try{
    const p=await open(browser,'','#bridge',{width:980,height:750},{init:()=>{
      localStorage.setItem('typing-trainer:v1',JSON.stringify({campaign:{stars:{'zy-01':2}}}));
    }});
    await p.evaluate(()=>{
      const T=THREE;
      window.audit={created:0,disposed:0,lost:0,geometry:0,texture:0,material:0,frames:0};
      T.WebGLRenderer=class extends T.WebGLRenderer{
        constructor(options){
          super(options);audit.created++;
          const dispose=this.dispose, loss=this.forceContextLoss, render=this.render;
          this.dispose=()=>{dispose.call(this);audit.disposed++};
          this.forceContextLoss=()=>{loss.call(this);if(this.getContext().isContextLost()) audit.lost++};
          this.render=(...args)=>{audit.frames++;render.apply(this,args)};
        }
      };
      for(const [key,Class] of [['geometry',T.BufferGeometry],['material',T.Material],['texture',T.Texture]]){
        const orig=Class.prototype.dispose;
        Class.prototype.dispose=function(){audit[key]++;orig.call(this)};
      }
    });
    for(let n=1;n<=5;n++){
      await p.evaluate(()=>location.hash='map');
      await p.waitForSelector('.atlas canvas');
      const states=await p.locator('.atlas button').evaluateAll(bs=>bs.map(b=>b.dataset.state));
      assert.deepEqual(states.slice(0,3),['done','open','locked']);
      const node=p.locator('.atlas [data-mission="1"]');
      if(n===1){
        const box=await node.boundingBox();
        const x=box.x+box.width/2,y=box.y-50;
        await p.mouse.move(x,y);
        await p.waitForSelector('.atlas .map-tip:visible',{timeout:3000});
        await p.mouse.click(x,y);
        await p.waitForSelector('.atlas[data-travel="1"]');
        await p.waitForURL('**#brief/1');
      }else if(n===2){
        await p.locator('[data-map-primary]').focus();
        await p.keyboard.press('Tab');await p.keyboard.press('Tab');
        assert.ok(await node.evaluate(el=>el===document.activeElement && el.hasAttribute('aria-label')));
        await p.keyboard.press('Enter');await p.waitForURL('**#brief/1');
      }else{
        const y=(await node.boundingBox()).y;
        await p.mouse.move(430,470);await p.mouse.down();await p.mouse.move(460,335,{steps:4});await p.mouse.up();
        await p.waitForFunction(y=>document.querySelector('.atlas [data-mission="1"]').getBoundingClientRect().y<y-90,y);
        await p.evaluate(()=>location.hash='bridge');
      }
      await p.waitForSelector('.atlas',{state:'detached'});
      const a=await p.evaluate(()=>({...audit}));
      assert.deepEqual([a.created,a.disposed,a.lost],[n,n,n]);
      assert.ok(a.geometry>=n*20 && a.texture>=n*3 && a.material>=n*22);
      await p.waitForTimeout(100);
      assert.equal(await p.evaluate(()=>audit.frames),a.frames);
      console.log('PASS release',n,a);
    }
    await finish(p);
    const phone=await open(browser,'','#map',{width:390,height:844},{
      ctx:{hasTouch:true,isMobile:true,reducedMotion:'reduce'}
    });
    const first=phone.locator('.atlas [data-mission="0"]');
    const locked=phone.locator('.atlas [data-mission="1"]');
    assert.equal(await locked.getAttribute('aria-disabled'),'true');
    const box=await first.boundingBox();
    const target=await locked.boundingBox();
    await phone.touchscreen.tap(target.x+target.width/2,target.y-45);
    await phone.waitForSelector('.map-tip:visible',{timeout:3000});
    assert.match(await phone.locator('.map-tip').innerText(),/解鎖/);
    assert.equal(new URL(phone.url()).hash,'#map');
    const client=await phone.context().newCDPSession(phone);
    const touch=(type,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:y===null?[]:[{x:148,y}]});
    await touch('touchStart',615);await touch('touchMove',465);await touch('touchEnd',null);
    await phone.waitForFunction(y=>document.querySelector('.atlas [data-mission="0"]').getBoundingClientRect().y<y-100,box.y);
    await touch('touchStart',440);await touch('touchMove',670);await touch('touchEnd',null);
    await phone.waitForFunction(y=>document.querySelector('.atlas [data-mission="0"]').getBoundingClientRect().y>=y-1,box.y);
    await phone.touchscreen.tap(box.x+box.width/2,box.y-49);
    await phone.waitForURL('**#brief/0',{timeout:3000});
    await finish(phone);
    console.log('PASS touch drag, locked tooltip, tap and reduced motion');
    for(const forced of [true,false]){
      const page=await open(browser,forced?'?renderer=2d':'','#map',undefined,forced?{}:{init:()=>{
        const orig=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:orig.call(this,type,...args)};
      }});
      assert.equal(await page.locator('.star-map .mission-node').count(),22);
      await finish(page);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
