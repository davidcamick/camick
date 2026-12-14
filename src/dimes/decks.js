import { scheduleScratch } from './scratch.js'
// All times are AudioContext seconds. Graphics, tab visibility and the
// cadence of fill() have no influence on the phase of either deck.
export const DJ_BPM = 130
export const DJ_BEAT = 60 / DJ_BPM
export const DJ_DURATION = 64 * DJ_BEAT
const B = DJ_BEAT, D = DJ_DURATION
const overlap = 8 * B

// Small EQ cuts between transitions. Both the mixer and the performer's
// control targets use these beat positions. Flat between gestures.
export const eqCuts = [[7.5,20],[8.3,43],[9.3,43],[10,20],
  [16,20],[17.6,48],[18.6,48],[20,20],
  [40,20],[41.7,36],[42.4,36],[44,20]]

// Automation points are [beats from the handoff, value]. The incoming deck
// teases the next hook over the previous track's final two bars. Keep one
// kick/sub in charge at a time and leave vocal space at each handoff.
export const moves = [
  {
    name: 'Bass swap',
    intro: [[-8,0],[-6,.23],[-4,.43],[-1,.55],[-.03,.78],[0,1]],
    bass: [[-8,1800],[-6,720],[-2,240],[-.16,131],[0,20]],
    out: [[-8,1],[-4,.94],[-1,.84],[-.02,.54],[.7,.19],[2,0]],
    low: [[-8,19500],[-4,6500],[-1,1600],[0,1270],[2,610]],
    high: [[-.4,20],[-.03,240],[2,520]],
  },
  {
    name: 'Echo throw',
    intro: [[-8,0],[-4,.16],[-2,.32],[-.93,.58],[-.06,.74],[0,1]],
    bass: [[-8,2200],[-2,520],[-1,210],[-.94,20]],
    out: [[-5,1],[-2,.94],[-1.05,.81],[-.98,0]],
    high: [[-2,20],[-1.08,190],[-1,490]],
    send: [[-2.08,0],[-2,.66],[-1.04,.72],[-1,0]],
    taps: [[1,.61,-.25],[1.75,.36,.44],[2.5,.21,-.58],[3.25,.12,.59]],
  },
  {
    name: 'Beat roll',
    intro: [[-8,0],[-4,.18],[-2,.35],[-.5,.53],[-.03,.7],[0,1]],
    bass: [[-8,1600],[-3,640],[-1,284],[-.12,150],[0,20]],
    out: [[-8,1],[-3,.94],[-2.035,.85],[-2,0]],
    // Slice the original kick, then tighten the gate from eighths to 32nds.
    roll: [[-2,.5],[-1.5,.5],[-1,.25],[-.75,.25],[-.5,.125],[-.375,.125],[-.25,.125]],
  },
  {
    name: 'Filter cut',
    intro: [[-8,0],[-5,.24],[-2,.34],[-.32,.46],[-.23,0],[-.012,0],[0,1]],
    bass: [[-8,2400],[-3,950],[-.25,360],[-.04,20]],
    out: [[-4,1],[-1,.93],[-.28,.72],[-.235,0]],
    high: [[-3,20],[-1,113],[-.5,420],[-.24,1930]],
  },
  {
    name: 'Dub delay',
    intro: [[-8,0],[-6,.18],[-4,.39],[-2,.65],[-.02,.82],[0,1]],
    bass: [[-8,1420],[-6,465],[-4.15,220],[-4,20]],
    out: [[-8,1],[-4,.84],[-2,.54],[-1,.28],[-.4,0]],
    high: [[-5,20],[-4.11,60],[-4.01,242],[-1,900]],
    send: [[-4.06,0],[-4,.6],[-3.35,.51],[-3.31,0],[-2.07,0],[-2,.68],[-1.54,.57],[-1.5,0]],
    taps: [[.75,.54,.4],[1.5,.38,-.64],[2.25,.22,.64],[3,.13,-.57],[3.75,.08,.32]],
  },
  {
    name: 'Vinyl brake',
    intro: [[-8,0],[-4,.15],[-2,.25],[-1,.47],[-.04,.76],[0,1]],
    bass: [[-8,1900],[-3,930],[-1,315],[-.23,80],[0,20]],
    out: [[-6,1],[-1,.87],[-.44,.72],[-.12,0]],
    high: [[-1,20],[-.67,192],[-.14,510]],
    rate: [[-1,1],[-.8,.91],[-.45,.46],[-.12,.065]],
  },
]

