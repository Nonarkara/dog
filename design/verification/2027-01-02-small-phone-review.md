# Small and sideways phones, after the owned-rooms branch

Builder Opus 5.6. Reviewer: a separate agent that did not build it and only read the repo. Follows `2027-01-01-own-rooms-review.md` (GitHub pull request 39). The owner asked for the small-phone screen to be fixed before that work was published.

- **Why:** the 44px controls took the dog's room from 285px to 191px at 320x568 and left Bed on a row of its own. Sideways, an owned dog had 6px at 667x375 (live: 90px).
- **Changed:** phones under 360px wide or 700px tall, and any screen under 480px tall, use one row of 32px controls. Sick adds Meds without a second row. The header stays one row at 640-767px. Dog names are whole at 360-379px; longer ones yield before Reset does. The growth line is light at night on short screens. Save errors show during the fetch introduction. Cheer text clears the taller note. The care head may wrap at 200% text. Bedtime hides the Rooms and toys buttons where it takes the room. `deploy.yml` checks main again just before publishing.
- **Limits tightened again:** the room is at least half the screen at 320x568 (284px at home and in the pantry), one button row, care strip 103px there and 126px elsewhere (both 102px before the branch), Coach header 65px as before.
- **Pass 1, REVISE:** the sideways room, cut names, night text. **Pass 2, REVISE:** a long name pushed Reset off a sideways screen. **Pass 3, PASS.**
- **After GitHub's first run:** on Linux the Real log header wrapped to two 44px rows at 1024x768. In a narrow column it now uses 32px controls: 52px high at 320 and 1024, 44px at 390 and 1298. **Pass 4, PASS**, for this change only. GitHub's `test-living-home` also failed once (the dog had walked 0.88 stage heights, 1 is asked); locally he walks 1.10 to 1.17, about the same as the previous build, so it was run again unchanged.
- **Measured, own mode:** 320x568 285px, 360x640 363, 375x667 390, 390x844 507, 667x375 92, 844x390 114.
- **Tests:** new `test-sideways-home`, in the release smoke; it fails on the branch as it arrived. In the full run 85 of 86 browser tests passed; `test-motion-depth` passed when run again alone. Surface law and the spatial gate (91 widths) are clean. The spatial baseline records 62 new positions and no new limit.
- **Open, minor:** a 28-letter name wraps the header at 844x390; at 568x320 the Rooms and toys buttons are partly covered; the visit card covers the status button; the version note returns on a later focus.
- **Not verified:** a real phone, Safari, the deploy workflow running.
