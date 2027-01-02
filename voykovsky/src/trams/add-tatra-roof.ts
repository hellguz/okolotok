import { Vector3 } from 'three/webgpu'
import { addSoftBox } from './add-soft-box'
import { findBone } from './find-bone'
import type { TatraLivery } from './tatra-liveries'
import { tatraShape } from './tatra-shape'
import type { TatraShell } from './tatra-shell'
import type { TramKit } from './tram-kit'

const { noseStart, heights: { roof } } = tatraShape
/** The grey middle of the roof: how far it reaches along the tram and from where it starts across */
const grey = { front: 4.7, rear: 3.9, share: 0.32 }
const shares = { near: [0, 0.01, 0.05, 0.13, grey.share, 0.5, 0.74, 1], far: [0, 0.08, grey.share, 1] }

/** Round roof that comes down over both ends, with the gear that stands on it */
export function addTatraRoof({ kit, shells, livery }: { kit: TramKit; shells: { front: TatraShell; rear: TatraShell }; livery: TatraLivery }) {
  const { parts, bones, isNear } = kit
  parts.use({ bone: findBone({ bones, name: 'body' }) })
  const rows = isNear ? shares.near : shares.far
  const turns = isNear ? 16 : 6
  for (const [shell, reach] of [[shells.front, grey.front], [shells.rear, grey.rear]] as const) for (const side of [1, -1]) {
    const columns = [0, reach, ...Array.from({ length: turns + 1 }, (_, i) => noseStart + i / turns)]
    const grid = columns.map((along) => rows.map((share) => shell.roof({ side, along, share })))
    for (let i = 1; i < columns.length; i++) for (let k = 1; k < rows.length; k++) {
      parts.use({ paint: i === 1 && rows[k - 1] >= grey.share ? 'tatraRoof' : livery.roofEnd })
      parts.quad([grid[i - 1][k - 1], grid[i][k - 1], grid[i][k], grid[i - 1][k]])
    }
  }
  addGear(kit)
}

/** Resistors behind the pantograph, hatch, arrester, the cooling unit over the cab, boards to walk on and the pole on the left */
function addGear({ parts, isNear }: TramKit) {
  parts.use({ paint: 'roofBox' })
  addSoftBox({ parts, middle: new Vector3(5.45, roof + 0.08, 0), size: { depth: 0.95, height: 0.22, width: 1 }, radius: 0.09, bevel: 0.08, steps: isNear ? 3 : 1 })
  for (const [x, length] of [[0.1, 1.5], [-1.75, 1.5]]) {
    parts.use({ paint: 'grille' })
    parts.box({ min: [x - length / 2, roof + 0.05, -0.55], max: [x + length / 2, roof + 0.09, 0.55] })
    if (!isNear) {
      parts.box({ min: [x - length / 2, roof + 0.09, -0.5], max: [x + length / 2, roof + 0.24, 0.5] })
      continue
    }
    for (let i = 0; i < 14; i++) parts.box({ min: [x - length / 2 + 0.05 + i * 0.102, roof + 0.09, -0.5], max: [x - length / 2 + 0.1 + i * 0.102, roof + 0.24, 0.5] })
  }
  if (!isNear) return
  parts.use({ paint: 'grille' })
  parts.box({ min: [-4.05, roof - 0.02, -0.38], max: [-3.35, roof + 0.045, 0.38], bevel: 0.02 })
  parts.use({ paint: 'tatraRoof' })
  for (const z of [-0.72, 0.72]) {
    parts.box({ min: [-3.7, roof + 0.03, z - 0.11], max: [4.3, roof + 0.055, z + 0.11] })
    for (let i = 0; i < 9; i++) parts.box({ min: [-3.6 + i * 0.96, roof - 0.1, z - 0.09], max: [-3.55 + i * 0.96, roof + 0.03, z + 0.09] })
  }
  const pole = [[-5.6, 2.93], [3.4, 2.95]].map(([x, y]) => new Vector3(x, y, -0.98))
  parts.use({ paint: 'tatraRoof' })
  parts.tube({ path: pole, radius: 0.022, sides: 6, hasEnds: true })
  parts.use({ paint: 'steel' })
  parts.tube({ path: [new Vector3(-4.95, roof - 0.02, 0.1), new Vector3(-4.95, roof + 0.05, 0.1)], radius: 0.05, sides: 10 })
  parts.use({ paint: 'roofBox' })
  for (const [low, high, radius] of [[0.05, 0.13, 0.075], [0.13, 0.16, 0.12], [0.16, 0.24, 0.07], [0.24, 0.265, 0.1]]) parts.tube({ path: [new Vector3(-4.95, roof + low, 0.1), new Vector3(-4.95, roof + high, 0.1)], radius, sides: 12, hasEnds: true })
}
