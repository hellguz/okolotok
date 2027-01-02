import type { Climate } from './climate'

/**
 * Temperatures: normals 1991-2020 of the station VDNKh, 5 km from Voykovskaya (https://en.wikipedia.org/wiki/Climate_of_Moscow, read 2026-12-28).
 * All else is made up so that sums and wet days come near what is known of Moscow
 */
export const moscow: Climate = {
  lowest: [[15, -8.7], [46, -8.8], [74, -4.2], [105, 2.3], [135, 8.1], [166, 12.2], [196, 14.8], [227, 13], [258, 8], [288, 3], [319, -2.4], [349, -6.5]],
  highest: [[15, -3.9], [46, -3], [74, 3], [105, 11.7], [135, 19], [166, 22.4], [196, 24.7], [227, 22.7], [258, 16.4], [288, 8.9], [319, 1.6], [349, -2.3]],
  spread: [[15, 4.6], [105, 3], [196, 2.6], [288, 3]],
  byKind: {
    fair: [[15, -5.5], [75, -2], [105, 1], [196, 1], [288, 0.5], [319, -2.5]],
    mist: [[15, -5], [105, 0], [288, -1.5]],
    dull: [[15, 1.8], [105, -1], [196, -1.2], [288, 0], [319, 0.8]],
    wet: [[15, 2], [105, -2], [196, -3], [288, -0.5], [319, 0.8]],
  },
  fairShare: [[15, 0.35], [46, 0.45], [105, 0.6], [196, 0.72], [258, 0.6], [288, 0.4], [319, 0.22], [349, 0.25]],
  dryHours: [[15, 34], [105, 60], [196, 56], [288, 40], [349, 34]],
  wetHours: [[15, 13], [105, 8], [196, 4.5], [288, 9], [349, 13]],
  strength: [[15, 0.14], [105, 0.19], [196, 0.32], [288, 0.18], [319, 0.15], [349, 0.14]],
  downpours: [[105, 0], [135, 0.1], [196, 0.2], [240, 0.12], [270, 0], [349, 0]],
  blizzards: [[1, 0.08], [46, 0.14], [75, 0.05], [90, 0], [330, 0], [349, 0.05]],
  mists: [[200, 0], [225, 0.3], [260, 0.45], [290, 0.3], [310, 0]],
  usual: [
    { from: 101, weather: 'snow' },
    { from: 316, weather: 'thaw' },
    { from: 401, weather: 'clear' },
    { from: 1001, weather: 'after rain' },
    { from: 1201, weather: 'snow' },
  ],
  // close to the usual sums, with a white winter and no snow left in April
  seed: 899,
}
