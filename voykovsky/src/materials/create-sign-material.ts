import { CanvasTexture, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu'
import { luminance, texture, vertexColor } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { laterPictures } from '../textures/later-pictures'
import { placeSignLabels, signColumns as columns } from './place-sign-labels'
import { mipBias } from './mip-bias'

const cell = [448, 64]
/** Radiance of white letters with the light on */
const signLight = 0.16
const fascias = ['#26352c', '#54201d', '#1f2b3d', '#e4e0d6', '#3a3431', '#5a4a2a']
/** Letters are nearly white except on light boards */
const inks = new Map([['#e4e0d6', '#7c1f1f'], ['#f2f3f1', '#16171f']])

/** Shop signs and address plates drawn into one shared texture; uv holds u0, v0, u1, v1 per label, fixed gives the background of some labels, or none for separate letters; letters are texts that fill their cell, found under their letterKey */
export function createSignMaterial({ labels, letters = [], fixed, environment }: { labels: string[]; letters?: string[]; fixed: Map<string, string>; environment: Environment }) {
  const { filling, names, rows, places } = placeSignLabels({ labels, letters })
  const canvas = document.createElement('canvas')
  canvas.width = columns * cell[0]
  canvas.height = rows * cell[1]
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas for the shop signs')
  names.forEach((name, i) => {
    const [x, y] = [(i % columns) * cell[0], Math.floor(i / columns) * cell[1]]
    const text = filling.get(name)
    if (text) drawLetters({ context, text, x, y })
    else drawLabel({ context, name, x, y, fascia: fixed.get(name) ?? fascias[i % fascias.length] })
  })
  const map = new CanvasTexture(canvas)
  laterPictures.push({ map, kind: 'sheet' })
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const material = new MeshStandardNodeMaterial({ roughness: 0.55, vertexColors: true })
  material.colorNode = texture(map).bias(mipBias).rgb
  material.opacityNode = texture(map).bias(mipBias).a
  material.alphaTest = 0.45
  // signs and house numbers are lit boxes, on together with the street lamps
  material.emissiveNode = texture(map).bias(mipBias).rgb.mul(vertexColor().rgb).mul(luminance(texture(map).bias(mipBias).rgb)).mul(environment.uniforms.lamps).mul(signLight)
  return { material, places }
}

function drawLabel({ context, name, x, y, fascia }: { context: CanvasRenderingContext2D; name: string; x: number; y: number; fascia: string }) {
  // nearly clear white keeps dark fringes away from the letters
  context.fillStyle = fascia === 'none' ? 'rgba(255, 255, 255, 0.01)' : fascia
  context.fillRect(x, y, cell[0], cell[1])
  context.fillStyle = inks.get(fascia) ?? '#f3efe4'
  context.font = '600 44px "Segoe UI", Arial, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(name.toUpperCase(), x + cell[0] / 2, y + cell[1] / 2 + 2, cell[0] - 32)
}

/** White letters stretched over the whole cell but for a small margin */
function drawLetters({ context, text, x, y }: { context: CanvasRenderingContext2D; text: string; x: number; y: number }) {
  const margin = 2
  context.fillStyle = 'rgba(255, 255, 255, 0.01)'
  context.fillRect(x, y, cell[0], cell[1])
  context.save()
  context.fillStyle = '#ffffff'
  context.font = '600 44px "Segoe UI", Arial, sans-serif'
  context.textAlign = 'left'
  context.textBaseline = 'alphabetic'
  const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right, actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = context.measureText(text)
  context.translate(x + margin, y + margin)
  context.scale((cell[0] - margin * 2) / (left + right), (cell[1] - margin * 2) / (up + down))
  context.fillText(text, left, up)
  context.restore()
}
