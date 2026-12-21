// Every surface a player can reach, opened the way a player opens it: by accessible name.
// A step that cannot find its control fails the audit as "unreachable", so this list cannot rot quietly.
// `tab` opens a phone tab first when the tab strip is showing (desktop shows those panels side by side).

const click = (name, opts = {}) => async (page) => {
  await page.getByRole(opts.role || 'button', { name, exact: !!opts.exact }).first().click({ timeout: 10000 });
  await page.waitForTimeout(opts.wait ?? 500);
};
const tab = (name) => async (page) => {
  const t = page.getByRole('tab', { name, exact: true });
  if (await t.count() && (await t.first().isVisible())) { await t.first().click({ timeout: 10000 }); await page.waitForTimeout(400); }
};
// Mid widths fold the record into a "Record ›" row; open it when its tabs are not showing yet.
const record = async (page) => {
  await tab('Record')(page);
  if (await page.getByRole('tab', { name: /^Identity, / }).first().isVisible().catch(() => false)) return;
  const fold = page.getByRole('button', { name: /^Record/ });
  // Open the fold only if it is closed: clicking an open fold whose panel failed would hide its message.
  if (await fold.count() && (await fold.first().isVisible()) && (await fold.first().getAttribute('aria-expanded')) !== 'true') { await fold.first().click({ timeout: 10000 }); await page.waitForTimeout(500); }
};

// Change the saved Play dog the way the app stores it, then reload: states a player reaches with time.
const seed = (patch) => async (page) => {
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('canine_os_save_v3') || 'null')?.pets?.['expo-2021'], null, { timeout: 10000 });
  await page.evaluate((src) => {
    const key = 'canine_os_save_v3', save = JSON.parse(localStorage.getItem(key)), pet = save.pets['expo-2021'], now = Date.now();
    save.pets['expo-2021'] = { ...pet, ...new Function(`return (${src})`)()(now, pet) };
    localStorage.setItem(key, JSON.stringify(save));
  }, patch.toString());
  await page.reload();
  await page.waitForTimeout(1500);
};
// Adopt a dog under a given name and arrive at its home.
const adopt = (name) => async (page) => {
  await page.getByRole('textbox', { name: /name/i }).first().fill(name);
  await page.getByRole('button', { name: /^Bring .* home/ }).first().click({ timeout: 10000 });
  await page.waitForTimeout(2000);
};

// Plant a memory of the owner's last `n` days in the Play dog's rhythm key (src/domain/rhythm.ts), then reload.
// Owner-days start at 04:00 local, so the keys are built the way the app builds them.
const rhythm = (n) => async (page) => {
  await page.evaluate((count) => {
    const pad = (x) => String(x).padStart(2, '0'), now = new Date(), base = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < 4 ? 1 : 0), 12);
    const days = {};
    for (let i = 1; i <= count; i++) {
      const t = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i, 12), sec = Array(24).fill(0);
      sec[7] = 100; sec[8] = 40; sec[20] = 300 + i * 10; sec[21] = 700; if (i % 4 === 0) { sec[23] = 400; sec[0] = 200; }
      days[`${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`] = { sec, first: 450 + (i * 13) % 40, last: i % 4 === 0 ? 1520 : 1290, opens: 2 };
    }
    localStorage.setItem('tdc_rhythm_v1', JSON.stringify({ v: 1, since: Date.now() - count * 864e5, days }));
  }, n);
  await page.reload();
  await page.waitForTimeout(1500);
};

