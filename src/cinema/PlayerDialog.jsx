import React, { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Film, X } from 'lucide-react';
import useDialogFocus from './useDialogFocus';
import './films.css';

export default function PlayerDialog({ film, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [loadedId, setLoadedId] = useState(null);
  const [failedId, setFailedId] = useState(null);
  useDialogFocus(dialogRef, onClose, Boolean(film));
  if (!film) return null;
  const hasEmbed = Boolean(film.embedUrl) && failedId !== film.id;
  const platform = film.platform || 'the original platform';
  const isInstagram = film.platform === 'Instagram';

  return createPortal(<div className="player-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
    <section className={`player-dialog${isInstagram ? ' player-instagram' : ''}`} ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
      <header className="player-header"><div><span className="player-overline">CAMICK FILMS</span><h2 id={titleId}>{film.title || 'Film playback'}</h2></div><button type="button" className="player-close" onClick={onClose} aria-label="Close player" data-dialog-initial><X size={26} /></button></header>
      <div className={`player-screen${hasEmbed ? '' : ' player-screen-fallback'}`}>
        {hasEmbed ? <><div className="player-loading" aria-live="polite">{loadedId !== film.id && 'Loading film…'}</div><iframe key={`${film.id}-${film.embedUrl}`} src={film.embedUrl} title={`${film.title} — ${platform} player`} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" onLoad={() => setLoadedId(film.id)} onError={() => setFailedId(film.id)} /></>
          : <div className="player-fallback-content">{(film.img?.lg || film.img?.sm) && <img src={film.img.lg || film.img.sm} alt="" />}<div><Film size={38} /><h3>{film.title || 'Watch the film'}</h3><p>{film.href ? `This film is available on ${platform}.` : 'Playback is not available for this film yet.'}</p>{film.href && <a href={film.href} target="_blank" rel="noopener noreferrer">Watch on {platform}<ExternalLink size={18} /></a>}</div></div>}
      </div>
      <footer className="player-footer"><p>{hasEmbed ? (isInstagram ? 'Instagram may ask you to sign in. You can also watch the original film.' : 'Having trouble with playback? Open the original film.') : film.href ? 'Open the original for the full film.' : 'Close the player to explore the collection.'}</p>{film.href && <a href={film.href} target="_blank" rel="noopener noreferrer">Watch on {platform}<ExternalLink size={16} /></a>}</footer>
    </section>
  </div>, document.body);
}
