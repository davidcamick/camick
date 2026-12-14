import * as T from 'three'
import { gameState } from './drive.mjs'

// We look east from the suite. Behind the canopy, last light bounces
// off the upper cloud deck. Use the field's LOCAL coordinate system so
// the world-space rotation and Z offset never drag the sky off axis.
function twilight(timer){
  const sky=new T.Mesh(new T.SphereGeometry(300,32,18),new T.ShaderMaterial({
    uniforms:{t:timer},
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 viewRay;
      void main(){
        viewRay=position;
        vec3 rd=mat3(modelViewMatrix)*position;
        gl_Position=projectionMatrix*vec4(rd,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 viewRay;
      uniform float t;
      float hash(vec2 p) {
        vec3 a=fract(p.xyx*vec3(.0973,.1031,.1099));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 x){
        vec2 i=floor(x),f=fract(x);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float fractal(vec2 p){
        mat2 m=mat2(1.71,1.2,-1.2,1.71);
        float x=.54*noise(p);
        p=m*p; x+=.26*noise(p);
        p=m*p; x+=.13*noise(p);
        p=m*p; return x+.07*noise(p);
      }
      void main(){
        vec3 n=normalize(viewRay);
        float y=max(0.,n.y);
        vec2 d=n.zx*vec2(1.1,1.7)/(.052+y);
        vec2 p=d+vec2(.003*t,0.);
        float h=fractal(p+.72*fractal(.33*p));
        float clouds=smoothstep(.44,.72,h);
        vec3 sky=mix(vec3(.10,.154,.32),vec3(.006,.014,.055),smoothstep(.03,.44,y));
        sky+=vec3(.135,.042,.036)*(1.-smoothstep(.014,.207,y));
        vec3 col=mix(sky,sky*vec3(.67,.59,.59),clouds);
        col+=vec3(.092,.031,.018)*exp(-9.*y)*smoothstep(.18,.47,h)*(1.-clouds);
        col+=vec3(.024,.032,.07)*pow(1.-y,9.)*noise(d*.67);
        gl_FragColor=vec4(col,1.);
      }`
  }))
  sky.renderOrder=6
  sky.frustumCulled=false
  return sky
}

// Fireworks launch from the far rim after the score. Each shell gets one
// ignition time. Impulse, drag, ballistic drop and ember tails share a clock.
function volley(mobile,timer){
  const points=[],parameters=[],colors=[]
  const positions=[[-94,68,-45,0],[-96,72,45,.15],[-94,71,0,.69],
    [-86,69,-73,1.38],[-87,75,74,1.63],[-89,73,-29,2.87],[-92,68,31,3.16],
    [-93,70,-58,4.3],[-93,72,59,4.47],[-94,76,0,4.81]]
  let seed=55
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const geom=new T.BufferGeometry()
  positions.forEach(([x,y,z,dt],id)=>{
    const count=mobile?92:165
    for(let i=0;i<count;i++){
      const r=rand()*Math.PI*2,c=rand()*2-1,k=Math.sqrt(1-c*c),v=7+rand()*16
      const rgb=i%6===0?[6.7,4.8,2.6]:id%3===2?[4.8,2.38,.52]:[7,.035,.075]
      const tails=mobile?5:9
      for(let j=0;j<tails;j++){
        points.push(x,y,z)
        parameters.push(Math.sin(r)*k*v,c*v,Math.cos(r)*k*v,dt)
        colors.push(...rgb,j/tails)
      }
    }
  })
  geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geom.setAttribute('flight',new T.Float32BufferAttribute(parameters,4))
  geom.setAttribute('spark',new T.Float32BufferAttribute(colors,4))
  const particles=new T.Points(geom,new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,uniforms:{t:timer},
    vertexShader:`
      attribute vec4 flight,spark;
      varying vec3 tint;
      uniform float t;
      void main(){
        float age=t-flight.w-.69;
        float a=max(0.,age-spark.w*.27);
        vec3 p=position+flight.xyz*(1.-exp(-.72*a))/.72;
        p.y-=3.95*a*a;
        float w=(1.-smoothstep(.42,2.14,age))*(1.-spark.w);
        if(age<0.){
          p.y+=32.*(age-.12*spark.w);
          w*=step(-.69,age)*step(.99,flight.x/23.+.5)*.5;
        }
        tint=spark.rgb*w*(.83+.17*sin(age*31.+flight.x));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        if(w<.01)gl_Position=vec4(2.,2.,2.,1.);
        gl_PointSize=clamp(435./gl_Position.w,1.,6.)*(1.-.52*spark.w);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint,1.-smoothstep(.12,.5,d));}`
  }))
  particles.frustumCulled=false
  return particles
}

export function gameDay(mobile){
  const g=new T.Group(),time={value:0},age={value:-1}
  const sky=twilight(time),fireworks=volley(mobile,age)
  g.add(sky,fireworks)
  g.userData.update=(t,reduced)=>{
    time.value=reduced?12:t
    age.value=gameState(time.value).tdAge
    fireworks.visible=!reduced&&age.value>=0&&age.value<7.8
  }
  return g
}
