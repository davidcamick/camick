import React, { useCallback, useEffect, useRef, useState } from 'react';
import { startOpeningPlayback } from './openingPlayback.mjs';
import './opening.css';

const EXIT_MS = 180;

/** A single pre-rendered film. Its media clock owns the entire opening. */
export default function OpeningSequence({ onComplete }) {
  const [source] = useState(() => {
    const portrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
    return `/assets/intro/camick-intro-${portrait ? 'mobile' : 'desktop'}.mp4`;
  });
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [phase, setPhase] = useState('loading');
  const [exiting, setExiting] = useState(false);
  const callbackRef = useRef(onComplete);
  const mountedRef = useRef(false);
  const completedRef = useRef(false);
  const exitRequestedRef = useRef(false);
  const exitTimerRef = useRef(null);
  const skipRef = useRef(null);
  const videoRef = useRef(null);

  useEffect(() => { callbackRef.current = onComplete; }, [onComplete]);

  const complete = useCallback(() => {
    if (!mountedRef.current || completedRef.current) return;
    completedRef.current = true;
    window.clearTimeout(exitTimerRef.current);
    videoRef.current?.pause();
    callbackRef.current?.();
  }, []);

  const beginExit = useCallback(() => {
    if (!mountedRef.current || completedRef.current || exitRequestedRef.current) return;
    exitRequestedRef.current = true;
    setExiting(true);
    exitTimerRef.current = window.setTimeout(complete, EXIT_MS);
  }, [complete]);

  useEffect(() => {
    mountedRef.current = true;
    exitRequestedRef.current = false;
    setExiting(false);
    setPhase('loading');
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const previousFocus = document.activeElement;
    const skipButton = skipRef.current;
    const video = videoRef.current;
    const oldOverflow = document.body.style.overflow;
    let disposePlayback;
    let reducedTimer;

    if (media.matches) {
      reducedTimer = window.setTimeout(complete, 0);
    } else {
      document.body.style.overflow = 'hidden';
      skipButton?.focus({ preventScroll: true });
      if (video) {
        disposePlayback = startOpeningPlayback(video, {
          onPlaying: () => setPhase('playing'),
          onEnded: beginExit,
          onUnavailable: () => {
            setPhase('unavailable');
            beginExit();
          },
        });
      } else {
        reducedTimer = window.setTimeout(complete, 0);
      }
    }

    const handlePreferenceChange = (event) => {
      if (!event.matches) return;
      setReducedMotion(true);
      complete();
    };
    media.addEventListener('change', handlePreferenceChange);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(reducedTimer);
      window.clearTimeout(exitTimerRef.current);
      disposePlayback?.();
      media.removeEventListener('change', handlePreferenceChange);
      document.body.style.overflow = oldOverflow;
      if (document.activeElement === skipButton && previousFocus?.isConnected) {
        previousFocus.focus?.({ preventScroll: true });
      }
    };
  }, [beginExit, complete]);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      complete();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      skipRef.current?.focus();
    }
  };

  // Do not fetch or flash the film when the visitor has asked for reduced motion.
  if (reducedMotion) return null;

  return (
    <div
      className={`camick-opening${exiting ? ' camick-opening--exiting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Opening sequence"
      onKeyDown={handleKeyDown}
    >
      <span className="camick-opening__sr" role="status">CAMICK</span>
      <div className="camick-opening__picture" aria-hidden="true">
        {phase === 'unavailable' && <span className="camick-opening__fallback">CAMICK</span>}
        <video
          ref={videoRef}
          className={`camick-opening__video${phase === 'playing' ? ' is-playing' : ''}`}
          src={source}
          autoPlay
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          disableRemotePlayback
          tabIndex={-1}
        />
      </div>
      <button ref={skipRef} className="camick-opening__skip" type="button" onClick={complete}>
        Skip intro<span aria-hidden="true">Esc</span>
      </button>
    </div>
  );
}
