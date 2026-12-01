# CAMICK Cinema · 2027

A streaming-inspired portfolio for David Camick. This feature branch keeps the existing React 18 / Vite / React Router stack and the site's original project metadata.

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

- All-caps CAMICK wordmark in Alabama crimson (#9E1B32), with a pre-rendered 60 fps opening video, separate landscape and portrait compositions, Skip, Escape, reduced-motion handling, and replay.
- Local viewer profiles, editable avatars and browsing taste, per-profile My List and recent-film history, and playback preferences.
- Featured-film previews, sport/nightlife collections, keyboard-accessible film cards, search, details, and embedded playback with original-platform alternatives.
- Client credits, event coverage, contact, resume, showreel, and bio-links routes.
- Local storage is optional: corrupt or blocked storage falls back safely to an in-memory session. Profiles are not authentication and do not sync between devices.

## Update the portfolio

`src/data/site.js` remains the content source for films, clients, contacts, and coverage. Add real project entries to `CLIPS` and client entries to `CLIENTS`; put new imagery in `public/assets`. `src/cinema/library.js` adds playback metadata, collection membership, and optional muted preview clips. Update its client image mapping when adding optimized client assets.

Project years, the 2025 reel, and the 2026 resume keep their true dates. The 2027 label refers to the portfolio edition. The next new work and client list are still to be supplied.

## Playback and verification

Full films use their existing Instagram, Google Drive, or Vimeo sources. A host may require sign-in or restrict embedding, so each player provides a direct original link. Recent history records opened films, not fabricated watch percentages or playback positions.

Automated tests cover profile isolation, persistence, malformed storage, profile management, playback history bounds, production-route generation, and intro playback failure/cleanup paths. Browser checks cover the chooser, saved lists, profile switching, search, details, and provider embed loading.

The opening uses one H.264 video at a time. The home-page background preview waits until the opening finishes. The video media clock controls completion; load failures and sustained stalls release the page. See `scripts/intro/README.md` for the reproducible Blender render and encoding workflow.
