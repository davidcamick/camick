import React, { useEffect, useRef, useState } from 'react';
import { startSourcePlayback } from './sourcePlayback.mjs';
import './sourceVideo.css';

export default function SourceVideo({ playback, title, onUnavailable }) {
  const videoRef = useRef(null);
  const unavailableRef = useRef(onUnavailable);
  const [status, setStatus] = useState('loading');
  unavailableRef.current = onUnavailable;

  useEffect(() => startSourcePlayback(videoRef.current, {
    src: playback.src,
    onStatus: setStatus,
    onUnavailable: () => unavailableRef.current?.(),
  }), [playback.src]);

  const message = status === 'loading' ? 'Loading full film…' : status === 'buffering' ? 'Buffering…' : status === 'blocked' ? 'Press play to start.' : '';
  return <div className="source-video" data-playback-state={status}>
    <video ref={videoRef} controls playsInline preload="metadata" poster={playback.poster} aria-label={`${title} — full film`} tabIndex={0} />
    <span className="source-video-status" role="status" aria-live="polite">{message}</span>
  </div>;
}
