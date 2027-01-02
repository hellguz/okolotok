import type { CarSpot } from './car-spot'
import type { WeatherStores } from './weather-stores'

/** Point on which snow lies, and metres by which the snow there reaches out and up; below 0 it hides under the ground. blend is 1 where it looks like the ground around it and 0 where it stands out; bare is how far wheels or shovels have laid the wet ground open there */
export interface SnowPoint { x: number; y: number; z: number; outX: number; outZ: number; up: number; blend: number; bare?: number }

/** Snow as rows of points, every row with the same number; soil is how dirty each row is; a fine one keeps its small shapes, others on the ground are rounded off; wall is the direction away from a wall close by, see OpenLedge */
export interface SnowSheet { rows: SnowPoint[][]; soil: number[]; isOnGround: boolean; isFine?: boolean; wall?: number }

type Finder = (place: { x: number; z: number }) => number

/** What lies now, and at a place: the metres of snow on the ground that nothing has taken away, how far the traces of a car have done so (0-1), what they leave, and the metres on a usual winter day, by which lawns and roads are told apart in every weather */
export interface LyingSnow { stores: WeatherStores; wholeAt: Finder; clearedAt: Finder; depthAt: Finder; usualAt: Finder; /** What lies there for the traces of one car, trodden flat where others have been */ findAround: (spot: CarSpot) => Finder }

/** Snow that is worked out when the walker comes near and again when its depth has changed; undefined while there is none */
export interface SnowPlan { x: number; z: number; create: (snow: LyingSnow) => SnowSheet | undefined }
