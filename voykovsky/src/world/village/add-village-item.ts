import type { VillageItemKind } from '../area'
import type { Spot } from '../street/spot'
import { addGardenItem } from './add-garden-item'
import { addGreenhouse } from './add-greenhouse'
import { addOuthouse } from './add-outhouse'
import { addTransformer } from './add-transformer'
import { addVillagePole } from './add-village-pole'
import { addWaterTower } from './add-water-tower'
import { addYardGate } from './add-yard-gate'

/** One thing of a village yard or lane */
export function addVillageItem({ spot, kind, design = 0 }: { spot: Spot; kind: VillageItemKind; design?: number }) {
  if (kind === 'shed' || kind === 'bath-house' || kind === 'summer-toilet') return addOuthouse({ spot, kind, design })
  if (kind === 'greenhouse') return addGreenhouse({ spot, design })
  if (kind === 'yard-gate') return addYardGate({ spot, design })
  if (kind === 'wooden-pole' || kind === 'concrete-pole') return addVillagePole({ spot, isWooden: kind === 'wooden-pole', design })
  if (kind === 'transformer') return addTransformer({ spot, design })
  if (kind === 'water-tower') return addWaterTower({ spot })
  addGardenItem({ spot, kind, design })
}
