import { createDisplays } from './screens.js'
import { textureCanvas } from '../world/textureCanvas.js'
import { stampMark } from './geometry.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// All dimensions in metres. The CDJs face upstage (-Z) while the PA faces the pit (+Z).
const PI = Math.PI
const sides = [-1, 1]
const V = (x, y, z) => new T.Vector3(x, y, z)
const matrix = (x, y, z, rx = 0, ry = 0, rz = 0) =>
  new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
function randomStream() {
  let seed = 202512
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// Close-up surfaces. Small decals, vents and LED module backs
// share one atlas so a rack full of labelled equipment takes a single draw.
function artwork(marks) {
  const rand = randomStream()
  const canvas = textureCanvas(2048,2048)
  const c = canvas.getContext('2d')
  const uv = {}
  function tile(id, x, y, w, h, paint) {
    uv[id] = [(x + 2) / 2048, 1 - (y + h - 2) / 2048, (w - 4) / 2048, (h - 4) / 2048]
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    c.fillStyle = '#111416'
    c.fillRect(0, 0, w, h)
    paint(w, h)
    c.restore()
  }
  const rect = (x, y, w, h, fill) => {
    c.fillStyle = fill
    c.fillRect(x, y, w, h)
  }
  const text = (msg, x, y, size, color = '#ced5d9') => {
    c.fillStyle = color
    c.font = 'bold ' + size + 'px monospace'
    c.fillText(msg, x, y)
  }
  function grille(w, h) {
    rect(0, 0, w, h, '#42464a')
    for (const s of sides) {
      const x = w * (0.5 + s * 0.27),
        y = h * 0.5,
        r = Math.min(h * 0.45, w * 0.22)
      const grad = c.createRadialGradient(x, y, 0, x, y, r)
      for (const [d, p] of [
        [0, 42],
        [0.27, 24],
        [0.31, 57],
        [0.76, 26],
        [0.86, 60],
        [0.94, 15],
        [1, 58],
      ]) {
        grad.addColorStop(d, 'rgb(' + p + ',' + p + ',' + p + ')')
      }
      c.fillStyle = grad
      c.beginPath()
      c.arc(x, y, r, 0, 2 * PI)
      c.fill()
    }
    // Staggered perforations with a thin highlight on the lower lip.
    for (let j = 0; j < h; j += 8) {
      c.beginPath()
      for (let i = j % 16 ? 4 : 0; i < w; i += 9) {
        c.moveTo(i + 3.4, j)
        c.arc(i, j, 3.4, 0, 2 * PI)
      }
      c.fillStyle = '#0b0d10'
      c.fill()
      c.strokeStyle = '#52565a'
      c.stroke()
    }
    rect(w / 2 - 34, h - 50, 68, 36, '#111')
    stampMark(c, marks.td, w / 2, h - 32, 56, 31)
  }
  tile('array', 0, 0, 1024, 352, grille)
  tile('sub', 0, 352, 1024, 576, grille)
  tile('wedge', 0, 928, 512, 320, grille)
  tile('panel', 512, 928, 512, 512, (w, h) => {
    rect(0, 0, w, h, '#292b32')
    for (const x of [18, 276]) {
      for (const y of [18, 276]) {
        rect(x, y, 218, 218, '#14161a')
        rect(x + 6, y + 6, 206, 206, '#202226')
        for (let v = y + 19; v < y + 200; v += 14) rect(x + 16, v, 186, 6, '#0c0d0f')
      }
    }
    for (const x of [12, 250, 486])
      for (const y of [12, 250, 486]) {
        rect(x, y, 11, 11, '#727478')
        rect(x + 2, y + 2, 7, 7, '#151618')
      }
  })
  // The recessed powder-coated player deck. Each scale and contact shadow
  // aligns to the corresponding three-dimensional fader, button or wheel.
  tile('player',1024,0,768,640,(w,h)=>{
    rect(0,0,w,h,'#16181c')
    for (let j=0; j<h; ++j)
      rect(0,j,w,1,'rgba(219,227,246,'+(.016*rand())+')')
    const X=x=>w*(.5+x/.334)
    const Z=z=>h*((z+.06)/.303)
    const dot=(x,z,r,color)=>{
      c.fillStyle=color
      c.beginPath()
      c.ellipse(X(x),Z(z),r*w/.334,r*h/.303,0,0,2*PI)
      c.fill()
    }
    dot(0,.074,.1095,'#43474b')
    dot(0,.074,.108,'#07090d')
    for (let i=0; i<2; i++) dot(-.132,.132+.069*i,.0235,'#08090c')
    for (const x of [-.158,.158]) for (const z of [-.047,.231]) {
      dot(x,z,.004,'#0c0d0f')
      dot(x,z,.0024,'#666c78')
      rect(X(x)-4,Z(z)-1,8,2,'#1f2024')
    }
    text('VINYL',X(-.152),Z(-.022),15)
    text('SEARCH',X(-.154),Z(.028),14)
    text('CUE',X(-.138),Z(.105),14)
    text('TEMPO',X(.123),Z(.014),14)
    text('SYNC',X(.127),Z(-.027),14)
    text('0',X(.112),Z(.121),14)
    for(let k=-8;k<=8;k++){
      const y=Z(.119+.011*k)
      const len=k%4?10:20
      rect(X(.132)-len,y,len,k%4?1:2,'#b2b4ba')
      rect(X(.148),y,len,k%4?1:2,'#b2b4ba')
    }
    rect(X(.134),Z(.024),.012*w/.334,.19*h/.303,'#050608')
  })
  tile('keypad', 1536, 640, 512, 272, () => {
    rect(0, 0, 512, 272, '#777d82')
    for (let j = 0; j < 6; j++) {
      const keys=['1234567890-+=','QWERTYUIOP[]','ASDFGHJKL;','ZXCVBNM,.'][j-1]
      for (let i = 0; i < 15; i++) {
        rect(14+i*32,12+j*29,29,26,'#161719')
        if (keys && keys[i-1]) text(keys[i-1],24+i*32,28+j*29,9)
      }
    }
    rect(14+4*32,12+5*29,221,26,'#161719')
    rect(148, 191, 216, 76, '#696c70')
    rect(150, 193, 212, 72, '#84888d')
  })
  tile('mixer',1024,912,512,608,()=>{
    rect(0,0,512,608,'#191b20')
    text('FOUR CHANNEL MIXER',151,25,17)
    for (let i=0;i<4;i++) {
      const x=256+(i-1.5)*512*.06/.342
      rect(x-44,37,1,484,'#36393d')
      for (let j=0;j<5;j++){
        const y=304+(-.183+.05*j)*608/.487
        c.beginPath()
        c.arc(x,y,23,.72*PI,2.28*PI)
        c.strokeStyle=j===4?'#e6ad59':'#aabbc7'
        c.lineWidth=1.6
        c.stroke()
        rect(x-1,y-26,2,6,'#f3f5fe')
        text(['TRIM','HI','MID','LOW','FILTER'][j],x-17,y+31,9)
      }
      text('CH'+(i+1),x-11,372,12)
      for(let k=0;k<=10;k++){
        const y=304+(.158-.0098*k)*608/.487
        const len=k%5 ? 24:40
        rect(x-len/2,y,len,1.5,'#a9b0b9')
        if(!(k%5))text(String(k),x+24,y+3,10)
      }
      rect(x-5,376,10,130,'#040508')
      rect(x-2,378,1,126,'#393e42')
      text('A  •  B',x-23,524,11)
    }
    text('A',44,570,18)
    text('B',454,570,18)
    for(let k=0;k<21;k++) rect(256+(k-10)*18,542,2,k%5 ? 9:16,'#c9ccd1')
    rect(71,559,370,12,'#060608')
    rect(73,561,366,1,'#323438')
  })
  tile('rack', 1536, 912, 512, 128, () => {
    text('SYSTEM', 14, 52, 23)
    text('DISTRIBUTION', 14, 84, 17)
    for (let i = 166; i < 385; i += 7) rect(i, 19, 4, 87, '#030405')
    rect(404, 28, 71, 58, '#070b0e')
  })
  for (const [i, label] of [
    null,
    'MON  01',
    'PATCH  A',
    'POWER',
    'VIDEO',
    'STAGE R',
    'STAGE L',
    'RF  02',
  ].entries()) {
    tile('id' + i, 1536, 1040 + 102 * i, 512, 102, () => {
      rect(0, 0, 512, 102, '#dfddd4')
      if (label) text(label, 24, 76, 72, '#14171a')
      else stampMark(c, marks.dark, 256, 51, 414, 78)
    })
  }
  tile('tape', 0, 1248, 512, 96, () => {
    c.transform(1, 0, -0.65, 1, 0, 0)
    for (let i = 0; i <= 640; i += 120) rect(i, 0, 60, 96, '#f7c13d')
  })
  tile('cue', 0, 1440, 448, 576, () => {
    rect(0, 0, 448, 576, '#dcdacf')
    stampMark(c, marks.dark, 157, 41, 266, 52)
    text('STAGE    /    SHOW CUES', 25, 100, 24, '#14171b')
    for (const [i, name] of [
      'PRESET',
      'HOUSE OUT',
      'INTRO',
      'LX  1',
      'LX  2',
      'DROP',
      'CO2',
      'ENCORE',
      'WALK OUT',
    ].entries()) {
      const y = 154 + 45 * i
      if (i === 6 || i === 1) rect(18, y - 29, 400, 35, '#f9dd5a')
      rect(20, y + 11, 404, 2, '#56585a')
      text('0' + (i + 1) + '   ' + name, 28, y, 22, '#17191b')
      text(i % 2 ? 'GO' : 'STBY', 342, y, 22, '#18191a')
    }
  })
  // Flight-case laminate, abrasion at the edges and scuffs from load-ins.
  tile('laminate', 704, 1520, 832, 528, (w, h) => {
    rect(0,0,w,h,'#29292f')
    for (let y=0; y<h; y+=6) {
      for (let x=0; x<w; x+=6) {
        rect(x+(y%12 ? 3 : 0), y, 3, 3, rand()>.55 ? '#131319' : '#212127')
      }
    }
    for (let i=0; i<740; i++) {
      const x=rand()*w, y=rand()*h
      const edge=Math.min(x,w-x,y,h-y)
      c.save()
      c.translate(x,y)
      c.rotate((rand()-.5)*2.4)
      c.globalAlpha = (edge<28 ? .72 : .35)*rand()
      rect(0,0,1+rand()**4*54,.6+rand()*1.33,rand()>.3?'#c2bbae':'#060509')
      c.restore()
    }
    for (let i=0; i<12; i++) {
      c.beginPath()
      c.arc(w*rand(),h*rand(),17+rand()*20,0,5+rand())
      c.strokeStyle='rgba(209,207,190,.067)'
      c.lineWidth=2
      c.stroke()
    }
  })
  tile('disc',448,1520,256,256,()=>{
    rect(0,0,256,256,'#0a0c13')
    c.translate(128,128)
    for(let n=0;n<60;n++) {
      rect(-1,-117,2,n%5 ? 9 : 18,n%5 ? '#707e9b' : '#effbff')
      c.rotate(PI/30)
    }
    stampMark(c, marks.td, 0,-24,111,76)
    text('VINYL',-40,48,27,'#aeeaff')
  })
  tile('badge',448,1776,256,176,()=>{
    rect(0,0,256,176,'#16161a')
    stampMark(c, marks.td,128,88,212,140)
  })
  tile('deckPanel',1536,1856,512,192,()=>{
    text('HOT CUE',15,35,18)
    text('MEMORY',210,35,18)
    text('LOOP',420,35,18)
    for(let j=0;j<8;j++){
      text('ABCDEFGH'[j],26+j*63,166,20,'#b2bac1')
      rect(14+j*63,65,45,64,'#050607')
    }
  })
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return { texture, uv }
}

// One instance buffer for each common shape. Thin cables are merged separately.
function builder(root, marks) {
  const { texture, uv } = artwork(marks)
  const hard = new T.MeshStandardMaterial({ roughness: 0.49, metalness: 0.36 })
  const steel = new T.MeshStandardMaterial({ roughness: 0.31, metalness: 0.67 })
  const glow = new T.MeshBasicMaterial()
  const displays = createDisplays(marks)
  const light = new T.ShaderMaterial({
    uniforms: {
      atlas:{value:texture}, displays:{value:displays.texture},
      angles:{value:new T.Vector4(0,0,0,0)},
      levels:{value:new T.Vector4(0,0,0,0)},
      contacts:{value:new T.Vector4(0,0,0,0)},
    },
    vertexShader: `
      attribute float channel;
      attribute vec2 panel;
      varying float player;
      varying vec2 st, face;
      void main(){
        st=uv; face=panel; player=channel;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying float player;
      varying vec2 st, face;
      uniform vec4 angles, levels, contacts;
      uniform sampler2D atlas, displays;
      void main(){
        vec3 rgb;
        if(player<0.){
          int i=int(-player-.5);
          vec2 d=(face-.5)*vec2(2.,-2.);
          float r=length(d);
          if(r>.97) discard;
          rgb=texture2D(atlas,st).rgb;
          // The LCD needle and physical registration mark share the
          // same rotation, including reverse and stationary cue frames.
          float angle=fract((atan(d.y,d.x)+angles[i])/6.2831853+.75);
          vec3 tint=player<-2.5?vec3(2.,.39,.04):vec3(.065,1.27,2.46);
          tint=mix(tint,vec3(2.8,2.4,1.9),contacts[i]);
          rgb+=tint*(1.-smoothstep(.009,.024,abs(angle-.5)))*smoothstep(.49,.62,r);
          rgb+=tint*(1.-smoothstep(.18,.36,angle))*.51*step(.77,r);
          rgb+=tint*(.12+.54*levels[i])*(1.-smoothstep(.014,.03,abs(r-.63)));
        }else{
          rgb=texture2D(displays,st).rgb;
          float gloss=pow(max(0.,1.-abs(face.x+(1.-face.y)*.63-.35)),13.);
          rgb=rgb*1.25+vec3(.013,.015,.02)*gloss;
        }
        gl_FragColor=vec4(rgb,1.);
      }`
  })
  const print = new T.MeshStandardMaterial({ map: texture, roughness: 0.77, metalness: 0.13 })
  const boxGeo = new T.BoxGeometry()
  const hexGeo = new T.CylinderGeometry(1, 1, 1, 6)
  const knobGeo = new T.CylinderGeometry(1, 1, 1, 12)
  const wheelGeo = new T.CylinderGeometry(1, 1, 1, 36)
  const parts = new Map()
  const cables = []
  const decals = new Map([
    [light, []],
    [print, []],
  ])
  // All grips, knob pointers and fader caps are articulated in their own
  // console-local coordinate frames and submitted in one instanced draw.
  const controls=[], signals=[]
  const spin = new T.Matrix4(), pose = new T.Matrix4()
  let wheels, lamps, buttons, rings, partCount=0
  function control(channel, type, x, y, z) {
    const base=frame.clone().multiply(matrix(x,y,z)), items=[]
    controls.push({channel,type,base,items})
    return (x,y,z,w,h,d,color,turn=0)=>{
      const offset=matrix(0,0,0,0,turn).multiply(matrix(x,y,z)).scale(V(w,h,d))
      items.push({index:partCount++,offset,color:new T.Color(color)})
    }
  }
  function jog(player) {
    const part=control(player-1,'angle',0,.0337,.074)
    for (let j=0;j<40;j++)
      part(0,0,-.087,.0025,.0018,j%5 ? .005 : .012,j%5 ? 0x686e77 : 0xa3aab3,j*PI/20)
    part(0,.0005,-.067,.005,.002,.033,0xf4efe8)
  }
  function knob(channel,type,x,z) {
    const part=control(channel,type,x,.038,z)
    for (let j=0;j<8;j++) part(0,-.01,-.0125,.002,.016,.002,0x2b2d33,j*PI/4)
    part(0,.0005,-.007,.003,.002,.012,0xf4f7ff)
    part(0,-.003,-.013,.003,.006,.002,0xe1e7f0)
  }
  function fader(channel,type,x,z) {
    const part=control(channel,type,x,.019,z)
    const side=type==='cross' ? PI/2 : 0
    part(0,-.006,0,.012,.014,.007,0x54555c,side)
    part(0,0,0,.036,.012,.017,0x15171e,side)
    part(0,.006,0,.034,.004,.014,0x343842,side)
    for (const s of sides) part(0,.008,s*.0055,.034,.003,.003,0x5e6265,side)
    part(0,.0085,0,.033,.002,.0028,0xf5f8ff,side)
  }
  function articulate(performance) {
    for (const {channel,type,base,items} of controls) {
      const player=performance?.players?.[channel]
      const v=player?.[type]??0
      if (type==='cross') spin.makeTranslation(.12*(performance?.cross??0),0,0)
      else if (type==='gain') spin.makeTranslation(0,0,-.098*v)
      else if (type==='tempo') {
        const native=performance?.tracks?.[player?.index]?.bpm
        const pitch=native ? (performance.bpm/native-1)/.10 : 0
        spin.makeTranslation(0,0,.084*T.MathUtils.clamp(pitch,-1,1))
      } else spin.makeRotationY(type==='angle'?v:2.3*v)
      spin.premultiply(base)
      for (const item of items)
        wheels.setMatrixAt(item.index,pose.multiplyMatrices(spin,item.offset))
    }
    wheels.instanceMatrix.needsUpdate=true
  }
  function signal(index,channel,type,color,segment=0){
    signals.push({index,channel,type,color,segment})
  }
  let frame = new T.Matrix4()
  function local(x, y, z, rx, ry, rz, fn) {
    const before = frame
    frame = before.clone().multiply(matrix(x, y, z, rx, ry, rz))
    fn()
    frame = before
  }
  function add(g, mat, m, color) {
    if (!parts.has(g)) parts.set(g, new Map())
    const byType = parts.get(g)
    if (!byType.has(mat)) byType.set(mat, [])
    return byType.get(mat).push([m.premultiply(frame), new T.Color(color)]) - 1
  }
  function box(x, y, z, w, h, d, col, mat = hard) {
    return add(boxGeo, mat, matrix(x, y, z).scale(V(w, h, d)), col)
  }
  function dial(x, y, z, r, h, col, mat = hard) {
    return add(r > 0.06 ? wheelGeo : knobGeo, mat, matrix(x, y, z).scale(V(r, h, r)), col)
  }
  function pipe(a, b, radius, color, mat = steel) {
    const direction = b.clone().sub(a)
    const height = direction.length()
    if (height < 1e-5) return
    const rot = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), direction.normalize())
    add(
      hexGeo,
      mat,
      new T.Matrix4().compose(a.clone().lerp(b, 0.5), rot, V(radius, height, radius)),
      color,
    )
  }
  function wire(points, radius = 0.009) {
    const path = new T.CatmullRomCurve3(points.map((p) => V(...p).applyMatrix4(frame)))
    cables.push(new T.TubeGeometry(path, Math.max(8, points.length * 3), radius, 5, false))
  }
  function decal(name, x, y, z, w, h, rx = 0, ry = 0, rz = 0, lit = false, channel = 0) {
    const g = new T.PlaneGeometry(w, h)
    const attr = g.attributes.uv
    if (lit) g.setAttribute('panel',attr.clone())
    let bounds=uv[name]
    if (lit && channel>=0) {
      const [x0,y0,width,height]=channel ? displays.decks[channel-1] : displays.laptop
      const {width:W,height:H}=displays.texture.image
      bounds=[(x0+1)/W,1-(y0+height-1)/H,(width-2)/W,(height-2)/H]
    }
    const [u,v,du,dv]=bounds
    for (let i = 0; i < 4; i++) attr.setXY(i, u + attr.getX(i) * du, v + attr.getY(i) * dv)
    g.applyMatrix4(matrix(x, y, z, rx, ry, rz).premultiply(frame))
    if (lit) g.setAttribute('channel', new T.Float32BufferAttribute(new Float32Array(4).fill(channel),1))
    decals.get(lit ? light : print).push(g)
  }
  function finish() {
    for (const [geo, mats] of parts)
      for (const [material, rows] of mats) {
        const batch = new T.InstancedMesh(geo, material, rows.length)
        rows.forEach(([m, col], i) => {
          batch.setMatrixAt(i, m)
          batch.setColorAt(i, col)
        })
        if (material === glow) {
          if (geo===boxGeo) lamps=batch
          else if (geo===knobGeo) buttons=batch
          else if (geo===wheelGeo) rings=batch
          batch.instanceColor.setUsage(T.DynamicDrawUsage)
        }
        root.add(batch)
      }
    for (const [material, items] of decals) root.add(new T.Mesh(mergeGeometries(items), material))
    root.add(
      new T.Mesh(
        mergeGeometries(cables),
        new T.MeshStandardMaterial({ color: 0x101116, roughness: 0.58 }),
      ),
    )
    wheels=new T.InstancedMesh(boxGeo,hard,partCount)
    wheels.name='CDJ platters, mixer encoders and faders'
    wheels.instanceMatrix.setUsage(T.DynamicDrawUsage)
    for (const {items} of controls)
      for (const item of items) wheels.setColorAt(item.index,item.color)
    articulate()
    root.add(wheels)
    parts.clear()
    decals.clear()
    cables.length = 0
  }
  const dark = new T.Color(0.006,0.009,0.012), color=new T.Color()
  function update(t,dt,state) {
    light.visible=!state.closed
    glow.color.setScalar(state.closed ? .018 : 1)
    displays.update(t,dt,state)
    if (state.closed) return
    const pos=state.camera?.position
    if (pos && (Math.abs(pos.x)>4.8 || Math.abs(pos.z+12.7)>5.1)) return
    const perf=state.performance
    articulate(perf)
    const u=light.uniforms
    for (let j=0;j<4;j++) {
      const player=perf?.players?.[j]
      u.angles.value.setComponent(j,player?.angle??0)
      u.levels.value.setComponent(j,player?.vu??0)
      u.contacts.value.setComponent(j,player?.touch??0)
    }
    for (const {index,channel,type,color:base,segment} of signals) {
      const p=perf?.players?.[channel]
      const vu=p?.vu??0
      const touch=p?.touch??0
      const level=p?.playing ? .67+.32*vu : .068
      if (type==='meter') {
        lamps.setColorAt(index,segment<8*vu?base:dark)
      } else if (type==='ring') {
        color.copy(base).multiplyScalar(level+touch*.64)
        color.lerp(WHITE,touch*.76)
        rings.setColorAt(index,color)
      } else if (type==='play' || type==='cue') {
        const lit=type==='play'?p?.playing:p?.cue
        buttons.setColorAt(index,color.copy(base).multiplyScalar(lit?1:.063))
      } else if (type==='monitor') {
        lamps.setColorAt(index,p?.cue?base:dark)
      } else {
        const step=p?.playing ? Math.floor(p.position+8)%8 : -1
        const pressed=segment===step
        lamps.setColorAt(index,color.copy(base).multiplyScalar(pressed?1.24:.059+.13*level))
      }
    }
    lamps.instanceColor.needsUpdate=true
    rings.instanceColor.needsUpdate=true
    buttons.instanceColor.needsUpdate=true
  }
  return {local,box,pipe,wire,dial,decal,glow,steel,finish,signal,update,jog,knob,fader}
}

