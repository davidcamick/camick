import React, { useCallback, useEffect, useRef, useState } from 'react';
import './opening.css';

// The band widths and spacing are deliberately irregular: this is a light print,
// not an equalizer. The center begins in CAMICK red and opens into film color.
const LIGHT_BANDS = [
  [-46, 0.65, '#4973ff', 0.32, 85], [-42.5, 0.3, '#64caff', 0.48, 50],
  [-39.5, 1.1, '#4444f2', 0.42, 25], [-35, 0.4, '#ab5dff', 0.7, 30],
  [-32.5, 1.45, '#ed3aa5', 0.48, 0], [-29, 0.5, '#ff2e62', 0.8, 40],
  [-26.5, 0.25, '#ffd9df', 0.75, 10], [-24, 1.8, '#f21d3c', 0.82, 0],
  [-20.5, 0.5, '#e00830', 0.58, 20], [-18, 1.05, '#ff3f43', 0.88, 0],
  [-14.8, 0.28, '#ffc2a5', 0.9, 5], [-12.8, 1.7, '#e90827', 0.86, 0],
  [-9.4, 0.6, '#ff5b35', 0.8, 15], [-7.3, 0.25, '#ffd2a0', 0.85, 0],
  [-5.5, 1.4, '#fc1834', 0.9, 0], [-2.5, 0.55, '#ff9b70', 0.95, 5],
  [0, 0.45, '#ffd5b0', 0.8, 0], [2.2, 1.6, '#e91835', 0.9, 0],
  [5.5, 0.4, '#ffb97c', 0.95, 10], [7.4, 1.15, '#f54c30', 0.78, 0],
  [10.3, 0.3, '#ffb078', 0.9, 20], [12.5, 1.7, '#df1d45', 0.78, 0],
  [16.2, 0.65, '#f73982', 0.7, 30], [18.5, 0.3, '#ffc8fa', 0.85, 10],
  [20.5, 1.35, '#ad35d9', 0.7, 0], [24, 0.5, '#6348ee', 0.8, 20],
  [26.4, 0.25, '#96a5ff', 0.95, 35], [28.2, 1.4, '#3648e4', 0.55, 0],
  [32, 0.45, '#29b2d5', 0.85, 25], [34.5, 1.1, '#2757ca', 0.45, 10],
  [38, 0.3, '#6bd8ed', 0.8, 40], [41, 1.3, '#3861ac', 0.35, 55],
  [45, 0.45, '#7d6be5', 0.45, 70],
];

const FULL_DURATION = 2780;
const REDUCED_DURATION = 180;

/**
 * Original CAMICK ident. The owner decides when to mount it (session/replay).
 * This component never creates sound, persistent state, or a network request.
 */
export default function OpeningSequence({ onComplete }) {
  const callbackRef = useRef(onComplete);
  const completedRef = useRef(false);
  const skipRef = useRef(null);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    callbackRef.current = onComplete;
  }, [onComplete]);

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    callbackRef.current?.();
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const previousFocus = document.activeElement;
    const skipButton = skipRef.current;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Keyboard users never need to tab through the page behind the opening.
    skipButton?.focus({ preventScroll: true });
    let timer = window.setTimeout(finish, media.matches ? REDUCED_DURATION : FULL_DURATION);

    const handlePreferenceChange = (event) => {
      setReducedMotion(event.matches);
      if (event.matches) {
        window.clearTimeout(timer);
        timer = window.setTimeout(finish, REDUCED_DURATION);
      }
    };
    media.addEventListener('change', handlePreferenceChange);

    return () => {
      window.clearTimeout(timer);
      media.removeEventListener('change', handlePreferenceChange);
      document.body.style.overflow = oldOverflow;
      if (document.activeElement === skipButton && previousFocus?.isConnected) {
        previousFocus.focus?.({ preventScroll: true });
      }
    };
  }, [finish]);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      finish();
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      skipRef.current?.focus();
    }
  };

  return (
    <div
      className={`camick-opening${reducedMotion ? ' camick-opening--reduced' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Opening sequence"
      onKeyDown={handleKeyDown}
    >
      <span className="camick-opening__sr" role="status">CAMICK</span>
      <div className="camick-opening__picture" aria-hidden="true">
        <div className="camick-opening__halo" />
        <div className="camick-opening__mark-stage">
          <svg className="camick-opening__mark" viewBox="0 0 240 300" fill="none" focusable="false">
            <defs>
              <linearGradient id="camick-ident-face" x1="38" y1="35" x2="212" y2="265" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ff314a" />
                <stop offset="0.47" stopColor="#e61630" />
                <stop offset="1" stopColor="#a8001c" />
              </linearGradient>
              <linearGradient id="camick-ident-fold" x1="42" y1="35" x2="92" y2="264" gradientUnits="userSpaceOnUse">
                <stop stopColor="#9b0019" />
                <stop offset="0.5" stopColor="#fe3b51" />
                <stop offset="1" stopColor="#c80025" />
              </linearGradient>
              <linearGradient id="camick-ident-edge" x1="36" y1="36" x2="208" y2="88" gradientUnits="userSpaceOnUse">
                <stop stopColor="#ff7280" />
                <stop offset="1" stopColor="#f42a44" />
              </linearGradient>
            </defs>
            {/* A folded, open-sided C. No borrowed streaming-service mark. */}
            <path d="M80 34H209V84H99L88 95V205L99 216H209V266H80L35 221V79L80 34Z" fill="url(#camick-ident-face)" />
            <path d="M35 79L80 34L88 95V205L80 266L35 221V79Z" fill="url(#camick-ident-fold)" />
            <path d="M80 34H209V39H82L41 81V219L80 260V266L35 221V79L80 34Z" fill="url(#camick-ident-edge)" opacity="0.8" />
            <path d="M88 95L99 84H209V90H102L94 98V202L102 210H209V216H99L88 205V95Z" fill="#760016" opacity="0.8" />
          </svg>
          <span className="camick-opening__wordmark">CAMICK</span>
        </div>
        <div className="camick-opening__aperture">
          <div className="camick-opening__bands">
            {LIGHT_BANDS.map(([position, width, color, opacity, delay], index) => (
              <i
                key={index}
                className="camick-opening__band"
                style={{
                  '--band-x': `${position}%`,
                  '--band-width': `${width}%`,
                  '--band-color': color,
                  '--band-opacity': opacity,
                  '--band-delay': `${delay}ms`,
                }}
              />
            ))}
          </div>
        </div>
        <div className="camick-opening__vignette" />
      </div>
      <button ref={skipRef} className="camick-opening__skip" type="button" onClick={finish}>
        Skip intro<span aria-hidden="true">Esc</span>
      </button>
    </div>
  );
}
