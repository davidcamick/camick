import { chapters, films, indexOfFilm } from '../data/catalog.mjs'

export const spacing = 18
export const max = chapters.length - 1
export const clamp = (value, lo = 0, hi = max) => Math.max(lo, Math.min(hi, value))
const legacy = {
  links: [0, 'menu'], contact: [0, 'contact'], resume: [0, 'reel'], video: [0, 'reel'],
  events: [2, 'gallery'], work: [1, 'gallery'], profile: [5, 'gallery'],
  roster: [2, 'gallery'], kit: [4, 'gallery'], wrap: [0, 'contact'], stats: [1, 'gallery']
}
export function address(raw) {
  const [slug, page] = raw.replace(/^[/#]+/, '').split('/')
  if (Object.hasOwn(legacy, slug)) return legacy[slug]
  const film = films.find(f => f.id === slug)
  if (film) return [indexOfFilm(film), film.id]
  const i = clamp(chapters.findIndex(c => c.id === slug))
  return [i, ['contact','menu','reel'].includes(page) || (i && page === 'gallery') ? page : '']
}

export function route(i, page = '') {
  if (films.some(f => f.id === page)) return page
  return chapters[i].id + (page ? '/' + page : '')
}

// Movement is in metres, independent of refresh rate. The boardwalk narrows as
// the last location comes into view. No physics updates happen behind a dialog.
export function walk(at, x, dx, forward, seconds, boost) {
  const stride = (boost ? 4 : 2.55) * seconds / Math.max(1, Math.hypot(dx, forward))
  const next = clamp(at + forward * stride / spacing)
  const width = 2.6 - 1.68 * clamp(next - (max - 1), 0, 1)
  const side = clamp(x + dx * stride, -width, width)
  const delta = (next - at) * spacing
  return { at: next, x: side, speed: Math.hypot(side - x, delta) / seconds,
    yaw: Math.atan2(x - side, delta) }
}
