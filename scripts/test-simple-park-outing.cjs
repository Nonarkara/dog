const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.DOG_URL || 'http://127.0.0.1:3100';
const saveKey = 'canine_os_save_v3';

(async () => {
  const browser = await chromium.launch({ channel: process.env.DOG_BUNDLED_CHROMIUM ? 'chromium' : 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await page.clock.setFixedTime(new Date(2026, 11, 13, 12));
    await page.goto(base + '/?mode=play');
    const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.pets?.['expo-2021'], saveKey);
    const home = () => page.getByRole('button', { name: 'Back to dog' }).click();
    const simplePark = async () => {
      await page.getByRole('button', { name: 'Open Commons park' }).click();
      await page.locator('.park-world canvas').waitFor();
      await page.getByRole('button', { name: /5 dogs/ }).click();
      await page.getByRole('button', { name: 'Simple 3D view', exact: true }).click();
      await page.locator('.park-world canvas[data-zoom]').waitFor();
    };
    await simplePark();
    await home();
    assert.equal((await state())?.game?.lastOutingAt, undefined, 'Idle park visit earns nothing');
    await simplePark();
    await page.keyboard.down('d');
    await page.waitForTimeout(800);
    await page.keyboard.up('d');
    await home();
    await page.getByText('Walk a little farther for a toilet break.').waitFor();
    assert.equal((await state())?.game?.lastOutingAt, undefined, 'Short visit earns nothing');
    await simplePark();
    for (const key of ['d', 's', 'a', 'w', 'd', 's']) {
      await page.keyboard.down(key);
      await page.waitForTimeout(3000);
      await page.keyboard.up(key);
    }
    await home();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.pets?.['expo-2021']?.game?.lastOutingAt > 0, saveKey);
    const credited = await state();
    assert.equal(credited.life.bladder, 0);
    await page.reload();
    assert.equal((await state()).game.lastOutingAt, credited.game.lastOutingAt);
    console.log('PASS simple 3D outing from idle and short visit through persisted toilet relief');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
