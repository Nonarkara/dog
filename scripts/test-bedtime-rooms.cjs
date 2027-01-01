const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = process.env.DOG_URL || 'http://127.0.0.1:4190/?mode=play';
const key = 'canine_os_save_v3';
const dog = 'expo-2021';

// Own a dog: rooms are still bought once, on purpose, and kept.
async function owned(browser) {
    const key='canine_os_save_v3_owned_v1';
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),page=await context.newPage();
    const saved = () => page.evaluate(([key,id]) => JSON.parse(localStorage.getItem(key)).pets[id], [key,dog]);
    const history = () => page.getByRole('button',{name:'History and care details'}).click();
    await page.goto(new URL('/?mode=own',url).href);
    await page.getByRole('button',{name:'Expo',exact:true}).click();
    await page.getByRole('button',{name:/Bring Expo home/}).click();
    await page.waitForFunction(([key,id])=>JSON.parse(localStorage.getItem(key)||'{}').pets?.[id],[key,dog]);
    await page.evaluate(([key,id]) => {
      const save=JSON.parse(localStorage.getItem(key));
      save.pets[id].game={...save.pets[id].game,coins:100};
      localStorage.setItem(key,JSON.stringify(save));
    }, [key,dog]);
    await page.reload();
    await page.locator('.toy-disclosure').waitFor();
    const pick=page.getByRole('combobox',{name:'Room',exact:true});
    assert.equal(await pick.count(),1,'An owned dog sees the rooms on the stage');
    const coinsBefore=(await saved()).game.coins, homeBefore=(await saved()).home||'house';
    await pick.selectOption('heaven');
    await page.waitForFunction(()=>document.querySelector('.home-scene')?.dataset.home==='heaven');
    assert.equal((await saved()).game.coins,coinsBefore,'Previewing a locked room spends nothing');
    assert.equal((await saved()).home||'house',homeBefore,'Previewing a locked room does not change the kept home');
    assert.match(await page.locator('.room-preview').innerText(),/Heaven/);
    await page.getByRole('button',{name:'Back home'}).click();
    await page.waitForFunction(home=>document.querySelector('.home-scene')?.dataset.home===home,homeBefore);
    assert.equal((await saved()).home||'house',homeBefore);
    assert.equal((await saved()).game.coins,coinsBefore);
    await history();
    const details=page.getByRole('dialog');
    const home=details.getByRole('combobox',{name:'Home',exact:true});
    await home.selectOption('farm');
    assert.equal((await saved()).game.coins,100);
    await details.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(await home.inputValue(),'house');
    await home.selectOption('farm');
    await details.locator('[data-buy-room]').click();
    await page.waitForFunction(([key,id])=>JSON.parse(localStorage.getItem(key)).pets[id].home==='farm',[key,dog]);
    assert.equal((await saved()).game.coins,50);
    await home.selectOption('house');
    await page.waitForFunction(([key,id])=>JSON.parse(localStorage.getItem(key)).pets[id].home==='house',[key,dog]);
    await home.selectOption('farm');
    await page.waitForFunction(([key,id])=>JSON.parse(localStorage.getItem(key)).pets[id].home==='farm',[key,dog]);
    assert.equal((await saved()).game.coins,50);
    await home.selectOption('heaven');
    assert(await details.locator('[data-buy-room]').isDisabled());
    assert.equal((await saved()).home,'farm');
    await page.reload();
    await history();
    assert.equal(await home.inputValue(),'farm');
    assert.equal((await saved()).game.coins,50);
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'Open food pantry'}).click();
    await page.getByRole('button',{name:'Food & rewards'}).click();
    assert(await page.locator('[data-next-room]').isVisible());
    await context.close();
}

