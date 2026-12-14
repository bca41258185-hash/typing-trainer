const bundled='/home/box/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright';
const core='/usr/local/lib/pnpm/5/node_modules/playwright-core';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || (require('node:fs').existsSync(core) ? core : bundled));
const BASE=process.env.BASE||'http://127.0.0.1:8771/index.html';
async function launch(){return chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});}
async function open(b,query='',hash='',vw={width:1280,height:720},opts={}){
  const ctx=await b.newContext({viewport:vw,...opts.ctx});
  const p=await ctx.newPage();
  p.logs=[]; 
  p.on('console',m=>{const t=m.type(); if(t==='error'||t==='warning') p.logs.push(t+': '+m.text());});
  p.on('pageerror',e=>p.logs.push('PAGEERROR: '+String(e).slice(0,300)));
  p.on('requestfailed',r=>p.logs.push('REQFAIL: '+r.url()));
  if(opts.init) await p.addInitScript(opts.init);
  if(opts.hijack!==false) await p.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>cb.name==='animateFlight'?(window.nextFlight=cb,0):raf(cb);
    let now=performance.now();
    window.advanceFlightTest=(target)=>{const g=__flightDebug;if(!g.lastFrame)nextFlight(now);let n=0;while(g.playedTime<target-1e-8&&g.phase==='active'&&n++<20000){now+=Math.min(1/20,target-g.playedTime)*1000;nextFlight(now);}};
    window.stepFlight=(sec)=>{const g=__flightDebug;if(!g.lastFrame)nextFlight(now);const end=g.playedTime+sec;let n=0;while(g.playedTime<end-1e-8&&g.phase==='active'&&n++<20000){now+=Math.min(1/20,end-g.playedTime)*1000;nextFlight(now);}};
    window.testFrame=(d=0)=>nextFlight(now+=d);
  });
  await p.goto(BASE+query+hash);
  return p;
}
module.exports={launch,open,BASE};
