// Photo booth under the production content policy: Share hands over the picture (it fetched a blob: URL the policy blocks),
// and Retake brings the camera back, so a second, different picture can be taken and shared.
const { chromium } = require('playwright');
const assert = require('assert/strict');
const url = process.env.DOG_URL || 'http://127.0.0.1:4178/?mode=play';
(async () => {
  const b = await chromium.launch({ channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    window.shared = []; window.blocked = [];
    document.addEventListener('securitypolicyviolation', (e) => window.blocked.push(`${e.effectiveDirective} ${e.blockedURI}`));
    navigator.canShare = () => true;
    navigator.share = async ({ files: [f] }) => { const sha = new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer())).join(); window.shared.push({ type: f.type, size: f.size, sha }); };
  });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.setFixedTime(new Date(2026, 10, 4, 12));
  const policy = (await p.goto(url)).headers()['content-security-policy'];
  assert(policy?.includes("connect-src 'self'"), 'the page must be served with the production policy, or this test proves nothing');
  await p.getByRole('button', { name: /^Take a photo with/ }).click();
  const takeAndShare = async (n) => {
    await p.waitForFunction(() => document.querySelector('dialog[aria-label^="Photo booth"] video')?.videoWidth > 0, null, { timeout: 5000 }).catch(() => { throw new Error(`photo ${n}: no live camera`); });
    await p.getByRole('button', { name: 'Take the photo' }).click();
    await p.getByRole('button', { name: 'Share', exact: true }).click();
    await p.waitForFunction((n) => window.shared.length >= n || window.blocked.length, n, { timeout: 5000 });
  };
  await takeAndShare(1);
  await p.getByRole('button', { name: 'Retake', exact: true }).click();
  await p.getByRole('button', { name: 'Paw', exact: true }).click();
  await takeAndShare(2);
  const { shared, blocked } = await p.evaluate(() => ({ shared: window.shared, blocked: window.blocked }));
  assert.deepEqual(blocked, []);
  assert.equal(shared.length, 2);
  for (const s of shared) { assert.equal(s.type, 'image/jpeg'); assert(s.size > 10000, `shared picture is ${s.size} bytes`); }
  assert.notEqual(shared[0].sha, shared[1].sha, 'the second share sent the first picture');
  assert.deepEqual(errors, []);
  await b.close();
  console.log('photo booth share: pass');
})().catch((e) => { console.error(e); process.exit(1); });
