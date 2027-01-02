/** How much of what the season gives; 1 is usual */
export interface WeatherAmounts { leavesAmount: number; dirtAmount: number; snowDirtAmount: number; fluffAmount: number; pollenAmount: number }

export const usualAmounts: WeatherAmounts = { leavesAmount: 1, dirtAmount: 1, snowDirtAmount: 1, fluffAmount: 1, pollenAmount: 1 }

export const amountSliders: { name: keyof WeatherAmounts; label: string; from: number; to: number; step: number }[] = [
  { name: 'leavesAmount', label: 'fallen leaves', from: 0, to: 3, step: 0.05 },
  { name: 'dirtAmount', label: 'dirt', from: 0, to: 3, step: 0.05 },
  { name: 'snowDirtAmount', label: 'dirty snow', from: 0, to: 3, step: 0.05 },
  { name: 'fluffAmount', label: 'poplar fluff', from: 0, to: 3, step: 0.05 },
  { name: 'pollenAmount', label: 'pollen', from: 0, to: 3, step: 0.05 },
]
