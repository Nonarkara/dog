// Follow my hours, the rhythm greetings and the matching character: seeded memories, a fixed clock, one browser per case.
// A night owl moves the bedtime once an owner-day; a hand-set hour is never overridden; thin or unreadable memory changes nothing;
// a greeting is said once; the character shows in the notebook and the details line; and no request carries the memory.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = process.env.DOG_URL || 'http://127.0.0.1:4190/?mode=play';
const base = new URL(url).origin;
const KEY = 'tdc_rhythm_v1', SAVE = 'canine_os_save_v3';
const NOW = new Date(2026, 10, 4, 12); // Wed 4 Nov 2026, noon; owner-day 2026-11-04
const LEAK = /tdc_rhythm|"lastSaid"|"sec":\[|"opens"/;
const keyOf = (back) => { const t = new Date(2026, 10, 4 - back, 12); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
// `count` finished days, 09:00 to 00:00 with the evenings busy: a night owl who arrives at 09:00. Wake 08:30, bed 00:30.
const seed = (count, extra = {}, last = 1440) => {
  const days = {};
  for (let i = 1; i <= count; i++) { const sec = Array(24).fill(0); sec[9] = 100; sec[21] = 600; sec[22] = 600; days[keyOf(i)] = { sec, first: 540, last, opens: 2 }; }
  return { v: 1, since: new Date(2026, 9, 1).getTime(), days, ...extra };
};
const NOTE = 'Your hours: up 08:30, bed 00:30.', OFF = { 'expo-2021': false };

(async () => {
  const browser = await chromium.launch(process.env.DOG_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' });
  const errors = [], seen = [];
  const open = async (memory, { width = 390, height = 844 } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    // Seeded once: a reload must not put the seed back over what the app has written since.
    if (memory !== undefined) await ctx.addInitScript(([k, v]) => { if (localStorage.getItem(k) === null && !sessionStorage.getItem('__seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); } }, [KEY, typeof memory === 'string' ? memory : JSON.stringify(memory)]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => { if (r.url().startsWith('http')) seen.push({ url: r.url(), body: r.postData() || '' }); });
    await page.clock.setFixedTime(NOW);
    await page.goto(url);
    await page.getByRole('button', { name: 'History and care details' }).waitFor();
    return { ctx, page };
  };
  const game = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).pets['expo-2021'].game ?? {}, SAVE);
  const mem = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const bedPanel = async (page) => { await page.getByRole('button', { name: /Bedtime and wake options for/i }).click(); return page.locator('.care-extras--bed'); };
  const settle = (page) => page.waitForTimeout(1200);

  // A NIGHT OWL: the first visit of the owner-day moves the hours and says so once; the second visit the same day does not.
  {
    const { ctx, page } = await open(seed(14));
    await page.getByText(NOTE, { exact: true }).waitFor();
    const g = await game(page); assert.equal(g.wakeMinute, 510); assert.equal(g.bedMinute, 1470);
    const m = await mem(page); assert.equal(m.follow['expo-2021'], true, 'following was not stored for this dog');
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await settle(page);
    assert.equal(await page.getByText(NOTE, { exact: true }).count(), 0, 'the note came again on the same owner-day');
    const panel = await bedPanel(page);
    const box = panel.getByRole('checkbox', { name: /Follow my hours/ });
    assert.equal(await box.isChecked(), true); assert.equal(await box.isDisabled(), false);
    await panel.getByText(/^Awake 08:30, asleep 00:30 · 14\s+of\s+14\s+days$/).waitFor();
    assert.equal(await panel.locator('select[aria-label="Bedtime"]').inputValue(), '1470');

    // A hand-set bedtime turns following off, and it stays off after a reload.
    await panel.locator('select[aria-label="Bedtime"]').selectOption('1380');
    await page.waitForFunction(([k]) => JSON.parse(localStorage.getItem(k)).follow['expo-2021'] === false, [KEY]);
    assert.equal(await box.isChecked(), false);
    assert.equal((await game(page)).bedMinute, 1380);
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await settle(page);
    const again = await bedPanel(page);
    assert.equal(await again.getByRole('checkbox', { name: /Follow my hours/ }).isChecked(), false, 'following came back after a reload');
    assert.equal((await game(page)).bedMinute, 1380); assert.equal((await mem(page)).follow['expo-2021'], false);
    assert.equal(await again.getByText(/^Awake \d\d:\d\d, asleep/).count(), 0, 'the hours line shows while following is off');

    // Ticking it applies at once and says the same note; unticking leaves the hours where they are.
    await again.getByRole('checkbox', { name: /Follow my hours/ }).check();
    await page.getByText(NOTE, { exact: true }).waitFor();
    assert.equal((await game(page)).bedMinute, 1470); assert.equal((await mem(page)).follow['expo-2021'], true);
    // A second visit the same day finds the dog already on its hours and says nothing.
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await settle(page);
    assert.equal((await game(page)).bedMinute, 1470);
    assert.equal(await page.getByText(NOTE, { exact: true }).count(), 0, 'the note came again with nothing to change');
    const last = await bedPanel(page);
    await last.getByRole('checkbox', { name: /Follow my hours/ }).uncheck();
    await page.waitForFunction(([k]) => JSON.parse(localStorage.getItem(k)).follow['expo-2021'] === false, [KEY]);
    assert.equal((await game(page)).bedMinute, 1470);
    // The ticked box shows a tick, and its line keeps "14 of 14 days" together.
    await last.getByRole('checkbox', { name: /Follow my hours/ }).check();
    await last.getByText(/^Awake 08:30, asleep 00:30/).waitFor();
    assert.equal(await last.locator('.follow-hours>input:checked+.follow-box').evaluate((e) => getComputedStyle(e, '::after').content !== 'none'), true, 'a ticked box draws no tick');
    assert.match(await last.locator('.follow-hours-line').innerText(), /14\u00a0of\u00a014\u00a0days$/);
    await ctx.close();
  }

  // HOURS OF THEIR OWN: an owner who chose their own bedtime is never overridden; the box is offered, unticked.
  {
    const { ctx, page } = await open(undefined);
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k) || 'null')?.pets?.['expo-2021'], SAVE);
    await page.evaluate(([s, k, v]) => { const x = JSON.parse(localStorage.getItem(s)); x.pets['expo-2021'].game = { ...(x.pets['expo-2021'].game || {}), bedMinute: 1260 }; localStorage.setItem(s, JSON.stringify(x)); localStorage.setItem(k, JSON.stringify(v)); }, [SAVE, KEY, seed(14)]);
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await settle(page);
    assert.equal((await game(page)).bedMinute, 1260, 'the owner\u2019s own bedtime was overridden');
    assert.equal(await page.getByText(NOTE, { exact: true }).count(), 0);
    assert.equal((await mem(page)).follow, undefined, 'following was stored for an owner with their own hours');
    const panel = await bedPanel(page), box = panel.getByRole('checkbox', { name: 'Follow my hours' });
    assert.equal(await box.isChecked(), false); assert.equal(await box.isDisabled(), false);
    await box.check(); await page.getByText(NOTE, { exact: true }).waitFor();
    assert.equal((await game(page)).bedMinute, 1470);
    await ctx.close();
  }

  // TOO FEW DAYS: disabled, says how many, changes nothing.
  {
    const { ctx, page } = await open(seed(6)); await settle(page);
    assert.ok([undefined, 1320].includes((await game(page)).bedMinute), 'six days moved the hours');
    const panel = await bedPanel(page), box = panel.getByRole('checkbox', { name: /^Follow my hours · needs 7\s+days \(now\s+6\)$/ });
    assert.match(await panel.locator('.follow-hours>span').last().innerText(), /needs 7\u00a0days \(now\u00a06\)$/, 'the count can wrap away from its words');
    await box.waitFor(); assert.equal(await box.isDisabled(), true); assert.equal(await box.isChecked(), false);
    assert.equal((await mem(page)).follow, undefined);
    await ctx.close();
  }

  // THE NOTE FITS ON A PHONE: whole sentence, both times, no ellipsis.
  for (const w of [320, 390]) {
    const { ctx, page } = await open(seed(14), { width: w });
    const p = page.locator('.bar--note[role=status] p', { hasText: 'Your hours' });
    await p.waitFor();
    assert.equal(await p.innerText(), NOTE);
    const fit = await p.evaluate((e) => [e.scrollWidth, e.clientWidth]);
    assert(fit[0] <= fit[1], `${w}: the note is cut off (${fit[0]} > ${fit[1]})`);
    await ctx.close();
  }

  // TWO DOGS: one flag per dog. Dog A at default hours follows; dog B's own hours are untouched and its box is unticked; ticking B leaves A alone.
  {
    const { ctx, page } = await open(seed(14));
    await page.getByText(NOTE, { exact: true }).waitFor();                      // Expo (A) followed
    await page.locator('[aria-controls="dog-switcher"]').click();
    await page.locator('.dog-chooser').getByRole('option', { name: /Mali/ }).first().click();
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).pets['mali-2022'], SAVE);
    await page.evaluate((s) => { const x = JSON.parse(localStorage.getItem(s)); x.pets['mali-2022'].game = { ...(x.pets['mali-2022'].game || {}), bedMinute: 1260, wakeMinute: 420 }; localStorage.setItem(s, JSON.stringify(x)); }, SAVE);
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await settle(page);   // the next visit, Mali active
    const both = () => page.evaluate((s) => { const p = JSON.parse(localStorage.getItem(s)).pets; return [p['expo-2021'].game, p['mali-2022'].game]; }, SAVE);
    let [a, b] = await both();
    assert.equal(a.bedMinute, 1470); assert.equal(b.bedMinute, 1260, 'dog B\u2019s own bedtime was rewritten'); assert.equal(b.wakeMinute, 420);
    assert.equal(await page.getByText(NOTE, { exact: true }).count(), 0);
    const f = (await mem(page)).follow; assert.equal(f['expo-2021'], true); assert.equal(f['mali-2022'], undefined);
    const panel = await bedPanel(page), box = panel.getByRole('checkbox', { name: 'Follow my hours' });
    assert.equal(await box.isChecked(), false, 'dog B shows a box ticked for dog A');
    await box.check(); await page.getByText(NOTE, { exact: true }).waitFor();
    [a, b] = await both();
    assert.equal(b.bedMinute, 1470); assert.equal(a.bedMinute, 1470); assert.equal((await mem(page)).follow['mali-2022'], true);
    await ctx.close();
  }

  // A SAVE THAT FAILS says nothing: no note, hours unchanged. The save error covers the note bar while it shows, so one good save is made
  // afterwards (a hand-set bedtime) to clear it; a note spoken over the error would surface then.
  {
    const { ctx, page } = await open(seed(14, { follow: OFF })); await settle(page);
    const panel = await bedPanel(page), box = panel.getByRole('checkbox', { name: 'Follow my hours' });
    await page.evaluate((s) => { const set = Storage.prototype.setItem; let failed = false; Storage.prototype.setItem = function (k, v) { if (k === s && !failed) { failed = true; throw new Error('quota'); } return set.call(this, k, v); }; }, SAVE);
    const before = (await game(page)).bedMinute;
    await box.check(); await page.waitForTimeout(1000);
    assert.equal((await game(page)).bedMinute, before, 'hours changed although the save failed');
    await panel.locator('select[aria-label="Bedtime"]').selectOption('1350');
    await page.waitForFunction((s) => JSON.parse(localStorage.getItem(s)).pets['expo-2021'].game.bedMinute === 1350, SAVE);
    await page.waitForTimeout(500);
    assert.equal(await page.getByText(NOTE, { exact: true }).count(), 0, 'a note claimed hours that were not saved');
    await ctx.close();
  }

  // UNREADABLE: no control, nothing changes, the memory is never written over.
  {
    const junk = '{"v":2,"future":true}';
    const { ctx, page } = await open(junk); await settle(page);
    const panel = await bedPanel(page);
    assert.equal(await panel.getByRole('checkbox').count(), 0, 'a control is shown with no memory behind it');
    assert.equal(await panel.getByText(/Follow my hours/).count(), 0);
    assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), junk, 'an unreadable memory was written over');
    assert.ok([undefined, 1320].includes((await game(page)).bedMinute), 'an unreadable memory moved the hours');
    await ctx.close();
  }

  // GREETING: after a short absence, once; the same day again says the plain words. (Following is off so no note competes.)
  {
    const m = seed(14, { follow: OFF });
    const { ctx, page } = await open(m);
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k) || 'null')?.pets?.['expo-2021'], SAVE);
    // The owner left at 00:00 and comes back at noon on a fresh page; today has no visit in the memory yet. `keep`: today's earlier visit stays.
    const away = (keep = false) => page.evaluate(([s, k, t, keep]) => { const x = JSON.parse(localStorage.getItem(s)); x.pets['expo-2021'].updatedAt = t; localStorage.setItem(s, JSON.stringify(x)); if (!keep) { const m = JSON.parse(localStorage.getItem(k)); delete m.days['2026-11-04']; localStorage.setItem(k, JSON.stringify(m)); } }, [SAVE, KEY, NOW.getTime() - 12 * 3_600_000, keep]);
    await away(); await page.reload();
    const hello = page.locator('.return-greeting');
    await hello.waitFor();
    assert.match(await hello.innerText(), /^Expo did not expect you at 12:00\. You are usually here around 09:00\./);
    assert.equal((await mem(page)).lastSaid['not-expected'], '2026-11-04');
    await away(); await page.reload(); await hello.waitFor();
    assert.match(await hello.innerText(), /^Expo missed you\./, 'the greeting came twice on one owner-day');
    // A return later the same day (today already has a visit) gets the plain words, never a rhythm greeting.
    await away(true); await page.reload(); await hello.waitFor();
    assert.match(await hello.innerText(), /^Expo missed you\./, 'a second visit of the day got a rhythm greeting');
    await ctx.close();
  }

  // THE CHARACTER, in the notebook: 20 days of a night owl.
  {
    const { ctx, page } = await open(seed(20, { follow: OFF }));
    await page.getByRole('button', { name: 'History and care details' }).click();
    const line = page.locator('.noticed li[data-chrono]');
    await line.waitFor();
    assert.match((await line.innerText()).replace(/\s+/g, ' '), /^Night owl: wide awake when the house is quiet\. 20 of 20 days · since 15 Oct$/);
    await page.getByRole('button', { name: 'See an example week' }).click();
    assert.equal(await page.locator('.noticed li[data-chrono]').count(), 0, 'the sample shows a character it does not qualify for');
    await ctx.close();
  }

  // THE CHARACTER, in the details line of an owned dog: label appended to the existing line.
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => { if (r.url().startsWith('http')) seen.push({ url: r.url(), body: r.postData() || '' }); });
    await page.clock.install({ time: NOW });
    await page.goto(new URL('/', base).href);
    await page.getByRole('button', { name: /^Own a dog/ }).click();
    await page.getByRole('textbox', { name: "Your dog's name" }).fill('Mochi');
    await page.getByRole('button', { name: /^Bring Mochi home/ }).click();
    await page.getByLabel('Care controls').getByRole('button', { name: /^Pet / }).waitFor();
    await page.evaluate(([k, v]) => {
      localStorage.setItem(k, JSON.stringify(v));
      for (const [key, raw] of Object.entries(localStorage)) { try { const x = JSON.parse(raw); if (x && x.pets) { for (const id of Object.keys(x.pets)) x.pets[id].character = { name: 'Playful', at: 1 }; localStorage.setItem(key, JSON.stringify(x)); } } catch { /* not a save */ } }
    }, ['tdc_rhythm_v1_owned_v1', seed(20, { follow: OFF })]);
    await page.reload();
    await page.getByRole('button', { name: 'History and care details' }).click();
    const diary = page.locator('.owned-diary p').first();
    await diary.waitFor();
    assert.match(await diary.innerText(), /· Night owl · your Mochi$/, `details line: ${await diary.innerText()}`);
    await ctx.close();
  }

  for (const r of seen) assert(!LEAK.test(r.url) && !LEAK.test(r.body), `memory leaked to ${r.url}`);
  assert.deepEqual(errors, [], `page errors: ${errors.join(' | ')}`);
  await browser.close();
  console.log('PASS follow my hours, greetings and the matching character');
})().catch((e) => { console.error(e); process.exit(1); });
