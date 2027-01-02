import { findSunPosition } from '../../environment/find-sun-position'

/** Colours of the sky by height of the sun in degrees, as red, green and blue */
const sky: [number, number[]][] = [[-18, [13, 18, 40]], [-10, [27, 37, 82]], [-5, [66, 68, 124]], [-1, [193, 112, 108]], [3, [243, 176, 112]], [9, [168, 199, 224]], [30, [92, 158, 218]], [60, [70, 142, 214]]]
/** Minutes between two looks at the sun */
const step = 5
const day = 24 * 60
/** Degrees above the horizon in the pictures of sunrise and sunset, so that the sun can be seen between the houses */
const goldenHeight = 3

/** Sun and sky of one day: hours of sunrise, noon and sunset, golden light, a gradient in CSS, and the way of the sun as a line in a box of width 100 and height 100, where the horizon is at 70 */
export function findDaylight({ month, day: date }: { month: number; day: number }) {
  const heights = Array.from({ length: day / step + 1 }, (_, i) => findSunPosition({ month, day: date, hour: (i * step) / 60 }).elevation)
  const highest = heights.indexOf(Math.max(...heights))
  const line = heights.flatMap((height, i) => (i % 6 === 0 ? [`${((i * step) / day) * 100} ${(70 - height * 1.05).toFixed(1)}`] : []))
  const stops = heights.flatMap((height, i) => (i % 4 === 0 ? [`rgb(${mixSky(height).join()}) ${(((i * step) / day) * 100).toFixed(1)}%`] : []))
  return {
    sunrise: findHour({ heights, height: -0.8, isRising: true }),
    dawn: findHour({ heights, height: goldenHeight, isRising: true }),
    noon: (highest * step) / 60,
    dusk: findHour({ heights, height: goldenHeight, isRising: false }),
    sunset: findHour({ heights, height: -0.8, isRising: false }),
    gradient: `linear-gradient(90deg, ${stops.join()})`,
    line: `M${line.join('L')}`,
  }
}

/** Hour at which the sun passes a height */
function findHour({ heights, height, isRising }: { heights: number[]; height: number; isRising: boolean }) {
  const after = isRising ? heights.findIndex((value) => value >= height) : heights.findLastIndex((value) => value >= height)
  return (after * step) / 60
}

function mixSky(height: number) {
  const next = sky.findIndex(([at]) => at > height)
  if (next === 0) return sky[0][1]
  if (next < 0) return sky[sky.length - 1][1]
  const [[from, low], [to, high]] = [sky[next - 1], sky[next]]
  const share = (height - from) / (to - from)
  return low.map((value, i) => Math.round(value + (high[i] - value) * share))
}
