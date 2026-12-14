const assert=require('node:assert/strict');
const {launch}=require('./lib.cjs');
const {start,finish}=require('./r33-test.cjs');

// Use the actual picker and restart path so the same renderer sees every topic.
function changeTopic(topic){
  const picker=document.querySelector('#endless-topic');
  picker.value=topic;
  picker.dispatchEvent(new Event('change'));
  document.querySelector('#flight-start').click();
  clearField();
  g.spawnAt=g.sentenceSpawnAt=g.battleshipAt=Infinity;
  testFrame();
  if(g.topic!==topic || g.phase!=='active') throw Error('Failed to start '+topic);
}
const topics=['daily_spoken','stocks','arena','exhibition'];
async function worlds(p,flat){
  const samples=[];
  for(let i=0;i<(flat?4:12);i++){
    await p.evaluate(changeTopic,topics[i%4]);
    samples.push(await p.evaluate(flat=>{
      const {planet,skyMap}=__r33.inspect();
      const data=flat?g.backdrop:planet.userData;
      const hash=canvas=>{
        const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
        let result=0;
        for(let j=0;j<pixels.length;j+=4093) result=Math.imul(result^pixels[j],16777619);
        return result;
      };
      return {id:data.world.id,sky:hash(flat?data.base:skyMap.image),
        surface:hash(flat?data.planet:data.bands.image),renderer:__renderer,
        visible:flat?null:['sphere','lens','moon','disc'].filter(key=>data[key].visible),
        maps:flat?null:[skyMap.uuid,data.bands.uuid],memory:__r33.stats().memory};
    },flat));
  }
  for(const key of ['id','sky','surface']) assert.equal(new Set(samples.map(s=>s[key])).size,4,key);
  assert.ok(samples.every(s=>s.renderer===(flat?'canvas2d':'webgl')));
  if(!flat){
    assert.deepEqual(samples.slice(0,4).map(s=>s.visible),[['lens'],['sphere','moon'],['sphere','moon'],['sphere','disc']]);
    for(const s of samples)assert.deepEqual(s.maps,samples[0].maps);
    assert.deepEqual(samples.slice(8),samples.slice(4,8));
  }
  console.log('PASS',samples[0].renderer,'4 distinct sky and surface textures',samples.at(-1).memory);
}

async function models(p){
  const result=await p.evaluate(()=>{
    window.addContact=type=>{
      const e=a.addEnemy('星河',0,0,32,type,0);
      Object.assign(e,{impactAt:g.time+12,approachDuration:15,approachProgress:.2,entry:1});
      testFrame();
      return e;
    };
    const types=['foe','elite','drone','stealth','gunship'];
    const rows=[];
    for(const type of types){
      clearField();
      const e=addContact(type);
      const ship=__r33.inspect().ships.get(e);
      const mesh=ship.hull.children.find(m=>Array.isArray(m.material));
      const {position,normal}=mesh.geometry.attributes;
      const finishes=mesh.material;
      const plates=finishes.filter(m=>m.metalnessMap && m.roughnessMap && m.bumpMap);
      rows.push({type,faces:position.count/3,normals:normal.count===position.count && normal.array.every(Number.isFinite),
        glass:finishes.some(m=>m.isMeshPhysicalMaterial && m.clearcoat>0 && m.roughness<.2),
        plates:plates.length,metal:Math.max(...plates.map(m=>m.metalness))-Math.min(...plates.map(m=>m.metalness)),
        rough:Math.max(...plates.map(m=>m.roughness))-Math.min(...plates.map(m=>m.roughness)),
        lamps:finishes.some(m=>m.emissiveIntensity>=2),engines:ship.jets.filter(j=>j.flame.material.emissiveIntensity>=2).length});
    }
    clearField();
    const e=addContact('elite'), other=addContact('foe');
    a.setFlightLock(e); stepFlight(.1);
    const focus=getComputedStyle(e.tag).filter, secondary=getComputedStyle(other.tag).filter;
    send(e,e.text);stepFlight(.1);
    const {fragments}=__r33.inspect(), geo=fragments.geometry, {position,cut,heat}=geo.attributes;
    const rim=new Set();
    for(let i=0;i<position.count;i++) if(cut.getX(i)===1) rim.add([position.getX(i),position.getZ(i)].join());
    geo.computeBoundingBox();
    const size=geo.boundingBox.getSize(new THREE.Vector3());
    const initial={active:fragments.count,instanced:fragments.isInstancedMesh,
      faces:position.count/3,outline:rim.size,thin:size.y/size.x,armor:!!fragments.material.bumpMap,
      hot:heat.getX(0),uuid:fragments.uuid,capacity:fragments.instanceMatrix.count};
    stepFlight(.63);
    const cool=heat.getX(0);
    stepFlight(2.3);
    const free=__r33.pools.debris;
    const memory=[];
    for(let pass=0;pass<5;pass++){
      for(const type of types){
        clearField();
        const contact=addContact(type);
        send(contact,contact.text);
        stepFlight(.06);
      }
      memory.push(__r33.stats().memory);
    }
    stepFlight(3);
    const pool=__r33.inspect().fragments;
    return {rows,focus,secondary,initial,cool,free,memory,uuid:pool.uuid,count:pool.count,end:__r33.pools.debris};
  });
  console.table(result.rows);
  for(const row of result.rows){
    assert.ok(row.faces>=1200 && row.normals && row.glass && row.lamps && row.engines===2,row.type);
    assert.ok(row.plates>=3 && row.rough>.3 && row.metal>.15,row.type);
  }
  assert.equal(result.focus,'none');
  assert.match(result.secondary,/brightness/);
  const {initial,cool,free,memory}=result;
  assert.ok(initial.instanced && initial.faces>=60 && initial.outline>=9 && initial.thin<.2 && initial.armor);
  assert.ok(initial.active>=8 && initial.hot>cool && cool>0);
  assert.equal(initial.uuid,result.uuid);
  assert.equal(result.count,0);
  assert.deepEqual(free,{active:0,free:initial.capacity,total:initial.capacity});
  assert.deepEqual(result.end,free);
  for(const m of memory.slice(2))assert.deepEqual(m,memory[1]);
  console.log('PASS actual instanced armour, cooling, recycling and 25 kills',initial,cool,memory);
}

