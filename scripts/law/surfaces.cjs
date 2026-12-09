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
  if (await fold.count() && (await fold.first().isVisible())) { await fold.first().click({ timeout: 10000 }); await page.waitForTimeout(500); }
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
  { id: 'bedtime', route: '/?mode=play', steps: [click(/^Bedtime and wake options/)] },
  { id: 'photo-no-camera', route: '/?mode=play', steps: [click(/^Take a photo with/, { wait: 1500 })], dialog: true },
  { id: 'quiet', route: '/?mode=play', steps: [click('Quiet companion view')] },
  { id: 'park', route: '/?mode=play', steps: [click('Open Commons park', { wait: 1500 })] },
];

// Stress passes, each applied to the busiest surfaces (ids above).
module.exports.STRESS = {
  surfaces: ['play-care', 'own-choose', 'park', 'play-record'],
  passes: {
    'font-200': { init: () => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%'; }); } },
    'reduced-motion': { context: { reducedMotion: 'reduce' } },
    offline: { offline: true },
    'broken-art': { route: '**/dogs/**' },
  },
};
