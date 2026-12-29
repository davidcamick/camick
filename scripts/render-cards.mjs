// Rebuild the checked-in gallery thumbnails with FFmpeg and libwebp.
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { chapters } from '../src/data/catalog.mjs'
import { projectScreens } from '../src/data/projectScreens.mjs'
import { aboutPhotos, cardImage } from '../src/data/photos.mjs'

function encode(src,filter){
  const out='public'+cardImage(src)
  mkdirSync(dirname(out),{recursive:true})
  execFileSync('ffmpeg',['-nostdin','-v','error','-y','-i','public'+src,'-vf',filter,
    '-c:v','libwebp','-quality','72','-compression_level','6',out])
}

for(const chapter of chapters)for(const film of chapter.films)
  encode(film.poster,'scale=640:360:flags=lanczos')
for(const screen of projectScreens)encode(screen.src,'scale=720:390:flags=lanczos')
for(const photo of aboutPhotos){
  // Match the 1.48 aspect ratio and object-position in collection.css.
  const [x,y]=photo.focus.split(' ').map(p=>parseFloat(p)/100)
  encode(photo.src,'scale=592:400:force_original_aspect_ratio=increase:flags=lanczos,'+
    `crop=592:400:(iw-ow)*${x}:(ih-oh)*${y}`)
}
