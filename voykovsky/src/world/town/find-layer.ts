import type { Layer, Layers } from '../facade-job'

/** What stands in for surfaces that a place has not loaded */
const standIns: Record<string, Layer> = { plainTile: 'roofMetal', clayTile: 'roofMetal', slate: 'roofMetal', limePlaster: 'plaster', sandstone: 'paintedPlinth', smoothStone: 'plaster', redBrick: 'brick', evenBrick: 'facing', fineBrick: 'facing', paintedBrick: 'paintedCeramic', timber: 'metal' }

/** Layer of that name, or the nearest one that every place has */
export function findLayer({ layers, skin }: { layers: Layers; skin: string }): Layer {
  if (isLayer(layers, skin)) return skin
  const other = standIns[skin]
  if (!other) throw new Error(`No surface ${skin} for a house`)
  return other
}

function isLayer(layers: Layers, name: string): name is Layer {
  return name in layers
}
