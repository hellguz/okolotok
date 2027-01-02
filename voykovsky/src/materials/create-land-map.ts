import { CanvasTexture, SRGBColorSpace } from 'three/webgpu'
import type { Beyond } from '../world/area'

const pixels = 512
/** Metres from the middle to the edge of the picture; beyond it the usual grass goes on */
const reach = 1400

export interface LandMap { texture: CanvasTexture; reach: number }

/** Draws fields, woods and yards beyond the mapped area onto one small picture, see-through where nothing is known; undefined for places without them */
export function createLandMap(land: Beyond['land']): LandMap | undefined {
  if (!land || land.length === 0) return undefined
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = pixels
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The browser gives no canvas for the land')
  const scale = pixels / (2 * reach)
  context.setTransform(scale, 0, 0, scale, pixels / 2, pixels / 2)
  for (const { colour, points } of land) {
    context.fillStyle = colour
    context.beginPath()
    for (const [x, z] of points) context.lineTo(x, z)
    context.fill()
  }
  // nothing may run on from the rim of the picture to the horizon
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.globalCompositeOperation = 'destination-in'
  context.fillRect(2, 2, pixels - 4, pixels - 4)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.flipY = false
  // edges stay free of dark rims
  texture.premultiplyAlpha = true
  return { texture, reach }
}
