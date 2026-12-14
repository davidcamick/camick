import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { chapters } from '../data/catalog.mjs'
import { filmScreen } from '../world/filmScreen.js'
import { suiteScreens } from './suitePath.mjs'
import { suiteLight } from './suiteLight.js'
import { gameState } from './drive.mjs'

// Interior finishes reference the Founders suite at Bryant-Denny.
// https://alsd.com/content/bryant-denny-stadium
// Furniture placement and fixtures are designed for the portfolio.
const {PI,cos,sin}=Math,half=PI*.5
const walnut=0x995e44,espresso=0x5f3526,black=0x1c1a1c,
  bronze=0xbf8c53,champagne=0xffda93,silver=0xc1bcb6,ivory=0xf2e6d2,
  plum=0x771c2d,oxblood=0x561920,warm=new T.Color(5.8,3.02,1.38),
  strip=new T.Color(2.71,1.41,.62)
const wood=0,satin=1,metal=2,marble=3,hide=4,cloth=5,emit=6
const pair=[-1,1]
const V=(...args)=>new T.Vector3(...args)

function fitOut(root,mobile,invalidate) {
  const surface=suiteLight(root,mobile,invalidate)
  const shapes={
    block:new T.BoxGeometry(),
    round:new RoundedBoxGeometry(1,1,1,1,.079),
    cushion:new RoundedBoxGeometry(1,1,1,mobile?1:2,.229),
    cylinder:new T.CylinderGeometry(1,1,1,mobile?12:22),
    stem:new T.CylinderGeometry(1,1,1,mobile?6:10),
    ball:new T.SphereGeometry(1,mobile?10:16,mobile?6:10),
    brim:new T.TorusGeometry(1,.037,6,mobile?32:60)
  }
  const groups={}
  const o=new T.Object3D()
  function put(shape,type,tint,x,y,z,w,h,d,r){
    o.position.set(x,y,z)
    o.scale.set(w,h,d)
    if(r?.isQuaternion)o.quaternion.copy(r)
    else o.rotation.set(...(r||[0,0,0]))
    o.updateMatrix()
    ;(groups[shape]??=[]).push([o.matrix.clone(),new T.Color(tint),type])
  }
  const box=(...args)=>put('block',...args)
  const soft=(...args)=>put('round',...args)
  const seat=(...args)=>put('cushion',...args)
  const cylinder=(k,c,x,y,z,r,h)=>put('cylinder',k,c,x,y,z,r,h,r)
  function rail(k,c,x,y,z,x1,y1,z1,r){
    const delta=V(x1-x,y1-y,z1-z)
    put('stem',k,c,(x+x1)*.5,(y+y1)*.5,(z+z1)*.5,r,delta.length(),r,
      new T.Quaternion().setFromUnitVectors(V(0,1,0),delta.normalize()))
  }
  function build(){
    for(const [shape,parts] of Object.entries(groups)){
      const mesh=new T.InstancedMesh(shapes[shape],surface,parts.length)
      const codes=[]
      for(let i=0;i<parts.length;i++){
        const [matrix,color,type]=parts[i]
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,color)
        codes.push(type)
      }
      mesh.geometry.setAttribute('finish',new T.InstancedBufferAttribute(new Float32Array(codes),1))
      mesh.name='Midfield · '+shape
      root.add(mesh)
    }
  }
  return {box,put,soft,seat,cylinder,rail,build}
}

