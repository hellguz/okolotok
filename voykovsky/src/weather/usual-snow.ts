import type { GroundDepths } from './ground-snow'

/** Metres of snow on a usual winter day, by which lawns, yards and roads are told apart in every weather */
export const usualSnow: GroundDepths = { openGround: 0.5, drivenRoad: 0.03, troddenPath: 0.3, clearedPath: 0.03 }
