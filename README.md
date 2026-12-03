# CAMICK Cinema · 2027

A streaming-inspired portfolio for David CAMICK. This feature branch keeps the existing React 18 / Vite / React Router stack and the site's existing project credits, with new work sourced from the portfolio Drive folder.

## Develop

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

The production build creates root-relative assets, ten clean-route entry points, a 404 fallback, and copies `public/CNAME`. The live GitHub Pages configuration still points at `main`; this branch does not change that setting.

## Experience

- Profile selection is the landing screen on every visit, with a static all-caps CAMICK wordmark, a dark crimson background, and staggered heading/profile fades that respect reduced motion. There is no logo intro.
- Five default profiles: All Access, The Athlete, The Usual at the Club, Other Projects, and David Camick. The creator profile opens About Me using existing bio material and a real portrait. Cards stay stationary on hover/focus; explanations fade into a reserved area below the complete grid without moving or covering other rows. Manage Profiles fades while a profile is highlighted, returns immediately when keyboard-focused, and stays visible in management mode.
- A centered, cardless welcome appears over the blurred page on the first profile selection of each visit. Continue and Switch Profiles both consume that welcome; later selections open their destination directly. Reloading starts at the chooser and allows one welcome again.
- Sports, nightlife and Other Projects filter their collection, search, saved lists, and recently opened films. Other Projects contains the three films supplied in the Other folder, including Rush 2026. Existing faith profiles migrate to this collection while retaining their identity, saved work, history and custom names.
- Sports places a compact interactive stats panel below all film rows, using David's supplied career totals and performance figures. Tabs reveal animated minimum game totals, a Division I athlete dot matrix, retention, and average delivery timing; reduced motion uses immediate final states. Nightlife places a seven-client cast row high on the page, linking artists and venues to their existing work or credit.
- Local viewer profiles, editable avatars and browsing taste, per-profile My List and recent-film history, and playback preferences. Existing saved profiles migrate without losing lists.
- Featured-film previews, sports/nightlife/miscellaneous collections, keyboard-accessible film cards, search, details, and embedded playback with original-platform alternatives.
- Client credits, event coverage, contact, resume, showreel, and bio-links routes. Contact contains three direct links: phone, email, and Instagram. There is no form.
- Local storage is optional: corrupt or blocked storage falls back safely to an in-memory session. Profiles are not authentication and do not sync between devices.

## Update the portfolio

`src/data/site.js` contains existing project credits, clients, contacts, and coverage. `src/cinema/library.js` integrates the Drive collection, preserving existing project IDs and their saved lists. `src/cinema/newDriveProjects.json` holds the 14 additional Drive projects, including each source's measured duration and dimensions, inspected description, and actual artwork widths. Rush 2026 retains its `byx-rush` identity while its original Drive file replaces the Instagram source; its former ambient preview is explicitly cleared. Update client entries in `CLIENTS`, the library's image mapping, and the cast entries in `src/cinema/NightlifeClients.jsx` when adding verified client credits.

The nightlife cast row contains Fetty Wap, Congress the Band, The Chainsmokers, NLE Choppa, Greg 99, Two Dimes Bama, and Mercedes-Benz Amphitheater. NLE uses the existing client credit and clearly states that a portfolio film has not been added; no new NLE film or media source is implied. The other entries open their associated film details. Artist and venue associations do not replace project credits or imply that each subject commissioned the work directly. Image attribution remains available beneath the row.

`src/cinema/SportsStats.jsx` holds David's supplied figures: 100+ football games, 400+ basketball games, 1,000+ athletes including 200 Division I athletes and several NFL/NBA professionals, 3M+ sports impressions, 40% average retention, and a two-hour average turnaround. These are portfolio figures supplied by David, not live league data or measurements collected by the website. Coverage spans middle school through professional sports, with work for schools, teams, leagues, individual athletes, and specific games or matchups.

`src/cinema/ContactPage.jsx` presents David's phone number, email address, and Instagram handle as direct links. The page contains no inquiry form, email-draft builder, or submission service.

The catalog contains 31 films: 28 supplied Drive files and three retained Instagram films. The Drive collection includes nine sports films, 15 nightlife films, three miscellaneous projects, and the cover reel. The latest 14 files add two sports films, nine nightlife films and the three Other projects. Rush 2026 updates its existing catalog entry instead of creating a duplicate.

