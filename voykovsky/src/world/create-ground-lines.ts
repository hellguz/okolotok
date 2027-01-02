import type { Area } from './area'

/** Metres between the grid lines of the mapped area */
export const cellSize = 2.5
/** Distances of the outer grid lines from the edge of the mapped area; the last one lies hidden in the haze */
export const outerSteps = [10, 20, 30, 45, 60, 80, 100, 125, 150, 180, 215, 250, 290, 330, 600, 1200, 2800]

/** The lines of the terrain grid in metres from west to east and from north to south */
export interface GroundLines { xs: number[]; zs: number[] }

/** Lines of the grid that the ground is drawn with: even ones over the mapped area, wide ones beyond it */
export function createGroundLines(area: Area): GroundLines {
  const { step, fine: [west, east, north, south] } = area.street.rise
  return {
    xs: createSteps({ half: area.halfX, from: west, to: east, fineStep: step }),
    zs: createSteps({ half: area.halfZ, from: north, to: south, fineStep: step }),
  }
}

/** Grid lines with closer ones between two places, where steep banks would show creases */
function createSteps({ half, from, to, fineStep }: { half: number; from: number; to: number; fineStep: number }) {
  const count = Math.round((half * 2) / cellSize)
  return [...outerSteps.map((step) => -half - step).reverse(), ...Array.from({ length: count + 1 }, (_, i) => i * cellSize - half).flatMap((at) => (at >= from && at < to ? Array.from({ length: Math.round(cellSize / fineStep) }, (_, k) => at + k * fineStep) : [at])), ...outerSteps.map((step) => half + step)]
}