function artwork(root,name,w,h,x,y,z,angle,paint,intensity=1,alpha=false,wide=1024){
  const page=document.createElement('canvas')
  page.width=wide
  page.height=Math.round(wide*h/w)
  const c=page.getContext('2d')
  const map=new T.CanvasTexture(page)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const mat=new T.MeshBasicMaterial({map,color:new T.Color(intensity,intensity,intensity),alphaTest:alpha?.36:0})
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  plane.name=name
  plane.position.set(x,y,z)
  plane.rotation.y=angle
  root.add(plane)
  const update=fn=>{
    c.save()
    c.scale(page.width/1024,page.width/1024)
    fn(c,1024,h/w*1024)
    c.restore()
    map.needsUpdate=true
  }
  if(paint)update(paint)
  return update
}
function letter(c,text,x,y,size,max,ink='#ffeac3',tracking=0,font='Arial'){
  c.fillStyle=ink
  c.font='bold '+size+'px '+font
  c.letterSpacing=tracking+'px'
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillText(text,x,y,max)
}
function logo(c,x,y,size,ink){
  c.save()
  c.translate(x-size*.5,y-size*.5);c.scale(size,size)
  c.fillStyle=ink
  c.fill(new Path2D('M.05 .41 C.02 .15 .61 .01 .84 .028 C.95 .076 .79 .119 .77 .286 C.68 .75 .699 .924 .936 .77 C.77 1.089 .515 1.018 .598 .646 L.434 .646 C.043 1.23 -.069 .879 .099 .719 C.055 .932 .251 .784 .34 .641 C.237 .642 .237 .537 .344 .455 L.318 .524 L.422 .531 C.524 .375 .633 .263 .738 .108 C.464 .169 .018 .443 .295 .295 C.169 .469 .065 .502 .05 .41 M.515 .532 L.616 .534 L.692 .272Z'),'evenodd')
  c.restore()
}
function panel(root,name,text,x,y,z,angle,width,height,power=1.2,space=6){
  artwork(root,name,width,height,x,y,z,angle,(c,w,h)=>{
    letter(c,text,w*.5,h*.56,h*.75,w*.99,'#ffe5bc',space)
  },power,true)
}

function scoreStrip(root,b){
  const {box,soft,rail}=b
  // Suspend above the front aisle. From the bar the score is over the
  // field and the walk to the glass carries it above the camera frame.
  const y=2.82,z=1.94
  for(const s of pair){
    rail(metal,bronze,s*.91,y+.11,z,s*.91,3.24,z,.011)
    box(metal,champagne,s*.91,3.115,z,.064,.043,.064)
  }
  soft(metal,bronze,0,y,z-.001,2.146,.284,.078)
  soft(satin,black,0,y,z+.023,2.13,.264,.05)
  const redraw=artwork(root,'Live · Alabama vs Tennessee',2.094,.227,0,y,z+.05,0,null,1.15,false,1536)
  let prior=''
  return (t,reduced)=>{
    const g=gameState(reduced?12:t)
    const signature=g.clock+g.bama+g.down+g.play
    if(signature===prior)return
    prior=signature
    redraw((c,w,h)=>{
      c.fillStyle='#10151d';c.fillRect(0,0,w,h)
      const block=(x,color,name,score)=>{
        c.fillStyle=color;c.fillRect(x,0,302,h)
        c.fillStyle='#0004';c.fillRect(x+201,0,101,h)
        letter(c,name,x+100,h*.534,33,173,'#fff',1)
        letter(c,String(score),x+252,h*.527,63,84,'#fff')
      }
      block(0,'#9f1131','ALABAMA',g.bama)
      block(302,'#c35604','TENNESSEE',g.tennessee)
      letter(c,'Q4',661,h*.55,32,74,'#d4cabc',1)
      letter(c,g.clock,776,h*.54,50,142,'#ffdc9c',0,'monospace')
      letter(c,g.down,936,h*.35,25,152,'#fff',1)
      letter(c,g.play,936,h*.72,21,145,'#d4cabc',1)
    })
  }
}

