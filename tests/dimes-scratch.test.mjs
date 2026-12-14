import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DJ_BEAT as B } from '../src/dimes/decks.js'
import { scratchPosition, shouldScratch, scheduleScratch } from '../src/dimes/scratch.js'

function buffer(channels,length,sampleRate) {
  const data = Array.from({length:channels},()=>new Float32Array(length))
  return {
    length,sampleRate,numberOfChannels:channels,
    getChannelData:i=>data[i],
    copyFromChannel:(out,i,at)=>out.set(data[i].subarray(at,at+out.length)),
  }
}
const ctx = {
  currentTime:0,
  createBuffer:buffer,
  createBufferSource:()=>({
    connect(output){this.output=output},
    start(at){this.at=at},
  }),
}
const rate=26000, beat=Math.round(rate*B), drop=64*B
const begin=drop-16*B
function fixture(hz) {
  const input=buffer(2,14*beat,rate)
  // This cue is inside a shared pack. Only the incoming track's first
  // pre-roll beat has valid audio. Adjacent samples catch out-of-range reads.
  for(let ch=0;ch<2;ch++){
    const samples=input.getChannelData(ch)
    samples.fill(NaN)
    for(let i=0;i<beat;i++)
      samples[3*beat+i]=(ch ? -.5 : 1)*Math.sin(2*Math.PI*hz*i/rate)
  }
  return {move:2,level:.8,cue:11*B,buffer:input}
}

test('Record hand makes two bounded pushes and parks before the pickup',()=>{
  assert.deepEqual([0,1,2,3,4,5].filter(move=>shouldScratch({move})),[1,2,5])
  for(const t of [-60,-16,-15,-14,-8,0,1]) assert.equal(scratchPosition(t),-8)
  let peaks=0, prev=0
  for(let i=0;i<=2000;i++){
    const t=-16+i/1000
    const position=scratchPosition(t)
    assert.ok(position>=-8 && position<=-7.3)
    const velocity=(scratchPosition(t+.001)-position)*1000
    assert.ok(Math.abs(velocity)<2)
    if(velocity<0 && prev>0) peaks++
    prev=velocity
  }
  assert.equal(peaks,2)
})

test('Teaser isolates the correct slot, preserves stereo, rejects bass and releases at beat 50',()=>{
  const track=fixture(1300), output={}
  const voice=scheduleScratch(ctx,output,track,drop)
  assert.equal(voice.output,output)
  assert.equal(voice.at,begin)
  assert.ok(Math.abs(voice.buffer.length-2*beat)<=1)
  const left=voice.buffer.getChannelData(0), right=voice.buffer.getChannelData(1)
  let energy=0,peak=0
  for(let i=0;i<left.length;i++){
    assert.ok(Number.isFinite(left[i]))
    assert.ok(Math.abs(left[i]+2*right[i])<1e-6)
    peak=Math.max(peak,Math.abs(left[i]))
    energy+=left[i]*left[i]
  }
  assert.ok(peak>.1 && peak<.34)
  assert.ok(Math.abs(left[0])+Math.abs(left.at(-1))<1e-7)
  const bass=scheduleScratch(ctx,output,fixture(40),drop).buffer.getChannelData(0)
  assert.ok(bass.reduce((sum,x)=>sum+x*x,0)<energy*.1)
})

test('Late wake-ups play the remaining gesture once without touching an expired cue',()=>{
  const track=fixture(900)
  const late=scheduleScratch(ctx,{},track,drop,begin+B)
  assert.equal(late.at,begin+B)
  assert.ok(Math.abs(late.buffer.length-beat)<=1)
  const full=scheduleScratch(ctx,{},track,drop).buffer.getChannelData(0)
  const second=late.buffer.getChannelData(0)
  for(let i=200;i<second.length-200;i++) assert.ok(Math.abs(full[i+beat]-second[i])<1e-5)
  assert.equal(scheduleScratch(ctx,{},track,drop,drop-14*B),null)
  assert.equal(scheduleScratch(ctx,{},{...track,move:0},drop),null)
  assert.equal(scheduleScratch(ctx,{},{...track,buffer:{}},drop),null)
  assert.equal(scheduleScratch(ctx,{},{...track,cue:0},drop),null)
})
