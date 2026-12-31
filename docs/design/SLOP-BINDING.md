# SLOP-BINDING: the field guide bound to Tama-Dog-Chi

Vendored guide: `docs/design/SLOP-FIELD-GUIDE.md`
Guide SHA-256: d85e7064f839414861b68d01905b13a8923f2e51980e8e72a653706cdaa81bc4
Source: `/Users/nonarkara/Projects/SLOP-FIELD-GUIDE.md` (workspace canonical, copied 9 Dec 2026).
`scripts/test-law-files.mjs` fails if the copy drifts from this hash. To update the guide,
copy it again and change the hash in the same commit.

## Precedence

Human task and contrast → `STYLE.md` → this binding → `.non-slop/MSH.md` → the guide → framework defaults.
Anything `STYLE.md` names (handwriting face, Wada palettes, 2D dogs, 44 px care-screen targets, 32 px park cells, ambient dog
motion) is a choice, not slop. Never strip it.

## House rules, as bound here

| Rule | Here | Machine check |
|---|---|---|
| Radius | 0, except true circles (50%) | `HL-radius` static, `radius` rendered |
| Shadows | none; `inset` and focus outlines only | `HL-shadow`, `shadow` |
| Gradients | none | `HL-gradient`, `gradient` |
| Faces | `Non Architecture` (STYLE.md); banned list per workspace R5, plus looped Thai and Sarabun | `HL-font`, `banned-font` |
| Text sizes | at most 3 per page, as tokens (after Phase 4 F1) | `HL-size` (report mode until F1), receipt `sizes` |
| Accent | each dog's credited Wada palette replaces the single amber (STYLE.md); never `#3b82f6` | `HL-blue` |
| Targets | 24 px floor; 32 px park cells; 44 px care-screen toolbar, tabs, header and note controls (STYLE.md); 44 px isolated primary actions | `target-floor`, receipt `dense`/`primary` |
| Stacking | named z tokens (after Phase 4 F5) | `HL-z` (report mode until F5) |
| Icons | no emoji as icons; no Sparkles/Wand2/Bot | `HL-emoji`, `HL-sparkle` |

A deliberate exception goes in the `house-law-allow` block of `STYLE.md` (`rule path reason`), written by
the owner. Code never silently routes around a rule.

## Hard laws and receipts

Hard laws fail at once: house rules above, horizontal overflow > 2 px, a control under 24 px, an occluded
control, two controls whose shown boxes cross by more than 2 px each way (clipped to their scroll areas), clipped text (passes only with a visible ellipsis and the full text in a title: a title alone
is unreachable on touch), a dialog that ignores Escape, a page error, and a blank screen (fewer than 20
visible characters: a crash, which no dated excuse may cover). Controls under an `inert` ancestor or
behind a modal are not measured: they cannot be reached.
Receipts may only shrink: `non-slop-baseline.json`, `design/spatial-baseline.json`,
`design/surface-receipt.json`. `scripts/test-baseline-ratchet.mjs` compares each with `origin/main`;
a new key or a larger number fails. `DOG_BASELINE_REASON` prints an exception for a human to review;
CI never sets it.

## Where the checks run

| Place | Command |
|---|---|
| Agent edit (Claude Code) | `.claude/settings.json` PostToolUse: `non-slop scan --hook`, `test-house-law.mjs --hook` |
| Commit | `.githooks/pre-commit` (installed by `npm install` via `prepare`) |
| Push | `.githooks/pre-push`: `npm run check`, `tsc`, `test:domain`, review trailer (always a warning here) |
| CI, before any deploy | `npm run check`, review trailer (fails from 23 Dec 2026), `npm run gate`, `npm run test:law` |

## Rendered law

`npm run test:law` opens every surface in `scripts/law/surfaces.cjs` at the five widths below, plus four
stress passes (200% text, reduced motion, offline after load, missing dog art) on the busiest surfaces.
It fails on the hard laws above and when a receipt number in `design/surface-receipt.json` grows.
Known findings are dated entries there that expire; each points to `design/findings-2026-12.md`.
- **New surface:** add it to `scripts/law/surfaces.cjs`, run `node scripts/law/surface-audit.cjs --dir dist --write --only=<id>`
  after `npm run build`, and commit the new records. A new `surface@width` passes the ratchet; a new
  metric inside an existing one does not.
- **Fixed finding:** delete its `known` entry (or narrow its surfaces and widths). Numbers may fall.
- **Removed surface, or any other loosening:** needs the owner. The commit carries a trailer
  `Baseline-Reason: <sentence>`, which the ratchet prints and accepts in CI.
- **Expiry:** every `known` entry expires on 2026-12-31. From then the audit fails until the finding is
  fixed; that date is the deadline, not a formality to push back.
- **Review trailer:** `Design-Review: <reviewer> <PASS|REVISE> <evidence>` on the design commit or on any
  later commit in the range (a reviewer's `git commit --allow-empty`). The final review must be PASS, with a tracked evidence file or an HTTPS report. Pre-push warns; CI enforces from Dec 23.

`non-slop render` reports `/` and `/?mode=own` as DEAD/EMPTY because they hold little text and no map;
that is a limit of the vendored tool, so both screens are covered by the rendered law instead.

## Viewports

320×568, 390×844, 768×1024, 1024×768, 1440×900 for every surface in `scripts/law/surfaces.cjs`, plus the
repo's own breakpoint sweep (`node scripts/breakpoints.mjs`) for the spatial gate.

## Evidence rule

A finding is a pattern ID plus a selector and a measurement, or a `file:line`, or a screenshot region.
"Looks generic" is not a finding.

## Builder is not auditor

Commits touching `src/**/*.css`, `src/components/**`, `src/App.tsx`, `src/main.tsx` or `index.html` carry
`Design-Review: <reviewer> <PASS|REVISE> <evidence>` from someone other than the author.
`scripts/test-review-trailer.mjs` warns from 9 Dec 2026 and fails from 23 Dec 2026.
