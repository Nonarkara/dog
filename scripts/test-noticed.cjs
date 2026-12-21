// What the dog noticed: the notebook in "History & details". Empty, steady (grid and five sentences), sample (labelled, never stored),
// an unreadable memory (never written over, with a way out), Forget, the keyboard, and the home entry that must not move the stage.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = process.env.DOG_URL || 'http://127.0.0.1:4190/?mode=play';
const KEY = 'tdc_rhythm_v1';
const NOW = new Date(2026, 10, 4, 12); // Wed 4 Nov 2026, noon

const keyOf = (back) => { const t = new Date(2026, 10, 4 - back, 12); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
// 13 earlier days: weekdays arrive 07:30, weekends 09:00, evenings 20:00 to 22:00, two late nights (30 and 31 Oct) after 01:00.
const seed = () => {
  const days = {};
  for (let i = 1; i <= 13; i++) {
    const k = keyOf(i), wkend = [0, 6].includes(new Date(2026, 10, 4 - i, 12).getDay()), late = i === 4 || i === 5;
    const sec = Array(24).fill(0); sec[wkend ? 9 : 7] = 100; sec[wkend ? 10 : 8] = 40; sec[20] = 300 + i * 10; sec[21] = 700;
    if (late) { sec[23] = 400; sec[0] = 200; }
    days[k] = { sec, first: wkend ? 540 : 450, last: late ? 1520 : 1290, opens: 2 };
  }
  return { v: 1, since: new Date(2026, 9, 1).getTime(), days };
};

(async () => {
  const browser = await chromium.launch(process.env.DOG_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' });
  const errors = [];
  const open = async (width, memory, height = 844) => {
    const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    if (memory !== undefined) await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, typeof memory === 'string' ? memory : JSON.stringify(memory)]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(NOW);
    await page.goto(url);
    await page.getByRole('button', { name: 'History and care details' }).waitFor();
    return { ctx, page };
  };
  const details = async (page) => { await page.getByRole('button', { name: 'History and care details' }).click(); await page.getByRole('heading', { name: 'Noticed' }).waitFor(); return page.locator('.noticed'); };
  const stored = (page) => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('tdc_rhythm')).sort().map(([k, v]) => `${k}=${v}`).join('\n'));

  // EMPTY: today is on record, nothing has been drawn: the words say how far along it is, and the sample is offered.
  {
    const { ctx, page } = await open(390);
    const n = await details(page);
    await n.getByText('Learning your days. First guess after 3 days: day 1 of 3.').waitFor();
    assert.equal(await n.locator('.noticed-grid').count(), 0, 'a blank grid is drawn with nothing in it');
    assert.equal(await n.locator('.noticed-list').count(), 0, 'a sentence appears with no data behind it');
    await n.getByRole('button', { name: 'See an example week' }).waitFor();
    await ctx.close();
  }

  // OLD DAYS ONLY: three days from months ago are not "day 3 of 3".
  {
    const old = seed(); old.days = Object.fromEntries(Object.entries(old.days).slice(0, 3).map(([k, v], i) => [`2026-08-0${i + 1}`, v]));
    const { ctx, page } = await open(390, old);
    const n = await details(page);
    await n.getByText('Learning your days. First guess after 3 days: day 1 of 3.').waitFor();
    assert.equal(await n.getByText(/day 3 of 3/).count(), 0);
    await ctx.close();
  }

  // STEADY: the week grid first, then five sentences, each with its count.
  {
    const { ctx, page } = await open(390, seed());
    const n = await details(page);
    const rows = n.locator('.noticed-row');
    assert.equal(await rows.count(), 7, 'the grid has 7 rows');
    const labels = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    assert(labels.every((l) => /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday): (active \d\d:00 to \d\d:00( and \d\d:00 to \d\d:00)*|no activity)$/.test(l)), `row labels: ${labels}`);
    assert.equal(labels[5], 'Tuesday: active 07:00 to 09:00 and 20:00 to 22:00', 'the row says in words what its cells show');
    assert.equal(labels[6], 'Wednesday: no activity', 'today has no time yet under a fixed clock');
    assert.equal(await rows.first().locator('i').count(), 24);
    const text = await n.locator('.noticed-list li').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    assert.equal(text.length, 5, `five sentences: ${text}`);
    assert.match(text[0], /^You usually arrive around 07:30\. 14 of 14 days · since 22 Oct$/);
    assert.match(text[1], /^Your last visit is usually around 21:30\. 13 of 13 days · since 22 Oct$/);
    assert.match(text[2], /^2 nights this week you were here after 01:00\. 7 days recorded of the last 7 · since 28 Oct$/);
    assert.match(text[3], /^Weekends start 90 min later than weekdays\. 14 of 14 days · since 22 Oct$/);
    assert.match(text[4], /^Most of our time is in the evening\. 13 of 13 days · since 22 Oct$/);
    assert(text.every((t) => /(\d+ of \d+ days|\d+ days recorded of the last \d+) · since \d+ [A-Z][a-z]{2}/.test(t) && !/early guess/.test(t)), 'steady findings are not marked early');
    assert.equal(await n.locator('[data-mark],.noticed-marks').count(), 0, 'unlabelled hairlines are back');
    // Seven days read as seven rows: the ground shows between them, and the label column fits its text.
    const rb = await rows.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }));
    for (let i = 1; i < 7; i++) assert(rb[i][0] - rb[i - 1][1] >= 2.5, `rows ${i - 1} and ${i} touch (${rb[i][0] - rb[i - 1][1]}px)`);
    assert(rb[6][1] - rb[0][0] <= 92, 'the grid grew taller than 7 rows of 12px');
    assert((await n.locator('.noticed-day').first().boundingBox()).width <= 30, 'the day label is wider than its text');
    // Four hour labels while they fit; only 04 and 16 when the grid is narrow.
    const labels4 = () => n.locator('.noticed-scale>span').evaluateAll((els) => els.map((e) => [getComputedStyle(e).visibility, e.getBoundingClientRect().left, e.getBoundingClientRect().right]));
    const wide = await labels4(); assert(wide.every((l) => l[0] === 'visible'), 'a label is hidden on a wide grid');
    await page.addStyleTag({ content: '.care-details-dialog{width:230px!important}' });
    const narrow = await labels4();
    assert.deepEqual(narrow.map((l) => l[0]), ['visible', 'hidden', 'visible', 'hidden'], `narrow grid labels: ${JSON.stringify(narrow)}`);
    assert(narrow[0][2] <= narrow[2][1], 'the two labels left on a narrow grid overlap');
    // The grid is the first thing in the notebook and sits above every sentence.
    const [g, l] = await Promise.all([n.locator('.noticed-grid').boundingBox(), n.locator('.noticed-list').boundingBox()]);
    assert(g.y < l.y && g.height < 140, `grid ${g.height}px high, above the sentences`);
    // The notebook is the first section of the details.
    assert.equal(await page.locator('.care-detail-view .care-body').evaluate((b) => b.firstElementChild.classList.contains('noticed')), true, 'Noticed is not first');
    await ctx.close();
  }

  // EARLY: three recorded days give a guess that says so.
  {
    const m = seed(); for (const k of Object.keys(m.days).slice(0, 10)) delete m.days[k];
    const { ctx, page } = await open(390, m);
    const n = await details(page);
    const first = await n.locator('.noticed-list li').first().innerText();
    assert.match(first, /^You usually arrive around \d\d:\d\d\.\s+\d+ of \d+ days · since \d+ [A-Z][a-z]{2} · early guess$/, `chip text: ${JSON.stringify(first)}`);
    await ctx.close();
  }

  // SAMPLE: labelled for as long as it shows, the same every time, and storage is byte-identical before, during and after.
  {
    const { ctx, page } = await open(390, seed());
    const n = await details(page);
    const before = await stored(page);
    const label = n.getByRole('status').filter({ hasText: 'SAMPLE OWNER · not your data' });
    assert.equal(await label.count(), 0, 'the sample label shows before the sample does');
    await n.getByRole('button', { name: 'See an example week' }).click();
    await label.waitFor();
    const read = () => n.locator('.noticed-list li').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    const a = await read();
    assert.equal(a.length, 5); assert.match(a[0], /^You usually arrive around 07:41\. 12 of 14 days · since 1 Dec$/);
    assert.equal(await stored(page), before, 'storage changed while the sample showed');
    await n.getByRole('button', { name: /^What Expo remembers/ }).click(); await label.waitFor();   // still labelled with the panel open
    await n.getByRole('button', { name: /^What Expo remembers/ }).click();
    await n.getByRole('button', { name: 'Back to my days' }).click();
    assert.equal(await label.count(), 0, 'the label stays after the sample is gone');
    assert.equal(await stored(page), before, 'storage changed after the sample');
    await n.getByRole('button', { name: 'See an example week' }).click(); await label.waitFor();
    assert.deepEqual(await read(), a, 'the sample differs between runs');
    await ctx.close();
  }

  // SAMPLE LABEL: sticky inside the sample only. Sweep the dialog's whole scroll range: the label is in view whenever any sample row or
  // sentence is, and never covers a control (every visible button is what is on top at its own centre).
  for (const [w, h] of [[320, 568], [390, 844], [768, 1024]]) {
    const { ctx, page } = await open(w, undefined, h);
    const n = await details(page);
    await n.getByRole('button', { name: 'See an example week' }).click();
    const label = n.getByRole('status').filter({ hasText: 'SAMPLE OWNER' });
    await label.waitFor();
    assert.equal(await label.evaluate((e) => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)'), true, 'the label is see-through');
    const dlg = page.locator('dialog[open][aria-label$="care details"]');
    const max = await dlg.evaluate((d) => d.scrollHeight - d.clientHeight);
    let seen = 0;
    for (let y = 0; y <= max + 8; y += 8) {
      const r = await dlg.evaluate((d, top) => {
        d.scrollTop = top;
        const db = d.getBoundingClientRect(), vis = (b) => b.bottom > db.top && b.top < db.bottom && b.right > db.left && b.left < db.right, lab = d.querySelector('.noticed-sample').getBoundingClientRect();
        const content = [...d.querySelectorAll('.noticed-row,.noticed-list li')].some((e) => vis(e.getBoundingClientRect()));
        const labelIn = lab.top >= db.top - 0.5 && lab.bottom <= db.bottom + 0.5;
        const covered = [...d.querySelectorAll('.noticed button')].filter((e) => { const b = e.getBoundingClientRect(); return b.top >= db.top && b.bottom <= db.bottom; }).filter((e) => { const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return t !== e && !e.contains(t); }).map((e) => e.textContent);
        return { content, labelIn, covered, top: d.scrollTop };
      }, y);
      if (r.content) { seen++; assert(r.labelIn, `${w}: sample content in view but the label is not (scrollTop ${r.top})`); }
      assert.deepEqual(r.covered, [], `${w}: the label covers ${r.covered} (scrollTop ${r.top})`);
    }
    assert(seen > 0, `${w}: the sweep never saw sample content`);
    if (w === 320) {
      // Tab through the section: no focused control sits under the label.
      await dlg.evaluate((d) => { d.scrollTop = 0; });
      await n.getByRole('button', { name: 'See an example week' }).focus().catch(() => {});
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Tab');
        const under = await page.evaluate(() => { const a = document.activeElement, q = document.querySelector('.noticed-sample'); if (!a || !q || !a.closest('.noticed')) return false; const b = a.getBoundingClientRect(), l = q.getBoundingClientRect(); return b.left < l.right && b.right > l.left && b.top < l.bottom && b.bottom > l.top; });
        assert.equal(under, false, 'a focused control is under the sample label');
      }
    }
    await ctx.close();
  }

  // UNREADABLE: say so, never write over it, and offer the way out.
  {
    const junk = '{"v":2,"future":true}';
    const { ctx, page } = await open(390, junk);
    await page.getByRole('button', { name: /^Pet / }).first().click().catch(() => {});
    const n = await details(page);
    await n.getByText('Expo\u2019s memory in this browser cannot be read, so nothing new is being learned.').waitFor();
    assert.equal(await stored(page), `${KEY}=${junk}`, 'an unreadable memory was written over');
    assert.equal(await n.locator('.noticed-grid').count(), 0);
    await n.getByRole('button', { name: 'Forget everything' }).click();
    await n.getByRole('button', { name: 'Keep it' }).click();
    await page.waitForFunction(() => document.activeElement?.textContent === 'Forget everything', null, { timeout: 3000 }).catch(() => assert.fail('after Keep it, focus did not return to Forget everything'));
    assert.equal(await stored(page), `${KEY}=${junk}`, 'Keep it removed the memory');
    await n.getByRole('button', { name: 'Forget everything' }).click();
    await n.getByRole('button', { name: 'Yes, forget' }).click();
    await page.waitForFunction((k) => localStorage.getItem(k) === null, KEY);
    await n.getByRole('status').filter({ hasText: 'Forgotten.' }).waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'status' && /^Forgotten\./.test(document.activeElement.textContent), null, { timeout: 3000 }).catch(() => assert.fail('focus did not move to the line that says it is forgotten'));
    await ctx.close();
  }

  // FORGET from a readable memory, in Thai; and the paragraph says what it keeps.
  {
    const { ctx, page } = await open(390, seed());
    const n = await details(page);
    await n.getByRole('button', { name: /^What Expo remembers/ }).click();
    await n.locator('p[lang="en"]').filter({ hasText: 'I keep a note of when you visit' }).waitFor();
    await n.getByRole('button', { name: 'ไทย' }).click();
    const th = n.locator('p[lang="th"]'); await th.waitFor();
    assert.match(await th.textContent(), /^ผมจดบันทึก/);
    assert.equal(await th.evaluate((e) => getComputedStyle(e).letterSpacing === 'normal' && parseFloat(getComputedStyle(e).lineHeight) / parseFloat(getComputedStyle(e).fontSize) >= 1.5), true, 'Thai needs line-height 1.5 and no tracking');
    await n.getByRole('button', { name: 'ลืมทุกอย่าง' }).click();
    await n.getByRole('button', { name: 'เก็บไว้' }).click();
    assert((await stored(page)).startsWith(`${KEY}=`), 'เก็บไว้ removed the memory');
    await n.getByRole('button', { name: 'ลืมทุกอย่าง' }).click();
    await n.getByRole('button', { name: 'ลืมเลย' }).click();
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'status', null, { timeout: 3000 }).catch(() => assert.fail('focus did not move to the Thai forgotten line'));
    await page.waitForFunction((k) => localStorage.getItem(k) === null, KEY);
    assert.equal(await stored(page), '', 'a tdc_rhythm key is left after Forget');
    await ctx.close();
  }

  // KEYBOARD: every new control is reached by Tab, works from the keyboard, and Escape leaves with focus back where it started.
  {
    const { ctx, page } = await open(390, seed());
    const opener = page.getByRole('button', { name: 'History and care details' });
    await opener.focus(); await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: 'Noticed' }).waitFor();
    const reached = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      reached.push(await page.evaluate(() => document.activeElement?.textContent?.trim()));
    }
    assert(reached.includes('See an example week') && reached.some((t) => /^What Expo remembers/.test(t)), `Tab did not reach the notebook controls: ${reached}`);
    const n = page.locator('.noticed');
    await n.getByRole('button', { name: 'See an example week' }).focus(); await page.keyboard.press('Space');
    await n.getByRole('status').filter({ hasText: 'SAMPLE OWNER' }).waitFor();
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter');          // What Expo remembers
    await n.locator('.noticed-remembers').waitFor();
    for (let i = 0; i < 2; i++) await page.keyboard.press('Tab');                   // ไทย, Forget everything
    await page.keyboard.press('Enter');
    const keep = n.getByRole('button', { name: 'Keep it' });
    assert.equal(await keep.evaluate((e) => e === document.activeElement), true, 'the question does not start on the safe answer');
    await page.keyboard.press('Enter');
    assert((await stored(page)).startsWith(`${KEY}=`), 'the keyboard answer Keep it removed the memory');
    await page.waitForFunction(() => document.activeElement?.textContent === 'Forget everything', null, { timeout: 3000 }).catch(() => assert.fail('the keyboard lost its place after Keep it'));
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.care-details-dialog[open]'));
    assert.equal(await opener.evaluate((e) => e === document.activeElement), true, 'focus did not return to the opener');
    await ctx.close();
  }

  // HOME: `Noticed ›` appears only once there is something to say, opens the notebook, and the stage does not move.
  for (const width of [320, 390]) {
    const none = await open(width), some = await open(width, seed());
    const box = (p) => p.locator('.region-stage').boundingBox();
    assert.equal(await none.page.getByRole('button', { name: 'Noticed ›' }).count(), 0, `${width}: the entry shows with nothing to say`);
    const entry = some.page.getByRole('button', { name: 'Noticed ›' });
    await entry.waitFor();
    const [a, b] = [await box(none.page), await box(some.page)];
    for (const k of ['x', 'y', 'width', 'height']) assert(Math.abs(a[k] - b[k]) <= 1, `${width}: the stage moved ${k} ${a[k]} -> ${b[k]}`);
    // The control is 32px tall to a finger while the row and the stage stay put: hit-test 1px outside its drawn 28px, top and bottom.
    const eb = await entry.boundingBox();
    for (const y of [eb.y - 1, eb.y + eb.height + 1]) assert.equal(await some.page.evaluate(([x, yy]) => document.elementFromPoint(x, yy)?.textContent, [eb.x + eb.width / 2, y]), 'Noticed ›', `${width}: no hit area at y=${y}`);
    assert(Math.abs(eb.height - 28) <= 1, `${width}: the control changed height (${eb.height})`);
    await entry.click();
    await some.page.getByRole('heading', { name: 'Noticed' }).waitFor();
    assert.equal(await some.page.locator('dialog[open]').count() >= 1, true);
    await none.ctx.close(); await some.ctx.close();
  }

  assert.deepEqual(errors, []);
  await browser.close();
  console.log('what the dog noticed: pass');
})().catch((e) => { console.error(e); process.exit(1); });
