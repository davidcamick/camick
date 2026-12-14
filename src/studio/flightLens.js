import * as T from 'three'

// Each venue owns a different world origin. Carry the outgoing light and
// motion over the join without a second live render. This is a
// GPU copy of the live framebuffer, after the venue's own tone mapping.
export function flightLens(renderer,camera){
  let owner,frame
  const material=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,transparent:true,toneMapped:false,
    uniforms:{view:{value:null},time:{value:0},retreat:{value:0}},
    vertexShader:`
      varying vec2 st;
      void main(){st=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D view;
      uniform float time,retreat;
      varying vec2 st;
      void main(){
        vec2 p=st-.5;
        float edge=smoothstep(.04,.67,length(p));
        float enter=smoothstep(-.22,.02,time);
        float leave=clamp(time/.28,0.,1.);
        // Accelerate into the centre. Stretch highlights along their
        // direction of travel and let the new corridor appear there first.
        float zoom=mix(1.+.13*enter+.96*leave,1.-.035*enter-.32*leave,retreat);
        float smear=(.08+.25*edge)*enter;
        vec3 c=vec3(0.);
        float jitter=fract(dot(gl_FragCoord.xy,vec2(.754878,.56984)));
        for(int i=0;i<8;i++){
          float tap=(float(i)+jitter)/8.-.5;
          c+=texture2D(view,.5+p*(1.+smear*tap)/zoom).rgb;
        }
        float opacity=1.-smoothstep(.28*edge,.62+.38*edge,leave);
        // On a pullback the incoming studio appears around the edges.
        float crop=max(abs(p.x),abs(p.y))/zoom;
        opacity*=1.-retreat*smoothstep(.38,.5,crop)*enter;
        gl_FragColor=vec4(c*.125,opacity);
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  function release(){
    frame?.dispose()
    frame=owner=material.uniforms.view.value=null
  }
  function draw(s){
    const trip=s.tour
    const t=trip?.seam!=null?s.elapsed-trip.seam:Infinity
    if(s.reduced||t<-.22||t>=.28){
      // Keep a single allocation ready for the next crossing. The owner
      // guard prevents a previous scene from appearing on a skipped seam.
      owner=null
      if(frame&&(frame.image.width!==renderer.domElement.width||frame.image.height!==renderer.domElement.height))release()
      return
    }
    if(t<0){
      const {width,height}=renderer.domElement
      if(!frame||frame.image.width!==width||frame.image.height!==height){
        release()
        frame=new T.FramebufferTexture(width,height)
        frame.magFilter=frame.minFilter=T.LinearFilter
        material.uniforms.view.value=frame
      }
      renderer.copyFramebufferToTexture(frame)
      owner=trip
    }
    if(owner!==trip)return
    material.uniforms.retreat.value=Number(!!trip.backwards)
    material.uniforms.time.value=t
    const clear=renderer.autoClear
    renderer.autoClear=false
    try{renderer.render(quad,camera)}
    finally{renderer.autoClear=clear}
  }
  return {draw,dispose(){
    release()
    quad.geometry.dispose()
    material.dispose()
  }}
}
