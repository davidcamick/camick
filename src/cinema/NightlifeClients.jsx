import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, Play } from 'lucide-react';
import { CLIENT_CREDITS, filmById } from './library';
import './nightlifeClients.css';

const NLE_CLIENT = {
  ...CLIENT_CREDITS.find((client) => client.id === 'nle'),
  image: '/assets/clients/cinema/nle.webp',
  description: 'Concert recaps and behind-the-scenes work.',
  availability: 'A film for this client has not been added to this portfolio yet.',
};

// Portfolio subjects and existing client credits do not imply that every artist
// or venue commissioned a film directly. NLE has a credit, but no supplied film.
const CLIENT_WORK = [
  { id: 'fetty-wap', name: 'Fetty Wap', filmId: 'fetty-wap', image: '/assets/clients/cinema/fetty-wap.webp', type: 'Concert film' },
  { id: 'congress', name: 'Congress the Band', filmId: 'congress', image: '/assets/clients/cinema/congress.webp', type: 'Live music film' },
  { id: 'chainsmokers', name: 'The Chainsmokers', filmId: 'mintz', image: '/assets/clients/cinema/chainsmokers.webp', type: 'Event film' },
  { id: 'nle', name: NLE_CLIENT.name, client: NLE_CLIENT, image: NLE_CLIENT.image, type: NLE_CLIENT.role },
  { id: 'greg', name: 'Greg 99', filmId: 'greg', image: '/assets/clients/cinema/greg.webp', type: 'DJ performance film' },
  { id: 'two-dimes', name: 'Two Dimes Bama', filmId: 'dimes-uk', image: '/assets/clients/cinema/two-dimes.webp', type: 'Nightlife venue' },
  { id: 'mercedes-benz-amphitheater', name: 'Mercedes-Benz Amphitheater', filmId: 'fetty-wap', image: '/assets/clients/cinema/mercedes-benz-amphitheater.webp', type: 'Concert venue' },
];

export default function NightlifeClients({ onOpen, onOpenClient }) {
  const headingId = useId();
  const trackId = useId();
  const trackRef = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const update = () => setEdges({ left: track.scrollLeft > 4, right: track.scrollLeft + track.clientWidth < track.scrollWidth - 4 });
    update();
    track.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(track);
    window.addEventListener('resize', update);
    return () => {
      track.removeEventListener('scroll', update);
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
  const move = (direction) => trackRef.current?.scrollBy({
    left: direction * trackRef.current.clientWidth * .85,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
  return <section className="nightlife-clients" aria-labelledby={headingId}>
    <div className="nightlife-clients-heading">
      <div>
        <p className="section-eyebrow">NIGHTLIFE &amp; ENTERTAINMENT</p>
        <h2 id={headingId}>Clients</h2>
        <p className="nightlife-clients-caption">Artists and venues across my concert and nightlife work.</p>
      </div>
      <div className="nightlife-clients-controls">
        <p className="nightlife-clients-hint">Explore the artists, venues and films.</p>
        <div className="nightlife-cast-navigation">
          <button type="button" onClick={() => move(-1)} disabled={!edges.left} aria-label="Previous clients" aria-controls={trackId}><ChevronLeft size={22} /></button>
          <button type="button" onClick={() => move(1)} disabled={!edges.right} aria-label="More clients" aria-controls={trackId}><ChevronRight size={22} /></button>
        </div>
      </div>
    </div>
    <ul className="nightlife-cast" id={trackId} ref={trackRef} aria-label="Artists, venues and portfolio work">
      {CLIENT_WORK.map((client) => {
        const film = client.filmId ? filmById(client.filmId) : null;
        if (!film && !client.client) return null;
        const open = () => film ? onOpen?.(film) : onOpenClient?.(client.client);
        return <li className="nightlife-cast-item" key={client.id}>
          <button className="nightlife-cast-button" type="button" onClick={open} aria-label={film ? `View ${client.name} work: ${film.title}` : `View ${client.name} client credit`}>
            <span className="nightlife-cast-art">
              <img className="nightlife-cast-photo" src={client.image} alt="" width="480" height="600" loading="lazy" decoding="async" />
              <span className="nightlife-cast-work">
                <span className="nightlife-cast-film">{film?.title || client.type}</span>
                <span className="nightlife-cast-view">{film ? <Play size={14} fill="currentColor" aria-hidden="true" /> : <Info size={15} aria-hidden="true" />}{film ? 'View work' : 'View credit'}</span>
              </span>
            </span>
            <strong className="nightlife-cast-name">{client.name}</strong>
            <span className="nightlife-cast-credit">{client.type}</span>
          </button>
        </li>;
      })}
    </ul>
    <details className="nightlife-image-credits">
      <summary>Image credits</summary>
      <p>Fetty Wap: Garret Bruce / <a href="https://press.300ent.com/fetty-wap" target="_blank" rel="noopener noreferrer">300 Entertainment</a>. Congress: <a href="https://linktr.ee/Congressthebandlink" target="_blank" rel="noopener noreferrer">Congress the Band</a>. NLE Choppa: Marcus McDonald / <a href="https://press.warnerrecords.com/nle-choppa" target="_blank" rel="noopener noreferrer">Warner Records</a>. Greg 99: <a href="https://www.insomniac.com/music/artists/greg-99/" target="_blank" rel="noopener noreferrer">Insomniac</a>. Venue photos: <a href="https://www.twodimes.club/" target="_blank" rel="noopener noreferrer">Two Dimes</a> and <a href="https://www.mercedesbenzamphitheater.com/" target="_blank" rel="noopener noreferrer">Mercedes-Benz Amphitheater</a>.</p>
      <p>The Chainsmokers photo by <a href="https://www.flickr.com/photos/techcrunch/54104094324/" target="_blank" rel="noopener noreferrer">TechCrunch</a>, <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener noreferrer">CC BY 2.0</a>. Photos cropped and resized for display.</p>
    </details>
  </section>;
}
