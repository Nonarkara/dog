# Physical-device evidence protocol, 13 December 2026

Record handset model, OS, browser version, display refresh rate, battery saver, browser or installed app, viewport, app commit, network and cache state. Use a disposable dog. Store raw measurements and clips locally.

## Run on the handset

1. On the phone, open a disposable browser tab. To use a Mac preview via Wi-Fi, serve it with `npx vite preview --host 0.0.0.0 --port 4173` and open its LAN address. On a USB Android debugging device, `adb reverse tcp:4173 tcp:4173` makes the Mac's preview available at `http://127.0.0.1:4173/?mode=play` on the handset. Use Chrome Inspect or forward the Chrome DevTools socket to inspect the disposable tab. On iPhone use Safari Web Inspector and an on-device or externally filmed recording.
2. Capture three 20 s active samples at home and three in the five-dog park. Record browser callback intervals separately from presented frames. Use an Android FrameTimeline trace or external high-frame-rate video for presented timing. Note the recording rate and repeat without an attached debugger if the recording appears to affect the result.
3. In a fresh context, pet as soon as the park dog is tappable. Record time from touch to the first visible heart. Keep the cold first response separate and record a miss if the first input lands with no response. Then measure 30 accepted warm responses, at least 2.4 s apart. Log attempts, misses and whether contacts were manual, OS-injected or browser-injected. Correlate input and visible effect with timestamps from the same trace or recording. A page timestamp at heart mutation is a pre-presentation proxy.
4. Run, reverse and stop with the same dog at two depths. For each stop, compare frames covering the first 600 ms of the planted stance. Measure the same painted toe against a nearby fixed floor mark, then normalize by the dog's width. If a dog is occluded, repeat at a visible depth rather than guessing.
5. Capture hide/resume, reduced motion and an offline reopen separately. Close the disposable tab and release any USB forwarding created for the test.

## Desktop diagnostic

`DOG_URL=http://127.0.0.1:4173 DOG_EVIDENCE=/tmp/dog-perf node scripts/probe-device-perf.cjs`

This command launches desktop Chromium. A LAN URL changes the server, while the browser still runs on the Mac. It measures rAF callback gaps, emulated touch to the in-page response update, and rig points at two stops. Single stop screenshots help locate the rig but do not establish painted-toe movement.

## Acceptance

| Measure | Pilot target |
|---|---|
| Presented-frame interval on active samples | p95 ≤40 ms, plus worst hitch and repeat count |
| Warm touch to visible response | p95 ≤100 ms over 30 accepted touches, with cold response and miss count separate |
| Painted toe drift at the two depths | ≤3 px normalized to a 200 px dog |

A miss gets a clip, the device and a named follow-up. Record a partial run as partial. The first December 13 Nothing A059P run captured one trusted touch on Android 17 / Chrome 159. The heart was observed on rAF 109 ms after pointerdown. The device disconnected before presented timing, warm repetitions and painted-toe measurements.

### Local evidence files

- Keep a run manifest with the build or Worker version, the URL, device and browser settings, and the time of each sample.
- Preserve each ordinary-speed clip separately. Mark the first accepted touch and visible feedback frame in the accompanying notes.
- Save `stop-back.png` and `stop-front.png` with the matching clip or trace. Identify the toe and the floor mark and record the dog width and measurement uncertainty.
- Record the slowest touch, every retry, and the scene state. Watch for a dog waking, turning away, or still inside the repeat-pet guard.
- For offline reopen, wait ten seconds with the radio off and report whether home and park load or show a useful offline state. Label a warm service-worker cache in the manifest.
- Frame callback timestamps describe scheduling. Use compositor or external-video timing to close the presented-frame target.
- Save desktop and handset results in distinct reports and date the ledger entry. Leave an item open when its evidence is missing.

The resumed run on the same Nothing A059P used three 20-second samples per scene. Chrome frames linked to Android display-frame tokens had p95 of 16.6–33.2 ms at home and 16.6–16.7 ms in the park. Warm touch to the first animation callback observing the heart was 28 ms p95 across 30 accepted Android input-service touches. The candidate cold sample was 125 ms. In the planted sequences, normalized painted-toe drift was 0.74 px at the back and 0.51 px at the front. Rare linked presentation gaps reached 531 ms. Keep the reported warm value labelled as pre-presentation evidence and retain the individual traces for the outliers.
