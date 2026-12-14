import * as T from 'three'
import { face, graphic, lit, metal, stampMark, workshop } from './geometry.js'
import { cases, walls, filmFaces, feeds } from './backPath.mjs'
import { asset } from '../data/asset.js'
import { chapters } from '../data/catalog.mjs'
import { cameraRig } from '../studio/camera.js'

const { PI, sin, cos, hypot }=Math
const screenWidth=896
const screenHeight=504

// Reuse each film's texture on the confidence displays and in the wall of
// multiview monitors. Each surface still has its own hit target in the room.
function createMonitor(film,index,invalidate){
  const surface=document.createElement('canvas')
  surface.width=screenWidth
  surface.height=screenHeight
  const c=surface.getContext('2d',{alpha:false})
  const map=new T.CanvasTexture(surface)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  function paint(still){
    c.fillStyle='#1c1621'
    c.fillRect(0,0,screenWidth,screenHeight)
    if(still){
      const scale=Math.max(screenWidth/still.naturalWidth,screenHeight/still.naturalHeight)
      const w=still.naturalWidth*scale,h=still.naturalHeight*scale
      c.drawImage(still,(screenWidth-w)*.5,(screenHeight-h)*.5,w,h)
    }
    const shade=c.createLinearGradient(0,0,0,screenHeight)
    shade.addColorStop(0,'#0008')
    shade.addColorStop(.26,'#0000')
    shade.addColorStop(.52,'#0000')
    shade.addColorStop(1,'#050407ec')
    c.fillStyle=shade
    c.fillRect(0,0,screenWidth,screenHeight)
    c.fillStyle='#f24742'
    c.beginPath();c.arc(51,45,8,0,2*PI);c.fill()
    c.fillStyle='#fffcf5'
    c.textAlign='left'
    c.font='bold 20px monospace'
    c.fillText('CAMICK   /   LIVE    0'+(index+1),76,52)
    c.textAlign='right'
    c.fillText(film.duration,848,52)
    c.textAlign='left'
    c.fillStyle='#ebd3ae'
    c.font='bold 18px monospace'
    c.fillText(film.kind.toUpperCase(),48,373)
    c.fillStyle='#fffaf2'
    c.font='bold 68px Arial'
    c.fillText(film.title,44,445,673)
    c.strokeStyle='#fffaf2'
    c.lineWidth=3
    c.beginPath();c.arc(799,405,37,0,2*PI);c.stroke()
    c.beginPath();c.moveTo(791,390);c.lineTo(814,405);c.lineTo(791,420);c.fill()
    map.needsUpdate=true
  }
  const still=new Image()
  paint()
  still.decoding='async'
  still.onload=()=>{paint(still);invalidate?.()}
  still.src=asset(film.poster)
  map.addEventListener('dispose',()=>{still.onload=null})
  return new T.MeshBasicMaterial({map,color:new T.Color(1.17,1.17,1.17)})
}

