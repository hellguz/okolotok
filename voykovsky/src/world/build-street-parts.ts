import { Vector3 } from 'three/webgpu'
import type { Area } from './area'
import { floorHeight } from './floor-height'
import { addRailway } from './railway/add-railway'
import { addBarriers } from './street/add-barriers'
import { addBridges } from './street/add-bridges'
import { addCables } from './street/add-cables'
import { addGasPipes } from './street/add-gas-pipes'
import { addClippedHedges, addHedges } from './street/add-hedges'
import { addHoops } from './street/add-hoops'
import { addPavilion } from './street/add-pavilion'
import { addPhotoProp } from './street/add-photo-prop'
import { addRoadSigns } from './street/add-road-signs'
import { addStreetDetail } from './street/add-street-detail'
import { addStreetObject } from './street/add-street-object'
import { addTracks } from './street/add-tracks'
import { Spot } from './street/spot'
import { StreetParts, type StreetShape } from './street/street-parts'

/** Everything along the streets that is merged per material: bridges, metro entrances, stops, fences, signs and tram rails, as sorted shapes for createStreetFurniture. Needs neither the page nor the graphics chip, so it runs in a worker (background/shape-tasks.ts) */
export function buildStreetParts({ area }: { area: Area }): StreetShape[] {
  const parts = new StreetParts()
  addBridges({ area, parts })
  addBarriers({ area, parts })
  addTracks({ area, parts })
  addCables({ area, parts })
  if (area.railway) addRailway({ area, railway: area.railway, parts })
  addGasPipes({ area, parts })
  addHedges({ area, parts })
  addClippedHedges({ area, parts })
  addRoadSigns({ area, parts })
  for (const ground of area.sports) if (ground.kind === 'basketball') addHoops({ area, parts, ground })
  for (const pavilion of area.street.pavilions) addPavilion({ area, parts, pavilion })
  for (const [kind, x, z, angle, design] of area.street.objects) addStreetObject({ kind, design, spot: new Spot({ parts, origin: footOf({ area, x, z }), angle }) })
  for (const [kind, x, z, angle] of area.street.details) addStreetDetail({ area, kind, spot: new Spot({ parts, origin: footOf({ area, x, z }), angle }) })
  for (const prop of area.street.props) addPhotoProp({ area, parts, prop })
  return parts.sort()
}

function footOf({ area, x, z }: { area: Area; x: number; z: number }) {
  return new Vector3(x, floorHeight({ area, x, z }), z)
}
