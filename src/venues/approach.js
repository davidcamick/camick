import * as T from 'three'

const {PI,cos,sin,sqrt,floor}=Math
const tau=2*PI

// A small hand-built collection of transparent sprays, shared by all 30
// canopies. Draw actual forks, petioles and two-toned blades instead of
// blurring the perimeter. Mipmaps retain their mass towards the far gate.
function canopyMap(canvas,random){
  const texture=canvas(1024,1024,c=>{
    for(let k=0;k<4;k++){
      const x=(k%2)*512,y=floor(k/2)*512
      c.save()
      c.beginPath();c.rect(x+5,y+5,502,502);c.clip()
      c.translate(x+256,y+402)
      function blade(x,y,a,h){
        const w=h*(.18+.18*random()),l=floor(30+27*random())
        c.save();c.translate(x,y);c.rotate(a)
        c.beginPath()
        c.moveTo(0,0)
        c.bezierCurveTo(-w,-h*.37,-w,-h*.7,0,-h)
        c.bezierCurveTo(w,-h*.61,w,-h*.18,0,0)
        c.fillStyle='hsl('+(62+random()*27)+',34%,'+l+'%)'
        c.fill()
        c.beginPath();c.moveTo(0,0);c.lineTo(0,-h)
        c.bezierCurveTo(w,-h*.61,w,-h*.18,0,0)
        c.fillStyle=random()<.5?'rgba(255,210,100,.28)':'rgba(18,38,8,.3)'
        c.fill();c.restore()
      }
      function spray(x,y,a,l,level){
        const dx=sin(a)*l,dy=-cos(a)*l
        c.beginPath();c.moveTo(x,y)
        c.quadraticCurveTo(x+dx*.48+3,y+dy*.45,x+dx,y+dy)
        c.lineWidth=.9+level*1.35;c.strokeStyle='#59422b';c.stroke()
        if(level){
          for(let i=0;i<5;i++){
            const q=.275+i*.179
            spray(x+dx*q,y+dy*q,a+(i%2?1:-1)*(.24+.82*random()),l*(.38+.31*random()),level-1)
          }
        }else{
          for(let i=0;i<8;i++){
            const t=.15+i*.124
            blade(x+t*dx,y+t*dy,a+(i%2?1:-1)*(.25+random()*1.45),17+28*random())
          }
        }
      }
      for(let j=-2;j<=2;j++)spray(0,8,j*.62+(random()-.5)*.42,129+random()*68,2)
      c.restore()
    }
  })
  texture.anisotropy=2
  return texture
}

