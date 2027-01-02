import type { TownItemKind } from '../area'
import type { Spot } from '../street/spot'
import { addCarrierMonument } from '../monuments/add-carrier-monument'
import { addFighterMonument } from '../monuments/add-fighter-monument'
import { addBarrelCanopy } from './add-barrel-canopy'
import { addChalet } from './add-chalet'
import { addOctagonFountain } from './add-octagon-fountain'
import { addParcelLocker } from './add-parcel-locker'
import { addParkedBus } from './add-parked-bus'
import { addStand } from './add-stand'

/** One thing of the square before a small station */
export function addTownItem({ spot, kind, design = 0 }: { spot: Spot; kind: TownItemKind; design?: number }) {
  if (kind === 'parked-bus') return addParkedBus({ spot, design })
  if (kind === 'parcel-locker') return addParcelLocker({ spot })
  if (kind === 'fighter-monument') return addFighterMonument(spot)
  if (kind === 'carrier-monument') return addCarrierMonument(spot)
  if (kind === 'octagon-fountain') return addOctagonFountain(spot)
  if (kind === 'chalet') return addChalet({ spot, design })
  if (kind === 'barrel-canopy') return addBarrelCanopy(spot)
  addStand({ spot, kind, design })
}
