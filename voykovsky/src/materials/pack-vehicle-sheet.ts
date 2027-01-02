import { vehicleAtlasSize } from '../geometry/vehicle-atlas'
import { joinLevels } from '../textures/join-levels'
import { listLevels } from '../textures/list-levels'
import { packColours } from '../textures/pack-colours'
import { packNumbers } from '../textures/pack-numbers'
import type { Blocks } from '../textures/packing'
import type { PaintSheet } from './paint-sheet'

/** The painted pixels of a vehicle as the blocks that the graphics chip reads without unpacking, a quarter of the bytes, each picture with all its smaller sizes; one that the chip reads no blocks for stays plain and comes without them. isHalf leaves out the largest size, for phones: shapes know their places as shares of the sheet, so nothing else changes */
export function packVehicleSheet({ colour, finish, slope, blocks, isHalf }: ReturnType<PaintSheet['pack']> & { blocks: Blocks; isHalf: boolean }) {
  const scale = isHalf ? 2 : 1
  return {
    colour: packColour({ data: colour, blocks: blocks.colour, isHalf }),
    finish: packPair({ data: finish, blocks: blocks.numbers, isHalf }),
    slope: packPair({ data: slope, blocks: blocks.numbers, isHalf }),
    width: vehicleAtlasSize.width / scale,
    height: vehicleAtlasSize.height / scale,
    blocks,
  }
}

function packColour({ data, blocks, isHalf }: { data: Uint8Array<ArrayBuffer>; blocks: Blocks['colour']; isHalf: boolean }) {
  if (!blocks && !isHalf) return data
  const levels = listLevels({ data, ...vehicleAtlasSize, channels: 4, isColour: true }).slice(isHalf ? 1 : 0)
  return blocks ? joinLevels(packColours({ levels, blocks })) : levels[0].data
}

function packPair({ data, blocks, isHalf }: { data: Uint8Array<ArrayBuffer>; blocks: Blocks['numbers']; isHalf: boolean }) {
  if (!blocks && !isHalf) return data
  const levels = listLevels({ data, ...vehicleAtlasSize, channels: 2 }).slice(isHalf ? 1 : 0)
  return blocks ? joinLevels(packNumbers({ levels, channels: 2, blocks })) : levels[0].data
}
