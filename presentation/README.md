# Battery Intelligence

[Present online](https://battery-intelligence-mu.vercel.app/) · [Download offline](https://github.com/iKhalidf/battery-intelligence/releases/latest/download/index.html) · [Slide overview](previews/overview.png)

Open `index.html` in Chrome or Edge. No server required.

| Keys | Action |
| --- | --- |
| ← / → / Space | Previous or next step |
| F / R | Fullscreen or replay |
| O / N | Overview or notes |
| Home / End | First or last slide |

Slides 02, 08, 11 and 12 have a second reveal. Slides 13–17 cover late-life uncertainty, unseen protocols, charge time, earlier estimation and capacity calibration. Slide 19 introduces the team. Slide 20 links to the paper and repository. The PDF also opens offline. Reduced motion skips animation. Slides 03 and 06 include stills for devices without WebGL.

## Build

Use Node 22+ in this directory.

```sh
npm ci
npm run build
npx playwright install chromium
npm run check
```

Edit [slides 01–03](src/slide-template.html.in) and [slides 04–20](src/story.js). The build writes identical standalone files to `index.html` and `dist/index.html`. Deploy the full `dist/` directory to serve the PDF.

After changing the 3D scene, run `npm run check -- --fallback` and rebuild. Run `npm run verify` with the project’s Python dependencies to refresh the [data manifest](src/manifest.json).

## Dependencies

Slide 03 credits the dataset producers with the [Stanford wordmark](https://identity.stanford.edu/visual-identity/stanford-logos/wordmarks/), [MIT logo](https://commons.wikimedia.org/wiki/File:MIT_2023_red_logo.svg) and [Toyota Research Institute logo](https://www.tri.global/themes/custom/tri_global/assets/images/tri-logo-white-bg.svg).

DM Sans is included with its OFL in `src/assets/LICENSE`. Three.js uses the MIT license in `THREE-LICENSE.txt`. GSAP 3.13.0 uses the [standard GSAP license](https://gsap.com/standard-license/). Vite and Playwright are development tools.
