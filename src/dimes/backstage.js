import * as T from 'three'
import { face, graphic, lit, metal, stampMark, workshop } from './geometry.js'
import { walls, filmFaces, feeds, greenRooms, greenFaces, greenPrints, captionSize, doorZ, doorHalf } from './backPath.mjs'
import { filmScreen } from '../world/filmScreen.js'
import { chapters } from '../data/catalog.mjs'

const { PI, sin, cos }=Math

// Each diffuser has room for a filtered optical core, even at grazing
// angles. Integrate its edge over the projected pixel instead of relying
// on the rasterizer to hit a two-centimetre-wide face on every frame.
function stripMaterial(){
  return new T.ShaderMaterial({
    depthWrite:false, transparent:true, blending:T.AdditiveBlending,
    uniforms:{clock:{value:0},beat:{value:0},accent:{value:new T.Color()}},
    vertexShader:`
      varying vec2 st;
      varying vec3 world;
      void main(){
        st=uv;
        world=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 world;
      uniform float clock,beat;
      uniform vec3 accent;
      void main(){
        float x=st.y-.5, f=max(.001,fwidth(st.y));
        float line=clamp((min(.067,x+.5*f)-max(-.067,x-.5*f))/f,0.,1.);
        float pulse=smoothstep(.5,1.,cos(world.x*.52+clock*1.79));
        vec3 warm=vec3(1.,.56,.24);
        vec3 hue=mix(warm,accent+vec3(.12,.032,.045),1.-smoothstep(11.,24.,world.x));
        vec3 outputLight=hue*(line+.22*exp(-18.*x*x))*(1.17+.48*pulse+.25*beat);
        gl_FragColor=vec4(outputLight,1.);
      }`
  })
}

