# Findings ledger, December 2026

Seeded 9 Dec 2026 from the Fable 5.2 audit (F1–F9) and the first run of the rendered law,
`scripts/law/surface-audit.cjs` (F10–F15). Phase 3 extends this by slow probing; Phase 4/5 fix it.
Every row has evidence. Hard-law rows are also dated `known` entries in `design/surface-receipt.json`
that expire 2026-12-31: an expired entry fails CI, so these cannot sit forever.

Severity: S0 blocker · S1 major · S2 minor · S3 nit.

| ID | Area | Pattern | Sev | Where | Measurement | Proposed fix | Status |
|---|---|---|---|---|---|---|---|
| F1 | type | ST type-scale | S1 | `src/index.css`, TSX classes | 7 sizes on desktop play; HL-size reports 314 declarations not on tokens | three tokens, owner sees before/after first | open, owner review |
| F2 | targets | AX target-size | S1 | `button.help-dot`, every play surface | 20×20, 20×24, 20×32 px (floor 24) | 24 px box, dot may stay 20 inside | fixed: `:not(.help-dot)` in two header rules keeps the dots 20 px round; the ::after hit area (26 px) now counts toward the floor |
| F3 | states | SP undesigned state | S1 | `photo-no-camera`, all widths | overlay covers every page control; Escape leaves it open | designed no-camera state, Escape and × close and return focus | fixed: a native modal `<dialog>` (page behind inert, Escape closes, focus returns); no camera shows the dog, the reason (36ch) and Try again together; `scripts/test-photo-no-camera.cjs` in release smoke |
| F4 | layout | SP empty band | S2 | `/?mode=play` 320/390 | reserved feedback band empty when no tip | give the band a job or one line high | open |
| F5 | backlog | mixed | S2 | `non-slop-baseline.json` | 15 non-image entries (sparkle-ai fixed 9 Dec) | one commit per rule | open |
| F6 | weight | heavy-image | S3 | `design/`, `public/expo/expo.glb` 7.8 MB | 46 backlog entries | convert only shipped, visually identical | open |
| F7 | reading | SP long measure | S2 | `/?mode=play` | longest prose line 96em (non-slop render) | cap at 65ch | open |
| F8 | toys | AX unlabeled icons | S2 | toy strip, 390 | eight icon-only buttons | name on focus and long-press | open |
| F9 | targets | dense floor | S2 | pantry, photo, training-tips toggles | 28×28 px (STYLE.md dense floor 32/34) | pad to floor, keep icon size | open |
| F10 | targets | AX target-size | S2 | `a "Tama-Dog-Chi modes"` top bar, ≥768 | 19–22 px tall | 24 px hit area (visible box may stay) | fixed: brand link is a 32 px box |
| F11 | targets | AX target-size | S2 | vitals `summary "Simulated pulse…"` | 21 px tall | 24 px row | fixed: summary padding, 33 px |
| F12 | reading | SP clipped text | S1 | record tabs, vaccine/parasite rows, identity facts, photo captions | e.g. `p.data.truncate "Given 12 Apr 2026, due 1…"` 413>310 px; no title or full text | let the row wrap, or give the full text | open, known |
| F13 | offline | BUG | S2 | park, record and the 3D dog (play-care+offline on the 2-core CI runner) opened after going offline | "Failed to fetch dynamically imported module …CommonsPanel/RecordPanel" | precache those chunks in `public/sw.js`, or show an offline message | open, known |
| F14 | layout | SP things on things | S3 | `button "Record›"` at 1024 and 200% text | the record tool icons sit on the row toggle's centre | make the toggle the label only, or move the icons out of its box | open, known |
| F15 | brand | ST emoji icon | S3 | `index.html:5` favicon | the favicon is the 🐕 emoji | an authored mark | open |
| F16 | tests | BUG | S2 | `test-record-provenance.cjs`, `test-stage-feedback.cjs` red on main; `test-home-launch.cjs` flaky ("Pet Taro" matches 2) | Phase 0, 9 Dec | triage in Phase 3 step 5 | triaged: F17 (product), F18 and F22 (test bugs) |
| F17 | tests/print | BUG (product) | S2 | `scripts/test-record-provenance.cjs:36` | printed PDF (390) has photo captions cut: "Expo resting head on grey", "Front portrait with regal ruff", "Side profile showing dark" (full notes longer); `span.block.truncate` keeps ellipsis in print | in `@media print`, let `.truncate` wrap; same root as F12 | fixed: shortened lines print in full (`@media print .print-sheet .truncate`); every caption passes the PDF text check |
| F18 | tests | BUG (test) | S3 | `scripts/test-stage-feedback.cjs` seeding block | seed writes `save.dogs` as an object; save v3 requires an array (`src/utils/saveFormat.ts:15`), so the app shows "Saved progress could not be read", `data-feedback` stays true and `.dog-pet-hint` stays hidden at all four sizes | seed an array or let the app create its dogs | fixed: the test waits for the app's save, seeds a full pet record, marks guide tips seen and waits for notes to close |
| F19 | backend | SEC | S3 | `worker/push.ts:35` | push subscribe rate limit is per isolate (stated in its own ponytail comment); all other writes need a session (`worker/care.ts` also needs `X-TDC: 1` + same origin) and every body is size-capped (`worker/requestBody.ts`); park sockets: `MAX_MESSAGE_BYTES`, 10 s rate window, `MAX_SOCKETS` | move to a Durable Object or KV counter if abuse appears; owner decides | open, owner |
| F20 | docs | DOC | S3 | `README.md:110-113` | says deploy with `npx wrangler deploy`; the real path is `npm run deploy` (verified script); no mention of `check`, `test:law`, `DOG_DEV_URL` | correct in Phase 6 | open |
| F21 | dead weight | DOC | S3 | `src/index.css` | 28 classes never named in src/scripts; some are built at run time (`dog-daily-status--${mood}`, `illustration-ball--${side}`, `treat-cup--open`), `cl-*` are Clerk's; candidates: `treat-cups treat-cup cup-cover cup-number cup-check command-talk-group command-speech park-local-note desktop-region-tabs entry-reading-title capture-now care-delta dog-clean-target illustration-bowl` | verify each at removal time (Phase 6) | open |
| F22 | tests | BUG (test) | S3 | `scripts/test-home-launch.cjs:55,65` | `getByRole('button',{name:'Pet Taro'})` is a substring match; when the day's wish is petting, `button.care-step-btn "Pet Taro now"` also matches ("strict mode violation ... resolved to 2 elements"), so it fails some days | `exact: true` | fixed: `exact: true` |
| F23 | a11y | AX | S2 | entry@390 `label.entry-restore > input[type=file]` | Tab reaches the 1x1 file input "Choose an owned-dog backup"; the visible "Restore" label shows no ring (label outline none, screenshot `scratchpad/focus1.png`) | `.entry-restore:focus-within{outline:2px solid var(--accent);outline-offset:2px}` | fixed: `.entry-restore:has(input:focus-visible)` ring |
| F24 | a11y | AX | S3 | `src/index.css:467` | inputs/selects drop the global `:focus-visible` ring (`outline:none`); focus is a 1px border shift rgb(179,196,197) -> rgb(39,92,115) on own-choose name field | keep the ring on `:focus-visible` | fixed: inputs keep the 2 px ring on `:focus-visible` |
| F25 | a11y | AX | S3 | play-care@1440 | keyboard order reaches Coach and the whole Record (14 stops) before Feed/Pet/Play; the care actions are the page's primary task | review DOM order vs visual order | open, verify visually |
| F26 | a11y | SP things on things / AX | S2 | park-watch, all widths | the park tools, roster, chat and top bar stay focusable under the full-screen canvas ("Zoom in" covered by canvas) | make the page behind watch mode inert while it is open | fixed: everything outside the park world is `inert` while watching; focus moves to "Stop watching" and returns to the opener; the law skips inert controls |
| F27 | names | SP clipped text | S2 | own-name-long@390, own-name-thai@390 `button.btn-quiet.min-h-10` | 24-character and Thai names are cut in the top-bar dog chip (160>110 px, 127>110 px), no full text | title/aria-label with the full name, or wrap | fixed: the chip carries the full name as its title |
| F28 | stage | BUG / SP occlusion | S1 | sick, hungry: `button "medicine Expo: Feeling poorly · medicine"` | `.dog-art-layer` (z-index 2) sits over `.dog-daily-status` (z-index 1); a click times out: the status action looks tappable and does nothing | put the status strip above the art layer; the occluded law is the test | not a defect: the canvas forwards taps that miss the dog (`IllustratedDog.tsx`, pointerdown); mouse and touch taps verified. The button is marked `data-tap-through="canvas"` and the law accepts only a canvas over it |
| F29 | tests | BUG (test/harness) | S3 | `scripts/test-record-provenance.cjs:37` | after `page.pdf()` the page still matches `print` media when the one-screen geometry is measured (2648 px tall at 390); main fails the same; outside the test the page returns to 844 px | rework the check to measure in a fresh page, Phase 5 | open |

### Sol queue status (design/companion-review-and-sol-plan-2026-12-05.md), checked 9 Dec 2026 against e23536c
| Item | Status | Evidence |
|---|---|---|
| First fix · right dog before restore | done | `src/components/Entry.tsx:59-60`: prompt and button use `cleanDogName(adoption.name)`, catalogue name as fallback; Cancel clears only the prompt |
| 1 · touch immediate, dog in place | done, owner look pending | 9d819b1, 775d683, 71ee5d6; `test-action-continuity` and `test-first-play-tips` pass locally (`?mode=play`); "Cups Expo now" opens the game. The plan asks the owner to see the first pet at 345 px |
| 2 · movements | partly | 05b551c, 578397a, 0e4fa8e; `test-gait-size`, `test-gait-pace` pass. Not done: performance budget on a named phone, blind normal-speed viewer, all five dogs through the full sequence. The owner reported motion still glitchy after these |
| 3 · teach one word | open | no commit since the plan; 6609294 (reward required) predates it |
| 4 · truthful walks, readable pack | open | only c995223 (park mess planted) touches the park since the plan |
| 5 · returning to an owned dog | partly | 4d897fc (offline reopen); trait-driven park choices not started |