// On a late wake-up, seek into both the waveform and the automation curves.
// Avoid rescheduling a whole build or playing back a backlog of beat rolls.
function curve(param, origin, points, now) {
  let [beat,value] = points[0]
  let prev = origin + beat*B
  param.setValueAtTime(value, Math.max(now,prev))
  for (let i=1;i<points.length;i++) {
    const [b,v] = points[i], at = origin + b*B
    if (at > now) {
      if (prev < now) param.setValueAtTime(value+(v-value)*(now-prev)/(at-prev),now)
      param.linearRampToValueAtTime(v,at)
    } else param.setValueAtTime(v,now)
    prev = at
    value = v
  }
}

function schedule(ctx, output, track, drop, incoming, outgoing, now) {
  const end = drop+D
  const start = Math.max(now,drop-(incoming ? overlap : 0))
  const sources = []
  function gain(to, value=1) {
    const g = ctx.createGain()
    g.gain.value = value
    g.connect(to)
    return g
  }
  function filter(to,type,hz) {
    const f = ctx.createBiquadFilter()
    f.type = type
    f.Q.value = -.5
    f.frequency.value = hz
    f.connect(to)
    return f
  }
  const level = Number.isFinite(track.level) ? track.level : 1
  const master = gain(output,level)
  function play(to, begin, offset, until) {
    const source = ctx.createBufferSource()
    source.buffer = track.buffer
    source.connect(to)
    source.start(begin,Math.max(0,offset))
    source.stop(until)
    sources.push(source)
    return source
  }
  if (incoming) {
    const teaser=scheduleScratch(ctx,output,track,drop,now)
    if (teaser) sources.push(teaser)
  }
  const dry = gain(master)
  const low = filter(dry,'lowpass',Math.min(19500,ctx.sampleRate*.47))
  const high = filter(low,'highpass',20)
  const src = play(high,start,track.cue+start-drop,end+2.05*B)
  if (incoming) {
    curve(dry.gain,drop,incoming.intro,start)
    curve(high.frequency,drop,incoming.bass,start)
  } else {
    // Remove just the leading discontinuity, preserving the first downbeat.
    dry.gain.setValueAtTime(0,start)
    dry.gain.linearRampToValueAtTime(1,start+.002)
  }
  curve(high.frequency,drop,eqCuts,start)
  curve(dry.gain,end,outgoing.out,start)
  if (outgoing.high) curve(high.frequency,end,outgoing.high,start)
  if (outgoing.low) curve(low.frequency,end,outgoing.low.map(([b,hz]) =>
    [b,Math.min(hz,ctx.sampleRate*.47)]),start)
  if (outgoing.rate) curve(src.playbackRate,end,outgoing.rate,start)

  if (outgoing.roll) {
    for (const [beat,length] of outgoing.roll) {
      const at = end+beat*B
      if (at < now) continue
      const gate = gain(master,0)
      const size = length*B
      const peak = .45-.18*beat
      gate.gain.setValueAtTime(0,at)
      gate.gain.linearRampToValueAtTime(peak,at+.002)
      gate.gain.setValueAtTime(peak,at+size*.64)
      gate.gain.linearRampToValueAtTime(0,at+size*.94)
      // Get rid of the repeated sub as the subdivisions accelerate.
      play(filter(gate,'highpass',25+155*(beat+2)),at,track.cue+62*B,at+size)
    }
  }
  if (outgoing.taps) {
    // Finite, progressively darker stereo throws. No feedback graph survives
    // the handoff, and skipping a track can still kill its entire tail.
    const send = ctx.createGain()
    src.connect(filter(send,'highpass',360))
    curve(send.gain,end,outgoing.send,start)
    for (const [beats,amount,pan] of outgoing.taps) {
      const tap = ctx.createDelay(2)
      tap.delayTime.value = beats*B
      send.connect(tap)
      let destination = gain(master,amount)
      if (ctx.createStereoPanner) {
        const stereo = ctx.createStereoPanner()
        stereo.pan.value = pan
        stereo.connect(destination)
        destination = stereo
      }
      tap.connect(filter(destination,'lowpass',5900-1050*beats))
    }
  }
  return {
    expires:end+3*B,
    disconnect() { master.disconnect() },
    stop(at) {
      const muted = at+.009
      master.gain.setValueAtTime(level,at)
      master.gain.linearRampToValueAtTime(0,muted)
      for (const voice of sources) voice.stop(muted)
      // If the dry source has already ended, only finite taps remain. The
      // release envelope silences those too, and the graph has no cycles.
      src.onended = () => master.disconnect()
    },
  }
}

