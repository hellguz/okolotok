import parts from 'place-parts'
import { MathUtils } from 'three/webgpu'
import { config } from '../config'
import { decodeMap, type MapPixels } from '../storage/decode-map'
import { scatter } from './scatter'
import type { Area, Point2 } from './area'
import { floorHeight } from './floor-height'
import { groundHeight } from './ground-height'
import { isInside } from './is-inside'

/** Metres between the places along a kerb that are tried */
const pace = 6
/** Pixels across the part of the surface mask that is read around a mast */
const patchSize = 6
/** Metres that a mast stands behind its kerb, and that it keeps from walls, trunks and the edge of the area */
const [behindKerb, fromWalls, fromTrunks, fromEdge] = [1.1, 4.5, 1.2, 10]
/** Half the side of the patch around a mast that must be lawn or soil, in metres, and the share of paving at which it no longer is */
const [clearance, mostPaving] = [0.6, 0.25]
/** Metres that stay open in front of a door, and to each side of its middle */
const [doorReach, doorSide] = [7, 1.5]

/** Places that were built from photos, lamps included, so none is guessed there */
const surveyed = parts.surveyedYards ?? []

/** Reds and greens of a small part of the surface mask, as four numbers per pixel of a square patch; left, top, width and height are in pixels of the mask */
type ReadPatch = (part: Part) => Uint8ClampedArray
interface Part { left: number; top: number; width: number; height: number }

/** Guessed masts behind kerbs that the map leaves without any lamp nearby; joined to the mapped ones, light, halo and mast all follow. file is the surface mask */
export async function findYardLamps({ area, file }: { area: Area; file: Blob }) {
  const { yardGap } = config.lamps
  const found: Area['lamps'] = []
  if (yardGap <= 0) return found
  const { read, width, height } = await openMask(file)
  for (const curb of area.curbs) {
    for (const { x, z, angle } of findPlaces(curb)) {
      if ([area.lamps, found].some((lamps) => lamps.some((lamp) => Math.hypot(lamp[0] - x, lamp[1] - z) < yardGap))) continue
      if (isFree({ area, x, z }) && isUnpaved({ read, area, width, height, x, z })) found.push([x, z, angle, scatter(x, z) < 0.8 ? 'slim' : 'bent', 0])
    }
  }
  return found
}

/** Spots behind a kerb with the angle towards the road, which lies on its right-hand side */
function findPlaces(curb: Point2[]) {
  return curb.slice(1).flatMap((b, i) => {
    const a = curb[i]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length === 0) return []
    const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    return Array.from({ length: Math.ceil(length / pace) }, (_, k) => ({ x: a[0] + dx * k * pace + dz * behindKerb, z: a[1] + dz * k * pace - dx * behindKerb, angle: Math.atan2(-dz, dx) }))
  })
}

/** The mask unpacked without a canvas, which would wait seconds for the graphics chip at the start; otherwise small parts of it are drawn, which needs less memory than all of it */
async function openMask(file: Blob): Promise<{ read: ReadPatch; width: number; height: number }> {
  const pixels = await file.arrayBuffer().then(decodeMap).catch(() => undefined)
  if (pixels) return { read: (part) => mixPatch({ pixels, part }), width: pixels.width, height: pixels.height }
  const image = await createImageBitmap(file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const context = new OffscreenCanvas(patchSize, patchSize).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('The surface mask cannot be read')
  return { read: (part) => drawPatch({ context, image, part }), width: image.width, height: image.height }
}

function drawPatch({ context, image, part: { left, top, width, height } }: { context: OffscreenCanvasRenderingContext2D; image: ImageBitmap; part: Part }) {
  context.drawImage(image, left, top, width, height, 0, 0, patchSize, patchSize)
  return context.getImageData(0, 0, patchSize, patchSize).data
}

/** Mixes the four nearest pixels, as a canvas does when it enlarges */
function mixPatch({ pixels: { data, stride, red, width, height }, part }: { pixels: MapPixels; part: Part }) {
  const patch = new Uint8ClampedArray(patchSize * patchSize * 4)
  for (let i = 0; i < patchSize * patchSize; i++) {
    const x = MathUtils.clamp(part.left + (((i % patchSize) + 0.5) / patchSize) * part.width - 0.5, 0, width - 1)
    const y = MathUtils.clamp(part.top + ((Math.floor(i / patchSize) + 0.5) / patchSize) * part.height - 0.5, 0, height - 1)
    const [column, row] = [Math.min(Math.floor(x), width - 2), Math.min(Math.floor(y), height - 2)]
    const at = row * stride + column * 4
    for (const [to, channel] of [[0, red], [1, 1]]) {
      const upper = MathUtils.lerp(data[at + channel], data[at + channel + 4], x - column)
      const lower = MathUtils.lerp(data[at + channel + stride], data[at + channel + stride + 4], x - column)
      patch[i * 4 + to] = MathUtils.lerp(upper, lower, y - row)
    }
  }
  return patch
}

/** Paths, landings, car parks and roads are red or green in the mask */
function isUnpaved({ read, area, width, height, x, z }: { read: ReadPatch; area: Area; width: number; height: number; x: number; z: number }) {
  const [perX, perZ] = [width / (area.halfX * 2), height / (area.halfZ * 2)]
  const patch = read({ left: (x + area.halfX - clearance) * perX, top: (z + area.halfZ - clearance) * perZ, width: clearance * 2 * perX, height: clearance * 2 * perZ })
  return patch.every((value, i) => i % 4 > 1 || value < mostPaving * 255)
}

function isFree({ area, x, z }: { area: Area; x: number; z: number }) {
  if (Math.abs(x) > area.halfX - fromEdge || Math.abs(z) > area.halfZ - fromEdge) return false
  if (surveyed.some((outline) => isInside([x, z], outline))) return false
  // neither on nor under a bridge
  if (floorHeight({ area, x, z }) - groundHeight({ area, x, z }) > 0.5) return false
  if (area.trees.some((tree) => Math.hypot(tree[1] - x, tree[2] - z) < fromTrunks)) return false
  if (isBeforeDoor({ area, x, z })) return false
  if (area.street.solids.some((outline) => isInside([x, z], outline))) return false
  return area.buildings.every(({ rings }) => rings.every(({ points }) => !isInside([x, z], points) && points.every((a, i) => distanceToLine({ x, z, a, b: points[(i + 1) % points.length] }) > fromWalls)))
}

/** The way from a mapped door to the road */
function isBeforeDoor({ area, x, z }: { area: Area; x: number; z: number }) {
  return area.buildings.some(({ rings, doors }) => doors.some(({ ring, edge, at }) => {
    const { points } = rings[ring]
    const [a, b] = [points[edge], points[(edge + 1) % points.length]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    return Math.abs((x - a[0]) * dx + (z - a[1]) * dz - at) < doorSide && Math.abs((x - a[0]) * dz - (z - a[1]) * dx) < doorReach
  }))
}

function distanceToLine({ x, z, a, b }: { x: number; z: number; a: Point2; b: Point2 }) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  const along = Math.min(Math.max(((x - a[0]) * dx + (z - a[1]) * dz) / Math.max(dx * dx + dz * dz, 1e-6), 0), 1)
  return Math.hypot(x - a[0] - dx * along, z - a[1] - dz * along)
}
