import React, { useEffect, useState } from 'react'
import { scriptPath, scriptViewBox, crimson } from './venues/alabamaMark.js'
import { gameState } from './venues/drive.mjs'

export default function Broadcast({state}){
  const [play,setPlay]=useState(()=>gameState(state.venueTime))
  useEffect(()=>{
    const id=setInterval(()=>{
      const next=gameState(state.venueTime)
      setPlay(last=>last.clock===next.clock&&last.down===next.down&&last.play===next.play?last:next)
    },140)
    return ()=>clearInterval(id)
  },[state])
  return <div className="game-clock mono" aria-label="Simulated game">
    <span style={{background:crimson}}><svg className="tide-mark" aria-label="Alabama" role="img" viewBox={scriptViewBox}>
      <path d={scriptPath} fill="currentColor"/></svg><b>{play.bama}</b></span><span>TEN <b>{play.tennessee}</b></span>
    <span>Q4　{play.clock}</span><span>{play.down}</span>
  </div>
}
