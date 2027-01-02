import type { Node, StorageBufferNode } from 'three/webgpu'
import { cos, dFdx, dFdy, float, floor, fract, hash, If, int, luminance, max, min, mix, positionWorld, select, sin, smoothstep, step, storage, texture, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { LawnPatches } from './create-lawn-colour'
import { groundNoise } from './ground-noise'
import type { GroundNoise } from './read-ground-noise'
import type { GroundArrays } from './load-ground-arrays'
import { pavingPatternLayout, type PavingPattern } from './load-paving-pattern'
import { mipBias } from './mip-bias'

/** Joint between two pavings: its width, and what is left of the light in it and in the joints between slabs */
const border = { width: 0.014, light: 0.42 }
/** Share of its length by which the end of a slab is moved at most */
const ragged = 0.22
/** Slope of a slab that has settled, and how much of the relief of the asphalt scan its face has */
const settled = { tilt: 0.012, grain: 0.35 }
/** The dice of three only know numbers above 0, so rows are counted from far outside */
const outside = 2000
/** Dirt of a laying whose dirt is 1: light that stains and the rim beside joints take away, share of that rim left in dry weather, metres that it reaches, and what is left of red, green and blue under it */
const dirt = { stains: 0.22, joints: 0.42, dry: 0.4, reach: 0.028, tint: [1, 0.985, 0.95] }
/** Flat spots of chewing gum and lichen: metres between two at least, most radius, and share of the light they take */
const gum = { apart: 0.31, radius: 0.017, dark: 0.3 }
/** Further away than any joint */
const none = 100

type Table = StorageBufferNode<'vec4'>

interface Slopes { right: Node<'vec2'>; down: Node<'vec2'> }

/** Paving of a place that says which slabs and setts lie where: straight borders at any distance, rows in the direction of each street and one read of the scans for each pixel. Same results as samplePlacePaving */
export function samplePavingPattern({ arrays, pattern, patches, damp, halfX, halfZ, noise = groundNoise }: { arrays: GroundArrays; pattern: PavingPattern; patches: LawnPatches; damp: Node<'float'>; halfX: number; halfZ: number; noise?: GroundNoise }) {
  const p = positionWorld.xz
  // asked for once, as each storage() would take one more of the few places for buffers
  const table = storage(pattern.table, 'vec4').toReadOnly()
  const slopes = { right: dFdx(p).toVar(), down: dFdy(p).toVar() }
  const { own, other, seam, share } = findLaying({ table, pattern, p, slopes, halfX, halfZ })
  const [look, laid, size, more] = [0, 1, 2, 3].map((part) => readLaying({ table, laying: own, part }).toVar())
  const tone = mix(look.rgb, readLaying({ table, laying: other, part: 0 }).rgb, share)
  const [colour, relief] = [tone.toVar(), vec3(0, 1, 0).toVar()]
  const [rough, height] = [float(0.9).toVar(), float(0.6).toVar()]
  if (config.groundCost.hidesScans) return { colour, relief, rough, height }

  const [at, right, down] = [p, slopes.right, slopes.down].map((v) => turnInto({ v, laid }).toVar())
  const sharper = mipBias.exp2().mul(laid.w)
  const read = { st: at.mul(laid.w), dx: right.mul(sharper), dy: down.mul(sharper), layer: int(laid.z.add(0.5)) }
  const packed = texture(arrays.relief, read.st).depth(read.layer).grad(read.dx, read.dy).toVar()
  const scan = texture(arrays.colour, read.st).depth(read.layer).grad(read.dx, read.dy)
  // the array holds only brightness where it has peaks, see loadGroundArrays
  const light = arrays.peaks.length > 0 ? scan.r : luminance(scan.rgb)
  colour.mulAssign(mix(1, light.mul(more.x), look.w))
  const tilt = packed.rg.mul(2).sub(1).toVar()
  rough.assign(packed.b)
  height.assign(packed.a)
  const pixel = right.abs().add(down.abs()).toVar()
  // the scan frays the edges of the stains, so that they do not look sprayed on
  const worn = findStains({ p, medium: patches.medium, pixel, noise }).add(packed.a.sub(0.5).mul(0.9)).toVar()
  const jointDamp = float(0).toVar()
  If(size.x.greaterThan(0), () => {
    const slab = findSlab({ at, size, pixel })
    colour.mulAssign(slab.tone.mul(mix(1, border.light, slab.seam)))
    tilt.assign(tilt.mul(settled.grain).add(slab.tilt))
    rough.assign(packed.b.mul(0.4).add(0.5))
    height.assign(packed.a.mul(0.2).add(0.55).mul(slab.seam.oneMinus()))
    jointDamp.assign(slab.beside.mul(smoothstep(-0.3, 0.5, worn)).mul(mix(dirt.dry, 1, damp)))
  })
  const dirty = smoothstep(-0.2, 0.75, worn).mul(dirt.stains).add(jointDamp.mul(dirt.joints)).mul(more.y).toVar()
  colour.mulAssign(mix(vec3(1), vec3(...dirt.tint), dirty.mul(2).min(1)).mul(dirty.oneMinus()))
  If(more.z.greaterThan(0), () => {
    colour.mulAssign(findGum({ at: p, pixel, share: more.z }).mul(gum.dark).oneMinus())
  })
  colour.mulAssign(mix(1, border.light, seam))
  height.mulAssign(seam.oneMinus())
  const up = tilt.dot(tilt).oneMinus().max(0).sqrt()
  relief.assign(vec3(tilt.x.mul(laid.x).sub(tilt.y.mul(laid.y)), up, tilt.x.mul(laid.y).add(tilt.y.mul(laid.x))))
  return { colour, relief, rough, height }
}

/** Number of the laying at a place and of the one across the nearest border, the joint between them, and how much of the pixel lies beyond it */
function findLaying({ table, pattern, p, slopes, halfX, halfZ }: { table: Table; pattern: PavingPattern; p: Node<'vec2'>; slopes: Slopes; halfX: number; halfZ: number }) {
  const { cell, firstCell, columns, rows, firstRecord } = pattern
  const at = p.add(vec2(halfX, halfZ)).div(cell).floor().clamp(vec2(0), vec2(columns - 1, rows - 1)).toVar()
  const number = int(at.y).mul(columns).add(int(at.x)).toVar()
  const isAsked = vec4(0, 1, 2, 3).sub(float(number.mod(4))).abs().oneMinus().max(0)
  const record = int(table.element(number.div(4).add(firstCell)).dot(isAsked).add(0.5)).mul(pavingPatternLayout.recordParts).add(firstRecord).toVar()
  const lines = table.element(record).toVar()
  const corners = table.element(record.add(1)).toVar()
  const first = measureLine({ line: lines.xy, p, slopes })
  const second = measureLine({ line: lines.zw, p, slopes })
  const [isPastFirst, isPastSecond] = [first.away.greaterThan(0), second.away.greaterThan(0)]
  const [row, nextRow] = [select(isPastSecond, corners.zw, corners.xy).toVar(), select(isPastSecond, corners.xy, corners.zw).toVar()]
  const own = select(isPastFirst, row.y, row.x).toVar()
  const [acrossFirst, acrossSecond] = [select(isPastFirst, row.x, row.y).toVar(), select(isPastFirst, nextRow.y, nextRow.x).toVar()]
  // a line only counts where different pavings meet at it
  const toFirst = select(acrossFirst.equal(own), float(none), first.away.abs()).toVar()
  const toSecond = select(acrossSecond.equal(own), float(none), second.away.abs()).toVar()
  const isFirst = toFirst.lessThanEqual(toSecond)
  const [away, pixel] = [min(toFirst, toSecond).toVar(), select(isFirst, first.pixel, second.pixel).toVar()]
  return { own, other: select(isFirst, acrossFirst, acrossSecond), seam: coverJoint({ away, pixel, width: float(border.width) }).toVar(), share: float(0.5).sub(away.div(pixel)).clamp() }
}

/** Metres from a line, more than 0 on its far side, and how wide a pixel is across it */
function measureLine({ line, p, slopes }: { line: Node<'vec2'>; p: Node<'vec2'>; slopes: Slopes }) {
  const normal = vec2(cos(line.x), sin(line.x)).toVar()
  return { away: p.dot(normal).sub(line.y).toVar(), pixel: slopes.right.dot(normal).abs().add(slopes.down.dot(normal).abs()).max(1e-4).toVar() }
}

/** Share of a pixel that a joint covers; from far away it only tints */
function coverJoint({ away, pixel, width }: { away: Node<'float'>; pixel: Node<'float'>; width: Node<'float'> }) {
  return width.mul(0.5).sub(away).div(pixel).add(0.5).clamp().mul(width.div(pixel).min(1))
}

/** Rows of slabs of uneven length: tone and slope of the slab at a place, and the joint around it */
function findSlab({ at, size, pixel }: { at: Node<'vec2'>; size: Node<'vec4'>; pixel: Node<'vec2'> }) {
  const [depth, length, width, variety] = [size.x, size.y, size.z, size.w]
  const place = at.add(outside).toVar()
  const across = place.y.div(depth).toVar()
  const row = floor(across).toVar()
  const inRow = fract(across).toVar()
  const along = place.x.div(length).add(hash(row).mul(7)).toVar()
  const column = floor(along).toVar()
  const seed = row.mul(613).add(column).toVar()
  const start = column.add(hash(seed).sub(0.5).mul(ragged * 2)).toVar()
  const end = column.add(1).add(hash(seed.add(1)).sub(0.5).mul(ragged * 2)).toVar()
  const slab = seed.add(step(end, along)).sub(step(along, start)).add(7e6).toVar()
  const wide = pixel.max(1e-4).toVar()
  const seams = [
    { away: min(inRow, inRow.oneMinus()).mul(depth), pixel: wide.y },
    { away: min(along.sub(start).abs(), along.sub(end).abs()).mul(length), pixel: wide.x },
  ].map((one) => coverJoint({ ...one, width }))
  // slabs smaller than a pixel would flicker
  const near = float(1.5).sub(max(wide.x, wide.y).div(depth)).clamp()
  const uneven = hash(slab).mul(2).sub(1).mul(variety).mul(near)
  const tilt = vec2(hash(slab.add(3e6)), hash(slab.add(5e6))).sub(0.5).mul(settled.tilt * 2).mul(near)
  const toSeam = min(min(inRow, inRow.oneMinus()).mul(depth), min(along.sub(start).abs(), along.sub(end).abs()).mul(length))
  const beside = smoothstep(dirt.reach, 0, toSeam).mul(near)
  return { tone: uneven.add(1), tilt, beside, seam: max(seams[0], seams[1]).toVar() }
}

/** Clouds of dirt of a metre or two, about -1 to 1, that end before they are smaller than a pixel */
function findStains({ p, medium, pixel, noise }: { p: Node<'vec2'>; medium: Node<'float'>; pixel: Node<'vec2'>; noise: GroundNoise }) {
  const near = float(1.4).sub(max(pixel.x, pixel.y).div(0.35)).clamp()
  return medium.mul(0.75).add(noise(p.mul(1.35).add(31), 1.35).mul(0.75).mul(near))
}

/** Share of a pixel under a spot of gum: at most one in each square of a grid, in as many of them as share says */
function findGum({ at, pixel, share }: { at: Node<'vec2'>; pixel: Node<'vec2'>; share: Node<'float'> }) {
  const place = at.add(outside).div(gum.apart).toVar()
  const square = floor(place).toVar()
  const seed = square.y.mul(9973).add(square.x).toVar()
  const radius = hash(seed.add(4e6)).mul(0.6).add(0.4).mul(gum.radius).toVar()
  const middle = vec2(hash(seed.add(1e6)), hash(seed.add(2e6))).mul(0.8).add(0.1)
  const wide = max(pixel.x, pixel.y).max(1e-4).toVar()
  const cover = radius.sub(fract(place).sub(middle).length().mul(gum.apart)).div(wide).add(0.5).clamp()
  return cover.mul(step(hash(seed), share)).mul(float(2).sub(wide.div(radius)).clamp())
}

/** From metres on the map to metres along and across the rows */
function turnInto({ v, laid }: { v: Node<'vec2'>; laid: Node<'vec4'> }) {
  return vec2(v.x.mul(laid.x).add(v.y.mul(laid.y)), v.y.mul(laid.x).sub(v.x.mul(laid.y)))
}

function readLaying({ table, laying, part }: { table: Table; laying: Node<'float'>; part: number }) {
  return table.element(int(laying.add(0.5)).mul(pavingPatternLayout.layingParts).add(part))
}
