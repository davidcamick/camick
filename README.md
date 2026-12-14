# CAMICK · 2027

The portfolio runs in React, Vite and Three.js. The redesign branch has no deployment step. Leave `main`, the Pages source and the domain settings alone while reviewing.

## Run

Use Node 22 or later. Run `npm ci`, then `npm run dev`. For production use `npm run build` and serve `dist/` from the root of the domain. The build retains the custom domain and writes entry points for the old contact, event, reel, résumé and bio links.

`npm run portable` also builds `dist/Camick-2027.html`. Open this file directly in a browser to review the site without a server. It includes the environment, lighting, character, film posters and PDF. It skips hover video and still needs internet access for full playback. YouTube may require a hosted origin. Each player has a direct link.

## Explore

- Scroll, swipe, use the arrow keys or pick a location from the menu. Home and End go to opposite ends of the route.
- Press W, A, S or D to take over. Shift runs. E opens the current collection and Escape returns to the guided camera. On touch screens, tap Walk and drag the joystick. Scroll or swipe to return to the guided route at any point.
- Click an in-world screen or use the gallery. M opens the index. The sound switch enables a locally synthesized soundtrack.
- Every collection and film has a fragment link, for example `/#football/gallery`, `/#lab/gallery` and `/#fsu-static`.

## Update

`src/data/catalog.mjs` is the catalog. Replace the `reel` entry with the 2027 film when available. The current film is from 2025 and the résumé is the existing 2026 PDF. Posters and selected muted hover excerpts are source-derived assets from this repository’s earlier cinema branch. The players link to the supplied Drive and YouTube originals. Do not commit source masters.

## Rendering

The six connected locations combine cinematic environment art projected onto room surfaces with a real-time articulated character, lighting trusses, film screens and atmospheric particles. The walkable route spans 90 metres. Characters move longitudinally and laterally inside the track. The viewing direction follows the route. The surroundings beyond it are scenery.

`node scripts/bake-light.mjs` rebuilds the included RGBE lighting maps with FFmpeg. These are art-directed lighting estimates from the scene colors and lamp positions. Three.js uses them to light rough and reflective surfaces. The look uses rasterization and baked light, without hardware ray tracing. Resolution adapts to frame time and device size. Reduced motion skips fly-throughs. Without WebGL2 the menus, guide, films and contact links remain usable.

## Verify

`npm test` covers media, HDR decoding, skinned geometry, movement bounds and deep links. After building, `npx playwright install chromium` and `node tests/browser.mjs` test the built site at desktop and phone sizes, saving screenshots to `review/`. The browser suite stubs third-party frames so it never depends on authenticated views or increases view counts. Before switching the live site, review playback on a real phone and check Drive and YouTube embedding on the intended host.