const BLACK = 0x191a20,
  GUN = 0x383b43,
  ALLOY = 0xa2a5ac,
  STEEL = 0x62656a
const WHITE = new T.Color(2.1,1.9,1.5)
const GREEN = new T.Color(0.04, 2.2, 0.33),
  ORANGE = new T.Color(2.3, 0.51, 0.04)
const BLUE = new T.Color(0.075, 0.73, 2.8),
  RED = new T.Color(2.1, 0.07, 0.025)

function rig({ box, pipe, wire, local, decal, steel }) {
  // Four-chord aluminium box truss with diagonal webbing on each side.
  function truss(length, spans) {
    const L = length / 2,
      r = 0.178
    for (const s of sides) {
      for (const u of sides) pipe(V(-L, s * r, u * r), V(L, s * r, u * r), 0.026, STEEL)
      for (let i = 0; i < spans; i++) {
        const a = (length * i) / spans - L,
          b = (length * (i + 1)) / spans - L
        const h = i % 2 ? r : -r
        pipe(V(a, h, s * r), V(b, -h, s * r), 0.012, ALLOY)
        pipe(V(a, s * r, -h), V(b, s * r, h), 0.012, STEEL)
      }
      for (let i = 0; i <= length; i += length / 4) {
        pipe(V(i - L, r, s * r), V(i - L, -r, s * r), 0.019, STEEL)
        pipe(V(i - L, s * r, r), V(i - L, s * r, -r), 0.019, STEEL)
      }
    }
  }
  for (const [y, z] of [
    [7.65, -10.5],
    [8.12, -14.3],
  ]) {
    local(0, y, z, 0, 0, 0, () => {
      truss(15.2, 42)
      for (const x of [-6.55, -3.12, 3.12, 6.55]) {
        box(x, 0.23, 0, 0.32, 0.23, 0.4, BLACK)
        for (const s of sides) pipe(V(x, 0.2, 0.15 * s), V(x, 0.94, 0), 0.014, STEEL)
      }
      for (let i = 0; i < 8; i++) {
        const x = -7.6 + i * 1.9
        wire(
          [
            [x, 0.13, 0.15],
            [x + 0.24, -0.14, 0.23],
            [x + 1, -0.27 - (i % 3) * 0.04, 0.25],
            [x + 1.9, 0.13, 0.15],
          ],
          0.024,
        )
      }
    })
  }
  for (const s of sides) {
    local(s * 5.83, 4.67, -16.09, 0, 0, PI / 2, () => truss(6.8, 18))
    box(5.83 * s, 1.272, -16.07, 0.6, 0.044, 0.52, BLACK)
    pipe(V(5.83 * s, 7.8, -16.09), V(5.83 * s, 8.12, -14.3), 0.05, STEEL)
    // Articulated flown PA. Successively steeper downfill at the bottom.
    local(6.35 * s, 7.23, -10.5, 0, s * 0.065, 0, () => {
      box(0, 0, 0, 1.12, 0.1, 0.72, BLACK)
      for (const a of sides) pipe(V(0.46 * a, 0, 0), V(0.21 * a, 0.44, 0), 0.023, STEEL)
      let y = -0.25,
        z = 0
      for (let i = 0; i < 10; i++) {
        const tilt = 0.018 + 0.008 * i * i
        local(0, y, z, tilt, 0, 0, () => {
          box(0, 0, 0, 1.04, 0.332, 0.56, BLACK)
          decal('array', 0, 0, 0.282, 0.998, 0.314)
          for (const a of sides) {
            box(0.504 * a, 0, 0.282, 0.018, 0.328, 0.02, GUN)
            box(0.522 * a, 0, -0.046, 0.016, 0.111, 0.226, 0x06070a)
            pipe(V(0.54 * a, 0, -0.16), V(0.54 * a, 0, 0.071), 0.016, STEEL)
            box(0.526 * a, 0, 0.181, 0.025, 0.34, 0.056, GUN)
            for (const b of sides) box(0.54 * a, 0.116 * b, 0.18, 0.012, 0.027, 0.027, ALLOY, steel)
          }
          box(0, 0, -0.29, 0.226, 0.14, 0.037, 0x111216)
          if (i < 9)
            wire(
              [
                [0, 0, -0.29],
                [0.025, -0.1, -0.41],
                [0.005, -0.3, -0.38],
                [0, -0.37, -0.304],
              ],
              0.015,
            )
        })
        y -= 0.367 * Math.cos(tilt)
        z -= 0.367 * Math.sin(tilt)
      }
      wire(
        [
          [0, 0.35, -0.15],
          [0.16, -0.3, -0.54],
          [0.14, -1.91, -0.66],
          [0, -3.23, -1.06],
        ],
        0.025,
      )
    })
    for (let i = 0; i < 2; i++) {
      const x = s * (4.3 + 1.275 * i)
      box(x, 0.436, -9.66, 1.25, 0.86, 0.664, BLACK)
      decal('sub', x, 0.444, -9.326, 1.19, 0.786)
      for (const a of sides) box(x + 0.603 * a, 0.434, -9.315, 0.029, 0.832, 0.026, GUN)
    }
    // Wedges face the performer. Their harnesses run under the lip.
    local(1.675 * s, 1.432, -10.56, -0.825, PI + s * 0.24, 0, () => {
      box(0, 0, 0, 0.695, 0.484, 0.375, BLACK)
      decal('wedge', 0, 0, 0.19, 0.662, 0.447)
      for (const a of sides) box(0.337 * a, 0, 0.188, 0.022, 0.475, 0.02, GUN)
    })
    wire(
      [
        [1.86 * s, 1.33, -10.5],
        [2.13 * s, 1.261, -10.39],
        [2.81 * s, 1.26, -10.29],
        [4.55 * s, 1.261, -10.32],
        [5.72 * s, 1.27, -10.1],
      ],
      0.016,
    )
  }
  box(0, 1.224, -9.99, 14, 0.062, 0.055, GUN, steel)
  for (let i = -6; i <= 6; i++) {
    box(i, 1.225, -9.954, 0.013, 0.013, 0.009, ALLOY)
    if (i % 2 === 0) box(i, 1.255, -10.083, 0.042, 0.005, 0.111, 0xb4b1a4)
  }
  for (const s of sides) decal('tape', 6.61 * s, 1.254, -10.092, 0.524, 0.093, -PI / 2)
}

