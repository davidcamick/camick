import { phrases } from './cues.js'
import { Color, MathUtils } from 'three'

// One bar per row, on the same 128 BPM / 32 bar clock as the audio engine.
// Wash on beats 1 and 3, head program, scanner program, video, intensity.
// Palette 8 belongs to the all-white banks. Angles, scanner motion
// and video time continue through consecutive bars using the same program.
const score = [
  [0,0, 0,0, 0,1.05], [1,5, 1,1, 1,1.12], [8,8, 3,2, 2,1.24], [2,4, 2,3, 3,1.21],
  [4,1, 4,4, 4,1.31], [5,2, 4,5, 5,1.13], [3,7, 5,1, 6,1.17], [8,8, 3,3, 9,1.30],
  [0,5, 0,0, 0,1.38], [1,4, 2,2, 7,1.28], [2,6, 1,5, 8,1.19], [8,8, 5,4, 3,1.29],
  [5,3, 3,3, 9,1.26], [7,0, 4,1, 1,1.15], [8,8, 2,2, 2,1.33], [6,4, 1,0, 5,1.13],
  [1,1, 5,5, 6,.76],  [4,6, 5,5, 6,.70],  [2,1, 1,3, 4,.82],  [5,0, 0,1, 4,.91],
  [8,8, 2,2, 0,1.08], [3,3, 3,4, 9,.83],  [6,1, 4,5, 2,.85],  [4,2, 5,0, 7,1.04],
  [7,5, 3,2, 3,1.16], [0,4, 1,3, 1,1.20], [8,8, 0,4, 8,1.24], [1,5, 2,5, 5,1.31],
  [2,4, 4,1, 7,1.30], [7,3, 3,3, 9,1.36], [8,8, 5,0, 2,1.40], [0,1, 1,4, 0,1.40],
]
const colors = [
  [0xff1027,0x779dff], [0x265bff,0xff264b], [0x9d32ff,0x2ecbff], [0xff4a0b,0xffdc88],
  [0x006fed,0x08fadd], [0xff0b47,0xd537ff], [0x264bff,0xffd699], [0xee0116,0xff502c],
  [0xeaf3ff,0xffffff],
].map(pair => pair.map(hex => new Color(hex)))
const white = new Color(1,1,1)
const { smoothstep } = MathUtils
const strobes = new Set([2,7,11,14,26,30])
const cuts = new Set([3,7,11,15,23,27,31])
const hits = new Set([4,12,20,24,28])
// Mid-bar inserts keep longer looks legible. During a lift we punch a
// sequence of individual beats into the wall instead of flashing the room.
const inserts=[-1,10,-1,7, 11,-1,1,8, -1,11,9,-1, 2,10,-1,3,
  -1,1,11,-1, 0,7,-1,5, 8,11,10,-1, 6,-1,3,10]
const chase=[5,11,9,1,8,10,2,7]
const neutral = {build:0,impact:0,lasers:0,rig:0,rigBeat:0,laser:0,visual:0,visualBeat:0,mono:0,strobe:0,whiteout:0,blackout:0,drive:0}
function choice(override, fallback, count) {
  return Number.isInteger(override) && override >= 0 && override < count ? override : fallback
}

// Derive every channel directly from the transport. Skipped frames, a paused
// tab or muted audio therefore cannot leave a blinder or blackout latched on.
export function cue(t, state) {
  const show = state.production ??= {...neutral}
  if (!state.lights || state.closed) {
    Object.assign(show,neutral)
    state.color.set(0)
    state.secondary.set(0)
    state.energy = state.beat = state.cueIndex = 0
    return
  }
  const gentle = !!state.gentle
  const beat = Math.max(t,0)*128/60
  const bar = Math.floor(beat/4)%32, local = beat%4, tick = beat%1
  const row = score[bar], previous = score[(bar+31)%32], next = score[(bar+1)%32]
  const countdown=phrases(show,state.performance,beat)
  if(gentle){show.build=show.impact=0;show.lasers=.56}
  if(state.laserStyle>=0)show.lasers=1
  const fixed = choice(state.look, -1, 9)
  const automatic = fixed < 0 && state.look!==9 && state.look!==10
  const accents = automatic && !gentle && state.flashes !== false
  // Bright banks fire once per beat in short runs. Leave the last beat
  // of each run dark and leave space for each full-room white accent.
  const burst = accents && strobes.has(bar) && local<3
  show.strobe = burst ? 1-smoothstep(tick,.115,.31) : 0
  show.blackout = accents && cuts.has(bar) ? smoothstep(local,2.95,3.21) : 0
  show.whiteout = accents && hits.has(bar) ? 1-smoothstep(local,.22,.92) : 0
  // WESTWORLD has a four-beat pickup past the mix boundary. Let the
  // lights breathe through it and hold the blinder until its first kick.
  if(accents && state.performance?.slot===4 && state.performance.beat<5) {
    const offset=state.performance.beat-4
    show.whiteout=offset<0 ? 0 : 1-smoothstep(offset,.22,.92)
  }
  if (state.look===9 && !gentle) show.whiteout=1
  if (state.look===10) show.blackout=1

  const slowBeat = beat*.25
  const slow = score[Math.floor(slowBeat/4)%32]
  const wash = fixed>=0 ? fixed : gentle ? slow[0] : row[local<2 ? 0 : 1]
  const after = fixed>=0 ? fixed : gentle ? score[(Math.floor(slowBeat/4)+1)%32][0] : local<2 ? row[1] : next[0]
  const blend = gentle ? smoothstep(slowBeat%4,1.1,4) : smoothstep(local%2,1.65,2)
  show.mono = (wash===8 ? 1-blend : 0) + (after===8 ? blend : 0)
  show.mono = Math.max(show.mono,show.whiteout,show.strobe)
  const flash = Math.max(show.whiteout,show.strobe)
  state.color.copy(colors[wash][0]).lerp(colors[after][0],blend).lerp(white,flash)
  state.secondary.copy(colors[wash][1]).lerp(colors[after][1],blend).lerp(white,flash)
  state.cueIndex = wash
  state.beat = gentle ? .17 : Math.exp(-tick*6)
  show.rig = choice(state.rigStyle,gentle ? slow[2] : row[2],6)
  show.laser = choice(state.laserStyle,gentle ? slow[3] : row[3],6)
  const insert=local>=2 && inserts[bar]>=0
  let visual=insert?inserts[bar]:row[4]
  const punch=countdown<=4 && show.build>0
  if(punch)visual=chase[(Math.floor(beat+1e-7)+(state.performance?.slot??0))%chase.length]
  show.visual=choice(state.visualStyle,gentle?slow[4]:visual,12)
  show.rigBeat = gentle ? slowBeat : state.rigStyle>=0 ? beat : local+(previous[2]===row[2]?4:0)
  const vjTime=insert ? local-2 : local+(previous[4]===row[4]?4:0)
  show.visualBeat=gentle ? (state.visualStyle>=0 ? slowBeat : slowBeat%4) :
    state.visualStyle>=0 ? beat*1.18 :
    (punch?tick:vjTime)*1.18+show.build**3*2.5
  show.drive = gentle ? .74 : row[5]+.24*show.build+.26*show.impact
  const level = gentle ? .66 : burst ? .27+.73*show.strobe : Math.min(1,.85*row[5]+.14*state.beat)
  const pullback=automatic ? .17*show.build+.26*smoothstep(show.build,.87,1) : 0
  state.energy=(1-show.blackout)*Math.max(level*(1-pullback),flash,show.impact)
}
