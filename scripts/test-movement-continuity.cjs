/**
 * MOVEMENT, AS DRAWN.
 *
 * Reads what WebGL is told to draw for every dog while the clock is stepped one
 * frame at a time, so a loaded machine cannot hide or invent a fault. Each rule
 * is a glitch the owner saw when showing the dogs to other people:
 *
 *   home  1. Zoomies covers ground on a phone. It used to be a gallop on the spot.
 *         2. The gallop never skips drawings, and meets each turn with the legs gathered.
 *         3. "Come closer" starts from the side he stands on, whatever he was doing.
 *         4. A walk starts gently. It used to begin at full speed.
 *         All five dogs are run, and the art of a dog who left must be let go.
 *   park  5. He changes between turning and any other drawing only at the matching
 *            view: side, front or back. He used to walk away and sit side-on in one frame.
 *         6. A still dog never flips to face the other way in one frame.
 */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {openToys}=require('./fixtures/open-toys.cjs');
const base=process.env.DOG_URL||'http://127.0.0.1:4178';

const spy=()=>{
  window.sheets=0;
  const decode=window.createImageBitmap,close=ImageBitmap.prototype.close;
  // Only the movement sheets come from files; a two-pixel probe is closed at once.
  window.createImageBitmap=async(...a)=>{const b=await decode(...a);window.sheets++;return b;};
  ImageBitmap.prototype.close=function(){window.sheets--;return close.call(this);};
  let seed=4242;Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
  const gl=WebGL2RenderingContext.prototype,names=new WeakMap(),values=new WeakMap(),dogs=new WeakSet();
  const locate=gl.getUniformLocation,use=gl.useProgram;
  let program;
  gl.getUniformLocation=function(p,name){if(name==='headPivot')dogs.add(p);const l=locate.call(this,p,name);if(l)names.set(l,[p,name]);return l;};
  gl.useProgram=function(p){program=p;return use.call(this,p);};
  for(const kind of ['uniformMatrix4fv','uniform4fv','uniform4f','uniform1f']){
    const put=gl[kind];
    gl[kind]=function(l,...a){
      const at=names.get(l);
      if(at){const v=values.get(at[0])||{};values.set(at[0],v);v[at[1]]=kind==='uniformMatrix4fv'?Array.from(a[1]):kind==='uniform4fv'?Array.from(a[0]):kind==='uniform1f'?a[0]:a;}
      return put.call(this,l,...a);
    };
  }
  window.drawn=[];
  gl.drawElements=function(...a){
    if(dogs.has(program)){
      const {modelViewMatrix:m,artTile,nextTile,flowing,part,time,settling}=values.get(program),now=performance.now();
      // With a motion map he travels from one drawing to the next: past halfway, the next is the one you see.
      const t=flowing>.5&&part>.5?nextTile:artTile;
      // Every park dog breathes on a clock offset by his own phase: that names him.
      window.drawn.push({now,dog:Math.round((time-now/1000)*10),x:m[12],sx:m[0],settling,trick:document.querySelector('.region-stage canvas')?.dataset.trick,
        frame:t[0]>.5?-1:Math.round(t[2]*12)+12*(10-Math.round(t[3]*11))});
    }
    // The instructions are the evidence. Painting them too takes minutes on a machine without a GPU.
  };
};
const family=f=>f<0?'still':f<32?'run':f<48||f>=112?'walk':f<80?'turn':'depth';
const away=(a,b)=>Math.min((a-b+32)%32,(b-a+32)%32);
const pairs=list=>list.slice(1).map((b,i)=>[list[i],b]).filter(([a,b])=>b.now-a.now<70);

