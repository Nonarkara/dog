# Findings ledger, December 2026

Seeded 9 Dec 2026 from the Fable 5.2 audit (F1–F9) and the first run of the rendered law,
`scripts/law/surface-audit.cjs` (F10–F15). Phase 3 extends this by slow probing; Phase 4/5 fix it.
Every row has evidence. Hard-law rows are also dated `known` entries in `design/surface-receipt.json`
that expire 2026-12-31: an expired entry fails CI, so these cannot sit forever.

Severity: S0 blocker · S1 major · S2 minor · S3 nit.

| ID | Area | Pattern | Sev | Where | Measurement | Proposed fix | Status |
|---|---|---|---|---|---|---|---|
| F1 | type | ST type-scale | S1 | `src/index.css`, TSX classes | 7 sizes on desktop play; HL-size reports 314 declarations not on tokens | three tokens, owner sees before/after first | open, owner review |
| F2 | targets | AX target-size | S1 | `button.help-dot`, every play surface | 20×20, 20×24, 20×32 px (floor 24) | 24 px box, dot may stay 20 inside | open, known |
| F3 | states | SP undesigned state | S1 | `photo-no-camera`, all widths | overlay covers every page control; Escape leaves it open | designed no-camera state, Escape and × close and return focus | open, known |
| F4 | layout | SP empty band | S2 | `/?mode=play` 320/390 | reserved feedback band empty when no tip | give the band a job or one line high | open |
| F5 | backlog | mixed | S2 | `non-slop-baseline.json` | 15 non-image entries (sparkle-ai fixed 9 Dec) | one commit per rule | open |
| F6 | weight | heavy-image | S3 | `design/`, `public/expo/expo.glb` 7.8 MB | 46 backlog entries | convert only shipped, visually identical | open |
| F7 | reading | SP long measure | S2 | `/?mode=play` | longest prose line 96em (non-slop render) | cap at 65ch | open |
| F8 | toys | AX unlabeled icons | S2 | toy strip, 390 | eight icon-only buttons | name on focus and long-press | open |
| F9 | targets | dense floor | S2 | pantry, photo, training-tips toggles | 28×28 px (STYLE.md dense floor 32/34) | pad to floor, keep icon size | open |
| F10 | targets | AX target-size | S2 | `a "Tama-Dog-Chi modes"` top bar, ≥768 | 19–22 px tall | 24 px hit area (visible box may stay) | open, known |
| F11 | targets | AX target-size | S2 | vitals `summary "Simulated pulse…"` | 21 px tall | 24 px row | open, known |
| F12 | reading | SP clipped text | S1 | record tabs, vaccine/parasite rows, identity facts, photo captions | e.g. `p.data.truncate "Given 12 Apr 2026, due 1…"` 413>310 px; no title or full text | let the row wrap, or give the full text | open, known |
| F13 | offline | BUG | S2 | park, record opened after going offline | "Failed to fetch dynamically imported module …CommonsPanel/RecordPanel" | precache those chunks in `public/sw.js`, or show an offline message | open, known |
| F14 | layout | SP things on things | S3 | `button "Record›"` at 1024 and 200% text | the record tool icons sit on the row toggle's centre | make the toggle the label only, or move the icons out of its box | open, known |
| F15 | brand | ST emoji icon | S3 | `index.html:5` favicon | the favicon is the 🐕 emoji | an authored mark | open |
| F16 | tests | BUG | S2 | `test-record-provenance.cjs`, `test-stage-feedback.cjs` red on main; `test-home-launch.cjs` flaky ("Pet Taro" matches 2) | Phase 0, 9 Dec | triage in Phase 3 step 5 | open |
