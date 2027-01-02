/** Measures of the 71-931M in metres from ru.wikipedia.org/wiki/71-931; what is marked was estimated from the photo of 2023 */
export const vityazShape = {
  length: 27.5,
  /** Middle of the tram to the two joints, and to the middle of the outer bogies */
  joint: 2.38,
  bogie: 8.994,
  wheelbase: 1.8,
  wheelRadius: 0.31,
  /** Half the rail gauge */
  rail: 0.762,
  floor: 0.37,
  /** Estimated from here on: ends of the bodies beside a joint, where the nose begins, and the heights of the bands along the side */
  bodyEnd: 2.68,
  noseStart: 11.6,
  heights: { skirt: 0.2, blue: 0.83, sill: 1.2, glass: 1.26, glassTop: 2.42, bandLow: 2.48, bandTop: 2.93, lip: 3.38, roof: 3.06, doorTop: 2.46, ceiling: 2.52 },
  /** Doors on the right: middle, half width; the outer ones have one leaf */
  doors: [{ at: 11.12, half: 0.365, leaves: 1 }, { at: 6.6, half: 0.65, leaves: 2 }, { at: 3.85, half: 0.65, leaves: 2 }],
  pantograph: { base: 9.05, foot: 3.5, lower: 1.5, upper: 1.62 },
}
/** Face of the displays at both ends, and the middle of the one in the window beside the first door */
export const displayAt = 13.08
export const sideDisplay = { along: 9.8, y: 2.28, offset: -0.05 }
