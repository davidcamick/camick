import { asset } from '../data/asset.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { chapters } from '../data/catalog.mjs'
import { spacing, clamp } from './route.mjs'

const fade = T.MathUtils.smoothstep
const accents = [0xffb361,0xff4a36,0xff1476,0xffb362,0x52ddff,0xffc381]
function halo() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  ;[[0,1],[.08,.77],[.22,.38],[.5,.1],[1,0]].forEach(([k,a])=>gradient.addColorStop(k,'rgba(255,255,255,'+a+')'))
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(canvas)
}

function caption(film) {
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=576
  const ctx=canvas.getContext('2d')
  const shade=ctx.createLinearGradient(0,330,0,576)
  shade.addColorStop(0,'transparent');shade.addColorStop(1,'rgba(0,0,0,.93)')
  ctx.fillStyle=shade;ctx.fillRect(0,330,1024,246)
  ctx.strokeStyle='#ffffffbc';ctx.lineWidth=3;ctx.beginPath()
  ctx.arc(77,497,40,0,Math.PI*2);ctx.stroke()
  ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(68,482);ctx.lineTo(93,497)
  ctx.lineTo(68,512);ctx.fill()
  ctx.font='bold 43px Helvetica, Arial, sans-serif'
  ctx.fillText(film.title,144,512,685)
  ctx.font='32px monospace';ctx.textAlign='right';ctx.fillText(film.duration,980,509)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

function dust(scene) {
  const data=[]
  for (let i=0;i<1250;i++) data.push((Math.random()-.5)*22,Math.random()*9,Math.random()*34)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
  const mat=new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    uniforms:{time:{value:0}, color:{value:new T.Color(0xffb669)},ratio:{value:1}},
    vertexShader:`
      uniform float time,ratio;
      varying float alpha;
      void main(){
        vec3 p=position;
        p.z=mod(cameraPosition.z+p.z,34.)-34.+cameraPosition.z;
        p.x+=.46*sin(time*.36+position.y)+.6*cos(position.z+time*.14);
        p.y+=.28*sin(time*.43+position.x);
        vec4 view=modelViewMatrix*vec4(p,1.);
        float k=fract(position.x*13.06);
        alpha=(.43+.36*sin(time*1.45+position.z*24.))*smoothstep(.6,3.,-view.z)
          *(1.-smoothstep(16.,30.,-view.z))*smoothstep(.0,.45,p.y);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((7.+35.*k*k)/max(1.,-view.z),1.,14.)*ratio;
      }`,
    fragmentShader:`
      uniform vec3 color;
      varying float alpha;
      void main(){
        float d=length(gl_PointCoord-.5);
        float light=(1.-smoothstep(.0,.49,d))*.34+1.-smoothstep(.02,.2,d);
        gl_FragColor=vec4(color,light*alpha);
      }`
  })
  const points=new T.Points(geo,mat)
  points.frustumCulled=false
  scene.add(points)
  return (time,ratio,color)=>{
    mat.uniforms.time.value=time
    mat.uniforms.ratio.value=ratio
    mat.uniforms.color.value.copy(color)
  }
}

// Aluminum lighting trusses in the transition bays. Merge all braces to
// submit the entire structure as one mesh, repeated along the track.
export function gantry() {
  const pieces=[]
  const vec=(x,y,z)=>new T.Vector3(x,y,z)
  const bar=(a,b,r=.034)=>{
    const axis=b.clone().sub(a)
    const geo=new T.CylinderGeometry(r,r,axis.length(),7)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),axis.normalize()))
    const middle=a.clone().lerp(b,.5)
    pieces.push(geo.translate(middle.x,middle.y,middle.z))
  }
  for(const s of [-1,1]){
    for(const z of [-.17,.17]){
      for(const width of [3.65,4])bar(vec(s*width,0,z),vec(s*width,5.6,z))
      bar(vec(0,z+5.44,s*.17),vec(4,z+5.44,s*.17))
      bar(vec(-4,z+5.44,s*.17),vec(0,z+5.44,s*.17))
      for(let j=0;j<14;j++){
        const a=j%2?4:3.65
        bar(vec(s*a,j*.4,z),vec(s*(7.65-a),(j+1)*.4,z),.019)
      }
    }
    for(let j=-10;j<10;j++){
      const y=j%2?5.61:5.27
      bar(vec(.4*j,y,s*.17),vec(.4*(j+1),10.88-y,s*.17),.021)
    }
  }
  const result=mergeGeometries(pieces)
  pieces.forEach(p=>p.dispose())
  return result
}

