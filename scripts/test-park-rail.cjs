const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ channel: process.env.DOG_BUNDLED_CHROMIUM ? 'chromium' : 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 345, height: 755 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date(2026, 11, 3, 13));
    await page.goto(process.env.DOG_URL || 'http://127.0.0.1:4190/?mode=play');
    const key = 'canine_os_save_v3';
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.pets['expo-2021'], key);
    await page.evaluate(key => {
      const save = JSON.parse(localStorage.getItem(key));
      save.pets['expo-2021'].poopCount = 1;
      localStorage.setItem(key, JSON.stringify(save));
    }, key);
    await page.reload();
    await page.getByRole('button', { name: 'Open Commons park' }).click();
    const roster = page.getByRole('button', { name: '5 dogs', exact: true });
    await roster.click();
    await page.locator('#park-roster').getByRole('button', { name: /^Expo / }).click();
    await roster.click();
    await page.getByRole('button', { name: 'Play chase with Expo' }).waitFor();
    await page.evaluate(() => document.fonts.ready);

    for (const [width, height] of [[320, 568], [345, 755], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      const layout = await page.evaluate(() => {
        const rail = document.querySelector('.park-drawers');
        const bounds = rail.getBoundingClientRect();
        return {
          worldShare: document.querySelector('.park-world').clientHeight / innerHeight,
          clipped: [...rail.querySelectorAll('button')].filter(button => {
            const r = button.getBoundingClientRect();
            return r.left < bounds.left || r.right > bounds.right || r.bottom > innerHeight;
          }).map(button => button.getAttribute('aria-label') || button.textContent),
        };
      });
      assert.deepEqual(layout.clipped, [], `All park actions fit at ${width}×${height}`);
      assert(layout.worldShare >= 0.6, `The park gets at least 60% of the screen at ${width}×${height}`);
    }

    await page.setViewportSize({ width: 345, height: 755 });
    await page.waitForFunction(() => document.querySelector('.park-world canvas')?.clientWidth < 350);
    await page.waitForFunction(() => {
      const canvas = document.querySelector('.park-world canvas');
      const dogs = JSON.parse(canvas?.dataset.dogBoxes ?? '[]');
      return dogs.length === 5 && dogs.every(dog => dog.x - dog.w / 2 >= 0 && dog.x + dog.w / 2 <= canvas.clientWidth);
    });
    const annotations = await page.evaluate(() => {
      const labels = [...document.querySelectorAll('.park-dog-labels text[opacity="1"]')];
      const cleanup = document.querySelector('.park-cleanup').getBoundingClientRect();
      return {
        names: labels.map(label => label.textContent),
        overlapsCleanup: labels.some(label => {
          const box = label.getBoundingClientRect();
          return box.left < cleanup.right && box.right > cleanup.left &&
            box.top < cleanup.bottom && box.bottom > cleanup.top;
        }),
      };
    });
    await page.getByRole('heading',{name:'Park · Expo',exact:true}).waitFor();
    assert.equal(await page.locator('.park-contact-shadow[data-selected="true"]').count(),1,'Mark just the selected dog in the scene');
    assert(!annotations.overlapsCleanup, 'Names and cleanup have separate space');
    const waste = page.locator('.park-ground-mess[visibility="visible"]');
    const wastePosition = () => waste.evaluate(mark => ['x', 'y'].map(axis => mark.getAttribute(axis)));
    const site = await wastePosition();
    const ownX = await page.locator('.park-world canvas').evaluate(canvas => Number(canvas.dataset.dogWorldX));
    await page.keyboard.down('d');
    try {
      await page.waitForFunction(x => Number(document.querySelector('.park-world canvas')?.dataset.dogWorldX) > x + 15, ownX);
    } finally {
      await page.keyboard.up('d');
    }
    assert.deepEqual(await wastePosition(), site, 'The ground marker must stay still as the dog walks');
    await page.getByRole('button', { name: 'Clean up after your dog' }).click();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).pets['expo-2021'].poopCount === 0, key);
    await page.getByRole('button', { name: 'Chat', exact: true }).click();
    await page.locator('#park-chat').waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS park rail at six widths, reachable cleanup and Chat with both dog actions visible');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