(async()=>{
  const browser=await chromium.launch({channel:process.env.DOG_BUNDLED_CHROMIUM?undefined:'chrome',headless:true});
  try{
    const open=async viewport=>{
      const p=await browser.newPage({viewport});
      await p.addInitScript(spy);await p.clock.install({time:new Date(2026,10,3,12)});
      await p.goto(base+'/?mode=play');
      await p.waitForFunction(()=>document.querySelector('.region-stage canvas')?.dataset.motionReady==='true');
      return p;
    };
    const pause=async p=>p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now()+2500)));
    const run=async(p,ms)=>{await p.evaluate(()=>{window.drawn=[];});await p.clock.runFor(ms);return p.evaluate(()=>window.drawn);};

    const phone=await open({width:390,height:844});
    const press=name=>phone.getByRole('button',{name,exact:true}).dispatchEvent('click');
    let ground;
    for(const name of ['Mali','Oreo','Paolo','Hachiku','Expo']){
      await phone.locator('[aria-controls="dog-switcher"]').click();
      await phone.getByRole('option').filter({hasText:new RegExp('^'+name)}).click();
      await phone.waitForFunction(()=>document.querySelector('.region-stage canvas')?.dataset.motionReady==='true');
      await openToys(phone);await pause(phone);
      await press('Zoomies');
      const zoom=await run(phone,4600),gallop=zoom.filter(d=>family(d.frame)==='run');
      ground=Math.max(...gallop.map(d=>d.x))-Math.min(...gallop.map(d=>d.x));
      assert(ground>.4,`${name}: Zoomies must cover the room on a phone, he moved ${ground.toFixed(2)} of a 2.0 wide stage`);
      for(const [a,b] of pairs(zoom)){
        const from=family(a.frame),to=family(b.frame);
        if(from==='run'&&to==='run'){const skip=(b.frame-a.frame+32)%32;assert(skip<=3,`${name}: the gallop skipped ${skip} drawings in one frame (${a.frame} to ${b.frame})`);}
        if(from!==to&&(from==='run'||to==='run')){const f=from==='run'?a.frame:b.frame;assert(away(f,14)<=4,`${name} left or met the gallop with his legs spread (drawing ${f}, ${from} to ${to})`);}
      }
      await phone.clock.resume();
    }
    const held=await phone.evaluate(()=>window.sheets);
    assert(held<=2,`Only the dog on screen may keep his decoded art, ${held} bitmaps are still held`);
    await pause(phone);
    await phone.clock.runFor(2500);
    await press('Play bow');await phone.clock.runFor(1200);await press('Come closer');
    const come=(await run(phone,1600)).filter(d=>d.frame>=0);
    assert(come.length,'Come closer must be drawn');
    const first=come[0].frame;
    assert(family(first)==='turn'&&Math.min(away(first,48),away(first,64))<=1,`Called out of a bow, his turn must begin side-on, it began at drawing ${first}`);
    await press('Zoomies');
    const fromApproach=await run(phone,2000);
    const launch=fromApproach.findIndex(drawing=>family(drawing.frame)==='run');
    assert(launch>0,'Zoomies after Come closer must start running');
    const crouch=fromApproach.slice(0,launch).filter(drawing=>drawing.frame===-1&&drawing.settling>.2);
    assert(crouch.length>=4&&crouch.at(-1).now-crouch[0].now>=64,'Switching tricks still gives the dog time to gather before the gallop');

    await phone.clock.resume();
    await phone.getByRole('button',{name:'Open Commons park'}).click();
    await phone.locator('.park-world canvas').waitFor();
    await phone.waitForFunction(()=>document.querySelector('.park-world canvas').dataset.motionReady==='true');
    await phone.waitForTimeout(4000);await pause(phone);
    const pack=new Map();
    for(const d of await run(phone,60000))pack.set(d.dog,[...(pack.get(d.dog)||[]),d]);
    let changes=0;
    for(const list of pack.values())for(const [a,b] of pairs(list)){
      const from=family(a.frame),to=family(b.frame);
      if(from===to){if(from==='still')assert(a.sx*b.sx>0,'A still dog flipped to face the other way in one frame');continue;}
      if(from!=='turn'&&to!=='turn')continue;
      changes++;
      const view=from==='turn'?a.frame:b.frame,other=from==='turn'?to:from;
      const meets=other==='depth'?[56,72]:[48,64];
      assert(Math.min(...meets.map(m=>away(view,m)))<=1,`He changed from ${from} to ${to} at drawing ${view}, seen from the wrong side`);
    }
    assert(pack.size>=5&&changes>=20,`The park must be judged over real changes, saw ${changes} in ${pack.size} dogs`);
    await phone.close();

    const desk=await open({width:1440,height:900});await pause(desk);
    let starts=0;
    for(let i=0;i<12&&starts<2;i++){
      const walk=await run(desk,10000);
      for(let j=2;j<walk.length-30;j++){
        if(family(walk[j].frame)!=='walk'||family(walk[j-1].frame)==='walk')continue;
        const speed=k=>Math.abs(walk[k+1].x-walk[k].x)/(walk[k+1].now-walk[k].now);
        const full=Math.max(...[18,20,22,24].map(k=>speed(j+k)));
        if(full<.0002)continue;
        starts++;
        assert(speed(j)<full*.75,`A walk must ease in, it began at ${(100*speed(j)/full).toFixed(0)}% of full speed`);
      }
    }
    assert(starts,'He must set off at least once, or the walk was never judged');
    console.log(`PASS movement: ${ground.toFixed(2)} of floor in Zoomies, ${changes} park changes at the right view, ${starts} eased walks`);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
