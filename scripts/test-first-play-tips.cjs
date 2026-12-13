const{openToys}=require('./fixtures/open-toys.cjs');
const{chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const url=process.env.DOG_URL||'http://127.0.0.1:4178/?mode=play',out=process.env.DOG_EVIDENCE||'/tmp/tama-first-play';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await (process.env.DOG_WEBKIT?webkit.launch():chromium.launch({channel:process.env.DOG_BUNDLED_CHROMIUM?undefined:'chrome',headless:true}));try{const p=await b.newPage({viewport:{width:390,height:667}});await p.clock.setFixedTime(new Date(2026,9,30,12));await p.goto(url);await p.waitForFunction(()=>+document.querySelector('canvas')?.dataset.frames>5);
 const tip=async key=>{
  await p.locator(`[data-first-tip="${key}"]`).waitFor();
  assert.equal(await p.locator('.stage-note-slot').evaluate(slot=>getComputedStyle(slot).position),'absolute','Feedback must not take space from the dog');
  await p.getByRole('button',{name:'Got it, close this tip'}).click();
 };
 for(const [width,height] of [[320,568],[320,667],[345,755],[390,844]]){
  const phone=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
  await phone.clock.setFixedTime(new Date(2026,11,5,13));
  await phone.goto(url);
  const canvas=phone.locator('.stage-canvas canvas');
  await phone.waitForFunction(()=>document.querySelector('.stage-canvas canvas')?.dataset.motionReady==='true');
  await phone.evaluate(()=>document.fonts.ready);
  const bounds=await canvas.boundingBox();
  const instance=await canvas.elementHandle();
  const stable=async()=>{
   const next=await canvas.boundingBox();
   for(const property of ['x','y','width','height'])assert(Math.abs(bounds[property]-next[property])<=1,`${width}: Canvas ${property} changed from ${bounds[property]} to ${next[property]}`);
   assert(await canvas.evaluate((element,original)=>element===original,instance),'Keep the illustrated canvas mounted');
  };
  await phone.getByRole('button',{name:'Pet Expo',exact:true}).tap();
  await phone.locator('[data-first-tip="pet"]').waitFor();
  await phone.getByRole('button',{name:'Pet Expo',exact:true}).waitFor();
  await stable();
  const geometry=await phone.evaluate(()=>{
   const slot=document.querySelector('.stage-note-slot');
   const tip=slot.getBoundingClientRect();
   const toy=document.querySelector('.toy-disclosure').getBoundingClientRect();
   const stage=document.querySelector('.stage-canvas');
   const floor=parseFloat(stage.querySelector('.illustrated-stage').style.getPropertyValue('--dog-floor'));
   return {overflow:slot.scrollHeight-slot.clientHeight,tipTop:tip.top,toyBottom:toy.bottom,floor:stage.getBoundingClientRect().top+floor};
  });
  assert(geometry.overflow<=1,`${width}×${height}: the pet tip must fit in its entirety`);
  assert(geometry.tipTop>=geometry.toyBottom-1,`${width}×${height}: the tip must not cover toys`);
  assert(geometry.tipTop>=geometry.floor,`${width}×${height}: the tip must remain below the dog's floor`);
  await phone.getByRole('button',{name:'Got it, close this tip'}).click();
  await stable();
  await phone.getByRole('button',{name:'Cups Expo now'}).click();
  await phone.getByRole('button',{name:/cup 1/i}).waitFor();
  if (height === 568) {
    await phone.getByRole('tab',{name:'Record',exact:true}).tap();
    await phone.locator('[data-first-tip="record"]').waitFor();
    assert(await phone.locator('.stage-note-slot').evaluate(slot=>slot.scrollHeight<=slot.clientHeight+1),
      'All of the short-phone Record tip must be visible');
  }
  await phone.close();
 }
 for (const [width, height] of [[320,568],[390,844]]) {
  const large = await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true});
  await large.clock.setFixedTime(new Date(2026,11,13,13));
  await large.goto(url);
  await large.waitForFunction(()=>document.querySelector('.stage-canvas canvas')?.dataset.motionReady==='true');
  await large.addStyleTag({content:'.stage-note-slot .first-play-tip {font-size:26px!important}'});
  const written = async name => {
   const launcher = large.getByRole('button',{name:'Read tip',exact:true});
   await launcher.click();
   const dialog = large.getByRole('dialog',{name});
   await dialog.waitFor();
   assert(await dialog.evaluate(open=>open.scrollHeight<=open.clientHeight+1),'Full large-text tip must fit');
   await large.keyboard.press('Escape');
   assert(await launcher.evaluate(button=>button===document.activeElement),'Closing the tip returns focus to its launcher');
   await large.getByRole('button',{name:'Got it, close this tip'}).click();
  };
  await large.getByRole('button',{name:'Pet Expo',exact:true}).tap();
  await written('Gentle company');
  await large.getByRole('tab',{name:'Record',exact:true}).tap();
  await written('Your dog’s notebook');
  await large.close();
 }
 await p.getByRole('button',{name:'Pet Expo',exact:true}).click();await tip('pet');await p.waitForTimeout(2100);await p.getByRole('button',{name:'Pet Expo',exact:true}).click();assert.equal(await p.locator('.first-play-tip').count(),0);await p.waitForTimeout(2100);
 await p.getByRole('button',{name:'Feed Expo',exact:true}).click();await tip('feed');await p.getByRole('button',{name:'Open food pantry'}).click(); // Feed now feeds directly; the pantry has its own door
 await p.getByRole('button',{name:/3 meals · 6 coins/}).click();await tip('coins');await p.getByRole('button',{name:'Close care extras'}).click();
 await p.getByRole('button',{name:'Clean Expo',exact:true}).click();await tip('clean');await p.waitForTimeout(2100);await p.getByRole('button',{name:'Play Expo',exact:true}).click(); // the 'play' first-use tip no longer exists: an untaught dog shows the fetch introduction instead
 await p.getByRole('button',{name:'Close fetch introduction'}).click();await p.waitForTimeout(2100);
 // Talking now lives behind the Coach tab's Words door, not a care-bar button.
 await p.getByRole('tab',{name:'Coach',exact:true}).click();await p.getByText('Words Expo knows',{exact:true}).click();await tip('talk');await p.getByRole('textbox',{name:'Say a word to Expo'}).fill('hello');await p.getByRole('button',{name:'Say',exact:true}).click();await p.getByRole('tab',{name:'Care',exact:true}).click();await p.getByRole('button',{name:'Bedtime and wake options for Expo',exact:true}).click();await tip('bed');await p.getByRole('button',{name:'Close care extras'}).click();
