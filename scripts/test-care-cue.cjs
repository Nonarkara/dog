const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const base = new URL('/?mode=play', process.env.DOG_URL || 'http://127.0.0.1:4178');
const output = process.env.DOG_EVIDENCE;
const captureBaseline = process.env.DOG_CARE_BASELINE === '1';
const widths = [[320, 568], [390, 844], [768, 1024], [1024, 768], [1440, 900]];
const names = ['Paolo Mandes de Rocha Jr', 'เจ้าขนฟูผู้รักสวนดอกไม้'];

async function run() {
  if (output) fs.mkdirSync(output, { recursive: true });
  const browser = await (process.env.DOG_WEBKIT ? webkit : chromium).launch(
    process.env.DOG_WEBKIT ? {} : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  );
  let clippedCases = 0;
  try {
    for (const [width, height] of widths) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 640, reducedMotion: 'reduce' });
      await page.clock.setFixedTime(new Date('2026-12-14T12:00:00'));
      await page.goto(base.href, {waitUntil:'domcontentloaded'});
      await page.waitForFunction(() => JSON.parse(localStorage.getItem('canine_os_save_v3'))?.pets);
      for (const name of names) {
        await page.evaluate((name) => {
          const key = 'canine_os_save_v3';
          const save = JSON.parse(localStorage.getItem(key));
          const dog = save.dogs.find(dog => dog.id === 'expo-bangkaew') ?? save.dogs[0];
          dog.name = name;
          const state = save.pets[dog.id];
          state.updatedAt = Date.now();
          state.needs.hunger = 15;
          state.sick = true;
          state.sickCause = 'hunger';
          localStorage.setItem(key, JSON.stringify(save));
        }, name);
        await page.reload({waitUntil:'domcontentloaded'});
        const row = page.locator('.region-care .care-step');
        const medicine = row.getByRole('button', { name: /Medicine .* now/ });
        await medicine.waitFor();
        await page.waitForFunction(() => Number(document.querySelector('.stage-frame canvas')?.dataset.frames) > 5);
        await page.evaluate(() => document.fonts.ready);
        const stage = page.locator('.stage-frame').first();
        const normal = await stage.boundingBox();
        if (width === 320) assert(normal.height >= height / 2, `Normal home stage is ${normal.height}px`);
        const label = name === names[0] ? 'english' : 'thai';
        if (output) await page.screenshot({ path: path.join(output, `${width}-normal-${label}.png`) });
        await page.addStyleTag({ content: '.region-care .care-step p, .care-cue-dialog p { font-size: 26px !important; } .region-care .care-cue-open, .region-care .care-step-btn, .care-cue-dialog .btn-quiet { font-size: 26px !important; }' });
        const cue = row.locator('p').first();
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
        const clipped = await cue.evaluate(el =>
          el.scrollHeight - el.clientHeight > parseFloat(getComputedStyle(el).lineHeight) / 2);
        if (width === 320) assert(clipped, 'The fixture must exceed two lines on the shortest phone');
        const opener = row.getByRole('button', { name: 'Read note' });
        if (output) await page.screenshot({ path: path.join(output, `${width}-large-${label}.png`) });
        if (clipped) clippedCases++;
        if (clipped && !captureBaseline) {
          await opener.waitFor({ timeout: 2500 });
          assert(await opener.evaluate(button => {
            const range = document.createRange();
            range.selectNodeContents(button);
            const box = button.getBoundingClientRect();
            const meters = document.querySelector('.region-care .care-meter-grid').getBoundingClientRect();
            return Array.from(range.getClientRects()).every(line =>
              line.top >= box.top - 1 && line.bottom <= box.bottom + 1 &&
              line.left >= box.left - 1 && line.right <= box.right + 1 &&
              line.top >= meters.bottom
            );
          }), 'Read note fits within its tap area and clears the meters');
          await (width < 640 ? opener.tap() : opener.press('Enter'));
          const dialog = page.getByRole('dialog', { name: 'Care note' });
          await dialog.waitFor();
          assert(await dialog.getByRole('button', { name: 'Close note' }).evaluate(el => document.activeElement === el));
          const text = dialog.locator('p');
          assert.equal(await text.textContent(), await cue.textContent());
          const fit = await text.evaluate(el => ({h:el.clientHeight, sh:el.scrollHeight, w:el.clientWidth, sw:el.scrollWidth, overflow:getComputedStyle(el).overflow, wrap:getComputedStyle(el).whiteSpace}));
          assert(fit.sh <= fit.h + 1 && fit.sw <= fit.w + 1, JSON.stringify(fit));
          assert(await dialog.getByRole('button', { name: 'Medicine' }).isVisible());
          if (output) await page.screenshot({ path: path.join(output, `${width}-note-${label}.png`) });
          await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'hidden' });
          assert(await opener.evaluate(el => document.activeElement === el), 'Escape returns focus to Read note');
        }
        assert.equal(await page.locator('.region-care [role=progressbar]').count(), 6);
        assert(await medicine.isVisible());
        console.log(JSON.stringify({ width, height, label, stage: normal.height, clipped }));
      }
      await page.close();
    }
    assert(clippedCases >= 2, 'Exercise actual clipped English and Thai cues');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
