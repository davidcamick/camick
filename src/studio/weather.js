import * as T from 'three'

const radians = angle => angle*Math.PI/180

// Keep the timber roofs below the solar sightline. The steeper chalet sites
// have stone foundations that extend below the downhill side of the ridge.
export function cabinSites(slope) {
  return [
    [-46,1,.52,.90],[-89,1,.44,.84],[-144,1,.55,1.07],[-207,1,.42,1.04],
    [-31,2,.79,.91],[-79,2,.82,.85],[-107,2,.86,1.12],[-122,2,.97,.93],
    [-162,2,.94,1.12],[-187,2,.95,1.13],[-220,2,.86,1.05],[-234,2,.96,.89]
  ].map(([angle,band,fraction,scale])=>{
    const a=radians(angle)
    const [x,y,z]=slope(a,band,fraction)
    return {x,y:Math.max(band===1?-3.8:-5.4,y+.29),z,scale,a,near:band===1}
  })
}

// Static, indexed batch with lighting embedded as linear HDR vertex colors.
// Window reflections, snow and planks are resolved in the landscape shader.
export function village(slope,sites,random) {
  const positions=[], colors=[], indices=[], lampPositions=[], values=[]
  const night=[.021,.014,.012],bark=[.084,.038,.017],rime=[.42,.55,.75]
  const scaleRGB=(rgb,k)=>rgb.map(channel=>channel*k)
  let place
  function basis(x,y,z,angle,scale) {
    const u=Math.cos(angle)*scale, v=Math.sin(angle)*scale
    place=([a,b,c])=>[x-a*u-c*v,y+b*scale,z+a*v-c*u]
  }
  function face(color,...vertices){
    const n=positions.length/3
    for(const point of vertices){
      positions.push(...place(point))
      colors.push(...color)
    }
    indices.push(n,n+1,n+2)
    if(vertices.length===4)indices.push(n+2,n+3,n)
  }
  function lamp(pos,size,tone,energy) {
    lampPositions.push(...place(pos))
    values.push(size,tone,energy,random()*63)
  }
  function block(color,x0,y0,z0,x1,y1,z1,cap=null){
    face(color,[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1])
    face(scaleRGB(color,.76),[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1])
    face(scaleRGB(color,.64),[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0])
    face(cap||color,[x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0])
    face(color,[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0])
  }
  for(const site of sites){
    const {x,y,z,a,scale,near}=site
    basis(x,y,z,a+(random()-.5)*.43,scale)
    const w=2.56+random()*.53, d=3.04+random()*.58, rise=2.72+random()*.59
    const eave=3.76, ridge=eave+rise
    block([.054,.057,.067],-w,-8,-d,w,.1,d)
    block(scaleRGB(bark,.6+random()*.5),-w,.1,-d,w,eave,d)
    face(bark,[-w,eave,d],[w,eave,d],[0,ridge,d])
    face(night,[-w,eave,-d],[w,eave,-d],[0,ridge,-d])
    if(near){
      for(let row=0;row<19;row++){
        const b=.23+row*.18
        face(night,[-w,b,d+.01],[w,b,d+.01],[w,b+.023,d+.01],[-w,b+.023,d+.01])
      }
    }
    const lampTint=scaleRGB([2.35,.79,.20],.51+random()*.59)
    // Recess a lit wall behind each row of glass. A dark reveal, sill
    // and soft vertical falloff give parallax when walking along the rail.
    const pane=(points,power)=>{
      const start=colors.length
      face(lampTint,...points)
      const light=points.length===4?[.34,.46,1.03,.83]:[.85,.53,.19]
      for(let i=0;i<points.length;i++){
        // A signed tint distinguishes glass from the opaque siding in the
        // same mesh, even when the room behind a window is unlit.
        colors[start+i*3]=-(lampTint[0]*light[i]*power+.038)
        colors[start+i*3+1]=lampTint[1]*light[i]*power+.054
        colors[start+i*3+2]=lampTint[2]*light[i]*power+.075
      }
    }
    for(const s of [-1,1]){
      // Paired roof slabs have a dark underside and a rounded-looking
      // overhanging lip, so they keep their silhouette from the side too.
      const run=w+.44, fall=eave-.44*rise/w
      const snow=s===1?[.64,.67,.7]:[.38,.48,.66]
      for(const [offset,tint] of [[0,night],[.21,snow]]){
        face(tint,[0,ridge+offset,d+.65],[s*run,fall+offset,d+.65],
          [s*run,fall+offset,-d-.48],[0,ridge+offset,-d-.48])
      }
      face(rime,[0,ridge,d+.65],[s*run,fall,d+.65],[s*run,fall+.21,d+.65],[0,ridge+.21,d+.65])
      face(rime,[s*run,fall,-d-.48],[s*run,fall,d+.65],[s*run,fall+.21,d+.65],[s*run,fall+.21,-d-.48])
      face(night,[0,ridge,d+.64],[s*run,fall,d+.64],[s*run,fall-.18,d+.64],[0,ridge-.18,d+.64])
      const l=.11*s,r=(w-.64)*s
      // Mullions divide the upper bank of glass and the warm triangular loft.
      const bright=Math.cos(a*23+s)>.16
      pane([[l,3.84,d+.05],[r,3.84,d+.05],[l,ridge-.66,d+.05]],bright?.08:.61)
      pane([[l,.93,d+.05],[r,.93,d+.05],[r,3.23,d+.05],[l,3.23,d+.05]],bright?1.26:.61)
      block(night,Math.min(l,r)-.07,.81,d+.04,Math.max(l,r)+.07,.93,d+.25,rime)
      block(night,Math.min(l,r),2.64,d+.05,Math.max(l,r),2.73,d+.14)
      if(near){
        // Warm pleated drapery and one suspended reading light.
        for(let i=0;i<7;i++){
          const px=r-s*(.04+i*.054)
          const zz=d+.08+.028*(i%2)
          face(scaleRGB(lampTint,.09+.16*(i%2)),
            [px,1,zz],[px-s*.056,1,zz],[px-s*.056,3.23,zz],[px,3.23,zz])
        }
        if(bright){
          block(night,s*.44-.009,2.31,d+.094,s*.44+.009,3.24,d+.115)
          block([2.72,1.04,.31],s*.44-.16,2.14,d+.09,s*.44+.16,2.33,d+.19)
          lamp([s*.44,2.12,d+.22],.13,.01,2.05)
        }
      }
      for(const u of [.33,.67,1]){
        const lx=l+(r-l)*u
        const height=u===1?3.78:ridge-u*rise
        block(night,lx-.04,.81,d+.055,lx+.04,height,d+.16)
      }
      for(const zz of [-d*.65,.13,d*.65]){
        const xx=s*(w+.012)
        pane([[xx,1.18,zz-.49],[xx,1.18,zz+.49],
          [xx,2.95,zz+.49],[xx,2.95,zz-.49]],Math.sin(zz+a+s*3)>.32?.04:.55)
      }
      // Deck, upright railings, timber supports and icicle bulbs.
      const strut=s*(w-.22)
      block(night,strut-.11,.36,d+.36,strut+.11,3.76,d+.55)
      for(let j=0;j<8;j++){
        const lx=(j+.45)*w/8*s
        block(night,lx-.025,.22,d+.84,lx+.025,1.09,d+.91)
      }
      for(let j=0;j<11;j++){
        const f=(j+.5)/11
        lamp([s*f*run,ridge-(ridge-fall)*f-.19,d+.69],.069,.14,1.85)
      }
    }
    block(bark,-w-.16,.12,d,w+.16,.25,d+.97,rime)
    block(night,-w-.16,1.05,d+.84,w+.16,1.13,d+.93,rime)
    block(night,-1.73,eave-1,-1.8,-1.15,ridge+.35,-1.12)
    block(night,-1.81,ridge+.34,-1.88,-1.06,ridge+.48,-1.04,rime)
  }
  // Low gabled roofs on the opposite shoulder. Small clusters follow the
  // road along the contour, leaving gaps between the runs of warm lights.
  for(let i=-8;i<=13;i++){
    const a=radians(-65+i*1.56), t=.77+.074*Math.sin(.49*i)+.046*Math.cos(i)
    const [x,y,z]=slope(a,6,t)
    basis(x,y,z,a,1)
    lamp([0,.75,1.62],.38,.03,2.3)
    if(i%5===3||i%6===-1)continue
    const h=1.59+.42*Math.cos(i*4)
    block([.084,.059,.044],-1.11,-5,-1.25,1.11,h,1.25)
    for(const s of [-1,1]){
      face(rime,[s*1.25,h,1.39],[0,h+.94,1.39],[0,h+.94,-1.39],[s*1.25,h,-1.39])
      face(bark,[s*1.11,h,1.25],[0,h,1.25],[0,h+.94,1.25])
      lamp([s*.52,h-.46,1.28],.44,.08,2.8)
    }
  }
  // Two dense districts beyond the lower treeline. Their silhouettes and
  // windows follow the contours of the valley rather than a flat skyline.
  for(const center of [-112,-212]){
    for(let street=0;street<4;street++){
      for(let i=-11;i<=11;i++){
        const angle=radians(center+(i+(street%2)*.5)*2.8)
        const [x,y,z]=slope(angle,6,.23+street*.189)
        const h=Math.min(12,y+10+random()*5+Math.exp(-i*i*.027)*random()*16)
        if(h<-2)continue
        const w=1.52+random()*.91, d=1.43+random()*.72
        const tint=scaleRGB([.048,.073,.11],.6+random()*.55)
        basis(x,0,z,angle+.25,1)
        block(tint,-w,-25,-d,w,h,d,[.3,.36,.49])
        if(random()<.48)block(tint,-w*.55,h,-d*.55,w*.5,h+.84,d*.5,rime)
        if(h>6&&random()<.4){
          block(tint,-.12,h,-.1,.12,h+2,.1)
          lamp([0,h+2.05,0],.76,-.3,4.5)
        }
        for(let b=h-.7;b>Math.max(y,-6);b-=1.11){
          for(let col=-w+.41;col<w-.11;col+=.82){
            if(random()>.44)continue
            lamp([col,b,d+.1],.46,random()**3,.6+random()*3.25)
          }
        }
      }
    }
  }
  // Warm pinpricks recede along the roads between the two centres.
  for(let i=0;i<1200;i++){
    const a=radians(-21-random()*218)
    const [x,y,z]=slope(a,6,.58+random()*.42)
    if(y<-8)continue
    lampPositions.push(x,y+1.2+random()*3.5,z)
    values.push(.61,.16,random()*3.3,random()*63)
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  mesh.setAttribute('tint',new T.Float32BufferAttribute(colors,3))
  mesh.setIndex(indices)
  const lights=new T.BufferGeometry()
  lights.setAttribute('position',new T.Float32BufferAttribute(lampPositions,3))
  lights.setAttribute('bulb',new T.Float32BufferAttribute(values,4))
  return {mesh,lights}
}

// One transparent draw for all the lights, one for moving snow. Pixel sizes
// follow the current viewport, including the smaller floor reflection pass.
function sprites(geometry,vertexShader,fragmentShader,additive){
  const uniforms={time:{value:0},height:{value:720}}
  const material=new T.ShaderMaterial({
    depthWrite:false,transparent:true,uniforms,vertexShader,fragmentShader,
    blending:additive?T.AdditiveBlending:T.NormalBlending
  })
  const result=new T.Points(geometry,material)
  result.onBeforeRender=renderer=>{
    uniforms.height.value=renderer.getRenderTarget()?.height||renderer.domElement.height
  }
  result.renderOrder=additive?20:21
  return result
}
export function streetlights(geometry){
  const layer=sprites(geometry,`
    attribute vec4 bulb;
    uniform float time,height;
    varying vec3 energy;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      vec3 warm=vec3(1.,.43,.085),cool=vec3(.45,.76,1.);
      float shimmer=.87+.10*sin(time*1.31+bulb.w)+.07*cos(time*2.37+bulb.w*4.);
      vec3 color=mix(warm,cool,max(0.,bulb.y));
      if(bulb.y<0.){
        color=vec3(1.,.055,.006);
        shimmer=.15+.85*smoothstep(.51,.7,sin(time*2.+bulb.w));
      }
      energy=color*bulb.z*shimmer;
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(.52*height*projectionMatrix[1][1]*bulb.x/max(-eye.z,.5),1.65,8.);
    }
  `,`
    varying vec3 energy;
    void main(){
      vec2 d=gl_PointCoord-.5;
      float halo=exp(-20.*dot(d,d));
      gl_FragColor=vec4(energy,halo);
    }
  `,true)
  layer.name='Hillside lights'
  return layer
}
export function snowfall(random,mobile){
  const points=[],motion=[]
  const count=mobile?9900:18100
  for(let i=0;i<count;i++){
    // Fill the sheltered notch outside the fireside room as well. Gusts
    // displace particles tangentially, staying clear of each glass facade.
    const nook=i>=count*.93, west=i<count*.54
    const across=nook?12.75+random()*12:west?random()*51-27:random()*37-9
    const depth=random()**1.46*(nook?8:23)+.57
    const x=nook ? .65-depth : west ? -8-depth : across
    points.push(x,random()*16-3,west||nook?across:-11-depth)
    motion.push(.62+random()*.97,random()*6.283,.007+random()**3*.023,west||nook?1:0)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('motion',new T.Float32BufferAttribute(motion,4))
  const layer=sprites(geometry,`
    uniform float time,height;
    attribute vec4 motion;
    varying vec4 color;
    varying float tilt;
    void main(){
      float speed=motion.x,p=motion.y;
      float altitude=mod(position.y-time*speed+3.,16.)-3.;
      float gust=sin(time*.49+position.y*.11+position.z*.096);
      float flutter=sin(time*2.34+p*2.);
      float drift=.67*gust+.32*cos(p+time*speed)+.102*flutter;
      float lee=.13*sin(time*.76+p)+.085*cos(time*1.22+position.z);
      vec3 xyz=vec3(position.x,altitude,position.z);
      xyz.xz+=mix(vec2(drift,lee),vec2(lee,drift),motion.w);
      vec4 eye=modelViewMatrix*vec4(xyz,1.);
      float dist=max(-eye.z,.2);
      gl_Position=projectionMatrix*eye;
      float reach=height*projectionMatrix[1][1]*motion.z/dist;
      float width=clamp(reach,1.42,11.);
      float mask=smoothstep(-2.9,-1.,altitude)*(1.-smoothstep(10.,13.,altitude));
      float falloff=(1.-smoothstep(12.,37.,dist))*smoothstep(.6,1.25,dist);
      float alpha=mask*falloff*clamp(reach/width,.23,1.)*(.70+.15*flutter);
      float side=smoothstep(-.55,.88,cos(1.6*p+time*.83));
      color=vec4(mix(vec3(.96,1.12,1.39),vec3(3.5,2.12,1.12),side),alpha);
      tilt=(.18+.11*flutter+.1*gust)*speed;
      gl_PointSize=width;
    }
  `,`
    varying vec4 color;
    varying float tilt;
    void main(){
      vec2 xy=gl_PointCoord-.5;
      xy.x=(xy.x+tilt*xy.y)*1.22;
      float shape=1.-smoothstep(.06,.5,length(xy));
      gl_FragColor=vec4(color.rgb,color.a*shape);
    }
  `,false)
  layer.name='Snowfall outside the studio'
  return layer
}
