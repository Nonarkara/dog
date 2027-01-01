/* One source of advice: whatever the care panel's button says, the stage's own button says too.
   Also: the first lesson needs no word chooser, locked words give their reason, toolbar labels are readable. */
const{chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.env.DOG_URL||'http://127.0.0.1:4173/?mode=play';
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
 const noon=+new Date(2026,11,23,12);
 const open=async(width,height,change)=>{const c=await b.newContext({viewport:{width,height}}),p=await c.newPage();p.setDefaultTimeout(30000);await p.clock.setFixedTime(noon);await p.goto(url);
  const ready=()=>p.waitForFunction(()=>+document.querySelector('canvas')?.dataset.frames>5&&localStorage.getItem('canine_os_save_v3'));await ready();
  if(change){const saved=await p.evaluate(()=>localStorage.getItem('canine_os_save_v3'));const s=JSON.parse(saved);change(s.pets['expo-2021']);await p.addInitScript(v=>{if(!sessionStorage.seeded){sessionStorage.seeded='1';localStorage.setItem('canine_os_save_v3',v);}},JSON.stringify(s));await p.reload();await ready();}
  return p;};
 const call=reason=>({reason,since:noon-1000});
 const cases={
  'bored and calling':[d=>{d.call=call('bored');},'play'],
  'hungry, but calling because lonely':[d=>{d.needs.hunger=15;d.call=call('lonely');},'feed'],
  'lonely only':[d=>{d.call=call('lonely');},'pet'],
  'too wound up':[d=>{d.call=call('tantrum');},'walk'],
 };
 await Promise.all(Object.entries(cases).map(async([name,[change,want]])=>{
  const p=await open(390,844,change);
  const stage=await p.locator('.dog-daily-status button').getAttribute('aria-label');
  const panel=await p.locator('.region-care .care-step-btn:visible').first().innerText();
  const word={play:'Play',feed:'Feed',pet:'Pet',walk:'To park'}[want];
  assert(stage.startsWith(want+' '),`${name}: the stage should offer ${want}, it says "${stage}"`);
  assert.equal(panel.trim(),word,`${name}: the care panel should offer ${word}`);
  await p.context().close();}));
 for(const wide of [320,340,360,375]){const p=await open(wide,568,d=>{d.sick=true;d.sickSince=noon;});assert(await p.locator('.command-label',{hasText:'Meds'}).isVisible());assert(await p.locator('.command-bar').evaluate(e=>e.scrollWidth<=e.clientWidth&&e.lastElementChild.getBoundingClientRect().right<=innerWidth),`A sick dog adds a button and the bar still fits ${wide}`);
  const rows=await p.locator('.command-bar .btn').evaluateAll(b=>new Set(b.map(e=>Math.round(e.getBoundingClientRect().top))).size);assert.equal(rows,1,`${wide}: the bar stays on one row`);assert(await p.locator('.command-bar .btn').evaluateAll(b=>b.every(e=>{const r=e.getBoundingClientRect();return r.width>=31.9&&r.height>=31.9;})),`${wide}: every care button is at least 32px`);await p.context().close();}
 await Promise.all([[320,568],[390,844],[1440,900]].map(async([w,h])=>{
  const p=await open(w,h);
  const bad=await p.locator('.command-label').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect(),q=e.closest('button').getBoundingClientRect();return{t:e.textContent,over:r.width>q.width-1||r.bottom>q.bottom,h:q.height};}).filter(x=>x.over||x.h<(innerWidth<360?32:44)));
  assert.deepEqual(bad,[],`${w}: every toolbar label fits its cell`);
  if(w<1024){const tabs=p.locator('#region-tab-care,#region-tab-coach,#region-tab-record,#region-tab-commons');assert.deepEqual(await tabs.allInnerTexts(),['Care','Coach','Record','Park']);assert(await tabs.evaluateAll(t=>t.every(e=>e.scrollWidth<=e.clientWidth+1)),'Tab labels fit');assert(await tabs.last().evaluate(e=>e.getBoundingClientRect().right<=innerWidth),`${w}: the last tab is on screen`);await p.locator('#region-tab-coach').click();}
  await p.locator('.capture-game').waitFor();
  const gaps=await p.locator('.command-bar .btn').evaluateAll(b=>b.slice(1).map((e,i)=>{const a=b[i].getBoundingClientRect(),c=e.getBoundingClientRect();return Math.abs(a.top-c.top)<2?c.left-a.right:4;}));assert(Math.min(...gaps)>=3.9,`${w}: buttons keep 4px apart, got ${gaps}`);
  assert.equal(await p.locator('.dog-vocab').count(),0,'One open word needs no chooser');
  assert.match(await p.locator('[data-next-word]').innerText(),/^Next word: Down, opens the day after Sit has five stars\.$/);
  assert.match(await p.locator('.capture-status').innerText(),/^Tap Watch\. When Expo does it, say “Sit”\.$/);
  const seen=await p.locator('.capture-primary').evaluate(e=>{const r=e.getBoundingClientRect();return [r.top+2,r.y+r.height/2,r.bottom-2].every(y=>e.contains(document.elementFromPoint(r.x+r.width/2,y)));});
  assert(seen,`${w}: the next step is on screen`);
  if(process.env.DOG_SHOTS)await p.screenshot({path:`${process.env.DOG_SHOTS}/new-${w}.png`});
  await p.context().close();}));
 {const p=await open(390,844,d=>{for(const n of ['sit','down','paw'])(d.capture??={})[n]={association:1,pairings:5};});await p.locator('#region-tab-coach').click();await p.locator('.capture-game').waitFor();
  const heads=async()=>[await p.locator('.coach-head').innerText(),await p.locator('.capture-progress').innerText()].map(t=>t.toLowerCase());
  assert((await heads()).every(t=>t.includes('come')),'Coach opens on the next word, in the heading and the lesson');
  await p.getByRole('button',{name:'✓ Down',exact:true}).click();await p.getByRole('button',{name:'Hints',exact:true}).click();await p.getByRole('button',{name:'Come',exact:true}).click();assert.equal(await p.getByRole('button',{name:'Hints',exact:true}).count(),1,'Hints can be turned back on from a new word');await p.locator('.capture-status',{hasText:'say “Come”'}).waitFor({timeout:3000}); /* a new word starts with its own instruction */await p.getByRole('button',{name:'✓ Down',exact:true}).click();await p.locator('.coach-head .label',{hasText:'Down'}).waitFor({timeout:3000});assert((await heads()).every(t=>t.includes('down')),'The heading follows the chosen word');await p.context().close();}
 console.log('PASS one advice everywhere; first lesson, lock reasons and labels are readable');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