(async () => {
  const browser = await chromium.launch({ channel:process.env.DOG_BUNDLED_CHROMIUM?'chromium':'chrome' });
  try {
    const page = await browser.newPage({ viewport:{width:390,height:844},reducedMotion:'reduce' });
    await page.clock.setFixedTime(new Date(2026,10,25,12));
    const saved = () => page.evaluate(([key,id]) => JSON.parse(localStorage.getItem(key)).pets[id], [key,dog]);
    const bedtime = () => page.getByRole('button',{name:'Bedtime and wake options for Expo'}).click();
    const history = () => page.getByRole('button',{name:'History and care details'}).click();
    await page.goto(url);
    await page.waitForFunction(key => !!localStorage.getItem(key), key);
    await page.evaluate(([key,id]) => {
      const save=JSON.parse(localStorage.getItem(key));
      save.pets[id].game={...save.pets[id].game,coins:100};
      localStorage.setItem(key,JSON.stringify(save));
    }, [key,dog]);
    await page.reload();

    await bedtime();
    const controls=page.getByRole('region',{name:'Bedtime',exact:true});
    // Queue both edits while the real IndexedDB writer is busy. Each
    // control should update its own field even though both read the old form.
    await page.evaluate(async () => {
      const db=await new Promise((resolve,reject)=>{
        const request=indexedDB.open('canine_os_progress_mutex',1);
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>reject(request.error);
      });
      const transaction=db.transaction('writer','readwrite');
      const store=transaction.objectStore('writer');
      window.releaseSleepSave=()=>{window.sleepLock=false;};
      window.sleepLock=true;
      await new Promise(resolve=>{
        const spin=()=>{const read=store.get('sleep-test');read.onsuccess=()=>{resolve();if(window.sleepLock)spin();};};
        transaction.oncomplete=()=>db.close();
        spin();
      });
    });
    try {
      await controls.getByRole('combobox',{name:'Bedtime',exact:true}).selectOption('1470');
      await controls.getByLabel('Usual wake time').fill('07:15');
    } finally {
      await page.evaluate(()=>window.releaseSleepSave());
    }
    await page.waitForFunction(([key,id])=>{
      const game=JSON.parse(localStorage.getItem(key)).pets[id].game;
      return game.bedMinute===1470&&game.wakeMinute===435;
    },[key,dog]);
    await page.reload();
    await bedtime();
    assert.equal(await controls.getByRole('combobox',{name:'Bedtime',exact:true}).inputValue(),'1470');
    assert.equal(await controls.getByLabel('Usual wake time').inputValue(),'07:15');
    await controls.getByRole('switch',{name:/Bark when Expo wakes/}).press('Space');
    await page.waitForFunction(([key,id])=>JSON.parse(localStorage.getItem(key)).pets[id].game.wakeBark,[key,dog]);
    await controls.getByRole('button',{name:'Close care extras'}).click();

    // Play: every room is free to visit, straight from the picture.
    const room=page.getByRole('combobox',{name:'Room',exact:true});
    for(const id of ['apartment','studio','farm','school','office','heaven','house','school']){
      await room.selectOption(id);
      await page.waitForFunction(([key,dog,id])=>JSON.parse(localStorage.getItem(key)).pets[dog].home===id&&document.querySelector('.home-scene').dataset.home===id,[key,dog,id]);
    }
    // The longest room name, on the phones where paws come closest to the picker.
    await room.selectOption('studio');
    for(const [width,height] of [[320,568],[360,640],[390,664],[393,660],[390,844]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(400);
      const fit=await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),p=r('.room-pick'),t=r('.toy-disclosure'),g=r('.illustrated-stage'),floor=g.top+parseFloat(document.querySelector('.illustrated-stage').style.getPropertyValue('--dog-floor'));return {clearOfToys:t.left-p.right>=4||t.top-p.bottom>=4,belowPaws:p.top>=floor-8,icon:p.width<=48&&p.right>=g.right-8&&p.bottom<=t.top-4};});
      assert(fit.clearOfToys&&(fit.icon||fit.belowPaws),`${width}x${height}: the room picker leaves the paws and toys clear ${JSON.stringify(fit)}`);
    }
    assert.equal((await saved()).game.coins,100,'Visiting rooms in Play costs nothing');
    await history();
    assert.equal(await page.getByRole('dialog').getByRole('combobox',{name:'Home',exact:true}).inputValue(),'studio');
    assert(!/coins/.test(await page.getByRole('dialog').locator('.home-pick').first().innerText()),'Play shows no room prices');
    await page.keyboard.press('Escape');

    await page.setViewportSize({width:320,height:667});
    await page.getByRole('button',{name:'Open food pantry'}).click();
    await page.evaluate(()=>document.fonts.ready);
    const pantry=page.getByRole('region',{name:'Food pantry',exact:true});
    const stage=await page.locator('.region-stage').boundingBox();
    const serve=await pantry.getByRole('button',{name:'Serve a meal'}).boundingBox();
    assert(stage.height>=667/2,'The short-phone pantry leaves at least half the screen to the dog');
    assert(serve.y>=stage.y+stage.height&&serve.y+serve.height<=667,'Serve stays reachable below the dog');
    assert.equal(await pantry.locator('[data-next-room]').isVisible(),false);
    await pantry.getByRole('button',{name:'Food & rewards'}).click();
    assert.equal(await pantry.locator('[data-next-room]').count(),0,'Nothing to save for in Play');
    await owned(browser);
    console.log('PASS queued bedtime edits, saved preferences, free rooms in Play, and for an owned dog room cancellation, purchase, free return, insufficient coins and short-phone pantry');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
