const assert=require('node:assert/strict');
const {launch}=require('./lib.cjs');
const {start,finish}=require('./r33-test.cjs');
(async()=>{
  const browser=await launch();
  try{
    for(const quality of ['2d','high']){
      const p=await start(browser,quality);
      const out=await p.evaluate(()=>{
        clearField();
        g.spawnAt=g.sentenceSpawnAt=g.battleshipAt=Infinity;
        const single=(type,seconds)=>{
          const e=a.addEnemy('星河',0,0,32,type,0);
          Object.assign(e,{impactAt:g.time+seconds,approachDuration:12,approachProgress:1-seconds/12,entry:1});
          stepFlight(.1);
          return e;
        };
        const readout=()=>document.querySelector('#attack-readout').innerText;
        const dive=single('foe',.55);
        const small=[dive.attack.phase,dive.z];
        clearField();
        const cruiser=single('cruiser',1.8);
        const medium=[cruiser.attack.phase,cruiser.z,readout()];
        send(cruiser,cruiser.text);
        const cancelled=cruiser.attack.phase;
        g.spawnAt=g.sentenceSpawnAt=Infinity;
        const e=__spawnBattleship();
        g.spawnAt=g.sentenceSpawnAt=Infinity;
        a.setFlightLock(e);
        stepFlight(2.25);
        const parts=e.squad.parts;
        const complete=()=>send(e,e.text.slice(e.progress,parts[e.squad.current].end));
        e.attack.left=1.3; stepFlight(.1);
        const shot=e.attack, incoming=[shot.phase,Number.isFinite(shot.x+shot.y)];
        complete();stepFlight(.15);
        const saved=[shot.phase,readout(),g.hp,e.squad.current];
        complete();stepFlight(.8);
        const main=e.attack, charge=[main.kind,main.phase,main.duration,readout(),e.z];
        main.left=.3;
        complete(); stepFlight(.8);
        const stopped=[main.phase,g.hp,g.kills];
        clearField();
        const missed=__spawnBattleship();
        g.spawnAt=g.sentenceSpawnAt=Infinity;
        stepFlight(2.2);
        send(missed,missed.text.slice(0,missed.squad.parts.at(-1).start));
        stepFlight(.1);
        missed.attack.left=.1;
        stepFlight(.32);
        const hit=[missed.attack.phase,g.hp,readout(),g.combo];
        stepFlight(.55);
        return {small,medium,cancelled,incoming,saved,charge,stopped,hit,hp:g.hp};
      });
      console.log(quality,out);
      assert.equal(out.small[0],'dive');assert.ok(out.small[1]<out.medium[1]);
      assert.equal(out.medium[0],'incoming');assert.match(out.medium[2],/電漿彈/);
      assert.equal(out.cancelled,'intercepted');
      assert.deepEqual(out.incoming,['incoming',true]);
      assert.deepEqual(out.saved,['intercepted','電漿彈已攔截',100,1]);
      assert.deepEqual(out.charge.slice(0,2),['beam','charge']);
      assert.ok(out.charge[2]>6 && out.charge[4]>30);
      assert.match(out.charge[3],/主砲蓄力/);
      assert.deepEqual(out.stopped,['interrupted',100,2]);
      assert.deepEqual(out.hit,['fired',88,'主砲發射',0]);assert.equal(out.hp,88);
      if(quality==='high'){
        const motion=await p.evaluate(()=>{
          clearField();
          g.spawnAt=g.sentenceSpawnAt=g.battleshipAt=Infinity;
          const turn=slot=>{
            const e=a.addEnemy('歸航',0,0,32,'foe',slot);
            Object.assign(e,{impactAt:g.time+12,approachDuration:15,approachProgress:.2,entry:1});
            a.setFlightLock(e);
            stepFlight(.78);
            return __r33.physics.player;
          };
          const left=turn(1),right=turn(2);
          const camera=__r33.physics.camera;
          return {left,right,camera};
        });
        assert.ok(motion.left.bank*motion.right.bank<0 && motion.left.yaw*motion.right.yaw<0);
        assert.ok(Math.abs(motion.camera.bank)<Math.abs(motion.right.bank));
        await p.emulateMedia({reducedMotion:'reduce'});
        const still=await p.evaluate(()=>{
          stepFlight(.16);
          return __r33.physics;
        });
        for(const body of [still.player,still.camera]){
          assert.equal(Math.hypot(...body.angVel),0);
          assert.equal(Math.hypot(...body.pos),0);
        }
        console.log('PASS banking, camera attenuation and reduced motion');
      }
      await finish(p);
    }
    console.log('PASS dive, plasma interception, charge interruption and single shield loss');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
