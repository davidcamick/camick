import { asset } from '../data/asset.js'
import * as T from 'three'
const title=asset('/assets/dimes/title.png')
const word=asset('/assets/dimes/word.png')
const dark=asset('/assets/dimes/word-dark.png')
const stacked=asset('/assets/dimes/stacked.png')
const cowgirls=asset('/assets/dimes/cowgirls.png')
const coin=asset('/assets/dimes/coin.png')
const td=asset('/assets/dimes/td.png')

// Approved lockups. The scene uses a single decode of each supplied image for
// both LED textures and the canvas atlases of small physical details.
export async function loadMarks() {
  const loader = new T.TextureLoader()
  const sources = {title, word, dark, stacked, cowgirls, coin, td}
  const pairs = await Promise.all(Object.entries(sources).map(async ([name, src]) => {
    const texture = await loader.loadAsync(src)
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    return [name, texture]
  }))
  return Object.fromEntries(pairs)
}
