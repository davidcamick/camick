// Each flight is a silent recording of the corresponding portrait camera
// path in routes.mjs. Only sequential visits need motion. Links, jumps and
// changes of direction always have a still frame to land on immediately.
export const rooms = ['studio','football','live','films','lab','camp','faith']
export const flights = [[0,1],[1,2],[2,3],[3,0],[0,4],[4,5],[5,6]]
export const poster = (zone,wide) => '/assets/tour/'+rooms[zone]+(wide?'-wide':'')+'.webp'
export const movie = (from,to) => '/assets/tour/'+rooms[from]+'-'+rooms[to]+'.mp4'

export function flightFor(from,to,connection){
  if(connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType))return null
  return flights.some(([a,b])=>a===from&&b===to) ? movie(from,to) : null
}

// Projected bounds of the tappable exhibits, measured in the original
// renderer with world.pick(). The wide camera sees more of each side wall.
const prints = {
  3:[
    [8,34,48,49,{film:'dimes-baby'}],
    [52,34,92,49,{film:'gta-two-dimes'}],
    [29,50,71,64,{film:'byx-rush'}]
  ],
  4:[[0,50,7,66,{project:1}],[19,50,81,66,{project:0}],[93,50,100,66,{project:2}]],
  5:[[67,45,95,50,{profile:true}]]
}
const widePrints = {
  3:[
    [35,29,49,48,{film:'dimes-baby'}],
    [51,29,65,48,{film:'gta-two-dimes'}],
    [43,49,57,68,{film:'byx-rush'}]
  ],
  4:[[6,47,35,74,{project:1}],[40,51,60,71,{project:0}],[65,47,94,74,{project:2}]],
  5:[[0,35,6,71,{keepsake:50}],[56,44,65,50,{profile:true}],[76,51,100,83,{keepsake:52}]]
}

export function pickPrint(zone,{left,top,width,height},clientX,clientY){
  const wide=width>height
  const targets=(wide?widePrints:prints)[zone]
  if(!targets)return
  // Undo the centered object-fit: cover crop, including after rotation.
  const aspect=wide?16/9:6/13
  const x=50+100*(clientX-left-width/2)/Math.max(width,height*aspect)
  const y=50+100*(clientY-top-height/2)/Math.max(height,width/aspect)
  return targets.find(([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b)?.[4]
}
