import { Vector3 } from 'three/webgpu'
import type { PaintName } from './tram-paints'
import type { TramParts } from './tram-parts'

/** Paints of a seat; a shell shows its bare back, and its handle is a bow above it */
export interface SeatLook { cushion: PaintName; shell: PaintName; handle: PaintName; isShell: boolean }

/** Seat for one: seat is the height of its cushion, base that of the floor under it, facing 1 looks towards x */
export function addTramSeat({ parts, x, z, seat, base, facing, look }: { parts: TramParts; x: number; z: number; seat: number; base: number; facing: number; look: SeatLook }) {
  const [half, rest] = [0.2, x - facing * 0.2]
  parts.use({ paint: look.cushion })
  parts.box({ min: [x - 0.2, seat - 0.05, z - half], max: [x + 0.2, seat, z + half], bevel: 0.015 })
  if (!look.isShell) parts.box({ min: [rest - 0.03, seat, z - half], max: [rest + 0.03, seat + 0.52, z + half], bevel: 0.02 })
  else {
    const front = rest + facing * 0.035
    parts.box({ min: [front - 0.012, seat + 0.02, z - half + 0.03], max: [front + 0.012, seat + 0.42, z + half - 0.03] })
    parts.use({ paint: look.shell })
    parts.box({ min: [rest - 0.03, seat - 0.08, z - half], max: [rest + 0.03, seat + 0.45, z + half], bevel: 0.02 })
    parts.box({ min: [x - 0.21, seat - 0.09, z - half - 0.005], max: [x + 0.21, seat - 0.05, z + half + 0.005] })
  }
  parts.use({ paint: look.shell })
  parts.box({ min: [x - 0.08, base, z - 0.06], max: [x + 0.08, seat - 0.05, z + 0.06] })
  parts.use({ paint: look.handle })
  if (look.isShell) parts.tube({ path: [[-0.17, 0.42], [-0.14, 0.53], [0.14, 0.53], [0.17, 0.42]].map(([side, y]) => new Vector3(rest - facing * 0.01, seat + y, z + side)), radius: 0.014, sides: 5 })
  else parts.box({ min: [rest - 0.015, seat + 0.5, z - half + 0.04], max: [rest + 0.015, seat + 0.56, z + half - 0.04] })
}
