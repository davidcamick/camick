// All distances in metres from the centre of the photo wall. The interaction
// volumes include the physical labels so the crosshair can rest on either.
export const keepsakes = [
  {title:'My computer',body:'I’ve been into computers for as long as I can remember. This is where I cut games and concerts, build apps and put together websites like this one.'},
  {title:'Layer by layer',body:'I love 3D printing. I can draw something on my computer, send it to the printer and hold it in my hands a few hours later.'},
  {title:'After hours',body:'I’ll start working on an app or a website at my desk and keep coding on my laptop in bed. Some of my favorite projects began with a problem I ran into while editing.'},
  {title:'In my camera bag',body:'I shoot on a Sony α7 V. I use a 35mm f/1.2 in low light, a 28–70mm for everyday shoots and a 70–200mm f/2.8 when the action is downfield.'},
  {title:'Atlanta, Georgia',body:'I grew up just outside Atlanta. It’s still home, even while I’m studying public health on the pre-med track at Alabama in Tuscaloosa.'},
  {title:'Meet Lion',body:'This is Lion, my golden Cairn terrier. He’s asleep, so I’ll keep this one short.'}
]

// code, centre, full size, reach
export const memories = [
  [7,1.05,1.02,.108,1.09,.44,.108,2.2],
  [5,.38,1.68,.09,3.82,1.67,.11,2.22],
  [50,-2.97,1.11,3.79,1.12,.92,2.23,2.2],
  [51,-3.04,1.15,5.32,.75,.87,.85,2.15],
  [52,1.64,.80,2.92,.67,.65,.65,2.3],
  [53,3.19,1.33,5.22,.56,.87,1.87,2.25],
  [54,3.43,2.1,2.27,.14,1.26,2.03,2.92],
  [55,.76,.20,2.28,.77,.46,.99,2.25],
  [10,0,1.32,7.98,1.98,2.64,.09,2.15]
]

function nearby({x,z,eye=1.56,yaw,pitch=0}){
  const ray=[-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)]
  const origin=[x,eye,z]
  let hit=-1,dist=Infinity
  for(const box of memories){
    let near=0,far=box[7]
    for(let i=0;i<3;i++){
      const d=box[i+1]-origin[i],r=.5*box[i+4]
      if(Math.abs(ray[i])<.00001){
        if(Math.abs(d)>r)far=-1
      }else{
        const l=(d-r)/ray[i],h=(d+r)/ray[i]
        near=Math.max(near,Math.min(l,h))
        far=Math.min(far,Math.max(l,h))
      }
    }
    if(near<=far&&near<dist){hit=box[0];dist=near}
  }
  return hit
}

function inside(x,z){
  if(z>8.09||z<.43||Math.abs(x)>3.13)return false
  if(z>5.99&&Math.abs(x)>.68)return false
  if(x< -2.36&&z>2.29)return false // worktop and tower
  if((x+2.34)**2+(z-3.91)**2<.64**2)return false
  if(x< -2.36&&z<1.07)return false // window planter
  if(x>.87&&z>1.00&&z<3.57)return false // bed
  if(x>2.39&&z>=3.57&&z<4.31)return false // bedside cabinet
  if(x>2.46&&z>=4.31)return false // camera shelving
  if(((x-.76)/.65)**2+((z-2.28)/.77)**2<1)return false
  return true
}
function label(x,z){
  if(z>6.25)return 'Bedroom door'
  if(z<1.12)return 'Photo wall'
  if(x< -1.17)return z>4.66?'3D printer':'Editing desk'
  if(x>1.5&&z>4.35)return 'Camera shelf'
  if(Math.hypot(x-.76,z-2.28)<1.35)return 'Lion'
  return 'Bedroom'
}
const end=[-.17,4.88,-.018,-.125,1.44,0]
const arrival=[
  [0,0,7.48,0,.015,1.57,0],
  [.76,-.02,6.12,.12,-.041,1.55,.006],
  [1.54,.03,5.33,.58,-.124,1.46,.012],
  [2.29,-.26,4.61,.17,-.174,1.33,-.008],
  [2.97,-.51,4.19,-.341,-.205,1.32,-.01],
  [3.95,...end]
]
const track=[
  arrival[0],
  [1.36,0,5.81,.29,-.08,1.52,.008],
  [2.87,-.93,4.98,1.59,-.156,1.4,.012],
  [4.23,-1.26,4.74,.96,-.161,1.42,0],
  [5.83,-1.29,3.64,.24,-.025,1.48,-.007],
  [7.51,-.64,2.42,-.403,.054,1.51,0],
  [8.76,-.71,2.11,-.94,-.38,1.25,.004],
  [10.13,-.57,2.97,-1.185,-.536,.99,0],
  [11.54,-.02,3.81,-1.39,-.103,1.23,-.007],
  [13.25,.96,4.73,-1.76,-.009,1.37,0],
  [15.06,.04,5.04,-.46,-.155,1.41,.008],
  [16.42,...end]
]
const cuts=[['Bedroom door',0],['3D printer',2.87],['Editing desk',4.23],['Photo wall',7.51],['Lion',10.13],['Camera shelf',13.25],['Bedroom',16.42]]
export const bedroom={track,cuts,arrival,inside,crossing:(x,z)=>Math.abs(x)<=.68&&z>=8,nearby,label}


// The two sides of the pocket door have opposite local forward axes.
// Do not open it from the listening room behind the same studio wall.
export function doorOpening(zone,{x,z}){
  if(!zone&&z>11.43)return 0
  const across=Math.abs(x-(zone?0:1.65))
  const d=Math.hypot(Math.max(0,across-.73)*1.85,z-(zone?8:11.19))
  const k=Math.max(0,Math.min(1,(2.81-d)/2.03))
  return k*k*(3-2*k)
}
export function throughDoor(p,fromRoom){
  return {...p,x:1.65-p.x,z:19.19-p.z,yaw:p.yaw+(fromRoom?Math.PI:-Math.PI)}
}
