const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = process.env.DOG_URL || 'http://127.0.0.1:4311';
const { openToys } = require('./fixtures/open-toys.cjs');

(async () => {
  const browser = await chromium.launch({ channel: process.env.DOG_BUNDLED_CHROMIUM ? 'chromium' : 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 667 }, hasTouch: true });
    await page.clock.setFixedTime(new Date(2026, 11, 13, 12));
    await page.goto(base + '/?mode=play');
    await page.waitForFunction(() => document.querySelector('.region-stage canvas')?.dataset.motionReady === 'true');
    await openToys(page);
    const hidden = flag => page.evaluate(hide => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hide });
      document.dispatchEvent(new Event('visibilitychange'));
    }, flag);
    const paw = page.getByRole('button', { name: 'Give Expo a high five' });
    const highFive = page.getByRole('button', { name: 'High five', exact: true });
    await highFive.click();
    await paw.waitFor();
    await hidden(true);
    await hidden(false);
    await paw.waitFor({ state: 'hidden', timeout: 1500 });
    for (const name of ['Play bow', 'Happy wiggle']) {
      const trick = page.getByRole('button', { name, exact: true });
      await trick.click();
      assert.equal(await trick.getAttribute('aria-pressed'), 'true');
      await hidden(true);
      await hidden(false);
      await page.locator('button[aria-label='+JSON.stringify(name)+'][aria-pressed=false]').waitFor({ timeout: 1500 });
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await highFive.click();
    await paw.waitFor();
    await paw.tap();
    await paw.waitFor({ state: 'hidden' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const zoomies = page.getByRole('button', { name: 'Zoomies', exact: true });
    await zoomies.click();
    assert.equal(await zoomies.getAttribute('title'), null, 'Active trick has one caption');
    const rects = await page.getByText('Zoomies!', { exact: true }).evaluate(element => {
      const clip = element.closest('.stage-canvas').getBoundingClientRect();
      const rail = element.closest('.illustrated-stage').querySelector('.dog-toys').getBoundingClientRect();
      const text = element.getBoundingClientRect();
      return [text.top >= clip.top, text.bottom <= clip.bottom, text.right <= rail.left || text.top >= rail.bottom];
    });
    assert.deepEqual(rects, [true, true, true], 'Trick feedback fits inside the floor lane');
    console.log('PASS no stale paw after hiding, fresh reduced-motion High Five, readable Zoomies caption');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
