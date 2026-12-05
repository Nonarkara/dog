const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

const base = process.env.DOG_URL || 'http://127.0.0.1:4190/?mode=play';
const full = '**/dogs/motion/expo-motion.webp';
const lite = '**/dogs/motion/expo-motion-lite.webp';
const filename = request => new URL(request.url()).pathname.split('/').pop();

(async () => {
  const browser = await (process.env.DOG_WEBKIT ? webkit.launch() : chromium.launch({
    channel: process.env.DOG_BUNDLED_CHROMIUM ? 'chromium' : 'chrome',
    headless: true,
  }));
  async function open(saveData = false, hasTouch = false) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', hasTouch });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(value => Object.defineProperty(navigator, 'connection', { value: { saveData: value } }), saveData);
    await page.clock.setFixedTime(new Date(2026, 10, 22, 12));
    return { page, errors };
  }
  const start = page => page.goto(new URL('/?mode=play', base).href, { waitUntil: 'domcontentloaded' });
  const motionReady = page => page.waitForFunction(() => document.querySelector('canvas')?.dataset.motionReady === 'true');
  const pet = page => page.getByLabel('Care controls').getByRole('button', { name: 'Pet Expo' });

  try {
    const normal = await open();
    const { page, errors } = normal;
    // Keep the full sheet unanswered past its deadline and check that
    // falling back leaves the canvas the player was touching in place.
    let releaseFull;
    const heldFull = new Promise(resolve => { releaseFull = resolve; });
    await page.route(full, async route => {
      await heldFull;
      await route.abort().catch(() => {});
    });
    const homeFull = page.waitForRequest(request => filename(request) === 'expo-motion.webp');
    const homeLite = page.waitForResponse(response => filename(response.request()) === 'expo-motion-lite.webp' && response.ok());
    await start(page);
    await homeFull;
    const original = await page.locator('.region-stage canvas').elementHandle();
    await pet(page).click();
    await page.locator('[data-first-tip="pet"]').waitFor();
    assert.equal(await original.getAttribute('data-motion-ready'), 'false', 'Petting works before the sheet arrives');
    await homeLite;
    await motionReady(page);
    releaseFull();
    assert(await original.evaluate(canvas => canvas.isConnected), 'Recovery keeps the canvas the player was touching');
    await page.unroute(full);
    await page.route(full, route => route.fulfill({ status: 503 }));

    const parkFull = page.waitForResponse(response => filename(response.request()) === 'expo-motion.webp' && response.status() === 503);
    await page.getByRole('button', { name: 'Open Commons park' }).click();
    await parkFull;
    await motionReady(page);
    await page.keyboard.down('d');
    try {
      await page.waitForFunction(() => {
        const d = document.querySelector('.park-world canvas')?.dataset;
        return d?.artSource.endsWith('/expo-motion-lite.webp') && Number(d.motionFrame) >= 0 && Number(d.stride) > 0;
      });
    } finally { await page.keyboard.up('d'); }
    const parkCanvas = page.locator('.park-world canvas');
    const point = await parkCanvas.evaluate(canvas => {
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + Number(canvas.dataset.dogX), y: rect.top + Number(canvas.dataset.dogY), lastPet: Number(canvas.dataset.lastPet) };
    });
    await page.mouse.click(point.x, point.y);
    await page.waitForFunction(before => {
      const d = document.querySelector('.park-world canvas')?.dataset;
      return d?.petDog === 'you-expo-2021' && Number(d.lastPet) > before;
    }, point.lastPet);
    assert.deepEqual(errors, []);
    await page.close();

    const light = await open(true);
    const lightRequests = [];
    light.page.on('request', request => lightRequests.push(filename(request)));
    await start(light.page);
    await motionReady(light.page);
    assert(lightRequests.includes('expo-motion-lite.webp'));
    assert(!lightRequests.includes('expo-motion.webp'), 'Data Saver never downloads the full sheet');
    assert.deepEqual(light.errors, []);
    await light.page.close();

    const touch = await open(false,true);
    const touchRequests = [];
    touch.page.on('request',request=>touchRequests.push(filename(request)));
    await start(touch.page);
    await motionReady(touch.page);
    assert(touchRequests.includes('expo-motion-lite.webp'),'Touch hardware uses the lighter registered atlas');
    assert(!touchRequests.includes('expo-motion.webp'),'The home dog uploads the light texture for this phone viewport');
    assert.deepEqual(touch.errors,[]);
    await touch.page.close();

    const missing = await open();
    await missing.page.route(full, route => route.abort());
    await missing.page.route(lite, route => route.abort());
    const failedLite = missing.page.waitForEvent('requestfailed', { predicate: request => filename(request) === 'expo-motion-lite.webp' });
    await start(missing.page);
    await failedLite;
    await pet(missing.page).click();
    await missing.page.locator('[data-first-tip="pet"]').waitFor();
    assert.deepEqual(missing.errors, []);
    await missing.page.close();
    console.log('PASS stalled and failed motion recover, the park walks with the lite sheet, Data Saver uses lite, and care survives both sheets failing');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
