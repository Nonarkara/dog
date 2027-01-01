// Direct steering interrupts an actual chase; Watch and affection stay available.
// Park time is advanced in fixed 16 ms steps, so a slow machine cannot shorten the walk.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({
    channel: process.env.DOG_BUNDLED_CHROMIUM ? 'chromium' : 'chrome',
    headless: true,
  });
  try {
    const page = await browser.newPage({viewport:{width:1024,height:768}});
    await page.clock.install({time:new Date(2026,11,11,12)});
    await page.addInitScript(()=>{Math.random=()=>.1;});
    const url = new URL(process.env.DOG_URL || 'http://127.0.0.1:3100');
    url.searchParams.set('mode','play');
    await page.goto(url.href);
    await page.waitForFunction(()=>+document.querySelector('canvas')?.dataset.frames>4);
    await page.getByRole('button',{name:'Open Commons park',exact:true}).click();
    await page.waitForFunction(()=>{
      const canvas = document.querySelector('.park-world canvas');
      return canvas?.dataset.motionReady==='true' && Number(canvas.dataset.visibleDogs)>=4;
    });
    await page.clock.pauseAt(await page.evaluate(()=>Date.now())+1000);
    const step = async (frames=1) => { for (let i=0;i<frames;i++) await page.clock.runFor(16); };
    const findDog = page.getByRole('button',{name:'Find my dog',exact:true});
    await findDog.click();
    await page.getByRole('button',{name:'Play chase with Expo',exact:true}).click();
    await page.getByRole('button',{name:'Watch the park full screen',exact:true}).click();
    const stopWatching = page.getByRole('button',{name:'Stop watching',exact:true});
    await stopWatching.waitFor();
    for (let i=0;i<180 && !(Number(await page.locator('.park-world canvas').getAttribute('data-speed'))>58);i++) await step();
    assert(Number(await page.locator('.park-world canvas').getAttribute('data-speed'))>58,'The watched chase reaches a run');

    const canvas = page.locator('.park-world canvas');
    const data = ()=>canvas.evaluate(c=>({...c.dataset}));
    const before = await data();
    const key = Math.cos(Number(before.heading))<0?'d':'a';
    const direction = key==='d'?1:-1;
    await page.keyboard.down(key);
    try {
      await step(100); // 1.6 s of park time
    } finally {
      await page.keyboard.up(key);
    }
    const after = await data();
    const delta = (Number(after.dogWorldX)-Number(before.dogWorldX))*direction;
    assert(delta>20,`Direct steering moved only ${delta.toFixed(1)} units in the requested direction`);
    assert(await stopWatching.isVisible(),'Steering preserves Watch');
    await stopWatching.click();

    // The selected dog control uses the same pet action. Its target stays
    // fixed while the dog and camera can move between browser frames.
    await findDog.click();
    const pet = page.getByRole('button',{name:'Pet Expo',exact:true});
    await pet.click({trial:true});
    const affection = async()=>JSON.parse((await data()).dogBoxes).find(dog=>dog.id==='you-expo-2021')?.pet;
    await pet.dispatchEvent('click');
    await page.clock.runFor(240);
    assert.equal(await affection(),true,'The first stroke must show affection over Expo');
    await pet.dispatchEvent('click');
    await page.clock.runFor(1000);
    assert.equal(await affection(),true,'Repeat strokes preserve the original affection hold');
    await page.clock.runFor(1350);
    assert.equal(await affection(),false,'The affection indication expires naturally');
    console.log(`PASS Watch yields to direct steering (${delta.toFixed(1)} units), stays open, and repeat petting holds`);
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exit(1);});
