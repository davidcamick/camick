# CAMICK · 2027

David Camick’s portfolio is a first-person studio, stadium, and music venue built with React, Vite, and Three.js. The redesign branch runs checks only. The production branch, Pages source, and domain settings stay separate during review.

## Run

Use Node 22 or later. Run `npm ci`, then `npm run dev`. For production, use `npm run build` and serve `dist/` from the root of the domain. The build retains the custom domain and writes entry points for the old contact, event, reel, résumé, and bio links.

`npm run portable` also builds `dist/Camick-2027.html`. Open it in a WebGL2 browser to review the portfolio without a server. It includes the code, poster frames, portrait, and résumé. Hover clips are omitted. Films stream from their original hosts, which may require a hosted origin. Each player also has a direct link.

## Explore

- Select **Explore** for mouse look. Use WASD to walk relative to the camera and Shift to run. If mouse capture is unavailable, drag the view. Escape returns to the tour. On phones, drag the joystick and swipe elsewhere to look around.
- Walk through either neon doorway on the right. The crimson one leads from the Walk of Champions into Alabama’s home locker room, the players’ tunnel, and Bryant-Denny Stadium. The other leads backstage, past the DJ booth and onto the stage. Walk back through the entrance or press B to return to the studio.
- Approach a display and face it until the action appears. Press E or tap the prompt to open the work. Film screens open on the corresponding selection. Use the arrow keys, buttons, or a horizontal swipe to browse one film at a time. The Life Teen films have a separate Faith & service exhibit behind the main sign.
- Select the Instagram icon to frame the glass display by the lounge. The portrait, public bio, highlights and rounded follower count are a local snapshot in `src/data/catalog.mjs` and `src/studio/social.js`. The three tiles use stills from the portfolio and open the films. The handle links to David’s current Instagram profile.
- Scroll, swipe vertically in guided mode, use arrow keys, or pick a chapter from the menu. The bars under the replay button jump to individual locations. Replay restarts the venue tour. Skip goes to its last shot. WASD or Walk lets you take control anywhere on the route.
- M opens the index. Home and End jump to the first and last chapters. Reduced motion skips automatic travel and holds the moving effects still. Optional sound mixes synthesized footsteps, venue acoustics, crowd ambience and a stage rhythm. The index provides access to the films, résumé and contact links without WebGL.
- Deep links include `/#football/gallery`, `/#live`, `/#lab/gallery`, `/#faith/gallery`, and `/#fsu-static`.

## Portfolio

Update `src/data/catalog.mjs` to replace the 2025 reel with the 2027 edit when available. The résumé is the existing 2026 PDF. Posters and selected hover clips come from the earlier cinema branch. Players link to the supplied Drive and YouTube originals. Avoid committing source masters.

## Rendering

All scenery is generated in the browser. `src/studio/room.js` describes the architecture in metres. The oak and concrete finishes, trees, ridges, sky, equipment, and furniture are built by the adjacent modules. The gallery uses real project frames and David’s portrait. Movement uses a swept disc with sliding collisions. The automatic tour computes a clear path from the visitor’s current position and rounds corners where space permits.

`transport.mjs` traces sky and sun visibility against a hierarchy of simplified solids on a worker. Two more diffuse transfers reuse the hit data. The renderer samples signed spherical harmonic coefficients from a half-float volume. The result is static indirect lighting, so changes to the sun or room require another solve. Detailed objects cast direct shadows through a separate directional shadow map.

The renderer captures the lit room into a cube probe, renders the floor reflection using a mirrored camera, and integrates airborne scattering through the light’s depth map. Lens effects include ambient occlusion, bloom, grain, distortion, and a filmic tone curve. Float color targets preserve HDR values before tone mapping to the browser canvas. Devices without float color attachments use a lower-range target. This pipeline uses WebGL2 rasterization with a CPU diffuse solve. It does not require a native model editor, GPU ray-tracing hardware, or an HDR monitor.

## Venue rendering

`src/venues/routes.mjs` defines camera keyframes, doorway transfers, collision limits, and display reach. The camera interpolates position, lens height, pitch, yaw, and roll. The venue is constructed on entry and disposed on departure. The retained studio keeps its indirect light solution. The stadium and club use their own lights, material shaders, baked vertex colors, and haze through the shared HDR pipeline. The studio’s diffuse probe field is local to the studio.

The stadium is a reference-based interpretation built for this camera route. The approach and internal distances are compressed. A looping play runs on the field. The club has its own layout, moving lights, smoke jets, and animated DJ. Both audiences use instancing and a reduced population on phones. Outside the studio, snow and city lights are drawn in separate particle passes over the cabins and wooded hills.

## Verify

`npm test` checks catalog links, movement, guide paths, material maps, and light transport. After building, run `npx playwright install chromium` and `node tests/browser.mjs` for desktop and phone-size browser checks. Review screenshots in `review/`. The browser suite stubs third-party frames to avoid authenticated requests or increased view counts. Before going live, check performance on real phones and verify Drive and YouTube playback on the intended domain.
