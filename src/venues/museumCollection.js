import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { surface, vitrine } from './museumSurfaces.js'
import { exhibits } from './museumPath.mjs'

const {PI,cos,sin}=Math
const tau=2*PI
const v=(...p)=>new T.Vector3(...p)
const signs=[-1,1]

// Colour, RMS roughness, metalness, surface family. The entire room shares
// one opaque shader. Coordinates are local until a part is stamped.
export function workshop(root,mobile){
  const batches=[[],[],[]]
  let transform=new T.Matrix4()
  function pose([x,y,z],yaw,fn,pitch=0,roll=0){
    const saved=transform
    const local=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
    transform=saved.clone().multiply(local.setPosition(x,y,z))
    fn()
    transform=saved
  }
  function part(g,material) {
    const [color,r=.45,m=.1,f=0]=material
    const group=f===4?1:f===5?2:0
    const geo=g.index?g.toNonIndexed():g
    if(geo!==g)g.dispose()
    geo.applyMatrix4(transform)
    geo.deleteAttribute('uv')
    if(group!==2){
      const count=geo.attributes.position.count
      const tint=new Float32Array(count*3),props=new Float32Array(count*3)
      const [red,green,blue]=typeof color==='number'?new T.Color(color).toArray():color
      for(let i=0;i<count*3;i+=3){
        tint[i]=red;tint[i+1]=green;tint[i+2]=blue
        props[i]=r;props[i+1]=m;props[i+2]=f
      }
      geo.setAttribute(group?'color':'tint',new T.BufferAttribute(tint,3))
      if(!group)geo.setAttribute('finish',new T.BufferAttribute(props,3))
    }
    batches[group].push(geo)
  }
  function box(mat,p,d,round=0){
    const geo=round?new RoundedBoxGeometry(...d,1,round):new T.BoxGeometry(...d)
    part(geo.translate(...p),mat)
  }
  function tube(mat,a,b,r,r2=r,n=mobile?14:20){
    const d=v(...b).sub(v(...a))
    const geo=new T.CylinderGeometry(r2,r,d.length(),n)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),d.normalize()))
    part(geo.translate(...v(...a).lerp(v(...b),.5).toArray()),mat)
  }
  function ring(mat,p,r,wire){
    part(new T.TorusGeometry(r,wire,mobile?5:8,mobile?24:40).translate(...p),mat)
  }
  function text(name,at,width,h,draw,brightness=1,res=1024){
    const paper=document.createElement('canvas')
    paper.width=mobile?res*.75:res
    paper.height=Math.round(paper.width*h/width)
    const c=paper.getContext('2d')
    c.scale(paper.width/width,paper.height/h)
    // Work in metres. A 1000px font becomes 1m high.
    c.scale(.001,.001)
    const sz=(msg,x,y,size,opt={})=>{
      c.font=(opt.weight||600)+' '+size+'px '+(opt.family||'Arial, sans-serif')
      c.letterSpacing=(opt.tracking||0)+'px'
      c.fillStyle=opt.ink||'#fff0cd'
      c.textBaseline='middle'
      c.textAlign=opt.align||'center'
      c.fillText(msg,x,y,opt.max||width*995)
    }
    draw(c,sz)
    const map=new T.CanvasTexture(paper)
    map.name=name;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const mat=new T.MeshBasicMaterial({color:new T.Color(brightness,brightness,brightness),map,alphaTest:.25})
    const plane=new T.PlaneGeometry(width,h).translate(...at).applyMatrix4(transform)
    const lettering=new T.Mesh(plane,mat)
    lettering.name=name
    root.add(lettering)
    return lettering
  }
  const black=[0x232324,.46,.44]
  const iron=[0x494843,.27,.76]
  const steel=[0xc7c7bf,.23,.87]
  const chrome=[0xe4cbc0,.1,.94]
  const bronze=[0x956436,.32,.79]
  const gold=[0xf0c689,.235,.83]
  const ebony=[0x2d2929,.31,.12,2]
  const stone=[0xc9b6a8,.76,.036,1]
  const burgundy=[0x711126,.63,.05,3]
  const warm=[[4.2,2.37,1.06],0,0,4]
  const dim=[[.90,.415,.12],0,0,4]
  const glass=[0,0,0,5]
  const finish=()=>{
    const materials=[surface(),new T.MeshBasicMaterial({vertexColors:true}),vitrine()]
    for(const [id,pieces] of batches.entries()){
      const geo=mergeGeometries(pieces)
      root.add(new T.Mesh(geo,materials[id]))
      for(const g of pieces)g.dispose()
      pieces.length=0
    }
  }
  return {box,tube,ring,pose,text,part,finish,black,iron,steel,chrome,bronze,gold,ebony,stone,burgundy,warm,dim,glass}
}

