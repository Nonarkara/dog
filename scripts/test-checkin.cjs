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
  const open = async (memory, { width = 390, height = 844, time = D(13), wish = false, patch } = {}) => {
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
  const ask = (page) => page.locator('.ask-bar');
  const shot = (page, name) => shots ? page.screenshot({ path: `${shots}/${name}.png` }) : null;
  const today = '2026-11-04';
  const rect = (page, sel) => page.locator(sel).first().evaluate((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10); });
  const toCoach = async (page) => { const t = page.getByRole('tab', { name: 'Coach', exact: true }); if (await t.count() && await t.first().isVisible()) await t.first().click(); await page.getByRole('button', { name: 'REAL LOG', exact: true }).click(); };

  // THE THREE QUESTIONS, in the stage bar, at five widths: 32 px answers, nothing cut, the bar inside the screen, the stage frame where it was.
  for (const w of [320, 390, 768, 1024, 1440]) {
    const off = await open(seed(5, { asks: false }), { width: w }); const base = await rect(off.page, '.stage-frame'); await off.ctx.close();
    for (const [time, text, labels, tag] of [[D(9), 'Slept well?', ['Yes', 'So-so', 'No'], 'sleep'], [D(13), 'Been outside today?', ['Yes', 'Not yet'], 'out'], [D(18), 'How is the day?', ['Good', 'Okay', 'Hard'], 'mood']]) {
      const { ctx, page } = await open(seed(5), { width: w, time });
      await ask(page).waitFor();
      assert.equal(await ask(page).locator('p').innerText(), text, `${w} ${tag}`);
      assert.deepEqual(await ask(page).locator('.ask-btn').allInnerTexts(), labels);
      for (const b of await ask(page).locator('button').all()) { const bb = await b.boundingBox(); assert(bb.height >= 27.5, `${w} ${tag}: a button is ${bb.height}px tall`); }
      for (const b of await ask(page).locator('.ask-btn').all()) { const bb = await b.boundingBox(); assert(bb.height >= 31.5 && bb.height <= 33, `${w} ${tag}: an answer is ${bb.height}px tall`); }
      assert.equal(await ask(page).locator('p').evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1), true, `${w} ${tag}: the question is cut`);
      assert.equal(await ask(page).evaluate((e) => { const r = e.getBoundingClientRect(); return [...e.children].every((c) => { const b = c.getBoundingClientRect(); return b.left >= r.left - 0.5 && b.right <= r.right + 0.5; }); }), true, `${w} ${tag}: the row overflows its bar`);
      if (w === 320) {                                                                 // too narrow for one line: dismiss ends the question's line, answers sit below, nothing alone
        const g = await ask(page).evaluate((e) => { const q = e.querySelector('p').getBoundingClientRect(), x = e.querySelector('[aria-label="Not today"]').getBoundingClientRect(), a = [...e.querySelectorAll('.ask-btn')].map((b) => b.getBoundingClientRect()); return { qt: q.top, qb: q.bottom, xt: x.top, xb: x.bottom, at: Math.min(...a.map((r) => r.top)) }; });
        assert((g.xt + g.xb) / 2 >= g.qt && (g.xt + g.xb) / 2 <= g.qb && g.xt < g.qb && g.at >= g.xb - 1, `${tag}: the dismiss is not on the question's line ${JSON.stringify(g)}`);
        assert(g.at >= g.qb - 1, `${tag}: the answers are not below the question line`);
      } else {
        const g = await ask(page).evaluate((e) => { const a = [...e.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return (r.top + r.bottom) / 2; }); return Math.max(...a) - Math.min(...a); });
        assert(g < 4, `${w} ${tag}: the bar should be one line`);
      }
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert(wide <= 0, `${w}: the page scrolls sideways by ${wide}`);
      const fr = await rect(page, '.stage-frame');
      for (let i = 0; i < 4; i++) assert(Math.abs(fr[i] - base[i]) <= 1, `${w} ${tag}: the stage frame moved [${i}] ${base[i]} -> ${fr[i]}`);
      await shot(page, `question-${tag}-${w}`);
      await ctx.close();
    }
  }

  // THE CARE STEP IS NEVER HIDDEN: with the question up, the step's own button is there and works (Quiet, Reward, Pet, To park, Play, Cups).
  for (const [label, patch, wish, changes] of [['Quiet', undefined, true, true], ['Reward', { calmSince: D(13).getTime() - 60_000 }, true, true], ['Pet', { trust: 20 }, true, true], ['To park', { arousal: 90 }, true, false], ['Play', { arousal: 10 }, true, true], ['Cups', undefined, false, false]]) {
    const { ctx, page } = await open(seed(5), { patch, wish });
    await ask(page).waitFor();
    const btn = page.locator('.care-step-btn:visible').filter({ hasText: new RegExp(`^${label}$`) }).first();
    await btn.waitFor(); assert.equal(await btn.isEnabled(), true, `${label} is disabled under the question`);
    if (changes) { const before = JSON.stringify(await pet(page)); await btn.click(); await page.waitForTimeout(1500); assert.notEqual(JSON.stringify(await pet(page)), before, `${label} did nothing`); }
    await ctx.close();
  }

  // NOT OVER A MODE: the Cups game and a park visit take the bar away, and no clock runs while it is away.
  {
    const { ctx, page } = await open(seed(5), { wish: false }); await ask(page).waitFor();
    await page.locator('.care-step-btn:visible').filter({ hasText: /^Cups$/ }).first().click();
    await page.waitForTimeout(600);
    assert.equal(await ask(page).count(), 0, 'the question stayed over the Cups game');
    assert.equal(await page.locator('.stage-game-dock').evaluate((e) => e.childElementCount > 0), true, 'the Cups game is not up');
    await ctx.close();
    const park = await open(seed(5)); await ask(park.page).waitFor();
    await park.page.getByRole('button', { name: 'Open Commons park' }).click(); await park.page.waitForTimeout(1200);
    assert.equal(await ask(park.page).count(), 0, 'the question showed in the park');
    await park.ctx.close();
  }

  // ONLY ON THE CARE TAB: a Practice rep on the Coach tab has no question under the dog, and it is back on Care.
  {
    const { ctx, page } = await open(seed(5)); await ask(page).waitFor();
    await page.getByRole('tab', { name: 'Coach', exact: true }).click();
    assert.equal(await ask(page).count(), 0, 'the question showed on the Coach tab');
    await page.getByRole('button', { name: 'Watch', exact: true }).click({ timeout: 8000 });
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(500); assert.equal(await ask(page).count(), 0, 'the question showed during a Practice rep'); }
    await page.getByRole('tab', { name: 'Care', exact: true }).click();
    const tip = page.getByRole('button', { name: 'Got it, close this tip' }); if (await tip.count()) await tip.first().click();   // the Care tab's first-time tip has the bar first
    await ask(page).waitFor({ timeout: 4000 });
    await ctx.close();
  }

  // NOT OVER A COACH REP, at every width: with the Coach beside the dog (no tabs), Sit then Watch takes the question away.
  for (const w of [1024, 1440]) {
    const { ctx, page } = await open(seed(5), { width: w }); await ask(page).waitFor();
    await page.getByRole('button', { name: 'Watch', exact: true }).click({ timeout: 8000 });
    for (const ms of [300, 1200, 2500]) { await page.waitForTimeout(ms); assert.equal(await ask(page).count(), 0, `${w}: the question showed during a Coach rep`); }
    await ctx.close();
  }

  // A FINISHED REP IS NOT A REP IN PROGRESS: with the Coach beside the dog, the question returns while the result card still shows.
  {
    const { ctx, page } = await open(seed(5), { width: 1440 }); await ask(page).waitFor();
    await page.getByRole('button', { name: 'REAL LOG', exact: true }).click();
    await page.getByRole('button', { name: 'REAL', exact: true }).click();
    await page.locator('#coach-manual-delay').fill('500'); await page.getByRole('button', { name: 'Log', exact: true }).click();
    await page.getByRole('button', { name: 'Next rep' }).waitFor();
    await ask(page).waitFor({ timeout: 6000 });
    assert(await page.getByRole('button', { name: 'Next rep' }).isVisible(), 'the result card went away before the question came back');
    await ctx.close();
  }

  // A PROOFING REP IS A REP: with the Coach beside the dog, no question from the cue until the result card.
  {
    const { ctx, page } = await open(seed(5), { width: 1440, patch: { capture: { sit: { association: 0.9, pairings: 3 } } } }); await ask(page).waitFor();
    await page.getByRole('button', { name: '✓ Sit', exact: true }).click(); // the deck opens on the next word to teach
    await page.getByRole('button', { name: /^Make it harder/ }).click();
    await page.evaluate(() => { window.__rnd = Math.random; Math.random = () => 0.01; });
    await page.getByRole('button', { name: 'Guide', exact: true }).click();
    await page.evaluate(() => { Math.random = window.__rnd; });
    for (const ms of [200, 500, 500]) { await page.waitForTimeout(ms); assert.equal(await ask(page).count(), 0, 'the question showed during a proofing rep'); }   // the rep ends about 3 s after the cue
    await ctx.close();
  }

  // NO WRITER CLEARS ANOTHER'S REP: abandon a proofing trial (the dog set not to respond), go back to the catch game and start a rep;
  // when the abandoned trial finishes in the background, the question must not show while "Stop training" is still on screen.
  {
    const { ctx, page } = await open(seed(5), { width: 1440, patch: { capture: { sit: { association: 0.9, pairings: 3 } } } }); await ask(page).waitFor();
    await page.getByRole('button', { name: '✓ Sit', exact: true }).click(); // the deck opens on the next word to teach
    await page.getByRole('button', { name: /^Make it harder/ }).click();
    await page.evaluate(() => { window.__rnd = Math.random; Math.random = () => 0.99; });
    await page.getByRole('button', { name: 'Guide', exact: true }).click();
    await page.evaluate(() => { Math.random = window.__rnd; });
    await page.getByRole('button', { name: /Easy lesson/ }).click();
    await page.getByRole('button', { name: 'Watch', exact: true }).click({ timeout: 8000 });
    // Time, not looks: a slow machine takes fewer looks at the same rep.
    let seenStop = 0, last = 0; const until = Date.now() + 6500;
    while (Date.now() < until) {
      const st = await page.evaluate(() => ({ bars: document.querySelectorAll('.ask-bar').length, stop: !!document.querySelector('[aria-label="Stop training"]') }));
      const now = Date.now(); if (st.stop && last) seenStop += now - last; last = st.stop ? now : 0;
      assert(!(st.bars > 0 && st.stop), 'the question showed while Stop training was on screen');
      await page.waitForTimeout(100);
    }
    assert(seenStop > 2000, `the catch game rep was not running long enough to prove anything (${seenStop} ms)`);
    await ctx.close();
  }

  // IT WAITS ITS TURN: never over a tip, a return recap or a note; never for a sleeping dog; back when the bar is free.
  {
    const { ctx, page } = await open(seed(5)); await ask(page).waitFor();
    await page.getByRole('button', { name: /^Pet / }).first().click();                   // the first-play tip takes the bar
    await page.locator('.first-play-tip').first().waitFor(); assert.equal(await ask(page).count(), 0, 'the question showed over a tip');
    await ctx.close();
    const rec = await open(seed(5), { patch: { updatedAt: D(13).getTime() - 8 * 3_600_000 } });
    await rec.page.locator('.return-recap').waitFor().catch(() => {});
    if (await rec.page.locator('.return-recap').count()) {
      assert.equal(await ask(rec.page).count(), 0, 'the question showed over the return recap');
      await rec.page.getByRole('button', { name: 'Dismiss return greeting' }).click(); await ask(rec.page).waitFor();
    }
    await rec.ctx.close();
    const asleep = await open(seed(5), { patch: { sleep: { asleep: true, fellAsleepAt: D(13).getTime() - 60_000 } } }); assert.equal(await ask(asleep.page).count(), 0, 'the question showed while the dog slept'); await asleep.ctx.close();
    const few = await open(seed(1)); assert.equal(await ask(few.page).count(), 0, 'asked with fewer than 3 recorded days'); await few.ctx.close();
    const enough = await open(seed(2)); await ask(enough.page).waitFor(); await enough.ctx.close();
    const junk = await open('{"v":2,"future":true}'); assert.equal(await ask(junk.page).count(), 0); await junk.ctx.close();
  }

  // 60 SECONDS ON SCREEN, THEN IT LEAVES; BACK AT THE NEXT VISIT.
  {
    const { ctx, page } = await open(seed(5)); await ask(page).waitFor();
    await page.waitForTimeout(58_000); assert.equal(await ask(page).count(), 1, 'the question left before 60 seconds');
    await ask(page).waitFor({ state: 'detached', timeout: 8000 });
    await page.waitForTimeout(2500); assert.equal(await ask(page).count(), 0, 'the question came back in the same visit');
    assert.equal((await mem(page)).days[today].ask, undefined); assert.equal((await mem(page)).lastSaid?.ask, undefined, 'leaving by itself counted as a dismissal');
    await page.reload(); await ask(page).waitFor();                                     // a later visit that day
    await ctx.close();
  }

  // NOT TODAY: dismiss stops it for the owner-day, after a reload too; nothing else changes.
  {
    const { ctx, page } = await open(seed(5)); await ask(page).waitFor();
    const before = JSON.stringify(await pet(page));
    await ask(page).getByRole('button', { name: 'Not today' }).click();
    await page.waitForFunction(([k]) => JSON.parse(localStorage.getItem(k)).lastSaid?.ask === '2026-11-04', [KEY]);
    assert.equal(await ask(page).count(), 0); assert.equal((await mem(page)).days[today].ask, undefined);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('role') === 'tab' || document.activeElement?.tagName === 'BUTTON'), true, 'focus fell to the page after Not today');
    assert.notEqual(await page.evaluate(() => document.activeElement?.tagName), 'BODY');
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await page.waitForTimeout(900);
    assert.equal(await ask(page).count(), 0, 'the question came back after Not today');
    assert.equal(JSON.stringify(await pet(page)), before, 'dismissing changed the pet');
    await ctx.close();
  }

  // ONE TAP, AND A DOUBLE TAP: one answer, the dog replies once, nothing about the pet changes, it does not return that day.
  for (const w of [320, 390]) for (const [time, label, value, key, reply] of [[D(9), 'Yes', 2, 'sleep', 'Expo wags.'], [D(9), 'So-so', 1, 'sleep', 'Expo leans on you.'], [D(9), 'No', 0, 'sleep', 'Expo stays close.'], [D(13), 'Yes', 1, 'out', 'Expo wags.'], [D(13), 'Not yet', 0, 'out', 'Expo leans on you.'], [D(18), 'Good', 2, 'mood', 'Expo wags.'], [D(18), 'Okay', 1, 'mood', 'Expo leans on you.'], [D(18), 'Hard', 0, 'mood', 'Expo stays close.']]) {
    const { ctx, page } = await open(seed(5), { width: w, time });
    await ask(page).waitFor();
    const before = JSON.stringify(await pet(page));
    // The second tap of a double tap may land on the reply bar that replaced the question (even on its Dismiss): count the replies that ever appeared.
    await page.evaluate((r) => { window.__replies = 0; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches?.('.bar--note[role=status]') && n.innerText.trim() === r) window.__replies++; }).observe(document.body, { childList: true, subtree: true }); }, reply);
    await ask(page).getByRole('button', { name: label, exact: true }).dblclick();
    await page.waitForFunction(() => window.__replies > 0);
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__replies), 1, `${w} ${label}: the reply showed more than once`);
    assert.deepEqual((await mem(page)).days[today].ask, { [key]: value });
    assert.equal(JSON.stringify(await pet(page)), before, `${w} ${label}: an answer changed the saved pet`);
    assert.equal(await ask(page).count(), 0, 'the question stayed after an answer');
    if (w === 390 && label === 'Yes' && key === 'out') await shot(page, 'reply-390');
    await page.reload(); await page.getByRole('button', { name: 'History and care details' }).waitFor(); await page.waitForTimeout(900);
    assert.equal(await ask(page).count(), 0, 'the question came back after a reload the same day');
    await ctx.close();
  }
  // By keyboard: focus moves to the reply.
  {
    const { ctx, page } = await open(seed(5)); await ask(page).waitFor();
    await ask(page).getByRole('button', { name: 'Yes', exact: true }).focus(); await page.keyboard.press('Enter');
    await page.getByText('Expo wags.', { exact: true }).first().waitFor(); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => !!document.activeElement?.closest('.bar--note[role=status]')), true, 'focus did not move to the reply');
    await ctx.close();
  }
  // THE DAY TURNS between drawing and tapping (03:59, then 04:00): nothing is stored, the question is drawn again.
  {
    const { ctx, page } = await open(seed(5), { time: D(3, 59) }); await ask(page).waitFor();
    assert.equal(await ask(page).locator('p').innerText(), 'How is the day?');
    await page.clock.setFixedTime(D(4, 0));
    await ask(page).getByRole('button', { name: 'Good', exact: true }).click(); await page.waitForTimeout(700);
    const m = await mem(page); assert(Object.values(m.days).every((d) => d.ask === undefined), 'an answer was stored across the turn of the day');
    assert.equal(await page.getByText('Expo wags.', { exact: true }).count(), 0);
    await ask(page).waitFor(); assert.equal(await ask(page).locator('p').innerText(), 'Slept well?');
    await ctx.close();
  }
  // 00:30 asks how the day is, and the answer belongs to the owner-day before.
  {
    const { ctx, page } = await open(seed(5), { time: new Date(2026, 10, 5, 0, 30) });
    await ask(page).waitFor(); assert.equal(await ask(page).locator('p').innerText(), 'How is the day?');
    await ask(page).getByRole('button', { name: 'Okay', exact: true }).click();
    await page.getByText('Expo leans on you.', { exact: true }).first().waitFor();
    const m = await mem(page); assert.deepEqual(m.days[today].ask, { mood: 1 }); assert.equal(m.days['2026-11-05'], undefined);
    await ctx.close();
  }
  // KEYBOARD: Tab reaches every answer and Not today, each with a ring.
  {
    const { ctx, page } = await open(seed(5)); await ask(page).waitFor();
    const reached = new Set();
    await page.locator('body').click({ position: { x: 1, y: 1 } });
    for (let i = 0; i < 80 && reached.size < 3; i++) {
      await page.keyboard.press('Tab');
      const r = await page.evaluate(() => { const a = document.activeElement; return a && a.closest('.ask-bar') && a.tagName === 'BUTTON' ? [a.getAttribute('aria-label') || a.textContent, getComputedStyle(a).outlineStyle] : null; });
      if (r) { reached.add(r[0]); assert.notEqual(r[1], 'none', `no focus ring on ${r[0]}`); }
    }
    assert.deepEqual([...reached].sort(), ['Not today', 'Not yet', 'Yes']);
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
    await toCoach(page);
    assert.equal(await page.getByText(/^Real Expo today/).count(), 0, 'the real-dog row shows with no memory behind it');
    assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), junk, 'an unreadable memory was written over');
    await ctx.close();
  }

  // THE REAL DOG'S DAY, in the Coach's REAL LOG: 32 px buttons of one width, a row that never changes height, no double-tap undo.
  for (const w of [320, 390, 768, 1024, 1440]) {
    const { ctx, page } = await open(seed(5), { width: w });
    await toCoach(page);
    const row = page.locator('.coach-realday');
    await row.getByText('Real Expo today').waitFor();
    assert.deepEqual(await row.locator('button').allInnerTexts(), ['Walk', 'Meal', 'Training']);
    const btns = row.locator('button'), walk = btns.nth(0), meal = btns.nth(1), train = btns.nth(2);
    const geo = async () => ({ h: (await rect(page, '.coach-realday'))[3], b: await btns.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.y), Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; })) });
    const fit = async (state) => { const f = await btns.evaluateAll((els) => els.map((e) => [e.scrollWidth <= e.clientWidth, Math.round(e.getBoundingClientRect().height * 10) / 10])); assert(f.every((x) => x[0]), `${w} ${state}: a button label wraps or overflows`); assert(f.every((x) => x[1] === 32), `${w} ${state}: a button is not 32 px tall ${JSON.stringify(f)}`); };
    const lineGap = () => row.evaluate((e) => { const l = e.querySelector('.label').getBoundingClientRect(), b = e.querySelector('button').getBoundingClientRect(); return Math.abs((l.top + l.bottom) / 2 - (b.top + b.bottom) / 2); });
    const idle = await geo(); await fit('idle');
    if (w === 768 || w === 1440) assert((await lineGap()) < 4, `${w}: the label and the buttons are not on one line`);
    assert(idle.b.every((x) => x[2] >= 31.5 && x[2] <= 33), `${w}: buttons are ${idle.b.map((x) => x[2])} tall`);
    assert(idle.b.every((x) => x[1] === idle.b[0][1]), `${w}: the buttons differ in width`);
    assert(idle.b.every((x) => x[0] === idle.b[0][0]), `${w}: a button is stranded on another line`);
    await walk.dblclick();                                                              // a double tap is one log, not log then undo
    assert.equal(await walk.innerText(), 'Undo'); assert.deepEqual((await mem(page)).days[today].real.walk, [13 * 60]);
    await fit('undo'); const undo = await geo(); assert.equal(undo.h, idle.h, `${w}: the row changed height in the Undo state`);
    if (w === 390) await shot(page, 'coach-row-undo-390');
    await page.waitForTimeout(600); await walk.click();                                // Undo removes exactly that entry
    assert.equal(await walk.innerText(), 'Walk'); assert.equal((await mem(page)).days[today].real, undefined);
    await walk.click(); await page.waitForTimeout(600); await meal.click(); await page.waitForTimeout(600);
    assert.equal(await walk.innerText(), 'Walk · 1'); assert.equal(await meal.innerText(), 'Undo');
    await meal.click(); assert.deepEqual(Object.keys((await mem(page)).days[today].real), ['walk']);
    await meal.click(); await page.waitForTimeout(600); await train.click(); await page.waitForTimeout(600);
    for (let i = 0; i < 4; i++) { await walk.click(); await page.waitForTimeout(550); await train.click(); await page.waitForTimeout(550); await train.click(); await page.waitForTimeout(550); }
    await walk.click(); await page.waitForTimeout(550);
    assert.equal((await mem(page)).days[today].real.walk.length, 6, 'six walks were not stored');
    await page.getByText('Six is the most I log in a day.', { exact: true }).waitFor();
    await train.click(); await page.waitForTimeout(550);
    await fit('counts'); if (w === 768 || w === 1440) assert((await lineGap()) < 4, `${w}: counts broke the one line`); const counts = await geo(); assert.equal(counts.h, idle.h, `${w}: the row changed height with counts`);
    assert(counts.b.every((x) => x[0] === counts.b[0][0] && x[1] === idle.b[0][1]), `${w}: counts moved or widened the buttons`);
    assert.equal(await walk.isDisabled(), true); assert.equal(await walk.innerText(), 'Walk · 6');
    assert.equal(await walk.getAttribute('aria-label'), 'Walk, 6 logged today, the most I log in a day', 'a disabled button does not say why');
    await walk.click({ force: true }).catch(() => {});
    assert.equal((await mem(page)).days[today].real.walk.length, 6, 'a seventh walk was stored');
    if (w === 390) await shot(page, 'coach-row-counts-390');
    await btns.nth(1).focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
    assert.notEqual(await btns.nth(1).evaluate((e) => getComputedStyle(e).outlineStyle), 'none', 'no focus ring on the row');
    await ctx.close();
  }
  // ALL THREE KINDS COUNTED (the widest labels the row can show): no label wraps, every button is 32 px, the row keeps its height.
  for (const w of [320, 390, 768, 1024, 1440]) {
    const m = seed(5); m.days[today] = { sec: Array(24).fill(0), first: 540, last: 600, opens: 1, real: { walk: [500, 520, 540, 560, 580, 600], meal: [480, 720], train: [800] } };
    const { ctx, page } = await open(m, { width: w }); await toCoach(page);
    const row = page.locator('.coach-realday'); await row.getByText('Real Expo today').waitFor();
    const f = await row.locator('button').evaluateAll((els) => els.map((e) => [e.innerText, e.scrollWidth <= e.clientWidth, Math.round(e.getBoundingClientRect().height * 10) / 10, Math.round(e.getBoundingClientRect().width)]));
    assert.deepEqual(f.map((x) => x[0]), ['Walk · 6', 'Meal · 2', 'Training · 1']);
    assert(f.every((x) => x[1] && x[2] === 32 && x[3] === f[0][3]), `${w}: counted buttons wrap, differ in height or width ${JSON.stringify(f)}`);
    await shot(page, `coach-full-${w}`);
    await row.locator('button').nth(1).click(); await page.waitForTimeout(100);
    const g = await row.locator('button').evaluateAll((els) => els.map((e) => [e.innerText, e.scrollWidth <= e.clientWidth, Math.round(e.getBoundingClientRect().height * 10) / 10]));
    assert(g.every((x) => x[1] && x[2] === 32), `${w}: Undo state ${JSON.stringify(g)}`);
    await ctx.close();
  }
  // After 10 seconds the Undo reads the kind again, with today's count.
  {
    const { ctx, page } = await open(seed(5)); await toCoach(page);
    const meal = page.locator('.coach-realday button').nth(1);
    await meal.click(); assert.equal(await meal.innerText(), 'Undo');
    await page.waitForTimeout(10_400); assert.equal(await meal.innerText(), 'Meal · 1'); assert.equal((await mem(page)).days[today].real.meal.length, 1);
    await ctx.close();
  }
  // A real, performed training rep logs `train` once in 30 minutes; a rehearsal does not.
  {
    const { ctx, page } = await open(seed(5));
    await toCoach(page);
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
    assert(text.some((t) => /^You slept well on \d of 4 days I asked\. 4 days asked · since 23 Oct$/.test(t)), text.join(' | '));
    assert(text.some((t) => /^The first real walk of the day is usually around 08:\d\d\. 3 days logged · since 23 Oct$/.test(t)), text.join(' | '));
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

  for (const r of seen) assert(!LEAK.test(r.url) && !LEAK.test(r.body), `memory leaked to ${r.url}`);
  assert.deepEqual(errors, [], `page errors: ${errors.join(' | ')}`);
  await browser.close();
  console.log('PASS check-in questions and the real dog\u2019s day');
})().catch((e) => { console.error(e); process.exit(1); });
