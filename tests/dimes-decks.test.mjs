import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setlist } from '../src/dimes/setlist.js'
import { createDecks, DJ_BEAT as B, DJ_DURATION as D } from '../src/dimes/decks.js'

const near = (a,b) => assert.ok(Math.abs(a-b)<1e-7, a+' vs '+b)
const list = Array.from({length:9},(_,i) => ({buffer:{id:i},cue:8*B,level:.8}))

// Capture scheduling and routing without opening an audio device.
function studio() {
  const sources=[], nodes=[]
  function param(value) {
    const events=[]
    const schedule=(v,t)=>{
      assert.ok(Number.isFinite(v) && Number.isFinite(t) && t>=0)
      assert.ok(!events.length || t>=events.at(-1)[1])
      events.push([v,t])
    }
    return {value,events,setValueAtTime:schedule,linearRampToValueAtTime:schedule,
      cancelScheduledValues(time){while(events.length && events.at(-1)[1]>=time) events.pop()}}
  }
  function node(fields) {
    const n={...fields,to:[],connect(target){this.to.push(target)},disconnect(){this.to=[]}}
    nodes.push(n)
    return n
  }
  const ctx = {
    currentTime:0,sampleRate:48000,
    createGain:()=>node({gain:param(1)}),
    createBiquadFilter:()=>node({frequency:param(350),Q:param(1)}),
    createDelay:()=>node({delayTime:param(0)}),
    createStereoPanner:()=>node({pan:param(0)}),
    createBufferSource(){
      const source=node({
        playbackRate:param(1),
        start(time,offset){ this.at=time; this.offset=offset },
        stop(time){ this.end=time },
      })
      sources.push(source)
      return source
    },
  }
  const output={}
  const decks=createDecks(ctx,output)
  return {decks,ctx,nodes,sources,output}
}

test('Each incoming deck reaches its cue on the 16-bar downbeat, including the wrap',()=>{
  const {decks,ctx,sources,nodes}=studio()
  const t=3.15
  assert.equal(decks.status(),null)
  decks.start(list,t)
  near(sources[0].at,t)
  near(sources[0].offset,list[0].cue)
  const styles=new Set()
  for(let i=0;i<19;i++){
    const drop=t+i*D
    ctx.currentTime=drop
    decks.fill()
    const status=decks.status()
    assert.equal(status.index,i%9)
    assert.equal(status.next,(i+1)%9)
    near(status.elapsed,0)
    near(status.duration,64*60/130)
    assert.equal(status.transition,false)
    assert.equal(decks.status(drop+56*B).transition,true)
    const incoming=sources.filter(s=>Math.abs(s.at-(drop+D-8*B))<1e-6)
    assert.equal(incoming.length,1)
    assert.equal(incoming[0].buffer.id,status.next)
    near(incoming[0].offset,0)
    styles.add(status.style)
  }
  assert.equal(styles.size,6)
  assert.ok(nodes.some(n=>n.pan?.value<0) && nodes.some(n=>n.pan?.value>0))
  assert.ok(nodes.some(n=>n.playbackRate?.events.some(([v])=>v<.2)))
  assert.ok(sources.some(s=>Math.abs(s.offset-70*B)<1e-6))
  assert.ok(nodes.some(n=>n.delayTime && Math.abs(n.delayTime.value-.75*B)<1e-6))
})

test('Seeking forward resumes both sides of a handoff without replaying missed tracks',()=>{
  const {decks,ctx,sources,nodes,output}=studio()
  decks.start(list,0)
  const old=nodes.filter(n=>n.to.includes(output))
  const count=sources.length
  ctx.currentTime=101*D+61*B
  decks.fill()
  assert.ok(old.every(n=>n.to.length===0))
  const active=sources.slice(count).filter(s=>s.at===ctx.currentTime)
  assert.equal(active.length,2)
  near(active[0].offset,69*B)
  near(active[1].offset,5*B)
  assert.equal(decks.status().index,101%9)
  const before=sources.length
  decks.fill()
  assert.equal(sources.length,before)
})

test('Restart releases every queued voice and supports offsets, single tracks and silence',()=>{
  const {decks,ctx,sources}=studio()
  decks.start(list,0,2)
  const old=sources.slice()
  ctx.currentTime=2.25
  decks.start(list,2.31,-1)
  assert.equal(decks.status().index,8)
  assert.equal(decks.status().next,0)
  for(const s of old) near(s.end,2.319)
  decks.start(list.slice(0,1))
  assert.equal(decks.status(108).index,0)
  assert.equal(decks.status(108).next,0)
  decks.start([])
  assert.equal(decks.status(),null)
  decks.stop()
  decks.fill()
  assert.equal(decks.status(),null)
})


test('Shuffled club edits keep their own cue points, transitions and wrap',()=>{
  const {decks,ctx,sources}=studio()
  const pack={duration:9*76*B}
  const club=[7,4,3,1,6,0,2,8,5].map(slot=>({...setlist[slot],slot,buffer:pack,cue:(slot*76+8)*B}))
  decks.start(club,1,8)
  assert.equal(sources[0].buffer,pack)
  near(sources[0].offset,club[8].cue)
  const end=decks.status(1+D-B)
  assert.equal(end.style,'Vinyl brake')
  assert.equal(end.index,8)
  assert.equal(end.next,0)
  assert.equal(end.transition,true)
  assert.equal(decks.status(1+D).index,0)
  assert.equal(new Set(club.map((_,i)=>decks.status(1+i*D).style)).size,6)
  near(sources[1].offset,club[0].cue-8*B)
  ctx.currentTime=1+D
  const count=sources.length
  decks.start(club,ctx.currentTime+B,3)
  near(sources[0].end,1+D+B+.009)
  near(sources[count].offset,club[3].cue)
  const old=decks.audible(ctx.currentTime+B*.5)
  assert.equal(old.index,0)
  near(old.beat,.5)
  assert.equal(decks.audible(1+D+B).index,3)
  decks.stop(1+D+2*B)
  assert.equal(decks.audible(),null)
})