function glazing(b){
  const {box,cylinder}=b
  box(satin,black,0,.049,0,10.82,.098,.165)
  box(metal,bronze,0,.099,.011,10.8,.018,.19)
  box(marble,ivory,0,.12,.025,10.8,.03,.232)
  box(wood,espresso,0,3.31,.018,10.87,.35,.282)
  box(metal,black,0,3.12,.015,10.83,.102,.184)
  box(metal,bronze,0,3.074,.084,10.74,.012,.042)
  for(const s of pair){
    for(const offset of [2.68,5.315]){
      const x=s*offset
      box(metal,black,x,1.627,.01,.065,3.128,.13)
      for(const d of pair)box(metal,bronze,x+d*.026,1.64,.075,.005,3.074,.009)
      for(const y of [.37,1.61,2.9]){
        cylinder(metal,black,x, y,.088,.015,.145)
        cylinder(metal,bronze,x, y+.046,.088,.016,.015)
      }
      box(metal,black,x,1.057,.102,.049,.263,.053)
      box(metal,bronze,x,1.05,.151,.018,.191,.016)
      for(const y of [.965,1.135])box(metal,bronze,x,y,.132,.019,.017,.055)
    }
  }
}

function ceiling(b){
  const {box,cylinder}=b
  const downlight=(x,y,z)=>{
    cylinder(metal,champagne,x,y-.006,z,.091,.015)
    cylinder(satin,black,x,y-.014,z,.082,.014)
    cylinder(emit,warm,x,y-.022,z,.051,.008)
  }
  box(satin,0xddd0c0,0,3.51,4.6,10.84,.14,9.3)
  box(satin,0xdbcab4,0,3.1,14.63,3.98,.2,11.07)
  for(const s of pair){
    box(wood,espresso,s*4.592,3.362,4.59,1.175,.17,9.14)
    box(emit,strip,s*5.221,3.305,4.59,.052,.025,9.12)
    box(metal,bronze,s*4.006,3.279,4.59,.025,.05,9.14)
    for(let k=0;k<48;k++)box(wood,k%3?walnut:espresso,s*4.64,3.247,.16+k*.189,1.04,.093,.111)
    box(wood,espresso,s*1.609,2.925,14.62,.49,.15,10.88)
    box(emit,strip,s*1.895,2.905,14.61,.028,.033,10.72)
    box(metal,bronze,s*1.363,2.862,14.63,.013,.041,10.83)
    box(emit,warm,s*1.334,2.929,14.63,.018,.031,10.85)
    for(const z of [1.9,4.6,7.3]){
      downlight(s*3.82,3.435,z)
      downlight(s*.996,3.435,z)
    }
    for(const z of [10.65,13,15.35,17.7])downlight(s*.83,2.997,z)
    for(const z of [2.12,5.75,8.45]){
      box(satin,black,s*3.47,3.433,z,.138,.02,1.14)
      for(let i=-1;i<=1;i++)box(metal,0x646365,s*3.47+i*.036,3.421,z,.009,.009,1.1)
    }
  }
  for(const z of [.42,3.29,5.24,8.67]){
    box(wood,walnut,0,3.364,z,8.005,.145,.18)
    box(metal,bronze,0,3.29,z,8.005,.026,.164)
  }
}

