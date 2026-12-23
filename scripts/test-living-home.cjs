/* The room keeps the player's hours and shows the dog's real state; its captions stay readable at every hour, in every room. */
const {chromium}=require('playwright');const assert=require('node:assert/strict');
const base=process.env.DOG_URL||'http://127.0.0.1:4173/?mode=play';
const HOURS=[[8,'morning'],[12,'afternoon'],[18,'dusk'],[21,'night']],HOMES=['house','farm','apartment','studio','school','office','heaven'];
const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b;},ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{
 const open=async(hour,edit)=>{const c=await browser.newContext({viewport:{width:390,height:844}}),p=await c.newPage();await p.clock.setFixedTime(new Date(2026,10,4,hour));await p.goto(base);const ready=()=>p.waitForFunction(()=>+document.querySelector('canvas')?.dataset.frames>8);await ready();
  p.save=async e=>{await p.evaluate(e=>{const k='canine_os_save_v3',s=JSON.parse(localStorage.getItem(k)),pet=s.pets[document.querySelector('canvas').dataset.dog];new Function('pet',e)(pet);pet.updatedAt=Date.now();localStorage.setItem(k,JSON.stringify(s));},e);await p.reload();await ready();};if(edit)await p.save(edit);return p;};
 // The background a caption really sits on, read from pixels in the page itself (no image library needed).
 const ground=async(p,sel)=>{const box=await p.locator(sel).boundingBox();await p.addStyleTag({content:`${sel}{visibility:hidden!important}`});const png=(await p.screenshot({clip:box})).toString('base64');
  return p.evaluate(async png=>{const i=new Image();i.src='data:image/png;base64,'+png;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,c.height).data,n={};for(let k=0;k<d.length;k+=4){const q=[d[k],d[k+1],d[k+2]].join();n[q]=(n[q]||0)+1;}return Object.entries(n).filter(([,v])=>v>d.length/4*.05).map(([q])=>q.split(',').map(Number));},png);};
 const low=[];
 await Promise.all(HOURS.map(async([hour,name])=>{const p=await open(hour);
  assert.equal(await p.locator('.illustrated-stage').getAttribute('data-daylight'),name);
  assert.equal(await p.locator('.home-glow').isVisible(),name==='dusk'||name==='night','The lamp is lit only in the evening');
  const check=async(sel,what)=>{const ink=await p.locator(sel).evaluate(e=>{const c=document.createElement('canvas').getContext('2d');c.fillStyle=getComputedStyle(e).color;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data].slice(0,3);});
   const worst=Math.min(...(await ground(p,sel)).map(g=>ratio(ink,g)));if(worst<4.5)low.push(`${what} ${name} ${worst.toFixed(2)}`);};
  const dogs=await p.evaluate(()=>JSON.parse(localStorage.getItem('canine_os_save_v3')).dogs.map(d=>d.id));assert(dogs.length>=5);
  // Every dog brings its own palette, so every dog is checked in every room.
  for(const dog of dogs)for(const home of HOMES){await p.evaluate(d=>localStorage.setItem('canine_os_active_dog_id',d),dog);await p.reload();await p.waitForFunction(()=>+document.querySelector('canvas')?.dataset.frames>2);await p.save(`pet.home='${home}'`);await check('.dog-stage-captions',`${dog} ${home}`);}
  for(const home of HOMES){await p.save(`pet.home='${home}';pet.sleep={...pet.sleep,asleep:true}`);await check('.dog-snore',`asleep ${home}`);}
  await p.context().close();}));
 assert.deepEqual(low,[],'Captions keep 4.5:1');
 await Promise.all([['pet.needs.hunger=90','full',['bowl']],['pet.needs.hunger=50','half',['bowl']],['pet.needs.hunger=20','empty',['bowl']],['pet.needs.hunger=90;pet.life={...pet.life,boredom:95}','full',['bowl','toys']],['pet.sleep={...pet.sleep,asleep:true}',null,['bed']],['pet.sick=true;pet.sleep={...pet.sleep,asleep:true}',null,['bed']]].map(async([edit,level,props])=>{const p=await open(12,edit);
  assert.deepEqual(await p.locator('.home-prop').evaluateAll(e=>e.map(x=>x.dataset.prop)),props,edit);if(level)assert.equal(await p.locator('.home-prop--bowl').getAttribute('data-level'),level);
  const out=await p.locator('.home-prop').evaluateAll(e=>{const s=document.querySelector('.region-stage').getBoundingClientRect();return e.filter(x=>{const r=x.getBoundingClientRect();const t=document.querySelector('.toy-disclosure').getBoundingClientRect();return r.left<s.left||r.right>s.right||r.bottom>s.bottom||(x.dataset.prop==='toys'&&r.right>t.left&&r.left<t.right&&r.bottom>t.top&&r.top<t.bottom);}).length;});assert.equal(out,0,'Nothing on the floor is cut off, and the toys are clear of their button');await p.context().close();}));
 {const c=await browser.newContext({viewport:{width:390,height:844}}),p=await c.newPage();await p.clock.setFixedTime(new Date(2026,10,4,21));await p.route('**/dogs/**',()=>{/* the art never arrives, so he keeps waking up */});await p.goto(base);const label=p.locator('[data-workspace-loading] .label');await label.waitFor();assert.equal(await label.evaluate(e=>getComputedStyle(e).color),'rgb(251, 250, 238)','"Waking up" is light on a dark room');await c.close();}
 console.log('PASS the room follows the clock, the floor follows his needs, captions stay readable');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
