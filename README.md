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
- Four default profiles: All Access, The Athlete, The Usual at the Club, and The Faithful. Hover/focus explanations and an animated collection notice appear before browsing.
- Sports and nightlife profiles filter their collection, search, saved lists, and recently opened films. The Faithful is an explicit coming-soon collection; BYX is not categorized as faith work.
- Local viewer profiles, editable avatars and browsing taste, per-profile My List and recent-film history, and playback preferences. Existing saved profiles migrate without losing lists.
- Featured-film previews, sport/nightlife collections, keyboard-accessible film cards, search, details, and embedded playback with original-platform alternatives.
- Client credits, event coverage, contact, resume, showreel, and bio-links routes.
- Local storage is optional: corrupt or blocked storage falls back safely to an in-memory session. Profiles are not authentication and do not sync between devices.

## Update the portfolio

`src/data/site.js` contains existing project credits, clients, contacts, and coverage. `src/cinema/library.js` integrates the new Drive collection, preserving existing project IDs and their saved lists. Update client entries in `CLIENTS` and the library’s image mapping when adding verified client credits.

The 14 supplied Drive files include seven sports films, six nightlife films, and the cover reel. Their artwork was selected from actual video frames and exported as 640×360 / 1600×900 WebP images in `public/assets/portfolio`. The three featured films have lightweight muted 720p previews. Full originals remain in Drive; they are not bundled in the website.

The featured selections are Cover Reel for All Access, FSU Static for Sports, and Fetty Wap for Nightlife. The Faithful has no featured film yet. Verified project years and the 2026 resume keep their true dates; unverified years and clients are omitted. The 2027 label refers to the portfolio edition.

## Playback and verification

Full films use Google Drive or the existing verified Instagram sources. New Instagram reel/repost links were not guessed: Instagram required sign-in to inspect them. A host may require sign-in or restrict embedding, so each player provides a direct original link. Recent history records opened films, not fabricated watch percentages or playback positions.

Automated tests cover profile isolation, migration, collection scoping, persistence, malformed storage, profile management, playback history bounds, and production-route generation. Browser checks cover the chooser, saved lists, profile switching, search, details, and provider embed loading.

Profile selection lasts for the current tab visit. Reloading opens the chooser again while each profile’s saved list and recent films stay on the device. Featured-film previews begin only after continuing through the profile notice, and respect reduced-motion and data-saving preferences.
