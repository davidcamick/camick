import * as T from 'three'
import { stampMark } from './geometry.js'
import { textureCanvas, mobileGraphics } from '../world/textureCanvas.js'
import { BINS_PER_BEAT } from './waveFormat.js'

// The laptop and all four LCDs share one texture upload. Decks 2 and 3
// always occupy the same lanes when master changes from left to right.
const laptop = [0,0,1024,608]
const decks = [[0,608,512,304],[512,608,512,304],[0,912,512,304],[512,912,512,304]]
const palettes = [
  ['#4cdeff','#0c4575','#127af1','#17c9ff','#c0ffff'],
  ['#ffab5e','#781e2f','#e93845','#ff9030','#ffefb8'],
]
const white = '#eef5ff', grey = '#9cacbf', dark = '#080e17', green = '#72f7b4'
const mono = 'monospace'
const pad = n => String(n).padStart(2,'0')
const clamp = a => Math.min(1,Math.max(0,a))
const fmt = (beats,bpm) => {
  const hundredths = Math.round(Math.abs(beats)*6000/bpm)
  return (beats<0?'+':'−')+pad(Math.floor(hundredths/6000))+':'+pad(Math.floor(hundredths/100)%60)+'.'+pad(hundredths%100)
}
function canvas(w,h) {
  const c = document.createElement('canvas')
  c.width=w
  c.height=h
  return c
}

// Each strip is a raster of actual stereo peak, bass, mid and high bands.
// Pool adjacent bins by their maxima to keep narrow percussion transients.
// The overview condenses the same input instead of sampling every nth bin.
function raster(wave, palette, width, height) {
  const strip=canvas(width,height)
  const ctx=strip.getContext('2d')
  // One image write per strip instead of thousands of tiny canvas calls.
  const image=ctx.createImageData(width,height)
  const bytes=image.data
  const colors=palette.map(css=>[1,3,5].map(i=>parseInt(css.slice(i,i+2),16)))
  const stride=wave.length/4/width
  const center=height/2
  for(let x=0;x<width;x++) {
    let peak=0,low=0,mid=0,high=0
    const end=Math.floor((x+1)*stride)*4
    for(let k=Math.floor(x*stride)*4;k<end;k+=4) {
      peak=Math.max(peak,wave[k])
      low=Math.max(low,wave[k+1])
      mid=Math.max(mid,wave[k+2])
      high=Math.max(high,wave[k+3])
    }
    if (!peak) continue
    const extent=center*Math.pow(peak/255,.79)
    const bands=low+mid+high+1
    const base=extent*(.95-.32*low/bands)
    const body=base*(.95-.48*mid/bands)
    const top=body*(.1+1.3*high/bands)
    let k=((center-1)*width+x)*4, j=k+width*4
    for (let u=0;u<extent;u++) {
      const tint=colors[u<top?4:u<body?3:u<base?2:1]
      bytes[k]=bytes[j]=tint[0]
      bytes[k+1]=bytes[j+1]=tint[1]
      bytes[k+2]=bytes[j+2]=tint[2]
      bytes[k+3]=bytes[j+3]=255
      k-=4*width
      j+=4*width
    }
  }
  ctx.putImageData(image,0,0)
  return strip
}

