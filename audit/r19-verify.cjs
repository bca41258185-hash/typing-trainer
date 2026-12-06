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
    const stage=document.getElementById('flight-stage').getBoundingClientRect();
    const rel=r=>({left:r.left-stage.left,right:r.right-stage.left,top:r.top-stage.top,bottom:r.bottom-stage.top,w:r.width,h:r.height});
    const player=__flightDebug.playerBounds;
    const playerBox=player&&player.left!=null?{left:player.left,right:player.right,top:player.top,bottom:player.bottom}:{left:stage.width*.28,right:stage.width*.72,top:stage.height*.78,bottom:stage.height};
    const plates=[...document.querySelectorAll('.flight-tag')].filter(el=>el!==box).map(el=>{
      const r=rel(el.getBoundingClientRect());
      r.text=(el.innerText||'').replace(/\s+/g,' ').slice(0,24);
      return r;
    });
    const cs=getComputedStyle(box || input);
    const is=getComputedStyle(input);
    const overlap=(a,b)=>a&&b&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
    const area=(a,b)=>!overlap(a,b)?0:Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
    return {
      text:(body?.innerText || '').replace(/\s+/g,' ').trim(),
      inPlate:Boolean(box && body?.closest('.flight-tag')===box),
      oldUI:Boolean(document.querySelector('#flight-typed,#flight-typed-link')),
      html:(body?.innerHTML || '').slice(0,500),
      composing:__flightDebug.composing, compositionText:__flightDebug.compositionText,
      hidden:!body || body.hidden, display:cs.display, font:getComputedStyle(body || input).fontSize,
      box:box ? rel(box.getBoundingClientRect()) : null,
      input:rel(input.getBoundingClientRect()),
      inputDisplay:is.display, inputOpacity:is.opacity, inputFont:is.fontSize,
      inputZ:is.zIndex, inputDisabled:input.disabled,
      player:playerBox, stage:{w:stage.width,h:stage.height},
      hp:__flightDebug.hp, wp:__flightDebug.wrongPicks, judg:__flightDebug.lastJudgment,
      hasComposing:[...(body || input).querySelectorAll('.composing')].map(e=>e.textContent),
      hasOk:[...(body || input).querySelectorAll('.ok')].map(e=>e.textContent),
      hasHomo:[...(body || input).querySelectorAll('.homophone')].map(e=>e.innerText),
      hasWrong:[...(body || input).querySelectorAll('.wrong')].map(e=>e.innerText),
      plateHits:plates.map(pl=>({text:pl.text,area:Math.round(area(box && rel(box.getBoundingClientRect()),pl)),pl})).filter(x=>x.area>8),
      playerHit:Math.round(area(box && rel(box.getBoundingClientRect()),playerBox)),
      errs: window.__errs||null
    };
  });
  const checkBox=(m,tag)=>{
    if(m.hidden || !m.inPlate || m.oldUI) {
      fails.push(tag+': 輸入列未在目標字牌內，或舊面板仍存在');
      return;
    }
    if(m.inputDisplay==='none') fails.push(tag+': input display:none');
    if(!(m.input.w>=22 && m.input.h>=22)) fails.push(tag+': input 太小 '+JSON.stringify(m.input));
    if(Number(m.inputZ)<6) fails.push(tag+': input z-index 太低 '+m.inputZ);
    if(parseFloat(m.font)<24) fails.push(tag+': 字級太小 '+m.font);
    if(m.playerHit>40) fails.push(tag+': 顯示區遮主艦 area='+m.playerHit);
    if(m.plateHits.length) fails.push(tag+': 與字牌重疊 '+JSON.stringify(m.plateHits.map(x=>({t:x.text,a:x.area}))));
    if(m.box.left<-2 || m.box.top<-2 || m.box.right>m.stage.w+3 || m.box.bottom>m.stage.h+3)
      fails.push(tag+': 顯示區溢出 '+JSON.stringify(m.box)+' stage='+JSON.stringify(m.stage));
  };

  // 1 composing
  const p=await open('?unlock=all&debug=1#brief/13');
  await p.keyboard.press('Enter');
  await p.evaluate(()=>advanceFlightTest(3.2));
  await p.evaluate(()=>window.__simulateCompose('ㄍㄠ'));
  await p.evaluate(()=>testFrame(16));
  let m=await info(p);
  console.log('COMPOSE',JSON.stringify({text:m.text,composing:m.composing,compositionText:m.compositionText,font:m.font,hasComposing:m.hasComposing,input:m.input,box:m.box,z:m.inputZ,plateHits:m.plateHits,playerHit:m.playerHit,judg:m.judg}));
  if(!m.composing) fails.push('組字狀態未開');
  if(!m.hasComposing.join('').includes('ㄍ') && !m.text.includes('ㄍㄠ')) fails.push('組字內容沒出現 ㄍㄠ: '+m.text);
  checkBox(m,'組字中');
  await p.close();

  // 2 correct
  const pc=await open('?unlock=all&debug=1#brief/13');
  await pc.keyboard.press('Enter');
  await pc.evaluate(()=>advanceFlightTest(3.2));
  const pair=await pc.evaluate(()=>{
    const e=__flightDebug.enemies.find(x=>x.entry>=1 && x.units?.length>1);
    const ch=e.units?e.units[e.progress].text:e.line?e.line[e.progress]:e.text[e.progress];
    return {ch, text:e.units?e.units.map(u=>u.text).join(''):e.text};
  });
  await pc.evaluate(ch=>{
    window.__simulateIME({reading:'',text:ch});
  }, pair.ch);
  await pc.evaluate(()=>testFrame(16));
  m=await info(pc);
  console.log('CORRECT',JSON.stringify({target:pair,text:m.text,hasOk:m.hasOk,hp:m.hp,plateHits:m.plateHits,playerHit:m.playerHit,judg:m.judg}));
  if(m.hp!==100) fails.push('選對卻扣盾');
  if(!m.hasOk.length && !m.text.includes(pair.ch)) fails.push('選對未顯示綠字: '+m.text);
  checkBox(m,'選對');
  await pc.close();

  // 3 homophone — pick a target whose next char has a group (山/度/土/凝/高…)
  const ph=await open('?unlock=all&debug=1#brief/13');
  await ph.keyboard.press('Enter');
  await ph.evaluate(()=>advanceFlightTest(3.2));
  const pick=await ph.evaluate(()=>{
    // Prefer 山 (衫/杉) if present; else click the debug action after locking a grouped char.
    const groups=["在再","他她它","建見件健鍵艦","結節截","防房","構購夠","築竹竺","震鎮振陣","區屈軀","積機基雞肌激","耐奈","樓婁","劃畫話","梯踢","提題蹄","容榮融","蔽閉弊幣壁避","障帳脹","礙愛","坡潑","度渡鍍","施詩師獅","工公功攻","鋼剛綱","筋金今巾","凝寧","星猩腥","空崆","天添","光胱","山衫杉","河何合","火伙","雨宇語羽","風封峰","雲芸","月越岳","夜葉業","明名鳴","黑嘿","紅洪虹","藍蘭","飛非菲","船傳","鳥裊","魚余餘","草艸","樹術豎","林鄰","人仁","手守首","心新薪","門捫","書輸舒","字自","筆比彼","路陸鹿","橋喬僑","城成承","家加佳","前錢乾","後候厚","左佐","右又幼","高糕膏","低滴","早藻棗","晚碗","宙咒晝","太態泰","雷擂","電店殿","盾遁頓","戰站佔","隊對","微薇","晨陳沉","石時拾","小曉","快塊","慢漫幔","好郝","你妳","無吳","地弟第","土吐","是事市式室試視示","以已椅","為維唯","與予","由游油","個各","力立利例歷","必畢","線現縣限","量亮諒","須需鬚","皆階街","帶代戴","安氨","全泉權","質制置製治","面麵","值直職","方芳","位味未衛","性姓","進近晉","經京精","系細戲","通嗵","做坐座","岸案按","白帛","隔格革閣","拉啦","長常腸","物勿務霧","動洞凍","週周州","七漆","使始","變便遍","主煮","集級急","於魚余餘","同童銅","相香鄉","音因陰","牆強","聲生升","設社射","計記紀技際","規龜歸","標彪","準准"];
    const liveGroups = (window.__contentAudit && __contentAudit.homophones) || groups;
    const has=ch=>liveGroups.some(g=>g.includes(ch));
    const enemies=__flightDebug.enemies.filter(e=>e.entry>=1);
    let target=enemies.find(e=>{
      const ch=e.units?e.units[e.progress].text:e.line?e.line[e.progress]:e.text[e.progress];
      return has(ch);
    });
    if(!target){
      target=__flightDebug.movementAudit.addEnemy('小',0,0,40);
      __flightDebug.movementAudit.setFlightLock(target);
    }
    const ch=target.units?target.units[target.progress].text:target.line?target.line[target.progress]:target.text[target.progress];
    target.z=Math.min(...(__flightDebug.enemies.map(e=>e.z)), target.z)-1;
    return {ch, has:has(ch), text:target.units?target.units.map(u=>u.text).join(''):target.text};
  });
  console.log('HOMO target',pick);
  await ph.evaluate(()=>document.getElementById('flight-sim-pick').click());
  await ph.evaluate(()=>testFrame(16));
  m=await info(ph);
  console.log('HOMO',JSON.stringify({text:m.text,hasHomo:m.hasHomo,hp:m.hp,wp:m.wp,judg:m.judg,html:m.html,plateHits:m.plateHits}));
  if(m.hp!==100) fails.push('同音卻扣盾');
  if(m.wp<1) fails.push('wrongPicks 沒加: '+m.judg);
  if(!m.hasHomo.length) fails.push('同音未標示: '+m.text+' '+m.html);
  const tipOk=m.hasHomo.some(t=>/[\u4e00-\u9fff]/.test(t));
  if(!tipOk) fails.push('同音沒有正確字提示: '+JSON.stringify(m.hasHomo));
  checkBox(m,'同音選錯');
  await ph.close();

  // 4 multi / boss compare
  const p20=await open('?unlock=all&debug=1#brief/20');
  await p20.keyboard.press('Enter');
  await p20.evaluate(()=>advanceFlightTest(3.5));
  const bossCh=await p20.evaluate(()=>__flightDebug.enemies[0].line[__flightDebug.enemies[0].progress]);
  await p20.evaluate(ch=>{
    window.__simulateIME({reading:'',text:ch});
  }, bossCh);
  await p20.evaluate(()=>testFrame(16));
  await p20.evaluate(()=>window.__simulateCompose('ㄍㄠ'));
  await p20.evaluate(()=>testFrame(16));
  m=await info(p20);
  console.log('MULTI',JSON.stringify({text:m.text,hasOk:m.hasOk,hasComposing:m.hasComposing,box:m.box,plateHits:m.plateHits,playerHit:m.playerHit}));
  if(!m.text.includes('目標') || !m.text.includes('你打的')) fails.push('多字沒有對照列: '+m.text);
  if(!m.hasOk.length) fails.push('多字沒有已打對的綠字');
  if(!m.hasComposing.length) fails.push('多字沒有組字中標示');
  checkBox(m,'多字對照');
  await p20.close();

  // 5 mobile 390x844 composing
  const pm=await open('?unlock=all&debug=1#brief/13',{width:390,height:844});
  await pm.keyboard.press('Enter');
  await pm.evaluate(()=>advanceFlightTest(3));
  await pm.evaluate(()=>window.__simulateCompose('ㄍㄠ'));
  await pm.evaluate(()=>testFrame(16));
  m=await info(pm);
  const overflow=await pm.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  console.log('MOBILE',JSON.stringify({text:m.text,box:m.box,stage:m.stage,font:m.font,plateHits:m.plateHits,playerHit:m.playerHit,overflow}));
  if(overflow>2) fails.push('手機橫向溢出 '+overflow);
  checkBox(m,'手機');
  await pm.close();

  // 6 raw mode
  const pr=await open('?unlock=all&debug=1#brief/3');
  await pr.keyboard.press('Enter');
  await pr.evaluate(()=>advanceFlightTest(3));
  const code=await pr.evaluate(()=>{
    const e=__flightDebug.enemies.filter(x=>x.entry>=1 && x.codes.length>1).sort((a,b)=>a.z-b.z)[0];
    e.z=Math.min(...__flightDebug.enemies.map(enemy=>enemy.z))-1;
    return e.codes[0];
  });
  await pr.evaluate(()=>document.getElementById('flight-input').focus());
  await pr.keyboard.press(code);
  await pr.evaluate(()=>testFrame(16));
  m=await info(pr);
  console.log('RAW',JSON.stringify({text:m.text,hasOk:m.hasOk,plateHits:m.plateHits,judg:m.judg,hp:m.hp}));
  const rawShown=(m.hasOk.join('')+' '+m.text).replace(/目標|你打的|注音|選字中|等待輸入|[·…｜|]/g,'');
  if(/[A-Za-z]/.test(rawShown)) fails.push('注音顯示出現英文: '+m.text+' ok='+m.hasOk.join());
  if(!m.hasOk.length) fails.push('注音模式沒有顯示已打的注音: '+m.text);
  checkBox(m,'注音模式');
  await pr.close();

  // 7 boss + later approach sprint smoke
  const pb=await open('?unlock=all&debug=1#brief/20');
  await pb.keyboard.press('Enter');
  await pb.evaluate(()=>advanceFlightTest(5));
  await pb.close();

  // 8 2d fallback composing smoke
  const p2=await open('?unlock=all&debug=1&renderer=2d#brief/13');
  await p2.keyboard.press('Enter');
  await p2.evaluate(()=>advanceFlightTest(3));
  await p2.evaluate(()=>window.__simulateCompose('ㄍㄠ'));
  await p2.evaluate(()=>testFrame(16));
  m=await info(p2);
  console.log('2D',JSON.stringify({text:m.text,hasComposing:m.hasComposing,renderer:await p2.evaluate(()=>__renderer),plateHits:m.plateHits,errs:p2._errs}));
  checkBox(m,'2D 組字');
  if(!m.hasComposing.includes('ㄍㄠ')) fails.push('2D 缺少組字內容');
  if(p2._errs.length) fails.push('2D JS錯誤 '+p2._errs.join('; '));
  await p2.close();

  console.log('\n======== 總結 ========');
  if(fails.length){ fails.forEach(f=>console.log(' -',f)); process.exitCode=1; }
  else console.log('全部通過');
  await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
