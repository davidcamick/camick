import { greenRooms } from '../dimes/backPath.mjs'
import { chapters, films, indexOfFilm } from '../data/catalog.mjs'

export const backstage=greenRooms.map(({name,x})=>({
  id:'backstage/'+name.toLowerCase().replaceAll(' ','-'),name,
  pose:{x,z:-18.92,yaw:0,pitch:-.063,eye:2.81}
}))

export const max = chapters.length - 1
export const clamp = (value, lo = 0, hi = max) => Math.max(lo, Math.min(hi, value))
const legacy = {
  links: [0, 'menu'], contact: [0, 'contact'], resume: [0, 'reel'], video: [0, 'reel'],
  events: [2, 'gallery'], work: [1, 'gallery'], profile: [5, 'gallery'],
  roster: [2, 'gallery'], kit: [4, 'gallery'], wrap: [0, 'contact'], stats: [1, 'gallery']
}
// Chapter shortcuts can jump anywhere. Sequential controls must stop for
// a decision after the films, no matter which input initiated the tour.
export function tourStep(index,direction){
  if(direction>0&&index===3)return [0,'continue']
  if(direction>0&&index===max)return [max,'contact']
  return [clamp(index+Math.sign(direction)),'']
}
export function address(raw, tourOnly=false) {
  const [slug, page] = raw.replace(/^[/#]+/, '').split('/')
  if(slug==='backstage'){
    const room=backstage.find(room=>room.id==='backstage/'+page)
    if(room)return tourOnly?[2,'']:[2,'',room.id]
  }
  if(slug==='room-door'||slug==='elevator'||slug==='balcony'||slug==='fireside')return tourOnly?[slug==='room-door'?5:0,'']:[0,'',slug]
  if (Object.hasOwn(legacy, slug)) return legacy[slug]
  const film = films.find(f => f.id === slug)
  if (film) return [indexOfFilm(film), film.id]
  const i = clamp(chapters.findIndex(c => c.id === slug))
  // Old bookmarks pointed at the film wall. The choices now live at home.
  if((slug==='overlook'||slug==='films')&&page==='continue')return [0,page]
  return [i, ['contact','menu','reel'].includes(page) || (i && page === 'gallery') ? page : '']
}

export function route(i, page = '') {
  if (films.some(f => f.id === page)) return page
  return chapters[i].id + (page ? '/' + page : '')
}
