import React, { useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Copy, FileDown, Instagram, Mail, MessageCircle, Play } from 'lucide-react'
import { asset } from './data/asset'
import { email, instagram, resume } from './data/catalog.mjs'
import { CONTACT } from './data/site'
import { aboutPhotos, cardImage, photoPreview } from './data/photos.mjs'
import { projectScreens } from './data/projectScreens.mjs'
import './contact.css'

const destinations=[
  {title:'Development',caption:'Apps & editing tools',image:projectScreens[2],chapter:4},
  {title:'About me',caption:'My story',image:aboutPhotos[0],chapter:5},
  {title:'Contact',caption:'Bookings & inquiries',image:aboutPhotos[4]}
]

export function ContinueTour({j}){
  return <section className="destinations">
    <h2>Where to next<span>?</span></h2>
    <div className="destination-paths">
      {destinations.map(({title,caption,image,chapter})=>
        <button key={title} onClick={()=>chapter?j.go(chapter):j.open('contact')} aria-label={title}>
          <img src={asset(cardImage(image.src,j.compact))} decoding="async" alt="" draggable="false"/>
          <span className="destination-copy"><small className="mono">{caption}</small><strong>{title}</strong></span>
          <span className="destination-arrow"><ArrowUpRight size={24} strokeWidth={1.6}/></span>
        </button>)}
    </div>
  </section>
}

export default function Contact({j}){
  const portrait=aboutPhotos[1]
  const address=useRef(null)
  const [status,setStatus]=useState('')
  async function copy(){
    try{
      await navigator.clipboard.writeText(email)
      setStatus('Email copied')
    }catch{
      const range=document.createRange()
      range.selectNodeContents(address.current)
      const selection=window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      setStatus('Email selected. Use Copy to save it.')
    }
  }

  return <div className="contact">
    <figure>
      <img src={asset(photoPreview(portrait,j.compact))} decoding="async" alt={portrait.alt} style={{objectPosition:portrait.focus}}/>
      <figcaption>David Camick<span className="mono"><i className="live-dot"/>{CONTACT.base}</span></figcaption>
    </figure>
    <section className="contact-copy">
      <h2>Get in touch<span>.</span></h2>
      <p>Planning a shoot? Send me the date, the location and what you want to capture. For an app or website, tell me what you’d like to build.</p>
      <div className="direct-lines">
        <div>
          <a href={'mailto:'+email}><Mail/><span ref={address}>{email}</span><ArrowUpRight/></a>
          <button aria-label="Copy email address" title="Copy email address" onClick={copy}>
            {status==='Email copied'?<Check size={18}/>:<Copy size={17}/>}
          </button>
        </div>
        <span role="status">{status}</span>
        <a href={'sms:'+CONTACT.phone} aria-label={'Text '+CONTACT.phoneLabel}><MessageCircle/>{CONTACT.phoneLabel}<ArrowUpRight/></a>
        <a href={instagram} target="_blank" rel="noreferrer"><Instagram/>@davidcamick<ArrowUpRight/></a>
      </div>
      <div className="contact-work">
        <button onClick={()=>j.open('reel')}><Play size={14} fill="currentColor"/>Cover reel</button>
        <a href={asset(resume)} download="David Camick – Résumé.pdf" target="_blank" rel="noreferrer"><FileDown size={17}/>Résumé <small className="mono">PDF</small></a>
      </div>
      <div className="contact-tail">
        <button onClick={j.close}>Back to {j.chapter.name}</button>
        {j.index!==0&&<button onClick={()=>j.go(0)}>Back to start <ArrowRight size={17}/></button>}
      </div>
    </section>
  </div>
}
