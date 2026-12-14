import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Color } from 'three'
import { cue } from '../src/dimes/production.js'

const fps = 60
const secondsPerBeat = 60 / 128

function controls(overrides = {}) {
  return {
    lights: true, closed: false, gentle: false, flashes: true, look: -1,
    rigStyle: -1, laserStyle: -1, visualStyle: -1,
    color: new Color(), secondary: new Color(), ...overrides,
  }
}

function sample(state, inspect) {
  for (let frame = 0; frame < 60 * fps; frame++) {
    const t = frame / fps
    cue(t, state)
    const p = state.production
    const values = [state.beat, state.energy, state.cueIndex, ...Object.values(p),
      ...state.color.toArray(), ...state.secondary.toArray()]
    assert.ok(values.every(Number.isFinite), 'Non-finite output at frame ' + frame)
    for (const level of [p.strobe, p.blackout, p.whiteout, p.mono, state.beat, state.energy]) {
      assert.ok(level >= 0 && level <= 1, 'Invalid envelope at frame ' + frame)
    }
    inspect(p, t)
  }
}

test('A minute of automatic playback uses every head, laser and video program and loops cleanly', () => {
  const state = controls()
  const seen = { rig: new Set(), laser: new Set(), visual: new Set() }
  cue(0, state)
  const start = { ...state.production }
  sample(state, p => {
    for (const [key, ids] of Object.entries(seen)) ids.add(p[key])
  })
  for (const [key, count] of [['rig', 6], ['laser', 6], ['visual', 12]]) {
    assert.deepEqual(seen[key], new Set(Array.from({ length: count }, (_, i) => i)))
  }
  cue(60, state)
  assert.deepEqual(state.production, start)
  assert.equal(state.energy, 1)
})

test('Blackouts, whiteouts and three-beat strobe runs reach full strength without overlapping', () => {
  const state = controls()
  const peaks = { blackout: [], whiteout: [], strobe: [] }
  let previous
  sample(state, (p, t) => {
    const active = Object.keys(peaks).filter(key => p[key] > 0)
    assert.ok(active.length <= 1)
    const hit = active.find(key => p[key] === 1)
    if (hit && hit !== previous) peaks[hit].push(t)
    previous = hit
    if (hit === 'blackout') assert.equal(state.energy, 0)
    if (hit === 'whiteout' || hit === 'strobe') {
      assert.equal(state.energy, 1)
      assert.equal(p.mono, 1)
      assert.equal(state.color.getHex(), 0xffffff)
      assert.equal(state.secondary.getHex(), 0xffffff)
    }
  })
  assert.equal(peaks.blackout.length, 7)
  assert.equal(peaks.whiteout.length, 5)
  assert.equal(peaks.strobe.length, 18)
  for (let i = 1; i < peaks.strobe.length; i++) {
    const gap = peaks.strobe[i] - peaks.strobe[i - 1]
    if (i % 3 === 0) assert.ok(gap > 2 * secondsPerBeat)
    else assert.ok(Math.abs(gap - secondsPerBeat) <= 1 / fps)
  }
})

test('Manual program and color selections hold through cue changes and release back to automatic', () => {
  const state = controls({ rigStyle: 5, laserStyle: 3, visualStyle: 9, look: 4 })
  sample(state, p => {
    assert.equal(p.rig, 5)
    assert.equal(p.laser, 3)
    assert.equal(p.visual, 9)
    assert.equal(state.cueIndex, 4)
    assert.equal(p.strobe + p.whiteout + p.blackout, 0)
  })
  state.look = 9
  cue(7.3, state) // During an automatic cut.
  assert.equal(state.production.whiteout, 1)
  assert.equal(state.energy, 1)
  state.look = 10
  cue(7.5, state) // During an automatic whiteout.
  assert.equal(state.production.blackout, 1)
  assert.equal(state.energy, 0)
  Object.assign(state, { look: -1, rigStyle: -1, laserStyle: -1, visualStyle: -1 })
  cue(7.5, state)
  const automatic = controls()
  cue(7.5, automatic)
  assert.deepEqual(state.production, automatic.production)
  assert.equal(state.energy, 1)
})

test('Gentle mode and disabled flashes both suppress automatic flash and blackout cues', () => {
  for (const options of [{ gentle: true }, { flashes: false }, { gentle: true, look: 9 }]) {
    sample(controls(options), p => assert.equal(p.whiteout + p.blackout + p.strobe, 0))
  }
})

test('Closing or switching off lights clears active effects, timing and both washes immediately', () => {
  for (const off of [{ closed: true }, { lights: false }]) {
    for (const t of [3.75, 7.3, 7.5]) {
      const state = controls()
      cue(t, state)
      const p = state.production
      assert.equal(p.strobe + p.whiteout + p.blackout, 1)
      Object.assign(state, off)
      cue(t, state)
      assert.ok(Object.values(state.production).every(v => v === 0))
      assert.equal(state.beat, 0)
      assert.equal(state.energy, 0)
      assert.equal(state.cueIndex, 0)
      assert.equal(state.color.getHex(), 0)
      assert.equal(state.secondary.getHex(), 0)
    }
  }
})
