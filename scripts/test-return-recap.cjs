const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const base = process.env.DOG_URL || 'http://127.0.0.1:3100';
const saveKey = 'canine_os_save_v3';
const start = new Date(2026, 11, 13, 8);
const eightHours = 8 * 60 * 60 * 1000;

(async () => {
  const browser = process.env.DOG_WEBKIT ? await webkit.launch() :
    await chromium.launch({ channel: process.env.DOG_BUNDLED_CHROMIUM ? 'chromium' : 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 667 }, hasTouch: true });
    await page.clock.install({ time: start });
    await page.goto(base + '/?mode=play');
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.pets?.['expo-2021'], saveKey);
    // Use the real app save, with an ill dog and one mess. Care should offer medicine.
    await page.evaluate(key => {
      const save = JSON.parse(localStorage.getItem(key));
      const pet = save.pets['expo-2021'];
      pet.updatedAt = Date.now();
      pet.sick = true;
      pet.sickSince = Date.now();
      pet.needs.hunger = 8;
      pet.poopCount = 1;
      pet.sleep.asleep = false;
      localStorage.setItem(key, JSON.stringify(save));
    }, saveKey);
    await page.reload();
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 3000)));
    const recap = page.locator('.return-recap');
    const visibility = hidden => page.evaluate(hidden => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: hidden ? 'hidden' : 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
    await visibility(true);
    await page.clock.fastForward(20 * 60 * 1000);
    await visibility(false);
    assert.equal(await recap.count(), 0, 'A short absence stays quiet');
    await visibility(true);
    const revision = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).revision, saveKey);
    const before = await revision();
    await page.clock.fastForward(eightHours);
    await visibility(false);
    await visibility(false);
    await recap.waitFor();
    assert.equal(await recap.count(), 1);
    assert.equal(await recap.getByRole('button', { name: 'Medicine', exact: true }).count(), 1);
    assert.equal(await revision(), before, 'Recap does not write a save');
    await recap.getByRole('button', { name: /Read what changed/ }).tap();
    const details = page.getByRole('dialog', { name: 'While you were away' });
    await details.waitFor();
    assert.match(await details.innerText(), /8 h/);
    assert.match(await details.innerText(), /medicine/i);
    await page.keyboard.press('Escape');
    await details.waitFor({ state: 'hidden' });
    const returnedAt = await page.evaluate(() => Date.now());
    await page.clock.resume();
    await page.clock.setFixedTime(returnedAt);
    await page.reload();
    await recap.waitFor();
    assert.equal(await recap.getByRole('button', { name: 'Medicine', exact: true }).count(), 1);
    if (process.env.DOG_EVIDENCE) await page.screenshot({ path: process.env.DOG_EVIDENCE });
    console.log('PASS warm and cold returns, shared care advice, touch disclosure, and quiet short absence');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
