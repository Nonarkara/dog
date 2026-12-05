const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');

const base = process.env.DOG_URL || 'http://127.0.0.1:4190';
const saveKey = 'canine_os_save_v3_owned_v1';

(async () => {
  const browser = await (process.env.DOG_WEBKIT ? webkit.launch() : chromium.launch({
    channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome',
  }));
  try {
    const context = await browser.newContext({viewport:{width:390,height:844}, reducedMotion:'reduce'});
    const errors = [];
    context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
    const setup = await context.newPage();
    await setup.clock.setFixedTime(new Date(2026,11,5,13));
    await setup.goto(new URL('/?mode=own',base).href);
    await setup.getByRole('textbox',{name:"Your dog's name"}).fill('Mochi');
    await setup.getByRole('button',{name:'Bring Mochi home'}).click();
    await setup.getByRole('button',{name:'Pet Mochi',exact:true}).waitFor();
    const cached=await setup.evaluate(async()=>{
      const deadline=performance.now()+30_000;
      while(performance.now()<deadline){
        const name=(await caches.keys()).find(key=>key.startsWith('dog-owned-app-'));
        if(name){
          const cache=await caches.open(name);
          if(await cache.match('/'))return (await cache.keys()).map(request=>new URL(request.url).pathname);
        }
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      throw new Error('The owned game shell did not finish warming');
    });
    assert(cached.includes('/dogs/oreo.webp'));
    assert(cached.includes('/dogs/motion/oreo-motion-lite.webp'));
    assert(!cached.includes('/dogs/expo.webp'),'Only the adopted dog’s pose art is warmed');
    assert(!cached.some(path=>path.startsWith('/api/')),'Account data stays out of the shell cache');
    await setup.close();

    await context.setOffline(true);
    const page=await context.newPage();
    await page.clock.setFixedTime(new Date(2026,11,5,13));
    await page.goto(new URL('/?source=home',base).href);
    const pet=page.getByRole('button',{name:'Pet Mochi',exact:true});
    await pet.waitFor();
    await page.waitForFunction(()=>document.querySelector('.stage-canvas canvas')?.dataset.motionReady==='true');
    await pet.click();
    await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.pets['oreo-frenchie']?.trust>60,saveKey);
    assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).adoption.name,saveKey),'Mochi');
    assert.deepEqual(errors,[]);
    console.log('PASS owned app reopens offline after closing the original tab and saves care for the same named puppy');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1});
