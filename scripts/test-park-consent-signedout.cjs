// F31: a signed-out visitor entering the park must not ask the server for visit
// consent (the server answers 401, a console error on every park visit).
// A signed-in owner still asks, once, so the consent note keeps working.
const { chromium } = require('playwright');
const assert = require('assert');
const base = process.env.DOG_URL || 'http://127.0.0.1:4173/?mode=play';
const openPark = (page) => page.getByRole('tab', { name: 'Commons' }).or(page.getByRole('button', { name: 'Open Commons park' })).first().click();
const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

(async () => {
  const browser = await chromium.launch(process.env.DOG_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' });
  for (const signedIn of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.clock.setFixedTime(new Date(2026, 10, 4, 12));
    let asked = 0;
    // Sign-in answers late, after the park is already open: the check must still happen.
    let answerMe;
    const meAnswered = new Promise((resolve) => { answerMe = resolve; });
    await page.route('**/api/me', async (r) => { await meAnswered; return r.fulfill(json(signedIn
      ? { user: { id: 'u-test', name: 'Tester', provider: 'google' }, dog: null, providers: [] }
      : { user: null, dog: null, providers: [] })); });
    await page.route('**/api/visit/consent', (r) => {
      asked++;
      return r.fulfill(signedIn ? json({ accountId: 'u-test', consent: null, consentAt: null }) : { status: 401, body: '{}' });
    });
    await page.goto(base);
    await openPark(page);
    await page.waitForSelector('.park-world canvas');
    assert.equal(asked, 0, 'no consent request before sign-in is known');
    answerMe();
    if (signedIn) await page.locator('dialog.park-consent[open]').waitFor({ timeout: 10000 });
    else await page.waitForTimeout(1500);
    assert.equal(asked, signedIn ? 1 : 0, `${signedIn ? 'signed in' : 'signed out'}: consent asked ${asked} times`);
    await page.close();
  }
  await browser.close();
  console.log('PASS park consent: signed-out visitors never ask; a late sign-in asks once and shows the consent note');
})().catch((e) => { console.error(e); process.exit(1); });
