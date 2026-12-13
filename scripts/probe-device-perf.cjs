/* Device/performance evidence probe (Slice B, report-only — never a gate).
 *
 * Measures, in whatever browser it is pointed at:
 *   - frame pacing: rAF gaps over active home and park samples (p50/p95/max, >40 ms share)
 *   - first-touch proxy: touch to accepted pet and visible SVG heart state (pet guard is 2.3 s, so taps are spaced)
 *   - park arrival cost: cold / warm / constrained-network time to first accepted pet, plus encoded bytes (CDP)
 *   - paw-drift proxy: contact-ellipse and box-baseline movement after a planted stop at two depths.
 *     The painted toe itself is a human check on the saved stop-*.png frames — this harness never
 *     claims it. Run it on a named physical phone (see design/device-evidence-protocol-2026-12-13.md)
 *     for the numbers that close the open items in design/hardening-probe-2026-12-13.md.
 *
 * Usage: DOG_URL=http://localhost:4173 node scripts/probe-device-perf.cjs
 * Evidence: DOG_EVIDENCE (default /tmp/dog-device-perf)
 */
const { chromium } = require('playwright');
const fs = require('node:fs');
const base = (process.env.DOG_URL || 'http://localhost:4173').replace(/\/$/, '');
const out = process.env.DOG_EVIDENCE || '/tmp/dog-device-perf';
fs.mkdirSync(out, { recursive: true });

const stats = (xs) => {
  if (!xs.length) return { n: 0 };
  const s = [...xs].sort((a, b) => a - b);
  const at = (p) => +(s[Math.min(s.length - 1, Math.floor(p * s.length))] || 0).toFixed(1);
  return { n: s.length, p50: at(0.5), p95: at(0.95), max: +s[s.length - 1].toFixed(1), over40ms: s.filter((x) => x > 40).length };
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function noonPage(ctx) {
  // Date frozen at noon so the own dog is awake (night probes would sleep
  // through steering/pets); performance.now and rAF keep real time, which
  // the experiment in this commit series verified (3010 ms perf delta).
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(2026, 10, 4, 12));
  return page;
}

async function pace(page, seconds) {
  await page.evaluate(() => {
    window.__gaps = []; window.__paceOn = true;
    let last = performance.now();
    const loop = (t) => { window.__gaps.push(t - last); last = t; if (window.__paceOn) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  await sleep(seconds * 1000); // node-side: page.waitForTimeout advances the virtual clock
  return page.evaluate(() => { window.__paceOn = false; return window.__gaps.slice(1); });
}

async function parkState(page) {
  return page.evaluate(() => {
    const c = document.querySelector('.park-world canvas');
    const boxes = JSON.parse(c?.dataset.dogBoxes || '[]');
    return {
      frames: +c?.dataset.frames || 0, dogWidth: +c?.dataset.dogWidth || 0,
      dogWorldX: +c?.dataset.dogWorldX || 0, dogWorldY: +c?.dataset.dogWorldY || 0,
      speed: +c?.dataset.speed || 0, pose: c?.dataset.artPose || '',
      focusX: +c?.dataset.focusX || 0, focusY: +c?.dataset.focusY || 0,
      lastPet: Number.isFinite(+c?.dataset.lastPet) ? +c.dataset.lastPet : 0,
      cw: c?.clientWidth || 0, ch: c?.clientHeight || 0,
      paws: JSON.parse(c?.dataset.paws || '[]'),
      boxes: boxes.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h })),
    };
  });
}

async function openPark(page) {
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Open Commons park' }).click();
  await page.waitForFunction(() => JSON.parse(document.querySelector('.park-world canvas')?.dataset.dogBoxes || '[]').length >= 4, null, { timeout: 60000 });
  return Date.now() - t0;
}

