import { Vector3 } from 'three/webgpu'
import { addVehicleWheel } from './add-vehicle-wheel'
import type { Column, VehicleShape } from './create-vehicle-shape'
import type { VehicleSwatch, VehicleTile } from './vehicle-atlas'
import type { RowLevel, VehicleBuild } from './vehicle-body'
import { swatchCorner, VehicleMesh, vehicleTileUv, type Corner } from './vehicle-mesh'

export type VehicleDetail = 'near' | 'middle' | 'far'

interface Density { level: RowLevel; ends: number; corner: number; side: number; roof: number[]; wheel: number }

interface Cell { column: Column; next: Column; low: number; high: number }

interface Context { mesh: VehicleMesh; shape: VehicleShape; build: VehicleBuild }

const densities: Record<VehicleDetail, Density> = {
  near: { level: 0, ends: 6, corner: 8, side: 0.16, roof: [0, 0.12, 0.3, 0.6, 1], wheel: 36 },
  middle: { level: 1, ends: 2, corner: 4, side: 0.6, roof: [0, 0.3, 1], wheel: 18 },
  far: { level: 2, ends: 1, corner: 2, side: 9, roof: [0, 1], wheel: 10 },
}

/** One merged mesh of a whole vehicle whose texture coordinates point into the vehicle atlas */
export function createVehicleGeometry({ shape, build, detail }: { shape: VehicleShape; build: VehicleBuild; detail: VehicleDetail }) {
  const context = { mesh: new VehicleMesh(), shape, build }
  const density = densities[detail]
  addShell({ context, density, hasOpenings: detail !== 'far' })
  addUnderside(context)
  addPlates(context)
  const { front, rear } = shape.body.wheel
  for (const axle of [front, rear]) addVehicleWheel({ mesh: context.mesh, shape, axle, segments: density.wheel, detail })
  if (detail !== 'far') addMirrors({ context, isDetailed: detail === 'near' })
  if (detail === 'near') addFittings(context)
  return context.mesh.build(shape.body.lift && shape.liftAt)
}

function addShell({ context, density, hasOpenings }: { context: Context; density: Density; hasOpenings: boolean }) {
  const { shape, build } = context
  const { body } = shape
  const rows = body.rows.filter(([, level]) => level >= density.level).map(([y]) => y)
  const columns = columnsOf({ shape, build, density })
  const cut = hasOpenings ? (p: Vector3) => openingDistance(shape, p) : undefined
  // normals are worked out per cell and joined where the metal is smooth
  const slopes = columns.map((column) => rows.slice(1).map((high, r) => cellNormal({ shape, column, low: rows[r], high })))
  const normalAt = (c: number, r: number, isUpper: boolean) => {
    const isTail = columns[c].zone === 'tail' || columns[c].zone === 'tailCorner'
    const isCrease = body.creases.includes(rows[r]) || (isTail && body.tailCreases?.includes(rows[r]))
    const [below, above] = [slopes[c][Math.max(r - 1, 0)], slopes[c][Math.min(r, rows.length - 2)]]
    if (isCrease) return (isUpper ? above : below).clone().normalize()
    return below.clone().add(above).normalize()
  }
  // four cells meet in most places
  const places = columns.map((column) => rows.map((y) => shape.pointAt(column, y)))
  for (let c = 1; c < columns.length; c++) {
    for (let r = 1; r < rows.length; r++) {
      const cell = { column: columns[c - 1], next: columns[c], low: rows[r - 1], high: rows[r] }
      const tile = tileOf({ shape, build, cell })
      const corner = (column: number, row: number): Corner => {
        const position = places[column][row]
        return { position, normal: normalAt(column, row, row === r - 1), uv: projected({ tile, position, shape }) }
      }
      const [a, b, d, e] = [corner(c - 1, r - 1), corner(c, r - 1), corner(c, r), corner(c - 1, r)]
      addCut({ mesh: context.mesh, corners: [a, b, d], cut })
      addCut({ mesh: context.mesh, corners: [a, d, e], cut })
    }
  }
  addRoof({ context, columns, edge: columns.map((_, c) => normalAt(c, rows.length - 1, false)), shares: density.roof })
}

