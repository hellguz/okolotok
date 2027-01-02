import { Vector3 } from 'three/webgpu'
import type { TramParts } from '../trams/tram-parts'
import { addCoupler } from './add-coupler'
import { addRailBogie } from './add-rail-bogie'

/** What all freight cars share: bogies, couplers, the beam along the middle, brake gear and steps for the shunter */
export function addFreightFrame({ parts, length, bogie }: { parts: TramParts; length: number; bogie: number }) {
  const end = length / 2 - 0.55
  for (const x of [-bogie, bogie]) addRailBogie({ parts, x, wheelbase: 1.85, isFreight: true })
  for (const way of [-1, 1]) addCoupler({ parts, end: way, reach: length / 2 })
  parts.use({ paint: 'under' })
  parts.box({ min: [-end, 0.9, -0.2], max: [end, 1.24, 0.2] })
  for (const x of [-end, end]) parts.box({ min: [x - 0.06, 0.92, -1.5], max: [x + 0.06, 1.26, 1.5], bevel: 0.015 })
  // brake cylinder, air tank and rods
  parts.tube({ path: [new Vector3(-1.2, 0.82, 0.55), new Vector3(-0.3, 0.82, 0.55)], radius: 0.19, sides: 14, hasEnds: true })
  parts.tube({ path: [new Vector3(0.5, 0.8, -0.6), new Vector3(1.5, 0.8, -0.6)], radius: 0.21, sides: 14, hasEnds: true })
  for (const z of [-0.25, 0.3]) parts.tube({ path: [new Vector3(-bogie + 0.6, 0.72, z), new Vector3(bogie - 0.6, 0.72, z)], radius: 0.022, sides: 5 })
  parts.use({ paint: 'trainYellow' })
  for (const way of [-1, 1]) {
    const x = way * (end - 0.15)
    const z = way * 1.5
    for (const u of [-0.17, 0.17]) parts.tube({ path: [new Vector3(x + u, 1.2, z), new Vector3(x + u, 0.52, z)], radius: 0.012, sides: 5 })
    for (const y of [0.52, 0.84]) parts.box({ min: [x - 0.18, y - 0.01, z - 0.04], max: [x + 0.18, y + 0.01, z + 0.04] })
    parts.tube({ path: [new Vector3(way * end + way * 0.08, 1.02, -1.3), new Vector3(way * end + way * 0.2, 1.0, -0.4), new Vector3(way * end + way * 0.2, 1, 0.3)], radius: 0.014, sides: 5 })
  }
}