export function walkTrees(build,canvas,random,mobile,clock){
  const root=build.root
  const leaves=[],wood=[],axis=new T.Vector3(0,1,0)
  const matrix=new T.Matrix4(),rotation=new T.Quaternion()
  const vec=(...p)=>new T.Vector3(...p)
  function branch(p,q,r){
    const d=q.clone().sub(p)
    rotation.setFromUnitVectors(axis,d.clone().normalize())
    matrix.compose(p.clone().lerp(q,.5),rotation,vec(r,d.length()+.5*r,r))
    wood.push(matrix.clone())
  }
  function foliage(p,yaw,tilt,roll,size,sun){
    rotation.setFromEuler(new T.Euler(tilt,yaw,roll,'YXZ'))
    matrix.compose(p,rotation,vec(size,size*(.82+random()*.32),size))
    const color=new T.Color(.46+.76*sun,.62+.61*sun,.49+.21*sun)
    leaves.push([matrix.clone(),color])
  }
  // Late afternoon light drops a softly mottled, elongated shadow of
  // each crown to the west. The projection follows the exterior sun vector.
  const shade=new T.MeshBasicMaterial({
    map:canvas(512,256,c=>{
      for(let j=0;j<2900;j++){
        const angle=random()*tau, r=random()*.91
        const x=256+255*r*cos(angle),y=128+127*r*sin(angle)
        c.fillStyle='rgba(255,255,255,'+(.091+.22*random())+')'
        c.beginPath();c.arc(x,y,1.5+random()*7.5,0,tau);c.fill()
      }
    }),
    color:0x221d26,transparent:true,opacity:.209,depthWrite:false
  })
  for(const side of [-1,1]){
    for(let i=0;i<15;i++){
      const z=109.5+i*6,x=(11.27+random()*2.48)*side
      const scale=.81+random()*.37,turn=random()*tau
      if(side===-1)build.plane(shade,x+15.84*scale,.028,z-7.61*scale,15.93*scale,8.96*scale,.447,-PI*.5)
      const base=vec(x,.008,z),joint=vec(x+.18*side,2.26*scale,z-.17),fork=vec(x-.17,3.39*scale,z+.12)
      branch(base,joint,.315*scale)
      branch(joint,fork,.226*scale)
      for(let k=0;k<8;k++){
        const a=k*2.4+turn
        branch(base.clone().setY(.41),vec(x+.69*cos(a),.018,z+.73*sin(a)),.087)
      }
      const leaders=mobile?10:13
      for(let k=0;k<leaders;k++){
        const h=k/(leaders-1),a=turn+k*2.39996
        const run=(3.06-h*1.96+random()*.84)*scale
        const start=k<3?joint:fork
        const knee=vec(x+cos(a+.21)*run*.48,(3.44+2.44*h+random()*.72)*scale,z+sin(a+.21)*run*.47)
        const tip=vec(x+cos(a)*run,(4.14+3.17*h+random())*scale,z+sin(a)*run)
        branch(start,knee,.077+random()*.072)
        branch(knee,tip,.067+random()*.026)
        for(let j=-1;j<=1;j++){
          const az=a+j*.97+random()*.22,reach=.64+random()*.91
          const anchor=tip.clone().lerp(knee,j===0?.08:.36)
          const offshoot=anchor.clone().add(vec(cos(az)*reach,(.43+random()*.67)*scale,sin(az)*reach))
          branch(anchor,offshoot,.033)
          const sun=.19+.48*h+.19*cos(az-PI)+.2*random()
          const size=(2.18+random()*1.26)*scale
          const direction=random()*PI
          for(let q=0;q<(mobile?2:3);q++){
            const center=offshoot.clone().add(vec(.27*cos(az+q),.41+.31*random(),.39*sin(az+q)))
            foliage(center,direction+q*1.36,random()*1.18-.58,random()*2.76-1.38,size,sun)
          }
        }
      }
    }
  }
  const bark=new T.MeshStandardMaterial({color:0x654639,roughness:.97})
  const trunks=new T.InstancedMesh(new T.CylinderGeometry(.58,1,1,mobile?5:7,1,true),bark,wood.length)
  wood.forEach((m,i)=>trunks.setMatrixAt(i,m))
  trunks.name='Campus oaks · buttresses, split trunks and branches'
  root.add(trunks)
  const leavesMat=new T.MeshBasicMaterial({
    map:canopyMap(canvas,random),side:T.DoubleSide,alphaTest:.295
  })
  leavesMat.onBeforeCompile=shader=>{
    shader.uniforms.elapsed=clock
    shader.vertexShader='uniform float elapsed;varying float warmth;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        float variant=mod(float(gl_InstanceID),4.);
        vMapUv=(vMapUv+vec2(mod(variant,2.),floor(variant*.5)))*.5;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 origin=instanceMatrix[3].xyz;
        transformed.x+=uv.y*.024*sin(1.48*elapsed+origin.x*1.74+origin.z*.92);
        transformed.z+=uv.y*.051*cos(elapsed*1.09+origin.z*.62);
        warmth=.18+.58*uv.y+.24*sin(origin.x*1.61+origin.z*.76);
      `)
    shader.fragmentShader='varying float warmth;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb*=mix(vec3(.105,.139,.13),vec3(.98,.76,.44),clamp(warmth,0.,1.));
    `)
  }
  // Curvature along the midrib avoids the thin silhouette of flat cards.
  const spray=new T.PlaneGeometry(1,1,2,1)
  for(let n=0;n<6;n++)spray.attributes.position.setZ(n,n%3===1?.11:-.035)
  const canopy=new T.InstancedMesh(spray,leavesMat,leaves.length)
  leaves.forEach(([m,c],i)=>{canopy.setMatrixAt(i,m);canopy.setColorAt(i,c)})
  canopy.name='Campus oaks · canopy'
  root.add(canopy)
}

