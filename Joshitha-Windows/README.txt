JOSHITHA

Open Joshitha.html in a browser. The portrait runs offline with the photograph,
music, pixel art, fonts and player embedded in a single file.

Tap the opening scene to skip the introduction. Tap either eye to see the
individual words move around the iris. Move the pointer across the letters to
light them up. Tap again or press Escape to return to the full portrait.

Z  Skip the intro or toggle zoom
R  Replay from the beginning
M  Toggle music
Space  Pause or resume motion when a button does not have focus

Some browsers wait for a gesture before playing music. Tap the speaker if the
page opens silently. A muted replay stays muted. With reduced motion enabled
in the operating system, the portrait appears immediately and zoom is instant.

On Windows, Start-Joshitha.cmd opens the local page through Node.js. The
optional local server runs in the extracted folder. Press Ctrl+C to stop it.

DEVELOPMENT

Use Node.js 22+ in the Joshitha-Windows directory of the source checkout.

  npm ci
  npm run check
  npm run build

The build updates Joshitha.html here and both HTML files at the repository
root. For browser tests, install Playwright browsers once and run the suite.

  npx playwright install chromium firefox webkit
  npm test

Eyes.tsx connects the React controls to the player. scene.ts drives the clock,
gaze and camera. portrait.ts samples the original eyes and moves the eyelids.
words.ts draws the name, scatter and zoom. sky.ts draws stars and petals.
garden.css uses separate wide and tall artwork. useMusic.ts manages playback.

The supplied photo and music can be extracted from the standalone file.
Share only with permission. The page contains the dependency license notices.
