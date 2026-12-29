# CAMICK · 2027

David Camick’s portfolio is a first-person studio, stadium suite, music venue and cinema gallery built with React, Vite, and Three.js. The redesign branch runs checks and publishes a Cloudflare Pages preview. The production branch, Pages source, and domain settings stay separate during review.

## Run

Use Node 22 or later. Run `npm ci`, then `npm run dev`. For production, use `npm run build` and serve `dist/` from the root of the domain. The build retains the custom domain and writes entry points for the old contact, event, reel, résumé, and bio links.

`npm run portable` also builds `dist/Camick-2027.html`. Open it in a WebGL2 browser to review the portfolio without a server. It includes the code, poster frames, portrait, résumé, 16 five-second previews, club textures and the club mix. Films stream from their original hosts, which may require a hosted origin. Each player also has a direct link.

## Explore

- On desktop, select **Explore** in the studio or **Walk here** in a chapter’s menu for mouse look. Use WASD to walk relative to the camera and Shift to run. Opening a film releases the pointer. After closing the player, press W, A, S or D to capture it again. Drag to look around in browsers where pointer lock is unavailable. Escape returns to browsing. Phones use the guided tour, and the Instagram icon links to the profile directly.
- On the left, approach the glass beside the lounge. The panels slide apart as you reach the balcony. Follow the railing around the corner to another entrance beside the editing desk. At the brass telescope, press **E** or tap **Look through telescope** to pan across the valley. Press **E** again or tap **Leave telescope** to step back.
- Behind you, the walnut doors beside About open into a listening room overlooking the mountains. Switch on Sound to hear the fire, wind and changing footsteps. The menu also has shortcuts to both rooms. Press **B** or tap **Studio** to return.
- Walk into any of the three illuminated doors on the right. Crimson leads to a midfield suite at Bryant-Denny. Blue goes straight from backstage to the Two Dimes DJ booth. Amber leads to a museum of original films. Walk back through the entrance or press B to return to the studio.
- At the suite window select **Watch game** for a tighter, ball-tracking lens. **Back to suite** or Escape returns to the room. The three-play simulation repeats every 42 seconds. Switch sound on for the crowd and touchdown celebration.
- Approach a display and face it until the action appears. Press E or tap the prompt to open the work. Film screens open on the corresponding selection. Use the arrow keys, buttons, or a horizontal swipe to browse one film at a time. The Life Teen films are at the entrance to the chapel.
- Select the Instagram icon to frame the glass display by the lounge. The portrait, public bio, highlights and rounded follower count are a local snapshot in `src/data/catalog.mjs` and `src/studio/social.js`. The three tiles use stills from the portfolio and open the films. The handle links to David’s current Instagram profile.
- Scroll, swipe vertically, use arrow keys, or pick a chapter from the menu. The camera flies through the studio doorway and suite corridor, turns through backstage, then travels the length of the museum aisle without stopping at each display. Keep scrolling to accelerate or reverse direction to retrace a flight. **Full tour** plays the longer route through a venue. On desktop the bars jump to individual stops. Use Escape to finish a flight. After Original films the camera returns to the studio for a choice of Development, About me or Contact.
- M opens the index. Home and End jump to the first and last chapters. Reduced motion skips automatic travel and holds the moving effects still. Optional desktop sound mixes synthesized footsteps, venue acoustics, crowd ambience and a stage rhythm. The index provides access to the films, résumé and contact links without WebGL.
- Deep links include `/#balcony`, `/#fireside`, `/#football/gallery`, `/#live`, `/#lab/gallery`, `/#faith/gallery`, and `/#fsu-static`.

## Portfolio

The live showcase opens with Fetty Wap, Tee Grizzley and Congress the Band. Choose **Artist credits** at any time, or go past the seventh film to see all eight artists and jump back to a performance.

The short previews are silent H.264 clips at 768 × 432. They play on visible screens and in the viewer. Reduced motion and data saving keep the posters static. Covecrest weeks 5 and 6 use thumbnails only. Viewing a project or film keeps the camera in place, with a translucent viewer above it. Full films use the original providers. On phones, Drive films open in the full viewer in another tab. The X on a section or viewer returns to the scene.

Update `src/data/catalog.mjs` to replace the 2025 reel with the 2027 edit when available. The résumé is the existing 2026 PDF. Posters and selected hover clips come from the earlier cinema branch. Players link to the supplied Drive and YouTube originals. Avoid committing source masters.

## Mobile tour

The hosted site chooses the mobile tour at entry for coarse pointers and windows up to 835 CSS pixels wide. The home page starts loading one studio image before React mounts. Phones use the same menus, chapters, viewers, URLs and swipe controls as the live tour. They skip Three.js, lighting, audio and scene construction. The default phone tour holds a still image at each stop. The portable HTML keeps the original live renderer, which is also available on the hosted site with `?webgl=1`.

The portrait studio shot is 1296 × 2808, other portrait rooms are 1200 × 2600, and landscape shots are 2048 × 1152. Each browser picks one AVIF or WebP source. The offline renderer uses the full lighting and texture detail with no synthetic lens grain. It downsamples a lossless frame for each image format.

Moving forward in portrait plays a short, silent recording of the corresponding 3D camera path. The default 720 × 1560 clip and lighter 540 × 1170 version share the same 30 fps camera movement. The site estimates available bandwidth from the current image transfer or the browser’s connection estimate and chooses the smaller file below 8 Mbps. When the available bandwidth is too low for either clip, it shows the destination immediately. Tap during a flight to finish it. Backward navigation, landscape, reduced motion, Save-Data and reported 2G connections go directly to the destination. A rejected or stalled video also lands on the destination. No flight is fetched on page load.

