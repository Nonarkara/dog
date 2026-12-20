# Tama-Dog-Chi: the dog that learns your day

Repository `/Users/nonarkara/Projects/dog` · live `https://dog.nonarkara.org` · `origin/main` = `127ff46` (21 Dec 2026).
Planned by Fable 5.2 for execution by Sonnet 5.5. Replaces the December anti-slop plan, which is finished.

## 1. Context

The first intention was a data-driven Tamagotchi, with dogs as the gimmick. The 1996 egg had a 4-bit chip, so it could only count down meters. Today's game still works that way: it stores counters (`careLog`), a few "last time" stamps and 28 care days. **It records nothing about when the owner shows up, so it cannot learn anything about the owner.** Both code surveys confirmed there is no hour-of-day data anywhere, on the device or the server.

This plan adds the missing layer: the dog keeps a small memory of the owner's days, works out patterns from it, and uses them.

Owner's decisions (21 Dec):

| Question | Decision |
|---|---|
| What it learns | Daily rhythm from visits · one-tap check-ins · the real dog's routine · phone movement |
| What it does | Lives to your rhythm · tells you what it noticed · nudges at the right time · grows a matching character |
| Where data lives | **On the device only.** It travels in the backup file. Nothing learned goes to the server. |
| Showing it | A clearly labelled sample week, replaced by real findings as data arrives |

