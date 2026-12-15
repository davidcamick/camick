import * as T from 'three'
import { textureCanvas } from '../world/textureCanvas.js'
import { asset } from '../data/asset'
import { films, profile as account } from '../data/catalog.mjs'

// The portrait, profile and three prints share a scale of 800 pixels per metre.
// All artwork is drawn locally, so this works in the portable build too.
function surface(w,h) {
  const canvas=textureCanvas(w,h)
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return {ctx,map,w,h}
}
function circle(ctx,x,y,r) {
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
}
function round(ctx,x,y,w,h,r) {
  ctx.beginPath()
  ctx.roundRect(x,y,w,h,r)
}
function label(ctx,value,x,y,size,weight=500,color='#fffaf1',width=1800) {
  ctx.font=weight+' '+size+'px "Helvetica Neue", Arial, sans-serif'
  ctx.fillStyle=color
  ctx.fillText(value,x,y,width)
}
function spectrum(ctx,x,y,d) {
  const g=ctx.createLinearGradient(x,y+d,x+d,y)
  g.addColorStop(0,'#ffdc63')
  g.addColorStop(.34,'#fc6224')
  g.addColorStop(.64,'#f62f79')
  g.addColorStop(1,'#9751ff')
  return g
}
function profile(ctx,tall) {
  ctx.lineJoin='round';ctx.lineCap='round'
  round(ctx,86,77,95,95,27)
  ctx.fillStyle=spectrum(ctx,86,77,95);ctx.fill()
  ctx.strokeStyle='white';ctx.lineWidth=6
  round(ctx,101,92,65,65,19);ctx.stroke()
  circle(ctx,133.5,124.5,15);ctx.stroke()
  circle(ctx,151,107,4.5);ctx.fillStyle='white';ctx.fill()
  label(ctx,'davidcamick',216,153,85,700)
  const badge=274+ctx.measureText('davidcamick').width
  ctx.fillStyle='#2e9bff'
  ctx.beginPath()
  for(let i=0;i<24;i++){
    const r=i%2?28:34, a=Math.PI*i/12
    ctx.lineTo(badge+Math.cos(a)*r,124+Math.sin(a)*r)
  }
  ctx.closePath();ctx.fill()
  ctx.beginPath();ctx.moveTo(badge-13,123);ctx.lineTo(badge-4,132);ctx.lineTo(badge+13,115);ctx.stroke()
  round(ctx,1346,73,369,106,53)
  ctx.fillStyle='#ffffff1f';ctx.fill()
  ctx.strokeStyle='#ffffff88';ctx.lineWidth=2;ctx.stroke()
  label(ctx,'Instagram',1393,142,48,600)
  ctx.strokeStyle='#fffaf1';ctx.lineWidth=5
  ctx.beginPath();ctx.moveTo(1640,141);ctx.lineTo(1670,111);ctx.lineTo(1640,111)
  ctx.moveTo(1670,111);ctx.lineTo(1670,141);ctx.stroke()
  ctx.fillStyle='#ffffff38';ctx.fillRect(86,238,1628,2)
  circle(ctx,264,478,177);ctx.lineWidth=10
  ctx.strokeStyle=spectrum(ctx,87,301,354);ctx.stroke()
  if(tall){
    label(ctx,'David Camick',527,454,100,700)
    label(ctx,'4k+ followers',530,551,69,500,'#ebe8e4')
    label(ctx,account.bio[0],89,790,74)
    label(ctx,account.bio[1],89,886,74,500,'#fffaf1',1620)
    label(ctx,account.tags.slice(0,2).join('   '),89,1009,68,600,'#a6d6ff')
    label(ctx,account.tags.slice(2).join('   '),89,1100,68,600,'#a6d6ff')
    label(ctx,'camick.org',89,1208,69,700,'#a6d6ff')
  }else{
    label(ctx,'David Camick',513,359,75,700)
    label(ctx,'4k+ followers',1398,351,44,500,'#ebe8e4',316)
    label(ctx,account.bio[0],513,449,56)
    label(ctx,account.bio[1],513,517,56)
    label(ctx,account.tags.join(' '),513,588,49,600,'#a6d6ff',1201)
    label(ctx,'camick.org',513,660,49,600,'#a6d6ff')
  }
  ctx.save()
  if(tall)ctx.translate(0,560)
  // Highlight covers use original monograms, separate from the work below.
  for(const [x,name,mark,color] of [[146,'RTR Year 2','A','#95132c'],[566,'Cove','✝','#39544b']]){
    circle(ctx,x,801,57);ctx.lineWidth=3;ctx.strokeStyle='#fff9';ctx.stroke()
    circle(ctx,x,801,48);ctx.fillStyle=color;ctx.fill()
    ctx.textAlign='center'
    label(ctx,mark,x,822,60,700)
    ctx.textAlign='left'
    label(ctx,name,x+84,819,47,600)
  }
  label(ctx,'SELECTED WORK',1297,821,40,600,'#dfd6c7')
  ctx.fillStyle='#dfd6c7';ctx.fillRect(1669,807,48,3)
  ctx.fillRect(1669,794,48,3);ctx.fillRect(1669,820,48,3)
  ctx.restore()
}

