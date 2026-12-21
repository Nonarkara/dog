// The dog's memory of the owner's days stays on the device: no request carries it, the backup file does, a restore brings it back.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const base = process.env.DOG_URL || 'http://127.0.0.1:4190';
const KEY = 'tdc_rhythm_v1_owned_v1';
const LEAK = /tdc_rhythm|"sec":\[|"opens"|"moved"/;

// 14 earlier owner-days, evenings only.
const seed = () => {
  const days = {};
  for (let i = 1; i <= 14; i++) {
    const d = new Date(2026, 10, 4 - i), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const sec = Array(24).fill(0); sec[20] = 600; sec[21] = 300;
    days[k] = { sec, first: 1230, last: 1320, opens: 2 };
  }
  return { v: 1, since: new Date(2026, 9, 20).getTime(), days };
};

(async () => {
  const browser = await chromium.launch(process.env.DOG_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' });
  const preview = { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' };
  const errors = [];
  try {
    const ctx = await browser.newContext({ ...preview, acceptDownloads: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    const seen = [];
    page.on('request', r => { if (r.url().startsWith('http')) seen.push({ url: r.url(), body: r.postData() || '' }); });
    await page.clock.install({ time: new Date(2026, 10, 4, 12) });
    await page.goto(new URL('/', base).href);
    await page.getByRole('button', { name: /^Own a dog/ }).click();
    await page.getByRole('textbox', { name: "Your dog's name" }).fill('Mochi');
    await page.getByRole('button', { name: /^Bring Mochi home/ }).click();
    const pet = page.getByLabel('Care controls').getByRole('button', { name: /^Pet / });
    await pet.waitFor();
    // Plant the 14-day memory, then reload so the app reads it.
    await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, seed()]);
    await page.reload();
    await pet.waitFor();
    seen.length = 0;
    await pet.click();                       // a care action, and a touch for the active slice
    await page.clock.runFor(16_000);         // one 15 s slice
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k) || '{}').days?.['2026-11-04']?.care?.pet >= 1, KEY);
    const mem = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
    const today = mem.days['2026-11-04'];
    assert(Object.keys(mem.days).length >= 15, 'the seeded days were lost');
    assert(today.opens >= 1 && today.care.pet >= 1, `today not recorded: ${JSON.stringify(today)}`);
    assert(today.sec.reduce((a, b) => a + b, 0) >= 10 && today.sec[12] >= 10 && today.sec[12] <= 15, `no active slice at 12:00: ${JSON.stringify(today.sec)}`);
    for (const r of seen) assert(!LEAK.test(r.url) && !LEAK.test(r.body), `memory leaked to ${r.url}`);

    // The backup file carries the memory.
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Back up Mochi' }).click();
    const file = await (await download).path();
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert(data.rhythm && Object.keys(data.rhythm.days).length >= 15, 'the backup file has no rhythm');
    assert.deepEqual(data.rhythm.days['2026-11-04'].care, today.care);
    for (const r of seen) assert(!LEAK.test(r.url) && !LEAK.test(r.body), `memory leaked to ${r.url} after backup`);

    // The backup is the owned dog's memory even from a page with no ?mode=own (the cloud-conflict screen).
    {
      const play = seed(); play.days = { '2026-01-01': Object.values(play.days)[0] };
      await page.evaluate(v => { localStorage.setItem('tdc_rhythm_v1', JSON.stringify(v)); history.replaceState(null, '', '/'); }, play);
      const dl = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Back up Mochi' }).click();
      const other = JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8'));
      assert(other.rhythm && other.rhythm.days['2026-11-04'] && !other.rhythm.days['2026-01-01'], "a backup from a page without ?mode=own carried the Play memory");
    }

    // A fresh browser restores it.
    let written = '';
    const restoreInto = async (backupPath, name) => {
      const rx = await browser.newPage(preview);
      // Log every write to the memory key, because the page rewrites the memory as soon as it opens.
      await rx.addInitScript(k => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (key, v) { if (key === k) sessionStorage.setItem('__w', (sessionStorage.getItem('__w') || '') + v); return set.call(this, key, v); }; }, KEY);
      rx.on('pageerror', e => errors.push(e.message));
      await rx.goto(new URL('/', base).href);
      await rx.getByLabel('Choose an owned-dog backup').setInputFiles(backupPath);
      await rx.getByRole('button', { name: 'Restore Mochi' }).click();
      await rx.getByRole('button', { name: 'Pet Mochi', exact: true }).waitFor();
      const out = await rx.evaluate(k => localStorage.getItem(k), KEY);
      written = await rx.evaluate(() => sessionStorage.getItem('__w') || '');
      await rx.close();
      return out;
    };
    const restored = JSON.parse(await restoreInto(file, 'good'));
    assert.deepEqual(restored.days['2026-11-04'], data.rhythm.days['2026-11-04'], 'restore did not bring the memory back');
    for (const [k, d] of Object.entries(data.rhythm.days)) assert.deepEqual(restored.days[k], d, `restored day ${k} differs`);

    // A tampered memory in the file is ignored; the dog itself still restores.
    const bad = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rhythm-')), 'bad.json');
    fs.writeFileSync(bad, JSON.stringify({ ...data, rhythm: { ...data.rhythm, days: { 'not-a-date': {} } } }));
    const none = await restoreInto(bad, 'bad');
    const noneDays = none === null ? [] : Object.keys(JSON.parse(none).days);
    assert(!written.includes('not-a-date'), 'an invalid memory was written during the restore');
    assert(!noneDays.includes('not-a-date') && !noneDays.includes('2026-11-04'), `an invalid memory was written back: ${noneDays}`);
    // A refused dog restore leaves an existing memory untouched.
    {
      const rx = await browser.newPage(preview);
      await rx.addInitScript(k => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (key, v) { if (key === k) sessionStorage.setItem('__w', (sessionStorage.getItem('__w') || '') + v); return set.call(this, key, v); }; }, KEY);
      await rx.goto(new URL('/', base).href);
      await rx.getByRole('button', { name: /^Own a dog/ }).click();
      await rx.getByRole('textbox', { name: "Your dog's name" }).fill('Taro');
      await rx.getByRole('button', { name: /^Bring Taro home/ }).click();
      await rx.getByRole('button', { name: 'Pet Taro', exact: true }).waitFor();
      await rx.evaluate(([k, v]) => { localStorage.setItem(k, v); sessionStorage.removeItem('__w'); }, [KEY, JSON.stringify(seed())]);
      const before = await rx.evaluate(k => localStorage.getItem(k), KEY);
      await rx.goto(new URL('/', base).href);
      const broken = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rhythm-')), 'broken.json');
      fs.writeFileSync(broken, JSON.stringify({ ...data, save: { revision: 'nope' } }));
      await rx.getByLabel('Choose an owned-dog backup').setInputFiles(broken);
      await rx.waitForTimeout(800);
      assert.equal(await rx.getByRole('button', { name: 'Restore Mochi' }).count(), 0, 'a broken dog file offered a restore');
      assert.equal(await rx.evaluate(k => localStorage.getItem(k), KEY), before, 'a refused restore changed the memory');
      await rx.close();
    }

    // A stored memory that cannot be read (a newer format) is never written over.
    {
      const np = await browser.newPage(preview);
      await np.addInitScript(k => { if (!localStorage.getItem(k)) localStorage.setItem(k, '{"v":2,"days":{}}'); }, 'tdc_rhythm_v1');
      await np.clock.install({ time: new Date(2026, 10, 4, 12) });
      await np.goto(new URL('/?mode=play', base).href);
      const pp = np.getByLabel('Care controls').getByRole('button', { name: /^Pet / });
      await pp.waitFor();
      await pp.click();
      await np.clock.runFor(16_000);
      await np.waitForTimeout(500);
      assert.equal(await np.evaluate(() => localStorage.getItem('tdc_rhythm_v1')), '{"v":2,"days":{}}', 'an unreadable memory was overwritten');
      await np.close();
    }

    // A tab opened in the background is not a visit until it is shown.
    {
      const hp = await browser.newPage(preview);
      await hp.addInitScript(() => { window.__hidden = true; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__hidden ? 'hidden' : 'visible') }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hidden }); });
      await hp.goto(new URL('/?mode=play', base).href);
      await hp.getByLabel('Care controls').waitFor();
      await hp.waitForTimeout(1500);
      const hid = await hp.evaluate(() => localStorage.getItem('tdc_rhythm_v1'));
      assert(!hid || Object.keys(JSON.parse(hid).days).length === 0, 'a hidden tab recorded a visit');
      await hp.evaluate(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
      await hp.waitForFunction(() => { const m = JSON.parse(localStorage.getItem('tdc_rhythm_v1') || '{}'); return Object.values(m.days || {}).some(d => d.opens === 1); });
      await hp.close();
    }
    // REMINDERS: with a steady memory and reminders on, leaving the page sends one schedule of timestamps and nothing else.
    {
      const pp = await ctx.newPage();
      pp.on('pageerror', e => errors.push(e.message));
      await pp.addInitScript(() => {
        Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
        const sub = { endpoint: 'https://push.example/fixture-endpoint-abcdefghijklmnopqrstuvwxyz0123456789', unsubscribe: async () => true };
        const reg = { pushManager: { getSubscription: async () => sub }, getNotifications: async () => [], active: { postMessage: (m, ports) => ports[0].postMessage({ visible: false }) } };
        navigator.serviceWorker.getRegistration = async () => reg;
        navigator.serviceWorker.register = async () => reg;
        window.__hide = () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); };
      });
      const pushes = [], wire = [];
      pp.on('request', r => { if (r.url().startsWith('http')) wire.push({ url: r.url(), body: r.postData() || '' }); });
      await pp.route('**/api/push', async route => { pushes.push(JSON.parse(route.request().postData() || '{}')); await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
      await pp.clock.install({ time: new Date(2026, 10, 4, 9, 30) });
      await pp.goto(new URL('/?mode=own', base).href);
      // Steady evenings at 20:00 only: a call that would come earlier waits for the hour the owner is usually here.
      const steady = seed(); for (const d of Object.values(steady.days)) { d.sec = Array(24).fill(0); d.sec[20] = 600; d.first = d.last = 1230; }
      await pp.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, steady]);
      await pp.reload();
      await pp.getByLabel('Care controls').getByRole('button', { name: /^Pet / }).waitFor();
      await pp.waitForTimeout(500);
      await pp.evaluate(() => window.__hide());
      await pp.waitForFunction(() => true);
      for (let i = 0; i < 40 && !pushes.length; i++) await pp.waitForTimeout(100);
      assert(pushes.length >= 1, 'no reminder schedule was sent');
      for (const body of pushes) {
        assert(Object.keys(body).every(k => ['endpoint', 'revision', 'at', 'until', 'followupAt', 'followupUntil'].includes(k)), `unexpected fields in the schedule: ${Object.keys(body)}`);
        for (const [k, v] of Object.entries(body)) assert(k === 'endpoint' ? typeof v === 'string' : Number.isSafeInteger(v), `${k} is not a plain timestamp or number`);
        assert(!LEAK.test(JSON.stringify(body)), 'the schedule carried the memory');
      }
      for (const r of wire) assert(!LEAK.test(r.url) && !LEAK.test(r.body), `memory leaked to ${r.url} while reminders were on`);
      const first = pushes.find(b => b.at > 0); assert(first, 'no timed schedule was sent'); assert.equal(new Date(first.at).getHours() * 60 + new Date(first.at).getMinutes(), 20 * 60, 'the call did not wait for the usual hour');
      await pp.close();
    }
    assert.deepEqual(errors, []);
    console.log('rhythm stays private, travels in the backup file: pass');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