/** The roof runs from its rounded edge to the centre line with a slight crown */
function addRoof({ context, columns, edge, shares }: { context: Context; columns: Column[]; edge: Vector3[]; shares: number[] }) {
  const { shape } = context
  const { body } = shape
  const top = body.rows[body.rows.length - 1][0]
  const half = body.side[body.side.length - 1][1]
  const [head, tail] = [shape.pointAt({ zone: 'front', t: 1 }, top).x, shape.pointAt({ zone: 'tail', t: 0 }, top).x]
  // car roofs curve over their whole length, van roofs only near the ends
  const power = body.kind === 'car' ? 2 : 4
  const corner = (c: number, k: number): Corner => {
    const position = shape.pointAt(columns[c], top)
    const inner = shares[k]
    const reach = (2 * position.x - head - tail) / (head - tail)
    const lift = Math.max(1 - Math.abs(reach) ** power, 0)
    const share = 1 - (1 - inner) ** 2
    position.z *= 1 - inner
    position.y += body.roofCrown * share * lift
    const flat = new Vector3(0.1 * share * reach ** 3, 1, (2 * body.roofCrown * (1 - inner) * lift) / half).normalize()
    const normal = k === 0 ? edge[c].clone().add(flat).normalize() : flat
    return { position, normal, uv: projected({ tile: 'top', position, shape }) }
  }
  for (let c = 1; c < columns.length; c++) {
    for (let k = 1; k < shares.length; k++) {
      const [a, b, d, e] = [corner(c - 1, k - 1), corner(c, k - 1), corner(c, k), corner(c - 1, k)]
      addCut({ mesh: context.mesh, corners: [a, b, d] })
      addCut({ mesh: context.mesh, corners: [a, d, e] })
    }
  }
}

function columnsOf({ shape, build, density: { ends, corner, side } }: { shape: VehicleShape; build: VehicleBuild; density: Density }): Column[] {
  const { front, rear } = shape.anchors
  const { from, to } = shape.body.blind
  const isMiddle = side > 0.5 && side < 1
  const stops = [rear, to, build.glazedTo, from, front, ...(isMiddle ? openingStops(shape) : [])].map((x) => Math.min(Math.max(x, rear), front)).sort((a, b) => a - b)
  const straight = stops.slice(1).flatMap((x, i) => {
    const length = x - stops[i]
    return length < 0.001 ? [] : spread(stops[i], x, Math.ceil(length / side)).slice(1)
  })
  // enough columns behind the last door that the wheel opening keeps its round top
  const tailLength = rear + shape.body.length / 2 - 0.35
  const behind = side > 1 ? 1 : Math.max(Math.ceil(tailLength / side), 3)
  const [sideRear, sideFront] = isMiddle
    ? [openingZone(shape, 'sideRear'), openingZone(shape, 'sideFront')]
    : [zone('sideRear', behind), zone('sideFront', side > 1 ? 2 : Math.ceil(1.2 / side))]
  return [
    ...zone('tail', ends), ...zone('tailCorner', corner).slice(1), ...sideRear.slice(1),
    ...straight.map((t): Column => ({ zone: 'side', t })),
    ...sideFront.slice(1), ...zone('frontCorner', corner).slice(1), ...zone('front', ends).slice(1),
  ]
}

/** Where a coarse mesh needs columns so that the wheel openings stay round and in their place */
function openingStops({ body: { wheel: { front, rear, arch } } }: VehicleShape) {
  return [rear, front].flatMap((axle) => [axle - arch * 0.75, axle, axle + arch * 0.75])
}

/** The same places as columns of the zone before the front or behind the rear anchor */
function openingZone(shape: VehicleShape, name: 'sideRear' | 'sideFront'): Column[] {
  const { radius, arch } = shape.body.wheel
  const [start, end] = [0, 1].map((t) => shape.pointAt({ zone: name, t }, radius + arch * 0.7).x)
  const shares = openingStops(shape).map((x) => (x - start) / (end - start)).filter((t) => t > 0.04 && t < 0.96)
  return [0, ...shares.sort((a, b) => a - b), 1].map((t) => ({ zone: name, t }))
}

function zone(name: Column['zone'], count: number) {
  return spread(0, 1, count).map((t): Column => ({ zone: name, t }))
}