function hall(root,b){
  const {box,cylinder}=b
  const years=['1925   1926   1930','1934   1941   1961','1964   1965   1973','1978   1979   1992','2009   2011   2012','2015   2017   2020']
  box(satin,black,0,1.5,20.16,3.88,3.05,.12)
  box(wood,espresso,0,1.42,20.08,3.1,2.84,.08)
  panel(root,'Studio exit','RETURN TO STUDIO',0,1.56,20.031,PI,1.94,.17)
  for(const s of pair){
    box(metal,bronze,1.465*s,1.5,20.02,.038,3,.047)
    box(metal,bronze,s*.108,1.054,19.976,.029,.47,.062)
    box(satin,black,s*1.994,1.5,14.61,.112,3.1,10.95)
    for(let i=0;i<14;i++)box(wood,i%3===0?espresso:walnut,s*1.928,1.46,9.646+.774*i,.033,2.91,.761)
    box(metal,black,1.891*s,.092,14.65,.066,.18,10.94)
    box(emit,strip,1.866*s,.181,14.65,.036,.012,10.94)
    box(metal,bronze,1.883*s,.203,14.65,.047,.036,10.94)
    box(metal,bronze,1.873*s,2.548,14.65,.046,.019,10.94)
    box(metal,bronze,1.616*s,.004,14.66,.019,.008,10.85)
    for(const z of [10.65,13,15.35,17.7,19.85]){
      box(wood,espresso,s*1.867,1.51,z,.153,2.805,.258)
      for(const a of pair)box(metal,bronze,s*1.785,1.52,z+.117*a,.02,2.68,.017)
      box(metal,bronze,s*1.765,1.72,z,.057,.37,.108)
      cylinder(emit,warm,1.709*s,1.72,z,.033,.56)
      for(const a of pair)cylinder(metal,bronze,1.709*s,1.72+a*.292,z,.038,.037)
    }
    for(let i=0;i<3;i++){
      const z=11.825+2.35*i
      box(metal,bronze,s*1.892,1.46,z,.07,1.45,1.5)
      box(satin,black,s*1.85,1.46,z,.04,1.432,1.482)
      const t=years[s>0?5-i:i]
      artwork(root,'Championship years',1.39,1.35,s*1.827,1.46,z,-s*half,(c,w,h)=>{
        const g=c.createLinearGradient(0,0,w,h)
        g.addColorStop(0,'#70152a');g.addColorStop(.66,'#460e1b');g.addColorStop(1,'#200914')
        c.fillStyle=g;c.fillRect(0,0,w,h)
        logo(c,521,433,894,'#ffb38020')
        c.strokeStyle='#c39f6d';c.lineWidth=3
        c.strokeRect(23,23,w-46,h-46)
        for(let m=0;m<49;m++){
          c.beginPath();c.moveTo(-4,155+m*8);c.bezierCurveTo(235,86+m*12,628,844-m*5,1034,230+m*13);c.strokeStyle='#e9cd8d18';c.stroke()
        }
        letter(c,'NATIONAL CHAMPIONS',512,235,40,878,'#f6d1a5',9)
        letter(c,t,512,486,138,874,'#fff8ee',0,'Georgia')
        letter(c,'THE UNIVERSITY OF ALABAMA',512,756,23,882,'#f6d1a5',8)
      },.68)
    }
  }
  // Walnut portal with solid brass shadow lines and a backlit lintel.
  box(satin,black,0,3.083,9.28,10.8,.782,.315)
  box(wood,espresso,0,2.926,9.406,3.92,.398,.154)
  box(emit,warm,0,2.704,9.366,3.32,.024,.056)
  panel(root,'Suite entrance','MIDFIELD   /   50',0,2.853,9.501,0,2.269,.222,1.68,12)
  panel(root,'Studio directional','STUDIO',0,3.098,9.1,PI,1.12,.16,1.52,14)
  for(const s of pair){
    box(wood,espresso,s*3.496,1.529,9.308,3.816,3.058,.234)
    box(metal,bronze,s*1.681,1.412,9.388,.142,2.824,.198)
    box(emit,warm,s*1.602,1.423,9.461,.024,2.818,.021)
    box(metal,black,s*1.598,1.416,9.274,.05,2.83,.292)
    box(metal,bronze,s*1.604,1.41,9.155,.054,2.82,.104)
  }
}