// Define the spectators once in local coordinates. A compact set of rings
// follows the jaw, shoulders, hems, sleeves and cuffs so lighting wraps around
// their silhouettes. Arms are authored straight up, then bent in the shader.
function supporter(mobile){
  const points=[],normals=[],parts=[],faces=[]
  const n=mobile?8:10
  function vertex(x,y,z,nx,ny,nz,slot,bone,shade){
    points.push(x,y,z);normals.push(nx,ny,nz);parts.push(slot,bone,shade)
    return points.length/3-1
  }
  function loft(slot,bone,sides,rings){
    for(let k=0;k<rings.length;k++){
      const [y,rx,rz,cx=0,cz=0,slope=0,shade=1]=rings[k]
      for(let j=0;j<sides;j++){
        const a=j*tau/sides
        const id=vertex(cx+sin(a)*rx,y,cz+cos(a)*rz,sin(a),slope,cos(a),slot,bone,shade)
        if(k){
          const next=j===sides-1?id+1-sides:id+1
          faces.push(id-sides,next-sides,id,next-sides,next,id)
        }
      }
    }
  }
  function patch(slot,bone,x,y,z,w,h,slope=0){
    const a=vertex(x-w,y-h,z-slope*w,slope,0,1,slot,bone,1)
    vertex(x+w,y-h,z+slope*w,slope,0,1,slot,bone,1)
    vertex(x+w,y+h,z+slope*w,slope,0,1,slot,bone,1)
    vertex(x-w,y+h,z-slope*w,slope,0,1,slot,bone,1)
    faces.push(a,a+1,a+2,a,a+2,a+3)
  }
  for(const k of [-1,1]){
    loft(3,0,6,[
      [.077,.074,.077,k*.138,0,0,.49],[.373,.067,.072,k*.133,.009],
      [.475,.083,.088,k*.128,.026,.16],[.852,.105,.116,k*.096,0,0,.62],
      [.934,.095,.112,k*.092]
    ])
    loft(4,0,6,[
      [.01,.084,.162,k*.142,.056,-.22,.29],[.045,.086,.16,k*.142,.054],
      [.097,.069,.101,k*.139,.014,.67]
    ])
    loft(0,k,6,[[-.076,.018,.023,0,0,-1],[-.016,.096,.094],
      [.075,.087,.082],[.194,.079,.083,0,0,.26,.73]])
    loft(5,k,6,[[.155,.081,.085],[.17,.081,.084]])
    loft(1,k,6,[
      [.189,.065,.069,0,0,0,.54],[.295,.049,.05],[.329,.052,.053],
      [.412,.051,.047],[.571,.033,.031],[.602,.032,.03],
      [.644,.046,.027],[.703,.043,.023,0,0,.23],[.749,.018,.013,0,0,.77]
    ])
    loft(5,k,6,[[.531,.039,.036],[.559,.038,.035]])
    loft(1,k,4,[[.616,.019,.017,k*-.023,0],[.67,.013,.012,-k*.056,.011]])
    loft(1,2,4,[[1.539,.01,.018,k*.077],[1.579,.022,.019,k*.082],
      [1.609,.01,.019,k*.082,0,.9]])
    // Brows, recessed eyes, pupils. Accent colours stay in shadow.
    patch(7,2,k*.036,1.612,.111,.023,.004,-k*.4)
    patch(8,2,k*.034,1.595,.115,.015,.004,-k*.41)
    patch(9,2,k*.034,1.595,.116,.005,.0044,-k*.41)
  }
  loft(0,0,n,[
    [.771,.205,.133,0,0,-.13,.69],[.844,.209,.127,0,0,.29,.87],
    [.918,.182,.124,0,0,0,.81],[.96,.19,.124,0,0,.18,.93],
    [1.12,.182,.132],[1.27,.209,.141,0,0,.09],
    [1.355,.217,.125,0,0,.37],[1.393,.202,.104,0,0,.67],
    [1.438,.102,.096,0,0,1.66,.74]
  ])
  loft(5,0,n,[[1.411,.124,.101,0,.004,.61],[1.439,.102,.093,0,.006,.89]])
  loft(1,2,n,[
    [1.409,.068,.071,0,.001,0,.47],[1.493,.059,.067,0,.009,-.21,.61],
    [1.502,.044,.049,0,.066,-.91,.72],[1.523,.064,.079,0,.042,-.44],
    [1.565,.084,.098,0,.027],[1.605,.087,.101,0,.019,0,.73],
    [1.641,.084,.098,0,.017,.15,.77],[1.698,.077,.077,0,.01,.65,.81]
  ])
  loft(1,2,5,[[1.552,.014,.014,0,.119,-.66,.6],
    [1.563,.017,.018,0,.123],[1.604,.009,.012,0,.117,.41]])
  patch(10,2,0,1.537,.123,.021,.0037)
  loft(2,2,n,[
    [1.526,.078,.07,0,-.036,-.35,.55],[1.63,.098,.094,0,-.012],
    [1.668,.099,.118,0,.012,.24],[1.727,.072,.079,0,.008,.89],[1.745,0,0,0,0,1]
  ])
  loft(11,2,n,[
    [1.642,.099,.115,0,.017],[1.669,.099,.116,0,.018],
    [1.72,.086,.091,0,.009,.57],[1.752,.032,.031,0,.011,1.83]
  ])
  loft(11,2,8,[[1.631,.092,.093,0,.132,-.75,.43],[1.647,.091,.095,0,.127,1.41]])
  patch(12,1,0,.691,.038,.042,.079)
  patch(13,1,-.021,.744,.039,.011,.012)
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('part',new T.Float32BufferAttribute(parts,3))
  g.setIndex(faces)
  return g
}

