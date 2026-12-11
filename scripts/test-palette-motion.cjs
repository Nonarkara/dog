const {openToys}=require('./fixtures/open-toys.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const base=process.env.DOG_URL||'http://127.0.0.1:4178';
const out=process.env.DOG_EVIDENCE||'/tmp/dog-palette-motion';
fs.mkdirSync(out,{recursive:true});

function checkZoomies(name,samples){
  const runs=samples.filter(s=>s.frame>=0&&s.frame<32);
  assert(runs.filter(s=>s.blend>0&&s.blend<1).length>=5,name+' has rendered joint in-betweens');
  assert(new Set(samples.map(s=>s.frame)).size>=8,name+' uses distinct drawings');
  const travel=Math.max(...runs.map(s=>s.x))-Math.min(...runs.map(s=>s.x));
  assert(travel>.06,name+' covers floor while running');
  const crossings=[];
  let largestStep=0;
  for(let i=1;i<samples.length;i++){
    const a=samples[i-1],b=samples[i];
    if(a.frame<0||b.frame<0||b.t-a.t>=80)continue;
    largestStep=Math.max(largestStep,Math.abs(b.x-a.x));
    const run=a.frame<32?a:b,turn=a.frame<32?b:a;
    if(run.frame>=32||turn.frame<48||turn.frame>=80)continue;
    // The left-facing gallop is mirrored to run right. The turn itself
    // contains both profile views, at 48 (left) and 64 (right).
    const side=run.facing>0?48:64;
    const gap=Math.abs(turn.frame-side);
    crossings.push({from:a.frame,to:b.frame,offset:Math.min(gap,32-gap)});
  }
  assert(crossings.length>=4,name+' must enter and exit both turns');
  assert(largestStep<.055,name+' jumped '+largestStep.toFixed(3)+' across the floor');
  assert(crossings.every(c=>c.offset<=3),name+' reversed facing at '+JSON.stringify(crossings));
  return {travel,largestStep,crossings};
}

(async()=>{
  const b=await chromium.launch({channel:process.env.DOG_BUNDLED_CHROMIUM?undefined:'chrome',headless:true});
  try{
    const p=await b.newPage({viewport:{width:390,height:844}});
    const errors=[],walls=[],motion={};
    p.on('pageerror',e=>errors.push(e.message));
    await p.clock.setFixedTime(new Date(2026,10,3,12));
    await p.goto(base+'/?mode=play');
    // Palette AA contrast is checked in src/domain/selftest.ts.
    for(const name of ['Expo','Mali','Oreo','Paolo','Hachiku']){
      if(name!=='Expo'){
        await p.locator('[aria-controls="dog-switcher"]').click();
        await p.getByRole('option').filter({hasText:new RegExp('^'+name)}).click();
      }
      await p.waitForFunction(()=>document.querySelector('.region-stage canvas')?.dataset.motionReady==='true');
      walls.push(await p.locator('.home-wall svg>rect').first().evaluate(e=>getComputedStyle(e).fill));
      assert.equal(await p.evaluate(()=>document.documentElement.scrollHeight),844);
      await p.screenshot({path:out+'/'+name+'.png'});
      await openToys(p);
      await p.getByRole('button',{name:'Zoomies',exact:true}).click();
      // Sample in the page so the test runner cannot skip the handoff frame.
      const samples=await p.evaluate(async()=>{
        const c=document.querySelector('.region-stage canvas'),start=performance.now(),rows=[];
        while(performance.now()-start<3550){
          const t=await new Promise(requestAnimationFrame),d=c.dataset;
          if(d.trick==='zoomies')rows.push({t,frame:+d.motionFrame,blend:+d.strideBlend,x:+d.x,facing:+d.facing});
        }
        return rows;
      });
      motion[name]={...checkZoomies(name,samples),samples};
    }
    assert.equal(new Set(walls).size,5,'Each companion owns a visibly different home wall');
    assert.deepEqual(errors,[]);
    fs.writeFileSync(out+'/report.json',JSON.stringify({walls,samples:motion.Expo.samples,motion,errors},null,2));
    console.log('PASS five companion rooms, interpolated strides and continuous Zoomies reversals');
  }finally{
    await b.close();
  }
})().catch(e=>{console.error(e);process.exit(1)});