function displays(root,b,invalidate){
  const {box,soft}=b
  for(const s of pair){
    box(satin,black,s*5.456,1.724,4.58,.116,3.5,9.3)
    box(wood,espresso,s*5.362,1.716,4.58,.091,3.48,9.3)
    for(let k=0;k<13;k++){
      const z=.362+.7*k
      box(wood,walnut,s*5.292,1.674,z,.047,3.32,.69)
    }
    box(satin,black,s*5.237,.128,4.56,.146,.256,9.18)
    box(emit,strip,s*5.192,.258,4.56,.064,.014,9.18)
    box(metal,bronze,s*5.208,.29,4.56,.086,.049,9.18)
    for(const z of [3.22,5.95,8.68])for(let i=-2;i<=2;i++)
      box(metal,i===0?bronze:black,s*5.218,1.712,z+.039*i,.101,2.827,.024)
    box(wood,black,5.198*s,1.51,1.79,.156,2.55,2.13)
    box(metal,champagne,5.118*s,1.49,1.79,.021,2.49,2.07)
    artwork(root,'Athletics crest',2.012,2.421,5.099*s,1.49,1.79,-s*half,(c,w,h)=>{
      const bg=c.createLinearGradient(0,0,0,h)
      bg.addColorStop(0,'#77142b');bg.addColorStop(.62,'#3d0c19');bg.addColorStop(1,'#21080c')
      c.fillStyle=bg;c.fillRect(0,0,w,h)
      for(let x=-1240;x<w;x+=18){
        c.beginPath();c.moveTo(x,0);c.lineTo(x+1240,h);c.lineWidth=4;c.strokeStyle='#f4d8a608';c.stroke()
      }
      logo(c,520,561,687,'#f7e9d0')
      letter(c,'CRIMSON  TIDE',526,1030,45,759,'#e4ad7c',17)
    },.72)
  }
  suiteScreens.forEach(([s,z],i)=>{
    const film=chapters[1].films[i]
    const x=5.16*s,rot=-s*half
    soft(satin,black,x+.076*s,1.55,z,.146,1.384,2.358)
    soft(metal,champagne,x+.044*s,1.55,z,.076,1.319,2.298)
    box(satin,black,x+.005*s,1.55,z,.007,1.303,2.281)
    const screen=filmScreen(film,2.24,1.26,invalidate)
    screen.position.set(x,1.55,z)
    screen.rotation.y=rot
    root.add(screen)
    box(metal,black,s*5.221,.664,z,.12,.292,2.342)
    box(metal,bronze,s*5.19,.514,z,.094,.017,2.34)
    box(emit,strip,s*5.19,.489,z,.026,.009,2.28)
    artwork(root,film.title,2.232,.249,x-.002*s,.666,z,rot,(c,w,h)=>{
      c.fillStyle='#1d1817';c.fillRect(0,0,w,h)
      c.fillStyle='#902334';c.fillRect(0,0,108,h)
      letter(c,'0'+(i+1),56,h*.525,45,78,'#ffead0')
      c.textAlign='left';c.font='bold 40px Arial';c.letterSpacing='1px'
      c.fillText(film.title,143,h*.54,692)
      letter(c,film.duration,944,h*.55,33,116,'#d3b18a',1,'monospace')
    },.81)
    // Floating credenza with centreline brass pull, solid walnut fascia.
    box(wood,espresso,5.102*s,.317,z,.382,.259,2.6)
    box(marble,ivory,5.102*s,.453,z,.405,.025,2.63)
    for(const d of pair){
      box(wood,walnut,4.911*s,.321,z+d*.642,.019,.216,1.274)
      box(metal,bronze,4.891*s,.373,z+d*.642,.026,.012,.193)
    }
  })
}

function chandelier(b,x,z){
  const {put,cylinder,rail}=b
  cylinder(metal,champagne,x,3.418,z,.16,.042)
  cylinder(metal,bronze,x,3.007,z,.014,.841)
  cylinder(metal,bronze,x,2.641,z,.089,.19)
  for(let k=0;k<12;k++){
    const a=2*PI*k/12
    const dx=cos(a),dz=sin(a)
    const d=.396+.17*(k%2),u=x+d*dx,v=z+d*dz
    const y=k%2?2.485:2.725
    rail(metal,champagne,x,2.64,z,u,y,v,.011)
    cylinder(metal,bronze,u,y,v,.037,.137)
    cylinder(emit,warm,u,y+.112,v,.026,.146)
    put('ball',emit,warm,u,y+.18,v,.026,.032,.026)
  }
  put('brim',metal,bronze,x,2.481,z,.566,.566,.42,[half,0,0])
}