const fanVertex=`
  attribute vec3 part, shirt, complexion, hair;
  attribute vec4 origin, figure, gesture;
  uniform float elapsed;
  varying vec3 light, pigment;
  varying vec4 numberUV;
  varying float printLight;
  mat2 turn(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  void main(){
    vec3 p=position,n=normal;
    float slot=part.x, bone=part.y;
    float phase=figure.x;
    float cheer=gesture.z;
    float wave=sin(elapsed*2.13+phase+origin.z*.43);
    float sway=sin(elapsed*1.18-phase*4.);
    float signal=sin(elapsed*4.14+phase*.94);
    float hat=step(.58,fract(phase*14.171));
    float number=floor(fract(phase*13.74)*16.);
    vec2 front=vec2(.5+p.x*3.19,(p.y-.946)*2.66);
    numberUV=vec4(front,number,float(slot==0.&&bone==0.)*smoothstep(.025,.116,p.z));
    printLight=step(shirt.r+shirt.g+shirt.b,1.37);
    if(abs(bone)==1.){
      float reach=bone>0.?gesture.y:gesture.x;
      bool recording=bone>0.&&gesture.w>.5;
      if(slot>11.5&&!recording)p=vec3(0.,.65,0.);
      float flex=mix(-1.17,-.18,reach)-.23*signal;
      float angle=mix(2.94,.16,reach)+.146*wave;
      float side=bone*(.108+reach*(.15+.12*wave));
      if(recording){
        angle=1.21+.031*wave;
        flex=-1.22;
        side=.05;
      }
      if(p.y>.307){
        p.yz=turn(flex)*(p.yz-vec2(.307,0.))+vec2(.307,0.);
        n.yz=turn(flex)*n.yz;
      }
      p.yz=turn(angle)*p.yz;
      n.yz=turn(angle)*n.yz;
      p.xy=turn(-side)*p.xy;
      n.xy=turn(-side)*n.xy;
      p+=vec3(bone*.193,1.355,0.);
    }else if(bone>1.5){
      if(slot==11.&&hat<.5)p=vec3(0.,1.685,0.);
      if(slot==2.&&p.y<1.57){
        p.y-=figure.w*.312;
        p.z-=figure.w*.07;
        p.x*=1.+figure.w*.44;
      }
      float pitch=-.041-.055*wave;
      float glance=-.14*wave+.18*sway;
      p.yz=turn(pitch)*(p.yz-vec2(1.433,0.))+vec2(1.433,0.);
      n.yz=turn(pitch)*n.yz;
      p.xz=turn(glance)*p.xz;
      n.xz=turn(glance)*n.xz;
    }
    float top=smoothstep(.271,1.51,p.y);
    p.x=p.x*figure.z+.047*sway*top;
    p.z+=.032*wave*top+.039*top;
    p.y=p.y*figure.y+cheer*.036*signal*top;
    mat2 heading=turn(-origin.w);
    p.xz=heading*p.xz;
    n.xz=heading*n.xz;
    n=normalize(n);
    vec3 world=p+origin.xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
    vec3 eye=normalize(cameraPosition-(modelMatrix*vec4(world,1.)).xyz);
    vec3 sun=vec3(-.867,.278,.416);
    float key=max(0.,dot(n,sun));
    float rim=pow(max(.001,1.-abs(dot(eye,n))),3.);
    float pools=.68+.21*sin(world.z*.94)+.11*sin(world.z*6.01+world.y*3.21);
    float ao=(.34+.71*smoothstep(.08,1.74,p.y))*part.z;
    float silver=pow(clamp(dot(normalize(eye+sun),n),0.,1.),14.);
    pigment=shirt;
    if(slot==1.)pigment=complexion;
    if(slot==2.||slot==7.)pigment=hair;
    if(slot==3.)pigment=mix(vec3(.018,.023,.034),vec3(.149,.149,.164),fract(phase*4.));
    if(slot==4.)pigment=mix(vec3(.056,.042,.039),vec3(.66,.64,.62),step(.58,fract(phase*11.)));
    if(slot==5.)pigment=mix(vec3(.31,.014,.033),vec3(.75,.71,.64),printLight);
    if(slot==8.)pigment=vec3(.37,.33,.28);
    if(slot==9.)pigment=vec3(.019,.012,.009);
    if(slot==10.)pigment=complexion*vec3(.33,.18,.21);
    if(slot==11.)pigment=mix(vec3(.021,.017,.017),vec3(.37,.007,.031),step(.32,fract(phase*.64)));
    if(slot==12.)pigment=vec3(.013,.014,.019);
    if(slot==13.)pigment=vec3(.22,.29,.37);
    if(slot==1.&&bone>1.5&&position.y>1.575)ao*=1.-.28*hat;
    if(slot==0.)ao*=.95+.05*sin(position.y*74.+position.x*21.);
    light=ao*(vec3(.34,.372,.45)*(.84+.37*n.y)+
      vec3(1.33,.71,.33)*key*pools+
      vec3(.17,.071,.043)*max(0.,-n.y));
    pigment+=vec3(.121,.082,.055)*rim*key+.087*silver*pools;
  }
`
const fanFragment=`
  uniform sampler2D decals;
  varying vec3 light, pigment;
  varying vec4 numberUV;
  varying float printLight;
  void main(){
    vec3 color=pigment;
    if(numberUV.w>.04){
      float number=floor(numberUV.z+.5);
      vec2 tile=vec2(mod(number,4.),floor(number*.25));
      vec2 uv=(tile+clamp(numberUV.xy,.011,.989))*.25;
      float mask=texture2D(decals,uv).a*numberUV.w;
      vec3 ink=mix(vec3(.33,.012,.026),vec3(.926,.871,.789),printLight);
      color=mix(color,ink,mask);
    }
    gl_FragColor=vec4(color*light,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// Seven fan sections on each side of the walk allow the GPU to skip fans
// behind the camera. A single time uniform handles gestures for every section.
export function walkCrowd(build,canvas,random,mobile,clock){
  const pick=a=>a[floor(random()*a.length)]
  const kit=[0x9b1233,0x920f29,0xb1263b,0xbe1436,0x850f21,0xede8e6,0x241e22,0xebe7de,0xac1736]
  const skin=[0xb97953,0xe7b191,0x95593a,0x77432e,0xb47853,0xf1bc99,0xd1976d]
  const cuts=[0x3a2116,0x1b1515,0x241a13,0x713e27,0xd2a064,0xbd8b4e,0x514234]
  const numbers=['2','18','92','22','13','44','9','10','4','25','24','8','1','16','14','20']
  const decals=canvas(1024,1024,c=>{
    c.fillStyle='#fff';c.textAlign='center'
    numbers.forEach((value,i)=>{
      const x=128+(i%4)*256,y=floor(i/4)*256
      c.font='bold 27px Georgia';c.fillText('ALABAMA',x,y+47,166)
      c.font='900 180px Arial';c.fillText(value,x,y+205,181)
    })
  })
  const material=new T.ShaderMaterial({
    vertexShader:fanVertex,fragmentShader:fanFragment,side:T.DoubleSide,
    uniforms:{elapsed:clock,decals:{value:decals}}
  })
  // Multiplicative contact patches and stretched, softer late-day shadows
  // share one texture and one draw. The sun comes over the east shoulder.
  const shade=new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,opacity:.68,color:0x21161b,
    map:canvas(128,128,c=>{
      for(let k=63;k>0;k-=2){
        c.fillStyle='rgba(255,255,255,'+(.013+.039*(1-k/63))+')'
        c.beginPath();c.arc(64,64,k,0,tau);c.fill()
      }
    })
  })
  const source=supporter(mobile)
  const sections=new Map()
  for(const side of [-1,1]){
    for(let row=0;row<(mobile?1:2);row++){
      for(let i=0;i<141;i++){
        const z=107.23+i*.612+.094*random()
        if(Math.abs(z-109.5-6*Math.round((z-109.5)/6))<.38)continue
        if(side===1&&Math.abs((z-114)%15-7.5)<2.31)continue
        if(row>0&&random()<.34)continue
        const x=(5.55+.65*row+.16*random())*side
        const yaw=side*(-PI*.5+random()*.93-.33)
        const key=side*(1+floor(i/21))
        if(!sections.has(key))sections.set(key,{
          origin:[],figure:[],gesture:[],shirt:[],complexion:[],hair:[],
          bounds:new T.Box3()
        })
        const g=sections.get(key)
        const energy=.24+random()*.74
        const reach=()=>random()<.27*energy+.19?.732+.268*random():.216*random()
        const film=random()<.315
        g.origin.push(x,.012,z,yaw)
        g.gesture.push(reach(),reach(),energy,+film)
        g.figure.push(random()*tau,.872+.226*random(),.83+random()*.36,random()<.35?random():0)
        g.shirt.push(...new T.Color(pick(kit)).toArray())
        g.complexion.push(...new T.Color(pick(skin)).toArray())
        g.hair.push(...new T.Color(pick(cuts)).toArray())
        g.bounds.expandByPoint(new T.Vector3(x-1,-.1,z-1))
        g.bounds.expandByPoint(new T.Vector3(x+1,2.69,z+1))
        build.plane(shade,x,.021,z,.931,.86,0,-PI*.5)
        build.plane(shade,x+1.27,.018,z-.621,.872,4.063,-1.112,-PI*.5)
      }
    }
  }
  for(const [key,section] of sections){
    const g=new T.InstancedBufferGeometry()
    for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr)
    g.setIndex(source.index)
    for(const name of ['origin','figure','gesture','shirt','complexion','hair']){
      const size=['origin','figure','gesture'].includes(name)?4:3
      g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(section[name]),size))
    }
    g.instanceCount=section.origin.length/4
    g.boundingBox=section.bounds
    g.boundingSphere=section.bounds.getBoundingSphere(new T.Sphere())
    const mesh=new T.Mesh(g,material)
    mesh.name='Walk of Champions · supporters '+key
    build.root.add(mesh)
  }
}
