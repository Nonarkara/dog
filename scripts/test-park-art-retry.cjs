// When the park's dog art fails to load, the message offers "Try again", nothing draws over it,
// and a retry after the art returns brings the scene back. Second independent review, December 2026.
const { chromium } = require('playwright');
const assert = require('assert');
const base = process.env.DOG_URL || 'http://127.0.0.1:4173/?mode=play';

(async () => {
  const browser = await chromium.launch(process.env.DOG_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' });
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date(2026, 10, 4, 12));
    let offline = false;
    await page.route('**/dogs/**', (r) => (offline ? r.abort() : r.continue()));
    await page.goto(base);
    await page.getByRole('tab', { name: 'Commons' }).or(page.getByRole('button', { name: 'Open Commons park' })).first().click();
    await page.waitForSelector('.park-world canvas');
    // Reload the park with the art blocked: the region remounts the scene on a fresh visit.
    offline = true;
    await page.reload();
    await page.getByRole('tab', { name: 'Commons' }).or(page.getByRole('button', { name: 'Open Commons park' })).first().click();
    const alert = page.locator('.park-error [role=alert]');
    await alert.waitFor({ timeout: 20000 });
    const retry = alert.getByRole('button', { name: 'Try again' });
    assert(await retry.isVisible(), `${w}: the park error offers Try again`);
    const box = await alert.boundingBox();
    const top = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.park-error') !== null, [box.x + box.width / 2, box.y + 8]);
    assert(top, `${w}: nothing draws over the park error`);
    offline = false;
    await retry.click();
    await page.waitForFunction(() => !document.querySelector('.park-error') && document.querySelector('.park-world canvas'), null, { timeout: 20000 });
    assert.deepEqual(errors, [], `${w}: no page errors`);
    await page.close();
  }
  await browser.close();
  console.log('PASS park art retry: the failed-art message offers Try again, sits on top, and the retry restores the scene');
})().catch((e) => { console.error(e); process.exit(1); });
