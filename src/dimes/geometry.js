import * as T from 'three'
import { textureCanvas } from '../world/textureCanvas.js'
export const metal = (color, m = 0.6, r = 0.42) =>
  new T.MeshStandardMaterial({ color, metalness: m, roughness: r })
export const lit = (c, p = 1) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(p) })
export function graphic(w, h, draw) {
  const canvas = textureCanvas(w,h)
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function face(parent, m, x, y, z, w, h, ry = 0, rx = 0) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), m)
  mesh.rotation.set(rx, ry, 0, 'YXZ')
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
// Batch static meshes by shared surface, leaving only the light fixtures animated.
export function workshop(scene) {
  const groups = new Map(),
    obj = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    v = new T.Vector3()
  const cube = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(1, 1, 1, 9),
    ball = new T.SphereGeometry(1, 8, 6)
  function stamp(geo, m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, q = null) {
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    if (q) obj.quaternion.copy(q)
    else obj.rotation.set(rx, ry, rz, 'YXZ')
    obj.updateMatrix()
    const key = geo.uuid + m.uuid
    if (!groups.has(key)) groups.set(key, { geo, m, matrices: [] })
    groups.get(key).matrices.push(obj.matrix.clone())
  }
  const box = (...args) => stamp(cube, ...args)
  const orb = (m, x, y, z, r, h = r) => stamp(ball, m, x, y, z, r, h, r)
  function rod(m, x, y, z, a, b, c, r = 0.024) {
    v.set(a - x, b - y, c - z)
    const len = v.length()
    stamp(
      tube,
      m,
      (a + x) / 2,
      (b + y) / 2,
      (c + z) / 2,
      r,
      len,
      r,
      0,
      0,
      0,
      obj.quaternion.setFromUnitVectors(up, v.normalize()),
    )
  }
  function finish() {
    for (const { geo, m, matrices } of groups.values()) {
      const inst = new T.InstancedMesh(geo, m, matrices.length)
      matrices.forEach((ma, i) => inst.setMatrixAt(i, ma))
      scene.add(inst)
    }
    groups.clear()
  }
  return { box, orb, rod, stamp, finish }
}

// Preserve artwork proportions on the final surface, even for non-square atlas texels.
export function stampMark(context, texture, cx, cy, maxWidth, maxHeight, pixelRatio = 1) {
  const image = texture.image
  const scale = Math.min(maxWidth * pixelRatio / image.width, maxHeight / image.height)
  const width = scale * image.width / pixelRatio
  const height = scale * image.height
  context.drawImage(image, cx - width / 2, cy - height / 2, width, height)
}
