# What the dog learns (life patterns)

Plan: `life-patterns-plan-2026-12-21.md`. Code: `src/domain/rhythm.ts` (memory and rules), `src/utils/rhythmStore.ts`, `src/components/Noticed.tsx`.

## The promise

The memory of your days stays in this browser (`tdc_rhythm_v1`, Own: `tdc_rhythm_v1_owned_v1`) for 56 days. It goes into the backup file you download and nowhere else: nothing under `worker/`, no cloud save, no request. Two exceptions, both said in the app: the dog's bedtime and wake time are already a saved setting that syncs when you sign in; and if reminders are on, the server keeps the times of the next reminders (up to two windows, with the optional follow-up) so it can send them. Those times are moved to an hour you are usually around, so over a few weeks they cluster on it and whoever runs the server could read roughly when that is. The memory itself, and the hours it holds, are never sent. The server already sees when the app sends or clears a schedule; that is older than this change. `scripts/test-rhythm-private.cjs` fails if any request carries the memory.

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

- **On or off, per dog.** Bedtime and wake belong to each dog, so `follow` is `{dogId: boolean}` (at most 16 dogs). `true` is on, `false` is off. When a dog has never been chosen it is on only while the dog's bedtime and wake time are still what a new dog gets (`atDefaultHours`); an owner who set their own hours is never overridden, and the box is offered, unticked. The first time it applies to a dog it stores `follow[dog] = true` for that dog only.
- **When it applies.** When a visit starts (the same moment a visit is recorded), never mid-visit, through the same preference save as the hand controls, so the dog has one bedtime. Only if the learned hours differ from the dog's current hours: one stage note `Your hours: up HH:MM, bed HH:MM.` (hours first, no name, so it fits at 320 px). There is no once-a-day guard: the days it reads are finished days, so the learned hours cannot change inside an owner-day and a second visit finds the dog already on them. The note is spoken only after the save succeeded, in both places it is said.
- **The control** sits beside Bedtime and Usual wake: `Follow my hours`, or disabled `Follow my hours · needs 7 days (now N)`; when on, `Awake HH:MM, asleep HH:MM · N of 14 days`. Not shown when the memory is unreadable or storage is off. Changing either hour by hand turns following off. Ticking applies at once, says the same note after the save, and the line keeps `N of 14 days` on one line. Ticked draws a tick in the square. The native checkbox is the 32 px hit area; the 16 px square is only what you see of it.

**Greetings.** Only on the first visit of the owner-day (no earlier visit today in the memory: two opens, or one open that began before this minute, is an earlier visit, so it holds whether or not this visit has been counted yet), from at least 7 recorded days of the last 14, and only if the last visit before this one was within 36 hours. Then it replaces `missed you` (and `glad you are back`); after a longer absence `missed you` stays. Sleep, a runaway dog and any need under 25 keep their own message. Said on a fresh page load after an absence of 30 minutes or more, through the return recap. First match wins:

Ruling (coordinator): a rhythm greeting replaces "missed you" when the previous visit was within 36 hours, because an ordinary night away is not a long absence; after 36 hours "missed you" stays. Distances to the usual arrival are measured on the 24-hour clock (the smaller of d and 1440 − d), so 03:50 against 04:10 is 20 minutes.

1. 3 or more of the last 7 finished days end at 01:00 or later, once in 7 days: `K late nights this week. {name} stayed up with you.`
2. Now is within 30 min of the median first visit: `{name} was waiting. You usually come about now.`
3. Now is more than 120 min from the median first visit and this clock hour has no active seconds on any recorded day: `{name} did not expect you at HH:MM. You are usually here around HH:MM.`

**A matching character.** `chronotype`: the last 28 finished days, at least 14 recorded; first match wins. Weekender (60% or more of active seconds on Saturday and Sunday), Night owl (median last visit 23:30 or later), Early bird (median first visit 07:00 or earlier), Clockwork (middle half of first visits spans 30 min or less), Free spirit. Computed live, never stored. Shown as a label appended to the character line in the Own details view (`Adult · Playful · Night owl`) and as one sentence at the end of the notebook list with its `{n} of {of} days · since` chip. It is separate from the five characters the dog grows into.

## Phase 4: one question a day, and the real dog's day

Both write only to the memory on this device; nothing about an answer or the real dog's day reaches the network (`scripts/test-checkin.cjs` fails if a request carries `"ask":` or `"real":{`; `scripts/test-law-files.mjs` still forbids `rhythm` in `worker/`, `cloud.ts`, `careLog.ts`).

**The question.** `askFor(memory, now)` returns at most one, by the owner-day clock (04:00 to 04:00): from 04:00 to 11:59 `Slept well?` (Yes 2 / So-so 1 / No 0); 12:00 to 14:59 `Been outside today?` (Yes 1 / Not yet 0); 15:00 to 03:59 `How is the day?` (Good 2 / Okay 1 / Hard 0). So 00:30 asks how the day is and its answer belongs to the owner-day before. None once dismissed for the owner-day (`Not today`), when the switch `Ask me one question a day` (Noticed controls, on by default) is off, when any of the three was answered this owner-day, or when the memory holds fewer than 3 recorded days (today counts). It shows only in the idle slot of the home care panel: no wish, need or call pending, the dog awake, the memory readable. The quiet-time offer (`settle`) counts as idle: it is the advice that replaced "Nothing is urgent". The row replaces the sentence and its button while it is up; a need, call or wish takes the slot back on the next render. Ignoring it is the skip. The dog answers once in the stage note (`{name} wags.` / `leans on you.` / `stays close.`), only if the answer was stored. No coins, trust, streak or any other reward.

