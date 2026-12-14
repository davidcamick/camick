import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { PI, sin, cos } = Math
const V = (...p) => new T.Vector3(...p)
const sides = [-1, 1]

// Small linear-space swatches for powder coat, carbon twill and laminated ply.
// The same pattern drives normals via the height derivative of the red channel.
function grain(type, repeatX, repeatY) {
  const n = 64, bytes = new Uint8Array(n*n*4)
  let rng = 461
  for(let y=0; y<n; y++) for(let x=0; x<n; x++){
    rng = (Math.imul(rng, 1664525)+1013904223) >>> 0
    const j = 4*(x+n*y)
    const horizontal = (((x>>3) + (y>>3)) % 4) < 2
    const strand = horizontal ? y : x
    const v = type === 'carbon'
      ? 137 + 44*cos(PI*((strand%8)-3.5)/5) + (horizontal ? 32 : 0) + 13*cos(PI*strand)
      : 210 + 88*(rng / 4294967296 - .5)
    bytes[j]=bytes[j+1]=bytes[j+2]=v
    bytes[j+3]=255
  }
  const map = new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(repeatX,repeatY)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

// Build each part in its working coordinate frame, then reduce it to one
// unanimated, shadow-casting draw per material for the entire equipment kit.
export function cameraRig() {
  const root=new T.Group()
  root.name='Field camera / sound stage'
  const batches=new Map()
  function finish(name, color, metalness, roughness, map, bumpScale=0) {
    const material = new T.MeshStandardMaterial({ color, metalness, roughness })
    material.name=name
    if(map) { material.map=material.bumpMap=map; material.bumpScale=bumpScale }
    batches.set(material,[])
    return material
  }
  const black=finish('Black anodized',0x25262a,.68,.35)
  const painted=finish('Powder coat',0x323336,.36,.52,grain('dust',2,2),.00038)
  const rubber=finish('Grip rubber',0x1c1c1e,.02,.71)
  const carbon=finish('Braided carbon',0x37393d,.39,.36,grain('carbon',4,37),.00014)
  const hardcase=finish('Scuffed flight panel',0x2d2c2c,.13,.6,grain('dust',8,6),.0015)
  const steel=finish('Brushed steel',0xafb0af,.87,.28)
  const nickel=finish('Latch nickel',0xcac9c6,.94,.19)
  const brass=finish('Warm contacts',0xc99a60,.78,.36)
  const mark=finish('Ink and gaffer tape',0xd7d6cd,.03,.72)
  const red=finish('Red anodized',0xb7281d,.39,.36)
  const glass=finish('Multicoated optic',0x192834,.56,.045)
  const lcd=finish('Monitor polarizer',0x101620,.16,.12)
  const indicator=finish('Tally light',0xff3b11,.1,.27)
  indicator.emissive.setHex(0xfa2208); indicator.emissiveIntensity=1.3
  let transform=new T.Matrix4()
  function pose(p,rot,fn) {
    const saved=transform
    const local=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot))
    transform=saved.clone().multiply(local.setPosition(...p))
    fn()
    transform=saved
  }
  function part(mat,g){
    g.applyMatrix4(transform)
    batches.get(mat).push(g.index?g.toNonIndexed():g)
    if(g.index) g.dispose()
  }
  function box(mat,p,d,r=0,rot=[0,0,0]){
    const g=r ? new RoundedBoxGeometry(...d,1,r) : new T.BoxGeometry(...d)
    g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2])
    part(mat,g.translate(...p))
  }
  function tube(mat,a,b,r,n=12,r2=r) {
    const v=V(...b).sub(V(...a)), h=v.length()
    const g=new T.CylinderGeometry(r2,r,h,n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
    part(mat,g.translate(...V(...a).lerp(V(...b),.5).toArray()))
  }
  function wire(mat,points,r,steps=22,n=6) {
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
    part(mat,new T.TubeGeometry(path,steps,r,n,false))
  }
  function bezels(mat,p,outer,inner) {
    const g=new T.RingGeometry(inner,outer,36)
    part(mat,g.rotateY(PI).translate(...p))
  }

  // Broadcast tripod. Each twin-tube upper stage contracts into a single
  // lower stage, with a pinned mid-level spreader and a hinged rubber foot.
  function leg() {
    const R=t=>.066+.496*t, H=t=>1.262-1.215*t
    const pos=(t,x=0,d=0)=>[x,H(t),-R(t)+d]
    const incline=Math.atan2(.496,1.215)
    for(const s of sides) {
      tube(carbon,pos(0,.029*s),pos(.55,.029*s),.0115)
      tube(steel,pos(.038,.029*s),pos(.047,.029*s),.0124)
    }
    tube(carbon,pos(.207),pos(.991),.0152,16)
    tube(black,pos(.76),pos(.984),.0163)
    tube(steel,pos(.773),pos(.781),.0169)
    tube(black,pos(0,-.065),pos(0,.065),.023)
    tube(nickel,pos(0,-.07),pos(0,.07),.013,8)
    box(painted,pos(.014),[.103,.058,.062],.009,[incline,0,0])
    for (const t of [.23,.535,.75]){
      const w=t===.535 ? .109 : t===.75 ? .053 : .091
      box(black,pos(t),[w,.042,.046],.006,[incline,0,0])
      tube(steel,pos(t,-w*.54),pos(t,w*.54),.008,8)
      if (t!==.23) {
        box(painted,pos(t+.015,0,-.027),[w*.79,.064,.014],.004,[incline-.09,0,0])
        box(red,pos(t+.036,0,-.033),[w*.69,.01,.006],.001,[incline-.09,0,0])
      }
    }
    tube(black,[0,.493,-.021],pos(.617),.009)
    tube(steel,[0,.493,-.117],pos(.617),.0068)
    tube(black,pos(.602),pos(.638),.021)
    tube(steel,pos(.62,-.023),pos(.62,.023),.006,8)
    box(rubber,[0,.016,-.562],[.086,.032,.111],.011)
    box(painted,[0,.035,-.562],[.06,.026,.078],.008)
    tube(black,pos(.967),pos(1.012),.021)
    tube(steel,[.044,.04,-.562],[-.044,.04,-.562],.009,8)
    for(const d of [-1,0,1])box(black,[0,.029,-.584+.013*d],[.079,.005,.006])
  }
  for (let i=0;i<3;i++)pose([0,0,0],[0,i*PI*2/3,0],leg)
  tube(black,[0,.464,0],[0,.511,0],.038)
  tube(steel,[0,.46,0],[0,.47,0],.022)
  tube(black,[0,1.161,0],[0,1.276,0],.021,16,.053)
  tube(rubber,[0,1.158,0],[0,1.203,0],.031)
  for (const [base,end,r,mat] of [
    [1.237,1.285,.084,painted],[1.285,1.297,.068,black],
    [1.297,1.305,.071,red],[1.305,1.334,.072,black],[1.334,1.35,.069,painted]
  ]) tube(mat,[0,base,0],[0,end,0],r,30)

  // Fluid head, drag adjusters, locking plate and over-molded pan bar.
  box(black,[0,1.375,0],[.126,.095,.119],.013)
  tube(painted,[-.079,1.39,0],[.079,1.39,0],.062,24)
  for(const s of sides){
    tube(black,[s*.077,1.39,0],[s*.085,1.39,0],.055,24)
    tube(red,[s*.085,1.39,0],[s*.088,1.39,0],.043,20)
    tube(rubber,[s*.088,1.39,0],[s*.108,1.39,0],.035,18)
    tube(nickel,[s*.108,1.39,0],[s*.109,1.39,0],.011,8)
    box(black,[s*.082,1.43,.024],[.016,.07,.032],.004)
  }
  tube(black,[.095,1.387,0],[.154,1.328,.336],.011)
  tube(steel,[.151,1.331,.329],[.176,1.304,.459],.009)
  tube(red,[.15,1.332,.318],[.153,1.328,.335],.013)
  tube(rubber,[.17,1.311,.425],[.193,1.28,.584],.019,16,.022)
  tube(black,[.192,1.282,.577],[.194,1.28,.589],.022)
  box(painted,[0,1.449,0],[.13,.036,.207],.006)
  box(black,[0,1.471,-.026],[.117,.018,.287],.003)
  box(steel,[0,1.479,-.014],[.1,.006,.236])
  box(black,[0,1.485,-.017],[.142,.015,.264],.003)
  for(const s of sides){
    tube(black,[s*.036,1.472,-.309],[s*.036,1.472,.173],.0075)
    tube(steel,[s*.036,1.472,-.31],[s*.036,1.472,-.308],.006)
  }

  // Sensor block, V-lock battery, vents, camera cage and top handle.
  const axis=1.567
  box(painted,[0,axis,.014],[.144,.147,.216],.009)
  box(black,[0,axis,.12],[.139,.149,.028],.006)
  box(painted,[0,axis,.167],[.103,.156,.074],.009)
  box(rubber,[0,axis,.206],[.086,.135,.007],.003)
  box(black,[0,axis+.01,.21],[.068,.085,.003])
  box(mark,[0,axis+.018,.212],[.04,.005,.001])
  for (let i=0;i<4;i++)box(i<3?indicator:painted,[-.015+i*.01,axis+.051,.212],[.006,.003,.002])
  for (const s of sides){
    box(black,[.076*s,axis,.076],[.012,.133,.064],.004)
    for(let i=0;i<13;i++)box(rubber,[.082*s,axis-.044+i*.007,.076],[.002,.003,.048])
    for(const z of [-.082,.038]){
      box(black,[.077*s,axis,z],[.016,.169,.016],.003)
      for(let i=0;i<7;i++)tube(rubber,[s*.085,axis+.021*(i-3),z],[s*.086,axis+.021*(i-3),z],.004,8)
    }
    box(black,[.073*s,axis+.028,-.022],[.006,.041,.079],.002)
    for(let i=0;i<3;i++){
      tube(i===0?red:rubber,[.073*s,axis-.025,-.052+i*.029],[.082*s,axis-.025,-.052+i*.029],.01)
      tube(steel,[.073*s,axis-.053,-.052+i*.029],[.08*s,axis-.053,-.052+i*.029],.005,8)
    }
  }
  box(black,[0,1.648,.003],[.172,.017,.196],.004)
  box(black,[0,1.675,-.046],[.032,.054,.036],.006)
  box(black,[0,1.694,.006],[.03,.021,.201],.005)
  box(rubber,[0,1.696,.042],[.036,.029,.136],.008)
  for (let i=0;i<7;i++) tube(rubber,[0,1.656,-.077+.026*i],[0,1.658,-.077+.026*i],.004,8)
  // Shock mount and short directional microphone.
  tube(black,[.058,1.652,.002],[.072,1.718,-.002],.006)
  tube(black,[.072,1.72,.058],[.072,1.72,-.072],.012)
  tube(rubber,[.072,1.72,-.064],[.072,1.72,-.221],.021,20)
  part(rubber,new T.SphereGeometry(.021,12,8).translate(.072,1.72,-.221))
  for(const z of [-.034,.012])tube(red,[.072,1.72,z],[.072,1.72,z+.006],.014)
  wire(black,[[.072,1.72,.058],[.079,1.705,.117],[.099,1.645,.152],[.1,1.604,.111],[.079,1.604,.111]],.0028)

  // Lens barrel with knurled gears, white engraved index marks, follow focus,
  // flared matte box, annular baffles and a shallow, reflective convex optic.
  const barrel=(material,start,end,r,r2=r)=>tube(material,[0,axis,-start],[0,axis,-end],r,32,r2)
  barrel(steel,.092,.112,.051)
  barrel(black,.11,.158,.056,.059)
  barrel(red,.119,.122,.0578)
  barrel(painted,.156,.227,.062)
  barrel(mark,.177,.185,.063)
  barrel(black,.223,.268,.063,.072)
  barrel(painted,.263,.291,.073)
  for (const [z,r] of [[.132,.059],[.202,.064],[.244,.069]]){
    barrel(rubber,z-.011,z+.011,r)
    for(let i=0;i<56;i++){
      const a=i*PI/28
      box(black,[sin(a)*r,axis+cos(a)*r,-z],[.003,.003,.021],0,[0,0,-a])
      if(z===.202)box(mark,[sin(a)*.062,axis+cos(a)*.062,-.168],[.0014,.001,i%4 ? .004 : .01],0,[0,0,-a])
    }
  }
  tube(black,[-.036,1.472,-.2],[-.086,1.539,-.2],.012)
  tube(black,[-.068,1.547,-.2],[-.109,1.547,-.2],.022)
  tube(mark,[-.109,1.547,-.2],[-.129,1.547,-.2],.036)
  tube(rubber,[-.129,1.547,-.2],[-.144,1.547,-.2],.031)
  barrel(black,.289,.291,.078)
  bezels(black,[0,axis,-.292],.071,.057)
  bezels(steel,[0,axis,-.293],.068,.067)
  const lens=new T.SphereGeometry(.057,28,10,0,PI*2,0,PI/2)
  lens.scale(1,.16,1).rotateX(-PI/2).translate(0,axis,-.292)
  part(glass,lens)
  for(const s of sides){
    box(black,[s*.097,axis,-.316],[.004,.161,.068],.001,[0,-s*.33,0])
    box(black,[0,axis+s*.078,-.316],[.219,.004,.068],.001,[s*.22,0,0])
    box(painted,[s*.109,axis,-.35],[.006,.18,.009])
    box(painted,[0,axis+s*.087,-.35],[.22,.006,.009])
    tube(steel,[.094*s,axis+.088,-.344],[.113*s,axis+.088,-.344],.005,8)
  }
  box(black,[0,axis+.103,-.392],[.238,.004,.105],.001,[.254,0,0])

  // Seven-inch monitor on an articulated arm, angled toward the operator.
  tube(black,[-.062,1.65,.028],[-.132,1.735,-.023],.009)
  tube(black,[-.132,1.735,-.023],[-.163,1.775,.021],.009)
  for(const p of [[-.132,1.735,-.023],[-.163,1.775,.021]])part(painted,new T.SphereGeometry(.015,12,8).translate(...p))
  pose([-.164,1.817,.028],[.18,.34,0],()=>{
    box(black,[0,0,0],[.191,.118,.028],.006)
    box(painted,[0,0,-.019],[.102,.086,.017],.004)
    box(lcd,[0,.005,.015],[.169,.094,.003])
    box(rubber,[0,.056,.043],[.19,.004,.067])
    for(const s of sides){
      box(rubber,[s*.092,0,.042],[.003,.11,.063])
      for(let i=0;i<6;i++)box(rubber,[s*.068,-.038+.014*i,-.014],[.023,.006,.004])
    }
    for(let i=0;i<6;i++)box(i===5?indicator:painted,[-.04+i*.016,-.051,.015],[.01,.004,.004])
    tube(brass,[.094,-.016,-.003],[.113,-.016,-.003],.005)
  })
  wire(rubber,[[-.057,1.795,-.012],[-.029,1.785,-.009],[-.05,1.698,.009],[-.115,1.651,.09],[-.079,1.591,.107]],.0031)

  // Laminated road case with inset butterfly latches, extruded edge guards
  // and a collapsible wire handle. The lid is deliberately slightly proud.
  pose([.821,0,.193],[0,-.105,0],()=>{
    const w=.281,d=.211
    box(hardcase,[0,.161,0],[w*2,.278,d*2],.007)
    box(hardcase,[0,.355,0],[w*2,.102,d*2],.006)
    for(const y of [.033,.294,.312,.399]){
      for(const s of sides){
        box(steel,[0,y,d*s],[2*w,.012,.009])
        box(steel,[w*s,y,0],[.009,.012,d*2])
      }
    }
    for(const sx of sides)for(const sz of sides){
      const x=sx*w,z=sz*d
      box(steel,[x,.216,z],[.017,.368,.017],.003)
      tube(rubber,[x*.84,0,z*.8],[x*.84,.03,z*.8],.025)
      for(const y of [.037,.395]){
        box(nickel,[x*.972,y,z*.961],[.052,.044,.052],.009)
      }
      for(const off of [.12,.305]) {
        tube(nickel,[x*.97,off,z],[x*.97,off,z+sz*.009],.005,8)
      }
    }
    for(const s of sides){
      const x=s*.188
      box(steel,[x,.299,.217],[.088,.122,.008],.004)
      box(rubber,[x,.299,.222],[.071,.103,.006],.003)
      box(steel,[x,.287,.225],[.032,.078,.011],.005)
      tube(nickel,[x-.022,.314,.229],[x+.022,.314,.229],.007)
      box(nickel,[x,.279,.235],[.057,.018,.006],.003,[0,0,-.16*s])
      box(steel,[x,.305,-.216],[.08,.092,.008],.004)
      tube(nickel,[x-.038,.304,-.221],[x+.038,.304,-.221],.008)
      for(const k of sides){
        tube(nickel,[x+k*.035,.248,.219],[x+k*.035,.248,.224],.004,8)
        tube(nickel,[x+k*.035,.348,.219],[x+k*.035,.348,.224],.004,8)
      }
    }
    box(steel,[0,.171,.215],[.201,.099,.01],.004)
    box(black,[0,.171,.222],[.184,.08,.009],.004)
    wire(nickel,[[-.078,.196,.226],[-.068,.148,.241],[0,.145,.24],[.068,.148,.241],[.078,.196,.226]],.006,14,8)
    tube(rubber,[-.056,.144,.241],[.056,.144,.241],.013)
    box(mark,[.109,.407,.094],[.193,.001,.048],0,[0,.103,0])
    for(let i=0;i<7;i++)box(black,[.044+i*.008,.408,.102-i*.001],[i%3 ? .003 : .006,.001,.026],0,[0,.103,0])
  })

  // A loose continuous XLR coil with both tails on the floor.
  const cable=[[-.661,.012,.199],[-.584,.007,.237],[-.474,.007,.479]]
  for(let i=0;i<=56;i++){
    const a=i*PI/7, r=.185+.011*sin(.79*a)
    cable.push([-.267-r*cos(a),.007+i*.00089,.553+.918*r*sin(a)])
  }
  cable.push([-.467,.043,.433],[-.399,.013,.32],[-.252,.008,.265],[-.197,.011,.283])
  wire(rubber,cable,.0053,175,6)
  tube(black,[-.658,.012,.201],[-.723,.012,.176],.012)
  tube(nickel,[-.721,.012,.177],[-.748,.012,.166],.011)
  tube(rubber,[-.201,.011,.282],[-.151,.011,.3],.011)
  tube(steel,[-.152,.011,.3],[-.112,.011,.316],.011)
  box(black,[-.087,.033,.554],[.047,.066,.038],.003)

  for(const [material,geometries] of batches){
    if(!geometries.length) continue
    const geometry=mergeGeometries(geometries)
    const mesh = new T.Mesh(geometry,material)
    mesh.name=material.name
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
    for(const source of geometries)source.dispose()
  }
  return root
}
