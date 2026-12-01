import { CLIPS, CLIENTS, CONTACT } from '../data/site';

const platformFor = (href) => href.includes('instagram.com') ? 'Instagram' : href.includes('drive.google.com') ? 'Google Drive' : 'Vimeo';
const embedFor = (href) => {
  const driveId = href.match(/drive\.google\.com\/file\/d\/([^/]+)/)?.[1];
  const instagramId = href.match(/instagram\.com\/reel\/([^/]+)/)?.[1];
  if (driveId) return `https://drive.google.com/file/d/${driveId}/preview`;
  if (instagramId) return `https://www.instagram.com/reel/${instagramId}/embed/`;
  return undefined;
};

export const FILMS = CLIPS.map((clip) => ({
  ...clip,
  category: clip.track === 'V1' ? 'sports' : 'nightlife',
  kind: { revenge: 'Gameday recap', 'bama-cinematic': 'Season cinematic', 'liam-mullins': 'Player highlight', neon: 'Party aftermovie', 'byx-rush': 'Rush film', 'two-checks': 'Club recap' }[clip.id],
  platform: platformFor(clip.href),
  embedUrl: embedFor(clip.href),
  previewSrc: { 'two-checks': '/assets/events-lite.mp4', 'byx-rush': '/assets/events2-lite.mp4' }[clip.id],
  credit: { 'bama-cinematic': 'Sequence, sound design & initial color by David Camick.', 'liam-mullins': 'Shot and edited by David Camick.' }[clip.id] || 'A film by David Camick.',
}));

export const REEL = {
  id: 'showreel', title: 'The 2025 Reel', client: 'David Camick', year: '2025',
  runtime: '', description: 'Sports, events, and the moments in between. A year of David Camick films, in one cut.',
  href: CONTACT.reel, img: { sm: '/assets/hero-poster.jpg', lg: '/assets/hero-poster.jpg' },
  tags: ['SHOWREEL', 'SPORTS + EVENTS'], category: 'all', kind: 'Showreel',
  platform: 'Vimeo', embedUrl: 'https://player.vimeo.com/video/1068645245?h=3cbbac1d8f&title=0&byline=0&portrait=0',
  previewSrc: '/assets/hero-desktop.mp4', credit: 'Films by David Camick.',
};

export const ALL_FILMS = [...FILMS, REEL];
export const filmById = (id) => ALL_FILMS.find((film) => film.id === id);
export const filmsByIds = (ids = []) => ids.map(filmById).filter(Boolean);
export const SPORTS_FILMS = FILMS.filter((film) => film.category === 'sports');
export const NIGHTLIFE_FILMS = FILMS.filter((film) => film.category === 'nightlife');
export const FEATURED = ['two-checks', 'byx-rush', 'revenge', 'showreel'].map(filmById);
export const CLIENT_CREDITS = CLIENTS.map((client) => ({ ...client, image: `/assets/clients/opt/${{ alabama: 'alabama', nle: 'nle', overtime: 'overtime', byx: 'byx', shipwrek: 'shipwrek' }[client.id]}.webp` }));
export function searchFilms(query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return ALL_FILMS.filter((film) => terms.every((term) => [film.title, film.client, film.description, film.year, film.kind, film.category, ...film.tags].join(' ').toLowerCase().includes(term)));
}
