// Photo booth without a camera (F3): the reason sits with the dog, Try again recovers, Escape closes and returns focus.
const { chromium } = require('playwright');
const assert = require('assert/strict');
const url = process.env.DOG_URL || 'http://127.0.0.1:4178/?mode=play';
(async () => {
  const b = await chromium.launch({ channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    // No camera until the test says so.
    await ctx.addInitScript(() => {
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = (c) => (window.__camera ? real(c) : Promise.reject(new DOMException('denied', 'NotAllowedError')));
    });
    const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
    await p.clock.setFixedTime(new Date(2026, 10, 4, 12));
    await p.goto(url);
    const opener = p.getByRole('button', { name: /^Take a photo with/ });
    await opener.click();
    const msg = p.getByRole('alert').filter({ hasText: 'Camera unavailable' });
    await msg.waitFor();
    const box = await msg.boundingBox();
    assert(box.width <= 36 * 16, `${w}: message box ${box.width}px is wider than its sentence needs`);
    assert.equal(await p.evaluate(() => document.querySelector('dialog[aria-label^="Photo booth"]')?.matches(':modal')), true, `${w}: booth is not modal (the page behind stays live)`);
    // Try again with a camera: the live video replaces the message.
    await p.evaluate(() => { window.__camera = true; });
    await p.getByRole('button', { name: 'Try again', exact: true }).click();
    await p.waitForFunction(() => document.querySelector('dialog[aria-label^="Photo booth"] video')?.videoWidth > 0);
    assert.equal(await msg.count(), 0, `${w}: message stays after the camera returned`);
    assert(await p.getByRole('button', { name: 'Take the photo' }).isEnabled());
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('dialog[aria-label^="Photo booth"]'));
    assert.equal(await opener.evaluate((e) => e === document.activeElement), true, `${w}: focus did not return to the opener`);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  await b.close();
  console.log('photo booth without a camera: pass');
})().catch((e) => { console.error(e); process.exit(1); });
