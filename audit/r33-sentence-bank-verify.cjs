const assert=require('node:assert/strict');
const {launch,open}=require('./lib.cjs');
const {start,finish}=require('./r33-test.cjs');
(async()=>{
  const b=await launch();
  try{
    const p=await open(b,'?debug=1&renderer=2d','#endless');
    const result=await p.evaluate(()=>{
      const {topics,sectors,makeBag,contextReadings,flagshipLine,formation}=__contentAudit;
      const counts={};
      const named=Object.keys(topics).filter(id=>id!=='mix');
      if(named.length!==16) throw Error('Expected 16 authored topics');
      for(const id of named) for(const sentence of topics[id].sentences){
        const n=Array.from(sentence).length;
        const {parts}=formation(sentence);
        if(parts.length!==3 || parts.some(p=>!p.text) || parts.map(p=>p.text).join('')!==sentence)
          throw Error('Invalid three-ship split '+id+': '+sentence);
        if(n<14 || n>18) throw Error(id+' sentence length '+n+': '+sentence);
      }
      const normalize=s=>s.normalize('NFKC').replace(/[\s\p{P}]/gu,'');
      for(const [id,bank] of Object.entries({...topics,...sectors})){
        counts[id]={};
        for(const [field,min] of [['words',200],['sentences',100],...(!sectors[id]?[['fleet',100]]:[])]){
          const source=field==='fleet'?bank.sentences.filter(flagshipLine):bank[field];
          const n=source.length;
          if(n<min || new Set(source.map(normalize)).size!==n)throw Error(id+field+' count / duplicates');
          const bag=makeBag(source);
          let last;
          for(let i=0;i<3;i++){
            const seen=new Set();
            for(let j=0;j<n;j++){
              const item=bag.take();
              if(last===item||seen.has(item)||!source.includes(item))throw Error(id+' repeated '+item);
              const readings=contextReadings(item);
              if(readings.length!==item.length || Array.from(item).some((c,k)=>/\p{Script=Han}/u.test(c)&&!readings[k]))
                throw Error('Missing readings '+item);
              seen.add(item);
              last=item;
            }
          }
          counts[id][field]=n;
        }
      }
      return counts;
    });
    console.table(result);
    assert.equal(Object.keys(result).length,23);
    await finish(p);
    for(const mode of ['ime','sentence']){
      const q=await start(b,'2d',true,mode);
      const drawn=await q.evaluate(mode=>{
        const out=[];
        for(let i=0;i<100;i++){
          const e=g.enemies[0];
          if(!e)throw Error('No spawn '+i);
          out.push(e.text);
          clearField();
          g.spawnAt=g.sentenceSpawnAt=g.time;
          g.battleshipAt=Infinity;
          stepFlight(.05);
        }
        return out;
      },mode);
      assert.equal(new Set(drawn).size,100);
      console.log('PASS 100 actual spawns',mode);
      await finish(q);
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
