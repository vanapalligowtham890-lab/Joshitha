# Joshitha

Thousands of tiny copies of **JOSHITHA** gather into a portrait. Tap either eye to zoom in and watch the letters ripple around the iris. Move the pointer over the words to light them up.

[Download Joshitha.html](https://github.com/vanapalligowtham890-lab/Joshitha/releases/latest/download/Joshitha.html) and open it in a browser. The page works offline. If the music starts silently, tap the speaker.

![The finished word portrait above a lake surrounded by pixel flowers](Joshitha-Windows/preview.jpg)

| Action | Control |
| --- | --- |
| Skip the opening or toggle zoom | Tap the scene or press Z |
| Return to the portrait | Escape |
| Replay | R |
| Pause or resume the animation | Space |
| Toggle music | M |

The player follows the system's reduced motion setting. It can show the finished portrait immediately and switch between views without animation.

## Build and test

Use Node.js 22 or newer.

```sh
cd Joshitha-Windows
npm ci
npm run check
npm run build
npx playwright install chromium firefox webkit
npm test
```

The build writes identical standalone pages to `index.html`, `Joshitha.html`, and `Joshitha-Windows/Joshitha.html`. The [source guide](Joshitha-Windows/README.txt) describes each module and the Windows launcher.

## Animation

React handles controls, Canvas draws the words and sky, and [Tween.js](https://github.com/tweenjs/tween.js) eases the camera and letter paths. The portrait maps brightness from the supplied photograph to color inside each word. The player embeds both garden layouts, the original music, Great Vibes, and Cormorant Garamond.

The visual research included [a cinematic ASCII eye tutorial](https://www.youtube.com/watch?v=_MJHwxqGZR0) and [an animated ASCII portrait](https://github.com/aiwithaarzoo/animated-ASCII-portrait). The photograph and music remain embedded in the page. Please obtain permission before reusing them.
