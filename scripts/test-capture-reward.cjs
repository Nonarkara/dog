const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({
    channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome',
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.addInitScript(()=>{Math.random=()=>0;});
    await page.clock.setFixedTime(new Date(2026, 10, 22, 12));
    await page.goto(process.env.DOG_URL || 'http://127.0.0.1:4190/?mode=play');
    await page.getByRole('tab', { name: 'Coach', exact: true }).click();
    const capture = page.locator('[data-capture-phase]');
    const association = () => page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem('canine_os_save_v3'));
      return save.pets['expo-2021'].capture?.sit?.association ?? 0;
    });
    const before = await association();
    const mark = async () => {
      await capture.getByRole('button', { name: 'Watch', exact: true }).click();
      await capture.getByRole('button', { name: 'Say “Sit”', exact: true }).click();
    };
    await mark();
    await capture.getByText(/reward was late/i).waitFor();
    assert.equal(await association(), before, 'A missed reward should leave the word unchanged');

    await mark();
    await capture.getByRole('button', { name: 'Tiny treat', exact: true }).click();
    await capture.getByText(/Good catch/).waitFor();
    const rewarded = await association();
    assert(rewarded > before, 'A timely reward should teach the word');

    // Hints stay on after the first star; switched off, the player must spot the moment.
    assert.equal(await capture.getByRole('button',{name:'Hints',exact:true}).getAttribute('aria-pressed'),'true');
    await capture.getByRole('button',{name:'Hints',exact:true}).click();
    // The same Say button is available on the distractor. Clicking now must
    // end the attempt without teaching the word.
    await capture.getByRole('button',{name:'Watch',exact:true}).click();
    await capture.getByRole('button',{name:'Watch…',exact:true}).waitFor();
    assert(await capture.getByRole('button',{name:'Watch…',exact:true}).isDisabled(),'The last rewarded pose cannot accept a fresh marker');
    await capture.getByText('Expo lies down.',{exact:true}).waitFor();
    await capture.getByRole('button',{name:'Say “Sit”',exact:true}).click();
    await capture.getByText(/then try again/).waitFor();
    assert.equal(await association(),rewarded);

    await capture.getByRole('button',{name:'Watch',exact:true}).click();
    await capture.getByText('Expo sits.',{exact:true}).waitFor();
    await capture.getByRole('button',{name:'Say “Sit”',exact:true}).click();
    await page.getByRole('tab', { name: 'Care', exact: true }).click();
    await capture.waitFor({ state: 'detached' });
    await page.waitForTimeout(3500);
    assert.equal(await association(), rewarded, 'Leaving Coach should discard the pending pairing');
    await page.getByRole('tab', { name: 'Coach', exact: true }).click();
    // The choice is kept while the page is open, so hints come back only when asked for.
    assert.equal(await capture.getByRole('button',{name:'Hints',exact:true}).getAttribute('aria-pressed'),'false');
    await capture.getByRole('button',{name:'Hints',exact:true}).click();
    // Four more ordinary pairings reach the five-reward threshold.
    for (let pairing = 0; pairing <4; pairing++) {
      await capture.getByRole('button', { name: 'Watch', exact: true }).click();
      await capture.getByText('Now say “Sit” once.', { exact: true }).waitFor();
      await capture.getByRole('button', { name: 'Say “Sit”', exact: true }).click();
      await capture.getByRole('button', { name: 'Tiny treat', exact: true }).click();
      await capture.getByText(/Good catch|learned “Sit”/).waitFor();
    }
    assert(await association() >= .8, 'The word must reach the learned threshold through normal play');
    await page.reload();
    await page.getByRole('tab', { name: 'Coach', exact: true }).click();
    await page.locator('summary', { hasText: 'Words Expo knows' }).evaluate(s=>{if(!s.parentElement.open)s.click();});
    const canvas = page.locator('.stage-canvas canvas');
    await page.getByRole('button', { name: 'Say “Sit” to Expo', exact: true }).click();
    await page.waitForFunction(() => {
      const dog = document.querySelector('.stage-canvas canvas');
      return dog?.dataset.performancePose === 'sit' && dog.dataset.performanceDone === 'true';
    });
    await page.waitForFunction(() => document.querySelector('.stage-canvas canvas')?.dataset.performancePose === 'none');
    assert.equal(await canvas.getAttribute('data-performance-pose'), 'none', 'The dog returns to idle on its own');
    console.log('PASS Coach timing, interrupt recovery, and a learned Sit performed after reload');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
