import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeTrack, prepareTrack } from '../src/dimes/highlight.js'

const ctx={
  createBuffer(numberOfChannels,length,sampleRate) {
    const channels=Array.from({length:numberOfChannels},()=>new Float32Array(length))
    return {numberOfChannels,length,sampleRate,duration:length/sampleRate,getChannelData:i=>channels[i]}
  },
}
function house(bpm,beats=190,rate=8000) {
  const beat=60/bpm
  const offset=1.193
  const buffer=ctx.createBuffer(2,Math.ceil((offset+beats*beat)*rate),rate)
  const left=buffer.getChannelData(0), right=buffer.getChannelData(1)
  for (let i=Math.ceil(offset*rate); i<left.length; ++i) {
    const t=i/rate-offset
    const n=Math.floor(t/beat)
    const active=n>=64 && n<128
    const kick=Math.sin(t%beat*2*Math.PI*66)*Math.exp(-(t%beat)*20)*(n%4 ? .52 : .7)
    const tone=Math.sin(t*2*Math.PI*440)*.22
    left[i]=(tone+kick)*(active ? 1 : .36)
    right[i]=left[i]*.6
  }
  return {buffer,drop:offset+64*beat}
}

test('Finds a dance hook on a downbeat after a silent lead, with and without tempo hints',()=>{
  for (const [bpm,hint] of [[135,undefined],[124,123.94],[127,127],[136,136.004]]) {
    const {buffer,drop}=house(bpm)
    const track=analyzeTrack(buffer,hint)
    assert.ok(Math.abs(track.bpm-bpm)<.04,JSON.stringify(track))
    assert.ok(Math.abs(track.cue-drop)<.023,JSON.stringify({track,drop}))
    assert.ok(track.cue>=8*60/track.bpm && track.cue+68*60/track.bpm<=buffer.duration)
    assert.ok(track.level>.75 && track.level<1.45)
  }
})

test('Deck is time-stretched to the requested grid with fixed pitch and coherent stereo',async()=>{
  for (const bpm of [124,130,136]) {
    const {buffer,drop}=house(bpm)
    const deck=await prepareTrack(ctx,buffer,bpm)
    assert.ok(Math.abs(deck.sourceCue-drop)<.023)
    assert.equal(deck.cue,8*60/130)
    assert.ok(deck.buffer.duration-deck.cue>=68*60/130)
    const l=deck.buffer.getChannelData(0), r=deck.buffer.getChannelData(1)
    let crossings=0, samples=0
    for(let i=0; i<l.length; ++i) {
      // Measure only the decay of each kick, where the 440 Hz tone dominates.
      if (i/8000%(60/130)>.20 && i/8000%(60/130)<.42) {
        if(l[i]>0 && l[i-1]<=0) crossings++
        samples++
      }
      assert.ok(Math.abs(l[i]*.6-r[i])<.000001)
    }
    const pitch=crossings*deck.buffer.sampleRate/samples
    assert.ok(Math.abs(pitch-440)<10,'Estimated pitch '+pitch)
  }
})

test('Loops shorter edits through a full phrase and refuses empty audio',async()=>{
  const {buffer}=house(132,18)
  const deck=await prepareTrack(ctx,buffer,132,128)
  for (let i=0; i<deck.buffer.length-8000; i+=8000) {
    const slice=deck.buffer.getChannelData(0).subarray(i,i+8000)
    assert.ok(slice.some(x=>Math.abs(x)>.05))
  }
  assert.throws(()=>analyzeTrack(ctx.createBuffer(1,9000,8000)),/audible/)
  assert.throws(()=>analyzeTrack(ctx.createBuffer(1,2000,8000)),/too short/)
})
