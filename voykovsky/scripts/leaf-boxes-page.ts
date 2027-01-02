import { drawLeafPicture, leafAlphaTest, leafPictureSize } from '../src/materials/draw-leaf-picture'
import { listFoliage } from '../src/trees/find-foliage'
import type { LeafBox } from '../src/trees/leaf-boxes'
import { treeSpecies } from '../src/trees/tree-species'

Object.assign(window, { measureLeafBoxes })

/** The part of each leaf picture that holds leaves in any season, for scripts/check-leaf-boxes.mjs */
function measureLeafBoxes() {
  return Object.fromEntries(Object.keys(treeSpecies).map((name) => [name, { spray: measureBox({ name, kind: 'spray' }), clump: measureBox({ name, kind: 'clump' }) }]))
}

function measureBox({ name, kind }: { name: string; kind: 'spray' | 'clump' }): LeafBox {
  const species = treeSpecies[name]
  const boxes = listFoliage(species).map((foliage) => findBox(drawLeafPicture({ species, kind, foliage })[0].data))
  const [lefts, tops, rights, bottoms] = [0, 1, 2, 3].map((side) => boxes.map((box) => box[side]))
  return [Math.min(...lefts), Math.min(...tops), Math.max(...rights), Math.max(...bottoms)]
}

function findBox(pixels: Uint8Array): LeafBox {
  const size = leafPictureSize
  const box: LeafBox = [size, size, 0, 0]
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] <= leafAlphaTest * 255) continue
    const pixel = (i - 3) / 4
    const x = pixel % size
    const y = (pixel - x) / size
    box[0] = Math.min(box[0], x)
    box[1] = Math.min(box[1], y)
    box[2] = Math.max(box[2], x + 1)
    box[3] = Math.max(box[3], y + 1)
  }
  return [box[0] / size, box[1] / size, box[2] / size, box[3] / size]
}