module.exports = [
  { id: 'entry', route: '/' },
  { id: 'entry-about', route: '/', steps: [click('Read about this project')], dialog: true },
  { id: 'own-choose', route: '/?mode=own' },
  { id: 'play-care', route: '/?mode=play' },
  { id: 'play-coach', route: '/?mode=play', steps: [tab('Coach')] },
  { id: 'play-record', route: '/?mode=play', steps: [record] },
  { id: 'play-commons', route: '/?mode=play', steps: [tab('Commons')] },
  { id: 'record-vaccines', route: '/?mode=play', steps: [record, click(/^Vaccines, /, { role: 'tab' })] },
  { id: 'record-parasites', route: '/?mode=play', steps: [record, click(/^Parasites, /, { role: 'tab' })] },
  { id: 'record-history', route: '/?mode=play', steps: [record, click(/^History, \d/, { role: 'tab' })] },
  { id: 'record-photos', route: '/?mode=play', steps: [record, click(/^Photos, /, { role: 'tab' })] },
  { id: 'care-help', route: '/?mode=play', steps: [click('How care works')] },
  { id: 'pantry', route: '/?mode=play', steps: [click('Open food pantry')] },
  { id: 'vitals', route: '/?mode=play', steps: [click(/^Inspect .* game vitals$/)] },
  { id: 'toys', route: '/?mode=play', steps: [click('Tricks and toys')] },
  { id: 'labels-on', route: '/?mode=play', steps: [click(/^Show control labels/)] },
  { id: 'history', route: '/?mode=play', steps: [click('History and care details')] },
  { id: 'noticed', route: '/?mode=play', steps: [rhythm(13), click('History and care details')] },
  { id: 'noticed-empty', route: '/?mode=play', steps: [click('History and care details')] },
  { id: 'noticed-sample', route: '/?mode=play', steps: [click('History and care details'), click('See an example week')] },
  { id: 'checkin-question', route: '/?mode=play', steps: [rhythm(5), seed((now) => { const d = new Date(now), p = (x) => String(x).padStart(2, '0'); return { wish: { day: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, kind: 'cups', done: true } }; })] },
  { id: 'bedtime', route: '/?mode=play', steps: [click(/^Bedtime and wake options/)] },
  { id: 'photo-no-camera', route: '/?mode=play', steps: [click(/^Take a photo with/, { wait: 1500 })], dialog: true },
  { id: 'quiet', route: '/?mode=play', steps: [click('Quiet companion view')] },
  { id: 'park', route: '/?mode=play', steps: [click('Open Commons park', { wait: 1500 })] },
  { id: 'park-roster', route: '/?mode=play', steps: [click('Open Commons park', { wait: 1500 }), click(/^\d+ dogs?$/)] },
  { id: 'park-watch', route: '/?mode=play', steps: [click('Open Commons park', { wait: 1500 }), click('Watch the park full screen', { wait: 1000 })] },
  { id: 'first-tip', route: '/?mode=play', steps: [click(/^Pet Expo$/, { wait: 800 })] },
  { id: 'coach-watch', route: '/?mode=play', steps: [tab('Coach'), click('Watch', { exact: true, wait: 800 })] },
  { id: 'sleeping', route: '/?mode=play', steps: [seed((now) => ({ sleep: { asleep: true, fellAsleepAt: now - 600000, wokenAt: null, wakeCount: 0, restlessness: 0.1 } }))] },
  { id: 'sick', route: '/?mode=play', steps: [seed((now) => ({ sick: true, sickSince: now - 3600000 }))] },
  { id: 'hungry', route: '/?mode=play', steps: [seed((now, pet) => ({ needs: { ...pet.needs, hunger: 6 } }))] },
  { id: 'own-name-long', route: '/?mode=own', steps: [adopt('Sawasdee-Krungthep-Mahan')] },
  { id: 'own-name-thai', route: '/?mode=own', steps: [adopt('เอ็กซ์โปผู้พิทักษ์ป่าใหญ่')] },
];

// Stress passes, each applied to the busiest surfaces (ids above).
module.exports.STRESS = {
  surfaces: ['play-care', 'own-choose', 'park', 'play-record'],
  passes: {
    'font-200': { init: () => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%'; }); } },
    'reduced-motion': { context: { reducedMotion: 'reduce' } },
    offline: { offline: true },
    'broken-art': { route: '**/dogs/**' },
    // Region code that cannot download fails into its own boxed message (F13), deterministically:
    // the offline pass waits for a settled page, so it no longer races these chunks (F34).
    'lost-chunks': {
      route: /\/assets\/(CoachPanel|RecordPanel|CommonsPanel)-[^/]+\.js$/,
      // An empty region only lowers receipts, so the boxed message is a hard law here.
      expect: { park: 'Commons could not load', 'play-record': 'Record could not load' },
    },
  },
};