**Where the question lives, and why (revised after review).** The first build put it in the Now row of the care panel, which hid Quiet, Reward and the advice sentence, and a double tap landed its second click on the step button that replaced the answer. It now asks through the stage bar, the slot the stage note and the return recap use, and the Now row is exactly as before. It shows only when `askFor` gives one, the memory is readable, the dog is awake and not away, and no first-play tip, recap or note holds the bar (it waits its turn, never replaces; a note that arrives replaces it, and it may come back when the bar is free). The bar holds the question, 32 px answer buttons and the bar's dismiss, which means `Not today`: it records `lastSaid.ask` for the owner-day. It stays at most 60 seconds of visible time in a visit, then leaves by itself without counting as a dismissal, does not return that visit, and may show at the start of a later visit that day. The answer is stored on the owner-day the question was drawn for; if the owner-day turned between drawing and tapping (03:59 to 04:00) nothing is stored and the question is drawn again. Two fast taps store one answer (a 600 ms guard) and change nothing in the saved pet. After a keyboard answer focus moves to the reply note.


**The real dog's day.** In the Coach's REAL LOG: `Real {name} today` (label line) then Walk, Meal, Training: 32 px buttons of one width that fits `Training · 6`, one row that keeps its height in the idle, Undo and count states. A second click within 500 ms of a log is ignored (no log-then-undo); the sixth entry of a kind says `Six is the most I log in a day.` through the note. A tap logs the current minute; the button reads `Undo` for 10 seconds (Undo removes exactly that entry), then `Walk · 2` with today's count. At most 6 a kind a day: a seventh is refused and the button is disabled. A real, performed rep through the existing LOG flow logs `train` too, at most once per 30 minutes (rehearsals never). Hidden when the memory cannot be read.

**New findings, inside the five.** The total stays 5; at most one answers finding and one real-dog finding take their slots first, visit findings fill the rest in their order. `asked-sleep` `You slept well on {k} of {n} days I asked.` (k counts Yes only) or `asked-out` `By early afternoon you had been outside on {k} of {n} days I asked.`: each needs 3 asked days in the last 14; the one with more asked days shows, a tie goes to sleep. `real-walk` `The first real walk of the day is usually around HH:MM.` or `real-meal` `The first meal of the day is usually around HH:MM.`: the median of each day's first logged time, 3 logged days in the last 14, walk wins. Chips: `{n} days asked · since {D Mon}`, `{n} days logged · since {D Mon}`; never `early guess`. No finding links an answer to a cause. The sample week carries 7 sleep answers, 4 outdoors answers, 6 walks and 5 meals.

## Phase 5: reminders at your hour

`preferUsualHour(at, memory, now)` in `src/domain/rhythm.ts`, pure. At least 7 recorded days among the last 14 finished owner-days, else `at` unchanged. An hour is usual when it has active seconds on 40% or more of those recorded days (integer test, `count * 100 >= days * 40`). If `at` is already inside a usual local clock hour, unchanged. Otherwise the start of the first usual clock hour after `at` and no more than 3 hours after it, else `at` unchanged. First, not busiest. Never earlier than `at`; local wall-clock fields, so a clock-change night cannot move it by more than 3 hours.

Wired in `scheduleCall` (`src/utils/push.ts`) as the `adjustTime` hook of `nextCallAt`, through `reminderTime` in `src/domain/pushSchedule.ts`, and only when `memoryState()` is `ok`. `reminderTime` leaves the time alone when the moved time would start before 07:00 or after 20:00 local, so a late-night hour never pushes a reminder to the next morning and a reminder is never thinned to a short evening window (a need at 18:00 moved to 21:00 would leave one hour before 22:00 and push the follow-up to the next day). `buildPushSchedule` then applies its own daytime window and follow-up rules as before. The server receives the timestamps of the schedule and nothing else.

Said in the app: the "What {name} remembers" paragraph (English and Thai) names the second exception; the reminder explanation in the care details adds `Reminders wait for an hour you are usually around.` when `hasUsualHours` is true: 7 or more recorded days and at least one usual hour from 07:00 to 20:00, so there is somewhere a reminder could move to.

## Accepted limits

- At 320 the not-expected greeting wraps to three lines and the dog's canvas is 17 px shorter while it shows; the stage frame does not move.
- Following applies to the dog that is active when a visit starts; another dog picks it up the next time it is active at the start of a visit.
- While the first-play tip bar is showing, the stage note is hidden; the hours line in the bedtime panel is then the only announcement.
- The usual-arrival line is one median. An owner with two separate habits gets a time between them; the weekend line covers the common case.
- Only the "remembers" paragraph and the Forget strings are in Thai, like the rest of the app.
- The first-guess counter counts only days inside the 14-day window, so months-old days never read as "day 3 of 3".
- Phase 4: the question bar is up to 34 px (two lines when narrow, nothing cut) over the floor of the stage; the canvas gets shorter, the stage frame does not move. In REAL LOG the label sits on its own line above one line of three buttons at every width; the row adds that height to a panel that already scrolled at 320.
