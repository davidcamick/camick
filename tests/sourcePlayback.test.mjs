import test from 'node:test';
import assert from 'node:assert/strict';
import { startSourcePlayback } from '../src/cinema/sourcePlayback.mjs';

class TestVideo extends EventTarget {
  src = '';
  paused = true;
  native = '';
  calls = [];
  canPlayType() { return this.native; }
  play() { this.calls.push('play'); return Promise.resolve(); }
  pause() { this.calls.push('pause'); this.paused = true; }
  load() { this.calls.push('load'); }
  removeAttribute(name) { this.calls.push(`remove:${name}`); if (name === 'src') this.src = ''; }
}

function fakeHls(supported = true) {
  const instances = [];
  class Hls {
    static Events = { ERROR: 'hlsError', MANIFEST_PARSED: 'manifestParsed' };
    static isSupported = () => supported;
    handlers = new Map();
    destroyCalls = 0;
    constructor(config) { this.config = config; instances.push(this); }
    on(event, handler) { this.handlers.set(event, handler); }
    emit(event, data) { this.handlers.get(event)?.(event, data); }
    loadSource(src) { this.src = src; }
    attachMedia(video) { this.video = video; }
    destroy() { this.destroyCalls++; this.handlers.clear(); this.video = null; }
  }
  return { Hls, instances };
}

test('native playback keeps sound and controls; a gesture refusal leaves play available', async () => {
  const video = new TestVideo();
  video.native = 'maybe';
  video.play = () => Promise.reject(Object.assign(new Error('User gesture required'), { name: 'NotAllowedError' }));
  const states = [];
  let failures = 0;
  const dispose = startSourcePlayback(video, {
    src: '/assets/streams/greg/index.m3u8', preferNative: true,
    loadHls: () => { throw new Error('Native playback must not import HLS'); },
    onStatus: (state) => states.push(state), onUnavailable: () => failures++,
  });
  await Promise.resolve();
  assert.equal(video.src, '/assets/streams/greg/index.m3u8');
  assert.equal(video.controls, true);
  assert.equal(video.playsInline, true);
  assert.equal(video.muted, false);
  assert.equal(video.defaultMuted, false);
  assert.equal(failures, 0);
  assert.equal(states.at(-1), 'blocked');
  video.dispatchEvent(new Event('playing'));
  assert.equal(states.at(-1), 'playing');
  dispose();
  assert.equal(video.src, '');
  assert.deepEqual(video.calls.slice(-3), ['pause', 'remove:src', 'load']);
});

test('closing while the HLS module loads prevents later attachment or network work', async () => {
  const video = new TestVideo();
  const { Hls, instances } = fakeHls();
  let finishImport;
  let failures = 0;
  const dispose = startSourcePlayback(video, {
    src: '/assets/streams/fetty-wap/index.m3u8',
    loadHls: () => new Promise((resolve) => { finishImport = resolve; }),
    onUnavailable: () => failures++,
  });
  dispose();
  finishImport({ default: Hls });
  await Promise.resolve();
  assert.equal(instances.length, 0);
  assert.equal(video.calls.includes('play'), false);
  assert.equal(failures, 0);
});

test('unsupported or errored native media offers fallback without a separate error event', async () => {
  for (const synchronous of [false, true]) {
    for (const mediaError of [null, { code: 3 }]) {
      const video = new TestVideo();
      video.native = 'probably';
      video.error = mediaError;
      const error = Object.assign(new Error('Playback unavailable'), { name: mediaError ? 'NotAllowedError' : 'NotSupportedError' });
      video.play = () => { if (synchronous) throw error; return Promise.reject(error); };
      const states = [];
      let failures = 0;
      const dispose = startSourcePlayback(video, {
        src: '/film.m3u8', preferNative: true,
        onStatus: (state) => states.push(state), onUnavailable: () => failures++,
      });
      await Promise.resolve();
      assert.equal(failures, 1);
      assert.deepEqual(states, ['loading']);
      assert.equal(video.src, '');
      assert.deepEqual(video.calls.slice(-3), ['pause', 'remove:src', 'load']);
      video.dispatchEvent(new Event('error'));
      dispose();
      assert.equal(failures, 1);
    }
  }
});

test('MSE playback starts after the manifest and fatal errors release the source once', async () => {
  const video = new TestVideo();
  const { Hls, instances } = fakeHls();
  let failures = 0;
  const dispose = startSourcePlayback(video, {
    src: '/assets/streams/cover-reel/index.m3u8',
    loadHls: () => Promise.resolve({ default: Hls }),
    onUnavailable: () => failures++,
  });
  await Promise.resolve();
  const instance = instances[0];
  assert.equal(instance.src, '/assets/streams/cover-reel/index.m3u8');
  assert.equal(instance.video, video);
  assert.equal(video.calls.includes('play'), false);
  instance.emit(Hls.Events.MANIFEST_PARSED);
  assert.equal(video.calls.filter((call) => call === 'play').length, 1);
  video.dispatchEvent(new Event('canplay'));
  assert.equal(video.calls.filter((call) => call === 'play').length, 1);
  instance.emit(Hls.Events.ERROR, { fatal: false });
  assert.equal(failures, 0);
  instance.emit(Hls.Events.ERROR, { fatal: true });
  assert.equal(failures, 1);
  assert.equal(instance.destroyCalls, 1);
  assert.equal(instance.video, null);
  assert.deepEqual(video.calls.slice(-3), ['pause', 'remove:src', 'load']);
  dispose();
  assert.equal(instance.destroyCalls, 1);
});

test('unsupported browsers and failed module loading offer the original player', async () => {
  for (const loadHls of [() => Promise.resolve({ default: fakeHls(false).Hls }), () => Promise.reject(new Error('Network unavailable'))]) {
    const video = new TestVideo();
    let failures = 0;
    const dispose = startSourcePlayback(video, { src: '/film.m3u8', loadHls, onUnavailable: () => failures++ });
    await Promise.resolve();
    assert.equal(failures, 1);
    assert.equal(video.calls.includes('play'), false);
    dispose();
    assert.equal(failures, 1);
  }
});

test('an old playback rejection cannot change a remounted film', async () => {
  const video = new TestVideo();
  video.native = 'probably';
  let rejectOldPlay;
  video.play = () => new Promise((_resolve, reject) => { rejectOldPlay = reject; });
  const oldStates = [];
  const first = startSourcePlayback(video, { src: '/first.m3u8', preferNative: true, onStatus: (state) => oldStates.push(state) });
  first();
  video.play = () => Promise.resolve();
  const nextStates = [];
  const second = startSourcePlayback(video, { src: '/second.m3u8', preferNative: true, onStatus: (state) => nextStates.push(state) });
  rejectOldPlay(new Error('Cancelled by unmount'));
  await Promise.resolve();
  video.dispatchEvent(new Event('playing'));
  assert.deepEqual(oldStates, ['loading']);
  assert.deepEqual(nextStates, ['loading', 'playing']);
  assert.equal(video.src, '/second.m3u8');
  second();
});
