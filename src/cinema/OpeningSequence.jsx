import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import './opening.css';

// Full-uppercase CAMICK, outlined from the local Futura Heavy. The image is
// available on the first frame, without a font request or fallback-font flash.
const WORDMARK_PATH = 'M111.25 38.56Q102.90 31.09 94.11 27.62Q85.32 24.15 75.30 24.15Q54.73 24.15 42.52 36.45Q30.30 48.76 30.30 69.50Q30.30 89.80 41.64 101.71Q52.98 113.62 72.58 113.62Q83.74 113.62 93.32 109.89Q102.90 106.15 111.07 98.68L110.90 126.89Q102.11 132.08 92.48 134.63Q82.86 137.18 72.22 137.18Q41.46 137.18 21.73 118.06Q2.00 98.94 2.00 69.50Q2.00 40.14 21.78 21.07Q41.55 2.00 72.75 2.00Q83.21 2.00 92.97 4.20Q102.72 6.39 112.21 10.96ZM200.45 84.79L186.03 43.22Q185.42 41.38 184.45 36.89Q183.48 32.41 182.43 25.91Q181.29 32.15 180.23 37.11Q179.18 42.08 178.65 43.75L164.76 84.79ZM118.53 133.75L167.49 5.08L198.95 5.08L248.61 133.75L217.32 133.75L206.86 106.41L157.03 106.41L148.06 133.75ZM247.98 133.75L267.58 5.08L296.41 5.08L321.20 80.84Q321.99 83.21 322.91 87.78Q323.83 92.35 324.62 98.24Q325.33 92.26 326.21 87.56Q327.08 82.86 327.88 80.66L353.10 5.08L381.49 5.08L401.18 133.75L375.07 133.75L365.67 56.14Q364.61 47.53 364.26 43.13Q363.91 38.74 363.91 34.96Q363.91 32.94 363.95 31.93Q364.00 30.92 364.09 30.12Q362.77 37.68 361.58 43.18Q360.39 48.67 359.43 51.48L332.18 133.75L316.71 133.75L289.91 51.48Q289.55 50.34 288.37 45.15Q287.18 39.97 285.07 30.04L285.07 33.82Q285.07 42.78 283.49 55.79L283.40 56.14L274.09 133.75ZM416.54 133.75L416.54 5.08L444.05 5.08L444.05 133.75ZM574.03 38.56Q565.68 31.09 556.89 27.62Q548.11 24.15 538.09 24.15Q517.52 24.15 505.30 36.45Q493.09 48.76 493.09 69.50Q493.09 89.80 504.42 101.71Q515.76 113.62 535.36 113.62Q546.52 113.62 556.10 109.89Q565.68 106.15 573.86 98.68L573.68 126.89Q564.89 132.08 555.27 134.63Q545.64 137.18 535.01 137.18Q504.25 137.18 484.52 118.06Q464.79 98.94 464.79 69.50Q464.79 40.14 484.56 21.07Q504.34 2.00 535.54 2.00Q546.00 2.00 555.75 4.20Q565.51 6.39 575.00 10.96ZM596.61 133.75L596.61 5.08L624.12 5.08L624.12 63.35L667.01 5.08L698.83 5.08L652.77 63.70L700.50 133.75L667.36 133.75L624.12 66.42L624.12 133.75Z';

// Art-directed light clusters: warm crimson on the left, a red/pink center,
// and electric blues on the right. Uneven spacing leaves real black channels.
// Each cluster carries a broad colored ribbon and two fine, brighter filaments.
const LIGHT_CLUSTERS = [
  [4.0, .74, '#740918', '#ffc4bf'], [7.2, 1.2, '#b40d25', '#ffd4ca'],
  [9.7, .54, '#f12235', '#fff1e7'], [12.0, 1.1, '#cf1731', '#ffd7d0'],
  [14.6, .42, '#ff5845', '#fff4df'], [16.2, 1.35, '#bd0928', '#ffd3ca'],
  [19.8, .83, '#f6383f', '#ffded5'], [22.3, .46, '#ff9b63', '#fff7da'],
  [24.4, 1.7, '#ec253d', '#ffe2db'], [27.1, .62, '#f06b50', '#fff6e2'],
  [29.6, 1.06, '#a90b33', '#ffb8c4'], [32.4, .39, '#ffae79', '#fff2dd'],
  [34.1, 1.26, '#e83c64', '#ffd9e1'], [37.1, .58, '#ff6e8a', '#fff0f1'],
  [39.4, 1.55, '#c71b5a', '#ffd7e5'], [42.7, .46, '#ff9ba7', '#fff3ef'],
  [44.8, .9, '#ed5c86', '#ffe9ee'], [47.6, 1.3, '#9c1752', '#ffc9e4'],
  [50.4, .35, '#f9aaad', '#fff4ee'], [53.8, .54, '#8f2b8e', '#f8c5ff'],
  [58.9, .4, '#714baf', '#e9d9ff'], [62.1, .78, '#354cf0', '#c8d5ff'],
  [64.2, 1.36, '#236df8', '#daefff'], [67.6, .48, '#7bc5ff', '#f0fbff'],
  [69.2, 1.45, '#00a6ee', '#d8ffff'], [72.8, .64, '#4475ff', '#e1edff'],
  [75.2, .36, '#9de8ff', '#f3ffff'], [77.1, 1.12, '#237ee8', '#d8f4ff'],
  [80.3, .51, '#16bfd9', '#e0ffff'], [83.2, 1.34, '#4855da', '#d4d7ff'],
  [86.1, .43, '#6fcdf5', '#e3faff'], [88.4, .87, '#1d72c9', '#cceeff'],
  [92.1, .58, '#4459b9', '#d7e3ff'], [95.4, .35, '#65b0de', '#dbf5ff'],
];
const FILAMENTS = LIGHT_CLUSTERS.flatMap(([x, width, color, core], index) => [
  { x, width, color, core, opacity: .87 + (index % 3) * .06 },
  { x: x - width * .72, width: width * .105, color: core, core, opacity: .88 },
  { x: x + width * .86, width: width * .07, color, core, opacity: .95 },
]);