Mobile collections reuse the original film posters where possible. If a collection exceeds 256 KiB, add its largest posters to `largePosters` in `src/data/photos.mjs`. Run `node scripts/render-cards.mjs` with FFmpeg after changing those posters, project screenshots or photos to refresh `public/assets/cards`. Photo previews in `public/assets/about/mobile` are 768-pixel WebPs. Expanding a photo loads the original.

The assets in `public/assets/tour` are checked in. After changing the rooms or camera paths, run `node scripts/render-mobile.mjs` with Playwright Chromium and FFmpeg (libx264, libwebp and libaom-av1). To regenerate a subset, pass `posters` or one or more clip names, for example `node scripts/render-mobile.mjs studio-football`. If the screen positions change, recheck the tap bounds in `src/world/mobileTour.mjs` and test both orientations. Normal site builds need no video tools.

## Live rendering

All scenery is generated in the browser. `src/studio/room.js` describes the architecture in metres. The oak and concrete finishes, trees, ridges, sky, equipment, and furniture are built by the adjacent modules. The gallery uses real project frames and David’s portrait. Movement uses a swept disc with sliding collisions. The automatic tour computes a clear path from the visitor’s current position and rounds corners where space permits.

`transport.mjs` traces sky and sun visibility against a hierarchy of simplified solids on a worker. Two more diffuse transfers reuse the hit data. The renderer samples signed spherical harmonic coefficients from a half-float volume. The result is static indirect lighting, so changes to the sun or room require another solve. Detailed objects cast direct shadows through a separate directional shadow map.

The renderer captures the lit room into a cube probe, renders the floor reflection using a mirrored camera, and integrates airborne scattering through the light’s depth map. Lens effects include ambient occlusion, bloom, grain, distortion, and a filmic tone curve. Float color targets preserve HDR values before tone mapping to the browser canvas. Devices without float color attachments use a lower-range target. This pipeline uses WebGL2 rasterization with a CPU diffuse solve. It does not require a native model editor, GPU ray-tracing hardware, or an HDR monitor.

## Venue rendering

`src/venues/routes.mjs` defines camera keyframes, doorway transfers, collision limits, and display reach. The camera interpolates position, lens height, pitch, yaw, and roll. The venue is constructed on entry and disposed on departure. The retained studio keeps its indirect light solution. The stadium uses a separate sky, material shaders, baked vertex colors, and the studio’s HDR finishing pass. Two Dimes renders through its own HDR pipeline. The studio’s diffuse probe field is local to the studio.

### Saban Field at Bryant-Denny

The [research notes](docs/alabama-reference.md) connect measurements, photographs and David’s sideline footage to the route. The west suite looks across a night game toward the east press box. A suspended score strip and all four corner boards follow a fictional fourth-quarter Alabama drive against Tennessee. Seven officials and 22 players run an inside handoff, a quick slant and a 58-yard score. Reflected suite surfaces and depth-limited haze are computed in WebGL. Details and elevations are reference-based estimates.

### Original films

An amber-lit corridor connects the three film screens with glass display cases, camera equipment and production artifacts. Its floor reflects the gallery and the spotlights scatter through local pools of haze. The path, viewing positions and interactive displays share one layout in `museumPath.mjs`.

### Two Dimes

The club uses David’s Two Dimes Bodycam backup-v9 build at commit `edece95eb2fccb6219a56f778d345fed909d4ef6`, adapted to Three.js r182 in `src/dimes`. The new route goes past seven film displays, past a recessed production console and through a single stage entrance onto the original stage. The visitor can walk around the booth and stage. The pit and balconies are audience areas. The street, shop, and green rooms are outside this walkthrough. The show uses animated hands and decks, shuffled audio, projected lights, volumetric haze, bounced light, traced screen-space reflections, reflective wood, five levels of bloom, autoexposure, and a camera response specific to the club.

- Select **DJ booth** or press **J** to start the set. **N** advances the mix. Use the source tabs for the nine club edits, synthesized originals or music from the device. Local imports are decoded in the browser.
- **P** opens Production. **Q** fires the smoke jets and **R** triggers confetti. **L** switches house lighting and **C** changes occupancy. The production tab includes crowd density, haze, bloom, visual programs and a deck view.
- The show contains moving lights and flashes. Select **Reduce flashes** or press **G** for the gentler program. The portfolio respects the device’s reduced-motion setting.
- The site only downloads club materials as visitors approach or select the venue. The music file loads on audio activation in the venue. See [club credits](docs/club-credits.md) for material sources and unverified music rights.

## Verify

After `npm run build`, run `node tests/mobile-load.mjs` on an idle computer to check the five-second budget. It tests three cold starts in Chromium at 390 × 844 with 3× pixel density, 4× CPU slowdown, 100 ms latency and 1.6 Mbps download speed. The clock runs until the full studio image is decoded and painted with the controls available. Set `CAMICK_KBPS=960` for a slower connection. The test saves a full-resolution screenshot to `review/phone-studio-3x.png`.

`npm test` checks catalog links, movement, guide paths, mobile asset sizes and tap targets, material maps, and light transport. After building, run `npx playwright install chromium` and `node tests/browser.mjs` for desktop and phone-size browser checks. Use `CAMICK_VIEWPORT=phone` to run just the mobile checks. Both the browser tests and the mobile render script accept `CAMICK_EXECUTABLE` for a local Chromium executable. Review screenshots in `review/`. The browser suite stubs third-party frames to avoid authenticated requests or increased view counts. Before going live, check performance on real phones and verify Drive and YouTube playback on the intended domain.
