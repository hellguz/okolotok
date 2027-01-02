import type { Climate } from './climate'

/** Approximate: written from what is generally known of the middle of Germany, about 9 degrees and 550 mm a year with snow that comes and goes, not from the numbers of a station */
export const weimar: Climate = {
  lowest: [[15, -2.8], [46, -2.6], [74, 0.4], [105, 3.6], [135, 7.8], [166, 11], [196, 12.9], [227, 12.6], [258, 9.1], [288, 5.4], [319, 1.4], [349, -1.7]],
  highest: [[15, 2.7], [46, 4.2], [74, 8.6], [105, 14], [135, 18.5], [166, 21.8], [196, 24], [227, 23.8], [258, 19], [288, 13.2], [319, 7], [349, 3.4]],
  spread: [[15, 4], [105, 3.2], [196, 3], [288, 3]],
  byKind: {
    fair: [[15, -3.5], [75, -1], [105, 1], [196, 1], [288, 0.5], [319, -1.5]],
    mist: [[15, -3], [105, 0], [288, -1.5]],
    dull: [[15, 1.2], [105, -1], [196, -1.2], [288, 0], [319, 0.6]],
    wet: [[15, 1.2], [105, -2], [196, -3], [288, -0.5], [319, 0.6]],
  },
  fairShare: [[15, 0.35], [46, 0.45], [105, 0.6], [196, 0.68], [258, 0.6], [288, 0.45], [319, 0.28], [349, 0.28]],
  dryHours: [[15, 38], [105, 56], [196, 54], [288, 46], [349, 38]],
  wetHours: [[15, 9], [105, 7], [196, 4.5], [288, 8], [349, 9]],
  strength: [[15, 0.12], [105, 0.17], [196, 0.3], [288, 0.15], [319, 0.13], [349, 0.12]],
  downpours: [[105, 0], [135, 0.12], [196, 0.2], [240, 0.12], [270, 0], [349, 0]],
  blizzards: [[1, 0.03], [46, 0.05], [75, 0.02], [90, 0], [330, 0], [349, 0.02]],
  mists: [[200, 0], [225, 0.25], [260, 0.45], [290, 0.45], [320, 0.1], [330, 0]],
  usual: [
    { from: 101, weather: 'snow' },
    { from: 221, weather: 'thaw' },
    { from: 311, weather: 'clear' },
    { from: 1010, weather: 'after rain' },
    { from: 1221, weather: 'snow' },
  ],
  // close to the usual sums, with snow on some fifty days that comes and goes
  seed: 33,
}
