import * as T from 'three'

// Sparse suspended dust. Sample the sun's depth at the moving particle rather
// than painting bright dots over the image. Particles behind a pier stay dark.
export function dust(light,mobile){
  let seed=582902
  const rand=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const position=[]
  for(let i=0;i<(mobile?1150:2700);i++)position.push(rand()*15.5-7.75,rand()*4.9+.25,rand()*21-10.5)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  const uniforms={
    shadowField:{value:null},toShadow:{value:light.sun.shadow.matrix},sunward:{value:light.dir},
    clock:{value:0},height:{value:0}
  }
  const m=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform mat4 toShadow;
      uniform float clock,height;
      uniform vec3 sunward;
      varying vec3 uvz;
      varying float glint;
      void main(){
        float id=dot(position,vec3(65.,27.,14.));
        float t=clock*(.21+.05*sin(id))+id;
        vec3 p=position+vec3(.17*cos(t),.23*sin(t),.24*sin(.72*t+id));
        vec3 delta=p-cameraPosition;
        float dist=length(delta);
        float angle=max(0.,dot(normalize(delta),sunward));
        uvz=(toShadow*vec4(p,1.)).xyz;
        glint=(.26+pow(angle,3.))*smoothstep(.14,.56,dist)*(1.-smoothstep(2.,9.,dist));
        glint*=.16+.84*pow(.5+.5*sin(4.2*t),4.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=clamp(height*(.004+.002*sin(id))/max(dist,.3),1.,9.);
      }`,
    fragmentShader:`
      uniform highp sampler2DShadow shadowField;
      varying vec3 uvz;
      varying float glint;
      void main(){
        float w=1.-smoothstep(.07,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.62,.97,.43,w*glint*texture(shadowField,uvz));
      }`
  })
  const motes=new T.Points(g,m)
  motes.frustumCulled=false
  motes.visible=false
  return {
    motes,
    update(time,height){
      uniforms.shadowField.value=light.sun.shadow.map.depthTexture
      uniforms.clock.value=time
      uniforms.height.value=height
      motes.visible=true
    },
    dispose(){g.dispose();m.dispose()}
  }
}