export function collection(kit,mobile){
  const {box,tube,ring,pose,text,part,black,iron,steel,chrome,bronze,gold,ebony,stone,warm,dim,glass}=kit
  const enamel=[0x151617,.35,.32],ivory=[0xffeed5,.49,.025]
  const coating=[0x16567c,.06,.64],ruby=[0xa62212,.38,.4]
  const labels=[
    ['Motion picture camera','35 MM   /   MECHANICAL'],
    ['Director’s slate','PICTURE & SOUND'],
    ['Prime lens','OPTICAL ASSEMBLY'],
    ['Release print','35 MM   /   CELLULOID']
  ]
  const rod=(m,a,b,r)=>tube(m,a,b,r,r,8)
  const peg=(m,x,y,z,d,r)=>tube(m,[x,y,z],[x,y,z+d],r,r,24)
  function disk(m,x,y,z,r,holes=true){
    const plate=new T.Shape()
    plate.absarc(0,0,r,0,tau,false)
    if(holes)for(let i=0;i<6;i++){
      const a=i*tau/6
      const opening=new T.Path()
      opening.absarc(.618*r*cos(a),.618*r*sin(a),.198*r,0,tau,true)
      plate.holes.push(opening)
    }
    const geo=new T.ExtrudeGeometry(plate,{curveSegments:mobile?6:10,depth:.007,bevelEnabled:false})
    part(geo.translate(x,y,z),m)
    ring(m,[x,y,z+.003],r*.925,.003)
  }
  function reel(r,depth=.056){
    const strip=[0x472513,.32,.16]
    peg(strip,0,0,-depth/2,depth,r*.793)
    for(const s of signs){
      pose([0,0,s*depth/2],s>0?0:PI,()=>{
        disk(steel,0,0,0,r)
        peg(iron,0,0,.007,.008,r*.245)
        peg(gold,0,0,.015,.008,r*.12)
        peg(enamel,0,0,.023,.004,r*.054)
        for(let i=0;i<4;i++)peg(black,cos(i*PI/2)*r*.18,sin(i*PI/2)*r*.18,.015,.001,.004)
      })
    }
  }
  function camera(){
    // Intermittent movement housing, detachable magazines, rack and bellows.
    box(black,[0,.026,0],[.638,.052,.31],.008)
    box(bronze,[0,.057,0],[.585,.01,.272])
    for(const x of [-.15,.15]){
      tube(iron,[x,.061,0],[x,.151,0],.051,.04)
      box(steel,[x,.163,0],[.062,.058,.255],.01)
    }
    for(const z of [-.087,.087])rod(chrome,[-.285,.172,z],[.458,.172,z],.014)
    box(iron,[-.047,.193,0],[.533,.041,.236],.006)
    box(enamel,[-.037,.348,0],[.486,.314,.215],.025)
    for(const s of signs){
      box(iron,[-.043,.35,s*.109],[.435,.27,.013],.005)
      box(black,[-.043,.35,s*.116],[.409,.248,.014],.006)
    }
    for(const x of [-.226,.134]){
      for(const y of [.252,.459])peg(steel,x,y,.12,.009,.011)
      for(const z of [-.06,.06])rod(steel,[x,.446,z],[x,.622,z],.015)
      pose([x,.629,0],0,()=>reel(.175,.141))
    }
    // Magazine baffle, winder, brass dial and engraving.
    box(black,[-.046,.527,0],[.266,.066,.124],.008)
    peg(iron,-.098,.357,.124,.018,.084)
    ring(steel,[-.098,.357,.144],.073,.004)
    peg(gold,-.098,.357,.14,.024,.028)
    rod(chrome,[-.098,.357,.163],[-.193,.292,.163],.012)
    peg(black,-.193,.292,.156,.082,.018)
    for(let i=0;i<7;i++){
      const x=.027+i*.014
      box(iron,[x,.365,.125],[.006,.12,.007])
    }
    // Rack focus rings and stepped matte box.
    const barrel=(x,end,r,m)=>tube(m,[x,.357,0],[end,.357,0],r,r,28)
    barrel(.206,.238,.107,iron)
    barrel(.238,.315,.08,black)
    for(let j=0;j<5;j++)barrel(.24+j*.012,.243+j*.012,.086,j===0?bronze:iron)
    barrel(.316,.346,.094,steel)
    for(let i=0;i<7;i++)box(i%2?iron:enamel,[.353+.017*i,.357,0],
      [.018,.152+i*.012,.149+i*.025],.004)
    box(black,[.481,.357,0],[.035,.254,.32],.006)
    barrel(.497,.501,.096,chrome)
    barrel(.501,.508,.088,enamel)
    barrel(.508,.512,.076,coating)
    pose([0,0,0],0,()=>text('Camera type plate',[.061,.27,.13],.15,.05,(c,t)=>{
      t('CAMICK',75,25,26,{tracking:4})
    },.8,256))
  }
  function slate(){
    box(iron,[0,.025,0],[.67,.05,.28],.012)
    for(const x of [-.265,.265])rod(steel,[x,.039,-.07],[x,.33,-.07],.015)
    box(black,[0,.305,0],[.819,.467,.045],.009)
    text('Slate of the short film',[0,.305,.024],.807,.452,(c,t)=>{
      const pale='#f5ecdb'
      c.fillStyle='#1f2022';c.fillRect(0,0,807,452)
      c.fillStyle=pale
      for(const y of [89,166,319,394])c.fillRect(0,y,807,3)
      for(const x of [256,546])c.fillRect(x,166,3,153)
      t('DAVID CAMICK',404,45,51,{tracking:12})
      t('PROD.',64,130,28)
      t('TWO DIMES',460,130,43,{tracking:4})
      for(const [x,cap,val] of [[128,'ROLL','A'],[399,'SCENE','06'],[678,'TAKE','1']]){
        t(cap,x,190,22,{tracking:3})
        t(val,x,263,87,{family:'Georgia,serif',weight:400})
      }
      t('DIRECTOR',90,359,27)
      t('D. CAMICK',460,359,41,{tracking:5})
      t('SOUND     /     SYNC            INT     /     NIGHT',404,426,23,{tracking:3})
    })
    function clapper(open){
      pose([-.405,open?.636:.584,0],0,()=>{
        box(enamel,[.405,0,0],[.81,.075,.047],.004)
        for(let i=0;i<5;i++)pose([.124+.147*i,0,0],0,()=>{
          box(ivory,[0,0,.024],[.066,.074,.003])
        },0,open?.48:-.48)
      },0,open?.24:0)
    }
    clapper(false);clapper(true)
    box(iron,[-.365,.604,.028],[.10,.148,.012],.005)
    for(const x of [-.391,-.348])for(const y of [.573,.646])peg(steel,x,y,.038,.008,.01)
  }
  function lens(){
    box(black,[0,.031,0],[1.032,.062,.293],.009)
    box(bronze,[0,.062,0],[1,.007,.26])
    const stations=[[-.424,.112],[-.293,.145],[-.09,.153],[.115,.143],[.274,.125],[.416,.157]]
    for(const [i,[x,r]] of stations.entries()){
      rod(steel,[x,.063,0],[x,.355,0],.012)
      pose([x,.381,0],1.21,()=>{
        const lens=i===2
        const depth=lens?.146:.032
        peg(lens?black:iron,0,0,-depth/2,depth,r)
        for(const s of signs){
          const z=s*depth/2
          ring(i===3?ruby:steel,[0,0,z],r-.005,.006)
          ring(gold,[0,0,z],r*.81,.003)
          peg(enamel,0,0,z,s*.008,r*.76)
          if(!lens){
            const optic=new T.SphereGeometry(r*.71,mobile?16:26,12)
            optic.scale(1,1,.18)
            part(optic.translate(0,0,z),i%2?coating:[0x215344,.065,.68])
          }
        }
        if(lens){
          for(let j=0;j<60;j++){
            const a=j*tau/60
            rod(iron,[r*cos(a),r*sin(a),-.064],[r*cos(a),r*sin(a),.063],.006)
          }
        }
      })
    }
  }
  function canisters(){
    for(const y of [.047,.141]){
      tube(iron,[-.16,y-.044,.068],[-.16,y+.044,.068],.28,.28,40)
      for(const s of signs)tube(steel,[-.16,y+.038*s,.068],[-.16,y+.045*s,.068],.286,.286,40)
      tube(y<.05?ruby:gold,[-.16,y-.012,.068],[-.16,y+.018,.068],.281,.281,40)
    }
    pose([-.16,.208,.065],0,()=>reel(.28,.038),-PI/2)
    rod(bronze,[.185,0,-.11],[.185,.378,-.11],.017)
    pose([.185,.384,-.026],-.34,()=>reel(.329))
  }
  for(const [i,[x,z,a]] of exhibits.entries())pose([x,0,z],a,()=>{
    box(black,[0,.056,0],[1.09,.112,.698])
    box(dim,[0,.108,0],[1.21,.012,.788])
    box(ebony,[0,.546,0],[1.238,.866,.847],.009)
    box(bronze,[0,.981,0],[1.26,.032,.88],.005)
    box(stone,[0,1,0],[1.24,.014,.858])
    box(glass,[0,1.526,0],[1.231,1.038,.85])
    for(const s of signs){
      for(const b of signs)box(steel,[s*.612,1.527,b*.424],[.007,1.038,.007])
      box(bronze,[s*.613,2.046,0],[.009,.009,.85])
      box(bronze,[0,2.046,s*.425],[1.23,.009,.009])
    }
    box(black,[0,.745,.433],[.85,.25,.022],.005)
    box(gold,[0,.745,.446],[.825,.229,.006])
    text('Catalogue '+(i+1),[0,.745,.45],.81,.212,(c,t)=>{
      c.fillStyle='#171613';c.fillRect(0,0,810,212)
      t('0'+(i+1),47,106,58,{ink:'#e7ab65'})
      c.fillStyle='#bf9d77';c.fillRect(110,46,2,112)
      t(labels[i][0],152,83,47,{align:'left',max:618})
      t(labels[i][1],154,148,22,{align:'left',tracking:4.2,ink:'#cdaf85'})
    },.75,768)
    pose([0,1.008,0],i===0?-.33:0,[camera,slate,lens,canisters][i])
  })
}