const FULL_DURATION = 4100;
const REDUCED_DURATION = 180;

/**
 * An uppercase CAMICK studio ident: wordmark, red ribbon, spectral push-through. The owner decides when to mount it (session/replay).
 * This component never creates sound, persistent state, or a network request.
 */
export default function OpeningSequence({ onComplete }) {
  const identId = `camick-opening-${useId().replace(/:/g, '')}`;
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
        <div className="camick-opening__word-stage">
          <svg className="camick-opening__wordmark" viewBox="0 0 702.50 139.18" fill="none" focusable="false">
            <defs>
              <path id={`${identId}-letters`} d={WORDMARK_PATH} />
              <clipPath id={`${identId}-letter-clip`}><use href={`#${identId}-letters`} /></clipPath>
              <linearGradient id={`${identId}-crimson-face`} x1="0" y1="0" x2="0" y2="140" gradientUnits="userSpaceOnUse">
                <stop stopColor="#d93b54" />
                <stop offset=".14" stopColor="#ac213b" />
                <stop offset=".65" stopColor="#9E1B32" />
                <stop offset="1" stopColor="#650b21" />
              </linearGradient>
              <linearGradient id={`${identId}-ribbon-face`} x1="416" y1="0" x2="445" y2="0" gradientUnits="userSpaceOnUse">
                <stop stopColor="#550817" />
                <stop offset=".16" stopColor="#ae1734" />
                <stop offset=".45" stopColor="#ed4055" />
                <stop offset=".58" stopColor="#ff8d8e" />
                <stop offset=".68" stopColor="#b61937" />
                <stop offset="1" stopColor="#510b1a" />
              </linearGradient>
              <pattern id={`${identId}-ribbon-grain`} width=".84" height="140" patternUnits="userSpaceOnUse">
                <rect x="0" width=".16" height="140" fill="#ffb0ab" opacity=".82" />
                <rect x=".29" width=".12" height="140" fill="#3d030e" opacity=".8" />
                <rect x=".6" width=".055" height="140" fill="#ffe3cc" opacity=".95" />
              </pattern>
            </defs>
            <g className="camick-opening__letter-body">
              <use href={`#${identId}-letters`} fill="#390712" transform="translate(-1.3 1.8)" />
              <use href={`#${identId}-letters`} fill={`url(#${identId}-crimson-face)`} stroke="#dc657b" strokeWidth=".28" />
            </g>
            {/* The camera enters the I's existing stroke; it is never a separate logo. */}
            <g className="camick-opening__stroke-ribbon" clipPath={`url(#${identId}-letter-clip)`}>
              <rect x="416" y="0" width="29" height="140" fill={`url(#${identId}-ribbon-face)`} />
              <rect x="416" y="0" width="29" height="140" fill={`url(#${identId}-ribbon-grain)`} />
            </g>
          </svg>
        </div>
        <div className="camick-opening__spectrum">
          <div className="camick-opening__filament-plane">
            {FILAMENTS.map((filament, index) => (
              <i className="camick-opening__filament" key={index} style={{
                '--filament-left': `${filament.x}%`,
                '--filament-width': `${filament.width}%`,
                '--filament-color': filament.color,
                '--filament-core': filament.core,
                '--filament-opacity': filament.opacity,
              }} />
            ))}
          </div>
        </div>
      </div>
      <button ref={skipRef} className="camick-opening__skip" type="button" onClick={finish}>
        Skip intro<span aria-hidden="true">Esc</span>
      </button>
    </div>
  );
}
