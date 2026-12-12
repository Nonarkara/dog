# Hardening probe, 13 December 2026

Baseline `f069a10` (Codex Dec 13 releases, live). Probe only — no fixes in this
document. Slices: A correctness + security, B device/performance evidence,
C design-debt shrink. Each ships separately, builder ≠ auditor.

## Verified baseline

- CI run 49013080139: game / spatial / rendered all success. Local re-check:
  `tsc` clean, `test:domain` 426/426, `gate` 225 measurements / 75 widths,
  0 findings; `test:law` 190 renders pass (two surfaces measured at the 10 s
  settle cap, one retried); `check` verdict OK with 56 backlog entries.
- Codex Dec 13 claims hold in substance (`design/next-release-audit-2026-12-13.md`):
  return greeting uses Care priority below the canvas; both park views credit
  walks; High Five/Bow/Wiggle settle on switch; park arrival largest update
  gap 147→74 ms in throttled Chrome. Caveats recorded there and kept open here:
  p95 28→32 ms, no physical-phone pacing, no first-touch gain claim, no
  painted-paw drift measurement at two depths (rig estimates only).
- Live asset cache: `cache-control: public, max-age=0, must-revalidate` with
  etag on JS/webp/sw.js. No security headers observed on `/` or `/api/health`
  (`Strict-Transport-Security`, CSP, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy` all absent in probe).
- `npm audit` (full tree): 0 vulnerabilities.

## Backend probe

- `worker/accounts.ts`: hashed session tokens, PKCE, origin + `X-TDC: 1` on
  non-GET, body caps (backup 1 MB, callback 16 KB). `worker/care.ts`: session
  required, consent server-side, 30-day purge, read-before-write purge.
  `worker/requestBody.ts`: streamed byte budget enforced during read.
- F19 (`worker/push.ts:35-39`): per-isolate Map; at >10,000 IPs it calls
  `hits.clear()`, which resets every IP's count — an attacker flooding
  distinct IPs lifts their own limit. Fix in Slice A: prune expired windows,
  fail closed for new IPs at cap, never clear live entries.
- `worker/push.ts:25` json() lacks `Cache-Control: no-store` (accounts/care
  have it). Slice A centralises API no-store + security headers in
  `worker/index.ts` instead of editing every handler.
- `dangerouslySetInnerHTML`/`innerHTML` uses (`IllustratedDog` home scene,
  `IllustratedPark` foreground props) take static authored SVG constants,
  no user data interpolated in probe. CSP (Slice A, report-only first)
  covers this class. Note `index.html:35-46` has one inline script
  (load-failure reveal), so an enforcing CSP needs `'unsafe-inline'` for
  scripts or a hash; Clerk (disabled, `CLERK_EMAIL_READY=0`) loads external
  JS when enabled — CSP must be revisited before enabling email sign-in.

## Frontend / MSH probe

- non-slop render `/?mode=play`: REVIEW, 5 points — `map-not-first` (+2,
  false positive: the counted "map" is the illustrated dog canvas, 100%
  share), `long-lines` (+1), `small-targets` (+1, dense 32/34px controls
  named in STYLE.md), `grid-orphan` (+1, new since Dec 9 run of 4 points).
- F7 (96em prose): does not reproduce on visible text. Widest visible prose
  at 1440 is the 455px coach column ≈33em by width/font-size; the 96em
  figure comes from the renderer's line metric, not a visible 96em line.
  Slice C: cap coach/record prose at 65ch where it is prose, document the
  dense instrument column in STYLE.md, re-render.
- F25 (keyboard order): fixed in practice. Tab probe at 1440: dog chip →
  park → … → "Go to care controls" (5th stop) → stage → tricks → care
  actions (pantry, history, photo) before Coach PRACTICE. Ledger row stale.
- F15 (favicon): fixed. `index.html:5` uses `/icons/icon-192.png`.
  Ledger row stale.
- F30/F4 (guide slot ≤600px tall): fresh-load probe at 320×568 shows the
  sleeping status, no guide slot; Dec 11 disposition says the Record tip
  fits. Play-tip state not reproduced in this probe — stays open.
- Dead shipped weight: `public/expo/expo.glb` (7.8 MB), `expo_shape.obj`
  (2.8 MB), `expo-albedo.png` (1.3 MB) have zero references in `src/`,
  `worker/`, `index.html`; default dogs carry no `customModelUrl`
  (`src/data/defaultDogs.ts`), user models are blob/URL imports
  (`RecordPanel.tsx:457-476`). Only dev tools reference them
  (`scripts/make-dog-model.py` output path, `scripts/preview-glb.html`
  default). Slice C moves them to `design/source/` (≈12 MB off dist).
- House law: HL-size 340 declarations not on tokens, HL-z 37 — report mode,
  ratchet only (`npm run check` passes on backlog). F1 stays owner-review.
- Cliffs ahead: review-trailer enforcement starts 2026-12-23
  (`scripts/test-review-trailer.mjs:7`); surface receipts' dated `known`
  entries expire 2026-12-31 (`design/findings-2026-12.md:5-6`).

## Slice scope from this probe

- **A (correctness + security):** security headers + API no-store +
  CSP report-only in `worker/index.ts` (101 upgrade responses untouched);
  push rate-limit fail-closed pruning (F19) with regression test; header
  unit test wired into `test:push`-style gate. Ship, observe live console
  for CSP violations, then enforce CSP in A2.
- **B (device/performance evidence):** measurement harness only —
  frame-gap p95, touch-to-visible latency (30 inputs), painted-paw drift
  at two depths vs fixed floor mark, cold/warm/constrained park loads.
  Named-phone protocol written for owner device; no gait/art change
  without a measured visible defect at a named frame.
- **C (design-debt shrink):** move dead 3D assets out of `public/`;
  65ch prose caps + STYLE.md dense-column note; verified dead CSS (F21
  subset, grep-zero and not runtime-built); ledger reconciliation
  (F15/F25 fixed, F30 status); Dependabot config. F1 token migration
  only with owner before/after review.
