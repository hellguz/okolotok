import { config } from './config'
import { reportProblem } from './report-problem'

/** Shows problems on the screen of a phone, as phones have no console. Phones start with the light steps of detail-parts.ts; the visitor can choose finer ones */
export function applyPhoneSettings(hint: Element) {
  // the aim only counts if the visitor lets the sharpness follow the speed
  config.picture.frameBudget = 26
  // the light of other hours is made ahead in pieces that cost a phone a whole frame each, so here they are smaller and rarer; a change of the hour waits a little longer for it
  Object.assign(config.change, { rest: 4, restsAlways: true, shadePieces: 8 })
  // none of these is timed on other chips: the brightness of the ground scans in one number per pixel, the parts of the ground that a pixel does not show left out, and no look at the walls around from ground that is nearly level
  Object.assign(config.groundCost, { storesTone: true, skipsUnused: true, skipsLevelWalls: true })
  // the dark corners for little more than a quarter of the reads: 20 instead of 36 per pixel and only in every second frame, read where the pixel was then, and far ones from small depth pictures. Three directions of 3 samples to each side cost about the same and lose the dark beside drainpipes and window frames
  Object.assign(config.corners, { isLean: true, levels: 4, slices: 2, follows: true })
  Object.assign(config.picture, { occlusionSamples: 15, occlusionEvery: 2 })
  // a quarter of the memory: 6 mm of a car a pixel are less than a phone shows from a few steps away
  config.picture.halvesVehicles = true
  // trees are as coarse as the drawn pixels allow: an upright phone at full sharpness has about 810 across a radian and keeps these distances, a softer picture brings them nearer. From 10 m on nobody sees the fold in the cards of the nearest leaves, and cards that end where their leaves end leave fewer empty pixels to cut out. A phone pays for every triangle, so each simpler level begins where its cards are about 20 pixels wide, as the middle one always did: the far levels at 42, 100 and 180 m instead of 60, 160 and 280 (as shares, because the levels of detail-parts.ts set the metres). closeFrom: 12 would halve the leaf cards from there on, 13 % fewer triangles in the park for 66 MB more. Packed corners of leaf cards take 34 MB less
  Object.assign(config.trees, { pixels: 800, flatFrom: 10, fitsCards: true, closeFrom: 0, farShares: [0.7, 0.625, 0.643], packsCorners: true })
  // each worker holds about a hundred megabytes until it ends
  Object.assign(config.start, { mostWorkers: 2, endsWorkers: true })
  // all houses in full take a gigabyte, for which a phone closes the page
  config.housePages.isOn = true
  // fewer people, and fewer of them in fine detail
  Object.assign(config.people, { atlasPixels: 1536, most: [2, 6, 14, 20], reach: [6, 18, 45, 140] })
  Object.assign(config.traffic, { density: 0.6 })
  // a quarter of the memory: prints of 2 cm a pixel within 10 m
  Object.assign(config.prints, { pixels: 1024, reach: 10.24, most: 16384, drawn: 2500 })
  // every mover with lamps costs all pixels within their reach
  Object.assign(config.movers, { lights: 2, mostPeople: 6 })
  window.addEventListener('error', ({ message }) => showProblem({ hint, message }))
  window.addEventListener('unhandledrejection', ({ reason }) => showProblem({ hint, message: String(reason) }))
}

function showProblem({ hint, message }: { hint: Element; message: string }) {
  hint.removeAttribute('hidden')
  hint.textContent = message
  reportProblem(message)
}
