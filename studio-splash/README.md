# Marcan Games – Studio Splash Screen

Reusable full-screen **MARCAN GAMES** studio intro splash screen featuring:

- **WebGL domain-warped fBm light leaks** with subtle film grain and opening bloom pulse
- **Automatic Canvas 2D screen-blend glow fallback** (and solid `#040711` CSS fallback) when WebGL is unavailable
- **Split-lock bespoke `MARCAN` vector wordmark** (`MAR` + `CAN` opposing slide-in lock + staggered `GAMES` caption)
- **Skip & accessibility built in:** `250ms` accidental-tap grace window, pointer/keyboard (`Enter`, `Escape`, `Space`) skip, programmatic dismiss hook for Android hardware back button, and `prefers-reduced-motion: reduce` support (`950ms` static hold)

## Files

| File | Purpose |
| --- | --- |
| [`studioSplash.css`](studioSplash.css) | Shared stylesheet and split-lock keyframe animations (used by both React and vanilla JS/TS) |
| [`StudioSplash.tsx`](StudioSplash.tsx) | Self-contained React + TypeScript component (`import './studioSplash.css'`) |
| [`studioSplash.js`](studioSplash.js) | Zero-dependency ES module (`mountStudioSplash`, `startStudioSplashCanvas`, `createMarcanWordmarkSvg`) |
| [`studioSplash.d.ts`](studioSplash.d.ts) | TypeScript declarations for `studioSplash.js` |
| [`marcan-wordmark.svg`](marcan-wordmark.svg) | Standalone vector `MARCAN` wordmark SVG |
| [`index.html`](index.html) | Zero-build live preview & palette configurator |

---

## Quick Start: React + TypeScript

Copy [`StudioSplash.tsx`](StudioSplash.tsx) and [`studioSplash.css`](studioSplash.css) into your project (for example `src/components/`), then mount `<StudioSplash />` over your initial home/title screen so the game UI is already warm when the splash fades out:

```tsx
import { useState } from 'react';
import { StudioSplash } from './components/StudioSplash';

export function App() {
  const [splashVisible, setSplashVisible] = useState(true);
  const [splashExiting, setSplashExiting] = useState(false);

  return (
    <>
      <HomeScreen />

      {splashVisible ? (
        <StudioSplash
          onExitStart={() => setSplashExiting(true)}
          onComplete={() => {
            setSplashVisible(false);
            setSplashExiting(false);
          }}
        />
      ) : null}
    </>
  );
}
```

### Customizing Palette or Timings per Title

By default, `StudioSplash` renders the studio **Astral** palette (`#040711` dark navy with mint `#1cf0b2`, violet `#8f4cff`, and magenta `#ff3d8b` light leaks). Any game can tint the light leaks to match its own art direction using hex strings, normalized `[r, g, b]` tuples, or one of the built-in `STUDIO_SPLASH_PALETTE_PRESETS` (`astral`, `ember`, `emerald`, `noir`, `simetra`):

```tsx
<StudioSplash
  palette={{
    bgDark: '#0c0608',
    bgLift: '#231019',
    colorA: '#ffb84d',
    colorB: '#ff5268',
    colorC: '#8f4cff',
  }}
  light={0.76}
  grain={0.18}
  holdMs={2150}
  fadeMs={450}
  onComplete={() => setSplashVisible(false)}
/>
```

For **Simetra**'s Calibrated Aurora Obsidian palette (`#080A11` canvas, `#0E121E` well lift, `#47EBC9` emerald, `#4787EB` sapphire, `#EB4773` coral, subtle `grain={0.045}`):

```tsx
import {
  StudioSplash,
  STUDIO_SPLASH_PALETTE_PRESETS,
} from './components/StudioSplash';

<StudioSplash
  palette={STUDIO_SPLASH_PALETTE_PRESETS.simetra}
  grain={0.045}
  onComplete={() => setSplashVisible(false)}
/>
```

---

## Quick Start: Vanilla JS / TypeScript / HTML5 Game Engines

Copy [`studioSplash.js`](studioSplash.js) and [`studioSplash.css`](studioSplash.css) (plus [`studioSplash.d.ts`](studioSplash.d.ts) if using TypeScript). Ensure `studioSplash.css` is loaded on the page, then call `mountStudioSplash`:

```js
import {
  mountStudioSplash,
  STUDIO_SPLASH_PALETTE_PRESETS,
} from './studioSplash.js';

const splash = mountStudioSplash({
  target: document.body,
  palette: STUDIO_SPLASH_PALETTE_PRESETS.astral, // or .ember, .emerald, .noir, .simetra, or custom hexes
  onExitStart: () => {
    // Transition status bar / theme-color while the 450ms fade runs
  },
  onComplete: () => {
    // Splash has unmounted; safe to show banners or onboarding prompts
  },
});

// Optional programmatic dismiss (e.g. hardware back button):
// splash.dismiss();
```

If you only want to render the animated WebGL/Canvas2D light-leak shader onto your own `<canvas>` element:

```js
import { startStudioSplashCanvas } from './studioSplash.js';

const bg = startStudioSplashCanvas(myCanvasElement, {
  light: 0.76,
  grain: 0.18,
  interactiveParallax: true,
});

// Later on teardown:
// bg.destroy();
```

---

## Capacitor / Mobile Integration Tips

1. **Seamless launch background (`#040711`):** Set `backgroundColor: '#040711'` in `capacitor.config.ts` and `<meta name="theme-color" content="#040711">` in `index.html` so the OS launch window transitions into the WebGL splash with zero white flash.
2. **Cross-fade StatusBar on `onExitStart`:** Keep `StatusBar` dark (`Style.Dark` on `#040711`) while the splash is opaque, and switch to your game's active theme background as soon as `onExitStart` fires so the status bar and WebView fade together.
3. **Android hardware back button:** If the user presses hardware back while the splash is active, trigger `dismissRequested={true}` (React) or `splash.dismiss()` (vanilla) rather than exiting the app.
4. **Defer native overlays:** Wait until `onComplete` fires before showing native AdMob banners, sign-in toasts, or modal prompts so nothing covers the studio intro.

---

## Local Preview

Serve this folder with any static HTTP server to open [`index.html`](index.html) and test palettes, light/grain sliders, hold mode, and JSX export:

```bash
python3 -m http.server 8080 --directory studio-splash
```
