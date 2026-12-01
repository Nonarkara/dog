# Tama-Dog-Chi for game portals

`npm run build:portal` creates `dist-portal/tama-dog-chi-play.zip` with `index.html` at the archive root. The build uses the same illustrated dogs, care actions, Coach and local park as the full game. Progress lasts for the frame's current session. The title link opens the full game for adoption, saved progress, reminders and live park invites.

`npm run test:portal` extracts that ZIP and runs it from a subdirectory on a separate origin, in an iframe with browser storage disabled. It checks actual care progress, a fresh session on reload, the local park, the illustrative art and the absence of API or WebSocket calls. Set `DOG_WEBKIT=1` to repeat it in installed Playwright WebKit.

The archive includes the font notices from the [Google Fonts repository](https://github.com/google/fonts/tree/3be84ecb1cb6f259e6766badc72d86fcb28f5232/ofl) and the notices from the pinned browser packages. The native `zip` and `unzip` commands are used for packaging and verification.

[itch.io's HTML5 guide](https://itch.io/docs/creators/html5) describes the upload format. Test the uploaded project in its draft preview before publishing.
