const {launch,open:openPage}=require('./lib.cjs');
(async()=>{
  const b=await launch();
  const fails=[];
  async function open(path,viewport){
    const [query,hash]=path.split('#');
    const page=await openPage(b,query,'#'+hash,viewport);
    page._errs=page.logs;
    page.on('close',()=>{
      if(page.logs.length) fails.push(path+': '+page.logs.join(', '));
    });
    return page;
  }
  const info=async p=>p.evaluate(()=>{
    const target=__flightDebug.typedTarget;
    const box=target?.tag;
    const input=document.getElementById('flight-input');
    const body=target?.typing;
    const toast=document.getElementById('flight-toast');
    const warning=document.getElementById('flight-warning');
    const stage=document.getElementById('flight-stage').getBoundingClientRect();
    const rel=r=>({left:r.left-stage.left,right:r.right-stage.left,top:r.top-stage.top,bottom:r.bottom-stage.top,w:r.width,h:r.height});
    const player=__flightDebug.playerBounds;
    const playerBox=player&&player.left!=null?{left:player.left,right:player.right,top:player.top,bottom:player.bottom}:{left:stage.width*.28,right:stage.width*.72,top:stage.height*.78,bottom:stage.height};
    const plates=[...document.querySelectorAll('.flight-tag')].filter(el=>el!==box).map(el=>{
      const r=rel(el.getBoundingClientRect());
      r.text=(el.innerText||'').replace(/\s+/g,' ').slice(0,30);
      return r;
    });
    const hulls=(__flightDebug.enemies||[]).map(e=>e.screen&&e.screen.hull).filter(Boolean);
    const boxR=box ? rel(box.getBoundingClientRect()) : null;
    const ov=(a,b)=>a&&b&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
    const area=(a,b)=>!ov(a,b)?0:Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
    const e=__flightDebug.lock||__flightDebug.enemies[0];
    const current=e&&(e.line?e.line[e.progress]:e.units?e.units[e.progress]?.text:e.text?.[e.progress]);
    return {
      text:((body?.innerText || '')||'').replace(/\s+/g,' ').trim(),
      inPlate:Boolean(box && body?.closest('.flight-tag')===box),
      oldUI:Boolean(document.querySelector('#flight-typed,#flight-typed-link')),
      html:(body?.innerHTML || '').slice(0,700),
      composing:__flightDebug.composing, compositionText:__flightDebug.compositionText,
      hidden:!body || body.hidden, font:getComputedStyle(body || input).fontSize,
      box:boxR, input:rel(input.getBoundingClientRect()),
      inputDisplay:getComputedStyle(input).display, inputZ:getComputedStyle(input).zIndex,
      toast:{text:toast.textContent,z:getComputedStyle(toast).zIndex,cls:toast.className,box:rel(toast.getBoundingClientRect()),opacity:getComputedStyle(toast).opacity},
      warningZ:warning?getComputedStyle(warning).zIndex:null,
      typedZ:getComputedStyle(box?.parentElement || document.getElementById('flight-labels')).zIndex,
      plateZ: getComputedStyle(document.querySelector('.flight-tag')||box).zIndex,
      player:playerBox, stage:{w:stage.width,h:stage.height},
      hp:__flightDebug.hp, wp:__flightDebug.wrongPicks, judg:__flightDebug.lastJudgment,
      progress:e&&e.progress, current, line:e&&e.line&&e.line.join('').slice(0,40),
      hasComposing:[...(body || input).querySelectorAll('.composing')].map(el=>el.textContent),
      hasOk:[...(body || input).querySelectorAll('.ok')].map(el=>el.textContent),
      hasHomo:[...(body || input).querySelectorAll('.homophone')].map(el=>el.innerText),
      hasCurrent:[...(body || input).querySelectorAll('.current')].map(el=>el.textContent),
      hasSpace:[...(body || input).querySelectorAll('.space')].map(el=>el.textContent),
      plateHits:plates.map(pl=>({text:pl.text,area:Math.round(area(boxR,pl))})).filter(x=>x.area>12),
      hullHits:hulls.map(h=>Math.round(area(boxR,h))).filter(a=>a>30),
      playerHit:Math.round(area(boxR,playerBox)),
      errs:null
    };
  });
  const checkBox=(m,tag)=>{
    if(m.hidden || !m.inPlate || m.oldUI) {
      fails.push(tag+': 輸入列未在目標字牌內，或舊面板仍存在');
      return;
    }
    if(m.inputDisplay==='none') fails.push(tag+': input display:none');
    if(!(m.input.w>=22 && m.input.h>=22)) fails.push(tag+': input 太小 '+JSON.stringify(m.input));
    if(Number(m.inputZ)<6) fails.push(tag+': input z 太低 '+m.inputZ);
    if(parseFloat(m.font)<24) fails.push(tag+': 字級太小 '+m.font);
    if(m.playerHit>80) fails.push(tag+': 顯示區遮主艦 '+m.playerHit);
    if(m.hullHits.some(a=>a>2000)) fails.push(tag+': 顯示區蓋住船身 '+m.hullHits);
    if(m.plateHits.some(x=>x.area>2500)) fails.push(tag+': 顯示區蓋住字牌 '+JSON.stringify(m.plateHits));
    if(m.box.left<-2 || m.box.top<-2 || m.box.right>m.stage.w+3) fails.push(tag+': 溢出 '+JSON.stringify(m.box));
  };

  // 1 composing in the moving plate
  const p=await open('?unlock=all&debug=1#brief/13');
  await p.keyboard.press('Enter');
  await p.evaluate(()=>advanceFlightTest(3.2));
  await p.evaluate(()=>window.__simulateCompose('ㄍㄠ'));
  await p.evaluate(()=>testFrame(16));
  let m=await info(p);
  console.log('COMPOSE',JSON.stringify({text:m.text,composing:m.composing,hasComposing:m.hasComposing,box:m.box,plateHits:m.plateHits,playerHit:m.playerHit,judg:m.judg}));
  if(!m.composing || !m.hasComposing.join('').includes('ㄍ')) fails.push('組字內容沒出現');
  checkBox(m,'組字中');
  await p.evaluate(()=>advanceFlightTest(6.2));
  await p.evaluate(()=>testFrame(16));
  m=await info(p);
  checkBox(m,"移動中的組字");
  await p.close();

  // 2 homophone
  const ph=await open('?unlock=all&debug=1#brief/13');
  await ph.keyboard.press('Enter');
  await ph.evaluate(()=>advanceFlightTest(3.2));
  await ph.evaluate(()=>{
    const groups=["山衫杉","度渡鍍","土吐","凝寧","高糕膏","基積機","天添","白帛","宇雨","星猩腥","空崆","鋼剛綱","筋金今巾","容榮融","區屈軀"];
    const liveGroups=(window.__contentAudit && __contentAudit.homophones)||groups;
    const has=ch=>liveGroups.some(g=>g.includes(ch));
    const enemies=__flightDebug.enemies.filter(e=>e.entry>=1);
    let target=enemies.find(e=>{
      const ch=e.units?e.units[e.progress].text:e.text[e.progress];
      return has(ch);
    });
    if(!target){
      target=__flightDebug.movementAudit.addEnemy('小',0,0,40);
      __flightDebug.movementAudit.setFlightLock(target);
    }
    target.z=Math.min(...(__flightDebug.enemies.map(e=>e.z)), target.z)-1;
  });
  await ph.evaluate(()=>document.getElementById('flight-sim-pick').click());
  await ph.evaluate(()=>testFrame(16));
  m=await info(ph);
  console.log('HOMO',JSON.stringify({text:m.text,hasHomo:m.hasHomo,hp:m.hp,wp:m.wp,judg:m.judg,box:m.box}));
  if(m.hp!==100) fails.push('同音卻扣盾');
  if(m.wp<1 || !m.hasHomo.length) fails.push('同音未標示 '+m.judg+' '+m.text);
  checkBox(m,'同音選錯');
  await ph.close();

  // 3 boss sentence: skip spaces, NFKC digits, window, no empty-space miss
  const pb=await open('?unlock=all&debug=1#brief/20');
  await pb.keyboard.press('Enter');
  await pb.evaluate(()=>advanceFlightTest(3.5));
  const before=await pb.evaluate(()=>{
    const e=__flightDebug.enemies[0];
    return {line:e.line.join(''), progress:e.progress, ch:e.line[e.progress]};
  });
  console.log('BOSS start', before);
  // Type 高度達 then digits without spaces, including a fullwidth ２
  await pb.evaluate(()=>window.__simulateIME({reading:'',text:'高度達'}));
  await pb.evaluate(()=>testFrame(16));
  let mid=await pb.evaluate(()=>{
    const e=__flightDebug.enemies[0];
    return {progress:e.progress, ch:e.line[e.progress], hp:__flightDebug.hp, judg:__flightDebug.lastJudgment};
  });
  console.log('AFTER 高度達', mid);
  if(mid.ch===' ' || mid.ch==='\u3000') fails.push('打完「達」後仍停在空格: '+JSON.stringify(mid));
  if(mid.hp!==100) fails.push('跳過空格卻扣盾');
  if(/目標是『\s*』/.test(mid.judg||'')) fails.push('出現空白目標提示: '+mid.judg);
  // type halfwidth 2 then fullwidth ５
  await pb.evaluate(()=>window.__simulateIME({reading:'',text:'2'}));
  await pb.evaluate(()=>window.__simulateIME({reading:'',text:'５'}));
  await pb.evaluate(()=>testFrame(16));
  mid=await pb.evaluate(()=>{
    const e=__flightDebug.enemies[0];
    return {progress:e.progress, ch:e.line[e.progress], around:e.line.slice(Math.max(0,e.progress-3),e.progress+4).join(''), hp:__flightDebug.hp, judg:__flightDebug.lastJudgment};
  });
  console.log('AFTER 2５', mid);
  if(mid.ch===' ' || mid.ch==='\u3000') fails.push('打完數字後仍停在空格');
  if(mid.ch!=='層') fails.push('NFKC 全形數字未視為等價，目前是 '+JSON.stringify(mid));
  await pb.evaluate(()=>window.__simulateIME({reading:'',text:'層'}));
  await pb.evaluate(()=>window.__simulateCompose('ㄍㄠ'));
  await pb.evaluate(()=>testFrame(16));
  m=await info(pb);
  console.log('BOSS',JSON.stringify({text:m.text,progress:m.progress,current:m.current,hasCurrent:m.hasCurrent,hasSpace:m.hasSpace,hasOk:m.hasOk,hasComposing:m.hasComposing,box:m.box,hullHits:m.hullHits,judg:m.judg,hp:m.hp}));
  if(m.hp!==100) fails.push('母艦比對卻扣盾');
  if(!m.text.includes('目標') || !m.text.includes('你打的')) fails.push('母艦沒有對照列');
  if(m.hasCurrent.length===0) fails.push('對照列沒有標出目前字');
  if(/目標是『\s*』/.test(m.judg||'')) fails.push('母艦仍出現空白目標提示');
  // window should be centered: current visible
  if(!m.hasCurrent.includes(m.current)) {
    fails.push('目前字不在視窗中: '+m.current+' / '+m.text);
  }
  if(m.hullHits.some(a=>a>2500)) fails.push('母艦船身被蓋住 '+m.hullHits);
  checkBox(m,'母艦句子');

  // continue typing to mid-sentence to verify window centering
  await pb.evaluate(()=>window.__simulateIME({reading:'',text:'或 90 公尺以上的高層'}));
  await pb.evaluate(()=>testFrame(16));
  const win=await pb.evaluate(()=>{
    const e=__flightDebug.enemies[0];
    const current=e.typing.querySelector('.typed-goal-row .current');
    const row=current&&current.parentElement;
    const cells=[...row.querySelectorAll('.typed-ch')];
    const idx=cells.indexOf(current);
    return {progress:e.progress, ch:e.line[e.progress], idx, count:cells.length, text:e.typing.innerText.replace(/\s+/g,' ')};
  });
  console.log('WINDOW', win);
  if(win.progress>10 && win.idx>=0 && (win.idx<2 || win.idx>win.count-3)) fails.push('長句視窗沒有以目前字為中心: '+JSON.stringify(win));
  await pb.close();

  // 4 impact banner z-index
  const pi=await open('?unlock=all&debug=1#brief/13');
  await pi.keyboard.press('Enter');
  await pi.evaluate(()=>advanceFlightTest(3));
  await pi.evaluate(()=>{
    const g=__flightDebug;
    for(const e of g.enemies){ e.impactAt=g.time+1.2; e.approachProgress=0.9; e.warned=true; }
  });
  await pi.evaluate(()=>advanceFlightTest((__flightDebug.playedTime||3)+0.4));
  await pi.evaluate(()=>testFrame(16));
  m=await info(pi);
  console.log('IMPACT',JSON.stringify({toast:m.toast,typedZ:m.typedZ,warningZ:m.warningZ,judg:m.judg,text:m.text}));
  const toastOn=m.toast && /撞擊|逼近/.test(m.toast.text||'');
  if(!toastOn) {
    // force a visible impact toast via clicking? fallback trigger by setting danger
    await pi.evaluate(()=>{
      const toast=document.getElementById('flight-toast');
      // Try the real path: nearest urgent
      const g=__flightDebug;
      const e=g.enemies[0];
      if(e){ e.warned=true; e.urgentWarned=false; e.impactAt=g.time+1; e.approachProgress=0.93; e.entry=1; }
    });
    await pi.evaluate(()=>advanceFlightTest((__flightDebug.playedTime||3)+0.35));
    await pi.evaluate(()=>testFrame(16));
    m=await info(pi);
    console.log('IMPACT2',JSON.stringify({toast:m.toast,judg:m.judg}));
  }
  m=await info(pi);
  if(!/撞擊|逼近/.test(m.toast.text||m.judg||'')) fails.push('沒出現撞擊橫幅: '+JSON.stringify(m.toast)+' '+m.judg);
  if(Number(m.toast.z)<=Number(m.typedZ)) fails.push('撞擊橫幅 z-index 沒有高過輸入區 '+m.toast.z+' vs '+m.typedZ);
  if(Number(m.toast.z)!==10 || Number(m.warningZ)!==12) fails.push('撞擊橫幅或警示層級不符');
  await pi.close();

  // 5 mobile
  const pm=await open('?unlock=all&debug=1#brief/13',{width:390,height:844});
  await pm.keyboard.press('Enter');
  await pm.evaluate(()=>advanceFlightTest(3));
  await pm.evaluate(()=>window.__simulateCompose('ㄍㄠ'));
  await pm.evaluate(()=>testFrame(16));
  m=await info(pm);
  const overflow=await pm.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  console.log('MOBILE',JSON.stringify({text:m.text,box:m.box,font:m.font,overflow,plateHits:m.plateHits,playerHit:m.playerHit}));
  if(overflow>2) fails.push('手機橫向溢出 '+overflow);
  checkBox(m,'手機');
  await pm.close();

  // 6 sprint smoke in 2d + webgl
  const ps=await open('?unlock=all&debug=1#brief/13');
  await ps.keyboard.press('Enter');
  await ps.evaluate(()=>advanceFlightTest(3));
  await ps.evaluate(()=>{
    const g=__flightDebug;
    for(const e of g.enemies){ e.approachProgress=0.88; }
  });
  await ps.evaluate(()=>testFrame(16));
  await ps.close();

  console.log('\n======== 總結 ========');
  if(fails.length){ fails.forEach(f=>console.log(' -',f)); process.exitCode=1; }
  else console.log('全部通過');
  await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
