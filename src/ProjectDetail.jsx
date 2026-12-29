import React, { useEffect, useRef, useState } from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { asset } from './data/asset.js'
import { projectScreens } from './data/projectScreens.mjs'
import './projectDetail.css'

export default function ProjectDetail({ index }) {
  const { src, alt, story, caption } = projectScreens[index]
  const [zoom, setZoom] = useState(false)
  const frame = useRef(null)
  // The dialog opens at the top. Keep the chosen workstation visible when
  // coming from the last monitor or switching between accordion entries.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const card = frame.current.closest('.project')
      const panel = card.closest('.panel-content')
      const area = panel.getBoundingClientRect()
      const title = card.getBoundingClientRect().top
      if (title < area.top || title > area.top + area.height * .55)
        card.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
    return () => cancelAnimationFrame(id)
  }, [index])

  useEffect(() => {
    if (!zoom) return
    // In the two iPhone layouts, the phones sit to the right of the wordmark.
    const el = frame.current
    el.scrollLeft = index === 2 || index === 3 ? el.scrollWidth - el.clientWidth : 0
    el.scrollTop = 0
  }, [zoom, index])

  return <div className="project-detail">
    <figure>
      <div className={'project-capture' + (zoom ? ' zoomed' : '')} ref={frame}
        tabIndex={zoom ? 0 : undefined}>
        <img src={asset(src)} width="1440" height="780" alt={alt} draggable="false"/>
      </div>
      <figcaption>
        <span>{zoom ? 'Scroll to inspect the screen' : caption}</span>
        <button type="button" onClick={() => setZoom(!zoom)} aria-expanded={zoom}>
          {zoom ? <><ZoomOut size={16}/> Fit</> : <><ZoomIn size={16}/> Enlarge</>}
        </button>
      </figcaption>
    </figure>
    <div>{story.map(line => <p key={line}>{line}</p>)}</div>
  </div>
}
