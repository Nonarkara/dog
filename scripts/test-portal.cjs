const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { extname, join } = require('node:path');
const { chromium, webkit } = require('playwright');

const archive = 'dist-portal/tama-dog-chi-play.zip';
const mount = '/html/1234567/';
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

async function listen(server) {
  await new Promise(resolve => server.listen(0, resolve));
  return server.address().port;
}

(async () => {
  const files = mkdtempSync(join(tmpdir(), 'tdc-portal-'));
  let browser, parent, container;
  try {
    execFileSync('unzip', ['-q', archive, '-d', files]);
    const requests = [];
    container = createServer((req, res) => {
      const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
      requests.push(pathname);
      if (!pathname.startsWith(mount)) return res.writeHead(404).end();
      const file = pathname.slice(mount.length);
      if (!/^[a-zA-Z0-9_./-]+$/.test(file) || file.split('/').includes('..')) {
        return res.writeHead(404).end();
      }
      try {
        const content = readFileSync(join(files, file));
        res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(content);
      } catch {
        res.writeHead(404).end();
      }
    });
    const contentOrigin = `http://127.0.0.1:${await listen(container)}`;
    const embed = `${contentOrigin}${mount}index.html?mode=own&park=pretend-park`;
    parent = createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html>
        <style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style>
        <iframe title="Tama-Dog-Chi" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads" src="${embed}"></iframe>`);
    });
    const host = `http://localhost:${await listen(parent)}`;
    browser = await (process.env.DOG_WEBKIT ? webkit.launch() : chromium.launch({
      channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome',
    }));
    for (const [width, height] of [[390, 844], [1024, 768], [1440, 900]]) {
      const page = await browser.newPage({ viewport: { width, height }, serviceWorkers: 'block' });
      const errors = [], foreign = [], sockets = [], failures = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('websocket', socket => sockets.push(socket.url()));
      page.on('request', request => {
        const origin = new URL(request.url()).origin;
        if (![host, contentOrigin, 'null'].includes(origin)) foreign.push(request.url());
      });
      page.on('response', response => {
        if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) failures.push(response.url());
      });
      await page.addInitScript(() => {
        for (const key of ['localStorage', 'sessionStorage', 'indexedDB']) {
          Object.defineProperty(window, key, { get() { throw new DOMException('Storage off', 'SecurityError'); } });
        }
      });
      await page.clock.setFixedTime(new Date(2026, 10, 22, 12));
      await page.goto(host);
      const frame = page.frameLocator('iframe');
      const pet = frame.getByLabel('Care controls').getByRole('button', { name: /^Pet Expo$/ });
      await pet.waitFor();
      const disclosure = frame.getByText('Progress lasts for this session.');
      await disclosure.waitFor();
      assert(await disclosure.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'The session notice fits');
      const link = frame.getByRole('link', { name: /Open the full Tama-Dog-Chi/ });
      assert.equal(await link.getAttribute('href'), 'https://dog.nonarkara.org/');
      assert.equal(await link.getAttribute('target'), '_blank');
      const scene = frame.locator('.stage-canvas');
      await scene.waitFor();
      assert(await scene.evaluate(el => el.clientHeight >= innerHeight / 2), `Dog gets half the screen at ${width}px`);
      const trust = frame.getByRole('progressbar', { name: /^Trust,/ });
      const startingTrust = Number(await trust.getAttribute('aria-valuenow'));
      await pet.click();
      await frame.locator('[data-first-tip="pet"]').waitFor();
      await frame.getByRole('button', { name: 'Got it, close this tip' }).click();
      await pet.waitFor();
      const changedTrust = frame.locator(`[role="progressbar"][aria-label^="Trust,"]:not([aria-valuenow="${startingTrust}"])`);
      await changedTrust.waitFor();
      assert(Number(await trust.getAttribute('aria-valuenow')) > startingTrust);
      assert.equal(await frame.getByText(/Could not save this action/).count(), 0);

      if (width < 1024) await frame.getByRole('tab', { name: 'Coach', exact: true }).click();
      await frame.getByRole('button', { name: 'PRACTICE', exact: true }).waitFor();
      await frame.getByRole('button', { name: 'Open Commons park' }).click();
      await frame.locator('.park-world canvas[data-motion-ready="true"]').waitFor();
      assert.equal(await frame.getByRole('button', { name: 'Invite a friend to this park' }).count(), 0);
      await frame.getByRole('button', { name: 'Back to dog' }).click();
      await pet.waitFor();
      if (width === 390) {
        await page.reload();
        await pet.waitFor();
        assert.equal(Number(await trust.getAttribute('aria-valuenow')), startingTrust, 'Reload starts a new session');
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(foreign, []);
      assert.deepEqual(sockets, []);
      assert.deepEqual(failures, []);
      if (process.env.DOG_EVIDENCE) await page.screenshot({ path: `${process.env.DOG_EVIDENCE}/${width}.png` });
      await page.close();
    }
    assert(requests.every(path => path.startsWith(mount)), 'The game stays under the CDN subpath');
    assert(requests.some(path => path.includes('/dogs/motion/')), 'The actual dog motion loaded');
    assert(requests.some(path => path.endsWith('/fonts/non-architecture.woff2')), 'Handwriting loaded');
    console.log('PASS extracted ZIP in a cross-site frame, storage disabled, pet, Coach, park, home, bundled media and zero game backend traffic');
  } finally {
    await browser?.close();
    parent?.close();
    container?.close();
    rmSync(files, { force: true, recursive: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
