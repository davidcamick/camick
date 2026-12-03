import React, { useId } from 'react';
import { AudioLines, Play } from 'lucide-react';
import { filmById } from './library';
import './nightlifeClients.css';

// These are artists featured in the portfolio films, not a claim that each
// artist commissioned the work directly. Both electronic acts share one film.
const CLIENT_WORK = [
  { id: 'fetty-wap', name: 'Fetty Wap', filmId: 'fetty-wap', image: '/assets/clients/cinema/fetty-wap.webp', type: 'Concert film' },
  { id: 'congress', name: 'Congress the Band', filmId: 'congress', image: '/assets/clients/cinema/congress.webp', type: 'Live music film' },
  { id: 'chainsmokers', name: 'The Chainsmokers', filmId: 'mintz', type: 'Event film', treatment: 'chainsmokers' },
  { id: 'mintz', name: 'Mintz Music', filmId: 'mintz', type: 'Event film', treatment: 'mintz' },
  { id: 'greg', name: 'Greg 99', filmId: 'greg', image: '/assets/clients/cinema/greg.webp', type: 'DJ performance film' },
];

export default function NightlifeClients({ onOpen }) {
  const headingId = useId();
  return <section className="nightlife-clients" aria-labelledby={headingId}>
    <div className="nightlife-clients-heading">
      <div>
        <p className="section-eyebrow">NIGHTLIFE &amp; ENTERTAINMENT</p>
        <h2 id={headingId}>Clients</h2>
        <p className="nightlife-clients-caption">Artists featured in my concert and nightlife work.</p>
      </div>
      <p className="nightlife-clients-hint">Select an artist to explore the work.</p>
    </div>
    <ul className="nightlife-cast" aria-label="Artists and their portfolio films">
      {CLIENT_WORK.map((client) => {
        const film = filmById(client.filmId);
        if (!film) return null;
        return <li className="nightlife-cast-item" key={client.id}>
          <button className="nightlife-cast-button" type="button" onClick={() => onOpen?.(film)} aria-label={`View ${client.name} work: ${film.title}`}>
            <span className={`nightlife-cast-art${client.treatment ? ` nightlife-cast-art-${client.treatment}` : ''}`}>
              {client.image ? <img src={client.image} alt="" width="480" height="600" loading="lazy" decoding="async" /> : <span className="nightlife-cast-type" aria-hidden="true">
                <AudioLines className="nightlife-cast-wave" size={64} strokeWidth={1.2} />
                {client.treatment === 'chainsmokers' ? <><span className="nightlife-cast-small">THE</span><span>CHAIN<br />SMOKERS</span></> : <><span>MINTZ</span><span className="nightlife-cast-outline">MUSIC</span></>}
                <span className="nightlife-cast-type-caption">LIVE / ON FILM</span>
              </span>}
              <span className="nightlife-cast-work">
                <span className="nightlife-cast-film">{film.title}</span>
                <span className="nightlife-cast-view"><Play size={14} fill="currentColor" aria-hidden="true" />View work</span>
              </span>
            </span>
            <strong className="nightlife-cast-name">{client.name}</strong>
            <span className="nightlife-cast-credit">{client.type}</span>
          </button>
        </li>;
      })}
    </ul>
  </section>;
}
