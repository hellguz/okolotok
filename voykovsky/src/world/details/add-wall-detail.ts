import { addAirConditioner } from '../add-air-conditioner'
import type { FacadeJob } from '../facade-job'
import { addArchMoulding } from './add-arch-moulding'
import { addArchedAwning } from './add-arched-awning'
import { addBalustrade } from './add-balustrade'
import { addBars } from './add-bars'
import { addBlock } from './add-block'
import { addBoard } from './add-board'
import { addCable } from './add-cable'
import { addCanopy } from './add-canopy'
import { addCarvedPillar } from './add-carved-pillar'
import { addConsoleBalcony } from './add-console-balcony'
import { addDisc } from './add-disc'
import { addFlag } from './add-flag'
import { addGlazing } from './add-glazing'
import { addGrille } from './add-grille'
import { addHangingSign } from './add-hanging-sign'
import { addLantern } from './add-lantern'
import { addLedge } from './add-ledge'
import { addLetters } from './add-letters'
import { addMasonry } from './add-masonry'
import { addMetalDoor } from './add-metal-door'
import { addPaintEdge } from './add-paint-edge'
import { addPatch } from './add-patch'
import { addPavement } from './add-pavement'
import { addPipe } from './add-pipe'
import { addRailing } from './add-railing'
import { addSatelliteDish } from './add-satellite-dish'
import { addSheetBalcony } from './add-sheet-balcony'
import { addStain } from './add-stain'
import { addStairs } from './add-stairs'
import { addStarRelief } from './add-star-relief'
import { addWavyLattice } from './add-wavy-lattice'
import { addWroughtCanopy } from './add-wrought-canopy'
import { addWroughtLamp } from './add-wrought-lamp'
import type { AirConditionerDetail, WallDetail } from './wall-detail'

/** Hands one object of facade-details.json to its generator */
export function addWallDetail({ job, item }: { job: FacadeJob; item: WallDetail }) {
  switch (item.kind) {
    case 'pipe': return addPipe({ job, item })
    case 'canopy': return addCanopy({ job, item })
    case 'bars': return addBars({ job, item })
    case 'railing': return addRailing({ job, item })
    case 'lattice': return addWavyLattice({ job, item })
    case 'block': return addBlock({ job, item })
    case 'stairs': return addStairs({ job, item })
    case 'patch': return addPatch({ job, item })
    case 'door': return addMetalDoor({ job, item })
    case 'hangingSign': return addHangingSign({ job, item })
    case 'board': return addBoard({ job, item })
    case 'cable': return addCable({ job, item })
    case 'ledge': return addLedge({ job, item })
    case 'pavement': return addPavement({ job, item })
    case 'paint': return addPaintEdge({ job, item })
    case 'flag': return addFlag({ job, item })
    case 'archMoulding': return addArchMoulding({ job, item })
    case 'archedAwning': return addArchedAwning({ job, item })
    case 'carvedPillar': return addCarvedPillar({ job, item })
    case 'stain': return addStain({ job, item })
    case 'lantern': return addLantern({ job, item })
    case 'masonry': return addMasonry({ job, item })
    case 'wroughtCanopy': return addWroughtCanopy({ job, item })
    case 'grille': return addGrille({ job, item })
    case 'consoleBalcony': return addConsoleBalcony({ job, item })
    case 'glazing': return addGlazing({ job, item })
    case 'airConditioner': return addUnit({ job, item })
    case 'dish': return addSatelliteDish({ job, item })
    case 'letters': return addLetters({ job, item })
    case 'wroughtLamp': return addWroughtLamp({ job, item })
    case 'disc': return addDisc({ job, item })
    case 'starRelief': return addStarRelief({ job, item })
    case 'balustrade': return addBalustrade({ job, item })
    case 'balcony': return addSheetBalcony({ job, item })
    // these move the wall itself, see add-measured-wall.ts
    case 'loggia': case 'projection': return
  }
}

function addUnit({ job: { layers, face }, item: { at, y, size = [0.78, 0.54, 0.4], fans } }: { job: FacadeJob; item: AirConditionerDetail }) {
  addAirConditioner({ layers, face, u: at - size[0] / 2, y: y - size[1] / 2, seed: (at * 0.37 + y * 0.13) % 1, size, fans })
}
