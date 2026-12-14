// The sidelines are based on David's footage at 11.3 / 13.2 seconds in
// fsu-static-preview. The visiting band wraps the northeast corner around
// sections 122/123. Most props live in the structural batch so a camera
// operator, cable case and folding workbench don't each cost a draw call.
import * as T from 'three'
import { yard, plays } from './drive.mjs'
import { crimson, scriptA } from './alabamaMark.js'

const {sin,cos,PI,sqrt}=Math
const ink=0x19191d,steel=0x838389,homeKit=0x9d1326,sun=0xff7500,ivory=0xe9e4db
const signs=[-1,1]

export function pressLine(root,stone,lights,mobile,batch,surface,type){
  let seed=25032
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const choose=list=>list[Math.floor(rand()*list.length)]
  const [ctx,map]=surface(1024,512)
  const print=batch(root,'Yard markers and equipment graphics',map)
  for(let i=0;i<10;i++){
    const x=i*102
    ctx.fillStyle='#df2638';ctx.fillRect(x,0,102,128)
    ctx.fillStyle='#101018';ctx.fillRect(x+6,5,90,118)
    type(ctx,String(5+5*i),x+51,66,75,69,'#ffe76a')
  }
  ctx.fillStyle=crimson;ctx.fillRect(0,128,1024,128)
  scriptA(ctx,88,192,98,'white')
  type(ctx,'ALABAMA',569,194,676,68)
  ctx.fillStyle='#fc6604';ctx.fillRect(0,256,1024,128)
  type(ctx,'TENNESSEE',512,322,751,70)
  ctx.fillStyle='#29262c';ctx.fillRect(0,384,1024,128)
  type(ctx,'SABAN FIELD',512,450,764,70)
  // Face a vertical decal toward midfield.
  function board(x,z,y,w,h,u,v,l,r){
    const half=Math.sign(x)*w*.5
    print.wall(x,z-half,x,z+half,y,h,0xffffff,u,v,l,r)
  }
  const point=(x,y,z)=>new T.Vector3(x,y,z)
  function rod(a,b,w,c,target=stone,n=5,r=w){
    const u=new T.Vector3().subVectors(b,a).normalize()
    const v=new T.Vector3().crossVectors(u,Math.abs(u.y)>.98?point(1,0,0):point(0,1,0)).normalize()
    const q=new T.Vector3().crossVectors(u,v)
    const rim=(p,j,size)=>{
      const t=2*PI*j/n
      return p.clone().addScaledVector(v,size*cos(t)).addScaledVector(q,size*sin(t)).toArray()
    }
    for(let i=0;i<n;i++)target.quad(rim(a,i,w),rim(a,i+1,w),rim(b,i+1,r),rim(b,i,r),c)
  }
  function ground(x,z,rx,rz){
    const y=.008
    stone.quad([x-rx,y,z-rz],[x+rx,y,z-rz],[x+rx,y,z+rz],[x-rx,y,z+rz],0x22301b)
  }
  // Team work areas, equipment trunks with hardware, bench fans, coolers,
  // and folded sideline shelters just behind the coaches' areas.
  for(const s of signs){
    const dye=s===1?homeKit:sun
    for(let mark=-9;mark<=9;mark++){
      const k=9-Math.abs(mark)
      const x=25.92*s,z=mark*yard*5
      stone.block(x,.183,z,.31,.347,.397,ink)
      board(x-s*.158,z,.015,.386,.342,k*.09961+.002,(k+1)*.09961-.002,.756,.99)
    }
    for(let j=-3;j<=3;j++){
      const x=s*36.23,z=j*7.45
      ground(x,z,1.01,2.52)
      if(j===1||j===-3){
        for(const a of signs)for(const b of signs)stone.block(x+a*.93,1.04,z+b*1.93,.056,2.08,.056,steel)
        stone.block(x,2.08,z,2.12,.23,4.13,dye)
        for(const a of signs){
          const ridge=x+a*.053
          stone.quad([x+a*1.06,2.17,z-2],[x+a*1.06,2.17,z+2],[ridge,2.58,z+1.05],[ridge,2.58,z-1.05],dye)
          stone.quad([x-1.06,2.17,z+2*a],[x+1.06,2.17,z+2*a],[x+.055,2.58,z+1.05*a],[x-.055,2.58,z+1.05*a],dye)
        }
        board(x-s*1.07,z,1.98,3.11,.204,0,1,s===1?.507:.26,s===1?.74:.49)
        stone.block(x,.51,z,1.28,1.05,3.48,dye)
      }else{
        stone.block(x,.61,z,.86,.87,2.35,0x303439)
        stone.block(x,.91,z,.87,.073,2.38,steel)
        for(const a of signs){
          stone.block(x,.169,z+a,.67,.27,.215,ink)
          stone.block(x,.59,z+a*1.138,.89,.85,.062,steel)
          stone.block(x-.445*s,.75,z+a*.66,.023,.22,.165,steel)
          const top=point(x,1.59,z+a*.31)
          rod(point(x,1.07,z+a*.31),top,.219,0xee5807,stone,10,.247)
          rod(top,point(x,1.63,z+a*.31),.26,ivory)
          rod(point(x,1.632,z+a*.31),point(x,1.641,z+a*.31),.255,ivory,stone,10,.001)
        }
        board(x-s*.44,z,.28,1.84,.34,.01,.99,.012,.239)
        const fx=x-.12*s,fz=z+1.93
        stone.block(fx,.82,fz,.04,1.62,.073,steel)
        rod(point(fx+s*.24,1.67,fz),point(fx-s*.27,1.67,fz),.53,0x2d3034,stone,12)
        rod(point(fx-s*.29,1.67,fz),point(fx-s*.28,1.67,fz),.53,0x151719,stone,12,.001)
        for(let a=0;a<10;a++){
          const theta=a*PI/5
          rod(point(fx-s*.32,1.67,fz),point(fx-s*.3,1.67+.5*sin(theta),fz+.5*cos(theta)),.014,steel,stone,3)
        }
      }
    }
  }
  // Vest-clad photo line. Each camera and telephoto barrel is oriented
  // toward the field, with the monopod and both hands sharing that axis.
  function operator(x,z,offset=0){
    const turn=Math.atan2(-x,-z*.85)+offset
    const h=.92+.16*rand()
    const at=(u,v,w)=>point(x+u*cos(turn)+w*sin(turn),v*h,z+w*cos(turn)-u*sin(turn))
    const segment=(a,b,r,c,r2=r,n=mobile?4:6)=>rod(at(...a),at(...b),r,c,stone,n,r2)
    const skin=choose([0x613624,0x87533a,0xba7952,0xe2aa7d,0xa2664b])
    const security=rand()<.109
    const bib=security?0xf8c32e:choose([0x8e1325,0xcecabc,0xb2b2b1,0x494750,0x171823,0x605053,0x403e46])
    const pants=choose([0x151823,0x3b4250,0xbba593])
    ground(x,z,.29,.24)
    segment([0,.84,0],[0,1.39,.026],.158,bib,.231)
    segment([0,1.39,.026],[0,1.46,.018],.23,bib,.11)
    segment([0,1.415,.035],[0,1.67,.079],.074,skin,.11)
    segment([0,1.63,.04],[0,1.733,.053],.123,ink,.084)
    for(const q of signs){
      const leg=[q*.14,.07,q*.097]
      segment([q*.088,.912,0],leg,.113,pants,.068)
      segment(leg,[q*.14,.056,q*.097+.171],.078,ink,.071)
      const elbow=[q*.238,1.148,.12]
      segment([q*.17,1.381,.015],elbow,.089,ink,.06)
      segment(elbow,security?[q*.21,.87,.067]:[q*.089,1.53,.29+(q+1)*.08],.058,skin,.043)
    }
    if(!security){
      const len=.66+.25*rand()
      segment([-.093,1.578,.249],[.095,1.578,.248],.11,ink)
      segment([0,1.578,.299],[0,1.578,len],.069,rand()>.39?ivory:0x32343b,.086)
      segment([0,1.578,len],[0,1.578,len+.119],.094,ink)
      if(rand()<.54)segment([0,1.48,.49],[0,.014,.49],.018,ink,.011,3)
    }
  }
  for(const side of signs){
    const n=mobile?12:21
    for(const end of signs){
      for(let i=0;i<n;i++){
        const x=side*(29.41+rand()*1.71)
        const z=end*(28.4+(i+.48+rand()*.17)*22/n)
        operator(x,z,rand()*.65-.33)
      }
      for(let j=0;j<n*.55;j++)operator((5+j*1.56)*side,(58.35+.98*rand())*end,rand()*.35-.19)
    }
    for(let j=0;j<(mobile?9:14);j++){
      const z=j*3.91-26
      operator(38.61*side,z,rand()*.25-.13)
    }
  }
  print.finish()

  // Down box, chain crew and first-down sticks track the same ball spot
  // as the playbook. One line-to-gain is maintained across second down.
  const sticks=new T.Group()
  sticks.name='Line to gain'
  const box=batch(sticks,'First down chains')
  const x=-26.55
  for(const sign of signs){
    const z=sign*yard*5
    box.block(x,1.14,z,.099,2.24,.097,0xf5531d)
    box.block(x,1.19,z,.14,.76,.153,ink)
    const p=point(x,2.26,z)
    rod(p,point(x+.065,2.26,z),.253,sun,box,12)
    rod(point(x+.065,2.26,z),point(x+.066,2.26,z),.253,sun,box,12,.001)
    rod(point(x+.074,2.26,z),point(x+.075,2.26,z),.156,ink,box,10,.001)
  }
  box.finish()
  const [face,number]=surface(96,128)
  const down=new T.Group(),boardFace=batch(down,'Down box numeral',number)
  const sign=batch(down,'Line of scrimmage')
  sign.block(x+.24,.895,0,.14,1.79,.144,0xf13d0d)
  sign.block(x+.24,2.07,0,.212,.64,.45,ink)
  boardFace.wall(x+.35,.22,x+.35,-.22,1.77,.602,[2.61,1.37,.97],0,1)
  boardFace.finish()
  sign.finish()
  root.add(sticks,down)
  let previous
  return (state,play)=>{
    if(previous===state.down)return
    previous=state.down
    sticks.visible=down.visible=state.tdAge<0
    sticks.position.z=(play===plays[2]?plays[2]:plays[0]).z-5*yard
    down.position.z=play.z
    face.fillStyle='#151016';face.fillRect(0,0,96,128)
    type(face,previous[0],48,64,65,89,'#ff330c')
    number.needsUpdate=true
  }
}
