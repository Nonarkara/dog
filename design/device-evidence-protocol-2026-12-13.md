# Physical-device evidence protocol, 13 December 2026

Closes what automation cannot: frame pacing, first-touch latency and
painted-paw drift on a named phone. The harness is
`scripts/probe-device-perf.cjs` (report-only, never a gate). Automation
numbers are labelled with their browser; they never stand in for a phone.

## Named-phone run (owner device, ~10 minutes)

1. Same Wi-Fi as this Mac. Note phone model, iOS/Android version, browser,
   battery saver state, and whether the app is installed (PWA) or in-tab.
2. Serve the current build to the phone: `npx vite preview --port 4173` on
   the Mac, open `http://<mac-lan-ip>:4173/?mode=play` on the phone — or use
   production `https://dog.nonarkara.org/?mode=play` and tick `production`.
3. Home: let the dog idle 20 s. Screen-record 20 s. Count visible hitches.
4. Park: open the park. Walk toward the back fence, stop dead, hold 3 s.
   Screen-record. Walk toward the camera, stop dead, hold 3 s. Record.
5. Pet the dog 30 times at a natural rhythm (the app ignores pets inside
   its 2.3 s guard; stop when the heart shows). Note the slowest response.
6. Cold park: force-close the browser tab/app, reopen, straight to park,
   pet once. Time it with the screen recording's clock.
7. Offline reopen: airplane mode, reopen the app, open the park,
   wait 10 s. Note what shows.

## Remote-run variant (same run, measured by harness)

With the phone's browser debuggable (USB Chrome inspect / Safari Web
Inspector), or simply against the Mac preview from the phone's browser via
LAN, run:

```
DOG_URL=http://<mac-lan-ip>:4173 DOG_EVIDENCE=~/device-perf-phone01 node scripts/probe-device-perf.cjs
```

Fill `report.json`'s `hardware` field with the phone model + browser
before trusting it as device evidence. The harness writes
`stop-back.png` / `stop-front.png` for the painted-toe check.

## Acceptance (pilot targets from the Dec 13 audit)

| Measure | Target | Evidence |
|---|---|---|
| Presented-frame interval p95 over active samples | ≤ 40 ms | harness 20 s home + 20 s park samples; phone run repeats to 3 samples |
| Touch-to-visible response p95, 30 inputs (first tap = cold, reported separately) | ≤ 100 ms | harness `touch.coldFirstMs` + warm-tap stats |
| Painted toe drift at a planted stop, two depths, normalised to a 200 px dog | ≤ 3 px | human toe-to-floor-mark read on `stop-*.png` / phone clips |

A missed target gets a clip, a trace and a named follow-up — not a code
change on suspicion, and not a gait/art tweak without a visible defect
at an identified frame. Results are recorded in
`design/findings-2026-12.md` as their own dated row, with the device named.