/** Direction a piece of sheet metal faces, as long as the piece is high, so that large flat pieces outweigh small rounded ones */
function cellNormal({ shape, column, low, high }: { shape: VehicleShape; column: Column; low: number; high: number }) {
  const step = 0.004
  const isStraight = column.zone === 'side'
  const [before, after] = isStraight ? [column.t - step, column.t + step] : [Math.max(column.t - step, 0), Math.min(column.t + step, 1)]
  // the columns of the side run together near the roof, their direction is that of the waist
  const isSide = isStraight || column.zone === 'sideRear' || column.zone === 'sideFront'
  const middle = isSide ? shape.body.blind.low : (low + high) / 2
  const along = shape.pointAt({ zone: column.zone, t: after }, middle).sub(shape.pointAt({ zone: column.zone, t: before }, middle)).normalize()
  const upwards = shape.pointAt(column, high).sub(shape.pointAt(column, low))
  const normal = along.cross(upwards)
  const isCentre = (column.zone === 'tail' && column.t === 0) || (column.zone === 'front' && column.t === 1)
  return isCentre ? normal.setZ(0) : normal
}

function tileOf({ shape: { body }, build, cell: { column, next, low, high } }: { shape: VehicleShape; build: VehicleBuild; cell: Cell }): VehicleTile {
  const isNose = column.zone === 'front' || (column.zone === 'frontCorner' && column.t >= 0.5)
  if (isNose) return low >= body.bonnet && high <= body.screen.foot ? 'bonnet' : 'front'
  const isTail = column.zone === 'tail' || (column.zone === 'tailCorner' && next.zone === 'tailCorner' && next.t <= 0.5)
  if (isTail) return build.hasRearGlass ? 'rear' : 'rearBlind'
  const { from, to } = body.blind
  // the last column of the rear zone stands where the straight side begins
  const isStraight = next.zone === 'side' && (column.zone === 'side' || column.zone === 'sideRear')
  const isPanel = isStraight && (column.zone === 'sideRear' || column.t >= to - 0.001) && next.t <= Math.min(from, build.glazedTo) + 0.001
  return isPanel && low >= body.blind.low && high <= body.blind.high ? 'sideBlind' : 'side'
}

function projected({ tile, position: { x, y, z }, shape }: { tile: VehicleTile; position: Vector3; shape: VehicleShape }) {
  if (tile === 'side' || tile === 'sideBlind') return vehicleTileUv(tile, x, y)
  if (tile === 'top') return vehicleTileUv(tile, x, z)
  if (tile === 'bonnet') return vehicleTileUv(tile, x - shape.bonnetShift, z)
  return vehicleTileUv(tile, z, y)
}

/** Add a triangle, or only the part of it where cut is positive */
function addCut({ mesh, corners, cut }: { mesh: VehicleMesh; corners: Corner[]; cut?: (p: Vector3) => number }) {
  const [a, b, c] = corners
  const isEmpty = [[a, b], [b, c], [c, a]].some(([p, q]) => p.position.distanceToSquared(q.position) < 1e-9)
  if (isEmpty) return
  if (!cut) return mesh.triangle(a, b, c)
  const values = corners.map((corner) => cut(corner.position))
  const kept: Corner[] = []
  corners.forEach((corner, i) => {
    const next = (i + 1) % 3
    if (values[i] >= 0) kept.push(corner)
    if (values[i] >= 0 !== values[next] >= 0) kept.push(blend(corner, corners[next], values[i] / (values[i] - values[next])))
  })
  for (let i = 2; i < kept.length; i++) mesh.triangle(kept[0], kept[i - 1], kept[i])
}

function blend(a: Corner, b: Corner, t: number): Corner {
  return {
    position: a.position.clone().lerp(b.position, t),
    normal: a.normal.clone().lerp(b.normal, t).normalize(),
    uv: [a.uv[0] + (b.uv[0] - a.uv[0]) * t, a.uv[1] + (b.uv[1] - a.uv[1]) * t],
  }
}

/** Only the sides are cut; the wheels stay clear of the front and the tail */
function openingDistance({ body }: VehicleShape, { x, y }: Vector3) {
  const { front, rear, radius, arch } = body.wheel
  return Math.min(Math.hypot(x - front, y - radius), Math.hypot(x - rear, y - radius)) - arch
}

