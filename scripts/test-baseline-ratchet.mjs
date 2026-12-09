// Known-issue lists may only shrink. Compares each receipt with origin/main (or DOG_BASELINE_REF):
// a new key, a removed measure, a larger number, a wider excuse or a new allow line fails.
// A human-reviewed exception: DOG_BASELINE_REASON="<sentence>" (printed; CI never sets it).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const BASE = process.env.DOG_BASELINE_REF || 'origin/main';
const old = (f) => { try { return JSON.parse(execFileSync('git', ['show', `${BASE}:${f}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch { return null; } };
const now = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);
const fail = [];
try { execFileSync('git', ['rev-parse', '--verify', '--quiet', `${BASE}^{commit}`], { stdio: 'ignore' }); }
catch { console.error(`baseline ratchet: cannot read ${BASE}; fetch it (CI needs fetch-depth: 0)`); process.exit(1); }

// non-slop-baseline.json: entries keyed by `key`.
{
  const a = old('non-slop-baseline.json'), b = now('non-slop-baseline.json');
  if (a && b) {
    const was = new Set(a.entries.map((e) => e.key));
    for (const e of b.entries) if (!was.has(e.key)) fail.push(`non-slop-baseline.json: new entry ${e.key}`);
    if (b.entries.length > a.entries.length) fail.push(`non-slop-baseline.json: ${a.entries.length} -> ${b.entries.length} entries`);
  } else if (a && !b) fail.push('non-slop-baseline.json was deleted');
}

// Numeric receipts: every leaf number may only fall; no new leaf keys.
function leaves(o, p = '', out = {}) {
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) leaves(v, p ? `${p}.${k}` : k, out);
  else if (typeof o === 'number') out[p] = o;
  return out;
}
for (const [file, part] of [['design/spatial-baseline.json', 'limits'], ['design/surface-receipt.json', 'receipt']]) {
  const a = old(file), b = now(file);
  if (!a || !b) continue; // a new receipt starts its own history on its first merge
  const was = leaves(a[part]), is = leaves(b[part]);
  const groups = (o) => new Set(Object.keys(o).map((k) => k.split('.')[0]));
  const newGroups = part === 'receipt' ? [...groups(is)].filter((g) => !groups(was).has(g)) : [];
  for (const [k, v] of Object.entries(is)) {
    if (!(k in was) && newGroups.includes(k.split('.')[0])) continue; // a new surface@width adds coverage
    if (!(k in was)) fail.push(`${file}: new ${part} key ${k}`);
    else if (v > was[k]) fail.push(`${file}: ${part}.${k} grew ${was[k]} -> ${v}`);
  }
  for (const k of Object.keys(was)) if (!(k in is)) fail.push(`${file}: ${part}.${k} was removed (a deleted measure is a silenced one)`);
  if (part === 'limits') for (const k of Object.keys(b.reasons ?? {})) if (!(k in (a.reasons ?? {}))) fail.push(`${file}: new reason ${k}`);
}

// Known (excused) findings may only be removed or narrowed: no new excuse, no wider surface or width
// list, no looser selector or pattern, no later expiry.
{
  const a = old('design/surface-receipt.json'), b = now('design/surface-receipt.json');
  if (a && b) {
    // A surface new to the receipt starts its own baseline: its findings may join an excuse or bring
    // their own; every surface already measured may only lose excuses.
    const ids = (r) => new Set(Object.keys(r ?? {}).map((k) => k.split('@')[0]));
    const was = ids(a.receipt), fresh = [...ids(b.receipt)].filter((x) => !was.has(x));
    const old = (x) => x === '*' ? x : x.filter((v) => !fresh.includes(v));
    const sub = (x, y) => y === '*' || (x !== '*' && x.every((v) => y.includes(v)));
    for (const k of b.known ?? []) {
      if (k.surfaces !== '*' && !old(k.surfaces).length && k.expires <= '2026-12-31') continue;
      const narrowed = (a.known ?? []).some((o) => o.rule === k.rule && o.selector === k.selector && o.match === k.match
        && sub(old(k.surfaces), o.surfaces) && (sub(k.widths, o.widths) || !old(k.surfaces).length) && k.expires <= o.expires);
      if (!narrowed) fail.push(`design/surface-receipt.json: known ${k.rule} ${k.selector ?? k.match} (${k.finding}) is new, wider or later than on ${BASE}`);
    }
  }
}

// The owner's house-law allow list in STYLE.md: no new line without a reviewed reason.
{
  const block = (t) => (t?.match(/```house-law-allow\n([\s\S]*?)```/)?.[1] ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  let a = ''; try { a = execFileSync('git', ['show', `${BASE}:STYLE.md`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch {}
  const was = new Set(block(a));
  for (const l of block(existsSync('STYLE.md') ? readFileSync('STYLE.md', 'utf8') : '')) if (!was.has(l)) fail.push(`STYLE.md: new house-law-allow line "${l}" (needs the owner: DOG_BASELINE_REASON)`);
}

// A reviewed exception travels with the change, so CI can see it: a `Baseline-Reason: <sentence>`
// trailer on any commit in BASE..HEAD. DOG_BASELINE_REASON does the same for a local run.
const trailer = execFileSync('git', ['log', '--format=%B', `${BASE}..HEAD`], { encoding: 'utf8' }).match(/^Baseline-Reason:\s*(.+)$/im)?.[1];
if (trailer && !process.env.DOG_BASELINE_REASON) process.env.DOG_BASELINE_REASON = trailer;
if (fail.length && process.env.DOG_BASELINE_REASON) {
  console.warn(`baseline ratchet: ${fail.length} increase(s) let through for review — "${process.env.DOG_BASELINE_REASON}"\n  ${fail.join('\n  ')}`);
} else if (fail.length) {
  console.error(`baseline ratchet: known issues may only shrink (vs ${BASE})\n  ${fail.join('\n  ')}`);
  process.exit(1);
} else console.log(`baseline ratchet: no receipt grew (vs ${BASE})`);
