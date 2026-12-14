import * as T from 'three'

// The two columns flanking the north runout in David's Florida State film.
// A single tileable density field supplies every rotating wisp. Sample it
// in the fragment shader instead of uploading new sprites every frame.
function density(){
  let seed=221
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const n=256, pixels=new Uint8Array(n*n)
  const noise=Float32Array.from({length:n*n},rand)
  const smooth=v=>v*v*(3-2*v)
  const mix=(a,b,u)=>a+(b-a)*u
  for(let i=0;i<pixels.length;i++){
    const x=i%n,y=Math.floor(i/n)
    let value=0
    for(let k=0;k<6;k++){
      const stride=64>>k, a=Math.floor(x/stride), b=Math.floor(y/stride)
      const nextX=(a+1)%(n/stride), nextY=(b+1)%(n/stride)
      const f=smooth(x/stride-a), g=smooth(y/stride-b)
      const top=mix(noise[a+n*b],noise[nextX+n*b],f)
      const bottom=mix(noise[a+n*nextY],noise[nextX+n*nextY],f)
      value+=mix(top,bottom,g)*(.46*.55**k)
    }
    pixels[i]=Math.min(255,value*255)
  }
  const map=new T.DataTexture(pixels,n,n,T.RedFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}

export function runout(mobile){
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  const n=mobile?28:46
  const seeds=[]
  // Submit the fading high puffs before the dense, strongly lit core.
  for(let i=0;i<n;i++)for(const side of [-1,1]){
    const angle=2.399963*i+side
    seeds.push(side,i/n,angle,Math.sin(angle*47)*.5+.5)
  }
  geometry.instanceCount=2*n
  geometry.setAttribute('plume',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
  const clock={value:0}
  const mat=new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    uniforms:{density:{value:density()},clock},
    vertexShader:`
      attribute vec4 plume;
      uniform float clock;
      varying vec2 local;
      varying vec4 shape;
      varying float fog;
      void main(){
        float u=fract(clock*.432+plume.y);
        float theta=plume.z;
        float side=plume.x;
        float seed=plume.w;
        float y=.16+u*(13.4-4.*u)*(.77+.38*seed);
        float width=.18+u*1.34;
        vec3 p=vec3(side*(4.35+u*1.92)+cos(theta)*width,y,61.77+sin(theta)*width*.87);
        p.x+=u*u*1.55;
        float phase=mod(clock,8.);
        float burst=1.-smoothstep(2.1,2.36,mod(phase-2.32*u,8.));
        float w=(.21+2.18*u)*(1.+.24*sin(theta+clock*3.));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        fog=burst*(1.-smoothstep(.62,1.,u))*smoothstep(.12,1.34,-eye.z);
        float a=theta+u*(2.6*seed-1.3)+.19*clock;
        local=mat2(cos(a),-sin(a),sin(a),cos(a))*(uv-.5);
        shape=vec4(u,seed,side,theta);
        eye.xy+=position.xy*2.*w;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying vec4 shape;
      varying float fog;
      uniform sampler2D density;
      uniform float clock;
      void main(){
        vec2 uv=.033*shape.ww+local*.68+vec2(.032,.075)*clock;
        float curl=texture2D(density,uv).r;
        float cloud=texture2D(density,local*.84+curl*.32+shape.y-.025*clock).r;
        float d=length(local)+.29*(.5-cloud)+.13*(.45-curl);
        float mask=(1.-smoothstep(.05,.46,d))*(.21+.4*cloud)*fog;
        float light=.58+cloud*.62;
        vec3 red=mix(vec3(.24,.005,.014),vec3(1.34,.081,.14),light*.81);
        vec3 smoke=mix(vec3(1.73,1.29,.96),red,smoothstep(.026,.24,shape.x+.09*curl));
        smoke=mix(smoke,vec3(.63,.28,.33),smoothstep(.35,1.,shape.x)*.59);
        float glow=pow(max(0.,1.-shape.x*5.),2.)*(1.+sin(7.*clock+shape.w));
        gl_FragColor=vec4(smoke*light+vec3(2.,.6,.08)*glow,mask);
      }`
  })
  const mesh=new T.Mesh(geometry,mat)
  mesh.frustumCulled=false
  let launch,previousZ
  mesh.userData.update=(t,reduced,z)=>{
    if(previousZ==null||previousZ>78&&z<=78||t<launch)launch=t-.58
    previousZ=z
    clock.value=reduced?1.61:t-launch
    mesh.visible=z>18&&z<81
  }
  return mesh
}
