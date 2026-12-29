// Rebuild the checked-in gallery thumbnails with FFmpeg and libwebp.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { chapters } from '../src/data/catalog.mjs'
import { projectScreens } from '../src/data/projectScreens.mjs'
import { aboutPhotos, cardImage } from '../src/data/photos.mjs'

function encode(src,filter,quality=75){
  const out='public'+cardImage(src)
  if(out==='public'+src)return
  mkdirSync(dirname(out),{recursive:true})
  execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i','public'+src,'-vf',filter,
    '-c:v','libwebp','-quality',String(quality),'-compression_level','6',out])
}

for(const chapter of chapters)for(const film of chapter.films)
  encode(film.poster,'scale=864:486:flags=lanczos')
// Keep the fine type and interface elements legible on 3x displays.
for(const screen of projectScreens)encode(screen.src,'scale=1248:676:flags=lanczos',85)
for(const photo of aboutPhotos){
  // Match the 1.48 aspect ratio and object-position in collection.css.
  const [x,y]=photo.focus.split(' ').map(p=>parseFloat(p)/100)
  encode(photo.src,'scale=814:550:force_original_aspect_ratio=increase:flags=lanczos,'+
    `crop=814:550:(iw-ow)*${x}:(ih-oh)*${y}`)
}
