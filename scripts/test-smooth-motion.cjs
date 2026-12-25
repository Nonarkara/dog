/**
 * HE MOVES ON EVERY FRAME, AND HE WALKS ON A PHONE.
 *
 * Measured 22 December 2026: at 60 frames a second his body drawing changed only 20 to 30
 * times, unevenly, and on a 390 px phone he never walked at all. Rules:
 *   1. With a motion map, two frames in a row of a walk never show the same moment.
 *   2. The smeared turning drawings are never shown.
 *   3. On a phone he steps back to where the floor is long enough, walks side-on, and comes home.
 *   4. A small sheet that fails at first is asked for again, and he still walks.
 *   5. Without the map he still walks: the map is an extra, never a requirement. Refused or never answered.
 *   6. Of the walks toward you and away, only the whole drawings are shown.
 *   7. Walking home after a stroll says nothing: only a trick you asked for speaks.
 *   8. The park asks again for a sheet that failed, like home does.
 */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.DOG_URL||'http://127.0.0.1:4198',C='canvas[data-renderer="illustrated-2d"]';
const smeared=[6,10,18,21,22,25,26,30].map(k=>48+k),sideOn=m=>m>=32&&m<48||m>=112;
/** The choice of drawing is the evidence. Painting it too takes minutes on a machine without a GPU. */
const unpainted=()=>{WebGL2RenderingContext.prototype.drawElements=()=>{};};
async function watch(browser,viewport,seconds,setup=async()=>{},enough=()=>false,dog=''){
  const page=await browser.newPage({viewport});
  try{
    await page.clock.install({time:new Date(2026,10,4,12)});
    await page.addInitScript(()=>{let s=7;Math.random=()=>(s=(s*16807)%2147483647)/2147483647;});
    await page.addInitScript(unpainted);
    await setup(page);
    await page.goto(base+'/?mode=play');
    await page.waitForFunction(c=>+document.querySelector(c)?.dataset.frames>5,C);
    if(dog){
      await page.locator('[aria-controls="dog-switcher"]').click();await page.getByRole('option').filter({hasText:new RegExp('^'+dog)}).click();
      await page.waitForFunction(([c,d])=>document.querySelector(c)?.dataset.dog===d&&+document.querySelector(c).dataset.frames>5,[C,ids[dog]]);
    }
    // Retries wait on the page's clock, so move it on while the network answers.
    for(let i=0;i<200&&!await page.evaluate(c=>document.querySelector(c).dataset.motionReady==='true',C);i++){await page.clock.runFor(200);await page.waitForTimeout(20);}
    assert.equal(await page.evaluate(c=>document.querySelector(c).dataset.motionReady,C),'true','the walking art arrives');
    await page.clock.pauseAt(await page.evaluate(()=>Date.now())+1500);
    const seen=[];
    for(let f=0;f<seconds*60&&!(seen.length&&enough(seen.at(-1)));f++){await page.clock.runFor(f%3?17:16);seen.push(await page.evaluate(c=>{const d=document.querySelector(c).dataset;return{m:+d.motionFrame,b:+d.strideBlend,map:d.motionMap,trick:d.trick,x:+d.x,says:document.querySelector('.dog-cheer-caption')?.textContent||'',behaviour:d.behaviour,bridge:+d.bridge};},C));}
    return seen;
  }finally{await page.close();}
}
const ids={Paolo:'paolo-pug',Oreo:'oreo-frenchie',Mali:'mali-2022',Hachiku:'shiba-chai'};
const STEPS=[[80,84,88,92],[96,100,104,108]],cut=m=>m>=80&&m<112&&!STEPS.flat().includes(m)||[39,118,119].includes(m);
const flow=require('../src/components/motionFlow.json');
/** Every drawing a dog's cycles really pass through, and the order of his turn. */
const cycle=(next,start)=>{const c=[next[start]];while(next[c.at(-1)]!==c[0])c.push(next[c.at(-1)]);return c;};
async function parkRetry(browser,viewport){
  const page=await browser.newPage({viewport});
  try{
    let fail=0,asked=0;
    await page.addInitScript(unpainted);
    await page.route('**/expo-motion*.webp',route=>{asked++;return fail-->0?route.abort():route.continue();});
    await page.clock.install({time:new Date(2026,10,4,12)});
    await page.goto(base+'/?mode=play');
    await page.waitForFunction(c=>document.querySelector(c)?.dataset.motionReady==='true',C);
    fail=2;asked=0;
    await page.getByRole('button',{name:'Open Commons park'}).click();
    await page.locator('.park-world canvas').first().waitFor();
    const ready=()=>page.evaluate(()=>document.querySelector('.park-world canvas').dataset.motionReady==='true');
    for(let i=0;i<120&&!await ready();i++){await page.clock.runFor(500);await page.waitForTimeout(30);}
    return {ready:await ready(),asked};
  }finally{await page.close();}
}
/** How far a held key takes him across the park in three seconds, and how many frames that took. */
async function parkWalk(browser,reducedMotion){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion});
  try{
    await page.addInitScript(unpainted);
    await page.clock.install({time:new Date(2026,10,4,12)});
    await page.goto(base+'/?mode=play');
    await page.getByRole('button',{name:'Open Commons park'}).click();
    const P='.park-world canvas',at=()=>page.evaluate(c=>{const d=document.querySelector(c).dataset;return{x:+d.dogWorldX,y:+d.dogWorldY,frames:+d.frames};},P);
    await page.waitForFunction(c=>document.querySelector(c)?.dataset.motionReady==='true',P);
    await page.clock.pauseAt(await page.evaluate(()=>Date.now())+1500);
    const from=await at();await page.keyboard.down('s');
    for(let f=0;f<180;f++)await page.clock.runFor(f%3?17:16);
    const to=await at();await page.keyboard.up('s');
    return {went:Math.hypot(to.x-from.x,to.y-from.y),frames:to.frames-from.frames};
  }finally{await page.close();}
}
const held=seen=>{let same=0,total=0;for(let i=1;i<seen.length;i++){const a=seen[i-1],b=seen[i];if(!sideOn(a.m)||!sideOn(b.m)||a.x===b.x)continue;total++;if(a.m===b.m&&a.b===b.b)same++;}return{same,total};};
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const phone={width:390,height:844};let refused=0;
    // Found by eye, so written out: a rebuilt map must not bring one of these back.
    const damaged={paolo:[33,35,54,58,66,70,74,112,113,114],oreo:[33,54,58,59,66,69,70,74,78,112],mali:[37,54,58,70,74,117,123,124],hachiku:[54,58,65,66,79]};
    for(const [dog,bad] of Object.entries(damaged)){const used=[0,32,48,80,96].flatMap(start=>cycle(flow.next[dog],start));assert.deepEqual(bad.filter(m=>used.includes(m)),[],dog+' shows no damaged drawing');}
    for(const [dog,next] of Object.entries(flow.next))for(const ring of STEPS)assert.deepEqual(cycle(next,ring[3]),ring,dog+' steps on one leg, both, the other, both');
    // Seen from behind, Hachiku's head is on the right in 75..77 and on the left in 67..69.
    assert.deepEqual(flow.swapped,['hachiku'],'Only his far side was drawn in reverse');const round=cycle(flow.next.hachiku,48);assert(round.indexOf(76)<round.indexOf(72)&&round.indexOf(72)<round.indexOf(68),'Hachiku turns round one way');
    for(const dog of ['Paolo','Oreo','Mali','Hachiku']){
      // He strolls when he feels like it, so wait for enough of a walk, not for a time.
      const strolled=n=>s=>sideOn(s.m)&&--n<0;
      const [there,room]=await Promise.all([watch(browser,phone,150,undefined,s=>s.trick==='stepback',dog),watch(browser,{width:1280,height:720},150,undefined,strolled(120),dog)]);
      const seen=[...there,...room],walk=held(seen),used=new Set([0,32,48,80,96].flatMap(start=>cycle(flow.next[dog.toLowerCase()],start)));
      assert.equal(walk.same,0,dog+': every frame of a walk is a new moment');assert(walk.total>60,`${dog} walks (${walk.total} frames)`);
      assert.deepEqual([...new Set(seen.filter(s=>s.map==='true'&&s.m>=0&&!used.has(s.m)).map(s=>s.m))],[],dog+' stays on his whole drawings');
      assert(there.some(s=>s.trick==='stepback'),dog+' backs up on a phone to walk');
      console.log(`${dog}: ${walk.total} walking frames, none held`);
    }
    // Fewer frames must not mean a slower dog; and with no map he still passes over his damaged drawings.
    const [calm,lively,bare]=await Promise.all([parkWalk(browser,'reduce'),parkWalk(browser,'no-preference'),
      watch(browser,{width:1280,height:720},150,page=>page.route('**/hachiku-flow.webp',route=>route.abort()),s=>s.m>=67&&s.m<78,'Hachiku')]);
    console.log(`park: ${calm.went.toFixed(0)} calm in ${calm.frames} frames, ${lively.went.toFixed(0)} lively in ${lively.frames}`);
    assert(calm.frames<=21,`reduced motion draws about six times a second (${calm.frames} frames in three)`);
    assert(calm.went>lively.went*.75,`reduced motion walks at his own pace (${calm.went.toFixed(0)} against ${lively.went.toFixed(0)})`);
    const round48=new Set(round);assert(bare.some(s=>s.m>=67&&s.m<78),'Hachiku turns with no map');
    assert.deepEqual([...new Set(bare.filter(s=>s.m>=48&&s.m<80&&!round48.has(s.m)).map(s=>s.m))],[],'with no map Hachiku still turns on whole drawings');
    const [small,late,plain,silent,park]=await Promise.all([
      watch(browser,phone,20),
      // What he is doing when the art lands depends on how fast it lands, so wait for a walk, not for a time: he may well sit and look about first.
      watch(browser,phone,150,page=>page.route('**/expo-motion*.webp',async route=>{if(refused++<2)return route.abort();await new Promise(r=>setTimeout(r,+process.env.LATE_MS||0));return route.continue();}),s=>sideOn(s.m)),
      watch(browser,phone,150,page=>page.route('**/expo-flow.webp',route=>route.abort()),s=>sideOn(s.m)),
      watch(browser,phone,1,page=>page.route('**/expo-flow.webp',()=>{})).catch(e=>e),
      parkRetry(browser,phone),
    ]);
    const walk=held(small);
    assert.equal(walk.same,0,'every frame of a walk is a new moment');
    assert(walk.total>100,`he walks on a phone (${walk.total} frames)`);
    assert(small.some(s=>s.map==='true'),'the motion map is in use');
    assert(!small.some(s=>smeared.includes(s.m)),'no smeared drawing is shown');
    const still=small.filter((s,i)=>i&&sideOn(s.m)&&sideOn(small[i-1].m)&&s.m!==small[i-1].m&&s.x===small[i-1].x);
    assert.equal(still.length,0,'he never walks on the spot');
    const back=small.findIndex(s=>s.trick==='stepback'),home=small.findIndex((s,i)=>i>back&&s.trick==='come');
    assert(back>=0&&home>back,'he steps back to walk and comes home again');
    assert(refused>=3,'a failed sheet is asked for again');
    assert(late.some(s=>sideOn(s.m)),'and then he walks');
    assert(plain.some(s=>sideOn(s.m))&&!plain.some(s=>s.map==='true'),'without the map he still walks');
    // Said together, so one run names every fault.
    const wrong=[];
    if(small.some(s=>cut(s.m)))wrong.push('drawings with a cut leg were shown: '+[...new Set(small.filter(s=>cut(s.m)).map(s=>s.m))]);
    if(small.some(s=>s.says&&s.trick==='come'))wrong.push('walking home spoke: '+small.find(s=>s.says&&s.trick==='come').says);
    if(silent instanceof Error)wrong.push('a map that never answers stopped him: '+silent.message.split('\n')[0]);
    if(!park.ready||park.asked<3)wrong.push(`the park gave up on a failed sheet after ${park.asked} requests`);
    assert.deepEqual(wrong,[]);
    console.log(`smooth motion: ${walk.total} walking frames on a phone, none held`);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