export function createDecks(ctx, output) {
  let tracks = [], origin = 0, first = 0, next = 0, revision = 0
  const scheduled = new Set()
  // Preserve the outgoing transport until a manual cut actually sounds.
  let previousClock=null, clock=null
  const ordinal = now => Math.max(0,Math.floor((now-origin)/D+1e-10))
  const index = n => (first+n)%tracks.length
  const move = n => moves[tracks[index(n)].move ?? (first+n)%moves.length]
  function fill(now=ctx.currentTime) {
    if (!tracks.length) return
    for (const deck of scheduled) {
      // In offline renders the scheduler can run ahead of the audio graph.
      if (deck.expires > Math.min(now,ctx.currentTime)) continue
      deck.disconnect()
      scheduled.delete(deck)
    }
    next = Math.max(next,ordinal(now))
    // Keep more than one handoff buffered even during rendering stalls.
    while (origin+next*D-overlap <= now+2*D) {
      const n = next++
      scheduled.add(schedule(ctx,output,tracks[index(n)],origin+n*D,
        n===0 ? null : move(n-1),move(n),now))
    }
  }
  function stop(at=ctx.currentTime) {
    const time = Math.max(ctx.currentTime,at)
    for (const deck of scheduled) deck.stop(time)
    scheduled.clear()
    previousClock=clock=null
    tracks = []
  }
  function start(list,at=ctx.currentTime,firstIndex=0) {
    const old=ctx.currentTime<origin ? previousClock : clock
    stop(at)
    if (!list.length) return
    tracks = list.slice()
    first = ((Math.trunc(firstIndex)%tracks.length)+tracks.length)%tracks.length
    revision++
    origin = at
    previousClock=at>ctx.currentTime ? old : null
    clock=transport(tracks,first,origin,revision)
    next = 0
    fill(ctx.currentTime)
  }
  function status(now=ctx.currentTime) {
    return clock?.(now) ?? null
  }
  function audible(now=ctx.currentTime) {
    if (now<origin) return previousClock?.(now) ?? null
    previousClock=null
    return status(now)
  }
  return { start, stop, fill, status, audible }
}

function transport(tracks,first,origin,revision) {
  const index = n => (first+n)%tracks.length
  const move = n => moves[tracks[index(n)].move ?? (first+n)%moves.length]
  return now => {
    const n = Math.max(0,Math.floor((now-origin)/D+1e-10))
    const elapsed = Math.max(0,now-(origin+n*D))
    return {
      index:index(n), next:index(n+1), elapsed, duration:D,
      beat:elapsed/B, serial:n, revision, tracks, started:now>=origin,
      move:move(n), previousMove:n>0 ? move(n-1) : null,
      transition:elapsed>=D-overlap-1e-9, style:move(n).name,
    }
  }
}
