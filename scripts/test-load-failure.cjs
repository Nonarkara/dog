// F33: when the game's code cannot load (offline, a dropped chunk), the page says so and
// offers Try again instead of staying black. Covers the lazy App chunk, the main script, and no assets at all
// (truly offline: the stylesheet and fonts fail too, so the message must carry its own styles).
const { chromium } = require('playwright');
const assert = require('assert');
const base = process.env.DOG_URL || 'http://127.0.0.1:4173/?mode=play';

(async () => {
  const browser = await chromium.launch(process.env.DOG_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' });
  for (const [label, chunk] of [['app chunk', /\/assets\/App-[^/]+\.js$/], ['main script', /\/assets\/index-[^/]+\.js$/], ['every asset', /\/(assets|fonts)\//]]) {
    for (const [w, h] of [[320, 568], [1440, 900]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      await page.clock.setFixedTime(new Date(2026, 10, 4, 12));
      let blocked = true;
      await page.route(chunk, (r) => (blocked ? r.abort() : r.continue()));
      await page.goto(base);
      const alert = page.locator('#load-failed [role=alert]');
      await alert.waitFor({ timeout: 15000 });
      assert.match(await alert.innerText(), /could not load/, `${label}@${w}: the message names the failure`);
      const retry = alert.getByRole('button', { name: 'Try again' });
      assert(await retry.isVisible(), `${label}@${w}: Try again is offered`);
      const box = await alert.boundingBox();
      const tap = await retry.boundingBox();
      assert(tap.height >= 44, `${label}@${w}: Try again is ${tap.height}px tall, under 44`);
      assert(Math.abs(box.x + box.width / 2 - w / 2) <= 1 && Math.abs(box.y + box.height / 2 - h / 2) <= 1, `${label}@${w}: the message sits in the middle of the screen`);
      assert(box.x >= 0 && box.x + box.width <= w && box.y >= 0 && box.y + box.height <= h, `${label}@${w}: the message fits the screen`);
      assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Try again', `${label}@${w}: focus moves to Try again`);
      blocked = false;
      await retry.click();
      await page.getByRole('tab', { name: 'Commons' }).or(page.getByRole('button', { name: 'Open Commons park' })).first().waitFor({ timeout: 20000 });
      assert(!(await page.locator('#load-failed').isVisible()), `${label}@${w}: the message is gone after a good load`);
      await page.close();
    }
  }
  // A failed panel or picture is not a failed game: the page-wide message stays hidden.
  const origin = new URL(base).origin;
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.clock.setFixedTime(new Date(2026, 10, 4, 12));
    await page.route(/\/assets\/CoachPanel-[^/]+\.js$|\.webp$/, (r) => r.abort());
    await page.goto(base);
    await page.getByRole('tab', { name: 'Coach' }).click();
    await page.waitForTimeout(1500);
    assert(!(await page.locator('#load-failed').isVisible()), 'a failed Coach chunk and failed images leave the page-wide message hidden');
    await page.close();
  }
  {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.clock.setFixedTime(new Date(2026, 10, 4, 12));
    await page.route('**/api/me', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ user: null, dog: null, providers: ['email'] }) }));
    await page.route(/\/assets\/EmailSignIn-[^/]+\.js$/, (r) => r.abort());
    await page.goto(origin + '/');
    await page.getByRole('button', { name: 'Email' }).click();
    const alert = page.getByRole('alert').filter({ hasText: 'Email sign-in could not load' });
    await alert.waitFor({ timeout: 10000 });
    assert(!(await page.locator('#load-failed').isVisible()), 'a failed email panel stays in its place');
    assert(await page.getByRole('heading', { name: 'Tama-Dog-Chi' }).isVisible(), 'the entry page stays');
    await alert.getByRole('button', { name: 'Close' }).click();
    assert.equal(await alert.count(), 0, 'Close dismisses the failed panel');
    await page.close();
  }
  await browser.close();
  console.log('PASS load failure: a missing app chunk or main script shows a message with Try again, Try again recovers, and a failed panel or image stays local');
})().catch((e) => { console.error(e); process.exit(1); });
