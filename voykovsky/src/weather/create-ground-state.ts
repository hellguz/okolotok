import type { GroundState } from './ground-state'

/** Bare, dry ground */
export function createGroundState(): GroundState {
  return {
    packs: { openGround: createPack(), drivenRoad: createPack(), troddenPath: createPack(), clearedPath: createPack(), flatRoof: createPack(), pitchedRoof: createPack(), carRoof: createPack(), carGlass: createPack(), carBonnet: createPack(), ledge: createPack(), branch: createPack(), bench: createPack(), fenceTop: createPack() },
    ground: { wetness: 0, puddles: 0, flood: 0, iceThickness: 0, mud: 0, soil: 0, wetDays: 0, calmDays: 0, grime: 0, bank: 0, avenueClear: 1, streetClear: 1 },
    branches: { load: 0, dumped: 0, limit: 1 },
  }
}

function createPack() {
  return { layers: [], slid: 0 }
}
