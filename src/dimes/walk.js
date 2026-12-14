import { galleryBlocks, stageBlocks } from './gallery.js'
import { barBlocks, highBarBlocks } from './bars.js'
import { upperBlocks } from './upper.js'

import { stairs, pit, insidePit, pitRails } from './stairs.js'
export { stairs }
export const locations = [
  ['Dance floor', -.46, 0, 1.5, -.028, .137],
  ['Stage', 3.15, 1.25, -12.15, Math.PI+.26, -.07],
  ['Behind the DJ', -1.57, 1.25, -14.65, Math.PI+.36, -.17],
  ['Backstage', 5.47, 1.25, -17.32, 1.5, -.07],
  ['Mezzanine', -4, 3.6, 18.1, -.14, -.095],
  ['Upper bar', 7, 3.6, 20.3, Math.PI, -.04],
  ['Main bar', 4.9, 0, 18.9, Math.PI, -.026],
  ['Stage VIP', -8.4, 3.6, -4.25, -.72, -.21],
  ['Room overview', .45, 0, 1.1, Math.PI, .092],
  ['VIP stairs', 10.8, 2.88, -4.6, 2.46, -.16],
  ['Production booth', .35, 3.6, 16.56, .013, -.175],
  ['Pit', -.68, pit.y, -3.86, -.078, .254],
  ['Low bar', 8.3, 0, -8.43, -Math.PI/2, -.09],
  ['Both dance floors', -8.42, 3.6, -7.88, -2.1, -.49],
]
const pairs = blocks => blocks.flatMap(([l,h,n,s])=>[[l,h,n,s],[-h,-l,n,s]])
export const posts = [[-2.15,15.55],[2.15,15.55],[-9.48,16.7],[9.48,16.7]]
const downstairs=[
  ...barBlocks,
  ...posts.map(([x,z])=>[x-.36,x+.36,z-.36,z+.36]),
  [-12,-11.26,4,8], [11.95,12.08,-13.4,17], [14.93,15.07,-6.8,4.6],
  ...pitRails.map(([lo,hi])=>[lo,hi,pit.rear-.045,pit.rear+.045]),
  [pit.left-.065,pit.left+.035,pit.front,pit.rear],
  [pit.right-.035,pit.right+.065,pit.front,pit.rear],
  ...pairs([[3.65,6.22,-10,-9.29]]),
]
const platform=[
  ...stageBlocks,
  [11.95,12.08,-17.3,-16.3], [11.95,12.08,-13.4,-6.8],
  [-6.14,6.14,-16.33,-15.6], [-1.91,1.91,-13.04,-12.2],[-.3,.3,-13.64,-12.8],
  // Keep dancing guests out of the entry lane and off the relocated PA cases.
  ...pairs([[4.4,5.86,-14.73,-13.79],[4.36,5.9,-17.63,-16.69],[1,4.8,-19,-18.1],[1.26,2.09,-10.92,-10.23],
    [3.355,3.785,-11.22,-10.74],[5.305,5.735,-11.22,-10.74],
    [2.48,2.82,-10.39,-10],[4.83,5.17,-10.39,-10]])
]
const upstairs=[...upperBlocks,...highBarBlocks,...galleryBlocks,
  ...pairs([[2.15,10,16.96,17.04],[2.12,2.18,15.25,17]])]
const clear = (blocks,x,z,r) => !blocks.some(([l,h,n,s])=>x>=l-r&&x<=h+r&&z>=n-r&&z<=s+r)

export function ground(x,y,z,r=.21,state){
  if(z>23.5 || (x>12 && z< -6.8))return null
  if(x< -12+r || x>32-r || z< -26+r || z>37-r) return null
  const a=Math.abs(x)
  for(const s of stairs){
    if(y>3.32&&s.to!=='upper')continue
    const u=(z-s.foot)/(s.top-s.foot)
    if(u>=0&&u<1&&x>=s.lo-r&&x<=s.hi+r){
      if(x<s.lo+r||x>s.hi-r)return null
      return s.height*u
    }
  }
  if(y>3.32){
    const deck=(z>=17 && z<=32-r && x<=31-r) || (z>=7+r&&z<17&&x>=15&&x<=31-r)
    const vip=a>7.6+r && a<12-r && (x<0 ? z>=-22+r&&z<=-3.5 : z>=-20+r&&z<=-6)
    const booth=a<2.15-r && z>=15.25+r && z<17
    if(!(vip||deck||booth) || !clear(upstairs,x,z,r)) return null
    if(vip&&a<10+r&&z>(x<0?-3.5:-6)-r) return null
    return 3.6
  }
  if(z<=-10 || (x>12 && z<=-6.8)) {
    if(x<=12&&z< -22+r || x>12&&z< -19.5&&x>26.5 || x>26.5&&z> -14.5) return null
    if(x>22 && z< -22.5 || x<12 && z> -10-r && !(x> -11.85+r&&x< -9.25-r)) return null
    return clear(platform,x,z,r)?1.25:null
  }
  if(x>31-r || (z>32 && (x<20+r||x>30-r)) || (x>15 && z<4.6))return null
  if(!clear(downstairs,x,z,r)) return null
  if(insidePit(x,z)) return z>pit.front+r ? pit.y:null
  if(z< -6.8&&x< -9)return null
  return 0
}
