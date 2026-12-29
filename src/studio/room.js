import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { lobby } from './elevator.mjs'
import { doors } from './house.mjs'
import { concrete } from './materials.js'
import { linearLights } from './light.js'
import { cameraRig } from './camera.js'
import { tree } from './tree.js'
import { lounge } from './lounge.js'
import { exhibits } from './exhibits.js'

const cast=[.30,.28,.25], oak=[.24,.103,.041], iron=[.032,.03,.03]
const standard=(color,roughness=.75,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra})

// Vector artwork in millimetres at 1:7 scale. Each glyph has its own bevel,
// side wall and air gap behind it, including the counter inside the A.
function wordmark(){
  const c='M157 61H109C106 47 97 39 81 39C61 39 50 53 50 76S61 113 81 113Q105 113 109 90H157C154 129 125 152 81 152C30 152 1 121 1 76S30 0 81 0C126 0 154 25 157 61Z'
  const paths=new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">
    <path d="${c}"/><path fill-rule="evenodd" d="M150 149L204 3H265L320 149H268L261 126H207L200 149ZM217 91H251L234 37Z"/>
    <path d="M324 149V3H392L418 86L445 3H512V149H467V62L438 149H397L369 62V149Z"/>
    <path d="M524 3H573V149H524Z"/><path transform="translate(581 0)" d="${c}"/>
    <path d="M747 149V3H796V58L844 3H902L841 67L907 149H845L809 99L796 113V149Z"/></svg>`).paths
  const geo=new T.ExtrudeGeometry(paths.flatMap(path=>SVGLoader.createShapes(path)),{
    depth:14,curveSegments:18,bevelThickness:1.15,bevelSize:1.05,bevelSegments:4
  })
  geo.translate(-454,-76,0)
  const mesh=new T.Mesh(geo,standard(0xfff8e4,.31,.21,{emissive:0xfff9ea,emissiveIntensity:.51}))
  mesh.scale.set(.0072,-.0072,.0072)
  mesh.position.set(0,2.37,-3.355)
  return mesh
}

function inscription(value,w,h,y){
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=Math.round(2048*h/w)
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff9e8';ctx.font='600 '+canvas.height*.87+'px Arial'
  ctx.shadowColor='rgba(30,18,7,.95)'
  ctx.shadowBlur=canvas.height*.09
  ctx.shadowOffsetX=canvas.height*.03
  ctx.shadowOffsetY=canvas.height*.036
  ctx.textAlign='center';ctx.textBaseline='middle'
  const dx=canvas.width/value.length
  for(let i=0;i<value.length;i++)ctx.fillText(value[i],dx*(i+.5),canvas.height*.53)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  mesh.position.set(0,y,-3.392)
  return mesh
}

export function room(invalidate,entrances,recording=false){
  const inside=new T.Group(), boxes=[], batches=new Map()
  const walls=standard(0xffffff,1,0,concrete()), slab=standard(0xffffff,1,0,concrete(true))
  // Preserve the seams and trowel marks without sparkling highlights
  // from subpixel bumps in the compressed mobile shots.
  if(recording){walls.bumpScale=.22;slab.bumpScale=.12}
  const aluminum=standard(0x343431,.32,.65), shadow=standard(0x24221f), tie=standard(0x625e57)
  const amber=new T.MeshBasicMaterial({color:new T.Color(6,3.6,1.45)})
  const cedar=[0x865633,0x734727,0x674428,0x895c3d,0x7c4a2d].map(c=>standard(c,.41))
  const add=(group,x=0,z=0,angle=0)=>{
    group.position.set(x,0,z); group.rotation.y=angle;inside.add(group);return group
  }
  const proxy=(x,y,z,w,h,d,color=cast)=>boxes.push([x-w/2,y-h/2,z-d/2,x+w/2,y+h/2,z+d/2,...color])
  // Planar UVs in world metres. Maintain texel density even across mouldings.
  const batch=(g,material)=>{
    if(material===walls||material===slab){
      const {position:p,normal:n,uv}=g.attributes
      for(let i=0;i<p.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i))/3,
        (Math.abs(n.getY(i))>.5?p.getZ(i):p.getY(i))/3)
    }
    if(!batches.has(material))batches.set(material,[])
    batches.get(material).push(g)
  }
  const box=(m,x,y,z,w,h,d,bounce)=>{
    batch(new T.BoxGeometry(w,h,d).translate(x,y,z),m)
    if(bounce)proxy(x,y,z,w,h,d,bounce)
  }
  const bore=new T.CylinderGeometry(.022,.023,.004,14).rotateX(Math.PI/2)
  const dot=new T.CylinderGeometry(.016,.016,.005,14).rotateX(Math.PI/2)
  function form(x,y,z,side=0){
    batch(bore.clone().rotateY(side).translate(x,y,z),tie)
    batch(dot.clone().rotateY(side).translate(x,y,z),shadow)
  }

  box(slab,0,-.12,0,16,.24,22,[.22,.2,.17])
  box(walls,0,5.62,0,16.65,.44,22.6,cast)
  // Three open bays lead from the studio to independent, full-scale sets.
  proxy(8.19,2.7,0,.38,5.4,22,cast)
  const bays=[[-11,-8.36],[-5.44,-1.46],[1.46,5.44],[8.36,11]]
  for(const [a,b] of bays)box(walls,8.19,2.7,(a+b)/2,.38,5.4,b-a)
  const strips=[]
  for(const z of [-6.9,0,6.9]) {
    box(walls,8.19,4.12,z,.38,2.56,2.92)
    const glow=z>0?[4.5,1.85,.49]:z?[6,.13,.18]:[.56,1.23,5]
    const strip=(a,b,width)=>strips.push([a,b,[...glow,width]])
    box(shadow,11.64,1.41,z,.12,2.92,3.1)
    for(const side of [-1,1]){
      box(shadow,9.8,1.41,z+side*1.45,3.7,2.87,.1)
      box(shadow,9.8,1.41+side*1.474,z,3.72,.1,2.88)
      for(let i=0;i<6;i++){
        box(aluminum,8+i*.67,1.41,z+side*1.364,.145,2.81,.085)
        const x=7.915+i*.67,u=z+side*1.363
        strip([x,.018,u],[x,2.803,u],.025)
        strip([9+i*.33,2.782,z+side*.20],[9+i*.33,2.782,z+side*1.42],.045)
      }
      strip([6.60,.017,z+side*1.23],[11.54,.017,z+side*1.23],.021)
    }
    strip([7.915,2.812,z-1.385],[7.915,2.812,z+1.385],.032)
  }
  inside.add(linearLights(strips))
  const [west,north,den]=doors
  const left=den.x-den.width/2, right=den.x+den.width/2
  // A real opening through the concrete, with a walnut pocket on either side.
  const shaftLeft=lobby.x-1.24,shaftRight=lobby.x+1.24
  box(walls,lobby.x,4.01,11.19,2.48,2.78,.38,cast)
  box(aluminum,lobby.x,-.016,11.19,2.48,.031,.4)
  proxy(lobby.x,1.31,11.24,2.48,2.62,.08,iron)
  const jambL=1.65-.98,jambR=1.65+.98
  box(walls,1.65,(5.4+2.61)/2,11.19,1.96,5.4-2.61,.38,cast)
  box(aluminum,1.65,-.016,11.19,1.96,.031,.39)
  // The closed walnut leaves still contribute to the studio's baked bounce.
  proxy(1.65,1.305,11.1,1.96,2.61,.065,oak)
  for(const [a,b] of [[-8.25,shaftLeft],[shaftRight,jambL],[jambR,left],[right,8.25]])
    box(walls,(a+b)/2,2.7,11.19,b-a,5.4,.38,cast)
  // Continue the cladding and window mullions where the desktop-only
  // wings would open. No sliding tracks, placards or gaps into empty space.
  if(entrances){
    box(walls,den.x,(5.4+den.height)/2,11.19,den.width,5.4-den.height,.38,cast)
    box(walls,den.x,-.16,11.19,den.width,.31,.39)
    box(aluminum,den.x,-.016,11.19,den.width,.03,.396)
  }else box(walls,den.x,2.7,11.19,den.width,5.4,.38,cast)
  box(walls,0,2.7,-11.19,4.9,5.4,.38,cast)
  // Continue the window sill and cast-concrete joints across the north pier.
  box(aluminum,0,.09,-11,4.84,.18,.22)
  box(tie,0,2.7,-10.998,.008,5.4,.004)
  for(let k=1;k<4;k++)box(tie,0,k*1.35,-10.998,4.9,.008,.004)
  for(const x of [-2.22,-.23,.23,2.22])for(let k=0;k<4;k++)
    for(const dy of [.26,1.09])form(x,k*1.35+dy,-10.998)
  proxy(-9.89,-.17,-1.595,3.78,.3,24.91,cast)
  proxy(-.1,-.17,-12.525,15.8,.3,3.05,cast)
  for(const side of [-1,1]){
    box(walls,7.88*side,2.7,-10.93,.34,5.4,.4,cast)
    if(side===1||!entrances)box(aluminum,side*5.22,.09,-11,5.6,.18,.22)
    else for(const [a,b] of [[-8,north.x-north.width/2],[north.x+north.width/2,-2.45]])
      box(aluminum,(a+b)/2,.09,-11,b-a,.18,.22)
    box(aluminum,side*5.22,3.94,-11,5.6,.09,.18)
    for(let i=0;i<5;i++){
      const cropped=entrances&&side===-1&&i===2
      box(aluminum,side*(2.5+i*1.355),cropped?4.67:2.7,-11,.062,cropped?1.46:5.4,.18,iron)
    }
  }
  // West curtain wall. Deep piers, fine gaskets and a recessed clerestory.
  for(let i=0;i<=16;i++){
    const z=-11+i*22/16
    if(i%4===0){
      box(walls,-7.98,2.7,z,.52,5.4,.38,cast)
      box(walls,0,5.17,z,16,.46,.38,cast)
      for(let k=0;k<5;k++)form(-7.718,.55+k*1.06,z,Math.PI/2)
    }else if(entrances&&z===west.z){
      box(aluminum,-8.02,4.61,z,.17,1.58,.055,iron)
    }else{
      box(aluminum,-8.02,2.7,z,.17,5.4,.055,iron)
      box(shadow,-8.09,2.7,z,.09,5.39,.084)
    }
  }
  for(const y of [3.83,5.3])box(aluminum,-8.01,y,0,.24,.09,22,iron)
  const sills=entrances?[[-11,west.z-west.width/2],[west.z+west.width/2,11]]:[[-11,11]]
  for(const [a,b] of sills)
    box(aluminum,-8.01,.09,(a+b)/2,.24,.18,b-a,iron)
  for(let i=0;i<7;i++)box(aluminum,-8.18,4+i*.19,0,.45,.026,22)
  for(let z=-10.5;z<=11;z+=2.75)box(aluminum,-8.34,4.6,z,.036,1.47,.035)
  for(let z=-9;z<=9;z+=2.25){
    if(Math.abs(z)<1.47||Math.abs(Math.abs(z)-6.9)<1.47)continue
    box(shadow,7.998,2.7,z,.004,5.4,.009)
    for(const dz of [-.91,.91])for(let k=0;k<4;k++)for(const dy of [.18,1.17])
      form(7.997,k*1.35+dy,z+dz,-Math.PI/2)
  }
  for(let k=1;k<4;k++){
    for(const [a,b] of bays)box(tie,7.998,k*1.35,(a+b)/2,.004,.008,b-a)
    for(const [a,b] of [[-8,shaftLeft],[shaftRight,jambL],[jambR,3.04]])
      box(tie,(a+b)/2,k*1.35,10.998,b-a,.008,.004)
  }
  for(let x=-8;x<3;x+=2)if(x<shaftLeft||x>shaftRight&&x<jambL)
    box(tie,x,2.7,10.998,.008,5.4,.004)
  for(const [a,b] of bays)box(aluminum,7.97,.055,(a+b)/2,.075,.11,b-a)
  // Recess the moving panels behind the fixed cedar cladding.
  for(let i=0;i<44;i++){
    const x=3.12+.11*i
    const low=entrances&&x>left-.05&&x<right+.05?den.height:0
    box(cedar[(i*i+1)%5],x,(5.39+low)/2,10.918,.102,5.39-low,.076,oak)
  }

  // Floating cast-in-place monolith with independent front panels.
  box(shadow,0,2.13,-3.72,7.48,4.22,.51)
  proxy(0,2.12,-3.7,7.5,4.24,.6,cast)
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const x=-3.75+1.875*(i+.5),y=1.06*(j+.5)
    box(walls,x,y,-3.433,1.867,1.052,.066)
    for(const dx of [-.744,.744])for(const dy of [-.37,.37])form(x+dx,y+dy,-3.398)
  }
  for(let i=0;i<72;i++)box(cedar[(i*11+Math.floor(i/3))%5],-3.697+i*.1041,2.12,-3.98,.09,4.24,.076)
  box(aluminum,0,4.244,-3.7,7.5,.024,.6)
  box(cedar[0],0,.47,-3.18,6.88,.105,.44,oak)
  box(amber,0,.406,-3.28,6.8,.018,.033)
  for(const x of [-2.82,-1.34,1.34,2.82])box(aluminum,x,.31,-3.28,.047,.21,.21)
  inside.add(wordmark(),inscription('DAVID',1.34,.27,3.37),inscription('VIDEOGRAPHER  /  DEVELOPER  /  STUDENT',5.35,.218,1.38))

  for(let i=0;i<7;i++){
    const x=-6+i*2
    box(tie,x,5.395,0,.01,.012,22)
  }
  for(const x of [-5.8,-2.6,2.6,5.8]){
    box(aluminum,x,4.72,0,.062,.065,21.95)
    for(let z=-10;z<=10;z+=2){
      box(aluminum,x,5.07,z,.016,.68,.016)
      batch(new T.CylinderGeometry(.074,.077,.204,20).translate(x,4.58,z),aluminum)
      batch(new T.CylinderGeometry(.064,.064,.005,20).translate(x,4.477,z),amber)
    }
  }
  for(let z=-8;z<11;z+=5.5)for(let i=0;i<4;i++)
    batch(new T.CylinderGeometry(.019,.019,16,10).rotateZ(Math.PI/2).translate(0,5.33,z+i*.08),aluminum)
  const floor=[]
  for(const [m,geos] of batches){
    const mesh=new T.Mesh(mergeGeometries(geos),m)
    if(m===slab)floor.push(mesh)
    inside.add(mesh)
    geos.forEach(g=>g.dispose())
  }

  add(cameraRig(),3.25,-.52,.60)
  proxy(4,.25,-.8,.64,.5,.47,iron)
  proxy(3.25,1.58,-.52,.42,.41,.49,iron)
  const seating=add(lounge(),-4.65,.05)
  for(const {x0,x1,z0,z1} of seating.userData.bounds){
    const h=x1<0?.85:.34
    proxy((x0+x1)/2-4.65,h/2,(z0+z1)/2+.05,x1-x0,h,z1-z0,x1<0?[.38,.31,.22]:oak)
  }
  add(tree(4),-5.85,-3.65)
  proxy(-5.85,.34,-3.65,.66,.68,.66)
  inside.add(exhibits(invalidate,!!entrances))
  inside.traverse(o=>{
    if(o.isMesh){
      o.receiveShadow=true
      o.castShadow=!o.material.transparent && !o.material.isMeshBasicMaterial
      o.material.shadowSide=T.DoubleSide
    }
  })
  const doorsGroup=entrances?.()
  if(doorsGroup)inside.add(doorsGroup)
  return {inside,boxes,floor,slab,update:doorsGroup?.userData.update}
}
