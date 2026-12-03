const HLS_MIME = 'application/vnd.apple.mpegurl';

/** Own one explicitly opened film. Importing this module never loads a stream. */
export function startSourcePlayback(video, {
  src,
  onStatus = () => {},
  onUnavailable = () => {},
  loadHls = () => import('hls.js'),
  preferNative = Boolean(globalThis.ManagedMediaSource) || /Apple/.test(globalThis.navigator?.vendor || ''),
}) {
  let disposed = false;
  let failed = false;
  let released = false;
  let playRequested = false;
  let hls;
  const nativeHls = Boolean(video.canPlayType(HLS_MIME));
  const notify = (status) => { if (!disposed && !failed) onStatus(status); };

  const onPlayRejected = (error) => {
    if (disposed || failed) return;
    if (error?.name === 'NotSupportedError' || video.error) { unavailable(); return; }
    if (error?.name === 'AbortError') return;
    // A browser can require one more gesture after an async stream setup.
    // Native controls remain available; this is not a failed film.
    notify('blocked');
  };
  const requestPlay = () => {
    if (disposed || failed || playRequested) return;
    playRequested = true;
    try {
      video.play()?.catch(onPlayRejected);
    } catch (error) {
      onPlayRejected(error);
    }
  };
  const onCanPlay = () => { notify(video.paused ? 'ready' : 'playing'); requestPlay(); };
  const onPlaying = () => notify('playing');
  const onWaiting = () => notify('buffering');
  const onPause = () => notify('paused');
  const onEnded = () => notify('ended');
  const onMediaError = () => unavailable();
  const listeners = { canplay: onCanPlay, playing: onPlaying, waiting: onWaiting, pause: onPause, ended: onEnded, error: onMediaError };

  const release = () => {
    if (released) return;
    released = true;
    for (const [event, handler] of Object.entries(listeners)) video.removeEventListener(event, handler);
    hls?.destroy();
    hls = undefined;
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
  function unavailable() {
    if (disposed || failed) return;
    failed = true;
    release();
    onUnavailable();
  }
  const useNative = () => {
    video.src = src;
    video.load();
    requestPlay();
  };

  for (const [event, handler] of Object.entries(listeners)) video.addEventListener(event, handler);
  video.controls = true;
  video.playsInline = true;
  video.muted = false;
  video.defaultMuted = false;
  video.preload = 'metadata';
  notify('loading');

  async function initialise() {
    try {
      if (nativeHls && preferNative) { useNative(); return; }
      const module = await loadHls();
      if (disposed || failed) return;
      const Hls = module.default || module;
      if (!Hls.isSupported()) {
        if (nativeHls) useNative();
        else unavailable();
        return;
      }
      hls = new Hls({ maxBufferLength: 20, maxMaxBufferLength: 40, backBufferLength: 10, maxBufferSize: 20 * 1000 * 1000, lowLatencyMode: false });
      hls.on(Hls.Events.ERROR, (_event, data) => { if (data.fatal) unavailable(); });
      hls.on(Hls.Events.MANIFEST_PARSED, requestPlay);
      hls.loadSource(src);
      hls.attachMedia(video);
    } catch {
      unavailable();
    }
  }
  void initialise();

  return () => {
    disposed = true;
    release();
  };
}
