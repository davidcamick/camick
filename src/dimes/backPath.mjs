import { chapters } from '../data/catalog.mjs'

// East service entrance and the original stage share one 1.25 m deck.
// The only turn is in the entry vestibule. From the wall of films onward
// the entire line to the decks is walkable, including in free exploration.
const { abs, sin, cos, hypot, PI }=Math
export const clubTrack=[
  [0,29.9,-8.52,-.11,.032,2.81,0],
  [1.74,29.26,-12.4,-1.49,.012,2.77,-.011],
  [2.55,29.21,-14.14,-.52,-.039,2.81,.012],
  [3.57,28.16,-14.78,.35,.024,2.84,.016],
  [4.61,25.97,-14.65,.72,.012,2.78,-.013],
  [5.43,24.45,-15.21,2.33,-.042,2.83,-.009],
  [6.29,22.01,-15.79,3.08,-.052,2.87,0],
  [7.44,19.56,-15.56,2.34,-.036,2.85,.014],
  [8.42,17.03,-14.99,1.01,.038,2.79,.01],
  [9.89,13.35,-14.84,1.59,.011,2.79,.002],
  [10.85,10.45,-14.85,1.72,.005,2.76,.003],
  [11.92,7.58,-14.79,2.02,.056,2.79,.017],
  [12.97,4.98,-14.42,2.12,.03,2.92,-.007],
  [14.14,2.01,-14.58,2.16,-.102,2.99,-.014],
  [15.12,.46,-15.03,2.97,-.10,3.13,.009],
  [16.13,0,-15.24,PI,-.035,3.24,0]
]
export const clubCuts=[
  ['Backstage',1.74],['Production',6.29],['Stage wing',9.89],['DJ booth',14.14],['Main stage',16.13]
]

// Film ID, x, world y, z, normal yaw and width in metres. Coordinates
// also drive the physical screens and click targets in the renderer.
export const filmFaces=chapters[2].films.map(({id},i)=>i<2
  ? [id,31.81,2.84,-12.4-3.2*i,-PI/2,2.69]
  : i===2?[id,27.92,2.84,-9.79,PI/2,2.66]
  : [id,18.39-1.739*(i-3),2.88,-12.37,PI,1.54])
export const feeds=filmFaces.slice(0,6).map(([id],i)=>
  [id,23.345-1.445*(i%3),2.59+.827*(i<3),-12.51,PI,1.362])

