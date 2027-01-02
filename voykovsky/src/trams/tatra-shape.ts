/** Measures of the Tatra T3 in metres: length, width, wheels and bogies as published, the rest measured in the photo of car 30227 */
export const tatraShape = {
  bogie: 3.2,
  wheelbase: 1.9,
  wheelRadius: 0.35,
  /** Half the rail gauge */
  rail: 0.762,
  floor: 0.9,
  noseStart: 6.08,
  heights: { skirt: 0.33, arch: 0.72, band: 0.78, bumper: 0.87, bandEnd: 1.36, sill: 1.6, glass: 1.66, glassTop: 2.48, gutter: 2.6, roof: 3.05, doorLow: 0.385, doorTop: 2.52 },
  /** Cut-out over a bogie: half length below and above */
  cut: { low: 1.33, high: 1.18 },
  /** Doors on the right, from the front */
  doors: [{ from: 4.98, to: 6.06 }, { from: -0.98, to: 0.39 }, { from: -5.92, to: -4.4 }],
  windows: {
    right: [[3.75, 4.85], [2.15, 3.6], [0.56, 1.99], [-2.57, -1.18], [-4.18, -2.74]],
    left: [[4.36, 5.82], ...Array.from({ length: 7 }, (_, i) => [2.9 - i * 1.46, 4.2 - i * 1.46])],
  },
  /** gap is half the distance between the feet of its two halves */
  pantograph: { base: 2.45, foot: 3.27, lower: 1.3, upper: 1.65, gap: 0.4, bow: 0.1 },
}
/** Metres of the display behind the side window */
export const sideDisplayDepth = 0.09
