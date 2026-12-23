const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
/* THE PARK HAS DEPTH, AND A FINGER CAN STILL REACH EVERY DOG.
 *
 * Dogs and props are sized by where their feet stand (src/domain/parkDepth.ts):
 * a dog at the back draws smaller than one in front. A far dog may draw smaller
 * than a finger, so it gets a 120 px touch box; a full-size dog does not, so a
 * tap just beside it still walks your dog there instead of petting it.
 * The canvas publishes each dog's on-screen box (data-dog-boxes, CSS px).
 */
const base=(process.env.DOG_URL||'http://127.0.0.1:4178').replace(/\/?\?.*$/,'').replace(/\/$/,'');
const out=process.env.DOG_EVIDENCE||'/tmp/dog-park-perspective';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:process.env.DOG_NATIVE_GL?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(60000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.clock.setFixedTime(new Date(2026,10,4,12)); // the whole pack is out by day
  await p.goto(base+'/?mode=play');
  await p.waitForFunction(()=>+document.querySelector('canvas')?.dataset.frames>5);
  await p.getByRole('button',{name:'Open Commons park'}).click();
  const park=p.locator('.park-world canvas');
  const boxes=()=>park.evaluate(c=>JSON.parse(c.dataset.dogBoxes||'[]'));
  await p.waitForFunction(()=>JSON.parse(document.querySelector('.park-world canvas')?.dataset.dogBoxes||'[]').length>=4);
  await p.waitForTimeout(2500);
  let rect=await park.boundingBox();

  // 1. Depth: the dog furthest back draws smaller than the dog furthest forward.
  {const d=await boxes(),back=d.reduce((a,c)=>c.y<a.y?c:a),front=d.reduce((a,c)=>c.y>a.y?c:a);
   assert(back.w<front.w,`back dog ${back.id} (${back.w}px) must draw smaller than front dog ${front.id} (${front.w}px)`);}

  // 2. A full-size dog: a tap 24 px beside its drawn edge, clear of every other dog, does not pet it.
  {const d=await boxes(),free=(t,x,y)=>d.every(q=>q===t||Math.abs(x-q.x)>q.w/2+30||y>q.y+30||y<q.y-q.h-30);
   const big=d.filter(o=>o.w>=120).map(o=>({o,x:o.x+o.w/2+24,y:o.y-o.h/2})).find(t=>t.x<rect.width-20&&free(t.o,t.x,t.y));
   assert(big,'a full-size dog with open lawn beside it');
   await p.mouse.click(rect.x+big.x,rect.y+big.y);await p.waitForTimeout(150);
   assert(!(await boxes()).some(o=>o.pet),`a tap beside ${big.o.id} walks, it must not pet`);}

  // 3. Watch mode zooms out to fit the pack, so dogs draw under a finger's width there.
  //    A tap just outside such a dog's drawing, but inside 120 px of it, still pets it.
  await p.close();
  const q=await b.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});q.setDefaultTimeout(60000);q.on('pageerror',e=>errors.push(e.message));
  await q.clock.setFixedTime(new Date(2026,10,4,12)); // the whole pack is out by day
  await q.goto(base+'/?mode=play');await q.waitForFunction(()=>+document.querySelector('canvas')?.dataset.frames>5);
  await q.getByRole('button',{name:'Open Commons park'}).click();
  await q.waitForFunction(()=>JSON.parse(document.querySelector('.park-world canvas')?.dataset.dogBoxes||'[]').length>=4);
  await q.getByRole('button',{name:'Watch the park full screen'}).click();
  const exit=q.getByRole('button',{name:'Stop watching'});
  await q.waitForSelector('.park-world--idle');
  await q.keyboard.press('Tab');
  await exit.focus();
  assert.equal(await exit.evaluate(el=>getComputedStyle(el).opacity),'1','Keyboard focus reveals the idle exit');
  const spot=await q.waitForFunction(()=>{
    const canvas=document.querySelector('.park-world canvas');
    const dogs=JSON.parse(canvas?.dataset.dogBoxes||'[]');
    for(const o of dogs){
      if(o.w<24||o.w>=116)continue;
      for(const side of [-1,1]){
        const x=o.x+side*(o.w/2+60)/2,y=o.y-o.h*.4;
        if(x<12||y<12||x>canvas.clientWidth-12||y>canvas.clientHeight-12)continue;
        if(dogs.every(d=>d===o||Math.abs(x-d.x)>Math.max(60,d.w/2)+6||y>d.y+12||y<d.y-Math.max(d.h,120)-6))return {o,x,y};
      }
    }
  },null,{timeout:20000});
  rect=await q.locator('.park-world canvas').boundingBox();
  {const t=await spot.jsonValue();
   const small=t.o,x=t.x,y=t.y;
   assert(Math.abs(x-small.x)>small.w/2&&Math.abs(x-small.x)<60,'the tap is outside the drawing, inside the 120 px box');
   await q.mouse.click(rect.x+x,rect.y+y);
   await q.waitForFunction(id=>JSON.parse(document.querySelector('.park-world canvas').dataset.dogBoxes||'[]').some(o=>o.id===id&&o.pet),small.id,{timeout:3000});
   await q.screenshot({path:out+'/small-dog-pet.png'});}
  // Leaving watch mode gives the page back: nothing inert, focus on the control that opened it.
  await exit.click();
  await q.waitForFunction(()=>!document.querySelector('.park-world--watching')&&!document.fullscreenElement&&!document.querySelector('[inert]'));
  await q.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Watch the park full screen',null,{timeout:2000});
  assert.deepEqual(errors,[]);
  console.log('PASS park depth: back dogs draw smaller; a tap beside a full-size dog walks; a tap within 120 px of a small far dog pets it.',out);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
