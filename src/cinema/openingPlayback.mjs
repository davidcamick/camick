const LOAD_TIMEOUT_MS = 2400;
const STALL_TIMEOUT_MS = 2200;
const WATCH_INTERVAL_MS = 300;

/** Play one rendered ident, without making a second clock compete with the film. */
export function startOpeningPlayback(video, { onPlaying, onEnded, onUnavailable }, clock = globalThis) {
  let disposed = false;
  let started = false;
  let lastTime = video.currentTime || 0;
  let lastProgress = clock.performance.now();
  let loadTimer;
  let watchdog;

  const stopTimers = () => {
    clock.clearTimeout(loadTimer);
    clock.clearInterval(watchdog);
  };

  const unavailable = () => {
    if (disposed) return;
    disposed = true;
    stopTimers();
    video.pause();
    onUnavailable();
  };

  const playing = () => {
    if (disposed) return;
    clock.clearTimeout(loadTimer);
    lastProgress = clock.performance.now();
    if (!started) {
      started = true;
      onPlaying();
    }
  };

  const ended = () => {
    if (disposed) return;
    disposed = true;
    stopTimers();
    onEnded();
  };

  video.addEventListener('playing', playing);
  video.addEventListener('ended', ended);
  video.addEventListener('error', unavailable);

  loadTimer = clock.setTimeout(unavailable, LOAD_TIMEOUT_MS);
  watchdog = clock.setInterval(() => {
    if (disposed || !started) return;
    const now = clock.performance.now();
    if (video.currentTime > lastTime + .01) {
      lastTime = video.currentTime;
      lastProgress = now;
    } else if (now - lastProgress >= STALL_TIMEOUT_MS) {
      unavailable();
    }
  }, WATCH_INTERVAL_MS);

  // Set the properties as well as the JSX attributes before asking Safari to play.
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  if (video.error) {
    unavailable();
  } else {
    try {
      video.play()?.catch(unavailable);
      if (!video.paused && video.readyState >= 2) playing();
    } catch {
      unavailable();
    }
  }

  return () => {
    disposed = true;
    stopTimers();
    video.removeEventListener('playing', playing);
    video.removeEventListener('ended', ended);
    video.removeEventListener('error', unavailable);
    video.pause();
  };
}
