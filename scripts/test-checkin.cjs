// One question a day, and the real dog's day: seeded memories, a fixed clock, one browser per case.
// The question shows only in the idle slot (never over a need, a call, a wish or sleep), only after 3 recorded days, once an owner-day;
// one tap stores the answer, the dog replies once and nothing is paid; the switch in the notebook stops it; the Coach row logs, undoes and
// counts; the stage and the care panel do not move; an unreadable memory is never written over; and no request carries the memory.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const url = process.env.DOG_URL || 'http://127.0.0.1:4190/?mode=play';
const KEY = 'tdc_rhythm_v1', SAVE = 'canine_os_save_v3', PET = 'expo-2021';
const D = (h, m = 0) => new Date(2026, 10, 4, h, m); // Wed 4 Nov 2026
const LEAK = /tdc_rhythm|"lastSaid"|"sec":\[|"opens"|"ask":|"real":\{/;
const keyOf = (back) => { const t = new Date(2026, 10, 4 - back, 12); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const seed = (count, extra = {}, mk = () => ({})) => {
  const days = {};
  for (let i = 1; i <= count; i++) { const sec = Array(24).fill(0); sec[9] = 100; sec[21] = 600; days[keyOf(i)] = { sec, first: 540, last: 1300, opens: 2, ...mk(i) }; }
  return { v: 1, since: new Date(2026, 9, 1).getTime(), days, ...extra };
};
const shots = process.env.DOG_SHOTS ? process.env.DOG_SHOTS : null;
if (shots) fs.mkdirSync(shots, { recursive: true });

(async () => {
  const browser = await chromium.launch(process.env.DOG_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' });
  const errors = [], seen = [];
  // `wish: true` marks today's wish done, so the care panel is idle; `patch` edits the pet before the page starts.
  const open = async (memory, { width = 390, height = 844, time = D(13), wish = true, patch } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    if (memory !== undefined) await ctx.addInitScript(([k, v]) => { if (localStorage.getItem(k) === null && !sessionStorage.getItem('__seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('__seeded', '1'); } }, [KEY, typeof memory === 'string' ? memory : JSON.stringify(memory)]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => { if (r.url().startsWith('http')) seen.push({ url: r.url(), body: r.postData() || '' }); });
    await page.clock.setFixedTime(time);
    await page.goto(url);
    await page.getByRole('button', { name: 'History and care details' }).waitFor();
    await page.waitForFunction((s) => JSON.parse(localStorage.getItem(s) || 'null')?.pets?.['expo-2021'], SAVE);
    await page.evaluate(([s, t, wish, patch]) => {
      const x = JSON.parse(localStorage.getItem(s)), p = x.pets['expo-2021'], d = new Date(t);
      if (wish) p.wish = { day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, kind: 'cups', done: true };
      if (patch) Object.assign(p, patch);
      localStorage.setItem(s, JSON.stringify(x));
    }, [SAVE, time.getTime(), wish, patch || null]);
    await page.reload();
    await page.getByRole('button', { name: 'History and care details' }).waitFor();
    await page.waitForTimeout(900);
    return { ctx, page };
  };
  const mem = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const pet = (page) => page.evaluate(([s, id]) => JSON.parse(localStorage.getItem(s)).pets[id], [SAVE, PET]);
  const ask = (page) => page.locator('.care-ask');
  const shot = (page, name) => shots ? page.screenshot({ path: `${shots}/${name}.png` }) : null;
  const today = '2026-11-04';

  // THE THREE QUESTIONS, by the clock, at the five widths; answers are 32 px buttons in the Now row.
  for (const w of [320, 390, 768, 1024, 1440]) {
    for (const [time, text, labels, tag] of [[D(9), 'Slept well?', ['Yes', 'So-so', 'No'], 'sleep'], [D(13), 'Been outside today?', ['Yes', 'Not yet'], 'out'], [D(18), 'How is the day?', ['Good', 'Okay', 'Hard'], 'mood']]) {
      if (w !== 390 && tag !== 'mood' && !(w === 320 && tag === 'out')) continue;
      const { ctx, page } = await open(seed(5), { width: w, time });
      await ask(page).waitFor();
      assert.equal(await ask(page).locator('p').innerText(), text, `${w} ${tag}`);
      assert.deepEqual(await ask(page).locator('button').allInnerTexts(), labels);
      for (const b of await ask(page).locator('button').all()) { const bb = await b.boundingBox(); assert(bb.height >= 31.5 && bb.height <= 34, `${w} ${tag}: a button is ${bb.height}px tall`); }
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert(wide <= 0, `${w}: the page scrolls sideways by ${wide}`);
      const fit = await ask(page).evaluate((e) => { const r = e.getBoundingClientRect(); return [...e.children].every((c) => { const b = c.getBoundingClientRect(); return b.left >= r.left - 0.5 && b.right <= r.right + 0.5; }); });
      assert(fit, `${w} ${tag}: the row overflows its panel`);
      await shot(page, `question-${tag}-${w}`);
      await ctx.close();
    }
  }

  // NEVER OVER A WISH, A NEED, A CALL OR SLEEP.
  {
    const pending = await open(seed(5), { wish: false });
    assert.equal(await ask(pending.page).count(), 0, 'the question showed while a wish was pending'); await pending.ctx.close();
    const hungry = await open(seed(5), { patch: { needs: { hunger: 10, energy: 80, hygiene: 80, happiness: 80 } } });
    const hp = await pet(hungry.page); assert(hp.needs.hunger < 40, 'the dog is not hungry in this test');
    assert.equal(await ask(hungry.page).count(), 0, 'the question showed over a hunger need'); await hungry.ctx.close();
    const call = await open(seed(5), { patch: { call: { reason: 'lonely', since: D(13).getTime() - 1000 } } });
    assert.equal(await ask(call.page).count(), 0, 'the question showed over a call'); await call.ctx.close();
    const asleep = await open(seed(5), { patch: { sleep: { asleep: true, fellAsleepAt: D(13).getTime() - 60_000 } } });
    assert.equal(await ask(asleep.page).count(), 0, 'the question showed while the dog slept'); await asleep.ctx.close();
    // A need that appears while the question is up takes the slot back at once.
    const { ctx, page } = await open(seed(5));
    await ask(page).waitFor();
    await page.evaluate(([s]) => { const x = JSON.parse(localStorage.getItem(s)); x.pets['expo-2021'].call = { reason: 'lonely', since: Date.now() }; localStorage.setItem(s, JSON.stringify(x)); }, [SAVE]);
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await page.waitForTimeout(600);
    assert.equal(await ask(page).count(), 0); await ctx.close();
  }

  // THE DOG LISTENS FIRST: a memory with 2 recorded days (one finished, plus today) asks nothing; 3 days ask.
  {
    const few = await open(seed(1)); assert.equal(await ask(few.page).count(), 0, 'asked with fewer than 3 recorded days'); await few.ctx.close();
    const enough = await open(seed(2)); await ask(enough.page).waitFor(); await enough.ctx.close();
  }

  // ONE TAP: stored, the dog answers once, nothing is paid, and it does not come back that day.
  {
    const { ctx, page } = await open(seed(5));
    const before = await pet(page), note = page.locator('.bar--note[role=status] p', { hasText: 'Expo wags.' });
    await ask(page).getByRole('button', { name: 'Yes', exact: true }).click();
    await note.waitFor();
    assert.equal(await ask(page).count(), 0, 'the question stayed after an answer');
    const m = await mem(page); assert.deepEqual(m.days[today].ask, { out: 1 });
    const after = await pet(page);
    assert.equal(after.trust, before.trust, 'an answer paid trust'); assert.equal(after.game?.coins, before.game?.coins, 'an answer paid coins');
    assert.equal(JSON.stringify(after.careLog), JSON.stringify(before.careLog), 'an answer changed the care log');
    await shot(page, 'reply-wags-390');
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await page.waitForTimeout(900);
    assert.equal(await ask(page).count(), 0, 'the question came back after a reload the same day');
    assert.equal(await page.getByText('Expo wags.', { exact: true }).count(), 0, 'the reply came again');
    await ctx.close();
  }
  // The three replies.
  for (const [time, label, value, key, reply] of [[D(9), 'So-so', 1, 'sleep', 'Expo leans on you.'], [D(9), 'No', 0, 'sleep', 'Expo stays close.'], [D(13), 'Not yet', 0, 'out', 'Expo leans on you.'], [D(18), 'Good', 2, 'mood', 'Expo wags.'], [D(18), 'Okay', 1, 'mood', 'Expo leans on you.'], [D(18), 'Hard', 0, 'mood', 'Expo stays close.']]) {
    const { ctx, page } = await open(seed(5), { time });
    await ask(page).getByRole('button', { name: label, exact: true }).click();
    await page.getByText(reply, { exact: true }).first().waitFor();
    assert.equal((await mem(page)).days[today].ask[key], value);
    await ctx.close();
  }
  // 00:30 asks how the day is, and the answer lands on the owner-day before.
  {
    const { ctx, page } = await open(seed(5), { time: new Date(2026, 10, 5, 0, 30) });
    await ask(page).waitFor(); assert.equal(await ask(page).locator('p').innerText(), 'How is the day?');
    await ask(page).getByRole('button', { name: 'Okay', exact: true }).click();
    await page.getByText('Expo leans on you.', { exact: true }).first().waitFor();
    const m = await mem(page); assert.deepEqual(m.days[today].ask, { mood: 1 }); assert.equal(m.days['2026-11-05'], undefined);
    await ctx.close();
  }

  // THE SWITCH in the notebook: on by default, off stops the question (also after a reload), on brings it back.
  {
    const { ctx, page } = await open(seed(5));
    await ask(page).waitFor();
    await page.getByRole('button', { name: 'History and care details' }).click();
    const box = page.locator('.noticed').getByRole('checkbox', { name: 'Ask me one question a day' });
    await box.waitFor(); assert.equal(await box.isChecked(), true); assert.equal(await box.isDisabled(), false);
    assert.equal(await box.evaluate((e) => e.getBoundingClientRect().height), 32);
    await box.uncheck();
    await page.waitForFunction(([k]) => JSON.parse(localStorage.getItem(k)).asks === false, [KEY]);
    assert.equal(await box.isChecked(), false);
    await shot(page, 'noticed-checkbox-off-390');
    await page.keyboard.press('Escape');
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await page.waitForTimeout(900);
    assert.equal(await ask(page).count(), 0, 'the question came back with the switch off');
    await page.getByRole('button', { name: 'History and care details' }).click();
    const again = page.locator('.noticed').getByRole('checkbox', { name: 'Ask me one question a day' });
    assert.equal(await again.isChecked(), false);
    await again.check();
    await page.waitForFunction(([k]) => JSON.parse(localStorage.getItem(k)).asks === true, [KEY]);
    // Keyboard: focus reaches the box, and it shows a ring.
    await again.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');   // reached by key, so the ring is a focus-visible one
    assert.equal(await page.locator('.noticed-asks>input:focus-visible+.follow-box').count(), 1);
    assert.notEqual(await again.evaluate((e) => getComputedStyle(e.nextElementSibling).outlineStyle), 'none', 'the switch shows no focus ring');
    await page.keyboard.press('Space'); await page.waitForFunction(([k]) => JSON.parse(localStorage.getItem(k)).asks === false, [KEY]);
    assert.equal(await page.locator('.noticed-asks>input:checked+.follow-box').count(), 0);
    await ctx.close();
  }
  // The switch is not offered over a memory that cannot be read, and the memory is never written over.
  {
    const junk = '{"v":2,"future":true}';
    const { ctx, page } = await open(junk);
    assert.equal(await ask(page).count(), 0, 'a question over an unreadable memory');
    await page.getByRole('button', { name: 'History and care details' }).click();
    assert.equal(await page.locator('.noticed').getByRole('checkbox').count(), 0, 'a switch with no memory behind it');
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Coach', exact: true }).click();
    await page.getByRole('button', { name: 'REAL LOG', exact: true }).click();
    assert.equal(await page.getByText(/^Today with the real/).count(), 0, 'the real-dog row shows with no memory behind it');
    assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), junk, 'an unreadable memory was written over');
    await ctx.close();
  }

  // THE REAL DOG'S DAY, in the Coach's REAL LOG.
  {
    const { ctx, page } = await open(seed(5));
    await page.getByRole('tab', { name: 'Coach', exact: true }).click();
    assert.equal(await page.getByText(/^Today with the real/).count(), 0, 'the row shows outside REAL LOG');
    await page.getByRole('button', { name: 'REAL LOG', exact: true }).click();
    const row = page.locator('.coach-realday');
    await row.getByText('Today with the real Expo:').waitFor();
    assert.deepEqual(await row.locator('button').allInnerTexts(), ['Walk', 'Meal', 'Training']);
    await shot(page, 'coach-row-idle-390');
    const walk = row.locator('button').nth(0), meal = row.locator('button').nth(1), train = row.locator('button').nth(2);
    await walk.click();
    assert.equal(await walk.innerText(), 'Undo');
    assert.deepEqual((await mem(page)).days[today].real.walk, [13 * 60]);
    await shot(page, 'coach-row-undo-390');
    await walk.click();                                                                    // Undo removes exactly that entry
    assert.equal(await walk.innerText(), 'Walk'); assert.equal((await mem(page)).days[today].real, undefined);
    await walk.click(); await meal.click();                                                // a second kind: the first one stops being Undo
    assert.equal(await walk.innerText(), 'Walk · 1'); assert.equal(await meal.innerText(), 'Undo');
    await meal.click();                                                                    // Undo meal
    assert.deepEqual(Object.keys((await mem(page)).days[today].real), ['walk']);
    await walk.waitFor();
    // After 10 seconds the Undo reads the kind again, with today's count.
    await meal.click(); assert.equal(await meal.innerText(), 'Undo');
    await page.waitForTimeout(10_400);
    assert.equal(await meal.innerText(), 'Meal · 1'); assert.equal((await mem(page)).days[today].real.meal.length, 1);
    await shot(page, 'coach-row-counts-390');
    // Six a kind a day: the button stops there and nothing past six is stored.
    for (let i = 0; i < 5; i++) { await walk.click(); await train.click(); await train.click(); }
    const six = (await mem(page)).days[today].real.walk; assert.equal(six.length, 6, `walk entries: ${six.length}`);
    assert.equal(await walk.isDisabled(), true); assert.equal(await walk.innerText(), 'Walk · 6');
    await walk.click({ force: true }).catch(() => {});
    assert.equal((await mem(page)).days[today].real.walk.length, 6, 'a seventh walk was stored');
    // Keyboard: Tab reaches each control and shows a ring.
    await meal.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); assert.notEqual(await meal.evaluate((e) => getComputedStyle(e).outlineStyle), 'none', 'no focus ring on the row');
    await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    await ctx.close();
  }
  // A real, performed training rep logs `train` once in 30 minutes; a rehearsal does not.
  {
    const { ctx, page } = await open(seed(5));
    await page.getByRole('tab', { name: 'Coach', exact: true }).click();
    await page.getByRole('button', { name: 'REAL LOG', exact: true }).click();
    const input = page.locator('#coach-manual-delay'), log = page.getByRole('button', { name: 'Log', exact: true });
    await page.getByRole('button', { name: 'REHEARSAL', exact: true }).click();
    await input.fill('500'); await log.click(); await page.waitForTimeout(400);
    assert.equal((await mem(page)).days[today].real?.train, undefined, 'a rehearsal logged a real training');
    await page.getByRole('button', { name: 'REAL', exact: true }).click();
    await page.getByRole('button', { name: 'Next rep' }).click().catch(() => {});
    await input.fill('500'); await log.click();
    await page.waitForFunction(([k]) => JSON.parse(localStorage.getItem(k)).days['2026-11-04'].real?.train?.length === 1, [KEY]);
    await page.getByRole('button', { name: 'Next rep' }).click().catch(() => {});
    await input.fill('600'); await log.click(); await page.waitForTimeout(500);
    assert.equal((await mem(page)).days[today].real.train.length, 1, 'a second rep inside 30 minutes logged another training');
    await ctx.close();
  }

  // THE NOTEBOOK: the answers finding and the real-dog finding, inside the five; and the sample shows one of each.
  {
    const m = seed(13, {}, (i) => ({ ...(i % 3 === 0 ? { ask: { sleep: i % 2 ? 2 : 1 } } : {}), ...(i % 4 === 0 ? { real: { walk: [500 + i] } } : {}) }));
    const { ctx, page } = await open(m);
    await page.getByRole('button', { name: 'History and care details' }).click();
    const n = page.locator('.noticed');
    const text = await n.locator('.noticed-list li').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    assert.equal(text.length, 5, `five sentences: ${text}`);
    assert(text.some((t) => /^You slept well on \d of 4 days I asked\. 4 days asked · since 22 Oct$/.test(t)), text.join(' | '));
    assert(text.some((t) => /^The first real walk of the day is usually around 08:\d\d\. 3 days logged · since 22 Oct$/.test(t)), text.join(' | '));
    assert(text.every((t) => !/early guess/.test(t) || !/days (asked|logged)/.test(t)));
    await shot(page, 'noticed-findings-390');
    await n.getByRole('button', { name: 'See an example week' }).click();
    const s = await n.locator('.noticed-list li').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
    assert(s.some((t) => /^You slept well on 4 of 7 days I asked\. 7 days asked · since 1 Dec$/.test(t)), s.join(' | '));
    assert(s.some((t) => /^The first real walk of the day is usually around \d\d:\d\d\. 6 days logged · since 1 Dec$/.test(t)), s.join(' | '));
    assert.equal(s.length, 5);
    await shot(page, 'noticed-sample-390');
    await ctx.close();
  }

  // NOTHING MOVES: the stage rectangle and the care panel are the same with the question, with it switched off, and after answering.
  for (const w of [320, 390]) {
    const rects = async (page) => page.evaluate(() => { const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }; return { stage: r('.region-stage'), care: r('.care-console.region-care') }; });
    const on = await open(seed(5), { width: w }); await ask(on.page).waitFor(); const a = await rects(on.page);
    await ask(on.page).getByRole('button', { name: 'Yes', exact: true }).click(); await on.page.getByText('Expo wags.', { exact: true }).first().waitFor(); await on.page.waitForTimeout(300);
    const c = await rects(on.page); await on.ctx.close();
    const off = await open(seed(5, { asks: false }), { width: w }); assert.equal(await ask(off.page).count(), 0); const b = await rects(off.page); await off.ctx.close();
    for (const k of ['stage', 'care']) for (let i = 0; i < 4; i++) { assert(Math.abs(a[k][i] - b[k][i]) <= 1, `${w}: ${k}[${i}] moved with the question: ${a[k][i]} vs ${b[k][i]}`); assert(Math.abs(c[k][i] - b[k][i]) <= 1, `${w}: ${k}[${i}] moved after the answer: ${c[k][i]} vs ${b[k][i]}`); }
  }

  // KEYBOARD: Tab reaches the answers, and the focused one shows a ring.
  {
    const { ctx, page } = await open(seed(5));
    await ask(page).waitFor();
    let reached = 0;
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    for (let i = 0; i < 60 && reached < 2; i++) {
      await page.keyboard.press('Tab');
      const r = await page.evaluate(() => { const a = document.activeElement; return a && a.closest('.care-ask') ? [a.textContent, getComputedStyle(a).outlineStyle, getComputedStyle(a).outlineWidth] : null; });
      if (r) { reached++; assert.notEqual(r[1], 'none', `no focus ring on ${r[0]}`); }
    }
    assert.equal(reached, 2, 'Tab did not reach both answers');
    await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    await page.getByText(/^Expo (wags|leans on you)\.$/).first().waitFor();
    await ctx.close();
  }

  for (const r of seen) assert(!LEAK.test(r.url) && !LEAK.test(r.body), `memory leaked to ${r.url}`);
  assert.deepEqual(errors, [], `page errors: ${errors.join(' | ')}`);
  await browser.close();
  console.log('PASS check-in questions and the real dog\u2019s day');
})().catch((e) => { console.error(e); process.exit(1); });
