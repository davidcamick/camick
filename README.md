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

The production build creates root-relative assets, nine clean-route entry points, a 404 fallback, and copies `public/CNAME`. The live GitHub Pages configuration still points at `main`; this branch does not change that setting.

## Experience

- Profile selection is the landing screen on every visit, with a static all-caps CAMICK wordmark, a dark crimson background, and staggered heading/profile fades that respect reduced motion. There is no logo intro.
- Five default profiles: All Access, The Athlete, The Usual at the Club, The Faithful, and David Camick. The creator profile opens About Me using existing bio material and a real portrait. Hover/focus explanations sit below the profile cards; a centered, cardless welcome appears over the blurred page.
- Sports and nightlife profiles filter their collection, search, saved lists, and recently opened films. The Faithful is an explicit coming-soon collection; BYX is not categorized as faith work.
- Local viewer profiles, editable avatars and browsing taste, per-profile My List and recent-film history, and playback preferences. Existing saved profiles migrate without losing lists.
- Featured-film previews, sport/nightlife collections, keyboard-accessible film cards, search, details, and embedded playback with original-platform alternatives.
- Client credits, event coverage, contact, resume, showreel, and bio-links routes.
- Local storage is optional: corrupt or blocked storage falls back safely to an in-memory session. Profiles are not authentication and do not sync between devices.

## Update the portfolio

`src/data/site.js` contains existing project credits, clients, contacts, and coverage. `src/cinema/library.js` integrates the new Drive collection, preserving existing project IDs and their saved lists. Update client entries in `CLIENTS` and the library’s image mapping when adding verified client credits.

The 14 supplied Drive files include seven sports films, six nightlife films, and the cover reel. Artwork comes from actual source frames: 960×540 thumbnails and up to 2560×1440 covers (portrait crops are capped at their native 2160-pixel width). The three featured films have muted 14-second 1920×1080 previews, about 5.2 Mbps and 9.2 MB each, replacing 720p / 1.5 Mbps versions. No footage was upscaled or sharpened. Full originals remain in Drive and outside Git.

The featured selections are Cover Reel for All Access, Florida State at Alabama Recap for Sports, and Fetty Wap at Mercedes-Benz Amphitheater for Nightlife. The Faithful has no featured film yet. Verified project years and the 2026 resume keep their true dates; unverified years and clients are omitted. The 2027 label refers to the portfolio edition.

## Playback and verification

The private preview includes seven source-derived 1080p HLS films with original framing and frame rates. These load only when Play opens the player, using native HLS on Safari or a lazy-loaded HLS player elsewhere. An unavailable stream offers the existing Google Drive player and original link. The hosted full-quality set is Cover Reel, Florida State at Alabama Recap, Fetty Wap at Mercedes-Benz Amphitheater, Congress the Band, Two Dimes Night Recap, Greg 99 at KaiFi, and Mintz Music / The Chainsmokers. The other seven supplied films retain their existing Drive player because the private host has a 256 MiB archive input limit. The four Instagram films retain their verified provider sources: Back to Business, NEON, Rush 2026, and Two Dimes Recap. Their full-playback quality has not been upgraded. New Instagram reel/repost links were not guessed: Instagram required sign-in to inspect them. A host may require sign-in or restrict embedding, so each player provides a direct original link. Recent history records opened films, not fabricated watch percentages or playback positions.

Automated tests cover profile isolation, migration, collection scoping, persistence, malformed storage, profile management, playback history bounds, and production-route generation. Browser checks cover the chooser, saved lists, profile switching, search, details, and provider embed loading.

Profile selection lasts for the current tab visit. Reloading opens the chooser again while each profile’s saved list and recent films stay on the device. Featured-film previews begin behind the welcome immediately after profile selection and continue without restarting through Continue. Both the welcome and page offer pause controls. Reduced-motion, data-saving, and slow-connection preferences disable ambient autoplay; blocked autoplay keeps a poster and a manual play control.

## Private full-film assets

`scripts/encode-portfolio-streams.py` builds the 14 source-derived HLS streams from the authorized local originals. Run it with `--help` for source/output options. The output `public/assets/streams/` is ignored by Git, including in the private Sites source mirror, and copied into the owner-only deployment archive by the build. Do not upload the originals or generated full streams to GitHub or another host.

The current encode preserves every source video frame, frame rate, and aspect ratio: 1920×1080 widescreen, 1440×1080 for 4:3, and 1080×1920 portrait. H.264 CRF19 / 6 Mbps cap and AAC audio yield 588 MB total across 259 files, with no file larger than 3.82 MB. Full-stream posters preserve the complete frame; browsing covers intentionally use 16:9 crops. Local frame-count, keyframe, and complete-decode checks passed.

`src/cinema/playbackSources.json` holds only public-facing relative paths and dimensions. A checkout without the generated streams still builds and offers the Drive fallback when playback is requested. Keep the existing owner-private Sites project and access policy when publishing preview builds. The public GitHub repository and its `main`-based camick.org deployment are separate; changes to either audience or production deployment require explicit authorization.

For the current private deployment, include only the stream folders referenced by `src/cinema/playbackSources.json` in `dist/assets/streams/`. Keep the full 14-film encode locally. The other films have no stream entry, so they open directly in Drive without a failed stream request. The host rejects archives over 256 MiB, even though its file-upload layer permits 512 MiB. The selected seven streams fit without reducing encode quality; hosting all 14 at this quality needs an approved larger storage arrangement.
