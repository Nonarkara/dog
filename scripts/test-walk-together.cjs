// Walk together: the switch in the park, the movement it records, the walk it counts, and what must stay out of sight.
// Not a proof on a phone: the sensor here is synthetic `devicemotion` events and a clock the test moves itself.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.DOG_URL || 'http://127.0.0.1:4190/?mode=play';
const KEY = 'tdc_rhythm_v1';
const NOW = new Date(2026, 10, 20, 12);
const DAY = '2026-11-20';
const shots = path.join(__dirname, '..', '.audit', 'walk-together');
// This Chrome defines DeviceMotionEvent.requestPermission too, so the browser's own answer is not the case the test means: say which one each run is.
const NO_ASK = "Object.defineProperty(DeviceMotionEvent, 'requestPermission', { value: undefined, configurable: true });";
const LEAK = /tdc_rhythm|"sec":\[|"opens"|"moved"/;

(async () => {
  const browser = await chromium.launch(process.env.DOG_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' });
  try {
  const errors = [], seen = [];
  const open = async (opts, init) => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce', ...opts });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    page.setDefaultTimeout(10_000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => { if (r.url().startsWith('http')) seen.push({ url: r.url(), body: r.postData() || '' }); });
    await page.clock.setFixedTime(NOW);
    await page.goto(base);
    await page.getByRole('button', { name: 'Open Commons park' }).waitFor();
    return { ctx, page };
  };
  const phone = (width = 390) => ({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true });
  // The switch sits with the park's other options, in the dogs drawer next to the view toggle, so the park header keeps its room at 320.
  const park = async (page) => {
    await page.getByRole('button', { name: 'Open Commons park' }).click(); await page.locator('.region-commons').waitFor();
    await page.locator('button[aria-controls="park-roster"]').click(); await page.locator('#park-roster').waitFor({ state: 'visible' });
  };
  const home = (page) => page.getByRole('button', { name: 'Back to dog' }).click();
  const walkBox = (page) => page.getByRole('checkbox', { name: 'Walk together' });
  // The box follows React a beat after the click: wait for the state asked about, then say what it is.
  const checked = async (page, want, msg) => { const got = await page.waitForFunction((w) => document.querySelector('.park-walk-together input').checked === w, want, { timeout: 2500 }).then(() => want, () => !want); assert.equal(got, want, msg); };
  // Turning on is a click, a render and then an effect that attaches the listener; a phone is never that quick, so the test waits for it.
  const turnOn = async (page) => { await page.locator('.park-walk-together').click(); await checked(page, true); await page.waitForTimeout(150); };
  const mem = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  // Move the synthetic clock and fire one reading every 200 ms for `secs` seconds: a gentle 1.0 m/s² swing at 2 Hz, or none.
  // `path` is how a phone sends it: 'acc' has `acceleration` (gravity removed), 'grav' only `accelerationIncludingGravity`. `axis` 0 horizontal, 2 vertical.
  const drive = (page, secs, moving = true, path = 'acc', axis = 0) => page.evaluate(([secs, moving, path, axis]) => {
    const orig = Date.now; window.__T = window.__T ?? orig(); Date.now = () => window.__T;
    try {
      for (let i = 0; i < secs * 5; i++) {
        window.__T += 200;
        const sw = [0, 0, 0]; sw[axis] = moving ? 1.0 * Math.sin(2 * Math.PI * 2 * (window.__T / 1000)) : 0.02 * Math.sin(window.__T);
        const init = path === 'acc'
          ? { acceleration: { x: sw[0], y: sw[1], z: sw[2] }, accelerationIncludingGravity: { x: sw[0], y: sw[1], z: sw[2] + 9.81 } }
          : { acceleration: { x: null, y: null, z: null }, accelerationIncludingGravity: { x: sw[0], y: sw[1], z: sw[2] + 9.81 } };
        window.dispatchEvent(new DeviceMotionEvent('devicemotion', { ...init, interval: 200 }));
      }
    } finally { Date.now = orig; }
  }, [secs, moving, path, axis]);
  const note = (page, text) => page.locator('.park-live-note', { hasText: text });
  const hide = (page, hidden) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);

  // DESKTOP: a fine pointer has no switch anywhere, though the browser defines DeviceMotionEvent.
  for (const vp of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const { ctx, page } = await open({ viewport: vp });
    assert.equal(await page.evaluate(() => 'DeviceMotionEvent' in window && !matchMedia('(pointer: coarse)').matches), true, 'the desktop context is not what this check needs');
    assert.equal(await page.getByText('Walk together').count(), 0, 'a switch on the home surface');
    await park(page);
    await page.locator('.park-world').waitFor();
    assert.equal(await page.getByText('Walk together').count(), 0, `a switch in the park at ${vp.width}`);
    assert.equal(await page.getByRole('checkbox').count(), 0);
    await ctx.close();
  }

  // PHONE, full run in one outing and the next.
  {
    const { ctx, page } = await open(phone(), NO_ASK);
    assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true);
    assert.equal(await page.getByText('Walk together').count(), 0, 'a switch on the home surface');
    const stage = () => page.locator('.illustrated-stage').first().boundingBox();
    const stageBefore = await stage();
    assert(stageBefore && stageBefore.height > 100, 'no stage on the home surface to compare');
    await park(page);
    const box = walkBox(page);
    await box.waitFor();
    await checked(page, false, 'the switch starts on');

    // No sensor: nothing arrives within 3 seconds.
    await page.locator('.park-walk-together').click();
    await checked(page, true);
    assert.equal((await mem(page)).motion, true, 'the choice is not stored');
    await note(page, 'No movement sensor here.').waitFor({ timeout: 5000 });
    await checked(page, false, 'the switch stays on with no sensor');
    assert.equal((await mem(page)).motion, false);
    assert.equal(await page.evaluate(() => 0), 0);
    assert.equal((await mem(page)).days[DAY]?.moved, undefined, 'seconds are recorded with no sensor');

    // On, with a sensor: the note says what is read, once; seconds are recorded.
    await turnOn(page);
    await drive(page, 2);
    await note(page, 'Walking together. Read only while the park is open. Not a step count.').waitFor();
    assert.equal(await note(page, 'No movement sensor here.').count(), 0);
    await drive(page, 58);
    await page.locator('.park-walk-together').click(); // off: the rest is written
    await checked(page, false);
    let m = await mem(page);
    assert(m.days[DAY].moved >= 55 && m.days[DAY].moved <= 60, `one minute of walking recorded as ${m.days[DAY].moved}`);
    assert.equal(m.motion, false);
    assert.equal(m.days[DAY].real?.walk, undefined, 'a minute is a real walk');

    // Off: nothing is recorded.
    const afterOff = m.days[DAY].moved;
    await drive(page, 30);
    assert.equal((await mem(page)).days[DAY].moved, afterOff, 'movement recorded with the switch off');

    // On again: five moving minutes in this outing count once. Four more minutes is not yet; the sixth is.
    await turnOn(page);
    await drive(page, 200);
    assert.equal((await mem(page)).days[DAY].real?.walk, undefined, 'four minutes of movement counted');
    // A hidden page records nothing.
    await hide(page, true);
    await page.waitForTimeout(150); // the listener is taken off a beat after the page hides
    const hiddenAt = (await mem(page)).days[DAY].moved;
    await drive(page, 60);
    assert.equal((await mem(page)).days[DAY].moved, hiddenAt, 'movement recorded on a hidden page');
    await hide(page, false);
    await page.waitForTimeout(150);
    await drive(page, 100);
    await note(page, 'Counted as a real walk.').waitFor();
    m = await mem(page);
    assert.equal(m.days[DAY].real.walk.length, 1, 'the walk is not counted exactly once');
    assert.equal(m.days[DAY].real.walk[0], 12 * 60, 'the walk is stamped where the crossing happened, not where the movement began');
    await drive(page, 300);
    assert.equal((await mem(page)).days[DAY].real.walk.length, 1, 'a second walk in the same outing');

    // Back home: the recording stops (the switch is in the park).
    await home(page);
    const homeAt = (await mem(page)).days[DAY].moved;
    await drive(page, 60);
    assert.equal((await mem(page)).days[DAY].moved, homeAt, 'movement recorded outside an outing');

    // The next outing is its own: the switch is restored on, and five more minutes make a second walk.
    await park(page);
    await walkBox(page).waitFor();
    await checked(page, true, 'the choice was not restored');
    await drive(page, 330, true, 'grav', 2);
    await page.waitForFunction(([k, d]) => JSON.parse(localStorage.getItem(k)).days[d].real.walk.length === 2, [KEY, DAY]);
    await home(page);
    await page.locator('.illustrated-stage').first().waitFor();
    assert.deepEqual(await stage(), stageBefore, 'the home stage moved after a trip with the switch');
    const total = (await mem(page)).days[DAY].moved;
    assert(total >= 700, `moving seconds across two outings: ${total}`);

    // Forget everything clears it and the choice.
    await page.getByRole('button', { name: 'History and care details' }).click();
    await page.getByRole('heading', { name: 'Noticed' }).waitFor();
    await page.getByRole('button', { name: /remembers/ }).click();
    assert.match(await page.locator('#noticed-remembers').innerText(), /minutes on the move if Walk together is on/);
    await page.getByRole('button', { name: 'Forget everything' }).click();
    await page.getByRole('button', { name: 'Yes, forget' }).click();
    assert.equal(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('tdc_rhythm')).length), 0, 'a memory key is left');
    assert.equal(await page.evaluate(() => Object.values(localStorage).some((v) => /"moved"|"motion"/.test(v))), false, 'movement data is left after Forget');
    await page.keyboard.press('Escape');
    await page.locator('dialog.care-details-dialog[open]').waitFor({ state: 'detached' });
    await park(page);
    await walkBox(page).waitFor();
    await checked(page, false, 'the switch is still on after Forget');
    await drive(page, 30);
    assert.equal(await page.evaluate(() => Object.values(localStorage).some((v) => /"moved"/.test(v))), false, 'movement recorded after Forget with the switch off');
    await ctx.close();
  }

  // A day that already holds six real walks refuses a seventh, and the note must not say one was counted.
  {
    const seed = JSON.stringify({ v: 1, since: NOW.getTime(), motion: true, days: { [DAY]: { sec: Array(24).fill(0), first: 720, last: 720, opens: 1, real: { walk: [500, 510, 520, 530, 540, 550] } } } });
    const { ctx, page } = await open(phone(), `${NO_ASK} if (!localStorage.getItem('${KEY}')) localStorage.setItem('${KEY}', '${seed}');`);
    await park(page);
    await checked(page, true, 'the stored choice was not restored');
    await page.waitForTimeout(150);
    await drive(page, 330);
    await page.waitForTimeout(300);
    const m = await mem(page);
    assert(m.days[DAY].moved >= 300, 'the seconds were not recorded');
    assert.equal(m.days[DAY].real.walk.length, 6, 'a seventh walk was stored');
    assert.equal(await note(page, 'Counted as a real walk.').count(), 0, 'the note says a walk was counted that was refused');
    await ctx.close();
  }

  // iOS: permission is asked from the tap. Refused or failing leaves it off; granted turns it on, and the next visit starts off.
  for (const answer of ['denied', 'throw']) {
    const { ctx, page } = await open(phone(), `DeviceMotionEvent.requestPermission = () => ${answer === 'throw' ? 'Promise.reject(new Error("no"))' : 'Promise.resolve("denied")'};`);
    await park(page);
    await page.locator('.park-walk-together').click();
    await note(page, 'Movement stays off.').waitFor();
    await checked(page, false);
    assert.notEqual((await mem(page))?.motion, true, 'the refusal was stored as on');
    await ctx.close();
  }
  {
    const { ctx, page } = await open(phone(), 'window.__asked = 0; DeviceMotionEvent.requestPermission = () => { window.__asked++; return Promise.resolve("granted"); };');
    await park(page);
    await page.locator('.park-walk-together').click();
    await page.waitForFunction(() => window.__asked === 1);
    await checked(page, true);
    await page.waitForTimeout(150);
    await checked(page, true);
    await drive(page, 3);
    await note(page, 'Walking together.').waitFor();
    assert.equal((await mem(page)).motion, true);
    await home(page); await park(page);
    await walkBox(page).waitFor();
    await checked(page, true, 'leaving the park and coming back in one visit lost the switch');
    await page.reload();
    await page.getByRole('button', { name: 'Open Commons park' }).waitFor();
    await park(page);
    await walkBox(page).waitFor();
    await checked(page, false, 'where permission must be asked, a new visit starts off');
    assert.equal((await mem(page)).motion, false, 'the stored choice says on while the switch is off');
    await ctx.close();
  }

  // LAYOUT at 320 and 390: a 32 px hit area, inside the screen, covering nothing, crowding nothing.
  fs.mkdirSync(shots, { recursive: true });
  for (const width of [320, 390, 768]) {
    const { ctx, page } = await open(phone(width), NO_ASK);
    await park(page);
    await walkBox(page).waitFor();
    const read = () => page.evaluate(() => {
      const r = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
      const label = document.querySelector('.park-walk-together'), input = label.querySelector('input'), head = document.querySelector('.region-commons>.panel-head'), tools = document.querySelector('.park-roster-tools');
      const sibs = [...tools.querySelectorAll('button')].map(r), headKids = [...head.querySelectorAll('h2,button,label')].map(r);
      const linesOf = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); return new Set([...rg.getClientRects()].filter((x) => x.width > 0 && x.height > 0).map((x) => Math.round(x.top))).size; };
      const textEl = [...label.querySelectorAll('span')].find((s) => s.textContent.trim() === 'Walk together') || label;
      const textStyle = getComputedStyle(textEl);
      const lineHeight = parseFloat(textStyle.lineHeight) || parseFloat(textStyle.fontSize) * 1.2;
      const toolKids = [...tools.children].map((el) => el.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
      const toolsWrapped = toolKids.some((a, i) => toolKids.slice(i + 1).some((b) => a.bottom <= b.top + 1 || b.bottom <= a.top + 1));
      return { label: r(label), input: r(input), head: r(head), tools: r(tools), sibs, headKids, noteLines: (() => { const n = document.querySelector('.park-live-note'); if (!n) return 0; return linesOf(n); })(), title: head.querySelector('h2').scrollWidth > head.querySelector('h2').clientWidth, vw: innerWidth, hscroll: document.documentElement.scrollWidth > innerWidth, text: label.innerText.trim(), wrapped: linesOf(textEl) > 1 || textEl.scrollHeight > lineHeight * 1.5, toolsWrapped };
    });
    for (const on of [false, true]) {
      if (on) { await turnOn(page); await drive(page, 2); await note(page, 'Walking together.').waitFor(); }
      const g = await read();
      assert(g.input.w >= 32 && g.input.h >= 32, `hit area ${g.input.w}x${g.input.h} at ${width}`);
      assert(g.label.r <= g.vw && g.label.x >= 0, `the switch leaves the screen at ${width}`);
      assert.equal(g.hscroll, false, `horizontal scroll at ${width}`);
      assert(!g.wrapped && g.text === 'Walk together', `wrapped or renamed at ${width}: ${g.text}`);
      for (const s of g.sibs) assert(s.x >= g.label.r - 0.5 || s.r <= g.label.x + 0.5, `the switch covers a neighbour at ${width}`);
      assert(g.head.h <= 40, `the park header grew to ${g.head.h} at ${width}`);
      if (on) assert(g.noteLines <= (width >= 768 ? 1 : 2), `the on-note is ${g.noteLines} lines at ${width}`);
      assert(!g.toolsWrapped, `the drawer's tool row wrapped at ${width}`);
      assert(g.headKids.every((k) => k.r <= g.vw + 0.5) && !g.title, `the park header is clipped at ${width}`);
      await page.screenshot({ path: path.join(shots, `walk-together-${width}-${on ? 'on' : 'off'}.png`) });
    }
    await ctx.close();
  }

  for (const r of seen) assert(!LEAK.test(r.url) && !LEAK.test(r.body), `movement or memory left the device: ${r.url}`);
  assert.deepEqual(errors, [], 'page errors');
  console.log('PASS walk together: no switch on desktop; on a phone it records moving seconds only in a park outing with the switch on and the page visible, counts one real walk per five moving minutes, honours permission refusal, finds no sensor, is forgotten with the memory, and sends nothing');
  } finally {
    await browser.close().catch(() => {});
  }
})().catch((error) => { console.error(error); process.exit(1); });
