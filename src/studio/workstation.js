import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos, PI } = Math
const Y = new T.Vector3(0, 1, 0)
const V = p => new T.Vector3(...p)

// Concentric walnut growth bands and pores. The top, end bevels and edge
// faces share coordinates so each board reads as one piece of timber.
function timber() {
  const w = 768, h = 384, pixels = new Uint8Array(w * h * 4)
  let seed = 41
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let j = 0; j < h; j++) {
    const fiber = random() * .07
    for (let i = 0; i < w; i++) {
      const r = j + 3.4 * sin(i / 144 + j / 72) + 1.8 * sin(i / 69 - j / 32) + .7 * sin(i / 23 + j / 11)
      const ring = r * .55 + 3 * sin(r / 12)
      const t = .94 + .06 * sin(ring) + .036 * sin(2 * ring) + fiber + .058 * sin(r * 5.4)
        - .13 * Math.max(0, sin(r * 9) - .45) + (random() - .5) * .1
      const idx = (j * w + i) * 4
      pixels[idx] = 140 * t
      pixels[idx + 1] = 91 * t
      pixels[idx + 2] = 59 * t
      pixels[idx + 3] = 255
    }
  }
  const map = new T.DataTexture(pixels, w, h)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

// The monitor has its own authored pixels. This is a material on the
// display glass, with no remote asset or screen capture.
function editor() {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null
  if (!canvas) return null
  const w = canvas.width = 1920, h = canvas.height = 800
  const g = canvas.getContext('2d')
  const rect = (x,y,a,b,color) => {g.fillStyle = color; g.fillRect(x,y,a,b)}
  const label = (x,y,text,color='#ccd6df',size=16) => {
    g.font = size + 'px ui-monospace, monospace'
    g.fillStyle = color
    g.fillText(text,x,y)
  }
  const gold = '#e2af66', cyan = '#55bfcc', green = '#65c8a5', gray='#818895'
  rect(0,0,w,h,'#0b1016')
  rect(0,0,w,34,'#262b31')
  ;['#e5876a',gold,green].forEach((c,i)=>{g.fillStyle=c;g.beginPath();g.arc(20+i*19,17,5,0,2*PI);g.fill()})
  label(106,23,'CAMICK    /    Feed Bama    /    Premiere Pro', '#e1e4e6',17)
  label(1550,23,'01:06:43:17    ·    29.97 FPS',gray,16)
  for(const [x,b,n] of [[0,595,'01   PLAY INDEX'],[601,900,'02   PROGRAM'],[1507,413,'03   INSPECTOR']]){
    rect(x,40,b,429,'#161b23')
    rect(x,40,b,41,'#212831')
    label(x+18,67,n)
  }
  rect(622,96,857,321,'#0b0f14')
  g.fillStyle='#f9f4e8'
  g.font='900 133px Arial, sans-serif'
  g.textAlign='center'
  g.fillText('CAMICK',1050,294)
  label(1050,338,'A L A B A M A     /     F O O T B A L L',gold,16)
  g.textAlign='left'
  rect(625,430,851,3,gray);rect(625,430,273,3,gold)
  label(630,456,'00:00:34:02',cyan);label(1010,456,'◀    ▷    ▶',gray)
  label(1360,456,'00:01:54:12')
  label(18,112,'//  cut selection',gray)
  const code = [
    'const feed = await sequence.active()',
    'const plays = feed.byQuarter(2)',
    '  .filter(p => p.yards >= 20)',
    '  .sort((a, b) => b.yards - a.yards)',
    '',
    'for (const play of plays) {',
    '  const mark = play.timecode',
    '  await sequence.insert({',
    '    in: mark - leadIn,',
    '    out: mark + follow,',
    '    track: "A-CAM",',
    '    label: play.name',
    '  })',
    '}'
  ]
  code.forEach((line,i)=>{
    if(i===7)rect(6,293,583,24,'#213440')
    label(16,144+i*24,String(i+1).padStart(2,'0'),gray)
    label(62,144+i*24,line,[cyan,'#dee2e4',gold,green][i%4],18)
  })
  const scope=g.createLinearGradient(0,110,0,340)
  scope.addColorStop(0,'#dbaa75');scope.addColorStop(.5,'#59b8b8');scope.addColorStop(1,'#3c6678')
  for(let i=0;i<360;i++) {
    const t=sin(i*.05)*.25+.35
    const a=25+90*t+66*Math.abs(sin(i*8.955)*cos(i*.77))
    g.fillStyle=scope
    g.fillRect(1530+i,142+56*sin(i*.05)+16*sin(i*.3),1,a)
  }
  for(let i=0;i<4;i++) {
    const y=337+i*33
    label(1528,y,['Contrast','Gain','Lift','Saturation'][i],gray)
    rect(1655,y-8,225,3,'#444b56');rect(1750+44*sin(i*19.5),y-13,6,14,cyan)
  }
  rect(0,477,w,320,'#181d26')
  label(20,505,'SEQUENCE     /     2027 COVER REEL')
  for(let i=0;i<36;i++) {
    const x=130+46*i
    rect(x,529,1,257,'#343944')
    if(i%5===0)label(x+5,547,'00:'+String(i*3).padStart(2,'0'),gray,12)
  }
  for(let track=0;track<5;track++){
    const y=559+track*44
    label(28,y+23,['V3','V2','V1','A1','A2'][track],gray,16)
    let x=130
    for(let i=0;x<1770;i++){
      const length=Math.min(42+Math.floor(Math.abs(sin(i*42.7+track*3.6))*139),1785-x)
      if(track>1||sin(i*3+track)>.02){
        const color=[gold,'#7498bf','#4f93ba','#458d7e','#478e66'][track]
        rect(x,y,length-3,37,color)
        rect(x,y,length-3,3,'#d8ecff77')
        if(track>2)for(let k=3;k<length-4;k+=2){
          const amp=Math.abs(12*sin(k*13.2)*cos(k*.37))+2
          rect(x+k,y+19-amp,1,amp*2,'#204944')
        }
      }
      x+=length
    }
  }
  rect(653,521,2,261,'#fff5bf')
  for(let j=0;j<4;j++)for(let k=0;k<19-j*2;k++){
    rect(1820+j*19,760-k*12,13,8,k>15?gold:green)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function workstation() {
  const root = new T.Group()
  root.name = 'Editing suite'
  const batches = new Map()
  const mat=(color,roughness=.5,metalness=0,props={}) =>
    new T.MeshStandardMaterial({color,roughness,metalness,...props})
  const black=mat(0x171819,.48,.23), iron=mat(0x323437,.32,.72)
  const rubber=mat(0x101113,.83), charcoal=mat(0x252525,.72)
  const aluminum=mat(0xb4b5b3,.31,.86), chrome=mat(0xc6c5bf,.18,.95)
  const brass=mat(0xb78649,.32,.81), ivory=mat(0xc2bfae,.5,.09)
  const paper=mat(0xe7dfca,.72), clay=mat(0x80412e,.75)
  const dark=mat(0x070707,.81)
  const walnut=mat(0xffffff,.37,.04,{map:timber()})
  const frost=mat(0xffe2b3,.31,.05,{emissive:0xffbc74,emissiveIntensity:3.6})
  const jade=mat(0x9ceeb8,.2,.02,{emissive:0x43df9c,emissiveIntensity:1.15})
  const world=new T.Matrix4()
  function put(m,geo,p=[0,0,0],turn=[0,0,0]) {
    const q = turn.isQuaternion ? turn : new T.Quaternion().setFromEuler(new T.Euler(...turn))
    const placement=new T.Matrix4().makeRotationFromQuaternion(q).setPosition(...p)
    geo.applyMatrix4(placement.premultiply(world))
    if(!batches.has(m))batches.set(m,[])
    batches.get(m).push(geo.index ? geo.toNonIndexed() : geo)
  }
  const local=(p,angle,make)=>{
    const parent=world.clone()
    world.multiply(new T.Matrix4().makeRotationY(angle).setPosition(...p))
    make()
    world.copy(parent)
  }
  const box=(m,pos,dims,bevel=0,turn=[0,0,0]) =>
    put(m,bevel ? new RoundedBoxGeometry(...dims,1,bevel) : new T.BoxGeometry(...dims),pos,turn)
  const rod=(m,a,b,r,tip=r,n=14)=>{
    const axis=V(b).sub(V(a))
    const q=new T.Quaternion().setFromUnitVectors(Y,axis.clone().normalize())
    put(m,new T.CylinderGeometry(tip,r,axis.length(),n),V(a).lerp(V(b),.5).toArray(),q)
  }
  const ball=(m,p,scale,n=15)=>put(m,new T.SphereGeometry(1,n,9).scale(...scale),p)
  const curve=(m,coords,r,steps=18,sides=6)=>{
    const line=new T.CatmullRomCurve3(coords.map(V))
    put(m,new T.TubeGeometry(line,steps,r,sides,false))
  }
  const rim=(m,p,r,t,n=32,turn=[0,0,0])=>put(m,new T.TorusGeometry(r,t,7,n),p,turn)

  // Staved slab, a pair of welded trestles and a rear cable chase.
  for(let k=0;k<5;k++){
    const z=-.448+k*.2
    const geo=new RoundedBoxGeometry(3.2,.059,.1995,2,.003)
    const {position,uv}=geo.attributes
    for(let j=0;j<position.count;j++){
      uv.setXY(j,.025+position.getX(j)*.285+.46+.015*k,
        .05+(position.getZ(j)+z+.55)*.87+position.getY(j)*.12)
    }
    put(walnut,geo,[0,.7305,z])
  }
  for (const s of [-1,1]) {
    const x=1.34*s
    for (const z of [-.432,.335]){
      const shift=z>0?.114:-.114
      box(black,[x,.366,z-shift/2],[.079,.682,.047],.006,[-Math.sign(shift)*.17,0,0])
      rod(rubber,[x,0,z],[x,.034,z],.033)
      box(iron,[x,.035,z],[.083,.015,.06],.002)
    }
    box(black,[x,.68,-.048],[.1,.044,.803],.005)
    box(black,[x,.168,-.048],[.045,.053,.674],.004)
    box(iron,[0,.674,s*.246-.048],[2.665,.051,.046],.004)
  }
  box(black,[0,.615,-.405],[2.33,.061,.135],.006)
  box(iron,[0,.66,-.462],[2.33,.085,.011],.003)
  curve(rubber,[[.68,.63,-.44],[1.19,.52,-.44],[1.32,.44,-.38],[1.33,.07,-.497],[1.16,.018,-.55],[.84,.012,-.58]],.008)

  // Articulated gas-spring monitor arm and ultrawide anodized chassis.
  const monitorMap=editor()
  const panel=mat(0x161a20,.19,.22,{
    emissive:0xffffff,emissiveIntensity:monitorMap?1.18:.07,emissiveMap:monitorMap
  })
  box(iron,[-.26,.762,-.49],[.145,.031,.107],.007)
  rod(aluminum,[-.26,.764,-.49],[-.26,1.057,-.49],.032)
  rod(iron,[-.26,.96,-.49],[.09,1.095,-.43],.035)
  rod(black,[.09,1.095,-.43],[0,1.24,-.275],.036)
  box(black,[0,1.24,-.25],[.19,.165,.07],.015)
  box(iron,[0,1.24,-.222],[1.19,.512,.039],.013)
  box(black,[0,1.24,-.201],[1.187,.509,.009],.004)
  put(panel,new T.PlaneGeometry(1.167,.48625),[0,1.242,-.1958])
  box(frost,[.54,.991,-.196],[.008,.0017,.001])
  curve(rubber,[[.14,1.15,-.249],[.18,.964,-.375],[.047,.814,-.444],[-.27,.792,-.564],[-.23,.627,-.572],[0,.631,-.459]],.005)

  // Studio speakers with recessed woofers, rubber suspension and silk domes.
  for (const s of [-1,1]) local([s*.836,.76,-.198],-s*.255,()=>{
    box(rubber,[0,.016,0],[.203,.032,.228],.006)
    box(black,[0,.227,0],[.253,.392,.255],.022)
    box(charcoal,[0,.231,.124],[.235,.357,.017],.008)
    rod(dark,[0,.162,.125],[0,.162,.137],.102,.102,36)
    rim(iron,[0,.162,.138],.095,.005)
    rim(rubber,[0,.162,.143],.081,.011)
    rod(charcoal,[0,.162,.138],[0,.162,.148],.029,.072,36)
    ball(rubber,[0,.162,.148],[.034,.034,.012])
    rod(black,[0,.322,.128],[0,.322,.14],.056,.056,32)
    rim(iron,[0,.322,.14],.051,.003)
    ball(aluminum,[0,.322,.138],[.022,.022,.012])
    rim(black,[0,.322,.143],.024,.003)
    for(const dx of [-.094,.094])for(const dy of [.068,.391])
      rod(iron,[dx,dy,.131],[dx,dy,.135],.0035,.0035,8)
    box(jade,[0,.051,.134],[.015,.002,.002])
    curve(rubber,[[0,.096,-.105],[-.018,.039,-.216],[.04,.004,-.34],[0,-.114,-.366],[-.095,-.14,-.259]],.005)
  })

  // Compact aluminum editing computer, ventilation slot and two USB-C sockets.
  local([.693,.76,.167],-.034,()=>{
    rod(rubber,[0,0,0],[0,.011,0],.058,.06,26)
    box(aluminum,[0,.035,0],[.143,.052,.143],.012)
    box(dark,[0,.011,0],[.132,.005,.129],.002)
    for(const x of [-.043,-.026])box(black,[x,.031,.0713],[.009,.003,.002],.001)
    rod(black,[.038,.031,.070],[.038,.031,.073],.002)
    ball(frost,[.053,.031,.071],[.001,.001,.001],8)
    curve(black,[[.016,.035,-.065],[.012,.014,-.124],[-.12,.004,-.217],[-.337,.005,-.511],[-.435,.004,-.725],[-.51,-.14,-.699]],.003)
  })

  box(charcoal,[.043,.762,.205],[.957,.004,.419],.002)
  local([-.056,.764,.244],-.04,()=>{
    box(aluminum,[0,.005,0],[.407,.011,.134],.005)
    box(black,[0,.011,0],[.398,.005,.124],.002)
    for(let row=0;row<6;row++){
      const cols=row===5?9:row===0?17:16
      const start=row===5?-.1875:-.188
      let offset=start
      for(let k=0;k<cols;k++){
        const step=row===5?(k===3?.152:.028):.376/cols
        const size=step-.002
        const x=offset+step/2,z=-.048+row*.0192
        box(k===0 && row===0?clay:ivory,[x,.016,z],[size,.008,.017],.002)
        if(step<.04)box(charcoal,[x,.0202,z],[.003,.0005,.0015])
        offset+=step
      }
    }
  })
  local([.277,.764,.236],.12,()=>{
    ball(black,[0,.009,0],[.033,.009,.058])
    ball(ivory,[0,.017,0],[.034,.017,.058])
    box(rubber,[0,.033,-.017],[.002,.0017,.029])
    rod(iron,[-.003,.03,-.014],[.003,.03,-.014],.006)
  })

  // Offset brass drafting lamp with counterbalance springs.
  local([-1.29,.76,-.154],.19,()=>{
    rod(iron,[0,0,0],[0,.025,0],.132,.125,32)
    rod(brass,[0,.025,0],[0,.03,0],.122,.118,32)
    const ankle=[0,.108,0], elbow=[-.162,.552,.015], head=[.154,.734,.086]
    rod(black,[0,.03,0],ankle,.023)
    for(const s of [-1,1]){
      const push=p=>[p[0],p[1],p[2]+s*.013]
      rod(iron,push(ankle),push(elbow),.011)
      rod(iron,push(elbow),push(head),.009)
      rod(brass,[-.052,.111,s*.015],[-.126,.356,s*.015],.005)
    }
    for(const [x,y,z] of [ankle,elbow,head]){
      rod(brass,[x,y,z-.03],[x,y,z+.03],.025)
      rod(black,[x,y,z+.03],[x,y,z+.035],.009)
    }
    const lip=[.235,.55,.18]
    const direction=V(head).sub(V(lip)).normalize()
    rod(iron,head,[.167,.701,.103],.039)
    rod(black,[.167,.701,.103],lip,.041,.129,36)
    rod(brass,lip,V(lip).addScaledVector(direction,-.006).toArray(),.13,.13,36)
    rod(frost,V(lip).addScaledVector(direction,-.006).toArray(),V(lip).addScaledVector(direction,-.008).toArray(),.122,.122,36)
    curve(black,[[0,.112,-.014],[-.208,.501,-.028],[-.185,.595,-.009],[.112,.753,.05],head],.004)
  })
  // A pair of paper notebooks within reach.
  for(const [level,angle,cover] of [[0,-.074,black],[.027,.05,clay]])
    local([1.26,.76+level,.17],angle,()=>{
      box(cover,[0,.013,0],[.189,.026,.256],.004)
      box(paper,[.002,.013,.002],[.187,.018,.253])
      box(cover,[0,.025,0],[.191,.002,.256])
      box(brass,[0,.0265,-.057],[.062,.0008,.002])
    })

  makeChair()
  function makeChair() {
    // A tensioned backrest calculated on a double-curved surface. Real
    // perforations resolve up close, with mips blending to woven fabric.
    const pixels=new Uint8Array(16*16*4)
    for(let i=0;i<256;i++){
      const x=i%16,y=Math.floor(i/16),thread=x<4||y<7
      const c=x===0||y===0?90:x<4?51:34
      pixels.set([c,c,c+1,thread?255:0],i*4)
    }
    const weave=new T.DataTexture(pixels,16,16)
    weave.wrapS=weave.wrapT=T.RepeatWrapping
    weave.repeat.set(74,114)
    weave.minFilter=T.LinearMipmapLinearFilter
    weave.magFilter=T.LinearFilter
    weave.generateMipmaps=true
    weave.colorSpace=T.SRGBColorSpace
    weave.needsUpdate=true
    const fabric=mat(0xffffff,.78,.04,{map:weave,alphaTest:.44,side:T.DoubleSide})
    local([-.13,0,1.003],-.36,()=>{
      for(let i=0;i<5;i++){
        const a=i*PI*.4+.2
        local([0,0,0],a,()=>{
          rod(iron,[0,.124,0],[0,.079,.317],.027,.014)
          rod(iron,[0,.044,.317],[0,.082,.317],.012)
          for(const s of [-1,1]){
            rod(rubber,[s*.005,.032,.317],[s*.022,.032,.317],.032,.032,16)
            rod(iron,[s*.018,.032,.317],[s*.023,.032,.317],.022,.022,16)
          }
        })
      }
      rod(black,[0,.078,0],[0,.285,0],.051,.043,20)
      rod(chrome,[0,.28,0],[0,.394,0],.032)
      box(iron,[0,.403,0],[.285,.077,.343],.019)
      box(black,[0,.439,0],[.503,.056,.452],.026)
      put(charcoal,new RoundedBoxGeometry(.515,.074,.467,3,.035),[0,.481,-.01])
      const back=(u,t)=>[
        u*(.211+.038*sin(t*PI*.85)-.016*t*t),
        .473+.588*t-.023*u*u*t,
        .229+.138*t-.048*u*u-.055*Math.exp(-((t-.25)**2)*31)
      ]
      const sheet=new T.PlaneGeometry(1,1,20,26)
      const pos=sheet.attributes.position
      for(let i=0;i<pos.count;i++)pos.setXYZ(i,...back(2*pos.getX(i),pos.getY(i)+.5))
      sheet.computeVertexNormals()
      put(fabric,sheet)
      for(const s of [-1,1]){
        curve(black,Array.from({length:11},(_,k)=>back(s,k/10)),.016,24,9)
        curve(iron,[[0,.391,.09],[s*.09,.434,.233],[s*.172,.54,.263],back(s,.51)],.016)
        rod(iron,[s*.174,.416,0],[s*.267,.431,0],.024)
        rod(black,[s*.267,.431,0],[s*.272,.682,0],.022,.016)
        box(rubber,[s*.272,.692,0],[.077,.036,.252],.016)
      }
      for(const t of [0,1])curve(black,Array.from({length:11},(_,k)=>back(k/5-1,t)),.016,22,9)
      rod(iron,[.156,.405,.053],[.238,.377,.009],.006)
      box(black,[.234,.372,.005],[.029,.017,.075],.007)
    })
  }

  for(const [material,pieces] of batches){
    const merged=mergeGeometries(pieces)
    const item=new T.Mesh(merged,material)
    item.name=material===panel?'Development display':'Studio equipment'
    item.castShadow=material!==panel && material!==jade && material!==frost
    item.receiveShadow=true
    root.add(item)
    for(const g of pieces)g.dispose()
  }
  return root
}