async function feedback(p){
  const run=await p.evaluate(()=>{
    clearField();g.combo=0;g.speed=1.2;g.pulseUntil=g.frenzyUntil=0;g.warpAt=null;
    const e=__spawnBattleship();
    g.spawnAt=g.sentenceSpawnAt=Infinity;
    a.setFlightLock(e);stepFlight(2.5);
    const slow=__r33.post;
    send(e,e.text.slice(0,e.squad.parts[0].end));
    stepFlight(.06);
    const split=__r33.physics.enemies[0].setback;
    send(e,e.text.slice(e.progress,e.squad.parts.at(-1).start));
    stepFlight(1.1);
    send(e,e.text[e.progress]);
    const samples=[[0,0]];
    for(let i=0;i<50;i++){
      stepFlight(.02);
      const {setback,shudder}=__r33.physics.enemies[0];
      samples.push([setback,shudder]);
    }
    g.speed=3.2;testFrame();
    const fast=__r33.post;
    send(e,e.text.slice(e.progress));
    stepFlight(.06);
    const {breakup}=__r33.inspect();
    const bands=breakup.sections.map(({geometry})=>{
      const {index,attributes,groups}=geometry;
      let min=Infinity,max=-Infinity;
      for(const i of index.array){
        const z=attributes.position.getZ(i);
        min=Math.min(z,min);max=Math.max(z,max);
      }
      return {min,max,cap:groups.at(-1).count};
    });
    const interruption=breakup.setback;
    stepFlight(2);
    return {samples,slow,split,fast,interruption,bands,retired:!breakup.root.visible};
  });
  const peaks=column=>run.samples.map(s=>Math.abs(s[column])).filter((v,i,a)=>v>a[i-1]&&v>a[i+1]);
  assert.ok(run.interruption>.3 && run.retired && run.bands.length===3);
  assert.ok(run.bands.every(b=>b.cap>0 && b.max>b.min));
  for(const i of [0,1])assert.ok(Math.abs(run.bands[i].max-run.bands[i+1].min)<1e-5);
  console.log('PASS interrupted flagship, closed bulkheads',run.bands);
  assert.ok(run.slow.rays>0 && run.slow.speed===0 && run.fast.speed>.6);
  assert.ok(run.split>.3 && peaks(0).length>=2 && peaks(0)[0]>peaks(0)[1]);
  const amplitude=(from,to)=>Math.max(...run.samples.slice(from,to).map(s=>Math.abs(s[1])));
  const first=amplitude(0,8),echo=amplitude(8,18),tail=amplitude(18,50);
  assert.ok(first>echo && echo>.003 && tail<echo*.5,JSON.stringify({first,echo,tail}));
  assert.deepEqual(run.samples.at(-1),[0,0]);
  console.log('PASS split, two recoil peaks, scatter and radial blur',run.split,peaks(0),run.slow,run.fast);
  await p.emulateMedia({reducedMotion:'reduce'});
  assert.deepEqual(await p.evaluate(()=>{
    clearField();
    const e=__spawnBattleship();
    g.spawnAt=g.sentenceSpawnAt=Infinity;
    stepFlight(2.3);
    send(e,e.text.slice(0,e.squad.parts.at(-1).start));stepFlight(.1);
    send(e,e.text[e.progress]);stepFlight(.1);
    const {setback,shudder}=__r33.physics.enemies[0];
    return [setback,shudder,__r33.post.speed];
  }),[0,0,0]);
}
async function main(){
  const b=await launch();
  try{
    const p=await start(b);
    await worlds(p,false);
    await models(p);
    await feedback(p);
    await finish(p);
    for(const quality of ['low','2d']){
      const fallback=await start(b,quality);
      if(quality==='2d'){
        await worlds(fallback,true);
        const motion=await fallback.evaluate(()=>{
          const e=__spawnBattleship();
          g.spawnAt=g.sentenceSpawnAt=Infinity;
          stepFlight(2.3);
          send(e,e.text.slice(0,e.squad.parts[0].end));stepFlight(.08);
          const hit=e.setback;
          stepFlight(1);
          return [hit,e.setback,e.shudder];
        });
        assert.ok(motion[0]>.3 && motion[1]===0 && motion[2]===0);
      }
      assert.deepEqual(await fallback.evaluate(()=>{
        g.speed=3.2;testFrame();
        const {enabled,speed,rays}=__r33.post;
        return [enabled,speed,rays];
      }),[false,0,0]);
      await finish(fallback);
    }
    console.log('PASS R33 Round 3');
  }finally{await b.close()}
}
if(require.main===module) main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={changeTopic,topics};