// Recessed handles, cradle catches, ball corners and butterfly latches.
function flightCase(b, id, w, h, d, rack = false, wheels = true) {
  const { box, local, dial, decal, steel, glow } = b
  const X = w / 2,
    Z = d / 2
  box(0, h / 2, 0, w, h, d, 0x22232a)
  for (const side of sides) {
    decal('laminate', 0, h*.5, side*(Z+.001), w-.026, h-.036, 0, side>0 ? 0 : PI)
    decal('laminate', side*(X+.001), h*.5, 0, d-.026, h-.036, 0, side*PI/2)
  }
  decal('laminate',0,h+.001,0,w-.018,d-.018,-PI/2)
  for (const s of sides) {
    for (const y of [0.014, h - 0.014, h - 0.114]) {
      box(0, y, Z * s, w, 0.024, 0.018, ALLOY, steel)
      box(X * s, y, 0, 0.018, 0.024, d, ALLOY, steel)
    }
    box(X * s, h * 0.49, 0, 0.027, 0.14, 0.262, GUN)
    box(X * s, h * 0.49, 0, 0.031, 0.109, 0.208, BLACK)
    box((X + 0.024) * s, h * 0.47, 0, 0.021, 0.023, 0.186, ALLOY, steel)
    for (const a of sides) {
      box(X * s, h / 2, Z * a, 0.029, h, 0.029, STEEL, steel)
      for (const y of [0.021, h - 0.021]) box(X * s, y, Z * a, 0.056, 0.056, 0.056, ALLOY, steel)
      if (wheels) {
        local((X - 0.078) * s, -0.065, (Z - 0.073) * a, 0, 0, PI / 2, () => {
          box(0.033, 0, 0, 0.069, 0.069, 0.064, STEEL)
          dial(0, 0, 0, 0.048, 0.059, BLACK)
          dial(0, 0, 0, 0.022, 0.062, STEEL)
        })
      }
    }
    box((X - 0.107) * s, h - 0.112, Z + 0.012, 0.081, 0.121, 0.015, ALLOY, steel)
    box((X - 0.107) * s, h - 0.116, Z + 0.024, 0.065, 0.088, 0.013, BLACK)
    box((X - 0.107) * s, h - 0.11, Z + 0.036, 0.044, 0.055, 0.013, STEEL, steel)
  }
  if (!rack) {
    decal('id' + id, 0.017, h * 0.535, Z + 0.003, w * 0.42, w * 0.084)
    return
  }
  const count = Math.max(1, Math.floor((h - 0.197) / 0.113))
  for (let j = 0; j < count; j++) {
    const y = 0.085 + j * 0.113
    box(0, y, Z + 0.01, w - 0.069, 0.104, 0.045, j % 2 ? GUN : BLACK)
    decal('rack', 0, y, Z + 0.034, w - 0.082, 0.099)
    for (const s of sides) box(s * (X - 0.064), y, Z + 0.053, 0.024, 0.077, 0.047, STEEL, steel)
    for (let i = 0; i < 4; i++) {
      box(
        0.18 * w + i * 0.023,
        y + 0.011,
        Z + 0.036,
        0.013,
        0.012,
        0.004,
        i === 3 ? ORANGE : GREEN,
        glow,
      )
    }
    box(X - 0.126, y, Z + 0.048, 0.044, 0.044, 0.039, GUN)
  }
  decal('id' + id, 0, h - 0.056, Z + 0.003, w * 0.31, w * 0.062)
}

