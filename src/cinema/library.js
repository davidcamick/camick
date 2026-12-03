import { CLIPS, CLIENTS } from '../data/site';
import playbackSources from './playbackSources.json';
import newDriveProjects from './newDriveProjects.json';

const platformFor = (href) => href.includes('instagram.com') ? 'Instagram' : href.includes('drive.google.com') ? 'Google Drive' : 'Vimeo';
const embedFor = (href) => {
  const driveId = href.match(/drive\.google\.com\/file\/d\/([^/]+)/)?.[1];
  const instagramId = href.match(/instagram\.com\/reel\/([^/]+)/)?.[1];
  if (driveId) return `https://drive.google.com/file/d/${driveId}/preview`;
  if (instagramId) return `https://www.instagram.com/reel/${instagramId}/embed/`;
  return undefined;
};

const LEGACY_FILMS = CLIPS.map((clip) => ({
  ...clip,
  category: clip.track === 'V1' ? 'sports' : 'nightlife',
  kind: { revenge: 'Gameday recap', 'bama-cinematic': 'Season cinematic', 'liam-mullins': 'Player highlight', neon: 'Party aftermovie', 'byx-rush': 'Rush film', 'two-checks': 'Club recap' }[clip.id],
  platform: platformFor(clip.href),
  embedUrl: embedFor(clip.href),
  previewSrc: { 'two-checks': '/assets/events-lite.mp4', 'byx-rush': '/assets/events2-lite.mp4' }[clip.id],
  credit: { 'bama-cinematic': 'Sequence, sound design & initial color by David CAMICK.', 'liam-mullins': 'Shot and edited by David CAMICK.' }[clip.id] || 'A film by David CAMICK.',
}));

// Runtime and descriptions are verified against the full portfolio source files.
// Dates and commissioning clients stay blank where they have not been confirmed.
const DRIVE_PROJECTS = [
  {
    id: 'fsu-static', title: 'Florida State at Alabama Recap', category: 'sports', kind: 'Gameday recap',
    sourceDriveId: '1rj0yskZpCcBfFQWovDzlkknkQLjo_mPq', durationSeconds: 71.279542,
    description: 'Alabama football from the stadium-wide perspective, with fan arrival, the team tunnel, red smoke, game action and the closing moments.',
    tags: ['FOOTBALL', 'GAMEDAY'], previewSrc: '/assets/portfolio/fsu-static-preview.mp4',
  },
  {
    id: 'msu-blocking', title: 'Mississippi State Offensive Line Highlights', category: 'sports', kind: 'Football film',
    sourceDriveId: '1SZeLQqg6-H6SsREzPjxi8vxc9Ri2sOAq', durationSeconds: 43.743708,
    description: 'A close view of Alabama blocking and offensive football action against Mississippi State, including line play, running lanes and downfield blocks.',
    tags: ['FOOTBALL', 'BLOCKING'],
  },
  {
    id: 'bama-cinematic', title: 'Cinematic Recap 2025', category: 'sports', kind: 'Season cinematic',
    sourceDriveId: '1JPU80gZaFEnmOituk-XxD1GGd_xtFuBe', durationSeconds: 187.072,
    description: 'A cinematic Alabama football season recap, moving from locker-room preparation and pregame atmosphere to big plays and team celebrations.',
    tags: ['CINEMATIC', 'SOUND DESIGN'],
  },
  {
    id: 'lsu-experience', title: 'LSU at Alabama Recap', category: 'sports', kind: 'Gameday experience',
    sourceDriveId: '1jox2h0SHnIaP4jwBnJkf1ooUSRzYwRdZ', durationSeconds: 45.086708,
    description: 'The Alabama–LSU gameday experience from the stands and sidelines under the lights, with player moments, big catches and crowd reactions.',
    tags: ['FOOTBALL', 'GAMEDAY'],
  },
  {
    id: 'revenge', title: 'Revenge vs. Vanderbilt', category: 'sports', kind: 'Gameday recap',
    sourceDriveId: '161jqiYb439pP4qnf8kUWEfzrjzxVbno6', durationSeconds: 54.345958,
    description: 'A Vanderbilt gameday story from the early-morning buildup through campus, the crowd, field-level action and Alabama’s postgame celebrations.',
    tags: ['RECAP', '8HR TURNAROUND'],
  },
  {
    id: 'tennessee-recap', title: 'Tennessee Recap', category: 'sports', kind: 'Gameday recap',
    sourceDriveId: '1GpAM8I7OX-2hKcm27x4XdE3EP4X7VrsJ', durationSeconds: 30.238542,
    description: 'A nighttime Alabama and Tennessee football recap with sideline action, end-zone moments, cheering supporters and post-play celebrations.',
    tags: ['FOOTBALL', 'GAMEDAY'],
  },
  {
    id: 'fish-bowl', title: 'The Fish Bowl', category: 'sports', kind: 'Football film',
    sourceDriveId: '1e3VIqVGylZ9uFqixnaT1X81UvzDLHOsd', durationSeconds: 123.2,
    description: 'A school-football film blending archival game footage with training, locker-room details, packed stands and on-field action.',
    tags: ['FOOTBALL', 'CINEMATIC'],
  },
  {
    id: 'congress', title: 'Congress the Band', category: 'nightlife', kind: 'Concert recap',
    sourceDriveId: '19ZFABxsjsf7ILl6vrZEie0luYpVa1yFF', durationSeconds: 31.731701,
    description: 'A live band performs on an outdoor stage beneath purple lighting, intercut with close-ups and a packed crowd.',
    tags: ['LIVE MUSIC', 'CONCERT'],
  },
  {
    id: 'dimes-uk', title: 'Two Dimes Night Recap', category: 'nightlife', kind: 'Club recap',
    sourceDriveId: '1XmyyQvoMJdGoIBD5FiYw1TIjYG3onBAd', durationSeconds: 12.579233,
    description: 'A club-night recap featuring DJs, the crowd, colorful stage lighting and red laser effects.',
    tags: ['NIGHTLIFE', 'DJ SET'],
  },
  {
    id: 'greg', title: 'Greg 99 at Chi Phi', category: 'nightlife', kind: 'DJ recap',
    sourceDriveId: '1VY22zxlgCn80cytDG2ahdulM1Z3nnzpK', durationSeconds: 18.291678,
    description: 'A DJ performance recap with close-ups at the decks, crowd reactions and colorful stage lighting.',
    tags: ['LIVE MUSIC', 'DJ SET'],
  },
  {
    id: 'mintz', title: 'Mintz Music / The Chainsmokers', category: 'nightlife', kind: 'DJ recap',
    sourceDriveId: '1ysvflMCE_emOm3UJP4rdnp2IetwfQ-Jc', durationSeconds: 23.890544,
    description: 'Behind-the-scenes moments lead into an outdoor DJ performance, a bright video booth and a cheering crowd.',
    tags: ['LIVE MUSIC', 'DJ SET'],
  },
  {
    id: 'shipwrek', title: 'Shipwreck at Alabama', category: 'nightlife', kind: 'Concert recap',
    sourceDriveId: '1uZ4s2mxcSqY2Lyeprw7Q61Ar5IBLGRQv', durationSeconds: 47.013633,
    description: 'An outdoor concert recap with DJs, moving stage lights, a large crowd and a venue marked Phi Kappa Psi.',
    tags: ['LIVE MUSIC', 'CONCERT'],
  },
  {
    id: 'fetty-wap', title: 'Fetty Wap at Mercedes-Benz Amphitheater', category: 'nightlife', kind: 'Concert recap',
    sourceDriveId: '1atHEhl5HSrl0ULOfwXM4mycElXqCafsN', durationSeconds: 24.125,
    description: 'A live performance recap featuring Fetty Wap, stage lighting, crowd reactions and close-up moments at the microphone.',
    tags: ['LIVE MUSIC', 'CONCERT'], previewSrc: '/assets/portfolio/fetty-wap-preview.mp4',
  },
];

