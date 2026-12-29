import React from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { asset } from './data/asset'
import { aboutPhotos, cardImage, photoPreview } from './data/photos.mjs'
import './artistCredits.css'

const photo=aboutPhotos.find(p=>p.id==='live')

// Only the six artists with a film in this set lead to playback.
export default function ArtistCredits({chapter,select,back,compact}){
  return <section className="artist-credits" aria-labelledby="artists-title">
    <header className="credits-cover">
      <img src={asset(photoPreview(photo,compact))} decoding="async" alt={photo.alt}/>
      <button onClick={back}><ArrowLeft size={16}/>Back to film</button>
      <h2 id="artists-title" tabIndex={-1}>Artists I’ve<br/>worked with</h2>
    </header>
    <div className="credits-list">
      <div className="credits-names">
        {chapter.additionalArtists.map(artist=><span key={artist}>{artist}</span>)}
      </div>
      <h3 className="eyebrow mono">Featured films<i/></h3>
      {chapter.films.map((film,i)=>film.artist&&
        <button key={film.id} onClick={()=>select(i)} aria-label={'View '+film.artist+' film'}>
          <img src={asset(cardImage(film.poster,compact))} alt=""/>
          <span>{film.artist}</span>
          <small className="mono">{film.duration}</small>
          <ArrowRight size={17}/>
        </button>
      )}
    </div>
  </section>
}
