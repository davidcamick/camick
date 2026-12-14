import { prepareTrack } from './highlight.js'
import { setlist } from './setlist.js'
import { DJ_BPM } from './decks.js'
import { defaultHaze, defaultBloom } from './modes.js'

export const programs={
  look:['Crimson','Cobalt','Ultraviolet','Amber','Ice','Magenta','Blue hour','Redline','Black & white','Whiteout','Blackout'],
  rigStyle:['Prism','Canopy','Braid','Orbit','Sweep','Pinspots'],
  laserStyle:['Fans','Sheets','Tunnels','Crossfire','Waves','Curtains'],
  visualStyle:['Two Dimes','Hyperdrive','Waveform','Type roll','Liquid chrome','Grid flight','Stardust','Kaleidoscope','Equalizer','Iris','Afterburner','Sidechain']
}

export function boothSettings(s) {
  const c=s.clubControls??={}
  const defaults={
    haze:defaultHaze,bloom:defaultBloom,volume:.65,gentle:!!s.reduced,
    lights:true,crowd:true,slammed:true,closed:false,density:100,auto:true,
    look:-1,rigStyle:-1,laserStyle:-1,visualStyle:-1
  }
  for(const [key,value] of Object.entries(defaults)) c[key]??=value
  if(c.gentle&&c.look===9)c.look=-1
  return c
}

export function clock(seconds) {
  const t=Math.max(0,Math.floor(seconds))
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}

const norm=s=>s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'')

// Decode in sequence to avoid keeping several complete songs in memory on
// phones. Only a tempo-matched excerpt per file stays in the two-deck mixer.
export async function loadTracks(files,ctx,signal,progress) {
  const tracks=[]
  let failed=0
  for(const file of files) {
    if(signal.aborted)break
    progress(tracks.length+failed+1,files.length)
    try{
      const name=file.name.replace(/\.[^.]+$/,'')
      const match=setlist.find(t=>name.includes(t.id)||norm(name).includes(norm(t.name)))
      const decoded=await ctx.decodeAudioData(await file.arrayBuffer())
      if(signal.aborted)break
      const deck=await prepareTrack(ctx,decoded,match?.bpm,DJ_BPM)
      tracks.push({...deck,name:match?.name??name,artist:match?.artist??'Local audio'})
    }catch{failed++}
  }
  return {tracks,failed}
}