function loungeChair(b,x,z){
  const {seat,soft,put,box,cylinder}=b
  cylinder(metal,black,x,.034,z,.354,.064)
  cylinder(metal,bronze,x,.071,z,.331,.014)
  cylinder(metal,black,x,.155,z,.137,.173)
  soft(hide,oxblood,x,.276,z,.839,.22,.748)
  seat(hide,plum,x,.432,z-.045,.69,.169,.689,[-.042,0,0])
  const lean=.114
  seat(hide,plum,x,.77,z+.314,.831,.898,.199,[lean,0,0])
  for(let j=-3;j<=3;j++){
    seat(hide,0x73182b,x+j*.095,.786,z+.237,.104,.639,.125,[lean,0,0])
    seat(hide,0x6c1628,x+j*.095,.734,z+.363,.105,.593,.126,[lean,0,0])
  }
  seat(hide,0x8e2634,x,1.129,z+.342,.72,.205,.25,[lean,0,0])
  for(const k of pair){
    const u=x+k*.396
    soft(hide,oxblood,u,.49,z,.142,.439,.721)
    soft(wood,espresso,u,.696,z,.151,.062,.747)
    box(metal,bronze,u,.726,z,.129,.01,.71)
    soft(hide,plum,u,.745,z+.07,.143,.052,.572)
    cylinder(metal,bronze,u,.727,z-.282,.057,.015)
    cylinder(satin,black,u,.736,z-.282,.046,.008)
    for(const t of [-.18,.18])put('ball',metal,bronze,u+k*.07,.534,z+t,.007,.012,.012)
  }
}

function drinks(b,x,y,z,cap){
  const {cylinder}=b
  cylinder(hide,oxblood,x,y+.004,z,.07,.008)
  cylinder(metal,bronze,x,y+.01,z,.069,.004)
  cylinder(metal,silver,x,y+.084,z,.034,.145)
  cylinder(satin,cap,x,y+.08,z,.035,.118)
  cylinder(satin,ivory,x,y+.119,z,.0354,.005)
  cylinder(metal,silver,x,y+.162,z,.033,.004)
  cylinder(metal,black,x+.012,y+.165,z,.009,.002)
}

