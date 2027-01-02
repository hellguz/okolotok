import { Vector3 } from 'three/webgpu'
import type { VehicleShape } from './create-vehicle-shape'
import type { VehicleSwatch } from './vehicle-atlas'
import { swatchCorner, vehicleTileUv, type Corner, type VehicleMesh } from './vehicle-mesh'

/** Radius and distance inwards from the outermost point of the tyre */
type Profile = [radius: number, depth: number][]

interface Lathe { mesh: VehicleMesh; axle: number; height: number; face: number; profile: Profile; segments: number; swatch?: VehicleSwatch }

const tyreWidth = 0.21

/** Wheel, dark wheel housing and folded edge of the wheel opening on both sides of one axle */
export function addVehicleWheel({ mesh, shape, axle, segments, detail }: { mesh: VehicleMesh; shape: VehicleShape; axle: number; segments: number; detail: 'near' | 'middle' | 'far' }) {
  const { radius, rim, arch } = shape.body.wheel
  const outer = shape.sideAt(axle, radius + arch).z
  if (detail === 'far') {
    addLathe({ mesh, axle, height: radius + 0.02, face: outer + 0.006, profile: [[arch, 0], [0, 0]], segments, swatch: 'black' })
    addLathe({ mesh, axle, height: radius, face: outer + 0.012, profile: [[radius, 0], [0, 0]], segments })
    return
  }
  const face = outer - 0.028
  addHousing({ mesh, shape, axle, segments, hasFlange: detail === 'near' })
  const wall = radius - rim
  // the first point closes the inner side, which is seen under the body of the car
  const tyre: Profile = detail === 'near'
    ? [[0, tyreWidth], [radius - 0.03, tyreWidth], [radius, tyreWidth - 0.03], [radius, 0.042], [radius - 0.007, 0.02], [radius - 0.024, 0.007], [rim + wall * 0.55, 0], [rim + wall * 0.2, 0.003], [rim, 0.014]]
    : [[0, tyreWidth], [radius, tyreWidth], [radius, 0.03], [radius - 0.02, 0.006], [rim, 0.01]]
  addLathe({ mesh, axle, height: radius, face, profile: tyre, segments, swatch: 'rubber' })
  addLathe({ mesh, axle, height: radius, face, profile: discProfile({ rim, isCast: shape.body.kind === 'car', isNear: detail === 'near' }), segments })
}

function discProfile({ rim, isCast, isNear }: { rim: number; isCast: boolean; isNear: boolean }): Profile {
  // cast spokes run straight from the lip to the hub, any step would bend their picture
  if (isCast) return isNear
    ? [[rim + 0.001, 0.012], [rim - 0.007, 0.006], [rim - 0.018, 0.014], [rim - 0.026, 0.036], [rim * 0.24, 0.026], [0, 0.026]]
    : [[rim, 0.01], [rim * 0.9, 0.034], [0, 0.026]]
  // pressed disc: outer lip, step down, bulge, hub
  return isNear
    ? [[rim + 0.001, 0.012], [rim - 0.007, 0.006], [rim - 0.018, 0.014], [rim - 0.028, 0.045], [rim * 0.78, 0.05], [rim * 0.6, 0.032], [rim * 0.4, 0.034], [rim * 0.32, 0.046], [rim * 0.27, 0.046], [rim * 0.24, 0.026], [0, 0.022]]
    : [[rim, 0.01], [rim * 0.86, 0.045], [rim * 0.6, 0.032], [0, 0.03]]
}

function addHousing({ mesh, shape, axle, segments, hasFlange }: { mesh: VehicleMesh; shape: VehicleShape; axle: number; segments: number; hasFlange: boolean }) {
  const { radius, arch } = shape.body.wheel
  const sill = shape.body.rows[0][0]
  const start = Math.asin((sill - radius) / arch)
  const angles = Array.from({ length: segments + 1 }, (_, i) => start + ((Math.PI - 2 * start) * i) / segments)
  const ring = (distance: number, lift: number) => angles.map((angle) => {
    const [x, y] = [axle + Math.cos(angle) * distance, Math.max(radius + Math.sin(angle) * distance, sill)]
    const p = shape.sideAt(x, y)
    return p.setZ(p.z + lift)
  })
  const inwards = angles.map((angle) => new Vector3(-Math.cos(angle), -Math.sin(angle), 0))
  const lip = ring(arch, hasFlange ? 0.007 : 0)
  const edge = shape.body.cladding ? 'plastic' : 'paint'
  if (hasFlange) {
    // narrow folded flange that stands out from the side
    const outside = ring(arch + 0.034, 0)
    const ridge = ring(arch + 0.022, 0.007)
    addBand({ mesh, outer: outside, inner: ridge, normals: inwards.map((n) => n.clone().multiplyScalar(-1).setZ(1.6).normalize()), swatch: edge })
    addBand({ mesh, outer: ridge, inner: lip, normals: angles.map(() => new Vector3(0, 0, 1)), swatch: edge })
  }
  const fold = lip.map((p) => p.clone().setZ(p.z - 0.022))
  const deep = lip.map((p) => p.clone().setZ(p.z - 0.36))
  addBand({ mesh, outer: lip, inner: fold, normals: inwards, swatch: edge })
  addBand({ mesh, outer: fold, inner: deep, normals: inwards, swatch: 'black' })
  const back = deep.map((position) => swatchCorner({ position, normal: new Vector3(0, 0, 1), swatch: 'black' }))
  for (let i = 2; i < back.length; i++) mesh.triangle(back[0], back[i - 1], back[i])
}

function addBand({ mesh, outer, inner, normals, swatch }: { mesh: VehicleMesh; outer: Vector3[]; inner: Vector3[]; normals: Vector3[]; swatch: VehicleSwatch }) {
  for (let i = 1; i < outer.length; i++) {
    const [a, b] = [outer[i - 1], outer[i]].map((position, k) => swatchCorner({ position, normal: normals[i - 1 + k], swatch }))
    const [d, c] = [inner[i - 1], inner[i]].map((position, k) => swatchCorner({ position, normal: normals[i - 1 + k], swatch }))
    mesh.triangle(a, b, c)
    mesh.triangle(a, c, d)
  }
}

/** Revolved profile around the axle, listed from the outside inwards; without a swatch it shows the wheel picture */
function addLathe({ mesh, axle, height, face, profile, segments, swatch }: Lathe) {
  // outward direction of every piece, longer pieces count more where two meet
  const pieces = profile.slice(1).map(([radius, depth], i) => ({ radial: profile[i][1] - depth, axial: profile[i][0] - radius }))
  const corner = (i: number, k: number): Corner => {
    const angle = (k / segments) * Math.PI * 2
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const [radius, depth] = profile[i]
    const [before, after] = [pieces[Math.max(i - 1, 0)], pieces[Math.min(i, pieces.length - 1)]]
    const radial = before.radial + after.radial
    const position = new Vector3(axle + cos * radius, height + sin * radius, face - depth)
    const normal = new Vector3(cos * radial, sin * radial, before.axial + after.axial).normalize()
    if (swatch) return swatchCorner({ position, normal, swatch })
    return { position, normal, uv: vehicleTileUv('wheel', (cos * radius) / height, (sin * radius) / height) }
  }
  for (let i = 1; i < profile.length; i++) {
    for (let k = 0; k < segments; k++) {
      const [a, b, c, d] = [corner(i - 1, k), corner(i - 1, k + 1), corner(i, k + 1), corner(i, k)]
      if (profile[i - 1][0] > 0) mesh.triangle(a, b, c)
      if (profile[i][0] > 0) mesh.triangle(a, c, d)
    }
  }
}
