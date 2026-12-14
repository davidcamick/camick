// In-browser diffuse transport. The architectural proxies use the same dimensions
// as the rendered shell. We trace once, then reuse each path for two more bounces.
// No WebGL readback, pre-rendered lighting or dependency on a native executable.
export function solve({boxes, shape, samples, sun, power}) {
  const [nx,ny,nz]=shape, count=nx*ny*nz
  const clamp=(v,max)=>Math.max(0,Math.min(max-1,v))
  // Binary spatial hierarchy over the static surfaces. Bounds [min xyz,max xyz].
  function build(indices) {
    const b=[1e3,1e3,1e3,-1e3,-1e3,-1e3]
    for(const i of indices)for(let j=0;j<3;j++) {
      b[j]=Math.min(b[j],boxes[i][j])
      b[j+3]=Math.max(b[j+3],boxes[i][j+3])
    }
    if(indices.length===1)return {b,i:indices[0],left:null,right:null}
    let axis=0
    for(let j=1;j<3;j++)if(b[j+3]-b[j]>b[axis+3]-b[axis])axis=j
    const mid=i=>boxes[i][axis]+boxes[i][axis+3]
    indices.sort((a,c)=>mid(a)-mid(c))
    const k=indices.length>>1
    return {b,i:-1,left:build(indices.slice(0,k)),right:build(indices.slice(k))}
  }
  const root=build(boxes.map((_,i)=>i))
  let distance,hit,side,ox,oy,oz,ix,iy,iz
  function visit(node) {
    const b=node.b
    const x0=(b[ix<0?3:0]-ox)*ix, x1=(b[ix<0?0:3]-ox)*ix
    const y0=(b[iy<0?4:1]-oy)*iy, y1=(b[iy<0?1:4]-oy)*iy
    const z0=(b[iz<0?5:2]-oz)*iz, z1=(b[iz<0?2:5]-oz)*iz
    const t=Math.max(x0,y0,z0)
    if(t>Math.min(x1,y1,z1)||t>distance||Math.min(x1,y1,z1)<0)return
    if(node.i<0){visit(node.left);visit(node.right);return}
    if(t<.001)return
    distance=t;hit=node.i
    side=t===x0?(ix>0?0:1):t===y0?(iy>0?2:3):(iz>0?4:5)
  }
  function shoot(x,y,z,a,b,c){
    ox=x;oy=y;oz=z;ix=1/(a||.00000001);iy=1/(b||.00000001);iz=1/(c||.00000001)
    distance=60;hit=-1
    visit(root)
    return hit
  }
  const rays=new Float32Array(samples*3)
  for(let k=0;k<samples;k++){
    const y=1-2*(k+.5)/samples, a=k*2.39996323, r=Math.sqrt(1-y*y)
    rays.set([r*Math.cos(a),y,r*Math.sin(a)],k*3)
  }
  const rgb=new Float32Array(3*samples*count), links=new Int32Array(samples*count)
  const next=new Int32Array(samples*count), normals=new Uint8Array(samples*count)
  const coeff=new Float32Array(count*12), prev=new Float32Array(count*12)
  const axis=[[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]]
  const [sx,sy,sz]=sun
  let idx=0
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,idx++){
    const X=(x+.5)*16/nx-8, Y=(y+.5)*5.4/ny, Z=(z+.5)*22/nz-11
    for(let k=0;k<samples;k++){
      const h=idx*samples+k
      const a=rays[k*3], b=rays[k*3+1], c=rays[k*3+2]
      const id=shoot(X,Y,Z,a,b,c)
      links[h]=id
      if(id===-1){
        const sky=.55+.45*b, hot=Math.max(0,a*sx+b*sy+c*sz)**12
        rgb[3*h]=.28+.38*sky+.82*hot
        rgb[3*h+1]=.22+.59*sky+.42*hot
        rgb[3*h+2]=.2+.82*sky+.16*hot
        continue
      }
      normals[h]=side
      const [u,v,w]=axis[side], mat=boxes[id]
      const ex=X+a*distance+u*.22,ey=Y+b*distance+v*.22,ez=Z+c*distance+w*.22
      next[h]=12*(clamp(Math.floor((ex+8)*nx/16),nx)+nx*(clamp(Math.floor(ey*ny/5.4),ny)+ny*clamp(Math.floor((ez+11)*nz/22),nz)))
      const nd=u*sx+v*sy+w*sz
      if(nd>0 && shoot(ex-u*.215,ey-v*.215,ez-w*.215,sx,sy,sz)===-1)
        for(let ch=0;ch<3;ch++)rgb[3*h+ch]=mat[6+ch]*nd*power[ch]/Math.PI
    }
  }
  // Low-order spherical harmonics convolved with cosine. Jacobi iteration
  // transports the colored bounce between surfaces without re-tracing geometry.
  for(let bounce=0;bounce<3;bounce++){
    coeff.fill(0)
    for(let i=0;i<count;i++)for(let k=0;k<samples;k++){
      const h=i*samples+k, id=links[h], dir=normals[h], sign=(dir%2===0?-1:1)
      for(let ch=0;ch<3;ch++){
        const base=next[h]+ch
        const indirect=id<0?0:boxes[id][6+ch]*Math.max(0,prev[base]+sign*prev[base+3+(dir>>1)*3])
        const light=(rgb[h*3+ch]+indirect)/samples
        const p=i*12+ch
        coeff[p]+=light
        coeff[p+3]+=2*light*rays[k*3]
        coeff[p+6]+=2*light*rays[k*3+1]
        coeff[p+9]+=2*light*rays[k*3+2]
      }
    }
    prev.set(coeff)
  }
  // Four RGB coefficients packed side by side along X, signed in FP16 on GPU.
  const out=new Float32Array(count*16)
  for(let i=0;i<count;i++)for(let band=0;band<4;band++){
    const slot=(Math.floor(i/nx)*4*nx+band*nx+i%nx)*4
    for(let ch=0;ch<3;ch++)out[slot+ch]=coeff[i*12+band*3+ch]
    out[slot+3]=1
  }
  return out
}
