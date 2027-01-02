import type { SnowPack } from './snow-pack'
import type { SnowPlaceName } from './snow-places'
import type { Branches } from './step-branches'

/** Everything that the ground remembers of the weather before; plain data, so that it can be copied and gone on from */
export interface GroundState {
  packs: Record<SnowPlaceName, SnowPack>
  ground: { wetness: number; puddles: number; flood: number; iceThickness: number; mud: number; soil: number; wetDays: number; calmDays: number; grime: number; bank: number; avenueClear: number; streetClear: number }
  branches: Branches
}