// Five contiguous four-metre bays sit on the existing service slab. Keep
// the clear corridor between the production gallery and the dressing rooms.
// A missing film is a live visualizer, never an unrelated performance.
export const doorZ=-17.55, rearZ=-24.65, doorHalf=1.14
export const greenRooms=[
  { x:30, name:'Fetty Wap',       color:0xffa84a, role:'Concert', film:'fetty-wap' },
  { x:26, name:'The Chainsmokers',color:0x6bbdff, role:'Duo' },
  { x:22, name:'NLE Choppa',      color:0xff5673, role:'Concert' },
  { x:18, name:'2checks',         color:0x63ffbd, role:'Tuscaloosa DJ' },
  { x:14, name:'Matroda',         color:0xc185ff, role:'DJ set', film:'matroda' }
]
export const greenFaces=greenRooms.filter(g=>g.film).map(g=>[g.film,g.x,2.98,rearZ+.295,0,2.81])
export const greenPrints=greenRooms.filter(g=>g.film).map(g=>[g.film,g.x+1.714,3.218,-21.72,-PI/2,1.842])
export const roomAt=(x,z)=>z<doorZ && greenRooms.find(g=>abs(g.x-x)<2)
const greenWalls=greenRooms.flatMap(({x})=>[
  [x-2,x-doorHalf,doorZ,doorZ],[x+doorHalf,x+2,doorZ,doorZ],
  [x+2,x+2,rearZ,doorZ],[x-2,x+2,rearZ,rearZ]
])
// Leave a 2.9 m opening in line with the original club's service portal.
export const walls=[
  ...greenWalls,[12,12,rearZ,doorZ],[32,32,-17.55,-6.8],[27.7,32,-6.8,-6.8],
  [27.7,27.7,-12.09,-6.8],[12,27.7,-12.09,-12.09],
  [12,12,-17.55,-16.3],[12,12,-13.4,-12.09]
]
const backBlocks=[
  ...walls.map(([l,r,n,s])=>[l-.11,r+.11,n-.11,s+.11]),
  [19.51,24.29,-13.28,-12.09], // console
  [24.32,25.9,-13.13,-12.09], // rack
  [31.81,32,-16.99,-11.02],[12.38,19.25,-12.37,-12.09],[27.7,27.93,-11.21,-8.37],
  ...greenRooms.flatMap(({x})=>[
    [x-2,x-1.23,-20.02,-18.34],          // dressing mirror and counter
    [x+1.34,x+2,-19.92,-18.23],          // garment rack
    [x-2,x-.81,-22.98,-20.4],            // wardrobe sculpture and instruments
    [x+.945,x+2,-23.1,-20.33],           // banquette
    [x-1.68,x+1.68,rearZ,rearZ+.49]      // TV credenza
  ])
]
const paired=[
  [1,4.8,-19,-18.1],[4.36,5.9,-17.63,-16.69],
  [1.26,2.09,-10.92,-10.23],[3.355,3.785,-11.22,-10.74],
  [5.305,5.735,-11.22,-10.74],[2.48,2.82,-10.39,-10],[4.83,5.17,-10.39,-10],
  [10.98,12,-13.18,-11.18],[10.04,10.72,-12.74,-11.62],
  ...[-17,-13.5,-10.18].map(z=>[7.62,7.89,z-.14,z+.14])
]
const stageBlocks=[
  ...paired.flatMap(([l,r,n,s])=>[[l,r,n,s],[-r,-l,n,s]]),
  [-7.89,-7.62,-20.14,-19.86],[-12,-10.98,-16.02,-14.02],[-10.72,-10.04,-15.58,-14.46],
  [-6.14,6.14,-16.33,-15.6],[-1.91,1.91,-13.04,-12.2],[-.39,.39,-13.75,-12.8],
  [11.91,12.09,-13.4,-10],[11.91,12.09,-22,-16.3]
]
const obstacles=[...backBlocks,...stageBlocks]
export function clubInside(x,z){
  const pad=.236
  const stage=x>=-12+pad&&x<=12&&z>=-22+pad&&z<=-10-pad
  const wing=x>=12&&x<32&&z>=rearZ&&z<=-6.8&&(x>=27.7||z<=-12.09)
  if(!stage&&!wing)return false
  return !obstacles.some(([l,r,n,s])=>x>=l-pad&&x<=r+pad&&z>=n-pad&&z<=s+pad)
}
export const clubCrossing=(x,z)=>abs(x-29.9)<1.06&&z>=-7.36
export function clubLabel(x,z){
  const room=roomAt(x,z)
  if(room)return room.name+' • Green room'
  if(x>=26)return 'Backstage'
  if(x>16.7)return 'Production'
  if(z< -15.67||abs(x)>6.3)return 'Stage wing'
  return z< -12.78&&z> -15.06&&abs(x)<3.2?'DJ booth':'Main stage'
}
const allFaces=[...filmFaces,...feeds,...greenFaces]
export function captionSize(width) {
  // Confidence feeds have an on-screen name strap. Framed films carry a
  // separate two-line lightbox, narrow enough for the recess in the slats.
  const feed=width===feeds[0][5]
  const height=feed?.099:Math.min(.315,width*.153)
  return { feed, height, dy: -width*9/32+(feed?height*.5:-.1-height*.5) }
}
export function clubNearby({x,z,yaw,pitch=0,eye=2.81}){
  const a=-sin(yaw)*cos(pitch),b=-cos(yaw)*cos(pitch)
  function sees(cx,cy,cz,angle,width,height,limit){
    const f=sin(angle),g=cos(angle)
    const face=-a*f-b*g
    if(face<.42)return false
    const d=((x-cx)*f+(z-cz)*g)/face
    return d>0&&d<limit&&abs((x+a*d-cx)*g-(z+b*d-cz)*f)<=width*.5&&
      abs(eye+sin(pitch)*d-cy)<=height*.5
  }
  if(sees(29.9,2.48,-6.94,PI,2.18,2.43,1.91))return 10
  for(const [,cx,cy,cz,angle,w] of allFaces){
    if(sees(cx,cy,cz,angle,w,w*.5625,2.1))return 2
    const {height,dy,feed}=captionSize(w)
    if(!feed&&sees(cx,cy+dy,cz,angle,w,height,2.1))return 2
  }
  for(const [,cx,cy,cz,angle,w] of greenPrints)
    if(sees(cx,cy,cz,angle,w,w*.5625,2.1))return 2
  const d=hypot(x,z+12.64)
  if(d<2.13&&d>.1&&(-a*x-b*(z+12.64))>.65*d&&pitch<.15&&pitch>-1.42)return 2
  return -1
}
