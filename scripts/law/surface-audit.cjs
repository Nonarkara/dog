// Rendered law: every surface in surfaces.cjs, five widths, plus stress passes.
// Hard laws fail at once. Receipt numbers (design/surface-receipt.json) may only fall.
//   node scripts/law/surface-audit.cjs --dir dist            (CI: serves dist on a free port)
//   node scripts/law/surface-audit.cjs --base https://dog.nonarkara.org
//   --write       record new surfaces and improvements in the receipt (never raises a number)
//   --shots       save screenshots to .audit/law/<date>/
//   --only=id,id  limit to some surfaces
//   --inject-css="..." / --inject-js="..."  change the page before measuring, to prove a law fails
//                 (falsification only; @layer !important rules beat injected CSS, so radius needs --inject-js)
const { createServer } = require('node:http');
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { extname, join, resolve } = require('node:path');
const { chromium } = require('playwright');
const SURFACES = require('./surfaces.cjs');
const { CSP_POLICY } = require('../../worker/security.ts'); // Node 24 strips the types

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : undefined);
const has = (k) => process.argv.includes(`--${k}`);
const WIDTHS = [[320, 568], [390, 844], [768, 1024], [1024, 768], [1440, 900]];
const RECEIPT = 'design/surface-receipt.json';
const TODAY = new Date().toISOString().slice(0, 10);
const BANNED_FACE = /^(roboto|inter|poppins|montserrat|open sans|lato|dm sans|space grotesk|geist|plus jakarta sans|manrope|nunito|outfit|sora|syne|satoshi|sarabun)$|looped/i;
// Slack for numbers that move a pixel between identical loads (animated dog, font hinting).
// prose is measured with canvas text metrics, which differ by a few ch between macOS and Linux fonts.
const SLACK = { sizes: 0, dense: 0, prose: 5, gap: 2, height: 0.02 };

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json' };
function serve(dir) {
  const root = resolve(dir);
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = join(root, p);
    if (!f.startsWith(root) || !existsSync(f) || p.endsWith('/')) f = join(root, 'index.html');
    res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream', 'content-security-policy': CSP_POLICY }).end(readFileSync(f));
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r([server, `http://127.0.0.1:${server.address().port}`])));
}

