export const aboutPhotos = [
  {
    id:'camera', title:'Behind the lens', focus:'50% 48%',
    alt:'David Camick looking through a camera against a blue sky'
  },
  {
    id:'field', title:'Game night', focus:'50% 36%',
    alt:'David with his camera under the stadium lights at Bryant-Denny'
  },
  {
    id:'crew', title:'The creative team', focus:'50% 44%',
    alt:'David and the Alabama Football creative team on the field before the Eastern Illinois game'
  },
  {
    id:'live', title:'At the show', focus:'44% 39%',
    alt:'David filming a live show with his camera raised above the crowd'
  },
  {
    id:'overlook', title:'Above the clouds', focus:'50% 56%',
    alt:'David on a lookout tower above a valley filled with clouds'
  }
].map(photo=>({...photo,src:'/assets/about/'+photo.id+'.webp',preview:'/assets/about/mobile/'+photo.id+'.webp'}))

// The portable build already embeds the originals. Hosted phones only
// need 768px-wide previews until the visitor expands a photograph.
export function photoPreview(photo,compact=true){
  if(!compact||globalThis.window?.__camickFiles)return photo.src
  return photo.preview||photo.src
}

// Most film posters already fit the gallery budget. Reuse them in the
// player too, so the phone only downloads and decodes each image once.
const largePosters=new Set([
  '/assets/portfolio/uga-bama-wake-up-sm.webp',
  '/assets/portfolio/revenge-sm.webp',
  '/assets/portfolio/fsu-static-sm.webp'
])

export function cardImage(src,compact=true){
  if(!compact||globalThis.window?.__camickFiles)return src
  if(src.startsWith('/assets/portfolio/')&&!largePosters.has(src))return src
  return src.replace('/assets/','/assets/cards/')
}
