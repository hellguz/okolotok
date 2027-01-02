import { BufferAttribute, type TypedArray } from 'three/webgpu'
import { config } from '../config'
import { packAttributes } from './pack-attributes'
import { PackedAttribute } from './packed-attribute'
import { sortIntoCells, type MapCell } from './sort-into-cells'
import { findNarrowTops, markQuads } from '../weather/find-narrow-tops'
import { weldCorners } from './weld-corners'

/** Corners and lists of triangles that are not sorted yet, such as a MeshBuilder; far is the version without fine parts, remote the one for windows of a few pixels */
export interface Triangles { collect(): { attributes: Record<string, BufferAttribute>; near: Uint32Array; far: Uint32Array; remote?: Uint32Array } }

/** One list of numbers per corner, as a worker can hand it to the page. format names what the graphics chip reads where three.js has no name for it, see packed-attribute.ts */
export interface CornerList { array: TypedArray; itemSize: number; isNormalized: boolean; format?: string }

/** Everything of one material, sorted by map squares and packed: what a TownMesh draws. tops holds the corners of its narrow level tops, for the snow on them (weather/find-narrow-tops.ts). The index holds the full version of all cells, then the one without fine parts, then the remote one */
export interface TownShape { lists: Record<string, CornerList>; index: Uint32Array; cells: MapCell[]; nearCount: number; farCount: number; hasFar: boolean; hasRemote: boolean; tops: Float32Array }

/** A remote version with more than this share of the triangles is not worth its draw commands */
const worthShare = 0.7

/** Packs, welds and sorts what a builder has collected; needs neither the page nor the graphics chip. hasFineNormals is for surfaces that lie nearly level and mirror. A builder without normals gives a shape whose faces are lit by their own slope */
export function createTownShape({ builder, hasFar = false, hasRemote = false, hasFineNormals = false }: { builder: Triangles; hasFar?: boolean; hasRemote?: boolean; hasFineNormals?: boolean }): TownShape {
  const { attributes, near, far, remote } = builder.collect()
  const isRemoteWorth = hasRemote && !!remote && remote.length < (hasFar ? far : near).length * worthShare
  const triangles = { near, far: hasFar ? far : undefined, remote: isRemoteWorth ? remote : undefined }
  const packed = Object.fromEntries(Object.entries(packAttributes({ attributes, hasFineNormals })).map(([name, attribute]): [string, CornerList] => [name, toList(attribute)]))
  const quads = markQuads(near)
  const lists = weldCorners({ lists: packed, triangles: [near, ...(triangles.far ? [triangles.far] : []), ...(triangles.remote ? [triangles.remote] : [])] })
  const positions = lists.position.array
  if (!(positions instanceof Float32Array)) throw new Error('The places of a shape are no plain numbers')
  const { index, cells, marks = quads } = sortIntoCells({ positions: new BufferAttribute(positions, 3), ...triangles, marks: quads, size: config.culling.cellSize })
  return { lists, index, cells, nearCount: near.length, farCount: hasFar ? far.length : 0, hasFar, hasRemote: isRemoteWorth, tops: findNarrowTops({ positions, index, quads: marks, count: near.length, isWelded: lists !== packed }) }
}

function toList(attribute: BufferAttribute): CornerList {
  const { array, itemSize, normalized } = attribute
  return attribute instanceof PackedAttribute ? { array, itemSize, isNormalized: normalized, format: attribute.format } : { array, itemSize, isNormalized: normalized }
}
