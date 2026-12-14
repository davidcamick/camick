import * as T from 'three'
import { workshop, metal, lit, face, graphic, stampMark } from './geometry.js'

// Top level of the house. The control surface is on an open cantilever, with
// access the full width of its rear edge. Only the desk and guards are solid.
const workplaces = [[18.7, 10.45], [22.2, 10.45], [18.7, 15.3], [22.2, 15.3]]
const dining = [[-9.8, 25.6], [-6.9, 25.6], [-4, 25.6], [-9.8, 29.6], [-6.9, 29.6], [-4, 29.6]]
const doorway = [
  [14.9, 15.1, 7, 19.5], [14.9, 15.1, 21.3, 25],
  [15, 17.9, 24.9, 25.1], [19.7, 31, 24.9, 25.1],
  [24.6, 24.74, 7, 18.25], [24.6, 24.74, 20, 25],
]
export const upperBlocks = [
  [-2.19, 2.19, 15.25, 16.02],
  ...[-2.11, 2.11].map(x => [x-.04, x+.04, 15.25, 17]),
  [-12, -2.72, 21.82, 22.18], [1.75, 3.6, 21.75, 22.25], [10.4, 12.8, 21.82, 22.18],
  ...doorway,
  ...workplaces.map(([x, z]) => [x-1.2, x+1.2, z-.48, z+1.11]),
  [26.33, 29.56, 10.05, 15.8], [25.5, 30.5, 7, 7.62],
  [26.05, 30.2, 23.94, 25], [20.2, 23.72, 24.32, 25],
  ...dining.map(([x, z]) => [x-.92, x+.92, z-.46, z+.46]),
  [3, 11, 25.96, 26.17], [3, 3.18, 23.05, 26.17], [10.82, 11, 23.05, 26.17],
]

// Local display textures for the desk. These keep the dials
// and meter bridges crisp from the operator's point of view.
function displays(marks) {
  const screen = paint => new T.MeshBasicMaterial({
    map: graphic(768, 432, (c,w,h) => {
      const fill = (x,y,a,b,color) => {
        c.fillStyle = color
        c.fillRect(x,y,a,b)
      }
      const line = (s,x,y,color='#d7e8ed',size=13) => {
        c.fillStyle = color
        c.font = 'bold ' + size + 'px monospace'
        c.fillText(s,x,y)
      }
      fill(0,0,w,h,'#0a1016')
      fill(0,0,w,35,'#192732')
      stampMark(c, marks.word, 694, 18, 124, 24)
      paint(c,fill,line)
    }),
  })
  const console = screen((c,fill,line) => {
    line('AUDIO  /  MAIN MIX', 12, 24, '#bde7f7', 17)
    const banks=['#7ad3ff','#79eec2','#fdd789','#d1b2ff']
    for(let i=0;i<16;i++) {
      const x=7+i*47, color=banks[Math.floor(i/4)]
      fill(x,40,43,376,'#18212a')
      fill(x,40,43,22,color)
      line(String(i+1).padStart(2,'0'),x+13,56,'#10151a')
      for(let j=0;j<3;j++) {
        c.beginPath()
        c.arc(x+21,86+36*j,11,2.3,4.7+Math.sin(i*7+j))
        c.strokeStyle=color
        c.lineWidth=3
        c.stroke()
      }
      fill(x+6,184,31,14,'#2e4256')
      fill(x+6,203,31,14,i%5===0?'#dc3521':'#573333')
      fill(x+9,228,6,148,'#040606')
      const level=Math.floor(20+12*Math.cos(3.421*i))
      for(let j=0;j<34;j++) fill(x+27,369-4*j,9,3,j>level?'#243034':j>=31?'#fa5242':j>25?'#f4c64b':'#3fe685')
      fill(x+3,284+Math.cos(i*3.72)*40,18,17,'#b6b9bd')
      line(['IN','IN','FX','OUT'][Math.floor(i/4)],x+10,405,color)
    }
  })
  const cues = screen((c,fill,line) => {
    line('HOUSE  /  LIGHTING',12,24,'#e4c7fc',17)
    const colors=['#e35458','#7786e4','#26b1d2','#eba74a','#48a380','#ba64da']
    for(let i=0;i<6;i++) {
      const y=44+i*61
      fill(12,y,134,55,'#252933')
      fill(11,y,6,55,colors[i])
      line(['MOVERS','WASH','PARS','BOOTH','BLINDERS','HAZE'][i],32,y+32)
      for(let j=0;j<8;j++) {
        const x=151+j*76
        fill(x,y,71,55,j===1?'#e7eef3':'#334151')
        fill(x+2,y+2,67,51,j===1?colors[i]:'#1b222b')
        fill(x+2,y+2,67,5,colors[(j+i)%6])
        line('CUE '+(j+1),x+10,y+35)
      }
    }
  })
  return [console,cues]
}