Artwork comes from inspected source frames: 960×540 thumbnails and covers up to 2560×1440, with each crop capped at its source resolution. The 1080-pixel-wide 2Checks × Ice Cube source uses a 1072×603 cover rather than being enlarged. The first three featured films retain muted 14-second 1920×1080 previews, about 5.2 Mbps and 9.2 MB each. The GTA-inspired Two Dimes film adds an eight-second muted portrait preview with its original framing. Full originals remain in Drive and outside Git; new catalog entries do not imply a full-playback quality upgrade.

The featured selections keep their original order: Cover Reel, Florida State at Alabama Recap, and Fetty Wap at Mercedes-Benz Amphitheater. The GTA-inspired Two Dimes film follows them and leads Other Projects. Verified project years and the 2026 resume keep their true dates; unverified years and commissioning clients are omitted. Titles may identify an artist, venue or subject without implying a commissioning credit. The 2027 label refers to the portfolio edition.

## Playback and verification

The private preview includes seven source-derived 1080p HLS films with original framing and frame rates. These load only when Play opens the player, using native HLS on Safari or a lazy-loaded HLS player elsewhere. An unavailable stream offers the existing Google Drive player and original link. The hosted full-quality set is Cover Reel, Florida State at Alabama Recap, Fetty Wap at Mercedes-Benz Amphitheater, Congress the Band, Two Dimes Night Recap, Greg 99 at Chi Phi, and Mintz Music / The Chainsmokers. The other 21 supplied films use the Drive player directly, including all 14 latest additions; no new full HLS streams were added. The private host has a 256 MiB archive input limit. The three Instagram films retain their verified provider sources: Back to Business, NEON, and Two Dimes Recap. Their full-playback quality has not been upgraded. New Instagram reel/repost links were not guessed: Instagram required sign-in to inspect them. A host may require sign-in or restrict embedding, so each player provides a direct original link. Drive determines the available playback rendition; source resolution and extracted-cover quality do not guarantee the embedded stream's resolution. Recent history records opened films, not fabricated watch percentages or playback positions.

Automated tests cover profile isolation, migration, collection scoping, persistence, malformed storage, profile management, playback history bounds, native/HLS playback and fallback, and production-route generation. Browser checks cover the chooser, saved lists, profile switching, search, details, and provider embed loading.

Profile selection and the one-time welcome state last for the current tab visit. Reloading opens the chooser again while each profile's saved list and recent films stay on the device. Selecting a profile opens its collection home or the creator's About Me page, including when switching back to the same profile. Featured-film previews begin behind the first welcome immediately after selection and continue without restarting through Continue. The welcome contains only Continue and Switch Profiles; the page retains its preview pause/play control. Reduced-motion, data-saving, and slow-connection preferences disable ambient autoplay. If autoplay is blocked, the poster remains visible and the page's manual preview control remains available after the welcome.

## Private full-film assets

`scripts/encode-portfolio-streams.py` builds HLS streams for the original 14 supplied sources; the latest 14 additions are not part of this encode. Run it with `--help` for source/output options. The output `public/assets/streams/` is ignored by Git, including in the private Sites source mirror, and copied into the owner-only deployment archive by the build. Do not upload the originals or generated full streams to GitHub or another host.

The current encode preserves every source video frame, frame rate, and aspect ratio: 1920×1080 widescreen, 1440×1080 for 4:3, and 1080×1920 portrait. H.264 CRF19 / 6 Mbps cap and AAC audio yield 588 MB total across 259 files, with no file larger than 3.82 MB. Full-stream posters preserve the complete frame; browsing covers intentionally use 16:9 crops. Local frame-count, keyframe, and complete-decode checks passed.

`src/cinema/playbackSources.json` holds only public-facing relative paths and dimensions. A checkout without the generated streams still builds and offers the Drive fallback when playback is requested. Keep the existing owner-private Sites project and access policy when publishing preview builds. The public GitHub repository and its `main`-based camick.org deployment are separate; changes to either audience or production deployment require explicit authorization.

For the current private deployment, include only the stream folders referenced by `src/cinema/playbackSources.json` in `dist/assets/streams/`. Keep the full 14-film encode locally. The other films have no stream entry, so they open directly in Drive without a failed stream request. The host rejects archives over 256 MiB, even though its file-upload layer permits 512 MiB. The selected seven streams fit without reducing encode quality; hosting all 14 at this quality needs an approved larger storage arrangement.