function backstage(b) {
  const { box, wire, pipe, local, decal, steel, glow } = b
  // Screen housing is a grid of serviceable cabinets with daisy-chained data.
  box(0, 4.6, -15.708, 12.275, 6.177, 0.204, BLACK)
  for (const side of sides) {
    box(6.118 * side, 4.6, -15.7, 0.036, 6.168, 0.216, GUN, steel)
    box(0, 4.6 + side * 3.066, -15.709, 12.228, 0.031, 0.218, GUN, steel)
  }
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 1.016
    for (let j = 0; j < 6; j++) {
      const y = 2.06 + j * 1.016
      decal('panel', x, y, -15.813, 1.013, 1.013, 0, PI)
      box(x, y, -15.87, 0.238, 0.522, 0.124, GUN)
      box(x, y, -15.935, 0.184, 0.48, 0.011, BLACK)
      box(x - 0.04, y + 0.169, -15.952, 0.02, 0.02, 0.021, j % 3 ? GREEN : BLUE, glow)
      box(x + 0.059, y + 0.109, -15.954, 0.055, 0.044, 0.024, STEEL)
      for (const a of sides) box(x + 0.316 * a, y, -15.844, 0.339, 0.033, 0.076, GUN)
      if (j > 0)
        wire(
          [
            [x + 0.05, y - 0.201, -15.946],
            [x + 0.216, y - 0.416, -16.045],
            [x + 0.12, y - 0.78, -16],
            [x + 0.05, y - 0.917, -15.966],
          ],
          0.013,
        )
      if (j === 0 && i % 2)
        wire(
          [
            [x, y - 0.17, -15.945],
            [x - 0.32, 1.665, -16.091],
            [x - 0.771, 1.284, -16.13],
            [x - 1.01, 1.273, -16.116],
          ],
          0.018,
        )
    }
    if (i % 2 === 0) pipe(V(x + 0.508, 1.49, -15.88), V(x + 0.508, 7.687, -15.88), 0.043, STEEL)
  }
  for (const s of sides) {
    local(5.13 * s, 1.36, -17.168, 0, -0.074 * s, 0, () => {
      flightCase(b, s === 1 ? 6 : 5, 1.326, 0.65, 0.746)
      local(0, 0.686, 0, 0, -0.039, 0, () => flightCase(b, 7, 0.687, 0.47, 0.618, true, false))
    })
    local(4.03 * s, 1.36, -18.515, 0, -0.021 * s, 0, () => {
      flightCase(b, 0, 1.341, 0.738, 0.76)
      local(0.052, 0.775, 0, 0, -0.021, 0, () => flightCase(b, 1, 1.183, 0.571, 0.68, false, false))
    })
    for (const [i, x] of [1.413, 2.009, 2.605].entries()) {
      local(s * x, 1.36, -18.533, 0, 0, 0, () => {
        flightCase(b, [2, 3, 4][i], 0.544, 1.04 + i * 0.219, 0.681, true)
        if (i === 0) decal('cue', 0, 1.046, 0.05, 0.27, 0.35, -PI / 2, 0, 0.288)
      })
    }
    for (let i = 0; i < 3; i++) {
      const x = (1.424 + 0.589 * i) * s
      wire(
        [
          [x, 1.48, -18.121],
          [x + 0.148, 1.273, -17.92],
          [x * 1.5, 1.265, -18.022],
          [s * 5.61, 1.27, -18.063 + i * 0.057],
          [5.82 * s, 1.327, -16.29],
          [5.75 * s, 2.51, -16.03],
        ],
        0.014,
      )
    }
    // Loosely coiled multicore next to downstage racks.
    const points = []
    for (let k = 0; k <= 35; k++) {
      const a = k * 0.68
      points.push([
        s * (4.86 + 0.316 * Math.sin(a) + k * 0.0025),
        1.27 + k * 0.0019,
        -17.895 + 0.273 * Math.cos(a),
      ])
    }
    wire(points, 0.013)
  }
}