Decisions I made (not the owner's to weigh):

- **No AI model, no server, no new dependency.** Every finding is a plain rule over stored counts (medians and shares). It works offline, costs nothing, and each claim can show the numbers behind it.
- **One exception to "device only", stated in the app:** the dog's bedtime and wake time are already a saved setting that syncs for signed-in owners. "Follow my hours" updates those two rounded times. Nothing else about habits leaves the device.
- Phone movement on a website only works while the page is open and gives no step counts. It ships last, behind an explicit switch, and is called done only after the owner tries it on his phone.

**The conservation law** (write the tests first): *every finding is a pure function of the stored memory, and every finding carries its count.* `findings(memory)` is deterministic; a day's hour bins sum to the seconds added that day; no finding appears with fewer than 3 days behind it; the sample never touches storage.

## 2. Rules for the executing model

Read first: `CLAUDE.md`, `.non-slop/AGENTS.md`, `STYLE.md`, `docs/design/SLOP-BINDING.md`, `README.md` ("A new machine", gates).

1. One phase per session, one concern per commit. Start with `git fetch origin && git status && git log --oneline -3 origin/main`. Use `export PATH=/opt/homebrew/bin:$PATH` on the M5 laptop.
2. Stage files by name. Never `git add -A`, never `--no-verify`. No new npm dependency. Never read `.dev.vars`.
3. Protected: handwriting face, Wada palettes, authored 2D dogs, every care/training action, the park, the 3D fallback, 34/32 px dense cells. No new art, no AI images.
4. **No new font size and no new colour.** Reuse the existing 11/12 px classes and palette tokens. Radius 0, no shadow, no gradient.
5. `App.tsx`, `CarePanel.tsx`, `CoachPanel.tsx`, `companionGame.ts` have lines 600–1,700 characters long. Edit with small unique anchors; never reformat or rewrap a file. Never shrink a file by more than 30%.
6. Every rule ships with a check that fails without it; paste the failing line in the commit message.
7. Builder is not auditor. After each phase a fresh subagent on a different model (Opus) reviews with only the contract in §10. Commit trailers: `Agent: sonnet-5.5`, `Design-Review: <reviewer> <PASS|REVISE> <evidence>` on any commit touching `src/components/**`, CSS or `index.html`.
8. Receipts may only shrink for existing surfaces. A new surface is recorded with `node scripts/law/surface-audit.cjs --dir dist --write`; read `scripts/test-baseline-ratchet.mjs` lines 70–78 for the trailer that lets the new record through.
9. **Stop and ask the owner** before: any change under `worker/` or `migrations/`, any change to `worker/security.ts` headers, anything touching sign-in, deleting existing content, or a gate that can only pass by raising an existing receipt.
10. Each phase ends with CDPT: push, green `checks.yml`, `npm run deploy`, then the live checks in §9. Report what was not verified.
11. Copy: use the exact strings in this plan. Plain words, no advice about health or sleep, no praise or blame. The dog reports; the owner judges.

## 3. Phase 1 — the memory (no visible change)

**New `src/domain/rhythm.ts`** (pure, no `Date.now()` inside; every function takes `now`):

```ts
export interface RhythmDay {
  sec: number[];            // 24 entries: active seconds per local clock hour
  first: number; last: number; // minutes after local midnight of the owner-day, 240..1679
  opens: number;
  care?: Partial<Record<CareKind, number>>;
  ask?: { sleep?: 0|1|2; out?: 0|1; mood?: 0|1|2 };
  real?: { walk?: number[]; meal?: number[]; train?: number[] }; // minutes, max 6 each
  moved?: number;           // seconds the phone was moving
}
export interface Rhythm { v: 1; since: number; days: Record<string, RhythmDay>; follow?: boolean; asks?: boolean; motion?: boolean; lastSaid?: Record<string,string> }
```

- **Owner-day starts at 04:00 local.** `ownerDay(now)` = local date of `now − 4 h`; activity at 00:30 belongs to the previous day with minute 1470. This keeps late nights in one piece and avoids circular maths.
- `WINDOW_DAYS = 56`. Every write prunes the oldest days beyond 56.
- Reducers: `addActive(r, seconds, now)`, `addOpen(r, now)`, `addCare(r, kind, now)`, `answerAsk`, `logReal`, `addMoved`, `emptyRhythm(now)`.
- `validRhythm(x): x is Rhythm` — the backup file is a trust boundary: reject wrong types, more than 56 days, non-finite or out-of-range numbers, arrays not exactly 24 long, keys that are not `YYYY-MM-DD`.

**New `src/utils/rhythmStore.ts`**: key `modeKey('tdc_rhythm_v1')` through `gameStorage` (`src/utils/portal.ts`), so Play and Own stay separate and portal mode works. `readRhythm()`, `updateRhythm(fn)`, `forgetRhythm()`. Plain read-modify-write; comment `// ponytail: last writer wins across tabs, at most one 15 s slice lost; use the progress mutex if that ever matters`.

**Recording hooks in `src/App.tsx`** (three places, nothing else changes):
- The 15-second active slice (interval near line 499): when the existing guard passes, call `updateRhythm(r => addActive(r, 15, Date.now()))` in the interval callback, **outside** the `commitPet` reducer.
- On mount, and on `visibilitychange` to visible after 30 minutes hidden: `addOpen`.
- Where `logCare(out, action)` runs (near line 655) and the other `logCare` call sites (`App.tsx:472`, `680`, `CaptureGame.tsx:140`, `parkOuting.ts`): `addCare` with the same kind. For the pure `parkOuting.ts`, record at its caller instead.

**Backup** (`src/utils/downloadOwnedBackup.ts`, `src/utils/progressStore.ts`): the downloaded file gains a top-level `rhythm` key beside `format/adoption/save` (`validOwnedBackup` ignores extra top-level keys). `restoreOwnedBackup` writes it back only if `validRhythm` passes. **`ownedBackup()` itself is unchanged**, so the cloud save never carries it.

**Checks**
- `src/domain/selftest.ts`: new `RHYTHM` section (use `ok()`, fixed clocks): hour bins sum to seconds added; 04:00 boundary; 56-day prune; `validRhythm` rejects eight malformed shapes; JSON round trip.
- New `scripts/test-rhythm-private.cjs` (add to `scripts/test-release-smoke.sh`): seed a 14-day memory, play for a minute including a care action, record every network request; fail if any request body or URL contains `tdc_rhythm`, `"sec":[` or `"opens"`. Also assert the downloaded backup contains `rhythm` and that restoring it brings the memory back.
- Static guard in `scripts/test-law-files.mjs`: nothing under `worker/`, and neither `src/utils/cloud.ts` nor `src/utils/careLog.ts`, mentions `rhythm`.

## 4. Phase 2 — what the dog noticed (the visible payoff)

**`findings(r, now): Finding[]`** in `rhythm.ts`, where `Finding = { id; text; n; of; since; early: boolean }`. `n` = days supporting it, `of` = days looked at, `early` = fewer than 7 days. Nothing with `n < 3`. Medians, never means. At most five are shown, in this order:

| id | Rule | Exact text |
|---|---|---|
| `first` | median of `first` | `You usually arrive around {HH:MM}.` |
| `last` | median of `last` | `Your last visit is usually around {HH:MM}.` |
| `late` | days in the last 7 with `last` ≥ 1500 (01:00), needs ≥ 2 | `{k} nights this week you were here after 01:00.` |
| `weekend` | ≥ 2 weekend and ≥ 3 weekdays, median `first` differs ≥ 45 min | `Weekends start {m} min later than weekdays.` (or `earlier`) |
| `part` | largest share of seconds among morning 04–12, afternoon 12–17, evening 17–22, night 22–04, needs ≥ 40% | `Most of our time is in the {part}.` |
| `gaps` | days with no visit in the last 14, needs ≥ 2 | `{k} days without a visit in the last 14.` |
| `run` | longest run of consecutive days, needs ≥ 4 | `Longest run: {k} days in a row.` |

Each line shows its evidence as a data chip: `{n} of {of} days · since {D Mon}`, plus `early guess` when `early`.

**New `src/components/Noticed.tsx`**, rendered as the first section of the existing "History & details" dialog (the `detailView` branch of `CarePanel.tsx`, beside `.owned-diary`). No new dialog, no new bar.

- **Design read:** *the dog's field notebook: one week drawn as a strip chart, then the plain sentences it supports.* **Reference:** a tide table. **Grid:** `column`.
- **The one thing that wins:** a week grid. 7 rows (owner-days, newest at the bottom, weekday as the row label) × 24 hour cells. Cell fill is the dog's palette ink at four flat steps (none, under 1 min, under 5 min, 5 min or more). A hairline marks the learned wake and bed hours. Row height about 12 px; the grid is as wide as the column and no taller than 7 rows plus an hour scale (00 · 06 · 12 · 18).
- Under it, the findings as sentences with their chips. Under those, one quiet line of controls.
- Accessible: each row has an `aria-label` such as `Monday: active 07:00 to 08:00 and 21:00 to 23:00`; fills are not the only signal (the sentences repeat the facts).
- **States, all designed:** no data (`Learning your days. First guess after 3 days: day {n} of 3.` plus the sample button) · early (3–6 days, chips say `early guess`) · steady · storage unavailable (`This browser is not keeping the memory, so nothing can be learned here.`).
- **Sample week:** button `See an example week`. It renders a built-in `SAMPLE_RHYTHM` (14 fixed days, defined in `rhythm.ts`) through the same `findings()` and the same grid, under a label that stays visible the whole time: `SAMPLE OWNER · not your data`. It is never written to storage. Button `Back to my days` returns.
- **What the dog remembers** (one short paragraph, English and Thai, in the pattern of `ParkConsent.tsx`): what is kept (visit times, care counts, answers, real-dog logs), where (this browser, 8 weeks), that it is in the backup file and not sent to the server, and the bedtime exception from §1. Button `Forget everything` → confirm → `forgetRhythm()`.
- **Entry point on the home screen:** no new row. In the compact `care-together` line of `CarePanel.tsx`, when at least one finding exists, replace the `Total …` item (it stays in the details view) with a text button `Noticed ›` that opens the details dialog. The stage rectangle must not move by more than 1 px; measure before and after at 320 and 390.

**Checks:** selftest cases for every rule above (below threshold → absent; `n`, `of`, `since` always present; sample gives the same findings every run). Add surfaces `noticed`, `noticed-empty`, `noticed-sample` to `scripts/law/surfaces.cjs` (seed `tdc_rhythm_v1` the way the file seeds `canine_os_save_v3`). New `scripts/test-noticed.cjs` in release smoke: empty state, seeded steady state shows the grid and five sentences, sample label visible while the sample shows and storage unchanged afterwards, Forget clears, keyboard reaches and leaves.

## 5. Phase 3 — the dog lives to your rhythm

- `learnedHours(r, now)`: needs ≥ 7 days. `wake` = median `first` − 30 min, rounded to 30, clamped 240–600. `bed` = median `last` + 30 min, rounded to 30, clamped to `BEDTIME_EARLIEST`–`BEDTIME_LATEST` (`src/domain/companionGame.ts`).
- **Follow my hours** (`src/components/CareExtras.tsx`, beside the existing Bedtime and Usual wake controls): a checkbox, on by default once 7 days exist; before that it is disabled and reads `Follow my hours · needs 7 days (now {n})`. When on, once per owner-day and only if the value changed, apply the learned hours through the existing `onPreference` path, so the dog still has exactly one bedtime. Changing Bedtime or Usual wake by hand sets `follow = false`.
- **Greetings** (`src/domain/absence.ts` gains optional rhythm arguments; `welcomeBack` keeps its current behaviour without them). Each fires at most once per owner-day, tracked in `lastSaid`:
  - Arriving within 30 min of the usual `first`: `{name} was waiting. You usually come about now.`
  - Steady data and this clock hour has never been active: `{name} did not expect you at {HH:MM}. You are usually here around {HH:MM}.`
  - Once per week, when `late` ≥ 3: `{k} late nights this week. {name} stayed up with you.`
- **A matching character** — `chronotype(r, now)`, needs ≥ 14 days, computed live and never stored in the pet save. First match wins: `Weekender` (≥ 60% of seconds on Saturday and Sunday) · `Night owl` (median `last` ≥ 23:30) · `Early bird` (median `first` ≤ 07:00) · `Clockwork` (middle half of `first` within 30 min) · `Free spirit`. Shown in the details view after the existing character (`Adult · Playful · Night owl`) with one line each:
  `Weekender: saves the best of the week for the weekend.` · `Night owl: wide awake when the house is quiet.` · `Early bird: up before the kettle.` · `Clockwork: could set a watch by you.` · `Free spirit: never the same day twice.`
  The existing five characters and their one-time reveal are untouched.

**Checks:** selftest for `learnedHours` clamps and rounding, each chronotype and its precedence, each greeting's condition and once-a-day limit. Extend `scripts/test-sleep-recovery.cjs` or add `scripts/test-follow-hours.cjs`: seeded night-owl memory moves bedtime; a manual change turns following off and it stays off after reload.

## 6. Phase 4 — check-ins and the real dog's day

- **One question a day, never in the way.** `askFor(r, now)` returns a question only if none was answered this owner-day and `asks !== false`. `CarePanel.tsx` shows it in the "Now" slot **only when the existing next step is the idle suggestion** (no need, call or wish pending). Answers are dense 32 px buttons. Ignoring it is the skip.
  - Before 12:00: `Slept well?` → `Yes` / `So-so` / `No`
  - 12:00–15:00: `Been outside today?` → `Yes` / `Not yet`
  - After 15:00: `How is the day?` → `Good` / `Okay` / `Hard`
- The dog answers through the existing stage note, using existing poses only: `Yes/Good` → `{name} wags.` · `So-so/Okay/Not yet` → `{name} leans on you.` · `No/Hard` → `{name} stays close.` **No coins, trust or other reward for answering**: paying for answers buys taps, not truth.
- New findings: `asked-sleep` `You slept well on {k} of {n} days I asked.` · `asked-out` `You were outside on {k} of {n} days I asked.` (each needs `n` ≥ 3). No finding links an answer to a cause.
- A checkbox in the Noticed controls: `Ask me one question a day`.
- **The real dog's day** (`src/components/CoachPanel.tsx`, in the existing LOG mode, which already means "with the real dog"): one row using the existing `TINY_BTN` class, `Today with the real {name}:` `Walk` · `Meal` · `Training`. A tap logs now; the button then reads `Undo` for 10 seconds. A real, performed training rep also logs `train` (at most once per 30 minutes).
- Findings: `real-walk` `Real walks usually happen around {HH:MM}.` · `real-meal` `Meals usually happen around {HH:MM}.` (each needs ≥ 3 logged days).

**Checks:** selftest for `askFor` timing, one per day, the off switch, and the new findings. `scripts/test-checkin.cjs`: the question never shows while a need is pending; one tap stores it and it does not return that day; the Coach row logs and undoes.

## 7. Phase 5 — nudges at your hour

- `preferUsualHour(at, r, now)` in `rhythm.ts`: with steady data, move a reminder **later** to the start of the owner's next usually-active hour (an hour active on ≥ 40% of days) when that hour begins within 3 hours after `at`. Never earlier than `at`, otherwise unchanged.
- Wire it in `src/utils/push.ts` (line 87): `nextCallAt(state, now, t => preferUsualHour(t, readRhythm(), now))`. `buildPushSchedule` still applies the 07:00–22:00 window after it. The server still receives only timestamps; **no Worker change**.
- Add to the reminder explanation in care details: `Reminders wait for an hour you are usually around.`

**Checks:** add cases to `scripts/test-push-schedules.ts`: no data → unchanged; never earlier; never more than 3 h later; result stays inside the daylight window; follow-up rules unchanged. `npm run test:push` must stay green.

## 8. Phase 6 — walk together (phone movement; last, may be cut)

- New `src/utils/motion.ts`: a detector fed by `devicemotion`. "Moving" = the standard deviation of acceleration magnitude over a 2-second window is above `MOVE_SD = 0.6` m/s² (`// ponytail: one threshold; phones differ, so this is the tuning knob`). Runs only while the page is visible and the switch is on.
- A switch `Walk together` in the walk/park outing controls, shown only where `DeviceMotionEvent` exists. On iOS the tap calls `DeviceMotionEvent.requestPermission()`. Refusal leaves it off and says `Movement stays off.`
- While on, moving seconds go to `addMoved`. Five or more moving minutes during one outing logs a real walk, with the note `Counted as a real walk.`
- Finding `moved`: `You were on the move for {m} min of our walks.` Label in "What the dog remembers": `Movement is read only while this page is open. It is not a step count.`
- If the browser blocks the sensor because of the `Permissions-Policy` header in `worker/security.ts`, **stop and ask**: that is a Worker change.

**Checks:** selftest feeds the detector synthetic still and walking samples. The desktop surfaces must show no switch. **Unverified until the owner walks with his phone**; say so in the report and in `design/findings-2026-12.md`.

## 9. Verification (every phase)

Local, from the repo root:

```bash
npm run build && npm run check && npx tsc --noEmit
npm run test:domain && npm run test:care && npm run test:push
npm run gate && npm run test:law
npm run test:release-smoke
```

Then look at it: preview the build, open "History & details" at 320, 390, 768, 1024 and 1440, in the empty, steady and sample states, with a long Thai dog name and at 200% text. Screenshots go to `.audit/` (ignored by git).

After deploy: the live bundle name equals a fresh build's; `npm run gate:live`; `npm run test:law:live`; `DOG_URL='https://dog.nonarkara.org/?mode=play' node scripts/test-noticed.cjs` and `scripts/test-rhythm-private.cjs`; LINE and Google sign-in starts still redirect.

Docs in the same phase that changes behaviour: a short "What the dog learns" section in `README.md`, a new `design/life-patterns.md` (the rules table, thresholds, the device-only promise and its one exception), and a line per finding in `design/findings-2026-12.md`. Record one lesson in the shared vault with `brain capture` after Phase 2 ships.

## 10. Independent review brief (give the reviewer only this)

Branch name, the preview URL, "assume at least one defect exists", and this contract:
- No hard-law hit at 320, 390, 768, 1024, 1440 on the new and changed surfaces; no existing receipt got worse; the stage did not move.
- The week grid is the first thing the eye lands on; no box more than twice its words; no new font size or colour; nothing protected changed.
- Every sentence the dog says about the owner shows a count, and none appears with fewer than 3 days of data. The sample is labelled for as long as it is on screen.
- With a seeded memory, no network request carries memory data. `Forget everything` leaves no `tdc_rhythm` key.
- Keyboard reaches and leaves every new control; the question never covers or delays a care need.

Report: PASS / REVISE / BLOCK, widths checked, each finding as selector + measurement + image path, what was kept on purpose, what could not be checked. At most 300 words.

## 11. Out of scope

Storing habits on the server, anonymous totals, AI-written insights, health or sleep advice, step counts or health-app data (these need a phone app), new art, the open type-scale question (F1), and email sign-in.

## 12. Files

New: `src/domain/rhythm.ts`, `src/utils/rhythmStore.ts`, `src/components/Noticed.tsx`, `src/utils/motion.ts`, `scripts/test-rhythm-private.cjs`, `scripts/test-noticed.cjs`, `scripts/test-follow-hours.cjs`, `scripts/test-checkin.cjs`, `design/life-patterns.md`.
Changed: `src/App.tsx` (three recording hooks, greetings), `src/components/CarePanel.tsx`, `CareExtras.tsx`, `CoachPanel.tsx`, `src/domain/absence.ts`, `src/domain/selftest.ts`, `src/utils/downloadOwnedBackup.ts`, `progressStore.ts`, `push.ts`, `src/index.css` (grid cells only), `scripts/law/surfaces.cjs`, `scripts/test-law-files.mjs`, `scripts/test-release-smoke.sh`, `scripts/test-push-schedules.ts`, `design/surface-receipt.json` (new records only), `README.md`.
Reused, not rewritten: `gameStorage` and `modeKey`, `logCare` call sites, `onPreference`, `nextCallAt`'s `adjustTime` hook, `buildPushSchedule`, `welcomeBack`, the `ParkConsent` text pattern, the surface audit.

## 13. Order

| Phase | What ships | Depends on | Size |
|---|---|---|---|
| 1 | The memory, backup, privacy check | – | 1 session |
| 2 | "Noticed" notebook, week grid, sample week | 1 | 1–2 sessions |
| 3 | Follow my hours, greetings, matching character | 2 | 1 session |
| 4 | Daily question, the real dog's day | 2 | 1 session |
| 5 | Reminders at your hour | 1 | half a session |
| 6 | Walk together (phone movement) | 4 | half a session, owner tests |

Real findings need real days: after Phase 2 ships, the owner's own dog shows an early guess on day 3 and steady findings on day 7. The sample week covers demos until then.