async function petOnce(page) {
  let misses = 0;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const before = await parkState(page);
    const onScreen = before.boxes.filter(b => b.x > 10 && b.x < before.cw - 10 && b.y > 10 && b.y < before.ch - 10);
    const target = onScreen.find(b => b.id.startsWith('you-')) ?? onScreen.find(b => b.id.startsWith('pack-'));
    if (!target) throw new Error('no dog boxes to pet');
    const rect = await page.locator('.park-world canvas').boundingBox();
    await page.evaluate(lastPet => {
      const canvas = document.querySelector('.park-world canvas');
      const park = canvas.closest('.park-world');
      window.__petSample = new Promise(resolve => {
        let touch;
        const started = event => { if (event.pointerType === 'touch') touch = performance.now(); };
        const done = value => {
          clearTimeout(timeout);
          observer.disconnect();
          park.removeEventListener('pointerdown', started, true);
          resolve(value);
        };
        const observer = new MutationObserver(() => {
          if (touch !== undefined && +canvas.dataset.lastPet > lastPet &&
              park.querySelector('.park-pet-heart[opacity="1"]')) {
            done(+(performance.now() - touch).toFixed(1));
          }
        });
        observer.observe(canvas, { attributes: true, attributeFilter: ['data-last-pet'] });
        park.addEventListener('pointerdown', started, true);
        const timeout = setTimeout(() => done(null), 1600);
      });
    }, before.lastPet);
    await page.touchscreen.tap(rect.x + target.x, rect.y + target.y - target.h / 2);
    const ms = await page.evaluate(() => window.__petSample);
    if (ms !== null) return { ms, attempts: attempt, misses };
    misses++;
    await sleep(2400);
  }
  throw new Error('pet touch never landed after three attempts: ' + JSON.stringify(await parkState(page)));
}

async function trackBytes(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  let bytes = 0;
  cdp.on('Network.responseReceived', (e) => { bytes += e.response?.encodedDataLength || 0; });
  return () => bytes;
}

