import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chapters } from '../src/data/catalog.mjs'
import { filmFaces, feeds } from '../src/dimes/backPath.mjs'

const live=chapters.find(c=>c.id==='live')

test('event previews, backstage displays and all six production feeds use the same running order',()=>{
  const ids=live.films.map(f=>f.id)
  assert.deepEqual(ids,['fetty-wap','tee-grizzley','congress','matroda','villa-vlog-dimes','madds','fsu-dimes'])
  assert.deepEqual(filmFaces.map(([id])=>id),ids)
  assert.deepEqual(feeds.map(([id])=>id),ids.slice(0,6))
})

test('artist credits link only to the six named performances',()=>{
  const featured=live.films.filter(f=>f.artist).map(f=>f.artist)
  assert.deepEqual(featured,['Fetty Wap','Tee Grizzley','Congress the Band','Matroda','Villa','MADDS'])
  assert.deepEqual(live.additionalArtists,['The Chainsmokers','NLE Choppa','2checks'])
  assert.equal(new Set([...featured,...live.additionalArtists]).size,9)
})