function consoleGear(b) {
  const { box, wire, dial, decal, local, steel, glow } = b
  // Slim front display, rear rack rails, power distribution and patch panel.
  box(0, 1.778, -12.618, 3.76, 1.034, 0.792, BLACK)
  for (const s of sides) {
    box(s * 1.859, 1.778, -12.218, 0.058, 1.034, 0.034, GUN)
    box(s * 1.881, 1.773, -12.624, 0.028, 1.028, 0.8, STEEL, steel)
    box(0, 1.78 + s * 0.49, -12.221, 3.76, 0.057, 0.03, BLACK)
    box(0, 1.78 + s * 0.494, -13.02, 3.76, 0.031, 0.032, ALLOY, steel)
  }
  for (let i = -2; i < 3; i++) {
    local(i * 0.732, 1.302, -12.773, 0, PI, 0, () => {
      // Shallow inserts with the rear face at z=-13.04.
      box(0, 0.471, 0.239, 0.697, 0.906, 0.03, GUN)
      box(0, 0.478, 0.255, 0.643, 0.864, 0.014, BLACK)
      decal('laminate',0,.478,.263,.634,.86)
      for(const edge of sides){
        for (let n=0; n<7; n++)
          box(edge*.331,.075+n*.13,.258,.008,.008,.009,ALLOY,steel)
      }
      if (Math.abs(i) === 1) {
        for (let k = 0; k < 5; k++) {
          const y = 0.148 + 0.101 * k
          decal('rack', 0, y, 0.265, 0.615, 0.096)
          box(0.196, y, 0.267, 0.024, 0.012, 0.004, k % 3 ? BLUE : ORANGE, glow)
        }
      } else {
        decal('id' + Math.abs(i), 0, 0.556, 0.264, 0.272, 0.054)
        box(0, 0.356, 0.269, 0.156, 0.084, 0.02, STEEL)
        box(0, 0.354, 0.284, 0.133, 0.028, 0.017, BLACK)
      }
    })
  }
  // Players and mixer are slightly recessed into the worktop.
  box(0, 2.283, -12.64, 3.824, 0.028, 0.861, GUN, steel)
  decal('laminate',0,2.298,-12.64,3.804,.843,-PI/2)
  for (const s of sides) {
    decal('laminate',1.896*s,1.78,-12.62,.776,.93,0,s*PI/2)
    decal('badge',1.897*s,1.84,-12.62,.356,.245,0,s*PI/2)
    for (const z of [-12.244,-13.003]){
      box(1.895*s,1.775,z,.026,1.004,.026,ALLOY,steel)
      for(let n=0;n<7;n++) box(1.909*s,1.359+n*.14,z,.007,.01,.01,GUN)
    }
    box(0,2.28,-12.64+s*.431,3.83,.021,.012,ALLOY,steel)
  }
  box(0, 2.298, -12.683, 1.767, 0.018, 0.558, BLACK)
  local(0, 2.315, -12.683, 0, PI, 0, () => {
    for (const i of [-2, -1, 1, 2]) {
      local(i * 0.345, 0, 0, 0, 0, 0, () => {
        box(0, -0.007, 0, 0.336, 0.024, 0.49, 0x14151a)
        // Angled LCD, stepped support and side encoders.
        const player = i < 0 ? i+3 : i+2
        const channel=player-1
        const accent=channel<2 ? BLUE : ORANGE
        decal('player',0,.0055,.0915,.334,.303,-PI/2)
        box(0,.004,-.058,.332,.005,.006,0x494951,steel)
        for(const side of sides) {
          box(.165*side,.004,.091,.002,.005,.304,STEEL,steel)
          dial(.128*side,.013,-.03,.012,.012,STEEL,steel)
          dial(.128*side,.021,-.03,.010,.005,BLACK)
        }
        for (let n=0;n<3;n++) {
          const z=.002+n*.031
          box(-.132,.007,z,.043,.006,.024,0x08090b)
          for(const side of sides)
            box(-.132+.010*side,.013,z,.017,.007,.017,GUN)
        }
        for (let n=0;n<5;n++)
          box(0,.003+n*.006,-.087-.032*n,.303,.016+n*.015,.034,GUN)
        local(0,.015,-.063,.398,0,0,()=>{
          box(0,0,-.092,.328,.021,.187,BLACK)
          box(0,.011,-.096,.229,.007,.143,0x08080a)
          decal('deck',0,.015,-.096,.219,.129,-PI/2,0,0,true,player)
          for(const s of sides) {
            dial(.139*s,.018,-.14,.014,.023,STEEL)
            dial(.139*s,.03,-.14,.013,.004,BLACK)
            for(let j=0;j<4;j++)
              box(.139*s,.013,-.103+j*.021,.028,.008,.011,j===1?BLUE:GUN,j===1?glow:steel)
          }
        })
        decal('deckPanel',.004,.006,.219,.245,.047,-PI/2)
        // Aluminium jog wheel, edge lighting and central playhead.
        dial(0, 0.016, 0.074, 0.105, 0.022, STEEL, steel)
        const ring=dial(0,.027,.074,.099,.004,accent,glow)
        b.signal(ring,channel,'ring',accent)
        dial(0, 0.03, 0.074, 0.096, 0.005, BLACK)
        dial(0, 0.033, 0.074, 0.047, 0.003, GUN)
        dial(0, 0.035, 0.074, 0.039, 0.002, 0x05060c)
        decal('disc',0,.037,.074,.081,.081,-PI/2,0,0,true,-player)
        b.jog(player)
        for (let k=0; k<32; k++) {
          local(0,.017,.074,0,k*PI/16,0,()=>{
            box(.104,0,0,.004,.013,.008,0x242528)
          })
        }
        for (let j = 0; j < 2; j++) {
          const z = 0.132 + j * 0.069
          const color=j ? GREEN : ORANGE
          const key=dial(-.132,.012,z,.021,.009,color,glow)
          b.signal(key,channel,j?'play':'cue',color)
          dial(-0.132, 0.018, z, 0.0168, 0.004, BLACK)
          if(j) {
            for(let k=0;k<5;k++)
              box(-.137+.002*k,.0204,z,.002,.0008,.012-.002*k,ALLOY)
            for(const s of [.006,.009]) box(-.132+s,.0204,z,.0014,.0008,.012,ALLOY)
          } else {
            dial(-.132,.0204,z,.006,.0008,ALLOY)
            dial(-.132,.0209,z,.004,.0006,BLACK)
          }
        }
        box(0.14, 0.008, 0.119, 0.008, 0.004, 0.184, 0x07080c)
        b.fader(channel,'tempo',.14,.119)
        const colors=[BLUE,BLUE,GREEN,RED,ORANGE,ORANGE,GREEN,BLUE]
        for (let k=0;k<8;k++) {
          const x=-.11+k*.031
          const index=box(x,.012,.219,.025,.009,.018,colors[k],glow)
          box(x,.017,.219,.021,.002,.014,GUN)
          b.signal(index,channel,'pad',colors[k],k)
        }
        wire(
          [
            [0.067, 0, -0.237],
            [0.08, 0.028, -0.306],
            [0.135, 0.006, -0.326],
            [0.231, -0.006, -0.285],
          ],
          0.005,
        )
      })
    }
    box(0, -0.004, 0, 0.347, 0.024, 0.493, BLACK)
    decal('mixer', 0, 0.009, 0, 0.342, 0.487, -PI / 2)
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 0.06
      for (let k = 0; k < 5; k++) {
        const z = -0.183 + 0.05 * k
        dial(x, 0.023, z, 0.013, 0.028, k === 4 ? STEEL : GUN)
        if (k>=3) b.knob(j,k===3?'bass':'filter',x,z)
        else local(x,.038,z,0,.22*Math.sin(j*31+k*4),0,()=>
          box(0,0,-.007,.0025,.002,.011,0xd3d4cf))
      }
      for (let k = 0; k < 8; k++) {
        const color = k === 7 ? RED : k === 6 ? ORANGE : GREEN
        const index = box(x + 0.023, 0.011, 0.035 - k * 0.012, 0.005, 0.004, 0.009, color, glow)
        b.signal(index,j,'meter',color,k)
      }
      const monitor=box(x,.013,.042,.027,.006,.012,ORANGE,glow)
      b.signal(monitor,j,'monitor',ORANGE)
      box(x,.0165,.042,.022,.002,.007,BLACK)
      b.fader(j,'gain',x,.158)
    }
    for (const s of sides)
      for (let k = 0; k < 6; k++)
        dial(0.143 * s, 0.025, -0.189 + k * 0.049, 0.015, 0.028, k % 2 ? STEEL : BLACK)
    b.fader(-1,'cross',0,.209)
    for (const s of sides) {
      for (let j=0;j<4;j++){
        box(.143*s,.013,.085+j*.025,.03,.006,.019,j===0?ORANGE:BLACK,j===0?glow:steel)
        box(.143*s,.017,.085+j*.025,.026,.004,.015,GUN)
      }
    }
    // Side laptop turned towards the DJ with a physical hinge and rubber feet.
    local(-1.133, -0.012, -0.009, 0, 0.456, 0, () => {
      box(0, 0.004, 0, 0.381, 0.015, 0.264, ALLOY, steel)
      decal('keypad', 0, 0.012, -0.001, 0.367, 0.246, -PI / 2)
      local(0, 0.009, -0.13, -0.246, 0, 0, () => {
        box(0, 0.12, 0, 0.376, 0.241, 0.01, ALLOY, steel)
        box(0, 0.121, 0.005, 0.374, 0.238, 0.004, 0x08090a)
        decal('laptop', 0, 0.122, 0.008, 0.357, 0.215, 0, 0, 0, true)
        decal('badge',0,.124,-.006,.115,.079,0,PI)
        box(0,.233,.008,.006,.004,.001,0x111419)
        box(.016,.233,.008,.002,.002,.001,GREEN,glow)
      })
    })
    for (const s of sides) {
      for (let j = 0; j < 4; j++) {
        wire(
          [
            [s * (0.35 + 0.026 * j), 0.018, -0.228],
            [s * 0.456, 0.03, -0.318 + j * 0.009],
            [s * 0.882, -0.006, -0.287 + j * 0.008],
            [s * (1.035 + j * 0.026), -0.012, -0.231],
          ],
          0.005,
        )
      }
    }
    // Strain reliefs and tails feeding two sunken cable combs.
    for(const s of sides){
      box(s*1.028,-.015,-.26,.224,.008,.103,BLACK)
      for(let j=0;j<5;j++) {
        const x=s*(.948+j*.039)
        dial(x,-.008,-.26,.014,.012,STEEL)
        dial(x,-.001,-.26,.011,.006,GUN)
        const plug=s*(.4+j*.108)
        wire([[x,.001,-.26],[x,.036,-.302],[plug+.054*s,.038,-.326],[plug,.013,-.268]],.005)
        box(plug,.014,-.259,.015,.016,.047,j%2?0x444853:0x742124)
      }
    }
    wire([[-1.313,-.006,.04],[-1.4,.002,.075],[-1.44,-.009,-.24],
      [-1.242,-.013,-.324],[-1.113,.023,-.283],[-1.104,0,-.26]],.0045)
    // A few personal touches on the work surface.
    decal('cue', 1.193, -0.016, 0.014, 0.218, 0.288, -PI / 2, 0, -0.142)
    dial(1.54, 0.059, -0.125, 0.042, 0.149, 0x313943, steel)
    dial(1.54, 0.14, -0.125, 0.04, 0.018, 0x485663)
    dial(1.54, 0.162, -0.125, 0.023, 0.028, 0xbdced9)
    dial(1.54, 0.054, -0.125, 0.043, 0.063, 0x25609e)
  })
}

