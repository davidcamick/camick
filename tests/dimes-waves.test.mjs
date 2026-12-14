import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { BINS_PER_BEAT, loadClubWaves, makeWave } from '../src/dimes/waves.js'
import { setlist } from '../src/dimes/setlist.js'

function buffer(sampleRate, ...channels) {
  return { length:channels[0].length, numberOfChannels:channels.length,
    getChannelData:i=>channels[i], sampleRate }
}

// Offline regeneration uses the original, pre-fader stereo deck edits.
// The bank concatenates 76 beats per track, interleaved stereo float32 LE.
// Run node tests/dimes-waves.test.mjs --encode /path/to/pack.raw
if (process.argv[2]==='--encode') {
  const bank = readFileSync(process.argv[3])
  const length = 76 * 21000
  assert.equal(bank.byteLength, length * 8 * setlist.length)
  const envelopes = setlist.map((_,i)=>{
    const raw = bank.subarray(i*length*8,(i+1)*length*8)
    const l = new Float32Array(length), r = new Float32Array(length)
    for (let frame=0; frame<length; frame++) {
      l[frame] = raw.readFloatLE(frame*8)
      r[frame] = raw.readFloatLE(frame*8+4)
    }
    return makeWave(buffer(45500, l, r))
  })
  const rows = Buffer.concat(envelopes).toString('base64')
  const code = '// Generated from isolated deck edits by tests/dimes-waves.test.mjs\nexport default\n  '+JSON.stringify(rows)+'\n'
  writeFileSync(new URL('../src/dimes/waves-data.js',import.meta.url),code)
  process.exit(0)
}

test('Every club track has a unique 76-beat pre-fader waveform in set order',()=>{
  const waves = loadClubWaves()
  assert.equal(waves.length, setlist.length)
  assert.equal(BINS_PER_BEAT,64)
  for (let i=0; i<waves.length; i++) {
    const wave = waves[i]
    assert.equal(wave.length, 76*64*4)
    assert.ok(wave instanceof Uint8Array)
    const peaks = wave.filter((_,i)=>i%4===0)
    assert.equal(Math.max(...peaks),255)
    assert.ok(new Set(peaks).size>90)
    for (let j=0; j<i; j++) assert.notDeepEqual(waves[j],wave)
  }
})

test('Stereo peak bins align exactly at cue zero, last beat and final sample',()=>{
  const left=new Float32Array(76*21000), right=new Float32Array(left.length)
  left[8*21000-1]=.25
  right[8*21000]=-.5
  right[75*21000]=1
  left[left.length-1]=-.125
  const peaks=makeWave(buffer(45500,left,right)).filter((_,i)=>i%4===0)
  assert.deepEqual(Array.from(peaks.entries()).filter(([,v])=>v>0),
    [[511,64],[512,128],[75*64,255],[76*64-1,32]])
})

test('Bass, mid and high bands resolve tones without cancelling opposite stereo phases',()=>{
  for (const [i,f] of [55,800,8500].entries()) {
    const tone=Float32Array.from({length:48000},(_,t)=>.6*Math.sin(2*Math.PI*f*t/48000))
    const wave=makeWave(buffer(48000,tone,tone.map(x=>-x)))
    const level=[0,0,0]
    for(let j=0;j<wave.length;j+=4) for(let k=0;k<3;k++) level[k]+=wave[j+1+k]
    assert.equal(level.indexOf(Math.max(...level)),i)
  }
  assert.ok(makeWave(buffer(44100,new Float32Array(44100))).every(v=>!v))
})