(async () => {
  const browser = await chromium.launch({
    channel: process.env.DOG_BUNDLED_CHROMIUM ? undefined : 'chrome', headless: true,
    args: process.env.DOG_NATIVE_GL ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const report = { generatedAt: new Date().toISOString(), base, hardware: 'desktop Chromium, touch emulated', errors: [] };
  try {
    // ---- Cold session: home pacing, then park arrival + touch + drift proxy.
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await noonPage(ctx);
    page.setDefaultTimeout(60000);
    page.on('pageerror', (e) => report.errors.push(e.message));
    const bytes = await trackBytes(page);
    const tHome = Date.now();
    await page.goto(base + '/?mode=play');
    await page.waitForFunction(() => +document.querySelector('.region-stage canvas')?.dataset.frames > 5, null, { timeout: 60000 });
    report.home = { timeToFrames: Date.now() - tHome, bytesThroughHome: bytes(), bytesNote: 'CDP encodedDataLength sum; localhost preview undercounts vs live origin', pacing20s: stats(await pace(page, 20)) };
    report.fixture = 'Date frozen at noon via page.clock (dog awake); performance.now/rAF real-time';

    const tPark = Date.now();
    const parkMs = await openPark(page);
    report.parkCold = { openMs: parkMs, totalMs: Date.now() - tPark, bytesThroughPark: bytes() };

    const coldTouch = await petOnce(page);
    report.parkCold.touch = coldTouch;
    await sleep(2400);

    // Drift proxy at two depths: steer back (w) and stop; steer front (s) and stop.
    const stops = {};
    for (const [label, key] of [['back', 'w'], ['front', 's']]) {
      if ((await parkState(page)).pose === 'sleep') {
        // Night probe: steering is ignored while the own dog sleeps. Record
        // honestly; the daytime/phone run captures the real stop sequence.
        await page.screenshot({ path: `${out}/stop-${label}.png` });
        stops[label] = { unavailable: 'own dog asleep at probe clock time — no steering, no drift sample', dogWidthPx: (await parkState(page)).dogWidth };
        continue;
      }
      await page.keyboard.down(key);
      await sleep(4000);
      await page.keyboard.up(key);
      const samples = [];
      for (const wait of [0, 300, 600]) {
        if (wait) await sleep(wait);
        samples.push(await parkState(page));
      }
      await page.screenshot({ path: `${out}/stop-${label}.png` });
      const settled = samples[samples.length - 1];
      // dataset.paws entries are [cx, cy, inContact] tuples (IllustratedPark.tsx contacts).
      const pawDriftWorld = samples[0].paws.map((p, i) => {
        const q = settled.paws[i];
        return q ? +Math.hypot(p[0] - q[0], p[1] - q[1]).toFixed(2) : null;
      });
      stops[label] = {
        dogWidthPx: settled.dogWidth, speed: settled.speed, pose: settled.pose,
        pawCounts: samples.map((s) => s.paws.length),
        contactDriftWorld: pawDriftWorld,
        note: 'rig-contact proxy in world units; painted toe = human check on stop-' + label + '.png',
      };
    }
    report.pawProxy = { ...stops, paintedToe: 'OPEN — human toe-to-floor-mark comparison of stop-back.png / stop-front.png required' };

    // Touch latency: pet guard on the own dog is 2.3 s between accepted pets.
    const taps = [], tapAttempts = [];
    for (let i = 0; i < 30; i++) {
      const tap = await petOnce(page);
      taps.push(tap.ms); tapAttempts.push(tap.attempts);
      await sleep(2400);
    }
    report.touch = {
      via: 'emulated touch pointerdown to renderer publishing the accepted pet and visible SVG heart, sampled in page before composition',
      coldFirstMs: coldTouch.ms,
      coldMisses: coldTouch.misses,
      ...stats(taps),
      values: taps,
      attempts: tapAttempts,
      misses: tapAttempts.reduce((count, n) => count + n - 1, 0),
    };
    report.pacingPark20s = stats(await pace(page, 20));

    // ---- Warm: reload same context, park again, first pet.
    await page.reload();
    await page.waitForFunction(() => +document.querySelector('.region-stage canvas')?.dataset.frames > 5, null, { timeout: 60000 });
    const warmOpen = await openPark(page);
    const warmTap = await petOnce(page);
    report.parkWarm = { openMs: warmOpen, firstPetMs: warmTap.ms, firstPetAttempts: warmTap.attempts };

    // ---- Constrained: fresh context, throttled network, first pet.
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page2 = await noonPage(ctx2);
    page2.setDefaultTimeout(90000);
    page2.on('pageerror', (e) => report.errors.push(e.message));
    const cdp2 = await ctx2.newCDPSession(page2);
    await cdp2.send('Network.enable');
    await cdp2.send('Network.emulateNetworkConditions', {
      offline: false, latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8,
    });
    let bytes2 = 0;
    cdp2.on('Network.responseReceived', (e) => { bytes2 += e.response?.encodedDataLength || 0; });
    const t2 = Date.now();
    await page2.goto(base + '/?mode=play', { waitUntil: 'load' });
    await page2.waitForFunction(() => +document.querySelector('.region-stage canvas')?.dataset.frames > 5, null, { timeout: 90000 });
    const constrainedOpen = await openPark(page2);
    report.parkConstrained = {
      openMs: constrainedOpen, totalMs: Date.now() - t2, bytes: bytes2,
      firstPet: await petOnce(page2),
      profile: '1.6 Mbps down / 750 kbps up, 150 ms RTT (CDP emulation, not a phone radio)',
    };

    report.thresholds = { frameP95Ms: 40, touchP95Ms: 100, paintedToeDriftPxAt200pxDog: 3 };
    report.verdict = {
      pacing: (report.pacingPark20s.p95 ?? 99) <= 40 ? 'within 40 ms p95 in this browser' : 'over 40 ms p95 in this browser — see clip/trace follow-up',
      touch: (report.touch.p95 ?? 999) <= 100 ? 'within 100 ms p95 in this browser' : 'over 100 ms p95 in this browser',
      hardware: 'Desktop automation. rAF and DOM timestamps are proxies. See the separate named-phone protocol for presented frames and physical touch.',
    };
  } finally {
    fs.writeFileSync(out + '/report.json', JSON.stringify(report, null, 2));
    await browser.close();
  }
  console.log('device-perf probe:', JSON.stringify({
    home: report.home, parkCold: report.parkCold, parkWarm: report.parkWarm,
    parkConstrained: report.parkConstrained, pacingPark20s: report.pacingPark20s,
    touch: report.touch && { n: report.touch.n, p95: report.touch.p95 }, pawProxy: report.pawProxy,
    verdict: report.verdict, errors: report.errors,
  }, null, 1));
  console.log('report:', out + '/report.json');
})().catch((e) => { console.error(e); process.exit(1); });