const formatRuntime = (durationSeconds) => {
  const seconds = Math.round(durationSeconds);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};
const driveFilms = [...newDriveProjects, ...DRIVE_PROJECTS].map((project) => {
  const legacy = LEGACY_FILMS.find((film) => film.id === project.id);
  const href = `https://drive.google.com/file/d/${project.sourceDriveId}/view`;
  return {
    client: '', year: '', credit: 'A film by David CAMICK.',
    ...legacy,
    ...project,
    href,
    runtime: formatRuntime(project.durationSeconds),
    img: project.img || { sm: `/assets/portfolio/${project.id}-sm.webp`, lg: `/assets/portfolio/${project.id}-lg.webp`, smWidth: 960, lgWidth: ['congress', 'dimes-uk', 'greg', 'mintz'].includes(project.id) ? 2160 : 2560 },
    platform: 'Google Drive', embedUrl: embedFor(href),
    playback: playbackSources[project.id],
  };
});
const driveFilmIds = new Set(driveFilms.map((film) => film.id));

// Existing IDs retain saved-list and watch-history references when a source is refreshed.
export const FILMS = [...driveFilms, ...LEGACY_FILMS.filter((film) => !driveFilmIds.has(film.id))];

export const REEL = {
  id: 'showreel', title: 'Cover Reel', client: 'David CAMICK', year: '2025',
  sourceDriveId: '1W6gNDy5tgLfgEZT6KZJ6igLquwW3gAHJ', durationSeconds: 74.140733,
  runtime: formatRuntime(74.140733), description: 'From the stadium tunnel to the basketball court. A reel of football, hoops and the moments around the game.',
  href: 'https://drive.google.com/file/d/1W6gNDy5tgLfgEZT6KZJ6igLquwW3gAHJ/view',
  img: { sm: '/assets/portfolio/cover-reel-sm.webp', lg: '/assets/portfolio/cover-reel-lg.webp', smWidth: 960, lgWidth: 2560 },
  tags: ['SHOWREEL', 'FOOTBALL', 'BASKETBALL'], category: 'all', kind: 'Showreel',
  platform: 'Google Drive', embedUrl: 'https://drive.google.com/file/d/1W6gNDy5tgLfgEZT6KZJ6igLquwW3gAHJ/preview',
  playback: playbackSources.showreel,
  previewSrc: '/assets/portfolio/cover-reel-preview.mp4', credit: 'Films by David CAMICK.',
};

export const ALL_FILMS = [...FILMS, REEL];
export const filmById = (id) => ALL_FILMS.find((film) => film.id === id);
export const filmsByIds = (ids = []) => ids.map(filmById).filter(Boolean);
export const SPORTS_FILMS = FILMS.filter((film) => film.category === 'sports');
export const NIGHTLIFE_FILMS = FILMS.filter((film) => film.category === 'nightlife');
export const MISC_FILMS = FILMS.filter((film) => film.category === 'misc');
export const FEATURED = ['showreel', 'fsu-static', 'fetty-wap', 'gta-two-dimes'].map(filmById);
export const CLIENT_CREDITS = CLIENTS.map((client) => ({ ...client, image: `/assets/clients/opt/${{ alabama: 'alabama', nle: 'nle', overtime: 'overtime', byx: 'byx', shipwrek: 'shipwrek' }[client.id]}.webp` }));
export function searchFilms(query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return ALL_FILMS.filter((film) => terms.every((term) => [film.title, film.client, film.description, film.year, film.kind, film.category, ...film.tags].join(' ').toLowerCase().includes(term)));
}
