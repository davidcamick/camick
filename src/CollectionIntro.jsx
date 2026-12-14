import React,{useRef,useState} from 'react'
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Play, X } from 'lucide-react'
import { chapters, padded, projects } from './data/catalog.mjs'
import { asset } from './data/asset.js'
import { keepsakes } from './venues/bedroomPath.mjs'

// Editorial captions belong to the collection, independent of which film
// is selected in the screening room. Keep the first sightline to the stage.
const editions=[
  null,
  ['Football media team','5M+ reel impressions','I travel with Alabama Football to shoot games, edit social reels and make internal films for the team.'],
  ['Head of video','Two Dimes Bama','I lead video at Two Dimes and film live shows for venues and fraternities around Tuscaloosa.'],
  ['Writing, direction & editing','Featured · Fall Rush','My BYX rush film helped new members find the chapter. The incoming class grew by more than 20%.'],
  ['Apps & websites','River Pitch winner','I build tools for the people I work with. Three of mine are part of our day-to-day workflow at Alabama Football.'],
  ['Atlanta, GA','Tuscaloosa, AL','I’m a videographer, developer and public health student at Alabama. I’m on the pre-med track with plans to become a pediatric endocrinologist.'],
  ['Catholic faith','Summer 2026','I spent the summer serving as a Life Teen missionary at Camp Covecrest. These are the weekly films I made for the campers.']
]
const next=['','Live & events','Original films','Development','About me','Faith & service','Back to start']
const shortTitle={'bama-cinematic':'Season film','fsu-static':'Florida State','covecrest-5':'Week 05','covecrest-6':'Week 06','covecrest-10':'Week 10'}

function Thumbnails({j}){
  const rail=useRef(null)
  const [end,setEnd]=useState(false)
  const jump=()=>{
    const el=rail.current
    el.scrollTo({left:end?0:el.scrollWidth,behavior:j.state.reduced?'instant':'smooth'})
  }
  const list=j.chapter.films
  return <div className={'reel-rail'+(list.length>4?' extended':'')} style={{'--count':Math.min(4,list.length)}}>
    <div className="thumbs" ref={rail} onScroll={e=>{
      const r=e.currentTarget
      setEnd(r.scrollWidth-r.scrollLeft-r.clientWidth<8)
    }}>
      {list.map(f=><button key={f.id} title={f.title} aria-label={'Watch '+f.title} onClick={()=>j.open(f.id)}>
        <span>{f.id.startsWith('covecrest-')&&<em className="camp-plate" aria-hidden="true"
          style={{backgroundImage:'linear-gradient(#142c4a44,#32231e66),url('+asset('/assets/about/overlook.webp')+')'}}>
          {f.id.slice(10).padStart(2,'0')}
        </em>}<img src={asset(f.poster)} alt="" onError={e=>{e.currentTarget.hidden=true}}/>
          <Play size={14} strokeWidth={1.5} fill="currentColor"/>{f.duration&&<small>{f.duration}</small>}
        </span>
        <b>{shortTitle[f.id]||f.title}</b>
      </button>)}
    </div>
    {list.length>4&&<button onClick={jump} aria-label={end?'First films':'More films'} className="more-thumbs">
      {end?<ChevronLeft size={16}/>:<ChevronRight size={16}/>}
    </button>}
  </div>
}

export default function CollectionIntro({j}){
  const {index,chapter}=j
  const [role,note,body]=editions[index]
  const button=index===4?'View projects':index===5?'About me':index===6?'Life Teen films':'View '+chapter.films.length+' films'
  return <section aria-label={chapter.name+' overview'} className="collection-intro">
    <div className="edition mono"><span>{padded(index)}</span>{role}<i/>{note}</div>
    <button className="quiet-scene" aria-label="Hide overview" onClick={()=>j.overview(false)}><X size={17}/></button>
    <h2>{chapter.title}</h2>
    <p>{body}</p>
    {chapter.films.length ? <Thumbnails j={j}/>:<div className="extras">
      {index===4?projects.slice(0,3).map(([name],i)=><button key={name} onClick={()=>j.openPrint({project:i})}>
        {name}<ArrowUpRight size={13}/>
      </button>):[5,1,3].map(i=><button key={i} onClick={()=>j.openPrint({keepsake:50+i})}>
        {i===1?'3D printer':i===3?'Camera kit':keepsakes[i].title}<ArrowUpRight size={13}/>
      </button>)}
    </div>}
    <div className="collection-links">
      <button className="primary pill" onClick={()=>j.open('gallery')}>{button}<ArrowUpRight size={16}/></button>
      {index===chapters.length-1?<button onClick={()=>j.open('contact')}>Get in touch <ArrowRight size={16}/></button>:
        <button onClick={()=>j.go(index+1)}>{next[index]}<ArrowRight size={16}/></button>}
    </div>
  </section>
}
