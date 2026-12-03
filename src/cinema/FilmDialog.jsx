import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, ExternalLink, Play, Plus, X } from 'lucide-react';
import useDialogFocus from './useDialogFocus';
import './films.css';

export default function FilmDialog({ film, onClose, onPlay, isSaved = false, onToggleSaved, related = [], onOpen }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  useDialogFocus(dialogRef, onClose, Boolean(film));
  useEffect(() => {
    if (!film || !dialogRef.current) return;
    dialogRef.current.parentElement?.scrollTo({ top: 0, behavior: 'auto' });
    dialogRef.current.querySelector('[data-dialog-initial]')?.focus({ preventScroll: true });
  }, [film?.id]);
  if (!film) return null;
  const title = film.title || 'Selected film';
  const image = film.img?.lg || film.img?.sm;
  const relatedFilms = Array.isArray(related) ? related.filter((item) => item && item.id !== film.id).slice(0, 3) : [];

  return createPortal(<div className="detail-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
    <section className="detail-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
      <button type="button" className="detail-close" onClick={onClose} aria-label="Close film details" data-dialog-initial><X size={24} /></button>
      <div className={`detail-hero${image ? '' : ' detail-hero-empty'}`}>
        {image && <img src={image} alt="" />}
        <div className="detail-hero-content"><span className="detail-overline"><b>CAMICK</b> FILMS</span><h2 id={titleId} className={title.length > 28 ? 'detail-title-long' : undefined}>{title}</h2>
          <div className="detail-actions">
            <button className="detail-play" type="button" onClick={() => onPlay?.(film)}><Play size={21} fill="currentColor" />Play film</button>
            <button className="film-round detail-save" type="button" onClick={() => onToggleSaved?.(film.id)} aria-pressed={isSaved} aria-label={`${isSaved ? 'Remove' : 'Add'} ${title} ${isSaved ? 'from' : 'to'} My List`}>{isSaved ? <Check size={23} /> : <Plus size={23} />}</button>
            <span className="detail-saved-label">{isSaved ? 'In My List' : 'My List'}</span>
          </div>
        </div>
      </div>
      <div className="detail-body">
        <div className="detail-summary">
          <div><div className="detail-meta"><span className="detail-kind">{film.kind || (film.category === 'sports' ? 'Sports film' : 'Event film')}</span>{film.year && <span>{film.year}</span>}{film.runtime && <span>{film.runtime}</span>}</div><p className="detail-description">{film.description || 'A film by David CAMICK.'}</p>
            {film.href && <a className="detail-external" href={film.href} target="_blank" rel="noopener noreferrer">Watch on {film.platform || 'the original platform'}<ExternalLink size={15} /></a>}
          </div>
          <dl className="detail-credits">{film.client && <div><dt>Client</dt><dd>{film.client}</dd></div>}{film.credit && <div><dt>Credits</dt><dd>{film.credit}</dd></div>}{film.tags?.length > 0 && <div><dt>Category</dt><dd>{film.tags.join(' · ')}</dd></div>}</dl>
        </div>
        {relatedFilms.length > 0 && <section className="detail-related" aria-labelledby={`${titleId}-related`}><h3 id={`${titleId}-related`}>More to explore</h3><div className="detail-related-grid">
          {relatedFilms.map((item) => <button type="button" className="detail-related-film" key={item.id} onClick={() => onOpen?.(item)}><span className="detail-related-image">{(item.img?.sm || item.img?.lg) && <img src={item.img.sm || item.img.lg} alt="" loading="lazy" />}<span className="detail-related-play"><Play size={22} /></span></span><span className="detail-related-name">{item.title}</span><span className="detail-related-client">{item.client}</span></button>)}
        </div></section>}
      </div>
    </section>
  </div>, document.body);
}