/** Dark floor that stops the view through the van, narrower between the wheels */
function addUnderside({ mesh, shape }: Context) {
  const { front, rear, arch } = shape.body.wheel
  const y = shape.body.rows[0][0]
  const [head, tail] = [shape.pointAt({ zone: 'front', t: 1 }, y).x, shape.pointAt({ zone: 'tail', t: 0 }, y).x]
  const stops = [tail, tail + 0.2, rear - arch, rear + arch, front - arch, front + arch, head - 0.35, head]
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = [stops[i - 1], stops[i]]
    const isWheel = i === 3 || i === 5
    const [wideA, wideB] = isWheel ? [0.52, 0.52] : [a, b].map((x) => shape.sideAt(x, y).z)
    mesh.plate([new Vector3(a, y, 0), new Vector3(b, y, 0), new Vector3(b, y, wideB), new Vector3(a, y, wideA)], 'black')
  }
}

/** Plate offset on vans with two rear doors: it sits on the left one */
const doorPlateShift = -0.4

function addPlates({ mesh, shape, build }: Context) {
  const { plates } = shape.body
  for (const isFront of [true, false]) {
    const y = isFront ? plates.front : plates.rear
    const sign = isFront ? 1 : -1
    const shift = isFront || build.hasRearGlass ? 0 : doorPlateShift
    const middle: Column = isFront ? { zone: 'front', t: 1 } : { zone: 'tail', t: 0 }
    const [low, high] = [-0.056, 0.056].map((up) => shape.pointAt(middle, y + up).x + sign * (shift === 0 ? 0.007 : 0.003))
    const normal = new Vector3(sign, (low - high) / 0.112, 0).normalize()
    const corner = (across: number, up: number): Corner => ({ position: new Vector3(up > 0 ? high : low, y + up, shift - across * sign), normal, uv: vehicleTileUv('plate', across, up) })
    const [a, b, c, d] = [corner(-0.26, -0.056), corner(0.26, -0.056), corner(0.26, 0.056), corner(-0.26, 0.056)]
    mesh.single(a, b, c)
    mesh.single(a, c, d)
  }
}

/** Upright mirror housings on a short arm at the front corner of the door window */
function addMirrors({ context: { mesh, shape }, isDetailed }: { context: Context; isDetailed: boolean }) {
  const { kind, panes, mirror } = shape.body
  if (kind === 'car') return addCarMirrors({ mesh, shape, isDetailed })
  const [x, y] = panes.door[0]
  const foot = shape.sideAt(x - 0.09, y)
  const middle = new Vector3(foot.x + 0.02, y + mirror.height / 2 - 0.01, foot.z + 0.045 + mirror.width / 2)
  const size = new Vector3(mirror.depth, mirror.height, mirror.width)
  addBox({ mesh, middle, size, bevel: isDetailed ? 0.032 : 0.02, swatch: 'plastic', narrowing: 0.8 })
  addBox({ mesh, middle: new Vector3(foot.x + 0.01, y + 0.03, foot.z + 0.035), size: new Vector3(0.06, 0.04, 0.13), bevel: 0.01, swatch: 'plastic', narrowing: 1 })
  const back = middle.x - mirror.depth / 2 - 0.002
  const [h, w] = [mirror.height / 2 - 0.026, mirror.width / 2 - 0.022]
  mesh.plate([[-h, -w], [-h, w], [h, w], [h, -w]].map(([up, aside]) => new Vector3(back, middle.y + up, middle.z + aside)), 'mirror')
}

/** Painted housings on a black foot at the corner of the door window */
function addCarMirrors({ mesh, shape, isDetailed }: { mesh: VehicleMesh; shape: VehicleShape; isDetailed: boolean }) {
  const { panes, mirror } = shape.body
  const [x, y] = panes.door[0]
  const foot = shape.sideAt(x - 0.13, y)
  const middle = new Vector3(foot.x, y + mirror.height / 2 + 0.022, foot.z + 0.05 + mirror.width / 2)
  addBox({ mesh, middle, size: new Vector3(mirror.depth, mirror.height, mirror.width), bevel: isDetailed ? 0.042 : 0.03, swatch: 'paint', narrowing: 0.72 })
  addBox({ mesh, middle: new Vector3(foot.x + 0.005, y + 0.02, foot.z + 0.06), size: new Vector3(0.075, 0.03, 0.17), bevel: 0.012, swatch: 'black', narrowing: 0.8 })
  const back = middle.x - mirror.depth / 2 - 0.002
  const [h, w] = [mirror.height / 2 - 0.03, mirror.width / 2 - 0.03]
  mesh.plate([[-h, -w], [-h, w], [h, w], [h, -w]].map(([up, aside]) => new Vector3(back, middle.y + up, middle.z + aside)), 'mirror')
}

