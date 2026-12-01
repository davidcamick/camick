import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import './opening.css';

// Title-case Camick, outlined from the site's local Futura Heavy. Inline
// geometry keeps the first frame crisp without waiting for a font download.
const WORDMARK_PATH = 'M111.25 43.04Q102.90 35.57 94.11 32.10Q85.32 28.63 75.30 28.63Q54.73 28.63 42.52 40.94Q30.30 53.24 30.30 73.98Q30.30 94.29 41.64 106.19Q52.98 118.10 72.58 118.10Q83.74 118.10 93.32 114.37Q102.90 110.63 111.07 103.16L110.90 131.38Q102.11 136.56 92.48 139.11Q82.86 141.66 72.22 141.66Q41.46 141.66 21.73 122.54Q2.00 103.43 2.00 73.98Q2.00 44.63 21.78 25.55Q41.55 6.48 72.75 6.48Q83.21 6.48 92.97 8.68Q102.72 10.88 112.21 15.45ZM194.17 94.99Q194.17 83.39 188.33 76.62Q182.48 69.85 172.55 69.85Q162.36 69.85 156.51 76.58Q150.67 83.30 150.67 94.99Q150.67 106.68 156.42 113.18Q162.18 119.69 172.38 119.69Q182.75 119.69 188.46 113.18Q194.17 106.68 194.17 94.99ZM217.02 138.23L192.77 138.23L193.12 125.84Q188.02 134.01 180.86 137.83Q173.69 141.66 163.41 141.66Q146.27 141.66 135.77 128.91Q125.27 116.17 125.27 95.25Q125.27 73.46 135.59 61.28Q145.92 49.11 164.29 49.11Q173.87 49.11 181.12 53.42Q188.37 57.72 193.29 66.25L193.29 52.01L217.02 52.01ZM261.28 138.23L236.23 138.23L236.23 52.01L261.28 52.01L261.28 65.54Q267.43 57.02 274.42 53.06Q281.40 49.11 290.28 49.11Q301.00 49.11 307.73 53.50Q314.45 57.90 317.26 66.78Q323.24 57.99 330.84 53.55Q338.44 49.11 347.50 49.11Q356.64 49.11 363.01 52.49Q369.38 55.88 372.90 62.64Q374.74 66.34 375.53 70.99Q376.32 75.65 376.32 85.14L376.32 87.87L376.32 138.23L351.28 138.23L351.28 95.60Q351.28 79.87 348.07 74.69Q344.86 69.50 336.86 69.50Q327.19 69.50 322.84 76.71Q318.49 83.91 318.49 100.26L318.49 138.23L293.44 138.23L293.44 95.60Q293.44 80.40 290.46 75.04Q287.47 69.68 280.17 69.68Q270.24 69.68 265.76 76.93Q261.28 84.18 261.28 100.26ZM395.00 16.59Q395.00 10.61 399.31 6.31Q403.61 2.00 409.59 2.00Q415.65 2.00 420.00 6.26Q424.36 10.53 424.36 16.59Q424.36 22.65 420.00 26.96Q415.65 31.27 409.59 31.27Q403.61 31.27 399.31 26.87Q395.00 22.48 395.00 16.59ZM397.20 138.23L397.20 52.01L422.16 52.01L422.16 138.23ZM507.10 135.68Q502.01 138.76 496.38 140.21Q490.76 141.66 484.08 141.66Q463.69 141.66 450.85 128.69Q438.02 115.73 438.02 94.99Q438.02 74.69 450.94 61.90Q463.86 49.11 484.43 49.11Q491.28 49.11 496.73 50.43Q502.18 51.75 507.10 54.56L506.93 79.70Q502.97 75.65 497.79 73.46Q492.60 71.26 486.80 71.26Q476.25 71.26 469.93 77.72Q463.60 84.18 463.60 94.81Q463.60 105.71 470.06 112.17Q476.52 118.63 487.50 118.63Q493.57 118.63 498.27 116.43Q502.97 114.24 506.93 109.58ZM522.00 2.00L547.05 2.00L547.05 90.15L579.04 52.01L609.10 52.01L574.38 90.15L612.53 138.23L581.59 138.23L547.05 92.53L547.05 138.23L522.00 138.23Z';

const FULL_DURATION = 2780;
const REDUCED_DURATION = 180;

/**
 * A wordmark-only Camick ident. The owner decides when to mount it (session/replay).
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
      <span className="camick-opening__sr" role="status">Camick</span>
      <div className="camick-opening__picture" aria-hidden="true">
        <div className="camick-opening__word-stage">
          <svg className="camick-opening__wordmark" viewBox="0 0 614.53 143.66" fill="none" focusable="false">
            <defs>
              <path id={`${identId}-letters`} d={WORDMARK_PATH} />
              <clipPath id={`${identId}-letter-clip`}>
                <use href={`#${identId}-letters`} />
              </clipPath>
              <linearGradient id={`${identId}-scan`} x1="0" y1="0" x2="180" y2="0" gradientUnits="userSpaceOnUse">
                <stop stopColor="#e9a9b6" stopOpacity="0" />
                <stop offset="0.43" stopColor="#d36a80" stopOpacity="0.35" />
                <stop offset="0.52" stopColor="#f5d4dc" stopOpacity="0.88" />
                <stop offset="0.59" stopColor="#d36a80" stopOpacity="0.38" />
                <stop offset="1" stopColor="#e9a9b6" stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`${identId}-filament`} x1="0" y1="0" x2="0" y2="144" gradientUnits="userSpaceOnUse">
                <stop stopColor="#9E1B32" stopOpacity="0.25" />
                <stop offset="0.28" stopColor="#9E1B32" />
                <stop offset="0.56" stopColor="#cf7184" />
                <stop offset="0.8" stopColor="#9E1B32" />
                <stop offset="1" stopColor="#9E1B32" stopOpacity="0.2" />
              </linearGradient>
              <pattern id={`${identId}-filament-pattern`} width="18" height="144" patternUnits="userSpaceOnUse">
                <rect x="2" width="1.25" height="144" fill="white" />
                <rect x="9" width="0.4" height="144" fill="white" opacity="0.48" />
              </pattern>
              <mask id={`${identId}-filament-mask`} x="0" y="0" width="615" height="144" maskUnits="userSpaceOnUse">
                <rect width="615" height="144" fill={`url(#${identId}-filament-pattern)`} />
              </mask>
            </defs>
            <g className="camick-opening__letter-body">
              <use href={`#${identId}-letters`} fill="#9E1B32" />
              <g clipPath={`url(#${identId}-letter-clip)`}>
                <rect className="camick-opening__light-scan" width="180" height="144" fill={`url(#${identId}-scan)`} />
              </g>
            </g>
            <g className="camick-opening__letter-strands">
              <use href={`#${identId}-letters`} fill={`url(#${identId}-filament)`} mask={`url(#${identId}-filament-mask)`} />
            </g>
          </svg>
        </div>
      </div>
      <button ref={skipRef} className="camick-opening__skip" type="button" onClick={finish}>
        Skip intro<span aria-hidden="true">Esc</span>
      </button>
    </div>
  );
}
