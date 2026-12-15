// Warm every room, but size the physical maps for the phone's view. Canvas
// art otherwise lives twice, as a full 2D backing store and a mipmapped
// WebGL texture. Keep the drawing coordinates and UVs in design pixels.
export const mobileGraphics=typeof matchMedia==='function'&&
  matchMedia('(pointer: coarse), (max-width: 649px)').matches

export function textureCanvas(w,h,mobileScale=.5,options){
  const scale=mobileGraphics?mobileScale:1
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(w*scale))
  canvas.height=Math.max(1,Math.round(h*scale))
  if(scale!==1)canvas.getContext('2d',options).scale(canvas.width/w,canvas.height/h)
  return canvas
}

// Only for finished, static material maps. Preserve both alpha and the
// browser's usual texture orientation, including on WebKit.
export function sampleMap(image,limit){
  const {width,height}=image
  if(!mobileGraphics||Math.max(width,height)<=limit)return image
  const canvas=textureCanvas(width,height,limit/Math.max(width,height))
  canvas.getContext('2d').drawImage(image,0,0,width,height)
  return canvas
}