export function createDisplays(marks) {
  const atlas=textureCanvas(1024,1216,.5,{alpha:false}), c=atlas.getContext('2d',{alpha:false})
  const texture=new T.CanvasTexture(atlas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  texture.name='DJ laptop and CDJ displays'
  const cache=new WeakMap(), bins=mobileGraphics?BINS_PER_BEAT/2:BINS_PER_BEAT
  const strip=(track,palette,wide)=>{
    const wave=track.wave
    if (!wave?.length) return null
    let entry=cache.get(wave)
    if (!entry) cache.set(wave,entry=[])
    const slot=(wide?2:0)+(palette===palettes[1]?1:0)
    return entry[slot] ??= wide ? raster(wave,palette,76*bins,mobileGraphics?44:88) : raster(wave,palette,304,28)
  }
  const rect=(x,y,w,h,color)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function text(value,x,y,size,color=white,width=1024,weight=600,font='Arial, sans-serif') {
    c.fillStyle=color
    c.font=weight+' '+size+'px '+font
    c.fillText(String(value),x,y,width)
  }
  function meter(x,y,w,level) {
    for(let j=0;j<16;j++) {
      const col=j>=15?'#ff5156':j>=12?'#ffcb5f':green
      rect(x+j*w/16,y,w/16-2,9,j<level*16 ? col : '#303b49')
    }
  }
  // Eight beats of lead-in and four of post-roll are included in each edit.
  // Both wave views share the same sample mapping, including reverse seeks.
  function overview(track,palette,position,x,y,w,h) {
    const small=strip(track,palette,false)
    rect(x,y,w,h,'#040911')
    if (small) c.drawImage(small,x,y,w,h)
    const px=x+w*clamp((8+position)/76)
    rect(x,y,px-x,h,'#0007')
    rect(px-1,y,2,h,white)
    for(const b of [0,56,64]) rect(x+(b+8)/76*w,y,2,h,b ? '#fad36f' : '#68ffc5')
  }
  function wave(track,palette,position,x,y,w,h,beats) {
    const stripImage=strip(track,palette,true)
    const px=w/beats, center=w/2, mid=h/2
    c.save()
    c.translate(x,y)
    c.beginPath()
    c.rect(0,0,w,h)
    c.clip()
    rect(0,0,w,h,'#030812')
    const first=Math.floor(position-beats/2)
    for(let b=first; b<=first+beats+1; b++) {
      const u=Math.round(center+(b-position)*px)
      if (!(b%4)) rect(u,0,px*4,h,b%8 ? '#161e2c':'#0e1520')
      rect(u,0,b%4 ? 1:2,h,b%4 ? '#39455a':'#788ca0')
      rect(u+px/2,mid-3,1,6,'#637989')
    }
    rect(0,mid,w,1,'#728193')
    if (stripImage) {
      const start=(8+position-beats/2)*bins
      c.drawImage(stripImage,start,0,beats*bins,stripImage.height,0,0,w,h)
    }
    rect(0,0,center,h,'#03091161')
    for(let b=first; b<=first+beats+1; b++) {
      const u=Math.round(center+(b-position)*px)
      if (b===0 || b===56 || b===64) {
        const col=b===0?green:'#ffbd52'
        rect(u-1,0,2,h,col)
        if (u>=0 && u<=w) {
          const at=u<=w-43 && (u<center-52 || u>=center) ? u : u-43
          rect(at,0,43,16,col)
          text(b===0?'CUE':b===56?'MIX':'OUT',at+5,13,13,dark)
        }
      } else if (!(b%4) && b>0 && b<68 && (u<center-25 || u>center+6)) {
        text(1+b/4,u+4,14,14,grey)
      }
    }
    rect(center-2,0,4,h,'#05070b')
    rect(center-1,0,2,h,white)
    c.fillStyle=white
    c.beginPath()
    c.moveTo(center-8,0); c.lineTo(center+8,0); c.lineTo(center,10)
    c.fill()
    c.restore()
  }
  function channel(p,i) {
    const d=p.players[i], track=p.tracks[d.index]
    const palette=palettes[i<2?0:1], color=palette[0]
    const rate=100*(p.bpm/track.bpm-1)
    const pitch=Number.isFinite(rate) ? (rate>=0?'+':'')+rate.toFixed(1)+'%' : ''
    const work=i===p.active && (p.style==='Beat roll' && p.beat>=62 ? 'ROLL'
      : p.style==='Vinyl brake' && p.beat>=63 ? 'BRAKE' : 'MASTER')
    const status=d.touch>.1?'VINYL':work || (d.playing?'PLAY':d.cue?'CUE':'READY')
    const block=d.touch>.1?'#ff5275':i===p.active?green:color
    return {d,track,palette,color,pitch,status,block}
  }
  function display(p,i) {
    const {d,track,palette,color,pitch,status,block}=channel(p,i)
    const beat=Math.floor(d.position)
    rect(0,0,512,304,dark)
    rect(0,0,512,34,'#182531')
    rect(0,0,46,34,color)
    text(pad(i+1),9,26,23,dark)
    text('LINK',57,24,17,green)
    rect(114,5,85,24,block)
    text(status,120,23,16,dark,73)
    for(let j=0;j<4;j++) rect(216+j*25,11,21,13,(beat+8)%4===j ? color : '#455366')
    text('BEAT SYNC',390,24,17,white)
    text(track.name,10,66,28,white,488,700)
    text(track.artist,10,90,19,grey,484)
    rect(0,99,512,4,color)
    wave(track,palette,d.position,0,103,512,98,4)
    overview(track,palette,d.position,8,207,496,30)
    text('REMAIN',9,259,14,grey)
    text(fmt(64-d.position,p.bpm),7,296,32,white,208,700,mono)
    text('TEMPO',234,259,14,grey)
    text(pitch,232,294,26,color,106,700,mono)
    text('BPM',366,259,14,grey)
    text(p.bpm.toFixed(2),365,296,34,white,142,700,mono)
    meter(87,249,124,d.vu)
  }
  function computer(p) {
    rect(0,0,1024,608,dark)
    rect(0,0,1024,42,'#18232f')
    if (marks?.word?.image) stampMark(c,marks.word,93,20,155,29)
    else text('TWO DIMES',14,29,23)
    text('PERFORMANCE',198,28,17)
    rect(181,38,174,3,palettes[0][0])
    for(let i=0;i<4;i++)rect(379+i*25,15,20,12,i===Math.floor(p.beat)%4?white:'#3c4d61')
    text(p.bpm.toFixed(2)+' BPM',509,29,21,white,140,700,mono)
    text(p.transition && p.style ? p.style.toUpperCase() : 'QUANTIZE',686,28,17,p.transition?'#ffcd79':grey,165)
    meter(863,9,150,p.players[1].vu)
    meter(863,23,150,p.players[2].vu)
    for(let i=1;i<=2;i++) {
      const {d,track,palette,color,status,block}=channel(p,i)
      const x=512*(i-1)
      rect(x,44,510,68,'#101924')
      rect(x+5,49,44,57,palette[1])
      text(pad(i+1),x+11,87,26,color)
      text(track.name,x+58,72,23,white,272,700)
      text(track.artist,x+58,98,18,grey,272)
      text(fmt(64-d.position,p.bpm),x+343,73,25,color,160,700,mono)
      text(status,x+344,98,15,block,76)
      text('SYNC',x+433,98,15,grey)
      wave(track,palette,d.position,0,114+(i-1)*80,1024,78,8)
      overview(track,palette,d.position,x+6,276,498,30)
    }
    rect(0,310,1024,30,'#1a2532')
    for(const [x,title] of [[13,'#'],[66,'TRACK TITLE'],[414,'ARTIST'],[696,'WAVEFORM'],[944,'BPM']])
      text(title,x,331,15,grey)
    const start=Math.max(0,Math.min(p.tracks.length-9,p.players[p.active].index-4))
    for(let j=0;j<9 && j+start<p.tracks.length;j++) {
      const id=j+start, track=p.tracks[id], y=341+j*29.5
      const active=p.players[p.active].index===id
      const next=(p.next ?? p.players[p.incoming].index)===id
      const palette=palettes[(active?p.active:p.incoming)<2?0:1]
      rect(0,y,1024,29,active ? palette[1] : next ? '#253142' : j%2?'#131c29':'#0e151f')
      if (active || next) rect(0,y,6,29,palette[0])
      text(pad(id+1),14,y+21,18,active||next?palette[0]:grey,42,500,mono)
      text(track.name,66,y+21,18,white,332,active?700:500)
      text(track.artist,414,y+21,17,active?white:grey,264,500)
      const stripImage=strip(track,active||next?palette:palettes[0],false)
      if (stripImage) c.drawImage(stripImage,696,y+3,220,24)
      text(Number.isFinite(track.bpm)?track.bpm.toFixed(1):'—',944,y+21,18,white,72,500,mono)
    }
  }

  // A cold boot or a missing audio device never displays a fictitious mix.
  let idle=true,last=-Infinity
  function standby() {
    for(const [x,y,w,h] of [laptop,...decks]) {
      rect(x,y,w,h,dark)
      if (marks?.word?.image) stampMark(c,marks.word,x+w/2,y+h*.46,w*.55,h*.24)
      text('STANDBY',x+w*.424,y+h*.68,w*.031,grey)
    }
    texture.needsUpdate=true
  }
  standby()
  function update(t,dt,state) {
    if (state?.closed) {last=-Infinity; return}
    const camera=state?.camera?.position
    const range=camera ? Math.hypot(camera.x,camera.y-2.4,camera.z+12.68) : 0
    if (range>5 || (camera && camera.z> -12.2)) {last=-Infinity; return}
    const p=state?.performance
    if (!p?.tracks?.length || !(p.bpm>0) || p.players?.length!==4 ||
      !p.players[p.active] || !p.players[p.incoming] || p.players.some(d=>!p.tracks[d?.index])) {
      if (!idle) standby()
      idle=true
      return
    }
    const rate=range<1.9?30:range<3.25?18:8
    if (!idle && t>=last && t-last<1/rate-.0001) return
    last=t
    idle=false
    computer(p)
    for (let i=0;i<4;i++) {
      c.save()
      c.translate(decks[i][0],decks[i][1])
      display(p,i)
      c.restore()
    }
    texture.needsUpdate=true
  }
  return { texture, laptop, decks, update }
}
