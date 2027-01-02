import { MathUtils, type Texture } from 'three/webgpu'
import { findPicture } from '../storage/find-picture'
import { findUnevenness } from './find-unevenness'
import type { WeatherStores } from './weather-stores'

/** Metres of snow on the kinds of ground */
export type GroundDepths = Pick<WeatherStores['depths'], 'openGround' | 'drivenRoad' | 'troddenPath' | 'clearedPath'>

/** Metres across the pieces in which the pictures are read, and how many are kept */
const tileSize = 32
const mostTiles = 60
/** Share of trodden snow that wheels leave in yards, and the most metres of it */
const yard = { share: 0.35, most: 0.16 }
/** Share of the snow on yard paths that is trodden down or shovelled aside */
const yardPath = 0.45

/** Metres to the places around one that are read as well */
const slump = 0.3
/** Metres from the edge of the pictures to the last place that is read */
const rim = 0.2
const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]]

interface Pictures { surfaces: Texture; kinds: Texture; halfX: number; halfZ: number }

interface Tile { surfaces: ImageData; kinds: ImageData }

/** Tells from the pictures of the ground how deep snow lies at a place on it, beside houses, cars and banks */
export class GroundSnow {
  private pictures: Pictures
  private tiles = new Map<string, Tile>()
  private context: OffscreenCanvasRenderingContext2D

  constructor(pictures: Pictures) {
    this.pictures = pictures
    const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('No canvas to read the pictures of the ground')
    this.context = context
  }

  /** Metres of snow */
  depthAt({ x, z, depths }: { x: number; z: number; depths: GroundDepths }) {
    const { asphalt, paving, busy } = this.readAround({ x, z })
    const lawn = depths.openGround * MathUtils.clamp(findUnevenness({ x: x * 0.6, z: z * 0.6 }) * 0.45 + 0.6, 0.75, 1.25)
    // deep snow beside a path slips onto it, which makes it narrower
    const low = 0.4 + Math.min(depths.openGround, 0.6) * 0.45
    const [hard, soft] = [MathUtils.smoothstep(asphalt, low, low + 0.2), MathUtils.smoothstep(paving, low, low + 0.2)]
    const isStreet = MathUtils.smoothstep(busy, 0.35, 0.8)
    const road = MathUtils.lerp(Math.min(depths.troddenPath * yard.share, yard.most), depths.drivenRoad, isStreet)
    const path = MathUtils.lerp(depths.troddenPath * yardPath, depths.clearedPath, isStreet)
    return MathUtils.lerp(MathUtils.lerp(lawn, path, soft), road, hard)
  }

  /** Mean of four places, because snow slumps over narrow strips and edges */
  private readAround({ x, z }: { x: number; z: number }) {
    const found = { asphalt: 0, paving: 0, busy: 0 }
    for (const [i, j] of corners) {
      const { asphalt, paving, busy } = this.read({ x: x + i * slump, z: z + j * slump })
      found.asphalt += asphalt / corners.length
      found.paving += paving / corners.length
      found.busy += busy / corners.length
    }
    return found
  }

  /** Shares of asphalt and paving, and 0 in yards, about 1 on streets, 2 on the avenue */
  private read({ x, z }: { x: number; z: number }) {
    // beyond the edge the ground goes on as it is there, or a bank of snow would lie across every road that leaves the area
    const [halfX, halfZ] = [this.pictures.halfX - rim, this.pictures.halfZ - rim]
    const [inX, inZ] = [MathUtils.clamp(x, -halfX, halfX), MathUtils.clamp(z, -halfZ, halfZ)]
    const [column, row] = [Math.floor(inX / tileSize), Math.floor(inZ / tileSize)]
    const { surfaces, kinds } = this.findTile({ column, row })
    const [u, v] = [inX / tileSize - column, inZ / tileSize - row]
    return { asphalt: readValue({ picture: surfaces, u, v, channel: 0 }), paving: readValue({ picture: surfaces, u, v, channel: 1 }), busy: readValue({ picture: kinds, u, v, channel: 0 }) * 2 }
  }

  private findTile({ column, row }: { column: number; row: number }) {
    const key = `${column},${row}`
    const known = this.tiles.get(key)
    if (known) return known
    if (this.tiles.size >= mostTiles) this.tiles.clear()
    const { surfaces, kinds } = this.pictures
    const tile = { surfaces: this.cut({ picture: surfaces, column, row }), kinds: this.cut({ picture: kinds, column, row }) }
    this.tiles.set(key, tile)
    return tile
  }

  private cut({ picture, column, row }: { picture: Texture; column: number; row: number }) {
    const { halfX, halfZ } = this.pictures
    const image = findPicture(picture)
    const [wide, high] = [(image.width / (halfX * 2)) * tileSize, (image.height / (halfZ * 2)) * tileSize]
    const [width, height] = [Math.ceil(wide), Math.ceil(high)]
    const { context } = this
    Object.assign(context.canvas, { width, height })
    context.drawImage(image, (column + halfX / tileSize) * wide, (row + halfZ / tileSize) * high, wide, high, 0, 0, width, height)
    return context.getImageData(0, 0, width, height)
  }
}

/** 0-1, between the four pixels around a place */
function readValue({ picture: { data, width, height }, u, v, channel }: { picture: ImageData; u: number; v: number; channel: number }) {
  const [x, y] = [MathUtils.clamp(u * width - 0.5, 0, width - 1.001), MathUtils.clamp(v * height - 0.5, 0, height - 1.001)]
  const [column, row] = [Math.floor(x), Math.floor(y)]
  const [a, b] = [x - column, y - row]
  const at = (row * width + column) * 4 + channel
  const below = at + width * 4
  return ((data[at] * (1 - a) + data[at + 4] * a) * (1 - b) + (data[below] * (1 - a) + data[below + 4] * a) * b) / 255
}