export function scenery(scene, invalidate) {
  const haloMap=halo(), particles=dust(scene)
  const boxes=new T.BoxGeometry(), plane=new T.PlaneGeometry()
  const truss=gantry()
  const sets=[], portals=[], selectable=[]
  const rays=new T.Raycaster(), pointer=new T.Vector2(), loader=new T.TextureLoader()
  function box(parent,material,x,y,z,w,h,d) {
    const mesh=new T.Mesh(boxes,material)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    parent.add(mesh)
    return mesh
  }
  for(let i=0;i<chapters.length-1;i++){
    const gate=new T.Group()
    const rim=new T.MeshBasicMaterial({color:accents[i+1],transparent:true})
    const metal=new T.MeshStandardMaterial({color:0x525457,roughness:.29,metalness:.84,transparent:true})
    gate.add(new T.Mesh(truss,metal))
    gate.position.z=-(i+.5)*spacing
    const lamp=new T.SpriteMaterial({map:haloMap,color:accents[i+1],depthWrite:false,blending:T.AdditiveBlending})
    for (const s of [-1,1]) {
      box(gate,rim,s*3.58,2.61,.18,.045,5.22,.06)
      box(gate,rim,s*3.43,.018,0,.027,.025,6)
      const glow=new T.Sprite(lamp)
      glow.position.set(s*3.55,2.67,.26)
      glow.scale.set(1.32,11,1)
      gate.add(glow)
    }
    box(gate,rim,0,5.21,.18,7.2,.04,.06)
    scene.add(gate)
    portals.push({gate,rim,metal,lamp})
  }
  function display(i) {
    const group = new T.Group(), parts=[], maps=[]
    group.position.z=-i*spacing
    const metal=new T.MeshStandardMaterial({color:0x313133,metalness:.88,roughness:.23,transparent:true})
    const rim=new T.MeshBasicMaterial({color:accents[i],transparent:true})
    const list=chapters[i].films
    const choices=i===1?[0,3]:i===2?[2,0]:[1,2]
    for(const side of [-1,1]){
      const mount=new T.Group()
      mount.rotation.y=-side*.44
      const film=list[choices[side===-1?0:1]]
      // Fly the two video walls from twin steel drops, clear of the track.
      box(mount,metal,0,1.88,0,3.4,1.98,.16)
      for (const s of [-1,1]){
        box(mount,metal,s*1.39,7.88,-.02,.022,10.1,.022)
        box(mount,metal,s*1.39,2.913,0,.14,.1,.12)
      }
      box(mount,rim,0,.925,.085,3.26,.013,.01)
      const screen=new T.Mesh(plane,new T.MeshBasicMaterial({transparent:true,toneMapped:false,color:0x191919}))
      screen.position.set(0,1.9,.086)
      screen.scale.set(3.27,1.84,1)
      screen.userData.film=film
      const map=loader.load(asset(film.poster),()=>{
        screen.material.map=map
        screen.material.color.setHex(0xeeeeee)
        screen.material.needsUpdate=true
        invalidate()
      })
      map.colorSpace=T.SRGBColorSpace
      const label=caption(film)
      const overlay=new T.Mesh(plane,new T.MeshBasicMaterial({
        map:label,transparent:true,toneMapped:false,depthWrite:false
      }))
      overlay.position.copy(screen.position)
      overlay.position.z+=.005
      overlay.scale.copy(screen.scale)
      overlay.renderOrder=2
      maps.push(map,label)
      mount.add(screen,overlay)
      group.add(mount)
      parts.push({mount,screen,overlay,side})
      selectable.push(screen)
    }
    scene.add(group)
    sets.push({group,parts,i,metal,rim,maps})
  }
  // Contact and an elongated pool of shadow on the ground.
  const shadows=[0,1].map(index=>{
    const shadow=new T.Mesh(plane,new T.MeshBasicMaterial({
      transparent:true,map:haloMap,depthWrite:false,opacity:index?.82:.96,color:0x020305
    }))
    shadow.rotation.x=-Math.PI/2
    shadow.scale.set(index?1.6:2.3,index?6.5:1.6,1)
    scene.add(shadow)
    return shadow
  })
  function hit(camera,x,y) {
    pointer.set(x,y)
    rays.setFromCamera(pointer,camera)
    return rays.intersectObjects(selectable.filter(m=>m.parent.parent.visible && m.material.opacity>.45),false)[0]?.object.userData.film
  }
  function frame(at, x, z, time, aspect, ratio, walking, tint) {
    particles(time,ratio,tint)
    const active=Math.round(at)
    if(active>0 && active<4 && !sets.some(s=>s.i===active)) display(active)
    const narrow=aspect<1.04
    for(const {group,parts,i,metal,rim} of sets){
      const opacity=1-fade(Math.abs(i-at),.12,.43)
      group.visible=opacity>.015 && (!narrow || walking>.3)
      if(!group.visible) continue
      metal.opacity=rim.opacity=opacity
      for(const {mount,screen,overlay,side} of parts){
        mount.position.set(side*(narrow?2.8:Math.max(3.55,3.14*aspect)),narrow?.55:0,-2.85)
        mount.scale.setScalar(narrow?.63:1)
        overlay.material.opacity=screen.material.opacity=opacity
      }
    }
    for(const [index,{gate,rim,metal,lamp}] of portals.entries()){
      const d=at-index
      const opacity=fade(d,.085,.31)*(1-fade(d,.7,.915))
      gate.visible=opacity>.01
      rim.opacity=metal.opacity=opacity
      lamp.opacity=opacity*.82
    }
    shadows[0].position.set(x,.006,z)
    shadows[1].position.set(x-.23,.004,z+1.23)
    shadows[1].rotation.z=-.19
  }
  return {frame,hit,dispose(){
    haloMap.dispose()
    sets.forEach(s=>s.maps.forEach(m=>m.dispose()))
  }}
}
