import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import FilmCard from './FilmCard';
import './films.css';

export default function FilmRow({ title = 'Selected films', subtitle, films = [], onOpen, onPlay, savedIds, onToggleSaved, ranked = false }) {
  const trackRef = useRef(null);
  const headingId = useId();
  const trackId = useId();
  const [edges, setEdges] = useState({ left: false, right: false });
  const items = Array.isArray(films) ? films.filter(Boolean) : [];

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
  }, [items.length, ranked]);

  const move = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth * 0.85, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const saved = (id) => savedIds instanceof Set ? savedIds.has(id) : Array.isArray(savedIds) ? savedIds.includes(id) : Boolean(savedIds?.[id]);

  return <section className={`shelf-section${ranked ? ' shelf-ranked' : ''}`} aria-labelledby={headingId}>
    <div className="shelf-heading"><div><h2 id={headingId}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {items.length > 0 && <div className="shelf-navigation">
        <button type="button" onClick={() => move(-1)} disabled={!edges.left} aria-label={`Scroll ${title} left`} aria-controls={trackId}><ChevronLeft size={21} /></button>
        <button type="button" onClick={() => move(1)} disabled={!edges.right} aria-label={`Scroll ${title} right`} aria-controls={trackId}><ChevronRight size={21} /></button>
      </div>}
    </div>
    {items.length ? <div className="shelf-track" id={trackId} ref={trackRef} tabIndex={0} aria-label={`${title}, scroll for more films`}>
      {items.map((film, index) => <FilmCard key={film.id || index} film={film} onOpen={onOpen} onPlay={onPlay} isSaved={saved(film.id)} onToggleSaved={onToggleSaved} rank={ranked ? index + 1 : undefined} />)}
    </div> : <p className="shelf-empty">No films in this collection yet.</p>}
  </section>;
}
