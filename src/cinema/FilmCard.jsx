import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Play, Plus } from 'lucide-react';
import './films.css';

export default function FilmCard({ film, onOpen, onPlay, isSaved = false, onToggleSaved, rank }) {
  const cardRef = useRef(null);
  const timerRef = useRef(null);
  const previewId = useId();
  const [preview, setPreview] = useState(null);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
    setPreview(null);
  }, [film?.id]);

  useEffect(() => {
    const dismiss = () => setPreview(null);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      clearTimeout(timerRef.current);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, []);

  if (!film) return null;
  const title = film.title || 'Untitled film';
  const showPreview = () => {
    if (!cardRef.current || !window.matchMedia('(min-width: 769px)').matches) return;
    const rect = cardRef.current.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 320), 400, window.innerWidth - 32);
    const height = 176;
    const below = rect.bottom + height + 12 < window.innerHeight;
    setPreview({
      left: Math.min(Math.max(rect.left, 16), window.innerWidth - width - 16),
      top: below ? rect.bottom + 8 : Math.max(12, rect.top - height - 8),
      width,
    });
  };
  const openPreview = () => {
    clearTimeout(timerRef.current);
    if (window.matchMedia('(hover: hover)').matches) timerRef.current = setTimeout(showPreview, 380);
  };
  const dismissPreview = () => {
    clearTimeout(timerRef.current);
    setPreview(null);
  };
  const onFocus = () => {
    clearTimeout(timerRef.current);
    showPreview();
  };
  const action = (callback) => {
    dismissPreview();
    callback?.(film);
  };

  return (
    <article className={`film-card${rank ? ' film-card-ranked' : ''}`} ref={cardRef}
      onMouseEnter={openPreview} onMouseLeave={dismissPreview}
      onFocus={onFocus} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) dismissPreview(); }}
      onKeyDown={(event) => { if (event.key === 'Escape') dismissPreview(); }}>
      {rank && <span className="film-card-rank" aria-hidden="true">{rank}</span>}
      <div className="film-card-body">
        <button className="film-card-art" type="button" onClick={() => action(onOpen)} aria-label={`More about ${title}`}>
          {film.img?.sm && !imageFailed ? <img src={film.img.sm}
            srcSet={film.img.lg ? `${film.img.sm} ${film.img.smWidth || 640}w, ${film.img.lg} ${film.img.lgWidth || 1280}w` : undefined}
            sizes="(max-width: 600px) 76vw, (max-width: 1000px) 42vw, 28vw"
            alt="" loading="lazy" decoding="async" onError={() => setImageFailed(true)} />
            : <span className="film-card-no-image" aria-hidden="true">CAMICK FILMS</span>}
          <span className="film-card-wordmark" aria-hidden="true">CAMICK</span>
          <span className={`film-card-title film-title-${film.id}${title.length > 28 ? ' film-card-title-long' : ''}`}>{title}</span>
          {film.year && <span className="film-card-year">{film.year}</span>}
        </button>
        <div className="film-card-meta"><span>{film.client || 'David CAMICK'}</span><span>{film.kind || (film.category === 'sports' ? 'Sports' : 'Events')}</span></div>
        <div className="film-card-controls">
          <button className="film-round film-round-play" type="button" onClick={() => action(onPlay)} aria-label={`Play ${title}`}><Play size={17} fill="currentColor" /></button>
          <button className={`film-round${isSaved ? ' film-round-saved' : ''}`} type="button" onClick={() => onToggleSaved?.(film.id)} aria-label={`${isSaved ? 'Remove' : 'Add'} ${title} ${isSaved ? 'from' : 'to'} My List`} aria-pressed={isSaved}>{isSaved ? <Check size={20} /> : <Plus size={20} />}</button>
          <span className="film-card-kind">{film.tags?.[0] || film.kind || 'Selected film'}</span>
          <button className="film-round film-round-details" type="button" onClick={() => action(onOpen)} aria-label={`Details for ${title}`}><ChevronDown size={20} /></button>
        </div>
      </div>
      {preview && createPortal(<aside className="film-preview" id={previewId} style={preview} aria-hidden="true">
        <div className="film-preview-heading"><strong>{title}</strong><span>{film.year}</span></div>
        <p>{film.description || 'Explore this film by David CAMICK.'}</p>
        <div className="film-preview-tags">{(film.tags || []).slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</div>
      </aside>, document.body)}
    </article>
  );
}
