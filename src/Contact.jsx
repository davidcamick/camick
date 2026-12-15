import React, { useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Copy, FileDown, Instagram, Mail, MessageCircle, Play } from 'lucide-react'
import { asset } from './data/asset'
import { email, instagram, resume } from './data/catalog.mjs'
import { CONTACT } from './data/site'
import { aboutPhotos } from './data/photos.mjs'
import { projectScreens } from './data/projectScreens.mjs'
import './contact.css'

export function ContinueTour({j}){
  return <div className="destinations">
    <span className="eyebrow mono">Back in the studio</span>
    <h2>Where to next?</h2>
    <button onClick={()=>j.go(4)} aria-label="Development">
      <img src={asset(projectScreens[0].src)} alt=""/>
      <span><strong>Development</strong>Explore my apps and editing tools.</span>
      <ArrowRight size={22}/>
    </button>
    <button onClick={()=>j.go(5)} aria-label="About me">
      <img src={asset(aboutPhotos[0].src)} alt=""/>
      <span><strong>About me</strong>Visit my room and see what I do off the field.</span>
      <ArrowRight size={22}/>
    </button>
    <button onClick={()=>j.open('contact')} aria-label="Contact">
      <img src={asset(aboutPhotos[1].src)} alt=""/>
      <span><strong>Contact</strong>Get in touch about a project.</span>
      <ArrowRight size={22}/>
    </button>
  </div>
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
      <img src={asset(portrait.src)} alt={portrait.alt} style={{objectPosition:portrait.focus}}/>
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