// A signed distance edge gives a smooth chamfer even at a grazing angle. A
// second highlight sweeps across the face with the viewer's position.
function glass({map,w,h},radius,order) {
  const mat=new T.ShaderMaterial({
    uniforms:{
      fade:{value:1},artwork:{value:map},halfSize:{value:new T.Vector2(w/1600,h/1600)},radius:{value:radius}
    },
    transparent:true,depthWrite:true,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 st;
      varying vec3 eye;
      void main(){
        st=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz*mat3(modelViewMatrix);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 eye;
      uniform sampler2D artwork;
      uniform vec2 halfSize;
      uniform float radius,fade;
      void main(){
        vec2 q=abs(halfSize*(2.*st-1.))-halfSize+radius;
        float d=radius-length(max(q,vec2(0.)))-min(max(q.x,q.y),0.);
        float aa=max(fwidth(d),.0005);
        float coverage=smoothstep(-aa*.5,aa*.5,d);
        if(coverage<.01)discard;
        vec3 dir=normalize(eye);
        float grazing=pow(1.-abs(dir.z),3.);
        float edge=1.-smoothstep(.0015,.005+aa,d);
        float shine=exp(-pow(abs(st.x-.33*st.y-.23+.81*dir.x)*6.,2.));
        vec4 ink=texture2D(artwork,st);
        if(!gl_FrontFacing)ink.a=0.;
        vec3 glassColor=vec3(.006,.009,.014)+.020*shine+.09*grazing+.009*st.y;
        vec3 rgb=mix(glassColor,ink.rgb*1.08,ink.a);
        rgb+=edge*vec3(1.30,1.14,.96)*(.55+shine+grazing);
        // Smoke tint where the sun passes behind the lettering.
        float tint=.933+.05*(1.-smoothstep(.3,.78,st.x));
        float opacity=mix(tint,1.,max(ink.a,edge));
        gl_FragColor=vec4(rgb,coverage*opacity*fade);
      }`
  })
  // The map lives in shader uniforms, outside the renderer's standard slots.
  mat.addEventListener('dispose',()=>map.dispose())
  const mesh=new T.Mesh(new T.PlaneGeometry(w/800,h/800),mat)
  mesh.renderOrder=order
  return mesh
}

// The panel remains visible edge-on. The two open-ended contours follow
// the same radii as the face shader, avoiding a transparent rectangular rim.
function rim(halfHeight) {
  const positions=[],indices=[],colors=[]
  for(let i=0;i<4;i++)for(let j=0;j<=12;j++){
    const angle=(i+j/12)*Math.PI/2
    const x=(i===0||i===3?1:-1)*(1.125-.092)+Math.cos(angle)*.092
    const y=(i<2?1:-1)*(halfHeight-.092)+Math.sin(angle)*.092
    const a=positions.length/3,b=(a+2)%104
    positions.push(x,y,-.032,x,y,0)
    colors.push(.11,.14,.19,.64,.56,.48)
    indices.push(a,b,a+1,b,b+1,a+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  const edge=new T.Mesh(g,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,opacity:.58,side:T.DoubleSide,depthWrite:false
  }))
  edge.material.forceSinglePass=true
  edge.renderOrder=39
  return edge
}

export function social(invalidate=()=>{},tall=false) {
  const root=new T.Group()
  root.name='Instagram | David Camick'
  root.userData.tall=tall
  const panel=surface(1800,tall?1872:1312)
  const tileY=.294-panel.h/1600
  profile(panel.ctx,tall)
  const back=glass(panel,.092,40)
  back.userData.profile=true
  const edge=rim(panel.h/1600)
  root.add(back,edge)

  function fill(surface,path,draw) {
    const image=new Image()
    image.decoding='async'
    const release=()=>{image.onload=image.onerror=null;surface.map.removeEventListener('dispose',release)}
    surface.map.addEventListener('dispose',release)
    image.onload=()=>{
      release()
      const ctx=surface.ctx
      ctx.save();draw(ctx,image);ctx.restore()
      surface.map.needsUpdate=true
      invalidate()
    }
    image.onerror=release
    image.src=asset(path)
  }
  fill(panel,'/assets/about/camera.webp',(ctx,image)=>{
    circle(ctx,264,478,161);ctx.clip()
    const side=image.naturalWidth*.84
    ctx.drawImage(image,side*.095,image.naturalHeight*.51-side/2,side,side,103,317,322,322)
  })
  const tiles=account.work.map((id,i)=>{
    const surfaceMap=surface(528,297)
    const mesh=glass(surfaceMap,.034,41+i)
    mesh.userData.film=id
    mesh.name='Film still | '+id
    mesh.position.set((i-1)*.688,tileY,.06)
    back.add(mesh)
    fill(surfaceMap,films.find(f=>f.id===id).poster,(ctx,image)=>{
      ctx.drawImage(image,0,0,528,297)
      ctx.fillStyle='#0007'
      circle(ctx,480,48,26);ctx.fill()
      ctx.beginPath();ctx.moveTo(475,37);ctx.lineTo(491,48);ctx.lineTo(475,59);ctx.fillStyle='white';ctx.fill()
    })
    return mesh
  })
  root.userData.update=(t,reduced,fade)=>{
    back.material.uniforms.fade.value=fade
    edge.material.opacity=.58*fade
    const amount=reduced?0:1
    for(let i=0;i<tiles.length;i++){
      tiles[i].material.uniforms.fade.value=fade
      const phase=t*.92+i*1.26
      tiles[i].position.y=tileY+amount*.006*Math.sin(phase)
      tiles[i].position.z=.06+amount*.015*Math.cos(phase)
    }
  }
  return root
}
