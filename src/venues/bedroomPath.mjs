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
  if(z<1.12||(x<-.49&&z<2.45))return 'Photo wall'
  if(x< -1.17)return z>4.66?'3D printer':'Editing desk'
  if(x>1.5&&z>4.35)return 'Camera shelf'
  if(Math.hypot(x-.76,z-2.28)<1.35)return 'Lion'
  return 'Bedroom'
}
const end=[-.17,4.88,-.018,-.125,1.44,0]
// The short route keeps moving toward the photographs. The personal
// keepsakes still respond to a visitor exploring the room on foot.
const arrival=[
  [0,0,7.48,0,.015,1.57,0],
  [.54,-.01,6.45,.04,-.017,1.55,.002],
  [1.22,-.10,5.42,.064,-.083,1.49,.001],
  [2.16,...end]
]
const track=[
  arrival[0],
  [1.4,-.18,5.79,.43,-.072,1.52,.004],
  [2.48,-.90,4.97,.98,-.124,1.48,.005],
  [3.38,-1.26,4.27,1.25,-.115,1.47,0],
  [4.81,-1.19,3.12,.31,-.012,1.51,-.004],
  [6.12,-.89,2.17,-.47,.06,1.54,0],
  [7.45,-.57,3.24,-.76,.02,1.52,.003],
  [8.94,.78,4.55,-1.56,-.035,1.48,.003],
  [9.83,1.56,4.98,-1.71,-.054,1.46,0],
  [11.23,.63,5.16,-.62,-.112,1.44,-.004],
  [12.56,...end]
]
const cuts=[['Bedroom door',0],['Editing desk',3.38],['Photo wall',6.12],['Camera shelf',9.83],['Bedroom',12.56]]
// The studio enters on the exact plane. Require actual travel back past
// that plane to exit, even when switching to walk mid-flight.
export const bedroom={track,cuts,arrival,inside,crossing:(x,z)=>Math.abs(x)<=.68&&z>8,nearby,label}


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
