/** The steps of the start in their order, the words for them and how many seconds each took on a first visit. A device remembers its own seconds after its first start (step-seconds.ts), so these only shape the very first line */
export const loadingSteps = [
  { name: 'files', title: 'Getting the files', seconds: 8 },
  { name: 'houses', title: 'Placing houses', seconds: 2.4 },
  { name: 'ground and streets', title: 'Laying ground and streets', seconds: 0.9 },
  { name: 'sky and light', title: 'Turning on sky and light', seconds: 2 },
  { name: 'cars', title: 'Parking cars', seconds: 2 },
  { name: 'trees', title: 'Planting trees', seconds: 2 },
  { name: 'lawn', title: 'Sowing the lawn', seconds: 0.3 },
  { name: 'materials', title: 'Preparing materials', seconds: 4 },
  { name: 'first picture', title: 'Drawing the first picture', seconds: 1 },
] as const

export type LoadingStep = typeof loadingSteps[number]['name']
