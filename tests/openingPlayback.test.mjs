import test from 'node:test';
import assert from 'node:assert/strict';
import { startOpeningPlayback } from '../src/cinema/openingPlayback.mjs';

class TestClock {
  time = 0;
  nextId = 0;
  jobs = new Map();
  performance = { now: () => this.time };
  setTimeout = (fn, delay) => this.add(fn, delay, false);
  setInterval = (fn, delay) => this.add(fn, delay, true);
  clearTimeout = (id) => this.jobs.delete(id);
  clearInterval = (id) => this.jobs.delete(id);
  add(fn, delay, repeat) {
    const id = ++this.nextId;
    this.jobs.set(id, { fn, delay, repeat, at: this.time + delay });
    return id;
  }
  tick(ms) {
    const target = this.time + ms;
    while (true) {
      const next = [...this.jobs.entries()].filter(([, job]) => job.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      const [id, job] = next;
      this.time = job.at;
      if (job.repeat) job.at += job.delay;
      else this.jobs.delete(id);
      job.fn();
    }
    this.time = target;
  }
}

class TestVideo extends EventTarget {
  currentTime = 0;
  readyState = 0;
  paused = true;
  error = null;
  play = () => Promise.resolve();
  pause = () => { this.paused = true; };
  start() {
    this.paused = false;
    this.readyState = 4;
    this.dispatchEvent(new Event('playing'));
  }
}

function setup(video = new TestVideo()) {
  const clock = new TestClock();
  const calls = [];
  const dispose = startOpeningPlayback(video, {
    onPlaying: () => calls.push('playing'),
    onEnded: () => calls.push('ended'),
    onUnavailable: () => calls.push('unavailable'),
  }, clock);
  return { video, clock, calls, dispose };
}

test('the film ends on its own media event, not a fixed animation duration', () => {
  const { video, clock, calls } = setup();
  video.start();
  for (let step = 0; step < 30; step++) {
    video.currentTime += .3;
    clock.tick(300);
  }
  assert.deepEqual(calls, ['playing']);
  video.dispatchEvent(new Event('ended'));
  video.dispatchEvent(new Event('ended'));
  clock.tick(10000);
  assert.deepEqual(calls, ['playing', 'ended']);
  assert.equal(clock.jobs.size, 0);
});

test('muted inline playback is set before autoplay is requested', () => {
  const video = new TestVideo();
  video.play = () => {
    assert.equal(video.muted, true);
    assert.equal(video.defaultMuted, true);
    assert.equal(video.playsInline, true);
    return Promise.resolve();
  };
  setup(video).dispose();
});

test('a media request that never becomes playable releases the opening', () => {
  const { clock, calls } = setup();
  clock.tick(2399);
  assert.deepEqual(calls, []);
  clock.tick(1);
  assert.deepEqual(calls, ['unavailable']);
  assert.equal(clock.jobs.size, 0);
});

test('temporary buffering can recover, but a stuck media clock releases the opening', () => {
  const { video, clock, calls } = setup();
  video.start();
  clock.tick(1800);
  video.currentTime = .3;
  clock.tick(300);
  assert.deepEqual(calls, ['playing']);
  clock.tick(2400);
  assert.deepEqual(calls, ['playing', 'unavailable']);
});

test('autoplay refusal and a media error complete only once', async () => {
  const video = new TestVideo();
  video.play = () => Promise.reject(new Error('Autoplay refused'));
  const { clock, calls } = setup(video);
  await Promise.resolve();
  video.dispatchEvent(new Event('error'));
  clock.tick(10000);
  assert.deepEqual(calls, ['unavailable']);
});

test('StrictMode cleanup ignores an old play rejection and removes timers and listeners', async () => {
  const video = new TestVideo();
  let rejectPlay;
  video.play = () => new Promise((_, reject) => { rejectPlay = reject; });
  const { clock, calls, dispose } = setup(video);
  dispose();
  rejectPlay(new Error('Playback interrupted by cleanup'));
  await Promise.resolve();
  video.start();
  video.dispatchEvent(new Event('error'));
  video.dispatchEvent(new Event('ended'));
  clock.tick(10000);
  assert.deepEqual(calls, []);
  assert.equal(clock.jobs.size, 0);
});

test('a second StrictMode setup can report an existing decode error or synchronous play failure', () => {
  for (const failure of ['decode', 'play']) {
    const video = new TestVideo();
    if (failure === 'decode') video.error = { code: 3 };
    else video.play = () => { throw new Error('Media unavailable'); };
    const first = setup(video);
    assert.deepEqual(first.calls, ['unavailable']);
    first.dispose();
    const second = setup(video);
    assert.deepEqual(second.calls, ['unavailable']);
    assert.equal(second.clock.jobs.size, 0);
    second.dispose();
  }
});
