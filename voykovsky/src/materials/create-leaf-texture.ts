import { DataTexture, LinearFilter, LinearMipmapLinearFilter, LinearMipmapNearestFilter, RedFormat, RGBAFormat } from 'three/webgpu'
import { Background } from '../background/background'
import { config } from '../config'
import { colourFormats } from '../textures/block-formats'
import { packing } from '../textures/packing'
import { drawLeafPicture, leafPictureSize as size, type LeafLevel, type LeafPicture } from './draw-leaf-picture'

const blank: { levels?: LeafLevel[] } = {}
/** What each leaf picture was last drawn with, and the picture of its opacity alone where one was asked for */
const drawn = new WeakMap<DataTexture, { levels: LeafLevel[]; cover: DataTexture | undefined }>()

/**
 * Leaf cluster cut-out: red is brightness, green marks twigs, blue is a random value per leaf.
 * A spray is one twig seen from close by, a clump is a bigger piece of crown for distant trees.
 * levels are given where they have been drawn beside the page, for the chips of phones as packed blocks.
 */
export function createLeafTexture(picture: LeafPicture & { levels?: LeafLevel[] }) {
  const map = new DataTexture(new Uint8Array(), size, size)
  map.generateMipmaps = false
  map.minFilter = config.treeCost.leafMipBlend ? LinearMipmapLinearFilter : LinearMipmapNearestFilter
  map.magFilter = LinearFilter
  map.anisotropy = config.treeCost.leafAnisotropy
  redrawLeafTexture({ map, ...picture })
  return map
}

/** Draws the same twigs with the leaves of another season; without leaves nothing is drawn, as leafless trees do not show it */
export function redrawLeafTexture({ map, levels: ready, ...picture }: LeafPicture & { map: DataTexture; levels?: LeafLevel[] }) {
  const levels = ready ?? (picture.foliage.share === 0 ? listBlankLevels() : drawLeafPicture(picture))
  setLevels({ map, levels })
  const cover = drawn.get(map)?.cover
  drawn.set(map, { levels, cover })
  if (cover) fillCover({ cover, levels })
  if (!arePacked(levels)) void packLeaves({ map, levels })
}

/** What was drawn on the page is shown at once; a phone gets it a little later once more as packed blocks, a quarter of the bytes, unless the season has moved on by then */
async function packLeaves({ map, levels }: { map: DataTexture; levels: LeafLevel[] }) {
  if ((await packing).colour !== 'astc') return
  const background = new Background({ most: 1 })
  const packed = await background.run('leafBlocks', levels)
  background.finish()
  const known = drawn.get(map)
  if (known?.levels !== levels) return
  setLevels({ map, levels: packed })
  drawn.set(map, { ...known, levels: packed })
}

/** three.js tells blocks from plain pixels by these marks alone, and the chip needs another texture when one takes the place of the other */
function setLevels({ map, levels }: { map: DataTexture; levels: LeafLevel[] }) {
  const isPacked = arePacked(levels)
  const format = isPacked ? colourFormats.astc : RGBAFormat
  if (format !== map.format) map.dispose()
  Object.assign(map, { isDataTexture: !isPacked, isCompressedTexture: isPacked, format })
  map.image = { data: levels[0].data, width: size, height: size }
  map.mipmaps = levels
  map.needsUpdate = true
}

/** Blocks take one byte per pixel, plain pixels four */
function arePacked([{ data, width, height }]: LeafLevel[]) {
  return data.length === width * height
}

/** The opacity of a leaf picture as a picture of its own with a quarter of the bytes, for the pass that only cuts the leaves out: read in the same way it gives the same numbers. It follows the leaf picture through the seasons */
export function createLeafCover(map: DataTexture) {
  const known = drawn.get(map)
  if (!known) throw new Error('The leaf picture has not been drawn')
  const cover = new DataTexture(new Uint8Array(), size, size, RedFormat)
  cover.generateMipmaps = false
  cover.minFilter = map.minFilter
  cover.magFilter = LinearFilter
  cover.anisotropy = map.anisotropy
  known.cover = cover
  fillCover({ cover, levels: known.levels })
  return cover
}

/** As large as a drawn picture, so that one can take its place on the graphics chip; all leafless trees share the same empty numbers */
function listBlankLevels(): LeafLevel[] {
  return (blank.levels ??= createBlankLevels())
}

function createBlankLevels(): LeafLevel[] {
  return Array.from({ length: Math.log2(size) + 1 }, (_, i) => size >> i).map((side) => ({ data: new Uint8Array(side * side * 4), width: side, height: side }))
}

/** Every fourth byte of red, green, blue and opacity */
function fillCover({ cover, levels }: { cover: DataTexture; levels: LeafLevel[] }) {
  if (arePacked(levels)) throw new Error('The opacity of packed leaves cannot be read, so config.treeCost.leafCoverMap is not for phones')
  const covers = levels.map(({ data, width, height }) => {
    const opacity = new Uint8Array(width * height)
    for (let i = 0; i < opacity.length; i++) opacity[i] = data[i * 4 + 3]
    return { data: opacity, width, height }
  })
  cover.image = { data: covers[0].data, width: size, height: size }
  cover.mipmaps = covers
  cover.needsUpdate = true
}
