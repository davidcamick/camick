import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { doors, opening } from './house.mjs'

// Each unit is built in its own track coordinates. Batch the hardware by
// finish, with the two leaves sharing the same geometry and moving apart.
function frame(parent) {
  const groups=new Map()
  function box(m,x,y,z,w,h,d){
    if(!groups.has(m))groups.set(m,[])
    groups.get(m).push(new T.BoxGeometry(w,h,d).translate(x,y,z))
  }
  function finish(){
    for(const [m,parts] of groups){
      const item=new T.Mesh(mergeGeometries(parts),m)
      item.receiveShadow=true
      parent.add(item)
      parts.forEach(part=>part.dispose())
    }
  }
  return {box,finish}
}

// Etched metal wayfinding with an illuminated edge and an abstract ridgeline.
function plaque(timber){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=264
  const c=canvas.getContext('2d')
  c.fillStyle='#191918';c.fillRect(0,0,768,264)
  c.fillStyle='#f4b76a';c.fillRect(0,0,6,264)
  c.fillStyle='#e9c391';c.font='500 31px Arial'
  c.fillText(timber?'0 2     /     F I R E S I D E':'0 1     /     O U T S I D E',60,89)
  c.fillStyle='#fff9df';c.font='500 62px Arial'
  c.fillText(timber?'Listening room':'Mountain balcony',57,191)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshBasicMaterial({map})
}

export function entrances(){
  const group=new T.Group()
  const metal=new T.MeshStandardMaterial({color:0x34312d,roughness:.32,metalness:.56})
  const brass=new T.MeshStandardMaterial({color:0xc69b62,roughness:.32,metalness:.68,emissive:0x462b12})
  const walnut=new T.MeshStandardMaterial({color:0x4c2f1d,roughness:.52,emissive:0x1f0e04})
  const glow=new T.MeshBasicMaterial({color:new T.Color(4.9,2.64,.84)})
  const glass=new T.MeshStandardMaterial({color:0x9bbed0,metalness:.51,roughness:.13,
    transparent:true,side:T.DoubleSide,depthWrite:false,opacity:.105,envMapIntensity:2.6})
  const frost=new T.MeshBasicMaterial({color:0xe7e6d7,transparent:true,opacity:.51,depthWrite:false})
  const signs=[plaque(false),plaque(true)]
  const sliders=doors.map(door=>{
    const unit=new T.Group(), leaf=new T.Group()
    unit.position.set(door.x,0,door.z);unit.rotation.y=door.angle
    group.add(unit)
    const {timber,height:h}=door,r=door.width/2
    const fixed=frame(unit),moving=frame(leaf)
    const inset=timber?.033:.132
    for(const side of [-1,1]){
      fixed.box(metal,side*(r+.014),h/2,timber?-.127:0,.063,h,timber?.51:.23)
      fixed.box(brass,side*(r+.035),h/2,timber?.142:.134,.012,h,.012)
      fixed.box(glow,side*(r+.078),1.51,.171,.012,.27,.008)
      fixed.box(metal,0,.002,side*.077,2*r,.006,.018)
    }
    fixed.box(metal,0,h-.039,.062,2*r+.16,.114,.27)
    fixed.box(glow,0,h-.092,.204,2*r-.06,.009,.02)
    fixed.box(metal,0,h-.109,.174,.24,.046,.069)
    fixed.box(glow,0,h-.108,.21,.032,.006,.005)
    const signX=-r-.355
    fixed.box(metal,signX,1.55,.09,.514,.186,.167)
    const tag=new T.Mesh(new T.PlaneGeometry(.50,.172),signs[Number(!!timber)])
    tag.position.set(signX,1.55,.175)
    unit.add(tag)
    if(timber){
      moving.box(walnut,r/2,h/2,0,r-.004,h-.019,.054)
      for(let i=0;i<16;i++){
        moving.box(metal,.021+i*.054,h/2,.028,.004,h-.023,.003)
      }
      moving.box(brass,.05,h/2,.029,.015,h-.02,.004)
      moving.box(glow,.009,h/2,0,.007,h-.02,.057)
      // The visible face on the den side has the same brass inlay.
      moving.box(brass,.05,h/2,-.029,.015,h-.02,.004)
    }else{
      const pane=new T.Mesh(new T.PlaneGeometry(r-.026,h-.13),glass)
      pane.position.set(r/2,h/2,0)
      leaf.add(pane)
      for(const x of [.018,r-.016])moving.box(metal,x,h/2,0,.031,h-.074,.047)
      for(const y of [.044,h-.073])moving.box(metal,r/2,y,0,r,.064,.042)
      for(const y of [1.055,1.081]){
        moving.box(frost,r/2,y,0,r-.094,.008,.003)
      }
      moving.box(brass,.021,1.33,.028,.014,.37,.009)
      // Tiny dotted safety markings are visible from the snow side too.
      for(let i=0;i<22;i++)moving.box(frost,.083+i*.055,1.115,0,.009,.009,.005)
    }
    fixed.finish();moving.finish()
    const other=leaf.clone()
    other.scale.x=-1
    unit.add(leaf,other)
    return (x,z)=>{
      const t=opening(door,x,z)
      leaf.position.set(t*(r+.026),0,inset)
      other.position.set(-leaf.position.x,0,inset)
      return t
    }
  })
  const fractions=new Float32Array(sliders.length)
  group.userData.update=(x,z)=>{
    for(let i=0;i<sliders.length;i++)fractions[i]=sliders[i](x,z)
    return fractions
  }
  return group
}