/** Door handles, sliding rail, hinges, wipers and mudflaps */
function addFittings({ mesh, shape, build }: Context) {
  const { body } = shape
  const { doors, wheel, rail, screen, lamps } = body
  const waist = body.blind.low
  if (body.kind === 'car') {
    addWipers({ mesh, shape })
    if (body.hasRoofRails) addRoofRails({ mesh, shape })
    return addCarHandles({ mesh, shape })
  }
  for (const x of [doors[1] + 0.13, doors[1] - 0.14]) {
    const side = shape.sideAt(x, waist - 0.17)
    addBox({ mesh, middle: side.setZ(side.z + 0.018), size: new Vector3(0.17, 0.03, 0.022), bevel: 0.008, swatch: 'plastic', narrowing: 1 })
  }
  if (rail > 0) addSlidingRail({ mesh, shape })
  if (!build.hasRearGlass) {
    for (const y of [body.bumper.rear + 0.15, lamps.rear.high + 0.09, screen.top - 0.14]) {
      const p = shape.pointAt({ zone: 'tailCorner', t: 0.45 }, y)
      addBox({ mesh, middle: p, size: new Vector3(0.035, 0.075, 0.035), bevel: 0.008, swatch: 'plastic', narrowing: 1 })
    }
  }
  // bar over the rear number plate; doors in pairs have none
  if (build.hasRearGlass) addPlateBar({ mesh, shape })
  addFlap({ mesh, x: wheel.rear - wheel.arch - 0.03, z: shape.sideAt(wheel.rear - wheel.arch, lamps.front.low).z, top: body.rows[1][0] + 0.03 })
  addWipers({ mesh, shape })
}

function addSlidingRail({ mesh, shape }: { mesh: VehicleMesh; shape: VehicleShape }) {
  const { doors, rail, blind } = shape.body
  const railEnds = [doors[2] - 0.02, blind.to + 0.06].map((x) => shape.sideAt(x, rail))
  addBox({ mesh, middle: railEnds[0].clone().add(railEnds[1]).multiplyScalar(0.5), size: new Vector3(railEnds[0].x - railEnds[1].x, 0.012, 0.012), bevel: 0.003, swatch: 'black', narrowing: 1 })
}

function addCarHandles({ mesh, shape }: { mesh: VehicleMesh; shape: VehicleShape }) {
  const { doors, blind } = shape.body
  for (const x of [doors[1] + 0.13, doors[2] + 0.13]) {
    const side = shape.sideAt(x, blind.low - 0.115)
    addBox({ mesh, middle: side.setZ(side.z + 0.016), size: new Vector3(0.19, 0.026, 0.022), bevel: 0.009, swatch: 'paint', narrowing: 1 })
  }
}

/** Two straight bars above the roof edge, each on two feet */
function addRoofRails({ mesh, shape }: { mesh: VehicleMesh; shape: VehicleShape }) {
  const { rows, side, panes } = shape.body
  const top = rows[rows.length - 1][0]
  const z = side[side.length - 1][1] + 0.005
  const [head, tail] = [panes.door[3][0] - 0.22, panes.rear[2][0] - 0.02]
  addBox({ mesh, middle: new Vector3((head + tail) / 2, top + 0.045, z), size: new Vector3(head - tail, 0.022, 0.03), bevel: 0.008, swatch: 'plastic', narrowing: 1 })
  for (const x of [head - 0.05, tail + 0.05]) addBox({ mesh, middle: new Vector3(x, top + 0.015, z), size: new Vector3(0.1, 0.06, 0.026), bevel: 0.008, swatch: 'plastic', narrowing: 0.8 })
}

function addPlateBar({ mesh, shape }: { mesh: VehicleMesh; shape: VehicleShape }) {
  const bar = shape.pointAt({ zone: 'tail', t: 0 }, shape.body.plates.rear + 0.095)
  addBox({ mesh, middle: new Vector3(bar.x - 0.008, bar.y, 0.15), size: new Vector3(0.03, 0.03, 0.3), bevel: 0.006, swatch: 'plastic', narrowing: 1 })
}

