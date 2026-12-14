import * as T from 'three'
import { workshop, metal, graphic, stampMark, face } from './geometry.js'

// Left wall looking toward the stage. The car nose projects out over the brick dado.
export function createDecor(scene, tex, marks) {
  const {box, rod, orb, stamp, finish} = workshop(scene)
  const chrome = metal(0xf5f3ec, .76, .22), rubber = metal(0x191719,.03,.78)
  const alloy = metal(0xb6b1aa,.52,.44), paint = metal(0x407b79,.44,.25)
  const amber = metal(0xf8a44a,.27,.3), lens = metal(0xf1e9d5,.3,.14)
  const sphere = new T.SphereGeometry(1,20,12)
  const tire = new T.TorusGeometry(.245,.093,10,32)
  const bezel = new T.TorusGeometry(.127,.016,8,28)
  const X=-11.95,Y=4.8,Z=3.5
  function block(m,d,y,z,depth,height,width,rx=0) {
    box(m,X+d,Y+y,Z+z,depth,height,width,rx)
  }
  function trim(a,b,c,d,e,f,r=.013) {
    rod(chrome,X+a,Y+b,Z+c,X+d,Y+e,Z+f,r)
  }
  block(rubber,.3,.04,0,.64,.64,2.5)
  block(paint,.34,.304,0,.69,.19,2.48)
  stamp(sphere,paint,X+.19,Y+.373,Z,.524,.13,1.215)
  block(rubber,.637,.01,0,.05,.443,1.77)
  for(let i=-11;i<=11;i++) block(alloy,.668,-.003,i*.074,.022,.438,.011)
  for(let i=-3;i<=3;i++) block(chrome,.688,i*.071,0,.054,.022,1.73)
  for(let i=-2;i<=2;i++) block(chrome,.703,0,i*.296,.025,.44,.014)
  block(chrome,.707,.257,0,.063,.05,1.76)
  block(chrome,.677,-.296,0,.175,.125,2.625)
  block(rubber,.776,-.302,0,.022,.024,2.55)
  block(chrome,.679,-.399,0,.115,.034,2.27)
  for (const s of [-1,1]) {
    stamp(tire,rubber,X+.275,Y-.325,Z+s*1.057,1,1,1,0,0,0)
    block(paint,.35,.064,1.107*s,.72,.598,.612)
    stamp(sphere,paint,X+.324,Y+.356,Z+s*1.119,.431,.105,.301)
    block(chrome,.715,.058,1.108*s,.093,.397,.625)
    block(rubber,.77,.058,1.108*s,.021,.335,.583)
    for(const j of [.968,1.252]){
      stamp(bezel,chrome,X+.805,Y+.059,Z+s*j,1,1,1,0,Math.PI/2)
      stamp(sphere,lens,X+.8,Y+.059,Z+s*j,.042,.118,.118)
      for(let k=-4;k<=4;k++){
        const r=Math.sqrt(.0125-.000576*k*k)
        const d=.84-.0012*k*k
        trim(d,.059-r,j*s+.024*k,d,.059+r,j*s+.024*k,.0035)
      }
    }
    block(chrome,.699,-.217,s*1.041,.16,.092,.387)
    block(amber,.786,-.209,s*1.041,.03,.061,.302)
    block(chrome,.698,-.254,s*1.301,.2,.179,.221,s*.19)
    block(chrome,.79,-.293,s*.612,.112,.282,.057)
    trim(.075,.48,.676*s,.638,.419,.724*s)
    trim(.733,.334,.453*s,.733,.276,0,.016)
    trim(.71,.07,.765*s,.71,-.222,.68*s,.024)
    trim(.76,-.366,1.15*s,.755,-.395,.867*s,.018)
  }
  stamp(sphere,chrome,X+.73,Y+.327,Z,.037,.061,.069)
  stamp(sphere,amber,X+.756,Y+.327,Z,.018,.043,.047)
  const plate=metal(0xffffff,.08,.42)
  plate.map=graphic(512,256,(c,w,h)=>{
    c.fillStyle='#e0d5b4'; c.fillRect(0,0,w,h)
    c.strokeStyle='#34312a'; c.lineWidth=8; c.strokeRect(8,8,w-16,h-16)
    stampMark(c, marks.dark, w/2,h/2,w*.88,h*.81)
  })
  block(chrome,.84,-.336,0,.058,.231,.448)
  face(scene,plate,X+.873,Y-.336,Z,.424,.212,Math.PI/2)

  // Removable rail panels, staggered on their feet.
  for (let i=0;i<2;i++) {
    const x=-11.68+i*.18, z=5.36+i*1.24
    function tube(y0,z0,y1,z1,r){
      rod(alloy,x-y0*.16,y0,z+z0,x-y1*.16,y1,z+z1,r)
    }
    for(const s of [-1,1]){
      tube(.03,s*1.23,1.11,s*1.23,.022)
      tube(1.11,s*1.23,1.172,s*1.165,.022)
      rod(alloy,x-.22,.03,z+s*1.23,x+.226,.03,z+s*1.23,.026)
    }
    tube(1.172,-1.165,1.172,1.165,.022)
    tube(.199,-1.23,.199,1.23,.021)
    for(let j=-9;j<=9;j++) tube(.199,j*.122,1.17,j*.122,.011)
    box(alloy,x-.063,.671,z,.04,.187,.322,0,0,.16)
  }

  // Coopered white oak. Individual curved staves with darker joints in the grain.
  const oak = tex(0,1.08,.51,0xe6a566,.71,.62)
  oak.vertexColors=true
  const profile = y => .363-.188*(y-.5)**2
  const verts=[], colors=[], uvs=[], indices=[]
  const count=26
  for(let j=0;j<count;j++){
    const tint=.74+.25*Math.sin(j*9.365)
    const start=verts.length/3
    for(let v=0;v<=10;v++){
      const y=v/10
      for (const [u,shade] of [[0,.19],[.047,1],[.953,1],[1,.21]]){
        const t=(j+u)/count, a=t*Math.PI*2
        const r=profile(y)-.007*(1-shade)
        verts.push(r*Math.sin(a),y,r*Math.cos(a))
        uvs.push(y,t)
        const c=tint*shade*(.62+.38*Math.min(1,y*8))
        colors.push(c,c,c)
      }
      if(v) for (let k=0;k<3;k++){
        const p=start+4*(v-1)+k
        indices.push(p,p+1,p+4,p+1,p+5,p+4)
      }
    }
  }
  const cask=new T.BufferGeometry()
  cask.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  cask.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  cask.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  cask.setIndex(indices)
  cask.computeVertexNormals()
  const bands = metal(0x564d44,.65,.52)
  const head=tex(0,.42,.43,0xf5c58a,.72,.54)
  const disc = new T.CylinderGeometry(1,1,1,count)
  const ring = new T.CylinderGeometry(1,1,1,count,1,true)
  for(const sign of [-1,1]){
    for(const [x,z] of [[2.15,15.55],[9.48,16.7]]) {
      stamp(cask,oak,x*sign,0,z,1,1,1,0,x*sign)
      stamp(disc,head,x*sign,.953,z,.317,.063,.317,0,z*sign)
      for(const y of [.043,.214,.342,.66,.795,.958]){
        const r=profile(y)+.006
        stamp(ring,bands,x*sign,y,z,r,.047,r)
        stamp(ring,alloy,x*sign,y+.022,z,r+.001,.003,r+.001)
        for(let i=0;i<3;i++){
          const a=y*1.2+i*2.094
          orb(bands,x*sign+(r+.002)*Math.sin(a),y,z+(r+.002)*Math.cos(a),.009)
        }
      }
    }
  }
  for(let i=0;i<3;i++){
    const y=3.92+i*1.098
    stamp(disc,bands,-11.837,y,-1.3,.485,.244,.485,0,0,-Math.PI/2)
    stamp(disc,head,-11.71,y,-1.3,.448,.03,.448,0,0,-Math.PI/2)
    stamp(disc,bands,-11.688,y+.329,-1.3,.033,.024,.033,0,0,-Math.PI/2)
  }
  finish()
}
