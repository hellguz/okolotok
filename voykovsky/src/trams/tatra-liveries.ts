import type { PaintName } from './tram-paints'

/** Paint of each part: skirt under the band, side below and between the windows, posts beside the doors, front above and below its edge, roof ends, doors, bumper */
export interface TatraLivery { skirt: PaintName; band: PaintName; wave: PaintName; post: PaintName; pillar: PaintName; front: PaintName; frontTop: PaintName; roofEnd: PaintName; door: PaintName; bumper: PaintName }

/** Red as in 2017 and 2020, blue as in 2018 and 2019 */
export const tatraLiveries = {
  red: { skirt: 'tatraWhite', band: 'tatraRed', wave: 'tatraRed', post: 'tatraWhite', pillar: 'tatraWhite', front: 'tatraRed', frontTop: 'tatraWhite', roofEnd: 'tatraWhite', door: 'tatraWhite', bumper: 'bumper' },
  blue: { skirt: 'tatraBlue', band: 'tatraBlue', wave: 'tatraWaves', post: 'tatraBlue', pillar: 'tatraBlue', front: 'tatraBlue', frontTop: 'tatraBlue', roofEnd: 'tatraBlue', door: 'tatraBlue', bumper: 'tatraBlue' },
} satisfies Record<string, TatraLivery>