export function createUpper(scene, tex, marks) {
  const {box,rod,finish} = workshop(scene)
  const black = metal(0x17181c,.38,.44)
  const dark = metal(0x303338,.51,.35)
  const trim = metal(0xa2a3a4,.76,.3)
  const seat = metal(0x543831,.03,.81)
  const cream = metal(0xe5dacc,.04,.73)
  const plywood = tex(0,1.25,.45,0xd1b692,.76,.76)
  const wall = tex(0,3.5,1.48,0xe4c7a7,.92,1.1)
  const brick = tex(1,.47,1.65,0xe2cabe,.87,1.24)
  const warm = lit(0xffdca7,2.2), violet = lit(0xadbbff,1.7), red = lit(0xff4d32,2)
  const screens = displays(marks)
  const pi=Math.PI

  // Black frame and kick plates with pickets on each return. A shallow shelf
  // overhangs the balcony frame towards the stage and over the fixture bar.
  box(dark,0,4.556,15.42,4.52,.112,1.16)
  box(black,0,4.619,15.42,4.49,.014,1.15)
  box(trim,0,4.51,14.835,4.5,.015,.016)
  box(plywood,0,3.43,15.22,4.31,.31,.11)
  box(black,0,3.278,15.19,4.34,.044,.112)
  box(black,0,3.595,15.22,4.32,.032,.107)
  for (const side of [-1,1]) {
    const x = 2.11*side
    box(black,x,3.43,16.1,.11,.34,1.8)
    for (const z of [15.28,16.06,16.97]) {
      box(black,x,4.11,z,.069,1.02,.069)
      box(dark,x,3.63,z,.139,.06,.139)
    }
    for(let i=1;i<=12;i++) box(black,x,4.14,15.28+i*.13,.018,.95,.018)
    for(const y of [3.69,4.64]) box(black,x,y,16.12,.05,.051,1.75)
    rod(dark,x,4.01,15.36,x,4.52,14.905,.027)
    for(const j of [.55,1.81]){
      box(black,side*j,4.06,15.29,.089,.92,.09)
      box(black,side*j,4.477,15.4,.052,.061,1.094)
      rod(dark,side*j,3.95,15.29,side*j,4.48,15.87,.023)
    }
  }
  for(const y of [3.7,4.47]) box(black,0,y,15.275,4.22,.047,.056)
  for(let i=-16;i<=16;i++) box(black,i*.123,4.09,15.275,.018,.78,.018)
  // Six yoke-mounted PARs and a daisy chain of cable loops.
  rod(black,-2.11,3.622,15.045,2.11,3.622,15.045,.036)
  for(let i=0;i<6;i++) {
    const x= (i-2.5)*.77
    box(black,x,3.47,15.08,.076,.4,.26)
    for(const side of [-1,1]) box(black,x+.129*side,3.72,15.03,.029,.21,.057)
    rod(black,x,3.806,15.173,x,3.752,14.886,.124)
    rod(dark,x,3.756,14.91,x,3.748,14.87,.133)
    for(let j=0;j<7;j++) {
      const dx = j ? .068*Math.sin(j*pi/3):0, dy=j ? .068*Math.cos(j*pi/3):0
      rod(i%2 ? violet : warm,x+dx,3.749+dy,14.87-.19*dy,x+dx,3.748+dy,14.86-.19*dy,.026)
    }
    if(i<5) {
      for(let j=0;j<8;j++) {
        const y=k => 3.64-.145*Math.sin(pi*k/8)
        rod(black,x+j*.77/8,y(j),15.09,x+(j+1)*.77/8,y(j+1),15.09,.011)
      }
    }
  }
  // A pair of consoles. The operator can see over both seated displays.
  for(const i of [0,1]) {
    const x = i ? 1.04 : -1.04
    box(black,x,4.68,15.54,1.58,.098,.795)
    box(dark,x,4.734,15.54,1.56,.017,.78)
    for(const side of [-1,1]) box(black,x+.783*side,4.71,15.54,.043,.16,.811)
    for(const side of [-1,1]){
      const a=x+.387*side
      box(black,a,4.86,15.204,.731,.325,.055,-.42)
      face(scene,screens[(i+(side===1?1:0))%2],a,4.873,15.234,.695,.29,0,-.42)
      box(trim,a,4.868,15.173,.138,.019,.012,-.23)
      for(let j=-6;j<=6;j++)
        box(dark,a+.041*j,4.96,15.129,.027,.011,.006,-.23)
    }
    for(let j=0;j<24;j++) {
      const a=x+(j-11.5)*.058+(Math.floor(j/8)-1)*.033
      const status=j%7===0 ? red : j%5===0 ? warm : violet
      box(black,a,4.744,15.718,.008,.006,.24)
      box(trim,a,4.761,15.705+.081*Math.sin(7.18*j+2*i),.036,.028,.052)
      box(status,a,4.749,15.884,.033,.016,.018)
      for(let k=0;k<2;k++) {
        box(k ? dark : status,a,4.753,15.548-.062*k,.032,.019,.032)
        rod(k ? dark : black,a,4.743,15.352+.061*k,a,4.784,15.352+.061*k,.017)
      }
    }
    box(black,x,4.685,15.11,1.35,.1,.052)
    for(let c=0;c<7;c++) {
      const socket=x+(c-3)*.17
      rod(trim,socket,4.682,15.09,socket,4.682,15.042,.019)
      rod(black,socket,4.682,15.04,socket+.05,4.658,14.966,.008)
      rod(black,socket+.05,4.658,14.966,x,4.648,14.936,.008)
    }
    // Talkback microphone on a bent gooseneck.
    const mx = x+.718
    rod(dark,mx,4.743,15.397,mx,5.072,15.43,.01)
    rod(dark,mx,5.072,15.43,mx-.045,5.173,15.634,.01)
    rod(black,mx-.045,5.173,15.634,mx-.067,5.206,15.707,.025)
  }
  for(let i=0;i<3;i++){
    box(black,0,4.697+i*.092,15.31,.39,.084,.475)
    box(dark,0,4.697+i*.092,15.554,.399,.081,.018)
    for(let k=0;k<5;k++) box(k ? violet : red,.055+.023*k,4.697+i*.092,15.566,.013,.009,.008)
  }

  // Brick piers frame two wide openings. From the floor looking back, the
  // upper bar appears to the left and the timber flag is on the right.
  box(wall,-7.46,5.45,22,9.08,3.7,.23)
  box(plywood,2.675,5.45,22,1.56,3.7,.23)
  box(plywood,11.7,5.45,22,2.17,3.7,.23)
  for(const [x,w] of [[-.485,4.47],[7,6.8]]){
    box(tex(1,w/2.31,.17,0xe3cbb8,.86,1.2),x,7.116,22,w,.368,.34)
    box(black,x,6.899,22,w,.066,.29)
    for(const side of [-1,1]) box(black,x+side*(w/2-.034),5.24,22,.068,3.29,.275)
  }
  for(const x of [-2.925,1.947,3.401,10.6,12.6]){
    box(brick,x,5.45,22,.4,3.7,.34)
    box(black,x,3.674,22,.42,.143,.365)
  }
  box(black,-7.48,3.674,21.884,9.04,.143,.063)
  const stripe = tex(0,1.67,.092,0xca4634,.88,1)
  const white = tex(0,1.67,.092,0xfff0d8,.88,1)
  const navy = tex(0,.68,.65,0x2c4569,.78,.85)
  const star = graphic(768,524,(c,w,h)=>{
    c.fillStyle='#faf0da'
    for(let row=0;row<9;row++) for(let j=0;j<6-row%2;j++) {
      const x=(j+.5+.5*(row%2))*w/6, y=(row+.75)*h/9.5
      c.beginPath()
      for(let k=0;k<10;k++) {
        const a=k*pi*.2, r=k%2?12:30
        c.lineTo(x+r*Math.sin(a),y-r*Math.cos(a))
      }
      c.fill()
    }
  })
  box(black,-7.36,5.547,21.862,3.91,2.096,.092)
  for(let i=0;i<13;i++)
    box(i%2 ? white : stripe,-7.36,6.482-i*.156,21.79,3.856,.153,.07)
  box(navy,-6.205,6.014,21.749,1.545,1.09,.035)
  face(scene,new T.MeshStandardMaterial({map:star,alphaTest:.45}),-6.205,6.014,21.728,1.545,1.09,pi)
  rod(black,2.682,5.8,21.94,2.682,5.8,21.602,.493)
  rod(plywood,2.682,5.8,21.602,2.682,5.8,21.593,.464)
  const badge=new T.MeshStandardMaterial({map:marks.dark,alphaTest:.3})
  face(scene,badge,2.682,5.8,21.581,.74,.13,pi)

  // Returns of the bar, a rear table area, and the public side of the office
  // wall. The floor behind the opening continues to the second office door.
  box(wall,7,5.45,26.08,8,3.7,.176)
  for(const x of [3.09,10.91]) box(wall,x,5.45,24.53,.18,3.7,2.94)
  const table = (x,z) => {
    rod(black,x,3.603,z,x,3.645,z,.32)
    rod(black,x,3.644,z,x,4.569,z,.055)
    rod(dark,x,4.561,z,x,4.64,z,.442)
    rod(plywood,x,4.633,z,x,4.66,z,.431)
    for(const s of [-1,1]){
      const a=x+s*.716
      rod(black,a,3.604,z,a,3.643,z,.173)
      rod(black,a,3.641,z,a,4.291,z,.033)
      rod(seat,a,4.279,z,a,4.368,z,.2)
      rod(trim,a,3.846,z,a-s*.182,3.846,z,.013)
      rod(trim,a-s*.182,3.846,z-.122,a-s*.182,3.846,z+.122,.013)
    }
    rod(warm,x+.12,4.66,z-.08,x+.12,4.73,z-.08,.038)
  }
  for(const pair of dining) table(...pair)
  for(const [xA,xB,zA,zB] of doorway) {
    const x=(xA+xB)/2,z=(zA+zB)/2,w=xB-xA,d=zB-zA
    box(xA>24 ? cream : wall,x,5.45,z,w,3.7,d)
    box(black,x,3.68,z,w+.038,.16,d+.038)
    box(black,x,7.23,z,w+.038,.14,d+.038)
  }
  for(const [x,z,flat] of [[15,20.4,false],[18.8,25,true],[24.67,19.125,false]]){
    box(dark,x,6.66,z,flat?1.8:.218,1.28,flat ? .218:1.8)
    for(const side of [-1,1]) box(black,x+(flat?side*.877:0),4.815,z+(flat?0:side*.877),flat ? .09:.253,2.43,flat ? .253:.09)
    box(black,x,5.989,z,flat?1.8:.269,.079,flat ? .269:1.8)
  }
  const plaque = new T.MeshBasicMaterial({map:graphic(512,135,(c,w,h)=>{
    c.fillStyle='#151717'; c.fillRect(0,0,w,h)
    c.fillStyle='#ffe9cd'; c.font='bold 59px sans-serif'; c.textAlign='center'
    c.fillText('OFFICES',256,89)
  })})
  face(scene,plaque,14.888,6.284,20.4,.855,.225,-pi/2)
  face(scene,plaque,18.8,6.284,25.112,.855,.225)

  // Office workstations, storage and a separate meeting area. Furniture and
  // doorways stay out of the diagonal aisle connecting the entrances.
  const chair=(x,z,back) => {
    rod(black,x,3.683,z,x,4.054,z,.034)
    for(let j=0;j<5;j++) {
      const a=j*pi*.4, tx=x+Math.sin(a)*.294, tz=z+Math.cos(a)*.294
      rod(black,x,3.699,z,tx,3.681,tz,.024)
      box(dark,tx,3.644,tz,.079,.078,.047)
    }
    box(dark,x,4.084,z,.557,.101,.536)
    box(black,x+back*.264,4.375,z+(back ? 0 : .264),back ? .083:.53,.545,back ? .53:.083)
  }
  for(const [x,z] of workplaces){
    box(plywood,x,4.343,z,2.35,.072,.944)
    for(const s of [-1,1]){
      box(dark,x+s*1.083,3.958,z,.045,.719,.835)
      if (s === 1) box(dark,x,3.924,z-.293,2.148,.059,.065)
    }
    box(cream,x-.792,3.962,z,.491,.689,.79)
    for(let j=0;j<3;j++){
      box(cream,x-.792,3.748+.218*j,z+.408,.474,.209,.025)
      box(dark,x-.792,3.802+.218*j,z+.431,.23,.018,.024)
    }
    box(dark,x,4.393,z-.18,.4,.029,.207)
    box(black,x,4.56,z-.21,.05,.349,.051)
    box(dark,x,4.741,z-.178,.715,.414,.053)
    box(black,x,4.742,z-.144,.682,.374,.017)
    box(violet,x+.312,4.544,z-.147,.016,.009,.012)
    box(dark,x,4.392,z+.186,.448,.022,.158)
    box(cream,x+.705,4.398,z-.048,.248,.035,.319,0,.162)
    rod(cream,x-.516,4.379,z+.22,x-.516,4.508,z+.22,.047)
    rod(seat,x-.516,4.508,z+.22,x-.516,4.51,z+.22,.04)
    chair(x,z+.78,0)
    box(black,x,7.243,z,1.426,.091,.426)
    box(warm,x,7.19,z,1.382,.016,.394)
  }
  for(let j=0;j<6;j++){
    const x=25.97+j*.808
    box(plywood,x,4.443,7.324,.795,1.674,.568)
    box(black,x+.305,4.412,7.643,.026,.195,.064)
  }
  for(let j=0;j<4;j++){
    const x=20.64+j*.873
    box(cream,x,4.187,24.612,.862,1.169,.572)
    for(let k=0;k<4;k++) box(black,x,3.81+.274*k,24.297,.195,.031,.054)
  }
  box(plywood,27.965,4.345,12.96,1.925,.09,5.74)
  for(const z of [10.42,15.48]){
    box(black,27.965,3.949,z,1.45,.702,.09)
    box(black,27.965,7.243,z,1.426,.091,.426)
    box(warm,27.965,7.19,z,1.382,.016,.394)
  }
  for(let j=0;j<5;j++) for(const s of [-1,1]) chair(27.96+s*1.235,10.842+j*1.07,s)
  box(black,30.904,5.433,12.98,.146,1.748,3.062)
  face(scene,new T.MeshBasicMaterial({map:marks.word,alphaTest:.25}),30.827,5.442,12.98,1.906,.332,-pi/2)
  box(black,28.118,3.8,24.439,4.112,.398,.945)
  box(seat,28.118,4.291,24.72,4.112,.757,.31)
  for(let i=0;i<4;i++) box(seat,26.601+i*1.011,4.061,24.298,1.003,.151,.636)
  finish()
}