// Runs inside the page. Returns hard-law hits and receipt numbers.
function measure({ banned }) {
  const BANNED = new RegExp(banned, 'i');
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity > 0; };
  const sel = (e) => { let s = e.tagName.toLowerCase(); if (e.id) s += `#${e.id}`; else if (typeof e.className === 'string' && e.className.trim()) s += '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.'); const n = e.getAttribute('aria-label') || e.textContent?.trim().slice(0, 24); return n ? `${s} "${n.replace(/\s+/g, ' ')}"` : s; };
  const hits = []; const hit = (rule, e, m) => hits.push({ rule, selector: typeof e === 'string' ? e : sel(e), measurement: m });
  const doc = document.documentElement, W = innerWidth, H = innerHeight;
  const over = doc.scrollWidth - W; if (over > 2) hit('overflow', 'document', `${over}px wider than ${W}`);

  const all = [...document.querySelectorAll('body *')].filter((e) => !e.closest('svg') || e.tagName === 'svg').filter(vis);
  const sizes = new Set(); let prose = 0;
  for (const e of all) {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    const rad = parseFloat(s.borderTopLeftRadius) || 0;
    const circle = Math.abs(r.width - r.height) <= 1 && rad >= Math.min(r.width, r.height) / 2 - 0.5; // pills are not circles
    if (rad > 0.5 && !circle) hit('radius', e, `${s.borderTopLeftRadius} on ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (s.boxShadow !== 'none' && !s.boxShadow.split(/,(?![^(]*\))/).every((l) => l.includes('inset'))) hit('shadow', e, s.boxShadow.slice(0, 50));
    if (/gradient\(/.test(s.backgroundImage)) hit('gradient', e, s.backgroundImage.slice(0, 50));
    // ::before / ::after paint like elements: the same three laws apply to them.
    for (const pe of ['::before', '::after']) {
      const ps = getComputedStyle(e, pe);
      if (ps.content === 'none' || ps.content === 'normal' || ps.display === 'none') continue;
      const pw = parseFloat(ps.width) || 0, ph = parseFloat(ps.height) || 0, pr = parseFloat(ps.borderTopLeftRadius) || 0;
      if (pr > 0.5 && !(Math.abs(pw - ph) <= 1 && pr >= Math.min(pw, ph) / 2 - 0.5)) hit('radius', e, `${pe} ${ps.borderTopLeftRadius} on ${Math.round(pw)}x${Math.round(ph)}`);
      if (ps.boxShadow !== 'none' && !ps.boxShadow.split(/,(?![^(]*\))/).every((l) => l.includes('inset'))) hit('shadow', e, `${pe} ${ps.boxShadow.slice(0, 44)}`);
      if (/gradient\(/.test(ps.backgroundImage)) hit('gradient', e, `${pe} ${ps.backgroundImage.slice(0, 44)}`);
    }
    const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
    // Panels hide sideways overflow, so a box too wide for its panel is cut off instead of scrolling the page.
    // (Text truncation is judged by clipped-text below.)
    if (!text && (s.overflowX === 'hidden' || s.overflowX === 'clip') && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 2) hit('clipped-box', e, `${e.scrollWidth}>${e.clientWidth}`);
    // Panels hide sideways overflow, so content that is too wide is cut off instead of scrolling the page.
    if (!text || r.width <= 2 || r.height <= 2) continue; // visually hidden (sr-only) text is not clipped text
    if (parseFloat(s.fontSize) > 0) sizes.add(s.fontSize); // 0 px text is hidden (a ::before shows the label), not a size
    const face = s.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
    if (BANNED.test(face)) hit('banned-font', e, face);
    // Clipped text passes only when the cut shows (an ellipsis, which a flex or grid box never draws)
    // and the full text is one hover or reader away. A title alone does nothing on touch.
    if (s.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 2) {
      const shown = s.textOverflow === 'ellipsis' && !/flex|grid/.test(s.display);
      const full = e.closest('[title]')?.title || e.getAttribute('aria-label') || '', bare = (x) => x.replace(/[^\p{L}\p{N}]+/gu, '');
      if (!shown || !bare(full).includes(bare(e.textContent).slice(0, 40))) hit('clipped-text', e, `${e.scrollWidth}>${e.clientWidth}${shown ? '' : ' (no ellipsis)'}`);
    }
    if (e.textContent.trim().length > 80 && /^(block|list-item|flow-root)$/.test(s.display)) {
      const c = document.createElement('canvas').getContext('2d'); c.font = `${s.fontSize} ${s.fontFamily}`;
      prose = Math.max(prose, Math.round((r.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)) / c.measureText('0').width));
    }
  }

  // While a modal is open the page behind it is inert: only the modal's own controls can be covered.
  const modal = [...document.querySelectorAll('dialog,[aria-modal=true]')].find((d) => (d.matches(':modal') || d.getAttribute('aria-modal') === 'true') && vis(d));
  let dense = 0;
  const placed = [];
  const controls = [...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch]')].filter(vis);
  for (const e of controls) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    const inlineLink = e.tagName === 'A' && s.display === 'inline' && e.parentElement && e.parentElement.textContent.trim().length > e.textContent.trim().length;
    if (inlineLink || r.width <= 2 || r.height <= 2) continue; // a visually hidden input is operated through its label
    if ((modal && !modal.contains(e)) || e.closest('[inert]')) continue; // an inert control cannot be reached or covered
    // Two controls whose boxes cross: the centre test above misses an edge laid over an edge (F14, review 2).
    // Compare what is shown: each box clipped by every ancestor that clips (a scrolled list hides its rows).
    // Only ancestors on the containing-block chain clip: an absolute box escapes static ones.
    let vr = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }, pos = s.position;
    for (let a = e.parentElement; a && a !== document.body && pos !== 'fixed'; a = a.parentElement) {
      const as = getComputedStyle(a);
      if (pos === 'absolute' && as.position === 'static') continue;
      pos = as.position;
      if (as.overflow === 'visible') continue;
      const ar = a.getBoundingClientRect();
      vr = { left: Math.max(vr.left, ar.left), top: Math.max(vr.top, ar.top), right: Math.min(vr.right, ar.right), bottom: Math.min(vr.bottom, ar.bottom) };
    }
    for (const [o, or] of vr.right - vr.left > 2 && vr.bottom - vr.top > 2 ? placed : []) {
      if (o.contains(e) || e.contains(o)) continue;
      const dx = Math.min(vr.right, or.right) - Math.max(vr.left, or.left), dy = Math.min(vr.bottom, or.bottom) - Math.max(vr.top, or.top);
      if (dx > 2 && dy > 2) hit('overlap', e, `${Math.round(dx)}x${Math.round(dy)} over ${sel(o)}`);
    }
    if (vr.right - vr.left > 2 && vr.bottom - vr.top > 2) placed.push([e, vr]);
    // The hit area is not the visual box: an absolutely placed ::before/::after with negative insets
    // takes taps for its control (a 20 px dot with a 26 px hit area passes the 24 px floor).
    let hw = r.width, hh = r.height;
    for (const pe of ['::before', '::after']) {
      const ps = getComputedStyle(e, pe);
      if (ps.content === 'none' || ps.content === 'normal' || ps.display === 'none' || ps.position !== 'absolute' || ps.pointerEvents === 'none') continue;
      const out = (v) => Math.max(0, -(parseFloat(v) || 0));
      hw = Math.max(hw, r.width + out(ps.left) + out(ps.right)); hh = Math.max(hh, r.height + out(ps.top) + out(ps.bottom));
    }
    if (hw < 24 || hh < 24) hit('target-floor', e, `${Math.round(r.width)}x${Math.round(r.height)}${hw > r.width || hh > r.height ? ` (hit ${Math.round(hw)}x${Math.round(hh)})` : ''}`);
    if (Math.min(r.width, r.height) < 32) dense++;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx >= W || cy >= H || s.pointerEvents === 'none' || e.disabled) continue;
    // A control scrolled out of its own scroll area is not covered; it is just not in view.
    let inView = true;
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflow === 'visible') continue;
      const ar = a.getBoundingClientRect();
      if (cx < ar.left || cx > ar.right || cy < ar.top || cy > ar.bottom) { inView = false; break; }
    }
    if (!inView) continue;
    const top = document.elementFromPoint(cx, cy);
    // data-tap-through="canvas": the stage canvas lies over this control on purpose and forwards taps that
    // miss the dog to it (IllustratedDog.tsx, pointerdown). Only a canvas may cover such a control.
    const through = e.dataset.tapThrough === 'canvas' && top && top.tagName === 'CANVAS';
    if (top && top !== e && !e.contains(top) && !top.contains(e) && !through) hit('occluded', e, `covered by ${sel(top)}`);
  }
  return { hits, receipt: { sizes: sizes.size, dense, prose, height: Math.round((doc.scrollHeight / H) * 100) / 100 } };
}

// Settled: visible text and element count unchanged for 1 s (capped at 10 s). The dog's own motion is
// canvas and transforms, so it does not count. Measuring earlier made stress receipts depend on timing (F34).
const settle = (page) => page.waitForFunction(() => {
  const sig = `${document.body.innerText.length}:${document.getElementsByTagName('*').length}`;
  if (window.__lawSig !== sig) { window.__lawSig = sig; window.__lawAt = performance.now(); }
  return performance.now() - window.__lawAt > 1000;
}, null, { polling: 200, timeout: 10000 }).then(() => true, () => false);
const unsettled = new Set(); // renders measured at the 10 s cap: printed, so a page that never settles is a visible cost

async function auditOne(browser, base, surface, [w, h], pass, shots) {
  const p = pass ? SURFACES.STRESS.passes[pass] : {};
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(p.context || {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !pass) errors.push(m.text()); });
  await page.clock.setFixedTime(new Date(2026, 10, 4, 12)); // the dog sleeps at night
  if (p.init) await page.addInitScript(p.init);
  if (p.route) await page.route(p.route, (r) => r.abort());
  const id = pass ? `${surface.id}+${pass}` : surface.id;
  const out = { id, w, hits: [], receipt: null };
  try {
    await page.goto(base + surface.route, { waitUntil: p.offline ? 'networkidle' : 'load' });
    await page.waitForTimeout(1800);
    // Offline means the connection drops after the page has finished loading, not during it.
    if (p.offline) { if (!await settle(page)) unsettled.add(`${id}@${w}`); await ctx.setOffline(true); }
    let opener = null;
    for (const step of surface.steps || []) await step(page);
    if (!await settle(page)) unsettled.add(`${id}@${w}`);
    if (surface.dialog) opener = await page.evaluate(() => document.activeElement && document.activeElement.outerHTML.slice(0, 80));
    if (arg('inject-js')) { await page.evaluate(arg('inject-js')); await page.waitForTimeout(100); } // falsification only
    if (arg('inject-css')) { await page.addStyleTag({ content: arg('inject-css') }); await page.waitForTimeout(100); } // falsification only
    await page.addScriptTag({ path: join(__dirname, '../spatial/spatial-probe.js') });
    const probe = await page.evaluate(() => window.__SPATIAL_MEASURE__('law', innerWidth, document));
    const m = await page.evaluate(measure, { banned: BANNED_FACE.source });
    out.hits = m.hits;
    const want = p.expect?.[surface.id];
    if (want && !(await page.getByRole('alert').filter({ hasText: want }).getByRole('button', { name: 'Try again' }).count())) out.hits.push({ rule: 'missing-message', selector: '[role=alert]', measurement: `no "${want}" alert with Try again` });
    // A screen with almost nothing on it is a crash, whatever the console says. No excuse covers it.
    const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, '').length);
    if (text < 20) out.hits.push({ rule: 'blank', selector: 'body', measurement: `${text} visible characters` });
    out.receipt = { ...m.receipt, gap: Math.max(0, ...(probe.findings || []).filter((f) => f.kind === 'dead' || f.kind === 'hole').map((f) => f.metric)) };
    if (shots) { mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, `${id}@${w}.png`) }); }
    if (surface.dialog) {
      const open = () => page.evaluate(() => !![...document.querySelectorAll('[role=dialog],dialog[open],[aria-modal=true]')].find((d) => d.getClientRects().length));
      if (await open()) {
        await page.keyboard.press('Escape'); await page.waitForTimeout(500);
        if (await open()) out.hits.push({ rule: 'dialog-escape', selector: 'dialog', measurement: 'still open after Escape' });
        else if (opener) {
          const back = await page.evaluate(() => document.activeElement && document.activeElement.outerHTML.slice(0, 80));
          if (back !== opener && /^<body/.test(back || '<body')) out.hits.push({ rule: 'dialog-escape', selector: 'focus', measurement: 'focus not returned to opener' });
        }
      }
    }
  } catch (e) {
    out.hits.push({ rule: 'unreachable', selector: id, measurement: (process.env.LAW_DEBUG ? e.message.split('\n').slice(-6).join(' | ') : e.message.split('\n')[0]).slice(0, 400) });
  }
  for (const e of errors) out.hits.push({ rule: 'console-error', selector: 'page', measurement: e.slice(0, 120) });
  await ctx.close();
  return out;
}

(async () => {
  let server, base = arg('base');
  if (!base) [server, base] = await serve(arg('dir') || 'dist');
  const only = arg('only')?.split(',');
  const shots = has('shots') ? `.audit/law/${TODAY}` : null;
  const browser = await chromium.launch(process.env.DOG_BUNDLED_CHROMIUM ? {} : { channel: 'chrome' }).catch(() => chromium.launch());
  const jobs = [];
  for (const s of SURFACES) if (!only || only.includes(s.id)) for (const vp of WIDTHS) jobs.push([s, vp, null]);
  for (const id of SURFACES.STRESS.surfaces) for (const pass of Object.keys(SURFACES.STRESS.passes)) {
    const s = SURFACES.find((x) => x.id === id);
    if (!only || only.includes(id)) for (const vp of [WIDTHS[1], WIDTHS[4]]) jobs.push([s, vp, pass]);
  }
  const results = []; let next = 0;
  // A 2-core CI runner times out clicks with six browsers at once; a step that still fails after one
  // fresh retry is reported as unreachable, and every retry is printed so flakiness stays visible.
  const workers = process.env.CI ? 2 : 6, retried = [];
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      let r = await auditOne(browser, base, ...j, shots);
      if (r.hits.some((h) => h.rule === 'unreachable')) { retried.push(`${r.id}@${r.w}`); r = await auditOne(browser, base, ...j, shots); }
      results.push(r);
    }
  }));
  await browser.close(); server?.close();

  const file = existsSync(RECEIPT) ? JSON.parse(readFileSync(RECEIPT, 'utf8')) : { note: '', receipt: {}, known: [] };
  const known = file.known || [];
  // A known entry must name what it excuses: a selector substring, a measurement pattern, or both.
  // `surfaces` and `widths` are lists, or '*'. Broad excuses are how a gate goes quiet.
  for (const x of known) if (!x.selector && !x.match) { console.error(`known entry for ${x.rule} (${x.finding}) names no selector or match`); process.exit(1); }
  const inList = (list, v) => list === '*' || (Array.isArray(list) && list.includes(v));
  const covers = (x, h, r) => h.rule !== 'blank' && x.rule === h.rule && inList(x.surfaces, r.id) && inList(x.widths, r.w)
    && (!x.selector || h.selector.includes(x.selector)) && (!x.match || new RegExp(x.match).test(h.measurement));
  const fails = [], noted = [], worse = [];
  for (const r of results.sort((a, b) => a.id.localeCompare(b.id) || a.w - b.w)) {
    const key = `${r.id}@${r.w}`;
    for (const h of r.hits) {
      const k = known.find((x) => covers(x, h, r));
      if (k) k.used = true;
      const line = `${key}  ${h.rule}  ${h.selector}  ${h.measurement}`;
      if (k && k.expires >= TODAY) noted.push(`${line}  [known ${k.finding}, expires ${k.expires}]`);
      else fails.push(k ? `${line}  [known ${k.finding} EXPIRED ${k.expires}]` : line);
    }
    if (!r.receipt) continue;
    const was = file.receipt[key];
    if (!was) { if (!has('write')) worse.push(`${key}: no receipt record (run with --write and commit it)`); else file.receipt[key] = r.receipt; continue; }
    for (const [m, v] of Object.entries(r.receipt)) {
      if (!(m in was)) { if (has('write')) was[m] = v; else worse.push(`${key}: ${m} has no receipt value`); }
      else if (v > was[m] + SLACK[m]) worse.push(`${key}: ${m} ${was[m]} -> ${v}`);
      else if (has('write') && v < was[m]) was[m] = v;
    }
  }
  // A receipt record whose surface no longer renders is coverage lost, not a fix.
  if (!arg('only')) { const rendered = new Set(results.map((r) => `${r.id}@${r.w}`)); for (const k of Object.keys(file.receipt)) if (!rendered.has(k)) worse.push(`${k}: has a receipt but was not rendered`); }
  if (has('write')) { file.receipt = Object.fromEntries(Object.entries(file.receipt).sort()); writeFileSync(RECEIPT, JSON.stringify(file, null, 2) + '\n'); }

  console.log(`surface law: ${results.length} renders (${SURFACES.length} surfaces x ${WIDTHS.length} widths + stress)${shots ? `, screenshots in ${shots}` : ''}`);
  if (unsettled.size) console.log(`never settled (measured at the 10 s cap): ${[...unsettled].join(', ')}`);
  if (retried.length) console.log(`retried once after an unreachable step: ${retried.join(', ')}`);
  // An excuse that matched nothing this run is a fixed finding: delete it so it cannot cover a return.
  // Printed, not failed, because a timing-dependent finding (F13) may simply not show on a fast run.
  const unused = arg('only') ? [] : known.filter((x) => !x.used);
  if (unused.length) console.log(`unused known entries (fixed? delete them):\n  ${unused.map((x) => `${x.finding} ${x.rule} ${x.selector ?? ''} ${x.match ?? ''} [${x.surfaces}] [${x.widths}]`).join('\n  ')}`);
  if (noted.length) console.log(`known, dated (${noted.length}):\n  ${noted.join('\n  ')}`);
  // Receipts are measured on a local build with no Worker; a live site renders account lines the
  // local build cannot, so a live run enforces the hard laws and only reports receipt differences.
  const live = !!arg('base');
  if (worse.length) (live ? console.log : console.error)(`receipt ${live ? 'differs from the local build (live, not failing)' : 'got worse'} (${worse.length}):\n  ${worse.join('\n  ')}`);
  if (fails.length) console.error(`hard-law hits (${fails.length}):\n  ${fails.join('\n  ')}`);
  process.exit(fails.length || (worse.length && !live) ? 1 : 0);
})();
