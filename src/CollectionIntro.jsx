import React,{useRef,useState} from 'react'
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Play, X } from 'lucide-react'
import { padded, projects } from './data/catalog.mjs'
import { asset } from './data/asset.js'

const editions=[
  null,
  ['Football media team','5M+ reel impressions','I travel with Alabama Football to shoot games, edit social reels and make internal films for the team.'],
  ['Head of video','Two Dimes Bama','I lead video at Two Dimes and film live shows for venues and fraternities around Tuscaloosa.'],
]
const shortTitle={'bama-cinematic':'Season film','fsu-static':'Florida State'}

function Thumbnails({j}){
  const rail=useRef(null)
  const [end,setEnd]=useState(false)
  const [current,setCurrent]=useState(0)
  const jump=()=>{
    const el=rail.current
    el.scrollTo({left:end?0:el.scrollLeft+el.clientWidth*.9,behavior:j.state.reduced?'instant':'smooth'})
  }
  const list=j.chapter.films
  return <div className={'reel-rail'+(list.length>4?' extended':'')} style={{'--count':Math.min(4,list.length)}}>
    <div className="thumbs" ref={rail} role="group" aria-label={j.chapter.name+' previews'} onScroll={e=>{
      const r=e.currentTarget
      const remaining=r.scrollWidth-r.clientWidth
      setEnd(remaining-r.scrollLeft<8)
      setCurrent(remaining>0?Math.max(0,Math.min(1,r.scrollLeft/remaining)):0)
    }}>
      {list.map(f=><button key={f.id} title={f.title} aria-label={'Watch '+f.title} onClick={()=>j.open(f.id)}>
        <span><img src={asset(f.poster)} alt="" onError={e=>{e.currentTarget.hidden=true}}/>
          <Play size={14} strokeWidth={1.5} fill="currentColor"/>{f.duration&&<small>{f.duration}</small>}
        </span>
        <b>{shortTitle[f.id]||f.title}</b>
      </button>)}
    </div>
    {j.compact?<div className="rail-track" aria-hidden="true"><i style={{width:200/list.length+'%',transform:'translateX('+current*(list.length/2-1)*100+'%)'}}/></div>:
      list.length>4&&<button onClick={jump} aria-label={end?'First films':'More films'} className="more-thumbs">
        {end?<ChevronLeft size={16}/>:<ChevronRight size={16}/>}
      </button>}
  </div>
}

export default function CollectionIntro({j}){
  const {index,chapter}=j
  const close=<button className="quiet-scene" aria-label="Hide overview" onClick={()=>j.overview(false)}><X size={17}/></button>
  const button=index===4?'View projects':index===5?'About me':index===6?'Life Teen films':'View '+chapter.films.length+' films'
  const next=['','Live & events','Original films','Development','More about me','Faith & service','Get in touch']
  const links=<div className="collection-links">
    <button className="primary pill" onClick={()=>j.open('gallery')}>{button}{index===3?<Play size={13} fill="currentColor"/>:<ArrowUpRight size={16}/>}</button>
    <button onClick={()=>index===3?j.go(4):j.step(1)}>{next[index]}<ArrowRight size={16}/></button>
    {index===3&&<button onClick={()=>j.open('contact')} aria-label="Go straight to Contact">Contact <ArrowUpRight size={16}/></button>}
  </div>

  // Leave the projections, workstations, photo wall and sanctuary visible.
  if(index>=3)return <section aria-label={chapter.name+' overview'} className={'collection-intro scene-dock dock-'+chapter.id}>
    <div className="dock-title"><h2>{index===5?chapter.title:chapter.name}</h2>{close}</div>
    {index===4&&<div className="extras" role="group" aria-label="Development projects">
      {projects.map(([name],i)=><button key={name} onClick={()=>j.openPrint({project:i})}>
        {name}<ArrowUpRight size={13}/>
      </button>)}
    </div>}
    {index===5&&<p>I film Alabama Football, build apps and study public health. I’m on the pre-med track and hope to become a pediatric endocrinologist.</p>}
    {links}
  </section>
  const [role,note,body]=editions[index]
  return <section aria-label={chapter.name+' overview'} className="collection-intro">
    <div className="edition mono"><span>{padded(index)}</span>{role}<i/>{note}</div>
    {close}
    <h2>{chapter.title}</h2>
    <p>{body}</p>
    <Thumbnails j={j}/>
    {links}
  </section>
}
