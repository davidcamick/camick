import * as T from 'three'
import { doorHalf, doorZ, greenRooms, rearZ } from './backPath.mjs'
import { face, graphic, lit, metal, workshop } from './geometry.js'

const { PI,sin,cos }=Math
const stageY=1.25

// These are environmental motion graphics for the artists without a
// published cut. Keep them out of the film picker and its video decoders.
function artistWall(room,clock,index){
  const lettering=graphic(1024,576,(c,w,h)=>{
    c.textAlign='center'
    c.fillStyle='#ffffff'
    c.font='900 96px Arial'
    c.fillText(room.name.toUpperCase(),w/2,h*.55,w*.874)
    c.font='bold 23px monospace'
    c.fillText('D A V I D   C A M I C K   /   L I V E',w/2,h*.349)
    c.fillText(room.role.toUpperCase(),w/2,h*.659)
  })
  return new T.ShaderMaterial({
    uniforms:{clock,ink:{value:lettering},hue:{value:new T.Color(room.color)},style:{value:index}},
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float clock,style;
      uniform sampler2D ink;
      uniform vec3 hue;
      void main(){
        float t=clock*.77;
        vec2 p=(st-.5)*vec2(1.778,1.);
        float d=length(p);
        if(style<1.5){
          // Two offset arcs overlap in the middle of the screen.
          p.y+=.08*sin(p.x*6.+t);
          d=length(vec2(abs(p.x)-.43,p.y));
        } else if(style<2.5){
          d=abs(p.x*.59+.14*sin(t))+abs(p.y);
        } else {
          p.y+=.11*cos(t+3.2*p.x);
          d=abs(p.y)+.24*abs(p.x);
        }
        float band=sin(d*62.-t*3.);
        float contour=smoothstep(.84,1.,band)*(1.-smoothstep(.25,.91,d));
        float gate=smoothstep(.1,.295,abs(st.y-.5));
        vec3 rgb=vec3(.005,.006,.012)+hue*(.037+.85*contour*gate+.165*gate);
        gl_FragColor=vec4(mix(rgb,vec3(1.,.97,.91),texture2D(ink,st).a),1.);
      }`
  })
}

function roomSign(room,num){
  const map=graphic(896,176,(c,w,h)=>{
    const color='#'+room.color.toString(16).padStart(6,'0')
    c.fillStyle='#111017';c.fillRect(0,0,w,h)
    c.fillStyle=color;c.fillRect(0,0,6,h)
    c.textAlign='center';c.textBaseline='middle'
    c.font='600 25px monospace'
    c.fillText('G R E E N   R O O M    /    0'+num,w*.5,34)
    c.fillStyle='#fff4de'
    c.font='900 83px Arial'
    c.fillText(room.name.toUpperCase(),w*.5,108,w*.925)
  })
  return new T.MeshBasicMaterial({map})
}

// A tailored static wardrobe on a bronze display form. The smooth
// elliptical sections taper to the shoulder, cuffs and waistband.
function tailoring(){
  const ring=[[-.34,.205,.142],[-.31,.208,.14],[-.288,.221,.149],[-.24,.223,.145],
    [-.18,.216,.14],[.012,.215,.135],[.114,.232,.149],[.189,.247,.13],
    [.226,.209,.126],[.25,.151,.11],[.27,.109,.102],[.317,.098,.091]]
  const pos=[],indices=[]
  for(let j=0;j<ring.length;j++)for(let i=0;i<20;i++){
    const [y,rx,rz]=ring[j],a=i*PI/10
    const r=1+.018*cos(a*7+y*9)
    pos.push(rx*sin(a)*r,y,rz*cos(a)*r)
    if(j){
      const k=j*20+i,n=j*20+(i+1)%20
      indices.push(k-20,n-20,k,k,n-20,n)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.computeVertexNormals()
  return geo
}

export function dressRooms(root,materials){
  const {iron,panel,black,steel,alloy,gold,oak,paper,contact,goldWash,slats}=materials
  const group=new T.Group()
  group.name='Artist dressing suites'
  group.position.y=stageY
  root.add(group)
  const {box:B,rod:R,stamp:S,finish}=workshop(group)
  const plane=new T.PlaneGeometry()
  const bulb=new T.SphereGeometry(1,9,7)
  const cloth=tailoring()
  const oxblood=metal(0x882f33,.04,.71),navy=metal(0x253b67,.05,.78)
  const velvet=metal(0x592630,.01,.82),jade=metal(0x1b5349,.085,.63)
  const glass=metal(0x99abc2,.84,.17),brass=metal(0xdeae5a,.64,.35)
  const lamp=lit(0xffd39a,2.6)
  const clock={value:0}
  const ball=(m,x,y,z,w,h=w,d=w,a=0)=>S(bulb,m,x,y,z,w,h,d,0,a)
  const floor=(m,x,y,z,w,d)=>S(plane,m,x,y,z,w,d,1,-PI/2)
  const shade=(x,z,w,d)=>floor(contact,x,.022,z,w,d)

  function costume(x,z,angle,jacket,accent,{duo,dj,puffer,chain}){
    const c=cos(angle),s=sin(angle)
    function pos(u,y,v){return [x+c*u+s*v,y,z-s*u+c*v]}
    function rod(m,u,y,v,a,b,d,r){R(m,...pos(u,y,v),...pos(a,b,d),r)}
    // The faceless form, brass base and sleeves are modelled at human scale.
    rod(iron,0,.017,0,0,.129,0,.42)
    rod(brass,0,.124,0,0,.141,0,.413)
    rod(accent,0,.14,0,0,.152,0,.411)
    rod(black,0,.151,0,0,.18,0,.406)
    for(const side of [-1,1]){
      const off=side*.135
      const dz=side*.058
      ball(black,...pos(off,.247,.046+dz),.083,.078,.169,angle+side*.16)
      ball(paper,...pos(off,.209,.046+dz),.086,.041,.171,angle+side*.16)
      rod(iron,off,.26,dz,off*.93,.684,.02+dz*.75,.093)
      rod(panel,off*.93,.672,.02+dz*.75,off*.74,1.049,0,.108)
      for(let i=0;i<3;i++){
        const y=.32+i*.044
        rod(panel,off,y,dz,off,y+.024,dz,.098)
      }
    }
    ball(iron,...pos(0,1.032,0),.202,.174,.129,angle)
    S(cloth,jacket,...pos(0,1.341,0),1,1,1,0,angle)
    if(puffer)for(let r=0;r<5;r++)
      ball(jacket,...pos(0,1.089+.108*r,0),.235,.091,.164,angle)
    rod(brass,0,1.59,0,0,1.73,0,.073)
    // Glazed, featureless display head and high collar.
    ball(steel,...pos(0,1.761,.012),.108,.148,.12,angle)
    rod(jacket,0,1.601,0,0,1.657,0,.122)
    rod(accent,0,1.647,0,0,1.655,0,.123)
    rod(steel,0,1.005,.157,0,1.56,.152,.007)
    if(dj||duo){
      for(let i=0;i<12;i++){
        const a=i*PI/12,b=a+PI/12
        rod(black,.141*cos(a),1.778+.164*sin(a),0,.141*cos(b),1.778+.164*sin(b),0,.02)
      }
    }
    if(dj){
      // Low black frames, brushed temples and a ribbed jersey.
      B(black,...pos(0,1.784,.116),.215,.016,.014,0,angle)
      for(const side of [-1,1]){
        B(black,...pos(side*.057,1.768,.118),.096,.053,.021,0,angle)
        B(steel,...pos(side*.108,1.784,.051),.01,.01,.126,0,angle)
      }
      for(let j=-4;j<=4;j++)B(paper,...pos(j*.031,1.416,.15-.031*(j/4)**2),.026,.058-.019*(j%2),.006,0,angle)
    }
    if(puffer){
      rod(navy,.277,.993,.12,.277,.952,.132,.083)
      rod(alloy,.277,.99,.12,.277,.979,.123,.084)
    }
    for(const side of [-1,1]){
      const u=side*.229
      ball(jacket,...pos(u,1.491,0),.099,.109,.101,angle)
      rod(jacket,u,1.497,0,side*.294,1.225,.035,.092)
      ball(jacket,...pos(side*.294,1.216,.036),.093)
      rod(jacket,side*.294,1.219,.04,side*.277,.946,.135,.074)
      if(!puffer)rod(accent,side*.279,1,.116,side*.278,.984,.123,.08)
      ball(steel,...pos(side*.277,.917,.142),.05,.082,.058,angle)
      if(dj||duo){
        rod(black,side*.092,1.77,0,side*.166,1.77,0,.084)
        rod(brass,side*.165,1.77,0,side*.176,1.77,0,.061)
        rod(accent,side*.175,1.77,0,side*.178,1.77,0,.039)
      }
      if(chain)for(let i=0;i<14;i++){
        const f=i/14
        ball(brass,...pos(side*.116*(1-f),1.63-.246*f,.128+.053*Math.sqrt(f)),.013)
      }
    }
    if(chain)ball(brass,...pos(0,1.367,.184),.044,.051,.012,angle)
    shade(x,z,1.36,1.36)
  }

  function consoleDesk(x,z,dj){
    // Take the microphone to the performance rooms and a two-channel
    // cue deck to the DJs. Each rests on an aluminium road case.
    B(black,x,.528,z,.503,.703,1.051)
    for(const y of [.194,.789,.887])B(alloy,x,y,z,.522,.026,1.06)
    for(const side of [-1,1]){
      for(const d of [-1,1]){
        B(steel,x+.241*d,.504,z+.504*side,.029,.646,.033)
        R(black,x+.148*d,.021,z+.4*side,x+.148*d,.173,z+.4*side,.051)
      }
      B(alloy,x+.261,.635,z+.323*side,.015,.118,.165)
      B(iron,x+.274,.633,z+.323*side,.013,.085,.14)
      B(steel,x+.282,.63,z+.323*side,.014,.013,.117)
    }
    if(dj){
      B(iron,x,.934,z,.455,.08,1.03)
      for(const side of [-1,1]){
        const at=z+side*.305
        R(steel,x+.031,.967,at,x+.031,.998,at,.137)
        R(black,x+.031,.998,at,x+.031,1.001,at,.109)
        R(alloy,x+.031,1.001,at,x+.031,1.004,at,.043)
        for(let k=0;k<4;k++)B(k===0?lamp:paper,x+.188,.977,at+.046*k-.07,.032,.016,.034)
        for(let k=0;k<5;k++)R(steel,x-.16,.972,at+.055*k-.11,x-.16,1.016,at+.055*k-.11,.017)
        B(black,x+.046,.981,z+.079*side,.161,.008,.013)
        B(paper,x+.062*side,1,z+.079*side,.021,.033,.051)
      }
    }else{
      R(steel,x,.905,z,x,.924,z,.149)
      R(black,x,.913,z,x,1.514,z,.016)
      R(alloy,x,1.509,z,x+.14,1.567,z,.027)
      ball(iron,x+.17,1.582,z,.054)
      R(lamp,x+.112,1.555,z,x+.123,1.559,z,.029)
      B(paper,x,.912,z+.299,.292,.006,.208,0,.105)
      for(let i=0;i<6;i++)B(panel,x+.014,.917,z+.231+.02*i,.202,.002,.005,0,.105)
    }
    shade(x,z,1.48,1.96)
  }
  for(const [i,room] of greenRooms.entries()){
    const {x,color,film}=room
    const accent=lit(color,1.34)
    const fabric=[oxblood,navy,velvet,jade,black][i]
    const wash=goldWash.clone()
    wash.color.setHex(color)
    wash.opacity=.48
    const sign=roomSign(room,i+1)
    // The broad transom reads on approach. A two-sided blade can also
    // be read from either end of the corridor while passing the door.
    const opening=doorHalf*2
    B(iron,x,2.93,doorZ,opening+.25,.94,.189)
    B(black,x,2.906,doorZ+.112,3.38,.669,.114)
    B(brass,x,2.906,doorZ+.158,3.337,.635,.039)
    face(group,sign,x,2.906,doorZ+.182,3.284,.602)
    B(iron,x-1.545,2.345,doorZ+.64,.074,.27,1.14)
    B(accent,x-1.545,2.185,doorZ+.64,.062,.022,1.139)
    for(const d of [-1,1]){
      face(group,sign,x-1.545+d*.039,2.345,doorZ+.64,1.12,.245,d*PI/2)
      // Retracted sliding doors in wood-lined pockets with brass pulls.
      B(oak,x+d*1.559,1.21,doorZ+.128,.799,2.421,.069)
      B(gold,x+d*1.265,1.177,doorZ+.186,.041,.62,.033)
      B(black,x+d*doorHalf,1.221,doorZ,.145,2.46,.362)
      B(accent,x+d*(doorHalf-.039),1.226,doorZ+.19,.024,2.45,.018)
      B(accent,x+d*(doorHalf-.065),1.226,doorZ-.17,.029,2.45,.018)
      B(gold,x+d*1.855,1.222,doorZ+.169,.026,2.443,.026)
      B(iron,x+d*1.508,3.35,-21.1,.166,.16,6.89)
      B(accent,x+d*1.458,3.26,-21.1,.036,.02,6.73)
      S(plane,wash,x+d*1.88,2.98,-21.1,6.925,1.45,1,0,-d*PI/2)
      B(black,x+d*1.751,1.712,rearZ+.163,.129,3.405,.167)
      B(accent,x+d*1.751,1.704,rearZ+.26,.04,3.173,.015)
      // Layer upholstered acoustic ribs and wood grain over the brick.
      for(let j=0;j<16;j++){
        const z=-20.266-j*.19
        B(j%4===0?gold:slats,x+d*1.853,1.737,z,.074,3.26,j%4===0?.021:.155)
      }
    }
    B(steel,x,2.462,doorZ,opening+.21,.092,.375)
    B(accent,x,2.416,doorZ+.18,opening-.06,.024,.038)
    B(iron,x,.008,doorZ,opening,.016,.319)
    for(const d of [-1,1])B(brass,x,.018,doorZ+d*.127,opening,.006,.028)
    floor(wash,x,.015,doorZ+.005,3.57,2.41)
    S(plane,wash,x,2.666,doorZ+.208,3.26,.382,1)
    // Woven runner beneath the three seating bays and downlights.
    B(fabric,x,.009,-21.644,2.628,.018,3.36)
    for(const d of [-1,1]){
      for(const pad of [.061,.089]){
        B(gold,x+d*(1.314-pad),.019,-21.644,.012,.002,3.36-pad*2)
        B(gold,x,.019,-21.644+d*(1.68-pad),2.628-pad*2,.002,.012)
      }
      for(let j=0;j<34;j++)B(panel,x-1.23+j*.074,.009,-21.644+d*1.711,.026,.007,.072)
    }
    for(const z of [-19.17,-21.64,-23.75]){
      R(black,x,3.218,z,x,3.403,z,.172)
      R(lamp,x,3.21,z,x,3.218,z,.13)
      floor(goldWash,x,.024,z,2.82,3.22)
    }

    // Mirror, fluted cosmetics shelf, globe lights and hand towels.
    const vx=x-1.56
    B(oak,vx,.854,-19.19,.621,.085,1.633)
    B(steel,vx,.813,-19.19,.629,.025,1.648)
    B(black,x-1.827,1.658,-19.19,.097,1.386,1.683)
    B(glass,x-1.77,1.66,-19.19,.032,1.083,1.342)
    for(const d of [-1,1]){
      B(oak,vx,.41,-19.19+d*.754,.542,.803,.062)
      B(gold,x-1.746,1.662+d*.553,-19.19,.039,.021,1.365)
      for(let j=0;j<6;j++)ball(lamp,x-1.723,1.124+j*.215,-19.19+d*.737,.051)
      for(let j=0;j<5;j++)ball(lamp,x-1.723,1.662+d*.624,-19.19+.244*(j-2),.048)
    }
    S(plane,goldWash,x-1.712,1.66,-19.19,2.42,1.99,1,0,PI/2)
    for(let j=0;j<3;j++){
      const top=.992+.05*j
      R(j===0?brass:glass,vx,.902,-19.83+j*.136,vx,top,-19.83+j*.136,.043)
      R(black,vx,top,-19.83+j*.136,vx,top+.041,-19.83+j*.136,.027)
      B(paper,vx,.93+j*.049,-18.72,.362,.046,.304,0,j*.048)
    }
    shade(vx,-19.19,1.863,2.36)

    // Three garment bags on brass hangers and a rail opposite the vanity.
    const rack=x+1.599
    R(brass,rack,1.97,-18.28,rack,1.97,-19.87,.022)
    for(const z of [-18.28,-19.87]){
      R(steel,rack,.038,z,rack,1.97,z,.023)
      R(black,rack-.23,.041,z,rack+.23,.041,z,.041)
    }
    for(let j=0;j<4;j++){
      const z=-18.58-j*.32
      R(brass,rack,1.981,z,rack,1.825,z,.009)
      for(const d of [-1,1])R(oak,rack,1.825,z,rack+d*.219,1.728,z,.023)
      S(cloth,[panel,fabric,paper,iron][j],rack,1.49,z,1,1.119,.674,0,-.246)
    }
    shade(rack,-19.1,1.623,2.331)

    const duo=i===1,dj=i>=3
    costume(x-1.403,-20.978,1.17,[iron,navy,paper,jade,black][i],accent,
      {duo,dj,puffer:i===0,chain:i===0||i===2})
    if(duo)costume(x-1.408,-22.27,.821,paper,accent,{duo})
    else consoleDesk(x-1.301,-22.3,dj)

    // Channel-stitched leather settee, rolled cushions and two bolsters.
    const bx=x+1.413
    shade(bx,-21.72,2.368,3.83)
    B(iron,bx,.188,-21.72,.854,.353,2.739)
    B(gold,bx,.317,-21.72,.877,.033,2.748)
    B(fabric,bx+.336,.71,-21.72,.237,.834,2.626)
    for(let j=0;j<3;j++){
      const z=-21.72+(j-1)*.788
      B(fabric,bx-.082,.423,z,.741,.173,.775)
      R(fabric,bx-.446,.429,z-.385,bx-.446,.429,z+.385,.08)
      R(gold,bx-.52,.422,z-.372,bx-.52,.422,z+.372,.007)
      for(let k=-2;k<=2;k++){
        const seat=z+.154*k
        B(fabric,bx+.16,.803,seat,.168,.657,.143,0,0,-.067)
        ball(gold,bx+.068,.784,seat,.013)
      }
    }
    for(const side of [-1,1]){
      const z=-21.72+side*1.267
      B(fabric,bx,.528,z,.89,.401,.186)
      R(fabric,bx-.447,.737,z,bx+.38,.737,z,.097)
      R(paper,bx-.398,.632,z-side*.248,bx+.135,.632,z-side*.248,.116)
    }

    if(!film){
      // Concert poster in the sofa alcove. The colour palette,
      // composition and rhythm are specific to each room.
      const print=graphic(768,384,(c,w,h)=>{
        c.fillStyle='#100e16'
        c.fillRect(0,0,w,h)
        c.strokeStyle='#'+color.toString(16).padStart(6,'0')
        c.lineWidth=2.5
        for(let j=0;j<29;j++){
          c.beginPath()
          if(i===1){
            c.ellipse(337+3*j,h*.5,193+j*.8,126-j*3.89,j*.105,0,PI*2)
          }else if(i===2){
            c.moveTo(22,213+j*4)
            for(let k=1;k<16;k++)c.lineTo(21+k*48,192+sin(.4*k+j*.06)*52+(k%2===0?-1:1)*(j*2.8+27))
          }else{
            const u=j*24+47,y=86+sin(j*.471)*45
            c.rect(u,y,12,h-y*2)
          }
          c.stroke()
        }
        c.fillStyle='#fff3d9';c.textAlign='center'
        c.font='900 62px Arial'
        c.fillText(room.name.toUpperCase(),w*.5,218,w*.86)
      })
      B(gold,x+1.768,1.968,-21.72,.073,1.052,2.014)
      B(iron,x+1.733,1.968,-21.72,.028,1.029,1.981)
      face(group,new T.MeshBasicMaterial({map:print}),x+1.714,1.968,-21.72,1.902,.951,-PI/2)
    }
    // Backlit media wall, floating cabinet, speakers and lacquered records.
    const wall=rearZ+.295
    shade(x,wall+.143,4.512,1.118)
    B(oak,x,.332,wall-.007,3.31,.401,.401)
    for(let j=0;j<4;j++){
      const u=x-1.237+j*.824
      B(panel,u,.324,wall+.206,.804,.357,.032)
      B(gold,u,.407,wall+.237,.209,.021,.016)
    }
    B(iron,x,1.733,wall-.137,3.159,2.349,.072)
    B(accent,x,.618,wall-.087,3.051,.019,.019)
    B(accent,x,2.829,wall-.087,3.051,.019,.019)
    S(plane,wash,x,2.838,wall-.064,3.719,.652,1)
    for(const d of [-1,1]){
      const u=x+d*1.515
      B(black,u,.736,wall+.036,.189,.414,.187)
      for(const y of [.653,.818]){
        R(brass,u,y,wall+.132,u,y,wall+.14,.069)
        R(iron,u,y,wall+.141,u,y,wall+.151,.06)
        ball(black,u,y,wall+.151,.033)
      }
      const z=-23.686
      B(black,x+d*1.838,1.85,z,.113,.971,.942)
      R(brass,x+d*1.769,1.874,z,x+d*1.744,1.874,z,.364)
      R(iron,x+d*1.742,1.874,z,x+d*1.719,1.874,z,.349)
      R(gold,x+d*1.717,1.874,z,x+d*1.701,1.874,z,.111)
      R(accent,x+d*1.699,1.874,z,x+d*1.692,1.874,z,.024)
    }
    if(!film){
      face(group,artistWall(room,clock,i),x,1.73,wall,2.81,2.81*9/16)
      face(group,sign,x,.741,wall,1.649,.293)
    }
  }
  finish()
  return {update(t,state){
    clock.value=state.motion&&!state.gentle?t:0
  }}
}
