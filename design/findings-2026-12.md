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
| F3 | states | SP undesigned state | S1 | `photo-no-camera`, all widths | overlay covers every page control; Escape leaves it open | designed no-camera state, Escape and × close and return focus | fixed: a native modal `<dialog>` (page behind inert, Escape closes, focus returns); no camera shows the dog, the reason (36ch) and Try again together; `scripts/test-photo-no-camera.cjs` in release smoke; review 3: at 320 the pose scroller cut "Paw" to "Po" beside Flip camera (pre-existing); the four poses now wrap |
| F4 | layout | SP empty band | S2 | `/?mode=play` 320/390 | reserved feedback band empty when no tip | give the band a job or one line high | cause measured 9 Dec: only on screens under 600 px tall (320×568: canvas 50–338, frame 50–380); `src/index.css` `@media (max-height:600px) and (max-width:800px){.stage-frame{padding-bottom:42px}}` keeps a strip free so a note never covers the paws. Same rule caps the tip at 42 px (F30). At 390×844 there is no band. Fix choices change the dog's composition (a scene that jumps when a tip appears, or a higher floor line): open, design decision |
| F5 | backlog | mixed | S2 | `non-slop-baseline.json` | 15 non-image entries (sparkle-ai fixed 9 Dec) | one commit per rule | partly: park chat keyed by a message id (the log drops its oldest line, so index keys moved onto other messages); the language switch carries `lang`; the two dev pages get `lang` and a viewport. Kept, with reasons: fixed-slot index keys (5 stars, 3 hearts, growth days, mess slots, practice rows under a pinned clock), scanner false positives (Entry img has alt; selftest string; ParkConsent item key is the item; Thai in a data object), dogPlay bounce (the dog's play, STYLE.md motion), spatial-falsify z-index (a test fixture), type-scale (F1, owner) |
| F6 | weight | heavy-image | S3 | shipped `public/dogs/motion/*-motion*.webp` 0.5–1.5 MB each | backlog entries remain for shipped sheets | convert only shipped, visually identical | partly: dead 3D sources (glb/obj/albedo, 11.9 MB, zero src refs) moved `public/expo/` → `design/source/expo-3d/` 13 Dec; park motion sheets are shipped product and stay until a visually-identical diet pass |
| F7 | reading | SP long measure | S2 | `/?mode=play` coach/record instrument column | non-slop render reports 96em; visible widest probe 13 Dec: 455px column ≈33em by width/font-size | cap prose at 65ch | named exception: STYLE.md 'Reading measure' (dense instrument column, entry prose already ≤62ch); re-render still flags long-lines as REVIEW, not a visible 96em line |
| F8 | toys | AX unlabeled icons | S2 | toy strip, 390 | eight icon-only buttons | name on focus and long-press | fixed: each toy names itself beside the strip on keyboard focus, hover (fine pointers) and a held press, from its own aria-label; the strip stays 36 px wide. Every button already had aria-label and title; review 3: at 320 the strip is two columns and a caption covered the left column; the caption now anchors to the strip's left edge (button static, top:auto keeps it level with its button) |
| F9 | targets | dense floor | S2 | pantry, photo, training-tips toggles | 28×28 px (STYLE.md dense floor 32/34) | pad to floor, keep icon size | fixed: pantry, photo and training-tips toggles are 32 px, icons unchanged |
| F10 | targets | AX target-size | S2 | `a "Tama-Dog-Chi modes"` top bar, ≥768 | 19–22 px tall | 24 px hit area (visible box may stay) | fixed: brand link is a 32 px box |
| F11 | targets | AX target-size | S2 | vitals `summary "Simulated pulse…"` | 21 px tall | 24 px row | fixed: summary padding, 33 px |
| F12 | reading | SP clipped text | S1 | record tabs, vaccine/parasite rows, identity facts, photo captions | e.g. `p.data.truncate "Given 12 Apr 2026, due 1…"` 413>310 px; no title or full text | let the row wrap, or give the full text | fixed: record rows wrap on phones as they did in the fold; tab labels get their padding back under 360 px; the header's name / breed carries its full text as a title |
| F13 | offline | BUG | S2 | park, record and the 3D dog (play-care+offline on the 2-core CI runner) opened after going offline | "Failed to fetch dynamically imported module …CommonsPanel/RecordPanel" | precache those chunks in `public/sw.js`, or show an offline message | fixed, and worse than logged: offline in Play, opening the park or record turned the whole screen black (0 visible characters). Each lazy region (Coach, Record, Commons, the stage) now sits in an error boundary that says what failed with a Try again; the law gains `blank`, which no excuse can cover; review 3: the message was loose text in a 469×539 fill; it is now a hairline box (445×109 at 1440, 358×109 at 390) with Try again |
| F14 | layout | SP things on things | S3 | `button "Record›"` at 1024 and 200% text | the record tool icons sit on the row toggle's centre | make the toggle the label only, or move the icons out of its box | fixed: the Record toggle fits its label (`flex:none`); review 2 found the tools still crossing it by 15 px at 1024 (fold 331 px wide) and at 1440 with 200% text. Below 24rem of fold width the tools take their own row (`@container dog-record`). The `overlap` law now catches any two controls whose shown boxes cross |
| F15 | brand | ST emoji icon | S3 | `index.html:5` favicon | the favicon is the 🐕 emoji | an authored mark | fixed (Dec 11): `/icons/icon-192.png`; ledger row reconciled 13 Dec |
| F16 | tests | BUG | S2 | `test-record-provenance.cjs`, `test-stage-feedback.cjs` red on main; `test-home-launch.cjs` flaky ("Pet Taro" matches 2) | Phase 0, 9 Dec | triage in Phase 3 step 5 | triaged: F17 (product), F18 and F22 (test bugs) |
| F17 | tests/print | BUG (product) | S2 | `scripts/test-record-provenance.cjs:36` | printed PDF (390) has photo captions cut: "Expo resting head on grey", "Front portrait with regal ruff", "Side profile showing dark" (full notes longer); `span.block.truncate` keeps ellipsis in print | in `@media print`, let `.truncate` wrap; same root as F12 | fixed: shortened lines print in full (`@media print .print-sheet .truncate`); every caption passes the PDF text check |
| F18 | tests | BUG (test) | S3 | `scripts/test-stage-feedback.cjs` seeding block | seed writes `save.dogs` as an object; save v3 requires an array (`src/utils/saveFormat.ts:15`), so the app shows "Saved progress could not be read", `data-feedback` stays true and `.dog-pet-hint` stays hidden at all four sizes | seed an array or let the app create its dogs | fixed: the test waits for the app's save, seeds a full pet record, marks guide tips seen and waits for notes to close |
| F19 | backend | SEC | S3 | `worker/push.ts:35` | push subscribe rate limit is per isolate (stated in its own ponytail comment); all other writes need a session (`worker/care.ts` also needs `X-TDC: 1` + same origin) and every body is size-capped (`worker/requestBody.ts`); park sockets: `MAX_MESSAGE_BYTES`, 10 s rate window, `MAX_SOCKETS` | move to a Durable Object or KV counter if abuse appears; owner decides | fixed: fail-closed per-isolate limit deployed — expired windows pruned, new IPs fail closed (429) instead of `hits.clear()` resetting every limited IP; KV/DO counter reserved for when abuse appears (reminder review: one subscription, zero scheduled calls, no evidence of demand) |
| F20 | docs | DOC | S3 | `README.md:110-113` | says deploy with `npx wrangler deploy`; the real path is `npm run deploy` (verified script); no mention of `check`, `test:law`, `DOG_DEV_URL` | correct in Phase 6 | fixed: README names npm (CI uses npm ci), the check/law/smoke commands CI runs, `npm run deploy` with its green-CI rule, and the live checks |
| F21 | dead weight | DOC | S3 | `src/index.css` | 28 classes never named in src/scripts; some are built at run time (`dog-daily-status--${mood}`, `illustration-ball--${side}`), `cl-*` are Clerk's | verify each at removal time (Phase 6) | partly: 13 Dec verified zero-reference removal of `treat-cups treat-cup cup-cover cup-number cup-check command-talk-group command-speech park-local-note desktop-region-tabs entry-reading-title capture-now care-delta dog-clean-target illustration-bowl` plus orphaned `@keyframes delta-rise`/`capture-pulse`; `.cup-bone` (2 rules, superseded by `stage-cup-bone`) removed in the same pass after exact-token re-verification |
| F22 | tests | BUG (test) | S3 | `scripts/test-home-launch.cjs:55,65` | `getByRole('button',{name:'Pet Taro'})` is a substring match; when the day's wish is petting, `button.care-step-btn "Pet Taro now"` also matches ("strict mode violation ... resolved to 2 elements"), so it fails some days | `exact: true` | fixed: `exact: true` |
| F23 | a11y | AX | S2 | entry@390 `label.entry-restore > input[type=file]` | Tab reaches the 1x1 file input "Choose an owned-dog backup"; the visible "Restore" label shows no ring (label outline none, screenshot `scratchpad/focus1.png`) | `.entry-restore:focus-within{outline:2px solid var(--accent);outline-offset:2px}` | fixed: `.entry-restore:has(input:focus-visible)` ring |
| F24 | a11y | AX | S3 | `src/index.css:467` | inputs/selects drop the global `:focus-visible` ring (`outline:none`); focus is a 1px border shift rgb(179,196,197) -> rgb(39,92,115) on own-choose name field | keep the ring on `:focus-visible` | fixed: inputs keep the 2 px ring on `:focus-visible` |
| F25 | a11y | AX | S3 | play-care@1440 | keyboard order reaches Coach and the whole Record (14 stops) before Feed/Pet/Play; the care actions are the page's primary task | review DOM order vs visual order | fixed (Dec 11): 'Go to care controls' jump; re-probed 13 Dec at 1440 — skip is the 5th stop, care actions precede Coach |
| F26 | a11y | SP things on things / AX | S2 | park-watch, all widths | the park tools, roster, chat and top bar stay focusable under the full-screen canvas ("Zoom in" covered by canvas) | make the page behind watch mode inert while it is open | fixed: everything outside the park world is `inert` while watching; focus moves to "Stop watching" and returns to the opener; the law skips inert controls; review 3: Escape set watching false without leaving fullscreen, so focus stayed on BODY and the page stayed fullscreen; Escape now takes the same stopWatching path as the button |
| F27 | names | SP clipped text | S2 | own-name-long@390, own-name-thai@390 `button.btn-quiet.min-h-10` | 24-character and Thai names are cut in the top-bar dog chip (160>110 px, 127>110 px), no full text | title/aria-label with the full name, or wrap | fixed: the name sits in a shrinkable `truncate` span, so the chip shows an ellipsis ("Sawasd…") instead of cutting both ends; the full name is the title and the switcher list. The first fix (title only) was sent back by review: `text-overflow` does nothing on a flex box, and the law accepted the title. The law now accepts clipped text only with a visible ellipsis and the full text in a title |
| F28 | stage | BUG / SP occlusion | S1 | sick, hungry: `button "medicine Expo: Feeling poorly · medicine"` | `.dog-art-layer` (z-index 2) sits over `.dog-daily-status` (z-index 1); a click times out: the status action looks tappable and does nothing | put the status strip above the art layer; the occluded law is the test | not a defect: the canvas forwards taps that miss the dog (`IllustratedDog.tsx`, pointerdown); mouse and touch taps verified. The button is marked `data-tap-through="canvas"` and the law accepts only a canvas over it |
| F29 | tests | BUG (test/harness) | S3 | `scripts/test-record-provenance.cjs:37` | after `page.pdf()` the page still matches `print` media when the one-screen geometry is measured (2648 px tall at 390); main fails the same; outside the test the page returns to 844 px | rework the check to measure in a fresh page, Phase 5 | open |
| F30 | stage | SP hidden overflow | S3 | `play-record@320` (320×568): `.stage-note-slot--guide` (`max-height:45%; overflow:auto`) | the first-play tip's third line sits below the slot edge; it scrolls, but nothing shows there is more | fit the tip to the slot at 568 px tall (shorter tip, or let the slot take its height once) | open: same cause as F4 (`.stage-note-slot--guide{max-height:42px}` under 600 px tall); 13 Dec probe at 320×568 fresh load showed sleeping status, no guide slot — first-play tip state still to reproduce |
| F31 | backend/client | BUG (console) | S3 | live only: park, park-roster, park-watch, play-commons | a signed-out visitor entering the park fetches `GET /api/visit/consent` (`src/App.tsx:349`, `src/utils/careLog.ts:50`) and the Worker answers 401, which the browser logs as an error; local preview has no Worker, so CI never sees it | owner chose the client fix (10 Dec 2026): `App` asks only when `Entry` has a signed-in user. Guarded by `scripts/test-park-consent-signedout.cjs` (signed out: 0 requests, signed in: 1) | fixed |
| F32 | state | ST undesigned error state | S2 | `park` with the dog art offline, every width (review 2) | "Park scene unavailable … Please try again." offered only "Try simple 3D view", and a sprite drew over the message | a Try again that remounts the scene, the message on a surface box above the dogs | fixed: `.park-error` (z 4, above the camera at 3) holds a boxed message with Try again; `scripts/test-park-art-retry.cjs` (in release smoke) blocks `/dogs/`, asserts the button and that the box is on top, then lifts the block and retries |
| F33 | state | BUG blank screen | S2 | any width, when the App or vendor chunk fails to load (scripted: abort every `/assets/*.js` but `index-*`) | the page stays black: no boundary above the lazy App chunk. Region chunks fail into boxed messages (F13); this is the step before them | a static fallback in `index.html` or a boundary in `main.tsx` that says the app could not load, with reload | fixed 10 Dec 2026: one hidden message in `index.html` (`#load-failed`), revealed by a capture listener when the module script fails and by `LoadBoundary` in `main.tsx` when a render throws (the lazy App chunk). Focus moves to Try again (44 px; the in-game region message's Try again raised to 44 px too). `scripts/test-load-failure.cjs` (in release smoke) blocks each chunk at 320 and 1440 |
| F34 | harness | BUG (flaky law) | S2 | stress passes `park+offline@1440`, `play-care+offline@390`, `play-care+broken-art@390/1440`; reproduced on origin/main 7795de6 | the stress pass measures before the page settles, so the receipt depends on timing. On main, `--only play-care`: broken-art gap 0 -> 301/397 in 6 of 9 runs; offline sizes 4 -> 5 in 3 of 8 (the dog region shows "picture could not load": 5 sizes, measured identically on main and the F33 branch). Park offline: sizes 3 -> 4, dense 1 -> 3 in 1 of 2 full runs | wait for a settled state in the stress pass (network idle after going offline, art error or art loaded), then re-record those four receipts | fixed 10 Dec 2026: the law waits until visible text and element count hold for 1 s before measuring, and before cutting the connection in the offline pass. Three full runs then gave identical receipts (about 150 s each locally, no timeouts) and the play-care stress flakes stopped. Three receipts had been recorded from half-built pages and were re-recorded to their settled values with a Baseline-Reason: park+offline@390 3 sizes / 1 dense, @1440 4 / 3 (identical to `park` and `park+broken-art`, the F32 offline box on screen), play-record+offline@390 4 sizes (identical to `play-record@390`). Review 1 (REVISE): waiting before the cut meant the offline pass no longer exercised a failed region chunk, the F13 path. A new `lost-chunks` stress pass now blocks the Record, Coach and Commons chunks outright; its 8 receipts show the boxed messages. Renders that hit the 10 s settle cap are printed. Cost, CI mode locally (2 workers): 268 s on main, 382 s now. Review 2 (REVISE): an empty region only lowers receipts, so losing the boxed message would pass. New hard law `missing-message`: in `lost-chunks`, park and play-record must show their "could not load" alert with Try again (falsified by removing the alerts: 4 hits). It exposed a law bug: at 1440 the record step clicked the already-open Record fold, hiding the message; it now opens the fold only when closed |

| F35 | device | PERF evidence | S2 | home and park, Nothing A059P / Android 17 / Chrome 159 | three 20-second samples per scene; warm input-service-to-animation callback p95 28 ms over 30 touches, cold 125 ms; measured planted-toe drift 1.05/1.15 px at two depths, normalized to 200 px | capture physical touch-to-display and repeat on a second named handset | partial physical evidence, touch-to-display and second handset open |
| F36 | photo | BUG (live) | S1 | photo booth Share, every width | live 13 Dec, policy enforced (5933a8d): Share refused, `connect-src <- blob`, `Failed to fetch`, 0 pictures shared; same build without the policy shared 93,768 bytes | share the Blob itself, not a fetch of its `blob:` URL; serve the production policy in browser checks | fixed 13 Dec: `PhotoBooth.tsx` keeps the Blob; `vite preview` and the rendered law's server send `CSP_POLICY`, so a blocked request fails locally; `scripts/test-photo-share.cjs` in release smoke (red on the old code: `connect-src blob`). Review: PASS |
| F37 | photo | BUG | S2 | photo booth Retake | after Retake the new `<video>` had no stream (`srcObject` null, `videoWidth` 0): no second photo without reopening the booth; the old picture's URL leaked. Found by the F36 reviewer, predates it | reattach the stream when the picture is cleared | fixed 13 Dec: same test takes, retakes and shares a second, different picture (red on the old code: `photo 2: no live camera`); URLs freed on Retake and close. Review: PASS |
| F38 | record | BUG (live) | S2 | Record › Photos › Attach a 3D model file, and the model URL field | live 13 Dec: an attached `.glb` shows "could not be read", `connect-src <- blob`; loads without the policy. Remote model URLs are blocked the same way (by reading, not run) | allow `blob:` in `connect-src` (files); decide remote model URLs separately | fixed 13 Dec in 8f3439f (files are read and kept as bytes, so the policy is unchanged); remote model URLs stay blocked, see the post-hardening review below |
| F39 | state | ST undesigned error state | S2 | `#load-failed` (F33) when no asset loads, every width | live 13 Dec, all `/assets/` blocked: the message rendered unstyled, Try again 71×21 px at the top left; F33's test blocked scripts only | the message carries its own styles in `index.html` | fixed 13 Dec: inline `<style>`, same look with or without the stylesheet; `scripts/test-load-failure.cjs` adds an every-asset case (red on the old page: `Try again is 21px tall, under 44`). Review: PASS |

### Sol queue status (design/companion-review-and-sol-plan-2026-12-05.md), checked 9 Dec 2026 against e23536c
| Item | Status | Evidence |
|---|---|---|
| First fix · right dog before restore | done | `src/components/Entry.tsx:59-60`: prompt and button use `cleanDogName(adoption.name)`, catalogue name as fallback; Cancel clears only the prompt |
| 1 · touch immediate, dog in place | done, owner look pending | 9d819b1, 775d683, 71ee5d6; `test-action-continuity` and `test-first-play-tips` pass locally (`?mode=play`); "Cups Expo now" opens the game. The plan asks the owner to see the first pet at 345 px |
| 2 · movements | partly | 05b551c, 578397a, 0e4fa8e; `test-gait-size`, `test-gait-pace` pass. Not done: performance budget on a named phone, blind normal-speed viewer, all five dogs through the full sequence. The owner reported motion still glitchy after these |
| 3 · teach one word | open | no commit since the plan; 6609294 (reward required) predates it |
| 4 · truthful walks, readable pack | open | only c995223 (park mess planted) touches the park since the plan |
| 5 · returning to an owned dog | partly | 4d897fc (offline reopen); trait-driven park choices not started |

### Phase 4 reviews (branch opus/phase4-fixes), 9 Dec 2026

Builder: Opus 5.5. Reviewers: separate Sonnet 5.5 sessions, briefed with the contract only.

| Cycle | Verdict | Confirmed findings | Repair |
|---|---|---|---|
| 1 | REVISE | F27 chip: a title alone is unreachable on touch, and ellipsis never draws on a flex box | cc7e528 (truncating span; the clipped-text law tightened) |
| 2 | REVISE | Record tools crossing the toggle at 1024 (15 px); watch-mode exit left focus on BODY; park art failure had no Try again | 0e3f9a3 (+ `overlap` law), 393a13d, 2a89b10 (F32) |
| 3 | REVISE, then all four fixes confirmed on ac3c0fd | toy captions over the second column at 320; "Paw" cut in the photo booth at 320; Escape left fullscreen on; region error an unboxed fill | ac3c0fd |

Follow-up reviews, 10 Dec 2026 (Sonnet 5.5, briefed with the contract only):
- F31 (8227012): PASS. Late sign-in checked in a browser (one consent request after /api/me answers, none before). Its note that the test checked neither the consent note nor late sign-in was folded into the test before commit.
- F33 (6bf18b9): REVISE. The page-wide boundary replaced the entry page when the email sign-in chunk failed, and the test had no negative case. Both fixed (panels fail in place; negative cases added) and confirmed in a browser. The commit's trailer read `REVISE->fixed`, which `test-review-trailer.mjs` does not parse; this commit carries the review for it. Not reached by the reviewer: the park-visit-settings failure path. Live on Worker 83950e97 (bundle index-DE-wm8c3.js); the test passes against production.

Not checked by any reviewer: real phones, Safari, iOS long-press for toy captions, native Escape out of fullscreen, the real camera path. Still open from this branch: F4/F30 (tip strip under 600 px tall), F25. F31 and F33 fixed 10 Dec 2026.

### December 11 companion release

The December 5 queue was partly stale. The guided capture lesson already offered a distractor and required a timely reward. The illustrated park already credited depicted encounters and used saved sociability in its owned Watch activity weights. The retained November rescue and spatial branches predate those changes. The separate 3D experiment is an archived design alternative.

| Item | December 11 disposition |
|---|---|
| F4 / F30 · short-screen floor and tip | The authored floor continues under the tip area at 320×568. The dog keeps its canvas bounds and paws. The equivalent, shorter Record tip fits without scrolling, and the Record still labels starter health examples in context. |
| F15 · favicon | The browser tab uses the existing illustrated Expo app icon. |
| F16 / F17 / F29 · printed Record | Restored the assertions for vaccines, parasite care, medical notes, photo captions and qualifications. Screen geometry follows explicit restoration of screen media. Added the path to release smoke with its PDF text extractor. |
| F25 · reaching care by keyboard | A focus-visible jump in the dog column reaches the care controls before Coach and Record. |
| First pet | Compact advice keeps its two-line block size. The previous 2.25 CSS px shift reproduced during a real touch in normal motion. The regression waits for the care action to finish. |
| Learned Sit | Five normal pairings, reload and a tap on the learned word drive the existing pose renderer. A held result releases back to idle. Everyday word associations still use the attention reaction. |
| Home Zoomies | The previous atlas transition jumped up to 12 views on the first reversal. Tested both reversal directions for all five dogs. The candidate landed within one view in the measured run. |
| Park Watch | A player taking the lead cancels the active chase or visit. Autonomy resumes after the input ends and the dog arrives. Passive Watch still earns no walking credit. |
| Owned habits | Ordinary affectionate care changes how often the awake, comfortable owned dog nudges or wags at home. Tests compare the choice distribution while ordinary Play retains the authored baseline. |
| First sign-in | Concurrent callbacks for the same provider identity now share one account, while returning callbacks preserve the join date and update provider metadata. No database migration. |

Release scope still refers to the existing open F1 typography comparison, F5/F21 maintenance review, F6 unused asset inventory and F7 prose measure. Phone frame-time budgets, real account-provider round trips and delivery to a physical phone require device or account evidence. The signed-in fixtures cover concurrency, conflict, export, deletion, visit consent, and reminders independently of live provider delivery.

### Post-hardening review · 13 December

- **F38** Local files are validated before replacing the dog and stored as bytes in this browser. Under the enforced CSP, textured GLB and embedded glTF render, survive reload and clear back to the illustration. The fallback explains missing files and older temporary references. Remote hosts require their own policy decision.
- **F4 / F30** Normal-size first pet and Record tips fit on the live 320×568 path. Independent review reproduced 68 CSS px of clipping at doubled text on the short phone and 27 px of toy overlap on the taller phone. The existing inline guidance remains when it fits. Otherwise a Read tip control opens the full copy, with Escape returning focus below the dog.
- **F35** The first single cold park sample on Nothing A059P, Android 17 and Chrome 159, reached the animation callback in 109 ms. The later protocol run logged a 125 ms cold sample and a 28 ms warm p95 over 30 accepted touches. The callback observed the heart before physical presentation. Physical touch-to-display and a second named handset remain open. The throttled desktop atlas-delay comparison had no repeatable improvement.
- **Independent review PASS** · post-hardened first-play and local models. On the candidate, Chromium and WebKit at 320×568 and 390×844 showed readable enlarged-text tips, usable dismissal and focus restoration without canvas movement on first pet. Also inspected 768×1024 and 1440×900. An independent reviewer attached, reloaded, replaced and cleared a local model with both engines under CSP, and verified that an unreadable replacement preserved the prior model. The browser dog remained recognisable through an independent first-care, learned Sit, walk and reload walkthrough. The owner-handset run and an uncoached human trial are separate evidence.

The same-site model URL field also checks readability before replacing an attachment. Independent review confirmed that a missing same-site file leaves the prior canvas mounted and a textured model from a working same-site URL renders after reload. The texture fixture uses a verified PNG so Chromium and WebKit exercise the same data.

**Independent visual review PASS** · touch-first illustrated park. Nothing A059P with Android 17 and Chrome 159 rendered the same five dogs at the same dimensions on the exact candidate. With reduced motion fixed for the matched screen comparison, 99.833% of park pixels matched exactly and sampled face channels differed by at most one level. The dogs' soft edges come from their alpha textures. Turning off multisampling on coarse pointers reduces an extra render buffer without rescaling the illustrations. Desktop and procedural 3D use their existing settings.

In the exact-build traces, MSAA-on comparison runs peaked at 116.2 ms between linked presentations. The candidate peaked at 116.2, 33.2 and 66.4 ms over three 20-second runs, all at a 16.6 ms p95. One comparison included a shorter viewport while a guide was showing. The evidence supports a narrower park mitigation with residual stalls. At the two measured Expo depths, planted-toe drift over the first 600 ms was 1.05 and 1.15 px normalized to a 200 px dog. This measures the planted pose, with its final step assessed in the separate clips.

### December 14 compact Care review

**Independent review PASS · GPT-6.2 Sol, dec14_care_independent.** Chromium and WebKit checked the Care cue at 320×568, 390×844, 768×1024, 1024×768 and 1440×900. With doubled text and long English and Thai names, the two-line slot offers Read note when needed. The control clears the meters, the full cue and Medicine are available together, and Escape restores focus. An actual touch on Medicine cleared sickness and survived reload in both engines. The short Own home and Pantry kept a stage of at least 284 px. A few WebKit captures immediately after resizing showed the room without the dog for a frame. Standard captures showed the dog, and this review establishes Care geometry and interaction. Physical resize and motion remain open.

### December 16 movement

The owner showed the dogs to colleagues on 15 December and saw them move roughly. Every draw call was recorded on the live build and compared frame by frame. All of these are from that build.

| Item | What was wrong, measured | Repair |
|---|---|---|
| **F40** · uneven frames | The frame limiter used a fixed 16.7 ms grid, which fits only 60 and 120 Hz screens. At 90 Hz half the frames stayed up twice as long as the others; at 144 Hz, 40%. | `frameDue` draws on whole screen refreshes. Nine refresh rates in `npm run test:domain`. |
| **F41** · park dogs changed view in one frame | About 142 hard cuts in two minutes: he walked away and sat side-on in the next frame, skipped 8 to 10 turn drawings, or flipped to face the other way. | One view angle per dog picks every drawing, and he turns to the side before a side drawing. |
| **F42** · phone Zoomies on the spot | 0.09 units of floor, a gallop that skipped 4 drawings a frame, and turns met with the legs spread. | He runs to the back of the room for real floor (0.6 units) and meets each turn with his legs gathered. |
| **F43** · stall when the movement art arrives | About 0.5 to 1.0 s frozen at home on a processor slowed five times; repeated 0.3 s stalls in the park. | The sheet is decoded in the background. At that moment the longest blocked stretch fell to about 0.1 s in two runs. The reviewer, slowing the processor four times and counting the whole load, saw the longest gap fall from 2.4–2.6 s to 0.4–0.6 s at home and from 1.0–1.5 s to 0.6–0.7 s in the park. A dog's decoded art is released when he leaves. |
| **F44** · walks, "Come closer" and interruptions | Walks began at full speed in one frame. "Come closer" began mid-turn if he was in another pose. A walk could stop dead when an idle timer ended. | Walks ease in and out, tricks wait until he stands, and he finishes a walk before he starts something else. |

`scripts/test-movement-continuity.cjs` holds F41, F42 and F44 and runs in release smoke. It runs Zoomies for all five dogs. Each movement rule failed on the live build. `test-gait-size` now names each dog instead of guessing by distance, which confused two dogs that crossed; with the size correction switched off it still fails. `test-gait-pace` passes again: it failed on the live build too, for a walk that crawled at each end.

Still rough: standing to gallop is one cut behind a short crouch, and gallop to turn is one cut at a matching pose, because no drawings exist between them. Not checked: a real 90 Hz phone, and Safari.

**Independent review PASS on the second pass · Sonnet 5.5.** The first pass returned REVISE: decoded art was never released, and the home test ran one dog. Both are fixed. The reviewer swapped dogs ten times in quick succession, opened and closed the park six times, lost and restored the graphics context, and repeated the swaps in WebKit; no blank dog and no art left in memory. It could not reproduce the 0.1 s figure in F43. It judged the cuts between gallop and turn slightly better than before, not gone: in its real-time recording 2 of 8 still fell on a spread-leg drawing, against 5 of 9 on the live build.

`test-first-play-tips` timed out once in three runs on both this build and the live one, only while the machine was overloaded. Dependabot's grouped update (pull request 16) stays unmerged: with `@clerk/backend` 3.38.0 the sign-in test rejects a valid session.

### December 17 · saving, touch and movement

- In a two-tab browser test, failed account discovery in Play stopped the next Own upload. A disposable owner saved revision 2 to the test server, then revision 3 stayed local after Play received 503. Each reconciled page now owns its upload permission. Explicit sign-out and account deletion still pause other tabs. The same test now receives the new revision and sees the owner tab pause on sign-out.
- Astra reproduced sleeping Expo waking and receiving trust while the reply said he had put his head back down. Waking and asking for space now give a distinct response and award no petting credit. A welcomed stroke can still discover a favorite spot. Local and invited park encounters use the same result for affection effects.
- Replacing Come closer with Zoomies could skip the crouch. The launch now tracks time spent settling and gathering separately, restarting both for each new command. The movement suite fails without the crouch when switching directly between these tricks. It also runs all five dogs and verifies park facing changes.
- Independent review PASS, Codex Dec17 reviewer. Chrome touch checked 320×568 and 390×844 at normal and doubled text. The short wake reply clears the dog and toy controls, the full note and tip are reachable, and Escape returns focus. Keyboard petting of a distressed dog shows the space reply without hearts or care credit. Cheek-stroke boop and high five still work. Motion was reviewed in code and tested through WebGL draw commands. Physical presentation and any remaining art seams need ordinary-speed handset evidence.

### December 21 · the dog's memory of the owner's days (life patterns, phase 1)

Plan: `design/life-patterns-plan-2026-12-21.md`. Builder Sonnet 5.5; reviewer Opus 5.5, given the contract only. Nothing visible changes in this phase.

- The game kept no record of when the owner shows up. `src/domain/rhythm.ts` now keeps one: per owner-day (04:00 to 04:00 local) the active seconds in each clock hour, the first and last minute of presence, visits and care counts, for 56 days. It lives in this browser only, under `tdc_rhythm_v1` (Play) and `tdc_rhythm_v1_owned_v1` (Own).
- It travels in the downloaded backup file and nowhere else. `scripts/test-rhythm-private.cjs` plays with a seeded memory and fails if any request carries it; `scripts/test-law-files.mjs` fails if anything under `worker/`, `cloud.ts` or `careLog.ts` names it.
- Review round 1, REVISE: an owned backup downloaded from a page without `?mode=own` carried Play's memory; the file check accepted inherited keys, unknown fields and hour bins of a whole day; on a clock-change night the day and the minute disagreed. Before that review the orchestrator had sent back a missed call from a hidden tab being recorded as the owner's presence.
- Review round 2, REVISE: the stricter file check refused memories the app itself could write (two windows in one hour; the repeated hour when clocks go back), and the next write replaced 56 days with an empty memory. Reducers now clamp to the validator's bounds, and a stored value that cannot be read is never overwritten.
- Review round 3, PASS: 200,000 random reducer calls around both clock changes in New York and Bangkok time, none refused by the validator.
- Open: a memory that cannot be read stops recording without telling the owner; the next phase shows that state. Two windows on one mode count time once per window up to the hour's cap. Not checked: Safari, a real phone, a browser with storage blocked.

### December 21 · what the dog noticed (life patterns, phase 2)

Plan: `design/life-patterns-plan-2026-12-21.md` section 4; rules in `design/life-patterns.md`. Builder Sonnet 5.5.

- `findings(memory, now)` turns the stored days into at most five plain sentences (arrival, last visit, late nights, weekend shift, part of the day, empty days, longest run), each with its `{n} of {of} days · since` and `early guess` under 7 days. None appears on fewer than 3 days. The selftest fails each rule one step below its threshold.
- The week grid is the first section of History & details: 7 owner-days by 24 hours in four flat steps, separated rows. It is hidden until a cell has something in it. Plan departure: cells run in owner-day order (04:00 first), so a 00:30 visit stays in the day it belongs to; the scale reads 04 · 10 · 16 · 22.
- `See an example week` shows a fixed example under `SAMPLE OWNER · not your data` and never touches storage (test-noticed compares storage before, during and after). A memory that cannot be read is said so and never written over; `Forget everything` is the way out.
- The home entry `Noticed ›` lives in the care header: the `care-together` line the plan named is hidden on the compact home screen. The stage rectangle moved 0 px at 320 and 390.
- Review REVISE, fixed: the sample label is sticky while sample content shows (the panel's `overflow:hidden` had made it the scroller; `clip` in the details); count findings carry a chip that says what was counted ("7 days recorded of the last 7", not "7 of 7 days" beside "2 nights"); the empty-days sentence names its real window and needs 7 days; the first-guess counter counts the same days the rules do; a tie between parts of the day is silent; the unlabelled hairlines are gone; rows have a 3 px gap, the day column is 26 px, narrow grids keep two hour labels; focus follows Keep it and Forget; `Noticed ›` has a 32 px hit area without moving the row or the stage.
- Review round 2, REVISE (Opus 5.5, contract only): at 320 the sticky sample label sat on top of `Back to my days` while scrolling; the longest-run chip reported the run length as days recorded ("4 days recorded of the last 10" when 7 were), which the orchestrator had found separately by reading the rule; a missing space in the chip; the house-law counts each rose by one. Fixed: the label sticks only inside its own sheet of grid and sentences, counted findings never say `early guess`, HL-size 351 and HL-z 37 as before.
- Review round 3, PASS: a 3 px scroll sweep at five widths found no covered control and the label in view whenever sample content was. Kept on purpose: a 15 px spacer under the sample sheet so the label stays over the last sentence; it moves the controls down 19 px while the sample shows.
- Not checked: Safari, a real phone and touch, real browser zoom (viewport and CSS stand-ins only), a screen reader, a fluent reading of the Thai paragraph, a browser with storage blocked. The usual-arrival line is one median, so two separate habits give a time between them.

### December 21 · follow my hours, greetings, a matching character (life patterns, phase 3)

Plan: `design/life-patterns-plan-2026-12-21.md`; rules in `design/life-patterns.md`. Builder Sonnet 5.5; reviewer Opus 5.5, given the contract only.

- `followHours(memory, now)` takes bedtime and wake time from the owner's last 14 finished days (7 recorded needed), half an hour either side of the medians, rounded to 30 and clamped to the controls. Default-on only while the owner has not set their own hours; it applies once an owner-day at the start of a visit and says so in one stage note. A hand change turns it off.
- Greetings (late nights, "did not expect you", "was waiting") replace the plain return line after a short absence; `chronotype` gives a live label (Weekender, Night owl, Early bird, Clockwork, Free spirit) in the notebook and the Own details line. None is stored; the pet save is untouched.
- Each threshold has a selftest that fails one step off; 19 mutations of those rules were each caught. `scripts/test-follow-hours.cjs` runs the seeded cases in a browser; two stage-level mutations (no once-a-day guard, ignoring the default rule) were each caught after the test was tightened.
- Found while testing: a controlled checkbox in the bedtime panel lost its first click, because the first touch of the care region re-renders the panel between the browser's toggle and React's change event (onChange never fired, the box snapped back). The control now toggles from `onClick` and what it shows. Any future checkbox in that panel will hit the same thing.
- The 13 px native checkbox failed the surface audit's 24 px floor and raised the bedtime dense count; the 32 px hit area with a 16 px drawn square clears both with no receipt raised. House-law counts held at HL-size 351, HL-z 37 (the new line reuses the `.pantry-room` size rule).
- Open: at 390 px the stage note truncates the sentence (`awake 08:30, asl…`), as the note bar does for any long note; the asleep hour is on the bedtime panel. Greetings need a recap-length absence (30 min or more), so a visit with no absence says nothing. Not checked: Safari, a real phone, a screen reader, the wake/bed marks on the week grid (skipped on purpose).

Phase 3 review round 1, REVISE, fixed:
- The followed-hours note was cut to `awake 08:30, asl…` at 320 and 390 px. New copy, hours first: `Your hours: up 08:30, bed 00:30.` The browser test measures `scrollWidth <= clientWidth` at both widths.
- `follow` was one flag in a memory shared by every dog, so a second dog's own hours could be rewritten. It is now `{dogId: boolean}`, bounded in the validator. The once-a-day guard is gone: it read finished days only, so the learned hours cannot change inside a day, and "apply only when they differ" already says nothing on a second visit. The browser test runs the two-dog sequence.
- Greetings almost never fired (overnight is over 6 hours and got `missed you`) and `waiting` could be said to someone who had already come that morning. Now: first visit of the owner-day only, replaces `missed you` when the last visit was within 36 hours, `waiting` within 30 min of the usual arrival, `did not expect you` only over 120 min away in a silent hour.
- The panel's note spoke even when the save failed; it now speaks only after a successful save. The ticked box draws a tick. `14 of 14 days` keeps together.
- Review round 2, REVISE: the two-hour test for "did not expect you" did not wrap around 04:00, so an owner who usually arrives at 04:10 was told so at 03:50; the disabled label left "5)" alone on a line at 320. Both fixed; the distance is now measured on the 24-hour clock. The coordinator ruled that a rhythm greeting replaces "missed you" when the previous visit was within 36 hours, because an ordinary night away is not a long absence.
- Review round 3, PASS: three dogs over three days left hand-set hours alone; without the once-a-day guard the hours were never applied or announced twice; boundary arrivals around 04:00 and midnight gave the right greeting.
- Kept on purpose: the note does not name the dog; at 320 the three-line "did not expect you" greeting makes the dog's canvas 17 px shorter while it shows (the stage frame does not move); following applies to the dog active when a visit starts.
- Not checked: a real tab returning after 30 minutes, two tabs at once, deleting and re-adding a dog, an imported dog id outside the allowed form, Safari, a real phone, a screen reader. One selftest case uses a day whose first visit is after its last, which cannot happen; its assertion still holds.

### December 21 · one question a day, and the real dog's day (life patterns, phase 4)

Plan: `design/life-patterns-plan-2026-12-21.md` section 6; rules in `design/life-patterns.md`. Builder Sonnet 5.5; reviewer Opus 5.5, given the contract only.

- `askFor` gives one question by the owner-day clock, only after 3 recorded days, once an owner-day, off with a switch in the Noticed controls. It shows in the stage bar (revised after review; see life-patterns.md) and waits for a free bar. The dog replies once in the stage note; nothing is paid for answering.
- The Coach's REAL LOG gains `Real {name} today: Walk Meal Training` with a 10-second Undo and a daily count capped at 6 a kind; a real performed rep logs `train` once in 30 minutes.
- `findings` keeps its five and reserves a slot for one answers finding and one real-dog finding; the sample week shows both.
- Decisions: the quiet-time offer counts as idle (it is typed `need` only because it has a button); 00:00 to 03:59 asks how the day is (owner-day clock); 15:00 itself belongs to the afternoon-and-after question. `logReal` now refuses a seventh entry instead of dropping the oldest, so the count shown is the count kept.
- Checks: selftest 594 checks; each rule mutated and caught (list in the report); closure fuzz now drives setAsks, unlogReal, logRealRep and bad question names. `scripts/test-checkin.cjs` is in release smoke. A `coach-real-day` surface was tried and not kept: REAL LOG exposes 40 existing hard-law hits (22 px fields, clipped trait labels) that are not this phase's; only `checkin-question` is recorded.
- Not checked: Safari, a real phone, a screen reader, Thai.
- Review round 1 (REVISE) and fix: the question moved out of the Now row (it hid Quiet and Reward; a double tap fired a care action) into the stage bar with a 60-second life, `Not today`, owner-day-turn guard, double-tap guard and focus to the reply; the Real row got 32 px equal-width buttons, a stable height, a 500 ms double-click guard and `Six is the most I log in a day.`; `asked-out` and `real-meal` texts reworded; chip `since` is the first day asked or logged, not the window start.
- Review rounds 2 to 4, REVISE: `Training · 1` wrapped and its button grew to 43 px; the row took two lines where one fits; the question stayed up during the Cups game, then during a Practice rep on a phone, then during a rep on wide layouts where there are no tabs. Fixed: buttons 92 by 32 px and never wrapping, one line at 768 and 1440, and the question waits for the Care tab, for any game or outing, and for a Coach rep at every width. The unproven double-tap guard was deleted; a double tap still stores one answer and changes nothing in the pet state.
- Review round 5, PASS. Open, should-fix: on wide layouts the rep's result card still counts as a rep in progress, so the question stays away until Next rep is pressed; the proofing path's rep phase is not reported, so the question could show during a proofing rep (read in the code, not run).
- Not checked: a real turn of the owner-day and a clock-change night in the browser, WebKit, long dog names in the question bar, a tip or recap arriving while the question shows, the park and the Record and Park tabs on a phone, the wide-layout checks at 768, two tabs at once, a real phone, a screen reader.

### December 22 · reminders at your hour (life patterns, phase 5)

Plan: `design/life-patterns-plan-2026-12-21.md`; rules in `design/life-patterns.md` ("Phase 5"). Builder Sonnet 5.5.

- Leftovers from the phase 4 review, both fixed in their own commit: the Coach result card is no longer a rep in progress (`CoachPanel` reports `armed` and `saving` only), and the proofing deck reports its rep from the cue to the result (`PracticeDeck`). Two cases in `scripts/test-checkin.cjs` (wide layout: the question returns while the result card shows; a proofing rep: no question bar during it); each fails with its fix removed.
- `preferUsualHour(at, memory, now)` in `rhythm.ts`: at least 7 recorded days among the last 14 finished owner-days; an hour is usual at 40% or more of them (integer test); the start of the first usual clock hour after `at` and within 3 hours, else `at`. Local wall-clock fields. `reminderTime` in `pushSchedule.ts` wraps it and leaves the time alone when the usual hour falls outside 07:00 to 22:00 local, so a late-night habit never pushes a reminder to the next morning; `scheduleCall` passes it as the `adjustTime` hook of `nextCallAt` only when `memoryState()` is `ok`. `buildPushSchedule` is untouched and still applies its window and follow-up rules; the server receives timestamps only.
- Said in the app: the "What {name} remembers" paragraph (English and Thai) now says two exceptions; the reminder explanation in the care details (`PushOffer`) adds `Reminders wait for an hour you are usually around.` when `hasUsualHours`.
- Checks: selftest 617 checks, 14 rule mutations all caught after two tests were added for the two mutants that escaped (an hour followed by another usual hour); `npm run test:push` adds a policy case over four time zones (no memory: schedule identical; with memory: only later, at most 3 hours, inside 07:00 to 22:00, follow-up rules unchanged); `scripts/test-rhythm-private.cjs` registers a fake subscription, leaves the page, and asserts the one `/api/push` body holds only timestamps and that a 20:30 call waited for 21:00, failing when the hook is removed.
- Decisions: the daytime guard in `reminderTime` (above); a usual hour already begun is never chosen, so a reminder never lands mid-hour at a time the owner was not asked about.
- Not checked: a real push delivery, Safari, a real phone, the unreadable-memory path in the browser (domain-level only), a clock-change night in the browser.
- Review round 1 (REVISE, four items), one fix commit. (1) Three writers shared one boolean: an abandoned proofing trial finishing in the background cleared the catch game's rep, so the question showed about 450 ms over "Stop training". Each level now reports the OR of its own state and its children's, in the same call (refs, no extra render): `PracticeDeck` reports `capture || proofing`, `CoachPanel` reports `deck || own`. Case in `test-checkin.cjs` (Proof it, Lure with a dog set not to respond, back to the catch game, Watch; no question bar while Stop training is on screen); fails on 6b3370d. An effect-per-level version was tried first and flashed the bar for one frame, which the same case caught. (2) The care-details sentence now needs a usual hour from 07:00 to 20:00 (`hasUsualHours`), so it never promises a move that cannot happen; selftest: scattered days false, only 23:00 false, 09:00 true. (3) Ruling: a moved reminder starts from 07:00 to 20:00 local, else the original time (a need at 18:00 moved to 21:00 left a one-hour window and pushed the follow-up to the next day); policy tests updated, the private test now uses a 20:00 usual hour with the clock at 09:30 (natural call 18:00; without the hook it stays 18:00 and fails). (4) The second exception now says the server keeps the times of the next reminders and that over a few weeks they show roughly the owner's usual hour; `life-patterns.md` says the same and that the server already sees when a schedule is sent or cleared.
- Review round 2, PASS (Opus 5.5, contract only). Re-tested: zero question bars while "Stop training" is visible in the abandoned-proofing sequence at 1024 and 1440, sampled every 100 ms; the reverse order, REAL LOG, switching trick or dog and leaving Coach mid-rep leave nothing stuck. `reminderTime` swept in 5-minute steps over 40 hours in Bangkok, New York, Lord Howe and Kolkata including clock-change nights: never earlier, never more than 3 hours later, no moved time outside 07:00 to 20:00.
- Open notes from round 2: a memory whose only usual hour is 07:00 shows the reminder sentence although no schedule differs from before (the daytime window already starts at 07:00); the paragraph says "I move those times" where a time moves only when a usual hour falls within 3 hours and inside 07:00 to 20:00; the paragraph does not say that the server sees when the app sends or clears a schedule (stated in `design/life-patterns.md`).
- Not checked: a fluent reading of the Thai sentence, a real push delivery, a real phone, Safari.

### December 22 · walk together (life patterns, phase 6)

Plan: `design/life-patterns-plan-2026-12-21.md` section 8; rules in `design/life-patterns.md` ("Phase 6"). Builder Sonnet 5.5.

**Not verified on a real phone. The movement threshold (`MOVE_SD = 0.6`) is untuned. The iOS permission flow is untested.** Everything below was driven with synthetic `devicemotion` events in desktop Chrome, a stubbed `requestPermission` and a clock the test moves itself.

- `src/utils/motion.ts`: the pure detector (standard deviation of acceleration magnitude over a 2 s window above 0.6 m/s², at least 6 readings in the window), the one-walk-per-outing tally (300 moving seconds), `magnitude` (acceleration when it holds three numbers, else the gravity-including one). `src/components/useWalkTogether.ts` is the switch and the listener, used by `CommonsPanel`.
- Where it lives: a dense checkbox in the park's dogs drawer, on the row of the view toggle. First built in the park header, where it clipped `Clear` and truncated the title at 320; moved before it was committed. The outing is the park visit (the panel being open); the app's other "walk" is an instant care tap, which has no duration.
- Shown only with `DeviceMotionEvent` and a coarse pointer, and only where the memory can be kept. A desktop browser has the event and no sensor, so a fine pointer sees nothing on the home, park or details surfaces (checked at 1280 and 390).
- Finding: `moved`, 3 days of 60 or more moving seconds in the last 14, `You were on the move for {m} min of our walks.`, in the real-dog slot after `real-walk` and `real-meal` (it speaks only when neither does). Not added to the sample week: the sample has a real walk, which would hide it.
- Found while building: this Chrome defines `DeviceMotionEvent.requestPermission`, so the rule "where it exists the switch starts off on every visit" also applies on this Chrome, not only iOS. The tests state which of the two cases each run means (`NO_ASK` strips it). A grant lasts until the page is loaded again.
- Checks: selftest 649 (the detector with still, walking, window and threshold steps; the five-minute rule; the finding; validity), 21 rule mutations at domain level: 17 caught at once; the population-versus-sample standard deviation escaped and a tighter threshold step (0.595 and 0.605) now catches it; a `reset` that no behaviour could tell from its absence was deleted; a three-day floor guarded twice is caught only when both guards are lowered together; one mutation crashes the selftest. 10 mutations on the hook in the browser, 9 caught at once and the tenth after one test was added for the escape (a "Counted as a real walk." note when the day's sixth walk made a seventh refused). `scripts/test-walk-together.cjs` is in the release smoke: no switch on desktop, switch on a phone, sensor-less turn-off in 3 s, seconds recorded only while on, visible and in the park, one walk per outing, Forget clears the movement and the choice, nothing sent, 320 and 390 layout (32 px hit area, nothing covered, header not clipped).
- Not checked: any real sensor, the real iOS or Android permission prompt, a phone in a pocket or a bag, a long outing, Safari, a fluent reading of the Thai addition. At 2 m/s² of swing without gravity the standard deviation is 0.62, barely over the line, so a gentle walk read through `acceleration` alone may count as still; the first thing to look at when the owner walks.

**Phase 6 review round 1 (REVISE), one fix commit.** (1) Real phones send `acceleration`; every test fed only the gravity-including field, and the magnitude measure needed about 1.9 m/s² on the first path, 0.85 vertical on the second and could not see horizontal swings. Now the RMS deviation of the vector from a per-axis line over the window (gravity and slow tilts drop out; both paths read A/√2), `MOVE_SD` kept at 0.6 (about 0.85 m/s² on one axis). Selftest and `test-walk-together.cjs` drive both paths, vertical and horizontal, 5, 60 and 100 Hz, still, 0.5, 1.0 and 3.0 m/s², a 90° tilt over 10 s; the old magnitude detector is kept in the selftest and fails the gentle cases. (2) The label takes the view toggle's face, 600 12px, through the `font` shorthand (no new size). (3) The on-note is `Walking together. Read only while the park is open. Not a step count.`: at most two lines at 320, one at 768. (4) The Thai names `"Walk together" (เดินด้วยกัน)`. (5) The auto-logged walk is stamped at the minute the visit's movement began.
- Known and open: a hard knock credits about 2 seconds; road noise or a vibrating surface can count as movement, so a car ride with the park open could log a walk; a walk also logged by hand counts twice; a clock jumping backwards undercounts; on a slow permission grant after leaving the park the switch is on at the next visit without its note; the switch is in the dogs drawer and owners need telling.
- Still not checked on any real phone.
- Review round 2, PASS (Opus 5.5, contract only). In the built page a gentle 1.0 m/s² walk at 60 readings a second stored 13 of 14 seconds on both sensor paths, vertical and horizontal. A still phone, light hand-held use, a slow car sway and a slow 90° tilt count nothing. The straight-line fit reads the tilt at 0.04 against 0.89 for a plain mean; its blind spot is a swing slower than about 0.5 Hz, below footstep rates.
- Open, should-fix: one knock, ten still minutes, then a walk stamps the logged walk at the knock, not where the walking began; the stamp should restart after a still gap. Fix it with the first threshold tuning.
- **Closed 22 Dec (afcbb3b), after the owner's first phone walk counted.** The outing tally splits movement into stretches (a still gap over two minutes ends one) and stamps the walk where the longest stretch began, the earlier one on a tie. Two new checks fail on the old rule. Review: opus-5.5 PASS, contract only, eleven mutations all caught, clock jumps safe. `MOVE_SD` stays 0.6: the owner's walk counted, and his phone lying still on a table counted nothing (both reported 22 Dec; phone model and browser not recorded). That is one phone: other phones, Safari, the iOS permission prompt, a phone in a pocket and battery cost stay unverified. Known: time with the screen locked or the page hidden reads as a still gap, so a walk with the screen off for over two minutes becomes two stretches and takes the longer one's start.
- Open, known: road noise or a vibrating surface at SD 0.6 and above counts fully, so a car or bus ride with the park open logs a walk; a quick turn of the phone credits about 2 seconds on the gravity-only path; the on-note still shrinks the park scene by 45 px for 6 seconds at 320 and 390.
- Owner's first field test: phone flat on a table for 2 minutes should store 0 moving seconds (any count means the threshold is too low); a slow 6-minute stroll, phone in hand, screen on, should say "Counted as a real walk." (no note means too high); a car or bus ride is expected to count; turning the phone a few times should add almost nothing.
- Not verified: any real phone, the iOS permission prompt, Safari, battery cost, a phone in a pocket.

### December 23 · Expo moves on every frame, and walks on a phone

Builder Opus 5.6. Commits b8ab05a and 3fdf11b. Reviewer: a separate agent that did not build it and only read the repo, over two passes. Commit 3fdf11b names the review without a file; this entry is that evidence.

- **Measured before:** the body drawing changed only 20 to 30 times in 60 frames, and at 390 px the dog never walked. In the park, walking sideways, 79 of 124 moving frames were held.
- **After:** 0 of 124 held in the park; 0 of about 167 walking frames held at 390 px at home.
- **Review pass 1, REVISE.** The step back showed a cut hind leg (away drawings 103–110); a motion map that never answered stopped the dog moving; the park never really retried a failed sheet; one frame of a turn showed two dogs; other dogs stepped back too; every return home spoke.
- **Review pass 2, PASS.** Those are fixed. Expo backs up facing you on six whole drawings (95, 80, 81, 87, 88, 89). Turn drawings 69 and 73 and walk drawings 118, 39 and 119 are passed over as well.
- **Open, S2:** a step back can restart right after an interruption that does not end in the automatic return. Single-frame snaps where drawings are skipped (turn 53→55, 57→59, 68→71, 72→75; walk 38→40). A soft grey band for 1–2 frames in the pose sweep. Green tint on some legs and ears in the turn.
- **Unchanged from before:** Expo's hind leg still looks cut in the park's away view (about drawings 105–110).
- **Guards:** `scripts/test-smooth-motion.cjs`, shown to fail with held drawings, no step back, no retry, smeared drawings, a stalled map, a spoken return and a park that gives up. `test-gait-pace.cjs` now forbids walking on the spot instead of forbidding a walk on a phone.
- **Not verified:** a real phone, Safari or Firefox, low-energy recovery, retry-timer cleanup (both read only). Interruptions, stalled map, reduced motion, high five and the other four dogs were reviewed on the build just before the last walk change.
- Nine browser tests outside CI fail on both the old and new builds; they are being handled separately.

### December 23 · nine failing browser tests

Builder Opus 5.6; reviewer a separate Opus agent, given the contract and not the builder's conclusions. It covered 320, 390, 768, 1024 and 1440 px, one- and two-line advice.

- App: the compact care strip had grown to 102.75–106.25 px against its 102 px height. Now 98.5 (320), 99 (390), 102 (768), 98.5 (1024), 101.39 (1440). Two-line leading 1.28 to 1.18, top air 6 to 5 px, digit to bar 3 to 2 px, 2 px clear above and below the 32 px button. `test-care-fit` now covers 320 and 768 too.
- App: time while the tab is hidden runs on the alone clock from its first minute again (lost in de1d0dd, designed in 9e5cf1a), across any number of short looks. An absence still costs three days at most.
- Tests: updated for behaviour adopted on purpose (first touch only wakes the dog, the recap opens on request, the closed Care note repeats the button, the cheer rides the floor strip). No limit was raised.
- Still failing, on purpose: `test-contact-polish` and `test-illustrated`. With reduced motion on, the park dog glides after the key is released (`IllustratedPark.tsx`) and is drawn 8.6 times a second against a target of 6 (`parkMotion.ts`). Handed to the movement session.
- Review round 1, REVISE: two-line advice touched the rule; 102.25 px at 768; repeated looks and long absences were charged wrongly. All fixed.
- Review round 2, PASS, one should-fix: a clock set back made visible time count as hidden. Fixed after the review with its own domain check; that one line was not reviewed again.
- Known: after a reload the hidden stretch is forgotten and the ordinary closed-tab rule applies. Names with many descenders touch the second line at 1024. Thai tone marks on the first line of two-line advice are cut, on `main` as well.
- Not checked: a real phone, Safari, a real discarded tab, two tabs at once.
- Follow-up after CI: `test:law` had grown at `play-record@320` (dense 1 to 2) and `noticed-empty@768` (gap 85 to 90). The first-time tip measured the dog's floor line before it moved, so a tip that fits collapsed to "Read tip"; it now measures again when the line moves. The shared close button of the care windows is 44 px, not 32, as STYLE.md asks. No receipt number or limit changed.
- Review round 3, PASS, including the clock line left unreviewed in round 2. Open: the close button in "While you were away" is still 28 px (a stage-note rule overrides it, same on `main`); a tip can collapse for a frame while the window is being resized, as before.

### December 23 · Paolo, Oreo, Mali and Hachiku move on every frame

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, over two passes on the built page, beside the live build.

- **Changed:** each dog has his own motion map and his own list of damaged drawings to pass over. Mali and Oreo back up on a phone to make room to walk; Paolo and Hachiku have whole toward drawings on one leg only, so they do not. Hachiku's views from behind were drawn in each other's place, so his head jumped sides halfway round; his far side is now read the other way. A back-up waits 12 s after an interruption.
- **Review pass 1, REVISE.** (1) With reduced motion the park dog walked at under half his pace: frames 170 ms apart were counted as 80 ms. (2) With his map missing, Hachiku flipped sides at 79 and 65. (3) Paolo showed a second face at 52→55 and 56→59; milder cases on Oreo 73→75, Mali 77→79 and Hachiku 53→55.
- **Review pass 2, PASS.** Reduced motion now covers 97.9 units in 2 s against 101.9 with normal motion, stops at once on release, and never enters the pond. With no map every turn stays on whole drawings, in order. In the five gaps the whole dog leans across and the drawing changes once: no second face in any frame viewed.
- **Open, needs the owner's say (art repair, all on the live site before this):** see-through legs in Hachiku's toward drawings 88–93 (the most visible), Paolo's 88–92, and the away drawings about 103–109 of all four. Walk starts still break the outline for up to 9 frames, Oreo worst; seen more often now that Mali and Oreo walk on phones.
- **Open, S2:** the rear of the turn changes in one clean jump at 68→72 (Mali, Oreo) and 72→76 (Mali), larger than the old steps, which showed dissolved drawings instead.
- **Tests:** `test-smooth-motion.cjs` covers all five dogs, the park's pace with reduced motion and a turn with no map; shown to fail with a damaged drawing back in, Paolo backing up, Hachiku's order undone, and the old time step. `test-palette-motion.cjs` and `test-movement-continuity.cjs` now read the drawing on screen (`shownFrame`), not the one being left.
- **Not verified:** a real phone, Safari, real-time feel (all judged on a stepped clock in headless Chrome), reduced motion on wide screens, the no-map park for Paolo, Oreo and Mali.

### December 23 · Thai marks cut in the care strip

Builder Opus 5.6; reviewer a separate Opus agent, given the contract and the diff, not the builder's conclusions.

- **Fault:** in two-line advice the strip cropped tone marks and upper vowels on the first line (`overflow:hidden` on `.care-cue>p`). Only advice hidden behind "Read note" is cropped now.
- **Second fault behind it:** uncropped, the tallest marks rise about 3.7 px and crossed the hairline above. A name with such marks drops that hairline; its space stays, so no height is added. Names without them keep it.
- **Heights:** 98.5 (320), 99 (390), 102 (768), 98.5 (1024), 99.5 (1280), 101.4 (1440), all as before.
- **Review: PASS** at those six widths, device scale 3, Chrome and WebKit, 17 name and advice cases. Tightest gap from mark to meter bar about 1.2 px (320).
- **Review round 2, PASS:** stacked Vietnamese accents (Ổ, Ấ) also drop the hairline (its round 1 finding, S2). The test narrows the advice so every width takes two lines, and ignores faint graphics-card noise (under 20 of 255 in what was seen; the limit is 40). It still catches a crop that takes only the last fraction of a pixel.
- **Guard:** the `thai-call` case in `scripts/test-care-fit.cjs` fails with the crop restored and with the hairline restored.
- **Open, S3:** the test does not measure mark to meter distance; text enlarged on its own to 16 px or more brings marks to the bars; the hairline also goes when a marked name falls back to "Read note", and for a name with an emoji such as ❤️ or decomposed accents; the ring on Å grazes the hairline by about 0.7 px.
- **Not checked:** a real phone, Safari itself, Firefox.

### December 24 · easier training and labelled menus

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, over four passes on the built page at 320 to 1440 px. A second agent, given no hints, taught Sit on a phone-sized screen.

- **Changed:** Coach opens on the next word to teach, with one main button; locked words say why in visible text; "Lure", "mark" and "Proof it" became plain words. The toolbar has names under its icons and the tabs have names beside theirs. The line above the dog and the care button suggest the same act for all 13 moods and 8 calls. Nothing covers "is waking up".
- **No-hints player:** taught Sit in 31 taps, and was lost when the hints vanished after the first star. Hints now stay on until switched off.
- **Pass 1, REVISE:** a sick dog wrapped the toolbar to two rows at 320 to 360; Coach always opened on Sit; harder practice hid its buttons at 320x568; leftover jargon; an empty badge on a recovered dog. All fixed.
- **Pass 2, REVISE:** the heading named Sit while the lesson taught Come; buttons 1 px apart up to 379 px. Fixed: 4 px, except with the ninth button (Meds) at 379 px or less, where 1 px keeps one row.
- **Pass 3, REVISE:** with hints off, a new word had no way to turn them back on. **Pass 4, PASS.**
- **Text sizes:** stage captions and help dots went from 11 to 12 px so the labels add no size. No receipt was raised. `test-visual-capture`'s failing case now uses a taller dog, since the main button moved up and the old one no longer covered it.
- **Open:** labels overrun the bar at 320 px with text at 200% and a sick dog; turning hints on from a word with no stars removes the button, so keyboard focus is probably lost; "Take a break" is cut at 320x568 once a harder session has started.
- **Not verified:** a real phone, Safari, a screen reader, dogs other than Expo.

### December 24 · rooms that keep the hours and show his needs

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, over two passes on the built page, 320 to 1440 px, five dogs, seven rooms, four periods.

- **Changed:** the home follows the player's clock (morning 6 to 10, afternoon, dusk 17 to 19, night); afternoon is the original drawing. House and Apartment lamps light at dusk. The bowl is full, half or empty from real hunger, toys come out when he is bored, and a bed is under him when he sleeps. The bed replaces the blanket that floated in front of him.
- **Pass 1, REVISE:** "is waking up" vanished at night (1.26:1); captions failed 4.5:1 for other dogs' palettes (Paolo 3.66), a fault the page already had by day; the toys button covered up to 65% of the toys; a sick dog asleep had no bed. All fixed.
- **Pass 2, PASS.** Captions checked in `test-living-home.cjs` for five dogs, seven rooms and four hours at 390, and by the reviewer at 320, 768, 1024 and 1440 with Paolo.
- **Frame rate:** equal at noon and at night in headless Chrome, also with the processor slowed six times.
- **Open, minor:** Paolo stands in front of much of the toys on short stages (up to 72%); "z z" touches the school blackboard frame at 768, and crosses his head for about a second while he lies down; mess draws over the bed; the lamp's glow is a hard-edged disc because gradients are not allowed; the hour turns in one cut.
- **Not verified:** a real phone, Safari, enlarged text.

### December 24 · the dog starts things, and tells what he did while you were away

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, over three passes on the built page, 320 to 1440 px.

- **Changed:** bored, he brings his toys to his feet; peckish (under 55, or under 70 within an hour of the usual arrival, which stays on the device), he pushes his bowl over and the care panel offers Feed. After an hour or more away, the return details name one or two small things he did. No meter moves.
- **Pass 1, REVISE:** a full bowl was pushed over and then refused; the panel asked for a stroke while the bowl asked for food; props and captions stayed out during training; the story said a sleeping dog watched the window. `App.tsx` now decides once what he starts, for the stage and the panel.
- **Pass 2, REVISE:** on wide screens a lesson runs beside Care and the props stayed out. Fixed; `test-living-home.cjs` fails on the earlier build.
- **Pass 3, PASS.** Props stay home through the first lesson and advanced practice at 390, 1024 and 1440, and return afterwards. A first lesson ending in a successful catch was not exercised in this pass.
- **Contrast at night with props out:** worst 6.23:1 with normal names (reviewer).
- **Open, minor:** after a very hungry spell near arrival he may ask for a second helping; a 24-character name wraps over the props at 320; the slide replays on each return to Care.
- **Not verified:** arrivals after midnight in the browser (domain test only), a real phone, Safari.

### December 24 · a park with hours, and friends

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, over three passes on the built page, 320 to 1440 px, with a mocked live park.

- **Changed:** the park follows the player's clock. The whole pack is out from 07:30 to 20:00, then goes home one by one; Hachiku stays all night (Expo when Hachiku is yours). The dogs list says when an absent dog is out again. A meeting counts once every ten minutes per neighbour: one has met, 4 a friend, 12 a close friend. It is saved with your dog.
- **Pass 1, REVISE:** trees in front of a dog flashed to daylight at night; the full-screen title was 1.2 to 2.1:1 at night; our Mali appeared beside a friend's Mali, or after bedtime; an imported dog counted as Expo; the simple 3D view stayed in daylight. All fixed. The reviewer also reported that the release list never ran the new test; the list was corrected.
- **Pass 2, REVISE:** our Mali did not come back after leaving the live park (an older fault); the simple 3D view could draw her twice; a clock moved back froze a friendship. All fixed.
- **Pass 3, PASS.** Night names measured 4.58:1 or better on every ground colour sampled.
- **Not built:** other people's dogs are not remembered, because the live park has no stable identity for them.
- **Open, minor:** friends' dogs are not drawn in the simple 3D view (older); dusk names over hedge 3.26:1 and trees 1.36:1 (3.76 and 1.54 by day already); a dog can leave up to 30 seconds late.
- **Not verified:** a dog leaving in the middle of a greeting, how often friends greet, a real live server, a real phone, Safari, a screen reader.

### December 24 · growing older, keepsakes, and three charts

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, over three passes on the built page, 320 to 1440 px and 900x420, five dogs, seven rooms.

- **Changed:** History & details shows the last 14 days: the lowest point of each need while you were here, care given per day, and how well each of eight words is known. A day without a visit stays empty. Milestones hang as keepsakes in the room, read from the save. An adopted puppy invites play before trust; an old dog stops trotting, naps and stretches more.
- **Where it is kept:** this browser only, per dog, 28 calendar days. Not in the save, the cloud or the backup file. "Forget everything" clears it, and the privacy note says so in English and Thai.
- **Pass 1, REVISE:** cleaning and medicine were not counted and an answered feed counted twice; old pages were kept too long; forgetting left the charts up; keepsakes hid behind bubbles, the dog and furniture; the learned tick was clipped. All fixed. Each room now has its own spot for three keepsakes.
- **Pass 2, REVISE:** a stroke as the training reward counted twice; Paolo hid the farm's first keepsake; a future-dated page was never dropped. All fixed.
- **Pass 3, PASS.** After it, the farm's order was turned so the newest keepsake hangs at the clear end, two captions were shortened for the rendered law, and the keepsakes became a list; checked by the builder only.
- **One colour on purpose:** each chart shows one series, so none needs a legend or a new colour.
- **Open, minor:** on wide screens a need bubble or "Dreaming" passes over keepsakes; a resting Hachiku covers one in school and house, and Paolo covers the oldest of three on the farm; at 900x420 they are too small to read. The notebook lists them all. If the device clock is moved back, training stops counting until it catches up.
- **Not verified:** a completed cups game, a real phone, Safari, a screen reader, a fluent reading of the new Thai sentence.

### December 24 · walking toward you and away, and turns without green

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, over three passes on the built page at 390x844 and 1280x720, five dogs, full and small art.

- **Changed:** a walk toward you or away is four whole drawings for every dog (one leg, both, the other leg, both), made from the one authored drawing of each and as tall as the standing view. Paolo and Hachiku can now back up and walk on a phone. The generated in-between views of the turn lost their green-screen tint; the authored views are untouched. No AI-drawn image is used.
- **Fixed, older:** a park dog sent away while facing you flipped for ever; a dog stopping exactly between two drawings that disagree showed both at once; without a flow map the park mixed smeared walking drawings in.
- **Measured, walking toward you, biggest change between two frames, live to new:** Expo 4.3 to 2.2, Paolo 10.9 to 5.6, Mali 8.2 to 4.3, Oreo 7.7 to 4.1, Hachiku 7.0 to 4.3.
- **Pass 1, BLOCK:** new model-drawn turn views froze as a double image where a dog holds still, tore Paolo's face and were off-model. All removed; the turn keeps its drawings and route.
- **Pass 2, PASS.** The size jump, the park without a map, and the weakened tests were fixed.
- **Pass 3, PASS**, after the green was removed: worst used view 1169 green pixels before, 16 after; outlines identical.
- **Tried and dropped:** leading the turn by matching points (eyes, ears, paws). The biggest jump fell 15 to 20 per cent but the body bent out of shape.
- **Open, minor:** the turn still jumps at about six wide gaps; when he stops after walking toward you his tail goes and his hind legs appear in one change. Both need new drawings by the owner. Some far hind legs (Oreo 49 and 63) are greyer than the next view; Paolo 55 keeps a faint smudge on one paw; a stray tick on Expo 104.
- **Not verified:** a real phone, Safari, how smooth it feels at real speed; park walks after the last rebuild of the flow maps.

### December 24 · the House becomes a room with depth and a garden

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, on the built page at seven sizes from 320x568 to 1920x1080, five dogs, at morning, noon, dusk and night. The owner saw a picture of the room first and approved it.

- **Changed:** the House home is drawn in one-point perspective: beamed ceiling, side walls, floorboards, a wide opening onto a garden, light on the floor that follows the hour, and slow motion that stops when reduced motion is asked for. Lamp, sofa, rug, curtains and hill painting stay. A daytime nap draws the curtains. Night dimming is cleaner in all seven rooms, and the lamp shade lights at dusk. The other six rooms keep their drawings.
- **Pass 1, REVISE:** bowl and toys on the wall when a phone is held sideways; the sofa ran through the wall; a slit in the closed curtains; stars over the tree and cloud; four small points. All fixed.
- **Pass 2, REVISE:** the shortened sofa read as an armchair, one star was still on the tree. Both fixed with the drawing the reviewer tried.
- **Measured by the reviewer:** house captions 5.2:1 or better where the reading was valid; 54 to 56 frames per second against 54 to 57 live, at 4x slowdown.
- **Tests:** `test-living-home` now covers the garden, the moon, reduced motion, the nap curtains, and bowl and toys on the floor at 844x390.
- **Pass 3, REVISE for one line:** the floor light tinted the sofa's left end. The light now stops at the sofa's outline.
- **Pass 4, PASS** on the final build.
- **Open, minor:** with a phone held sideways the dog can walk in front of the bowl.
- **Not verified:** a real phone, Safari or Firefox; frame rate after the last line changed.

### December 24 · the Farm becomes open country with depth

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, on the built page at eight sizes from 320x568 to 1920x1080, five dogs, at morning, noon, dusk and night. The owner saw a picture and a film of it first and approved it.

- **Changed:** the Farm home is drawn to one vanishing point: crop rows, hills, a winding path to the barn, silo, windmill, sheep, hen and chicks, and a tree with a tyre swing. Barn, tree, fence, hay and path stay, redrawn. The loft window lights at dusk. Slow motion stops when reduced motion is asked for. Hills and barn door take each dog's palette. No AI-drawn image is used.
- **Pass 1, REVISE:** Paolo and Mali hid keepsakes on the fence rail; the resting bowl covered the caption with a phone held sideways; chicks pecked in unison; the hen was cut by the dog; the new test guarded less than it said. All fixed. Keepsakes now hang from the tree's branch, newest on top.
- **Pass 2, PASS.** The other six rooms' keepsakes are identical to live.
- **Measured by the reviewer, before the last fixes:** 59.5 to 60.0 frames per second against 54.8 to 62.7 live, at 4x slowdown.
- **Tests:** `test-living-home` covers the farm's motion, stillness under reduced motion, loft light and moon, and bowl and toys at 844x390 in both drawn rooms.
- **Open, minor:** on wide screens a fluffy tail hides the lowest of three keepsakes, and Hachiku's also part of the second; the hen peeks from behind Paolo and Mali; the brought bowl can meet a paw with a phone held sideways.
- **Not verified:** a real phone, Safari or Firefox.

### December 25 · the Apartment becomes a corner room above the city

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, on the built page at eight sizes from 320x568 to 1920x1080, five dogs, at morning, noon, dusk and night. The owner saw a picture and a film of it first and approved it.

- **Changed:** the Apartment home is drawn to one vanishing point: glass behind him and at his left, a skyline, a park, a train and rooftops outside. Window, shelves, plant and lamp stay, redrawn. New: a rug, a low cabinet with a record player, and his lead on the wall. City windows light after dark, and a daytime nap lowers the blinds. No AI-drawn image is used.
- **Pass 1, REVISE:** with a phone held sideways he walked out through the glass and stood over the rooftops; the city stopped short; train and plane appeared in view; lit windows crossed a bar and a neighbouring tower; the moon overlapped a tower; floor light climbed the skirting; one pot was drawn twice. All fixed.
- **Shared code:** `floorReach` keeps him between the side walls in the House and the Apartment. At ordinary sizes the stage edge limits him first, so his range there is unchanged; the other rooms keep the full width.
- **Pass 2, PASS.** After it, a seam in the repeated rooftops (sideways only) was fixed by repeating each row on its own; checked by the builder only.
- **Measured by the reviewer, before the last fixes:** 61.2 to 62.7 page frames per second against 61.7 to 62.5 live, at 4x slowdown.
- **Tests:** `test-living-home` covers the apartment's motion, stillness, lamp, moon, blinds, bowl and toys, and that he stays between the walls at 900x420. That last check failed on the first build at -1.38 stage heights.
- **Open, minor:** the wall check cannot fail in a run where he happens to stay put. `test-motion-depth` fails now and then on the live build too (2 of 8 runs; 0 of 8 here).
- **Not verified:** a real phone, Safari or Firefox; frame rate after the fixes.

### December 25 · the small apartment becomes one room that does everything

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, on the built page at eight sizes from 320x568 to 1920x1080, at morning, noon, dusk and night. The owner saw a picture and a film of it first and approved it.

- **Changed:** the small apartment is drawn to one vanishing point: bed along the left wall, kitchen along the right. The window, shelf, cups, kettle, bed and cupboards stay, redrawn. New: the neighbours across the way with their washing and a cat, a round rug, pans, a plant and a string of bulbs. A daytime nap lowers the blind. No AI-drawn image is used.
- **Shared code:** `floorReach` now keeps him between the side walls here too.
- **Pass 1, REVISE:** the moon covered the chimney's corner; the cat's tail showed as a stray dot past the window bar, and after dark the cat never left. All fixed.
- **Pass 2, PASS,** on those fixes at 1440x900 only.
- **Measured by the reviewer, before the last fixes:** captions 4.7:1 at worst; 62.5 to 62.7 page frames per second at 4x slowdown, new and live alike; the other six rooms' markup and compared styles match live.
- **Tests:** `test-living-home` covers this room's motion, stillness, lamp, moon, blind, bowl and toys. Its wall check now always makes him walk, which closes the gap noted for the Apartment: with the limit removed it failed 2 of 2 runs, at -1.49 and -1.71 stage heights.
- **Open, minor:** Oreo's ear covers 13 to 14% of the middle keepsake at 1440 and 1920, Expo 15% of the lowest at 1440; in Paolo's sideways zoomies a hind paw touches the skirting. `test-motion-depth` still fails now and then, here and on the live build.
- **Not verified:** a real phone, Safari or Firefox; the walking range at ordinary sizes against live; three dogs walking sideways.

### December 25 · the School becomes one classroom, with a clock that tells the time

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo, on the built page at eight sizes from 320x568 to 1920x1080, at morning, noon, dusk and night. The owner saw a picture and a film of it first and approved it.

- **Changed:** the School is drawn to one vanishing point: tall windows down the left with a yard, a swing and trees outside, the blackboard ahead, the teacher's desk on the right. New: a pupil's desk, a turning globe, an apple, books, satchels on pegs. The wall clock shows the device's own time without redrawing the room. A daytime nap lowers the blinds. No AI-drawn image is used.
- **Shared code:** `floorReach` now keeps him between the side walls here too. The stage carries the minutes of the hour as `--now`, which only this room's clock reads.
- **After the owner's approval:** the panelling's rail was lowered, because the sleeping "z z" sat on its dark line at 1.59:1.
- **Pass 1, REVISE:** at night the moon was drawn over a window bar, two stars sat on a tree and a bar, and the blackboard cut the top off the eraser. All fixed.
- **Pass 2, PASS,** on those fixes at all eight sizes.
- **Measured by the reviewer, before the last fixes:** captions 4.7:1 at worst; 62.5 to 62.7 page frames per second at 4x slowdown, new and live alike; the other six rooms' markup and compared styles match live.
- **Tests:** `test-living-home` covers this room's motion, stillness, lamp, moon, blinds, bowl, toys, clock and side walls. It failed with the wall limit removed (-1.71 stage heights) and with the clock's minutes removed. In the full run 15 browser tests failed while the network was down and the computer was overloaded; 14 passed when run again, and `test-gait-size`, which had compared too few frames, passed on later runs here and on the live build.
- **Open, minor:** resting Hachiku covers about two thirds of the lowest of three keepsakes on wide screens. No test covers the moon against the window bars.
- **Not verified:** a real phone, Safari or Firefox; frame rate after the fixes; Mali, Oreo and Hachiku walking sideways.

### December 28 · every room is open in Play, from the picture

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo. The owner still saw "the old version" on the live site; four redrawn rooms were live, but behind History & details and 30 to 60 paw coins, with 18 to start. He approved opening them in Play.

- **Changed:** in Play every room is free to visit from a room picker beside the toys button, a native select. Room prices are gone from Play's details and pantry guide. In Own a dog, prices, buying and keeping are unchanged and there is no picker. On a stage up to 440px wide and 480px tall the picker is one 36px icon above the toys button.
- **Pass 1, REVISE:** at 390x664 and 393x660 the named picker covered the back paws; the icon clipped Paolo's paw; messes covered it; the toys button's hover label covered the room name. All fixed.
- **Pass 2, PASS:** no dog pixels under the picker for five dogs at eight phone sizes, two touch sizes, a tablet and a desktop. Contrast 7.7:1 or better. A free visit in Play left the owned dog's home and coins unchanged.
- **Tests:** the domain self-test covers free rooms; `test-bedtime-rooms` visits every room in Play with coins unchanged, checks the picker against the paws and toys at five phone sizes, and buys, keeps and is refused a room in Own a dog.
- **Two older tests corrected:** `test-play-space` counted every option on the page, now only the dogs. `test-care-fit` failed at 320px on two edge pixels at a difference of 41 against a limit of 40; marks cut on purpose gave 45 or more values past 80, so the limit is now 60.
- **Open, minor:** three messes still cover part of the toys button on small phones, as before this change.
- **Not verified:** a real iPhone (the select is 16px on touch so Safari should not zoom), Safari or Firefox; walking or sleeping dogs against the picker.

### December 28 · the Office becomes a planner's room

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo. The owner asked for the Office next, after five redrawn rooms.

- **Changed:** the flat Office is drawn in depth like the other five. A transit map with a small train, the pin board, folder shelves, a trestle desk with a lamp and a paper city, a long window with a crane, moon and lit rooms by night, a blind for daytime naps. The old laptop, mug, chair and plant are gone; the owner was told.
- **Pass 1, REVISE:** lit rooms drawn over the trees at night; sky and crane showing through the closed blind; trees and buildings ending short on a sideways phone; the lamp's foot over the paper city; a star cut by a bar; the train hiding a station ring; unfinished wall plans. All fixed.
- **Pass 2, PASS:** each fix checked where it was found, all five dogs against the lamp, the crane at both ends of its turn, dusk and morning on a small phone, two dogs asleep at night.
- **Measured:** sampled captions 5.3:1 or better; keepsakes clear the map and board at eight sizes; no running animation with reduced motion.
- **Tests:** the Office joins every check in `test-living-home` that covers the drawn rooms: motion and stillness, lamp and moon, props on the floor, the dog kept between the walls, the nap blind.
- **Open, minor:** the lamp's foot meets one paper block's outline by a pixel or two; on a sideways phone at night the stars gather in one pane.
- **Not verified:** a real phone, Safari or Firefox, frame rate.

### December 29 · Heaven becomes a dog's own sky

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo. The owner asked for Heaven, the last of the seven rooms to be redrawn.

- **Changed:** the flat Heaven is drawn in depth like the other six. A golden gate with a lantern and a flag in the dog's colour on a hill of cloud, floating islands with a bone tree and a dog house, a hydrant, paw prints, and a winged tennis ball by day; moon, stars and a dog-shaped constellation by night. The old gate, clouds and coloured day stars are kept, redrawn. The clouds change colour with the hour.
- **Removed:** the flat-room helpers in `homeScenes.ts`, which no room uses any more.
- **Pass 1, REVISE:** a rainbow beside a gate in the clouds is the common image for a pet that has died, against the owner's rule that nobody dies here; it is gone. Clouds ending short on sideways phones, the ball crossing the moon and stars at night, the ball appearing in open sky, three stars touching other things, and an island cut by the edge at 1920. All fixed.
- **Pass 2, PASS:** all six closed; nothing read as death or mourning to the reviewer.
- **Measured in pass 1:** other six rooms' markup matches live at 1440x900, noon; no running animation with reduced motion; dogs' outlines 1.64:1 to 2.05:1 on the clouds by day, about 4:1 at night.
- **Tests:** Heaven joins the checks in `test-living-home` for motion and stillness, lamp and moon, props on the floor. In the full run 69 of 84 browser tests passed while the computer was overloaded by another program; the other 15 and the surface law passed when run again on a calm computer, same build.
- **Open, minor:** at 1440x900 the ball's wingtips are cut by the top edge mid-trip, the small dog house sits between some dogs' ears, and "Dreaming" covers the constellation's tail; at 390x844 the leftmost day star is cut by the edge.
- **Not verified:** a real phone, Safari or Firefox, frame rate, walking dogs, measured caption contrast.

### December 31 · the front page opens on his room, and the meters say their names

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo. The owner asked for a full upgrade of the frontend.

- **Changed, front page:** the dog stands in the drawn House, which follows the time of day; it was a bare page. The room uses what the choices leave; a phone on its side puts it beside them. Its drawing loads after the dog, and he still shows without it.
- **Changed, care:** Food, Rest, Clean, Mood, Trust and Lively replace six icons, and are the words everywhere. The advice is the largest line on the strip. Care buttons fill a phone's width; from 640px the word sits beside its icon. The strip keeps its 102px limit.
- **Changed, Coach, History, Vitals, Park:** on tall screens under 1024px the word list starts open; Close shares History's title row; Vitals is one line per fact; park names have an outline.
- **Pass 1, REVISE:** front page buttons unreachable on short and sideways phones; "100" printed over a meter's name; Close touching a training heading; two names per meter. **Pass 2, REVISE:** overlapping text on a sideways phone, cut words in History at 320px. **Pass 3, REVISE:** focusing Restore pushed the sideways page up for good. All fixed.
- **Pass 4, PASS:** Restore, the sideways reading panel and the button bar, healthy and sick, at three phone widths.
- **Tests:** new `test-front-door`; it failed with the sideways fix removed and with the Restore fix removed. In the full run 81 of 85 browser tests passed. Three failures came from this change: a button 1px too tall, and two tests that expected the word list closed. `test-local-model` timed out. All four passed after the fixes; the other 81 were not all run again after the last button and Restore changes. The surface law passed twice.
- **Receipt:** most screens use one or two fewer text sizes; those are recorded. `coach-watch` keeps its old limits, because the dog's "?" bubble comes and goes while it is measured, on the previous build too.
- **Open, minor:** nine buttons sit 1px apart at 320 and 360px when he is sick; a failed sign-in with four providers at 320x568 leaves no space for the room, as before.
- **Not verified:** a real phone, Safari or Firefox, real sign-in, Thai or Chinese names on the new front page.
