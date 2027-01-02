import type { LitterSources } from '../litter/find-litter-sources'
import { coverLayers } from '../litter/litter-map-layout'
import { paintFluffMap } from '../litter/paint-fluff-map'
import { paintLitterMap } from '../litter/paint-litter-map'
import { coverParts, type CoverPart } from './cover-parts'
import { fillCurrentTile } from './fill-current-tile'
import { fillLeafTile } from './fill-leaf-tile'
import { fillSlushTile } from './fill-slush-tile'
import { fillSnowTile } from './fill-snow-tile'

interface Task { data: Uint8Array; size: number; sources: LitterSources }

const painters: Record<CoverPart, (task: Task) => void> = { snow: fillSnowTile, leaves: paintLeaves, maps: paintMaps, current: fillCurrentTile, slush: fillSlushTile }

/** Pixels of one part of the cover tile: loose and trodden snow, three kinds of fallen leaves, the maps that say where leaves and poplar fluff lie, running water, or slush */
export function paintCoverTile({ size, sources, part }: { size: number; sources: LitterSources; part: CoverPart }) {
  const data = new Uint8Array(size * size * 4 * coverLayers)
  painters[part]({ data, size, sources })
  const [first, end] = coverParts[part]
  return data.slice(first * size * size * 4, end * size * size * 4)
}

function paintLeaves({ data, size }: Task) {
  fillLeafTile({ data, size, kind: 'heart' })
  fillLeafTile({ data, size, kind: 'maple' })
  fillLeafTile({ data, size, kind: 'small' })
}

function paintMaps(task: Task) {
  paintLitterMap(task)
  paintFluffMap(task)
}
