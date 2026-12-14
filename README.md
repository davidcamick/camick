# CAMICK · 2027

David Camick’s portfolio is a first-person studio built with React, Vite, and Three.js. The redesign branch runs checks only. The production branch, Pages source, and domain settings stay separate during review.

## Run

Use Node 22 or later. Run `npm ci`, then `npm run dev`. For production, use `npm run build` and serve `dist/` from the root of the domain. The build retains the custom domain and writes entry points for the old contact, event, reel, résumé, and bio links.

`npm run portable` also builds `dist/Camick-2027.html`. Open it in a WebGL2 browser to review the studio without a server. It includes the code, poster frames, portrait, and résumé. Hover clips are omitted. Films stream from their original hosts, which may require a hosted origin. Each player also has a direct link.

## Explore

- Select **Explore** for mouse look. Use WASD to walk relative to the camera and Shift to run. If mouse capture is unavailable, drag the view. Escape returns to the tour. On phones, drag the joystick and swipe elsewhere to look around.
- Face the lettering, a film display, the workstation, or the biography. Press E or use the displayed action to open that section. M opens the index. Optional sound includes synthesized footsteps and ambient audio.
- Scroll, swipe in guided mode, use arrow keys, or pick a section from the menu. Home and End jump to the first and last stations. Reduced motion disables camera sway and transitions. Visitors can reach every film, résumé, and contact link without WebGL.
- Deep links include `/#football/gallery`, `/#lab/gallery`, and `/#fsu-static`.

## Portfolio

Update `src/data/catalog.mjs` to replace the 2025 reel with the 2027 edit when available. The résumé is the existing 2026 PDF. Posters and selected hover clips come from the earlier cinema branch. Players link to the supplied Drive and YouTube originals. Avoid committing source masters.

## Rendering

All scenery is generated in the browser. `src/studio/room.js` describes the architecture in metres. The oak and concrete finishes, trees, ridges, sky, equipment, and furniture are built by the adjacent modules. The gallery uses real project frames and David’s portrait. Movement uses a swept disc with sliding collisions. The automatic tour computes a clear path from the visitor’s current position and rounds corners where space permits.

`transport.mjs` traces sky and sun visibility against a hierarchy of simplified solids on a worker. Two more diffuse transfers reuse the hit data. The renderer samples signed spherical harmonic coefficients from a half-float volume. The result is static indirect lighting, so changes to the sun or room require another solve. Detailed objects cast direct shadows through a separate directional shadow map.

The renderer captures the lit room into a cube probe, renders the floor reflection using a mirrored camera, and integrates airborne scattering through the light’s depth map. Lens effects include ambient occlusion, bloom, grain, distortion, and a filmic tone curve. Float color targets preserve HDR values before tone mapping to the browser canvas. Devices without float color attachments use a lower-range target. This pipeline uses WebGL2 rasterization with a CPU diffuse solve. It does not require a native model editor, GPU ray-tracing hardware, or an HDR monitor.

## Verify

`npm test` checks catalog links, movement, guide paths, material maps, and light transport. After building, run `npx playwright install chromium` and `node tests/browser.mjs` for desktop and phone-size browser checks. Review screenshots in `review/`. The browser suite stubs third-party frames to avoid authenticated requests or increased view counts. Before going live, check performance on real phones and verify Drive and YouTube playback on the intended domain.
