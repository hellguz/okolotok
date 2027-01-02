import { CanvasTexture, SRGBColorSpace } from 'three/webgpu'
import { packForPhones } from '../../textures/pack-for-phones'
import { windowDisplays } from '../../world/window-display'
import { displayDrawings } from './display-drawings'

/** Pixels of the picture and of one of its columns, which is 2.4 m wide */
const [width, height, cell, metres] = [2048, 1024, 512, 2.4]

/** Displays of all trades in one picture: a row of four that are 2.4 m high, then two rows of four that are 1.2 m high; empty places are clear */
export function createDisplayAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('No 2D canvas for the shop windows')
  windowDisplays.forEach((name, i) => {
    const isTall = i < 4
    const tall = isTall ? cell : cell / 2
    const [left, top] = [(i % 4) * cell, isTall ? 0 : cell + (Math.floor(i / 4) - 1) * tall]
    pen.save()
    pen.beginPath()
    pen.rect(left, top, cell, tall)
    pen.clip()
    pen.translate(left, top + tall)
    pen.scale(cell / metres, -cell / metres)
    displayDrawings[name](pen)
    pen.restore()
  })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  map.premultiplyAlpha = true
  void packForPhones({ picture: { map, kind: 'sheet' } })
  return map
}