export function createBackstage(scene,tex,marks,invalidate,dressRooms){
  const root=new T.Group()
  root.name='Two Dimes • production and artist access'
  scene.add(root)
  const {box,rod,stamp,finish}=workshop(root)
  const Y=1.25, plane=new T.PlaneGeometry()
  const B=(m,x,y,z,...args)=>box(m,x,y+Y,z,...args)
  const R=(m,x,y,z,u,v,w,r)=>rod(m,x,y+Y,z,u,v+Y,w,r)
  const F=(m,x,y,z,w,h,ry=0,rx=0)=>stamp(plane,m,x,y+Y,z,w,h,1,rx,ry)
  const iron=metal(0x202126,.42,.52), panel=metal(0x313239,.09,.66)
  const black=metal(0x111217,.06,.71), steel=metal(0x68686c,.63,.43)
  const alloy=metal(0xbbb7ad,.56,.31),gold=metal(0xb28550,.51,.43)
  const paper=metal(0xdcd8cc,.015,.79)
  const red=lit(0xff2819,2.24),teal=lit(0x54ffc1,1.45)
  const cool=lit(0xb9dbff,1.46),amber=lit(0xff9542,1.36),purple=lit(0xc87eff,1.25)
  const brick=[1,2,4].map(n=>tex(1,n,1.24,0xa89694,.82,1.21))
  const oak=tex(0,1.78,.57,0xe7b377,.48,.56)

  // Local shadow falloff and diffused practicals stay on the fixture or floor
  // that owns them, including when the lighting desk changes the house state.
  function radial(color,opacity,additive){
    return new T.MeshBasicMaterial({
      color,opacity,transparent:true,depthWrite:false,
      blending:additive?T.AdditiveBlending:T.NormalBlending,
      map:graphic(128,128,(c,w,h)=>{
        const fill=c.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2)
        fill.addColorStop(0,'#ffff');fill.addColorStop(.33,additive?'#fff6':'#fffe')
        fill.addColorStop(.67,additive?'#fff2':'#fff8');fill.addColorStop(1,'#fff0')
        c.fillStyle=fill;c.fillRect(0,0,w,h)
      })
    })
  }
  const contact=radial(0x020106,.77,false),goldWash=radial(0xff7f32,.21,true)
  const blueWash=radial(0x4b8fff,.18,true),redWash=radial(0xff2d17,.34,true)
  const shade=(x,z,w,d)=>F(contact,x,.011,z,w,d,0,-PI/2)
  const art=new T.MeshBasicMaterial({map:graphic(1024,400,(c,w,h)=>{
    c.fillStyle='#161516';c.fillRect(0,0,w,h)
    c.strokeStyle='#b98954';c.lineWidth=5;c.strokeRect(11,11,w-22,h-22)
    stampMark(c,marks.word,w/2,158,w*.82,207)
    c.font='bold 27px monospace';c.fillStyle='#ebc292';c.textAlign='center'
    c.fillText('T U S C A L O O S A    •    A L A B A M A',w*.5,329)
  })})
  function plaque(x,y,z,angle,w,h,text,kicker='',color='#f5daa6'){
    const m=new T.MeshBasicMaterial({map:graphic(768,Math.round(768*h/w),(c,W,H)=>{
      c.fillStyle='#141518';c.fillRect(0,0,W,H)
      c.strokeStyle='#a58656';c.lineWidth=4;c.strokeRect(7,7,W-14,H-14)
      c.fillStyle=color
      c.textAlign='center';c.textBaseline='middle'
      if(kicker){
        c.font='bold '+H*.136+'px monospace'
        c.fillText(kicker,W/2,H*.238,W*.86)
      }
      c.font='900 '+H*(kicker ? .433 : .551)+'px Arial'
      c.fillText(text,W/2,H*(kicker ? .639 : .526),W*.89)
    })})
    B(iron,x-sin(angle)*.023,y,z-cos(angle)*.023,w+.032,h+.032,.042,0,angle)
    face(root,m,x,Y+y,z,w,h,angle)
  }

  for(const [l,r,n,s] of walls){
    if(!dressRooms&&n<doorZ)continue
    const x=(l+r)/2,z=(n+s)/2,w=r-l,d=s-n
    B(brick[w+d>8?2:w+d>4?1:0],x,1.7,z,w||.16,3.4,d||.16)
    for(const [y,h,t,m] of [[.52,1.04,.185,panel],[.072,.144,.212,iron],[1.044,.033,.208,gold],[3.19,.24,.223,iron]])
      B(m,x,y,z,w||t,h,d||t)
    shade(x,z,w*1.38+1.08,d*1.38+1.08)
  }
  // Painted portals and a worn, labelled double door back to the studio.
  function jamb(x,z,yaw,width,height,color){
    const b=(m,u,y,d,w,h,t)=>B(m,x+u*cos(yaw)+d*sin(yaw),y,z-u*sin(yaw)+d*cos(yaw),w,h,t,0,yaw)
    for(const side of [-1,1]){
      b(iron,width/2*side,height/2,0,.109,height,.283)
      b(color,(width/2-.064)*side,height/2,.077,.024,height,.095)
    }
    b(panel,0,(3.4+height)/2,0,width,3.4-height,.175)
    b(steel,0,height,0,width+.14,.093,.282)
    b(color,0,height-.059,.065,width,.024,.101)
  }
  jamb(29.9,-6.8,PI,2.27,2.43,teal)
  // The side gallery above the entrance has just under two metres of
  // headroom. The lowered lintel and continuous floor hide the slab seam.
  jamb(12.22,-14.85,PI/2,2.91,1.994,purple)
  for(const s of [-1,1]){
    const x=29.9+s*.542
    B(panel,x,1.19,-6.91,1.071,2.38,.06)
    B(steel,x,1.002,-6.984,.941,.083,.077)
    B(iron,x,.21,-6.949,.992,.39,.018)
  }
  plaque(29.9,1.71,-6.99,PI,1.81,.48,'STUDIO')
  plaque(29.9,2.76,-6.974,PI,.84,.245,'EXIT','','#88f6c1')
  plaque(12.375,2.47,-14.85,PI/2,1.84,.37,'MAIN STAGE','','#ffdec3')
  plaque(11.874,1.57,-16.868,-PI/2,.927,.213,'BACKSTAGE')
  plaque(21.91,2.925,-12.252,PI,1.41,.235,'PRODUCTION')
  F(art,26.76,1.84,-12.236,1.47,.574,PI)
  plaque(15.77,2.65,-12.294,PI,2.18,.298,'LIVE IN TUSCALOOSA')
  // Dark walnut slats with real relief. Slots catch warm grazers and
  // break the long reflection of the LED rails across the opposite side.
  const slats=tex(0,.32,1.58,0xad7445,.61,.7)
  for(let i=0;i<55;i++){
    const x=12.36+.126*i
    B(slats,x,1.966,-12.194,.09,2.034,.075)
    B(iron,x,.92,-12.198,.09,.04,.064)
  }
  B(gold,15.77,2.991,-12.211,6.95,.024,.122)
  B(amber,15.77,2.969,-12.248,6.91,.012,.042)
  F(goldWash,15.77,2.91,-12.264,7.22,.73,PI)
  // Blackened perforated ceiling and two inset luminaire tracks line up
  // with the wing opening. There is no second room or bend at the sill.
  const track=stripMaterial()
  for(const side of [-1,1]){
    const z=-14.85+side*1.317
    B(black,21.36,3.201,z,18.312,.256,.218)
    F(track,21.36,3.068,z,18.3,.251,0,PI/2)
    B(gold,21.44,.003,z,18.64,.005,.076)
    F(track,21.44,.007,z,18.64,.196,0,-PI/2)
    B(iron,12.04,.008,-14.85+side*1.302,.475,.014,.178)
    B(steel,9.987,.004,z,4.16,.008,.071)
    F(track,9.987,.011,z,4.16,.175,0,-PI/2)
  }
  for(let i=0;i<8;i++){
    const x=13.1+i*2.39
    for(const z of [-16.96,-12.71]){
      B(iron,x,3.242,z,.142,.074,1.058)
      R(steel,x,3.22,z,x,3.02,z,.072)
      R(amber,x,3.017,z,x,3.001,z,.061)
      const dir=z<-15?1:-1
      F(goldWash,x,2.715,z-dir*.446,1.97,1.17,dir>0?0:PI)
    }
    B(iron,x,3.41,-14.81,.072,.043,5.39)
  }
  for(const x of [28.54,30.95]){
    B(black,x,3.256,-9.84,.132,.155,5.77)
    R(cool,x,3.152,-7.21,x,3.152,-12.49,.039)
  }
  B(iron,12.12,.003,-14.85,.274,.007,2.85)
  for(const x of [12.03,12.13,12.23])B(steel,x,.008,-14.85,.025,.004,2.82)
  F(blueWash,12.41,.019,-14.85,3.96,3.87,0,-PI/2)
  F(redWash,9.31,.014,-14.85,3.03,2.83,0,-PI/2)

  // The same film texture drives its framed master and confidence feed.
  // The title and metadata are part of the physical display, so a visitor
  // can identify a cut while walking without opening a viewer.
  function caption(film,x,y,z,angle,width,plate){
    const {feed,height,dy}=captionSize(width)
    const map=graphic(640,Math.round(640*height/width),(c,w,h)=>{
      c.fillStyle='#101014';c.fillRect(0,0,w,h)
      c.fillStyle=feed?'#77ffcb':'#d49e63';c.fillRect(0,0,6,h)
      c.textBaseline='middle'
      c.fillStyle='#f8efe2'
      c.font='bold '+Math.round(h*(feed?.66:.435))+'px Arial'
      c.fillText(film.title,22,h*(feed?.51:.352),w*.735)
      c.fillStyle='#e6bf89'
      c.font='bold '+Math.round(h*(feed?.55:.265))+'px monospace'
      if(!feed)c.fillText(film.kind.toUpperCase(),22,h*.755,w*.81)
      c.textAlign='right'
      c.fillText(film.duration,w-18,h*(feed?.51:.755))
    })
    const m=new T.MeshBasicMaterial({map})
    if(!feed)plate(iron,0,dy,-.045,width+.028,height+.025,.084)
    const label=face(root,m,x+sin(angle)*.004,y+dy,z+cos(angle)*.004,width,height,angle)
    label.userData.film=film.id
    label.name='Film plaque • '+film.title
  }
  const films=new Map(chapters[2].films.map(f=>[f.id,f]))
  function monitor(spec,small){
    const [id,x,y,z,yaw,w]=spec
    const h=w*9/16
    const plate=(m,u,v,d,width,height,depth)=>box(m,x+u*cos(yaw)+d*sin(yaw),y+v,z-u*sin(yaw)+d*cos(yaw),width,height,depth,0,yaw)
    plate(iron,0,0,-.048,w+.071,h+.077,.086)
    plate(steel,0,0,-.084,w+.081,h+.091,.019)
    plate(small?teal:red,.439*w,-h/2-.024,-.002,.048,.008,.011)
    if(!small){
      const color=x<30?amber:cool
      plate(color,0,-h*.5-.051,-.04,w-.13,.018,.017)
      F(x<30?goldWash:blueWash,x-sin(yaw)*.075,y+h*.5+.062-Y,z-cos(yaw)*.075,w*1.55,.52,yaw)
    }
    caption(films.get(id),x,y,z,yaw,w,plate)
    const surface=filmScreen(films.get(id),w,h,invalidate)
    surface.position.set(x,y,z)
    surface.rotation.y=yaw
    root.add(surface)
    surface.name='Live and events / '+id
    return surface
  }
  filmFaces.forEach(spec=>monitor(spec,false))
  feeds.forEach(spec=>monitor(spec,true))
  let rooms
  if(dressRooms){
    const roomScreens=new Map(greenFaces.map(spec=>[spec[0],monitor(spec,false)]))
    // A frame from David’s actual cut over the sofa. Reuse the immutable
    // title/poster texture so the print stays still while the TV is playing.
    for(const [id,x,y,z,yaw,w] of greenPrints){
      const map=roomScreens.get(id).userData.display.still
      const h=w*9/16
      box(gold,x+.055,y,z,.078,h+.134,w+.134)
      box(iron,x+.022,y,z,.032,h+.105,w+.105)
      const print=face(root,new T.MeshBasicMaterial({map,color:0xd7cbc0}),x,y,z,w,h,yaw)
      print.userData.film=id
      print.name='Framed live still • '+films.get(id).title
    }
    rooms=dressRooms(root,{iron,panel,black,steel,alloy,gold,oak,paper,contact,goldWash,slats})
  }else{
    // The guided camera passes the doors but never enters the suites.
    // Retain the artists' marquees without loading the five interiors.
    for(const [i,{x,name,color}] of greenRooms.entries()){
      const accent=lit(color,1.34)
      B(iron,x,1.7,doorZ,2*doorHalf+.24,3.4,.21)
      for(const side of [-1,1]){
        B(oak,x+side*doorHalf*.5,1.215,doorZ+.12,doorHalf-.025,2.43,.05)
        B(gold,x+side*.112,1.177,doorZ+.175,.041,.62,.052)
        B(accent,x+side*doorHalf,1.226,doorZ+.173,.024,2.45,.018)
      }
      B(accent,x,2.45,doorZ+.173,2*doorHalf,.026,.018)
      plaque(x,2.91,doorZ+.21,0,3.24,.63,name.toUpperCase(),'G R E E N   R O O M    /    0'+(i+1))
    }
  }

  // Relocate the console as one physical assembly from the original
  // production room into a shallow bay opposite the film wall.
  const desk=new T.Group()
  desk.position.set(45.33,0,-38.09)
  desk.rotation.y=PI
  root.add(desk)
  {
    const {box,rod,stamp,finish}=workshop(desk)
    const B=(m,x,y,z,...args)=>box(m,x,y+Y,z,...args)
    const R=(m,x,y,z,u,v,w,r)=>rod(m,x,y+Y,z,u,v+Y,w,r)
    const shade=(x,z,w,d)=>stamp(plane,contact,x,Y+.011,z,w,d,1,-PI/2)
    // Operator table and three M/E banks. Patch leads follow the grommets down
    // to two equipment bays. The program bus changes with the performance.
    const tableX=23.43
    shade(tableX,-25.29,6.9,2.48)
    B(oak,tableX,.759,-25.29,4.72,.084,1.015)
    B(iron,tableX,.702,-25.29,4.69,.038,1.031)
    B(panel,tableX,1.755,-25.75,4.599,1.835,.197)
    for(const s of [-1,1]){
      B(iron,tableX+s*2.121,.37,-25.29,.103,.735,.9)
      B(cool,tableX+s*2.292,1.733,-25.61,.018,1.703,.031)
      B(black,tableX+s*1.706,.37,-25.21,.55,.707,.68)
      for(let i=0;i<6;i++){
        const y=.123+i*.091
        B(steel,tableX+s*1.706,y,-24.868,.513,.065,.025)
        B(iron,tableX+s*1.706,y,-24.85,.412,.047,.02)
        B(i===1?red:teal,tableX+s*1.86,y,-24.841,.033,.013,.019)
      }
    }
    for(let j=0;j<3;j++){
      const x=tableX+(j-1)*1.047
      B(iron,x,.853,-25.159,.984,.107,.552,.074)
      for(let k=0;k<12;k++){
        const u=x-.41+.067*k
        for(let n=0;n<3;n++){
          const key=k<9?(k===j+n?red:k===j+5?teal:alloy):amber
          B(key,u,.933-n*.006,-25.283+n*.069,.052,.031,.052)
        }
        R(steel,u,.909,-25.386,u,.97,-25.386,.019)
      }
      B(black,x,.907,-25.025,.45,.021,.061)
      B(alloy,x+.136,.931,-25.025,.04,.04,.075)
      for(const s of [-1,1]){
        R(iron,x+s*.391,.891,-25.363,x+s*.391,.82,-25.481,.012)
        R(iron,x+s*.391,.82,-25.481,x+s*.392,.824,-25.717,.011)
      }
    }
    B(paper,24.98,.816,-25.108,.267,.008,.315,0,.138)
    for(let j=0;j<6;j++)B(iron,24.969,.823,-25.23+j*.036,.157,.003,.005,0,.138)
    function rack(x,z,yaw,h){
      const piece=(m,u,y,d,w,height,thickness)=>B(m,x+u*cos(yaw)+d*sin(yaw),y,z-u*sin(yaw)+d*cos(yaw),w,height,thickness,0,yaw)
      piece(iron,0,h/2,0,.688,h,.729)
      for(const s of [-1,1])piece(steel,s*.31,h/2,.368,.026,h,.025)
      for(let j=0;j<(h-.12)/.132;j++){
        const y=j*.132+.094
        piece(panel,0,y,.374,.582,.119,.046)
        piece(black,-.086,y,.405,.312,.081,.023)
        for(let i=0;i<6;i++)piece(steel,i*.046-.205,y,.417,.009,.059,.008)
        for(let i=0;i<4;i++)piece([teal,amber,cool,red][(i*j+1)%4],.114+i*.035,y,.414,.017,.017,.018)
      }
      shade(x,z,1.22,1.37)
    }
    rack(20.51,-25.396,0,1.49)
    rack(19.79,-25.396,0,1.49)
    finish()
  }
  F(blueWash,21.9,.015,-13.71,6.63,1.98,0,-PI/2)
  // Switcher monitor rows and tally LEDs. The lights share the existing
  // venue's diffuse probe volume and two small, localised spill sources.
  const program=lit(0xff312b,1.89)
  const indicators=[]
  for(let i=0;i<6;i++){
    const [,x,y,z]=feeds[i]
    const bar=new T.Mesh(new T.BoxGeometry(.29,.012,.018),program)
    bar.position.set(x,y+.404,z-.013)
    root.add(bar);indicators.push(bar)
  }
  finish()
  const key=new T.PointLight(0xffaf77,5.2,6.2,2)
  key.position.set(27.73,4.12,-14.3)
  const fill=new T.PointLight(0x6aa6ff,3.94,5.8,2)
  fill.position.set(21.9,3.07,-13.72)
  root.add(key,fill)
  return {
    update(t,dt,state){
      rooms?.update(t,state)
      const beat=state?.beat||0
      const current=Math.floor(t*.51)%6
      indicators.forEach((v,i)=>v.visible=i===current)
      fill.intensity=3.71+.44*beat
      purple.color.setHex(0xbd71ff).multiplyScalar(1.39+.42*beat)
      track.uniforms.clock.value=t
      track.uniforms.beat.value=beat
      track.uniforms.accent.value.copy(state.color)
    }
  }
}