await openToys(p);await tip('tricks');/* opening the toys is the first trick press, so its guide appears there */
 await p.getByRole('button',{name:'High five',exact:true}).click();await p.getByRole('tab',{name:'Coach',exact:true}).click();assert.equal(await p.locator('.first-play-tip').count(),0); // Coach tab shows no tip by design; it teaches in pictures beside the button
 // The coach tip now comes with the coach's first action, reached from the untaught-fetch introduction (Teach fetch), not from the Coach tab itself.
 await p.getByRole('tab',{name:'Care',exact:true}).click();await p.getByRole('button',{name:'Play Expo',exact:true}).click();await p.getByRole('button',{name:/^Teach .+ ↗$/}).click();await tip('coach');
 // A reload remembers seen action types, independent of canonical dog progress.
 await p.reload();await p.waitForFunction(()=>+document.querySelector('canvas')?.dataset.frames>5);await p.getByRole('button',{name:'Pet Expo',exact:true}).click();assert.equal(await p.locator('.first-play-tip').count(),0);
 await p.getByRole('button',{name:'Open Commons park'}).click();await p.locator('[data-first-tip="park"]').waitFor();assert(await p.locator('.park-world').evaluate(e=>e.clientHeight>innerHeight*.5));await p.screenshot({path:out+'/park-tip.png'});
 console.log('PASS first-use pet/food/coins/clean/play/talk/bed/tricks/coach/park guidance, stable canvas, clear paws and controls, repeat/reload suppression.');
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