export function createBackstage(scene,tex,marks,invalidate){
  const root=new T.Group()
  root.name='Two Dimes • production and artist access'
  scene.add(root)
  const {box,rod,orb,stamp,finish}=workshop(root)
  const Y=1.25, plane=new T.PlaneGeometry()
  const B=(m,x,y,z,...args)=>box(m,x,y+Y,z,...args)
  const R=(m,x,y,z,u,v,w,r)=>rod(m,x,y+Y,z,u,v+Y,w,r)
  const O=(m,x,y,z,r,h=r)=>orb(m,x,y+Y,z,r,h)
  const F=(m,x,y,z,w,h,ry=0,rx=0)=>stamp(plane,m,x,y+Y,z,w,h,1,rx,ry)
  const iron=metal(0x202126,.42,.52), panel=metal(0x313239,.09,.66)
  const black=metal(0x111217,.06,.71), steel=metal(0x68686c,.63,.43)
  const alloy=metal(0xbbb7ad,.56,.31),gold=metal(0xb28550,.51,.43)
  const leather=metal(0x633232,.07,.49), paper=metal(0xdcd8cc,.015,.79)
  const warm=lit(0xffad6e,3.05),red=lit(0xff2819,2.24),teal=lit(0x54ffc1,1.45)
  const cool=lit(0xb9dbff,2.85),amber=lit(0xff9542,1.51),purple=lit(0xc87eff,1.45)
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
  const contact=radial(0x020106,.77,false),goldWash=radial(0xff7f32,.41,true)
  const blueWash=radial(0x4b8fff,.29,true),redWash=radial(0xff2d17,.34,true)
  const shade=(x,z,w,d)=>F(contact,x,.011,z,w,d,0,-PI/2)
  const rug=new T.MeshStandardMaterial({roughness:.97,map:graphic(864,448,(c,w,h)=>{
    c.fillStyle='#512126';c.fillRect(0,0,w,h)
    for(let j=0;j<11;j++)for(let k=0;k<5;k++){
      c.save()
      c.translate(67+k*2+72*j,80+k*72);c.rotate(PI/4)
      c.strokeStyle='#9c6545';c.lineWidth=3
      c.strokeRect(-20,-20,40,40)
      c.fillStyle='#34252a';c.fillRect(-12,-12,24,24)
      c.restore()
    }
    for(const d of [10,20,33,38]){
      c.strokeStyle='#bd8b5c';c.lineWidth=3
      c.strokeRect(d,d,w-d*2,h-d*2)
    }
    c.fillStyle='#100b195c'
    for(let i=0;i<h;i+=2)c.fillRect(0,i,w,1)
  })})
  F(rug,22.55,.007,-22.43,7.92,4.68,0,-PI/2)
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
  jamb(27.7,-22.9,PI/2,2.62,2.54,warm)
  jamb(18.1,-19.5,PI,2.68,2.52,red)
  jamb(12.15,-14.85,PI/2,2.9,2.155,purple)
  for(const s of [-1,1]){
    const x=29.9+s*.542
    B(panel,x,1.19,-6.91,1.071,2.38,.06)
    B(steel,x,1.002,-6.984,.941,.083,.077)
    B(iron,x,.21,-6.949,.992,.39,.018)
  }
  plaque(29.9,1.71,-6.99,PI,1.81,.48,'STUDIO')
  plaque(29.9,2.76,-6.974,PI,.84,.245,'EXIT','','#88f6c1')
  plaque(27.874,2.804,-22.9,PI/2,1.825,.304,'PRODUCTION')
  plaque(18.1,2.826,-19.677,PI,1.79,.332,'MAIN STAGE','','#ffad91')
  plaque(12.35,2.537,-14.85,PI/2,1.784,.387,'ON STAGE','','#ffb197')
  plaque(16.93,1.78,-25.862,0,1.45,.479,'IMAG','VIDEO    /    01')
  F(art,29.9,2.219,-25.866,3.52,1.375)
  F(art,12.127,1.83,-22.725,4.17,1.63,PI/2)

  // The seven individual portrait/landscape edits are mounted on physical
  // bezels. A slim backlight leaves a coloured contact strip on the brick.
  const films=chapters.find(c=>c.id==='live').films
  const monitors=new Map(films.map((f,i)=>[f.id,createMonitor(f,i,invalidate)]))
  function monitor(spec,small){
    const [id,x,y,z,yaw,w]=spec
    const h=w*9/16
    const plate=(m,u,v,d,width,height,depth)=>box(m,x+u*cos(yaw)+d*sin(yaw),y+v,z-u*sin(yaw)+d*cos(yaw),width,height,depth,0,yaw)
    plate(iron,0,0,-.048,w+.071,h+.077,.086)
    plate(steel,0,0,-.084,w+.081,h+.091,.019)
    plate(small?teal:red,.439*w,-h/2-.024,-.002,.048,.008,.011)
    if(!small){
      const color=x<30?amber:cool
      plate(color,0,h*.5+.048,-.076,w-.12,.035,.016)
      plate(color,0,-h*.5-.048,-.076,w-.12,.035,.016)
      F(x<30?goldWash:blueWash,x-sin(yaw)*.075,y+h*.5+.062-Y,z-cos(yaw)*.075,w*1.55,.52,yaw)
    }
    const surface=face(root,monitors.get(id),x,y,z,w,h,yaw)
    surface.userData.film=id
    surface.name='Live and events / '+id
  }
  filmFaces.forEach(spec=>monitor(spec,false))
  feeds.forEach(spec=>monitor(spec,true))

  // Load-in cases have aluminum extrusion, caster wheels, recessed draw
  // catches and a different strip of tape for each equipment department.
  for(const [x,z,count] of cases){
    shade(x,z,2.47,1.44)
    const f=z< -22||z< -17&&z> -19.5?1:-1
    for(let j=0;j<count;j++){
      const y=.451+j*.807
      B(panel,x,y,z,1.193,.682,.79)
      for(const v of [-.326,.179,.326])B(steel,x,y+v,z,1.217,.033,.81)
      for(const s of [-1,1]){
        for(const d of [-1,1]){
          B(steel,x+s*.585,y,z+d*.387,.051,.688,.04)
          for(const v of [-.306,.306])B(alloy,x+s*.573,y+v,z+d*.38,.078,.069,.065)
          R(black,x+s*.465,y-.39,z+d*.31,x+s*.537,y-.39,z+d*.31,.058)
        }
        B(alloy,x+s*.44,y+.17,z+.409*f,.098,.129,.033)
        B(steel,x+s*.44,y+.172,z+.428*f,.045,.088,.015)
      }
      B(steel,x,y-.05,z+.402*f,.243,.143,.027)
      B(black,x,y-.05,z+.418*f,.22,.12,.016)
      B(alloy,x,y-.028,z+.434*f,.194,.026,.019)
      B(j?gold:paper,x+.267,y-.172,z+.4*f,.189,.048,.018)
      F(art,x-.299,y-.117,z+.401*f,.276,.107, f>0?0:PI)
    }
  }

  // Cable ladders, safety markings, signal looms and practicals along the
  // loading corridor continue up to the booth-side portal.
  for(const s of [-1,1]){
    const x=29.85+s*1.71
    B(gold,x,.005,-15.92,.053,.009,17.81)
    B(s<0?amber:cool,x+s*.286,.144,-16.27,.022,.022,17.8)
    B(steel,x,3.05,-16.25,.048,.064,18.71)
    for(let j=0;j<4;j++){
      const a=x-s*(.08+j*.103)
      R([steel,iron,iron,leather][j],a,3.122,-25.86,a,3.122,-6.91,.042)
    }
    for(let j=0;j<17;j++){
      const z=-7.54-j*1.092
      B(steel,x-s*.248,3.053,z,.636,.029,.047)
      R(steel,x-s*.449,3.07,z,x-s*.449,3.38,z,.012)
    }
  }
  for(let i=0;i<6;i++){
    const z=-8.47-2.922*i
    B(iron,29.86,3.226,z,2.26,.152,.355)
    for(const s of [-1,1])B(i<3?cool:warm,29.86,3.138,z+.069*s,2.103,.036,.073)
    F(i<3?blueWash:goldWash,29.86,.008,z,3.4,.55,0,-PI/2)
  }
  for(let j=0;j<6;j++){
    const x=13.22+2.42*j
    B(iron,x,3.33,-22.32,.053,.121,6.04)
    for(const s of [-1,1]){
      R(iron,x,3.29,-22.76+s, x,3.09,-22.76+s,.096)
      O(s<0?cool:warm,x,3.063,-22.76+s,.092,.024)
    }
  }
  for(const [x0,x1,z] of [[12.13,21.88,-18.54],[12.13,21.88,-13.04],[12.13,27.59,-25.2],[12.13,27.59,-20.1]]){
    for(let j=0;j<4;j++)R(j%2?steel:iron,x0,3.106,z+.08*j,x1,3.106,z+.08*j,.032)
    for(let x=x0+.4;x<x1;x+=1.26)B(steel,x,3.04,z+.12,.08,.061,.36)
  }
  for(let j=0;j<13;j++){
    B(gold,27.82,.008,-23.92+j*.171,.381,.007,.079,0,.54)
    B(gold,17.075+j*.171,.008,-19.4,.079,.007,.381,0,.54)
  }
  for(let i=0;i<7;i++){
    const x=13.15+i*1.064
    B(iron,x,3.199,-14.85,.154,.242,3.05)
    B(i<4?purple:red,x,3.071,-14.85,.063,.022,2.99)
  }
  F(redWash,18.1,.017,-19.48,3.47,1.46,0,-PI/2)
  F(blueWash,12.15,.017,-14.85,2.4,3.85,0,-PI/2)

  // Camera one at the ready. The tripod, cage, fluid head, focus controls,
  // case and audio lead use the same physical kit as the studio.
  const camera=cameraRig()
  camera.name='01 – IMAG camera and field recorder'
  camera.position.set(19.04,Y,-24.18)
  camera.rotation.y=-2.57
  camera.scale.setScalar(1.06)
  root.add(camera)
  shade(18.91,-24.17,2.92,2.23)
  // Raised tally lamp clamped to the camera cage.
  const tally=lit(0xff1c1c,2.6)
  const cap=new T.Mesh(new T.BoxGeometry(.074,.019,.03),tally)
  cap.rotation.set(.18,.34,0)
  cap.position.set(-.178,1.846,-.002)
  camera.add(cap)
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
  const chairX=23.32,chairZ=-24.35
  shade(chairX,chairZ,1.47,1.25)
  for(let i=0;i<5;i++){
    const a=2*PI*i/5,x=chairX+.298*cos(a),z=chairZ+.298*sin(a)
    R(steel,chairX,.119,chairZ,x,.088,z,.023)
    O(iron,x,.046,z,.053,.049)
  }
  R(steel,chairX,.11,chairZ,chairX,.442,chairZ,.056)
  B(iron,chairX,.434,chairZ,.504,.084,.506)
  B(leather,chairX,.508,chairZ,.497,.086,.516)
  B(iron,chairX,.782,chairZ+.28,.491,.684,.111,.091)
  B(leather,chairX,.791,chairZ+.228,.445,.64,.079,.091)
  for(const s of [-1,1]){
    B(iron,chairX+s*.278,.626,chairZ,.026,.351,.071)
    B(panel,chairX+s*.278,.791,chairZ,.069,.032,.312)
  }
  F(blueWash,tableX,.014,-24.55,6.6,1.63,0,-PI/2)
  // Equipment racks with redundant mains and signal patching at the first
  // stop inside production. A utility shelf and clipboards flank the door.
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
  rack(26.48,-25.396,0,1.804)
  rack(27.171,-25.396,0,1.804)
  for(let i=0;i<3;i++)rack(25.353+i*.699,-20.021,PI,1.173)
  for(let i=0;i<3;i++)rack(21.451,-18.389+i*.73,-PI/2,1.79)
  B(oak,14.042,.836,-17.127,3.783,.096,.817)
  for(const x of [12.47,15.59])B(iron,x,.412,-17.127,.097,.824,.723)
  for(let j=0;j<5;j++){
    const x=13.19+j*.246
    R(steel,x,.885,-17.146,x,1.049,-17.146,.048)
    R(black,x,.912,-17.146,x,1.043,-17.146,.049)
    R(gold,x,.973,-17.146,x,.991,-17.146,.051)
  }
  // Looms grouped by gauge terminate behind the patch bays.
  for(let i=0;i<4;i++){
    const path=new T.CatmullRomCurve3([
      new T.Vector3(21.04,1.16,-18.29+i*.16),
      new T.Vector3(20.88,.91,-18.76+i*.07),
      new T.Vector3(20.97,.1,-19.012+i*.07),
      new T.Vector3(20.38,.035,-19.261+i*.04),
      new T.Vector3(20.14,.029,-18.08+i*.07),
      new T.Vector3(21.12,.018,-17.7+i*.09)
    ])
    stamp(new T.TubeGeometry(path,18,.017,5,false),i===2?leather:iron,0,Y,0,1,1,1)
  }
  // Switcher monitor rows and tally LEDs. The lights share the existing
  // venue's diffuse probe volume and two small, localised spill sources.
  const program=lit(0xff312b,1.89)
  const indicators=[]
  for(let i=0;i<6;i++){
    const [,x,y,z]=feeds[i]
    const bar=new T.Mesh(new T.BoxGeometry(.29,.012,.018),program)
    bar.position.set(x,y+.404,z+.013)
    root.add(bar);indicators.push(bar)
  }
  finish()
  const key=new T.PointLight(0xffaf77,5.2,6.2,2)
  key.position.set(18.24,4.07,-22.3)
  const fill=new T.PointLight(0x6aa6ff,3.94,5.8,2)
  fill.position.set(23.49,3.41,-24.36)
  root.add(key,fill)
  return {
    update(t,dt,state){
      const beat=state?.beat||0
      const current=Math.floor(t*.51)%6
      indicators.forEach((v,i)=>v.visible=i===current)
      fill.intensity=3.71+.44*beat
      purple.color.setHex(0xbd71ff).multiplyScalar(1.39+.42*beat)
      tally.color.setHex(0xff2621).multiplyScalar(1.69+.61*beat)
    }
  }
}
