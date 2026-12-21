# What the dog learns (life patterns)

Plan: `life-patterns-plan-2026-12-21.md`. Code: `src/domain/rhythm.ts` (memory and rules), `src/utils/rhythmStore.ts`, `src/components/Noticed.tsx`.

## The promise

The memory of your days stays in this browser (`tdc_rhythm_v1`, Own: `tdc_rhythm_v1_owned_v1`) for 56 days. It goes into the backup file you download and nowhere else: nothing under `worker/`, no cloud save, no request. One exception, said in the app: the dog's bedtime and wake time are already a saved setting that syncs when you sign in. `scripts/test-rhythm-private.cjs` fails if any request carries the memory.

## What each sentence rests on

Owner-days run 04:00 to 04:00 local. Medians, never means. A rule that has fewer than 3 days behind it is silent. Every sentence shows a chip with its count, plus `early guess` under 7 days (median findings only: a count is not a guess). Median findings (`first`, `last`, `weekend`, `part`): `{n} of {of} days · since {D Mon}`, `n` the days used and `of` the days looked at. Count findings (`late`, `gaps`, `run`) already carry their count in the sentence, so the chip says what it was counted over: `{n} days recorded of the last {of} · since {D Mon}`, where `n` is the days with anything on record in the window (for `run` too, not the run length). The window is the last 14 owner-days and never reaches back past the first day on record. "Finished" days leave out today, which is still going.

| id | Rule | Sentence |
|---|---|---|
| `first` | median first minute, today included | You usually arrive around HH:MM. |
| `last` | median last minute, finished days | Your last visit is usually around HH:MM. |
| `late` | at least 2 of the last 7 finished days end at 01:00 or later | K nights this week you were here after 01:00. |
| `weekend` | at least 2 weekend and 3 weekday days; medians of `first` differ by 45 min or more | Weekends start M min later (or earlier) than weekdays. |
| `part` | largest share of seconds among morning 04 to 12, afternoon 12 to 17, evening 17 to 22, night 22 to 04, at least 40% and at least 5 points ahead of the second (a tie is not a finding) | Most of our time is in the evening. |
| `gaps` | at least 2 finished days with no visit | K days without a visit in the last N. (N is 14, or the days since the first record if fewer; needs N of 7 or more.) |
| `run` | longest run of consecutive visit days, at least 4 | Longest run: K days in a row. |

At most five show, in the order above.

## The notebook

First section of History & details. A week grid (7 owner-days, newest last, 24 cells in owner-day order starting at 04:00, so a late night stays inside its own day) in four flat steps of the dog's palette ink: none, under 1 min, under 5 min, 5 min or more. Rows are separated by a gap so seven days read as seven rows; with a narrow grid only the 04 and 16 hour labels show. The sample label sticks to the top of the details while any sample grid row or sentence is in view, and only inside its own sheet (label, grid, sentences), so it releases before the controls instead of covering them. The usual-arrival and last-visit hairlines were removed for this phase (unlabelled); they return in Phase 3 with Follow my hours. States: nothing drawn yet (words only), early, steady, memory unreadable (never written over; the way out is Forget everything), storage unavailable. `See an example week` shows `SAMPLE_RHYTHM` (fixed, never stored) under `SAMPLE OWNER · not your data` for as long as it is on screen.

The home entry `Noticed ›` sits in the care header, because the compact `care-together` line is hidden on the home screen; it appears only when a sentence exists.

## Phase 3: follow my hours, greetings, a matching character

All three read the same stored days and add nothing to the pet save. Thresholds are fixed in `src/domain/rhythm.ts` and each has a selftest that fails one step off.

**Follow my hours.** The last 14 finished owner-days (today is just starting when a visit begins, so it is left out); at least 7 recorded, else nothing. Wake = median first visit less 30 min, bed = median last visit plus 30 min, each rounded to the nearest 30 (halves up) and clamped to what the controls show: wake 04:00 to 10:00, bed 20:00 to 01:00. Medians, never means.

- **On or off.** `follow === true` is on, `false` is off. When it has never been chosen it is on only while the dog's bedtime and wake time are still what a new dog gets (`atDefaultHours`); an owner who set their own hours is never overridden, and the box is offered, unticked. The first time it applies it stores `follow = true`.
- **When it applies.** Once per owner-day, when a visit starts (the same moment a visit is recorded), never mid-visit, through the same preference save as the hand controls, so the dog has one bedtime. If the hours change, one stage note: `{name} now keeps your hours: awake HH:MM, asleep HH:MM.` The day is recorded under `lastSaid.follow`, so a second visit the same day does nothing.
- **The control** sits beside Bedtime and Usual wake: `Follow my hours`, or disabled `Follow my hours · needs 7 days (now N)`; when on, `Awake HH:MM, asleep HH:MM · N of 14 days`. Not shown when the memory is unreadable or storage is off. Changing either hour by hand turns following off. Ticking applies at once and says the same note. The native checkbox is the 32 px hit area; the 16 px square is only what you see of it.

**Greetings.** After a short absence, in place of the plain `glad you are back`, from at least 7 recorded days of the last 14. A long absence (6 h or more), sleep, a runaway dog, or any need under 25 keep their own message. First match wins; each is said once per owner-day, late nights once in 7 days (`lastSaid`, at most 16 keys).

1. 3 or more of the last 7 finished days end at 01:00 or later: `K late nights this week. {name} stayed up with you.`
2. The current clock hour has no active seconds on any recorded day: `{name} did not expect you at HH:MM. You are usually here around HH:MM.`
3. Within 30 min of the median arrival: `{name} was waiting. You usually come about now.`

**A matching character.** `chronotype`: the last 28 finished days, at least 14 recorded; first match wins. Weekender (60% or more of active seconds on Saturday and Sunday), Night owl (median last visit 23:30 or later), Early bird (median first visit 07:00 or earlier), Clockwork (middle half of first visits spans 30 min or less), Free spirit. Computed live, never stored. Shown as a label appended to the character line in the Own details view (`Adult · Playful · Night owl`) and as one sentence at the end of the notebook list with its `{n} of {of} days · since` chip. It is separate from the five characters the dog grows into.

## Accepted limits

- The usual-arrival line is one median. An owner with two separate habits gets a time between them; the weekend line covers the common case.
- Only the "remembers" paragraph and the Forget strings are in Thai, like the rest of the app.
- The first-guess counter counts only days inside the 14-day window, so months-old days never read as "day 3 of 3".
