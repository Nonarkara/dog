// The diary records real days only, stays out of the save, is forgotten on request; keepsakes hang from real milestones.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.DOG_URL||'http://127.0.0.1:4173/?mode=play';
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{
 const ready=p=>p.waitForFunction(()=>+document.querySelector('canvas')?.dataset.frames>5);
 const open=async w=>{const p=await(await browser.newContext({viewport:{width:w,height:w<800?844:900}})).newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));await p.clock.setFixedTime(new Date(2026,10,4,12));await p.goto(base);await ready(p);return p;};
 const details=async p=>{await p.getByRole('button',{name:'History and care details'}).click();await p.locator('.diary').waitFor();};
 // Two at a time: four drawn pages at once starve each other on GitHub's machines.
 for(const pair of [[320,390],[768,1440]])await Promise.all(pair.map(async w=>{const p=await open(w);
  assert.equal(await p.locator('[data-keepsake]').count(),0,'a new dog has earned nothing yet');
  await p.clock.setFixedTime(new Date(2026,10,4,12,1));
  await p.getByRole('button',{name:/^Pet /}).first().click();await p.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('tdc_diary_v1')??'{}')).some(d=>d['2026-11-04']?.care>0));
  assert(!/2026-11-04.{0,20}low/.test(await p.evaluate(()=>localStorage.getItem('canine_os_save_v3'))),'the diary never enters the save');
  if(w===768){const care=()=>p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('tdc_diary_v1')))[0]['2026-11-04'].care);
   await p.evaluate(()=>{const k='canine_os_save_v3',s=JSON.parse(localStorage.getItem(k)),q=s.pets[document.querySelector('canvas').dataset.dog];q.needs.hygiene=20;q.needs.hunger=20;q.call={reason:'hungry',since:Date.now(),until:Date.now()+6e5};q.updatedAt=Date.now();localStorage.setItem(k,JSON.stringify(s));});await p.reload();await ready(p);
   for(const [i,name] of [/^Clean /,/^Feed Expo$/].entries()){const was=await care();await p.clock.setFixedTime(new Date(2026,10,4,12,2+i));await p.getByRole('button',{name}).first().click();await p.waitForTimeout(2600);assert.equal(await care(),was+1,`${name} is one act of care`);}}
  await details(p);const scrub=p.getByRole('slider',{name:'Day'});
  assert.match(await scrub.getAttribute('aria-valuetext'),/Fullness \d+ percent.*cared for [1-9]/);assert.equal(await p.locator('.diary-empty').count(),13*5,'thirteen days without a visit stay empty in all five charts');
  await scrub.press('ArrowLeft');assert.match(await scrub.getAttribute('aria-valuetext'),/no visit recorded/);
  const fit=await p.evaluate(()=>{const d=document.querySelector('.care-details-dialog');return [d.scrollWidth-d.clientWidth,document.documentElement.scrollWidth-innerWidth];});assert(fit.every(n=>n<=0),`${w}: ${fit}`);
  if(w===390){await p.getByRole('button',{name:/remembers/}).click();await p.getByRole('button',{name:'Forget everything'}).click();await p.getByRole('button',{name:'Yes, forget'}).click();assert(!/"care":[1-9]/.test(await p.evaluate(()=>localStorage.getItem('tdc_diary_v1')??'')),'forgetting clears the diary');assert.equal(await p.locator('.diary-bar').count(),0,'and the charts at once');}
  assert.deepEqual(p.errors,[]);await p.context().close();}));
 const p=await open(390);await p.evaluate(()=>{const k='canine_os_save_v3',s=JSON.parse(localStorage.getItem(k)),q=s.pets[document.querySelector('canvas').dataset.dog];q.game={...q.game,friends:{'mali-2022':{met:12,last:0}}};q.updatedAt=Date.now();localStorage.setItem(k,JSON.stringify(s));});await p.reload();await ready(p);
 assert.deepEqual(await p.locator('[data-keepsake]').evaluateAll(e=>e.map(x=>x.dataset.keepsake)),['friends']);await details(p);assert.match(await p.locator('.diary').innerText(),/Photo with a close friend/);
 console.log('PASS the diary keeps real days on this device, and keepsakes follow real milestones');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