function addFlap({ mesh, x, z, top }: { mesh: VehicleMesh; x: number; z: number; top: number }) {
  addBox({ mesh, middle: new Vector3(x, top - 0.07, z - 0.13), size: new Vector3(0.012, 0.16, 0.2), bevel: 0.004, swatch: 'rubber', narrowing: 1 })
}

/** Both wipers rest near the lower edge of the windscreen and point the same way, so they are not mirrored */
function addWipers({ mesh, shape }: { mesh: VehicleMesh; shape: VehicleShape }) {
  const { foot } = shape.body.screen
  for (const [from, to] of [[-0.62, 0.02], [0.02, 0.62]]) {
    const points = spread(0, 1, 4).map((t) => screenPoint({ shape, y: foot + 0.02 + t * 0.05, z: from + (to - from) * t }))
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]]
      const normal = new Vector3(0.68, 0.73, 0)
      const rise = new Vector3(-0.73, 0.68, 0).multiplyScalar(0.011)
      const lift = normal.clone().multiplyScalar(0.022)
      const [p, q, r, s] = [a.clone().sub(rise), a.clone().add(rise), b.clone().add(rise), b.clone().sub(rise)].map((position) => swatchCorner({ position: position.add(lift), normal, swatch: 'black' }))
      mesh.single(p, q, r)
      mesh.single(p, r, s)
    }
  }
}

function screenPoint({ shape, y, z }: { shape: VehicleShape; y: number; z: number }) {
  const edge = shape.pointAt({ zone: 'front', t: 0 }, y).z
  const p = shape.pointAt({ zone: 'front', t: Math.max(1 - Math.abs(z) / edge, 0) }, y)
  return p.setZ(z)
}

/** Box with bevelled edges and smooth shading over the bevels; narrowing shrinks its front face */
function addBox({ mesh, middle, size, bevel, swatch, narrowing }: { mesh: VehicleMesh; middle: Vector3; size: Vector3; bevel: number; swatch: VehicleSwatch; narrowing: number }) {
  const half = size.clone().multiplyScalar(0.5)
  const point = (signs: Vector3, axis: number): Corner => {
    // the face corner of one axis keeps the full reach there and gives way by the bevel elsewhere
    const reach = [0, 1, 2].map((i) => signs.getComponent(i) * (half.getComponent(i) - (i === axis ? 0 : bevel)))
    const taper = reach[0] > 0 ? narrowing : 1
    const normal = new Vector3().setComponent(axis, signs.getComponent(axis))
    return swatchCorner({ position: new Vector3(reach[0], reach[1] * taper, reach[2] * taper).add(middle), normal, swatch })
  }
  for (const axis of [0, 1, 2]) {
    const [j, k] = [(axis + 1) % 3, (axis + 2) % 3]
    for (const side of [1, -1]) {
      const at = (a: number, b: number) => new Vector3().setComponent(axis, side).setComponent(j, a).setComponent(k, b)
      addFace(mesh, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)].map((signs) => point(signs, axis)))
      // bevel to the next axis
      for (const other of [1, -1]) {
        const edge = (c: number) => new Vector3().setComponent(axis, side).setComponent(j, other).setComponent(k, c)
        addFace(mesh, [point(edge(-1), axis), point(edge(-1), j), point(edge(1), j), point(edge(1), axis)])
      }
    }
  }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) addFace(mesh, [0, 1, 2].map((axis) => point(new Vector3(x, y, z), axis)))
}

/** Convex face, turned so that it looks the way its normals point */
function addFace(mesh: VehicleMesh, corners: Corner[]) {
  const [a, b, c] = corners.map(({ position }) => position)
  const outwards = corners.reduce((sum, { normal }) => sum.add(normal), new Vector3())
  const isTurned = b.clone().sub(a).cross(c.clone().sub(a)).dot(outwards) < 0
  const ordered = isTurned ? corners.toReversed() : corners
  for (let i = 2; i < ordered.length; i++) mesh.triangle(ordered[0], ordered[i - 1], ordered[i])
}

function spread(from: number, to: number, count: number) {
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count)
}