// Short-range ambient occlusion under the equipment. The texture uses a
// rounded rectangle profile so the contact area extends to the case wheels.
function contactShadows(root) {
  const n = 64,
    rgba = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (2 * x) / (n - 1) - 1,
        b = (2 * y) / (n - 1) - 1
      const d = (a ** 6 + b ** 6) ** (1 / 6)
      const falloff = T.MathUtils.smoothstep(d, 0.44, 1)
      rgba[(y * n + x) * 4 + 3] = Math.round(217 * (1 - falloff))
    }
  const map = new T.DataTexture(rgba, n, n)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const planes = []
  function stamp(x, z, w, d, y = 1.25, yaw = 0) {
    const g = new T.PlaneGeometry(w, d)
    g.applyMatrix4(matrix(x, y + 0.003, z, -PI / 2, yaw))
    planes.push(g)
  }
  stamp(0, -12.622, 4.62, 1.56)
  stamp(0, -13.36, 0.94, 0.86)
  stamp(0, -15.777, 13.64, 1.05)
  for (const s of sides) {
    stamp(0.17 * s, -13.324, 0.42, 0.6)
    stamp(4.94 * s, -9.655, 3.18, 1.288, 0)
    stamp(1.675 * s, -10.56, 1.104, 0.977, 1.25, s * 0.24)
    stamp(5.13 * s, -14.268, 1.956, 1.318, 1.25, -0.074 * s)
    stamp(5.83 * s, -16.09, 0.87, 0.856)
    stamp(4.03 * s, -18.515, 1.96, 1.33)
    stamp(2.009 * s, -18.533, 2.42, 1.158)
  }
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false })
  const shadows = new T.Mesh(mergeGeometries(planes), mat)
  shadows.name = 'Equipment contact shadows'
  shadows.renderOrder = -1
  root.add(shadows)
}

export function createStage(scene, marks) {
  const root = new T.Group()
  root.name = 'Stage • PA, truss, booth and backstage'
  const b = builder(root, marks)
  rig(b)
  backstage(b)
  consoleGear(b)
  b.finish()
  contactShadows(root)
  scene.add(root)
  return { root, update: b.update }
}
