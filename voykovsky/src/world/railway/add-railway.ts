import type { Area } from '../area'
import type { StreetParts } from '../street/street-parts'
import { addBallast } from './add-ballast'
import { addContactWire } from './add-contact-wire'
import { addFootbridge } from './add-footbridge'
import { addHall } from './add-hall'
import { addPlatform } from './add-platform'
import { addPortal } from './add-portal'
import { addRailwayRails } from './add-railway-rails'
import { addRailwaySleepers } from './add-railway-sleepers'
import { addRelayCabinet } from './add-relay-cabinet'
import { addSignal } from './add-signal'
import { addSwitch } from './add-switch'
import type { Railway } from './railway'

/** Everything of a railway that stands still, merged into the materials of the street; its trains are in src/trains */
export function addRailway({ area, railway, parts }: { area: Area; railway: Railway; parts: StreetParts }) {
  addBallast({ area, railway, parts })
  for (const track of railway.tracks) {
    addRailwayRails({ area, railway, parts, track })
    addRailwaySleepers({ area, parts, track })
  }
  for (const place of railway.switches) addSwitch({ area, railway, parts, place })
  for (const platform of railway.platforms) addPlatform({ area, parts, platform })
  for (const bridge of railway.footbridges) addFootbridge({ area, parts, bridge })
  for (const hall of railway.halls) addHall({ parts, hall })
  for (const portal of railway.portals) addPortal({ area, railway, parts, portal })
  for (const wire of railway.wires) addContactWire({ area, railway, parts, wire })
  for (const signal of railway.signals) addSignal({ area, parts, signal })
  for (const [x, z, angle] of railway.cabinets) addRelayCabinet({ area, parts, x, z, angle })
}