function furniture(b){
  const {put,box,soft,seat,rail}=b
  for(const s of pair){
    for(const x of [1.716,2.753,3.79])loungeChair(b,x*s,1.64)
    // Veined waterfall tops, inset frame and a continuous foot rest.
    const u=2.75*s
    box(marble,ivory,u,.947,2.687,3.078,.059,.55)
    box(wood,espresso,u,.754,2.622,2.996,.364,.292)
    box(emit,strip,u,.903,2.773,2.968,.012,.012)
    for(let j=0;j<39;j++)box(wood,j%3?walnut:espresso,u+(j-19)*.075,.74,2.776,.047,.301,.052)
    for(const k of pair){
      box(marble,ivory,u+k*1.509,.461,2.688,.058,.913,.548)
      box(metal,bronze,u+k*1.509,.028,2.688,.068,.056,.551)
      box(metal,bronze,u+k*1.396,.234,2.679,.022,.022,.438)
    }
    rail(metal,bronze,u-1.49,.241,2.9,u+1.49,.241,2.9,.017)
    drinks(b,u+.263*s,.9765,2.663,0x94223b)
    drinks(b,u-.874*s,.9765,2.74,0x253447)
    // Two low tables mark the end of the seating area. Angled brass legs
    // and the upholstered edge tuck under the travertine.
    const x=2.24*s
    for(const a of pair)for(const k of pair){
      rail(metal,bronze,x+a*.713,.015,4.09+k*.216,x+a*.691,.452,4.09+k*.166,.022)
      box(metal,bronze,x+a*.691,.412,4.09,.028,.024,.448)
    }
    soft(wood,espresso,x,.424,4.09,1.603,.103,.542)
    soft(marble,ivory,x,.488,4.09,1.63,.044,.573)
    for(let k=0;k<3;k++){
      const cover=[0x842236,0xd8ccac,0x28282c][k]
      box(cloth,cover,x+s*.426,.525+.034*k,4.069,.263,.034,.352,[0,k*.138,0])
      box(satin,0xf5e7da,x+s*.427,.525+.034*k,4.069,.264,.026,.351,[0,k*.138,0])
    }
    drinks(b,x-.547*s,.51,4.17,0x901932)
    chandelier(b,x,6.59)
    // Chesterfield rear settee: tufted back, piping and nail heads.
    const z=7.677
    soft(wood,espresso,x,.124,z,1.565,.216,.813)
    soft(hide,oxblood,x,.277,z,1.729,.274,.934)
    seat(hide,0x691a28,x,.737,z+.388,1.735,.892,.235,[.12,0,0])
    for(let row=0;row<3;row++)for(let j=-3;j<=3;j++){
      const dx=(j+(row%2?.34:0))*.181
      const y=.591+row*.18
      seat(hide,plum,x+dx,y,z+.289+row*.022,.21,.226,.123,[.138,0,.74])
      put('ball',hide,oxblood,x+dx,y,z+.222+row*.022,.017,.017,.013)
    }
    for(const k of pair){
      seat(hide,0x792334,x+k*.352,.456,z-.094,.704,.182,.75)
      soft(hide,oxblood,x+k*.778,.57,z,.169,.647,.99)
      seat(hide,plum,x+k*.777,.879,z,.223,.145,1.024)
      seat(cloth,ivory,x+k*.518,.732,z-.055,.389,.387,.188,[.274,k*.343,k*.185])
      for(let j=0;j<8;j++)put('ball',metal,bronze,x+k*.779,.369+j*.062,z-.495,.01,.01,.007)
    }
    // Illuminated back bar and glass shelves over walnut millwork.
    const center=s*3.572
    box(wood,espresso,center,.468,8.913,3.45,.941,.491)
    box(marble,ivory,center,.964,8.887,3.504,.058,.552)
    box(marble,0xe2d4ba,center,1.948,9.153,3.455,1.94,.039)
    for(let k=0;k<5;k++){
      box(wood,walnut,center+(k-2)*.678,.519,8.647,.669,.771,.044)
      box(metal,bronze,center+(k-2)*.678,.815,8.613,.161,.017,.022)
    }
    for(const y of [1.517,2.139,2.781]){
      box(metal,bronze,center,y,8.969,3.412,.025,.319)
      box(emit,strip,center,y-.016,9.066,3.383,.014,.026)
      for(const k of pair)box(metal,bronze,center+k*1.674,y-.27,8.819,.016,.571,.018)
    }
    for(const k of [-1,1])for(let j=0;j<4;j++){
      const X=center+k*1.069+j*.129
      b.cylinder(metal,silver,X,1.537,8.977,.041,.009)
      b.cylinder(metal,champagne,X,1.59,8.977,.007,.1)
      put('ball',metal,champagne,X,1.681,8.977,.043,.06,.043)
      b.cylinder(metal,bronze,X,1.715,8.977,.043,.068)
    }
    for(const k of [-1,0,1]){
      const X=center+.837*k
      const cy=2.153
      box(wood,espresso,X,cy+.024,8.984,.254,.048,.18)
      put('ball',hide,0x713520,X,cy+.151,8.984,.162,.101,.098,[0,0,.29])
      for(let j=-3;j<=3;j++)box(cloth,ivory,X+j*.016,cy+.172+j*.004,8.888,.008,.035,.009,[0,0,.29])
    }
  }
}

export function suite(mobile,invalidate){
  const root=new T.Group()
  root.name='Midfield · west skybox'
  const b=fitOut(root,mobile,invalidate)
  glazing(b)
  ceiling(b)
  hall(root,b)
  furniture(b)
  displays(root,b,invalidate)
  root.userData.update=scoreStrip(root,b)
  root.userData.update(0,false)
  b.build()
  return root
}
