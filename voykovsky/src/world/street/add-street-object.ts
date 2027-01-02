import parts from 'place-parts'
import { Color } from 'three/webgpu'
import type { MoscowItemKind, SquareItemKind, StreetObjectKind } from '../area'
import { addBillboard } from './add-billboard'
import { addBoulder } from './add-boulder'
import { addCarpetRack } from './add-carpet-rack'
import { addCellarSlope } from './add-cellar-slope'
import { addClimbingFrame } from './add-climbing-frame'
import { addFountain } from './add-fountain'
import { addMagazineRacks } from './add-magazine-racks'
import { addMoscowItem } from './add-moscow-item'
import { addPergola } from './add-pergola'
import { addPlaygroundItem } from './add-playground-item'
import { addPlayTowers } from './add-play-towers'
import { addPressKiosk } from './add-press-kiosk'
import { addShelter } from './add-shelter'
import { addSquareItem } from './add-square-item'
import { addStoneSteps } from './add-stone-steps'
import { addStatue } from './add-statue'
import { addYardItem } from './add-yard-item'
import { addTownItem } from '../village/add-town-item'
import { addVillageItem } from '../village/add-village-item'
import { isTownItem } from '../village/is-town-item'
import { isVillageItem } from '../village/is-village-item'
import { addTicketKiosk } from './add-ticket-kiosk'
import type { Spot } from './spot'

const steel = new Color('#a9adae')
const white = new Color('#dfe0dc')
const cream = new Color('#d9cfae')
const dark = new Color('#26292b')
const brown = new Color('#4a3428')
const brickRed = new Color('#b4553c')
const binGreen = new Color('#2f6b46')
const roofGreen = new Color('#2c5a45')
const render = new Color('#d8bf98')
const darkBrick = new Color('#7f3528')
const gateBlue = new Color('#2b5288')
const binOrange = new Color('#d2552c')

/** Colours of single kiosks by their design; the others are white. Brown: photos 315677159997985 and 221791001, grey: 112972284166235, dark grey: 1036849873804595 */
const kioskColours: Record<number, Color> = { [-11]: new Color('#8f9391'), [-12]: new Color('#a06a3c'), [-13]: new Color('#4b5358') }
const yellow = new Color('#d8b02e')
const glass = new Color('#1c252c')
const garageGrey = new Color('#a3a6a5')
const rust = new Color('#7a4a38')
const hatTile = new Color('#4a4f52')
const granite = new Color('#3b3a3b')
const toiletBlue = new Color('#4d7898')
const concrete = new Color('#a5a29a')
const soil = new Color('#4a3c2c')
const hoopRed = new Color('#a3392f')
const flowers = ['#c8452f', '#e0a32c', '#d9d3c4', '#a83a6b'].map((colour) => new Color(colour))

const squareItems = new Set<StreetObjectKind>(['slat-bench', 'iron-bollard', 'tree-grate', 'litfass-column', 'bike-rack', 'cafe-table', 'planter', 'post-bin', 'stone-fountain', 'menu-board', 'name-post', 'poets'] satisfies SquareItemKind[])
const moscowItems = new Set<StreetObjectKind>(['granite-post', 'granite-stub', 'granite-tub', 'parking-terminal', 'square-bin', 'antenna-mast', 'trunk-cage', 'granite-bed', 'concrete-bench', 'map-stele', 'chain-post', 'light-strings', 'slat-seat', 'granite-step', 'ring-post', 'side-parasol', 'signal-arm', 'signal-plates', 'fir-tub', 'flower-door', 'tulip-tub'] satisfies MoscowItemKind[])

type Draw = (spot: Spot, design?: number) => void

const draw: Partial<Record<StreetObjectKind, Draw>> = {
  kiosk: addKiosk, 'press-kiosk': addPressKiosk, 'ticket-kiosk': addTicketKiosk, toilet: addToilet, 'waste-shelter': addWasteShelter, 'waste-yard': addWasteYard, garage: addGarages,
  'sign-board': (spot) => addRoadBoard({ spot, isLarge: false }), 'direction-board': (spot) => addRoadBoard({ spot, isLarge: true }),
  bin: addBin, 'park-bin': addParkBin, stele: addStele, cabinet: addCabinet, recycling: addRecycling, 'island-post': addIslandPost, 'gate-pillar': addGatePillar, 'flower-bed': addFlowerBed, 'play-towers': addPlayTowers, 'climbing-frame': addClimbingFrame, 'bike-stand': addBikeStand,
  boulder: addBoulder, 'stone-steps': addStoneSteps, 'carpet-rack': addCarpetRack, 'cellar-slope': addCellarSlope,
}

/** One object beside the street at its place, facing its front */
export function addStreetObject({ spot, kind, design }: { spot: Spot; kind: StreetObjectKind; design?: number }) {
  spot.hasOwnPosters = (design ?? 0) < 0
  if (kind === 'billboard' || kind === 'billboard-led' || kind === 'city-panel' || kind === 'advert-column') return addBillboard({ spot, kind, design })
  if (kind === 'warrior' || kind === 'warrior-mirrored' || kind === 'winged' || kind === 'bust' || kind === 'mushroom' || kind === 'deer') return addStatue({ spot, kind })
  if (kind === 'tram-shelter' || kind === 'glass-shelter' || kind === 'bus-shelter' || kind === 'arched-shelter' || kind === 'helsinki-shelter') return addShelter({ spot, kind })
  if (kind === 'slide' || kind === 'swing' || kind === 'carousel' || kind === 'toy-train' || kind === 'bars') return addPlaygroundItem({ spot, kind })
  if (kind === 'spring-rocker' || kind === 'play-house' || kind === 'play-roof' || kind === 'play-column' || kind === 'log-sandbox' || kind === 'play-edging') return addPlaygroundItem({ spot, kind })
  if (kind === 'white-bench' || kind === 'vent-column' || kind === 'green-block' || kind === 'stone-sphere' || kind === 'half-sphere' || kind === 'swing-bin' || kind === 'notice' || kind === 'wire-pole' || kind === 'trunk-wrap' || kind === 'striped-post' || kind === 'lime-foot') return addYardItem({ spot, kind, design })
  if (kind === 'flower-fountain') return addFountain(spot)
  if (kind === 'pergola') return addPergola(spot)
  if (isVillageItem(kind)) return addVillageItem({ spot, kind, design })
  if (isSquareItem(kind)) return addSquareItem({ spot, kind, design })
  if (isMoscowItem(kind)) return addMoscowItem({ spot, kind, design })
  if (isTownItem(kind)) return addTownItem({ spot, kind, design })
  const drawer = draw[kind]
  if (!drawer) throw new Error(`Nothing draws the street object ${kind}`)
  drawer(spot, design)
}

function isMoscowItem(kind: StreetObjectKind): kind is MoscowItemKind {
  return moscowItems.has(kind)
}

function isSquareItem(kind: StreetObjectKind): kind is SquareItemKind {
  return squareItems.has(kind)
}

function addKiosk(spot: Spot, design = 0) {
  spot.box({ material: 'metal', min: [-1.6, -0.2, -1.1], max: [1.6, 2.55, 1.1], colour: kioskColours[design] ?? white })
  spot.box({ material: 'metal', min: [-1.75, 2.55, -1.25], max: [1.75, 2.75, 1.35], colour: design === -13 ? kioskColours[design] : spot.hasOwnPosters ? steel : yellow })
  if (spot.hasOwnPosters) addMagazineRacks({ spot, from: -1.45, to: 0.55, low: 0.95, high: 2.05, depth: 1.08 })
  else spot.quad({ material: 'darkGlass', corners: [[-1.45, 0.95, 1.11], [0.55, 0.95, 1.11], [0.55, 2.05, 1.11], [-1.45, 2.05, 1.11]], colour: glass })
  spot.box({ material: 'metal', min: [-1.5, 0.86, 1.08], max: [0.6, 0.93, 1.35], colour: steel })
  spot.box({ material: 'metal', min: [0.75, 0.05, 1.1], max: [1.45, 2.05, 1.13], colour: steel })
  if (!spot.hasOwnPosters) spot.sign({ name: spot.origin.x > (parts.secondShopWestOf ?? -Infinity) ? 'shopOne' : 'shopTwo', from: [-1.2, 2.12], to: [1.2, 2.52], depth: 1.12 })
  addKioskBack(spot)
}

/** Panel joints, a service door and a vent on the walls away from the counter; no photo shows them closely */
function addKioskBack(spot: Spot) {
  for (const u of [-0.55, 0.5]) spot.box({ material: 'metal', min: [u - 0.02, 0.05, -1.115], max: [u + 0.02, 2.5, -1.1], colour: steel })
  for (const side of [-1.615, 1.6]) for (const z of [-0.38, 0.36]) spot.box({ material: 'metal', min: [side, 0.05, z - 0.02], max: [side + 0.015, 2.5, z + 0.02], colour: steel })
  spot.box({ material: 'metal', min: [0.62, 0.05, -1.13], max: [1.42, 2, -1.1], colour: steel })
  spot.box({ material: 'metal', min: [0.7, 0.95, -1.17], max: [0.76, 1.12, -1.13], colour: dark })
  spot.box({ material: 'metal', min: [-1.3, 1.85, -1.13], max: [-0.8, 2.2, -1.1], colour: dark })
  for (const y of [1.9, 2, 2.1]) spot.box({ material: 'metal', min: [-1.27, y, -1.15], max: [-0.83, y + 0.05, -1.13], colour: steel })
}

/** Row of three plastic cabins */
function addToilet(spot: Spot) {
  for (const u of [-1.08, 0, 1.08]) {
    spot.box({ material: 'metal', min: [u - 0.52, -0.1, -0.55], max: [u + 0.52, 2.15, 0.55], colour: toiletBlue })
    spot.box({ material: 'metal', min: [u - 0.38, 0.1, 0.55], max: [u + 0.38, 1.95, 0.57], colour: white })
    spot.slab({ material: 'metal', outline: [[u - 0.54, 2.15], [u + 0.54, 2.15], [u + 0.32, 2.33], [u - 0.32, 2.33]], from: -0.58, to: 0.58, colour: white })
  }
}

/** Brick bays under a corrugated roof with green bins, photo 763761264340521 */
function addWasteShelter(spot: Spot) {
  const [w, d] = [3, 1.25]
  spot.box({ material: 'brick', min: [-w, -0.3, -d], max: [w, 1.55, -d + 0.15], colour: brickRed })
  for (const u of [-w, w - 0.15]) spot.box({ material: 'brick', min: [u, -0.3, -d], max: [u + 0.15, 1.55, d], colour: brickRed })
  spot.box({ material: 'brick', min: [-w, -0.3, d - 0.15], max: [-0.2, 1.55, d], colour: brickRed })
  for (const u of [-w + 0.08, 0, w - 0.08]) for (const z of [-d + 0.08, d - 0.08]) spot.box({ material: 'metal', min: [u - 0.04, 1.5, z - 0.04], max: [u + 0.04, 2.45, z + 0.04], colour: brown })
  spot.quad({ material: 'roofMetal', corners: [[-w - 0.3, 2.45, d + 0.35], [w + 0.3, 2.45, d + 0.35], [w + 0.3, 2.65, -d - 0.35], [-w - 0.3, 2.65, -d - 0.35]], colour: brown })
  spot.box({ material: 'metal', min: [-w - 0.3, 2.36, d + 0.3], max: [w + 0.3, 2.47, d + 0.36], colour: brown })
  for (const u of [0.35, 1.7]) {
    spot.box({ material: 'metal', min: [u, 0.12, -0.75], max: [u + 1.15, 1.1, 0.2], colour: binGreen })
    spot.box({ material: 'metal', min: [u - 0.03, 1.1, -0.8], max: [u + 1.18, 1.2, 0.25], colour: dark })
  }
}

/** Walled bin yard under a green sheet roof on posts: rendered to the street, brick at the end, photos 413305606784348 and 523553915680446 */
function addWasteYard(spot: Spot) {
  const [w, d] = [4.1, 2.1]
  spot.box({ material: 'plaster', min: [-w, -0.4, d - 0.2], max: [w - 0.2, 1.65, d], colour: render })
  spot.box({ material: 'brick', min: [w - 0.2, -0.4, -d], max: [w, 1.65, d], colour: darkBrick })
  spot.box({ material: 'brick', min: [-w, -0.4, -d], max: [w - 0.2, 1.65, -d + 0.2], colour: darkBrick })
  for (const u of [-w + 0.1, 0, w - 0.1]) for (const z of [-d + 0.1, d - 0.1]) spot.box({ material: 'metal', min: [u - 0.04, 1.6, z - 0.04], max: [u + 0.04, z > 0 ? 2.55 : 2.35, z + 0.04], colour: roofGreen })
  spot.slab({ material: 'roofMetal', outline: [[-w - 0.3, 2.5], [w + 0.3, 2.5], [w + 0.3, 2.56], [-w - 0.3, 2.56]], from: -d - 0.35, to: d + 0.35, colour: roofGreen })
  // two gate leaves close the west end
  for (const z of [-d + 0.25, 0.05]) spot.box({ material: 'metal', min: [-w, 0.1, z], max: [-w + 0.05, 1.6, z + 1.75], colour: gateBlue })
  spot.box({ material: 'metal', min: [-w - 1.5, -0.1, 0.5], max: [-w - 0.4, 1.2, 1.6], colour: binOrange })
  for (const u of [-2.6, -1.1, 0.4, 1.9]) spot.box({ material: 'metal', min: [u, 0.12, -1.3], max: [u + 1.15, 1.15, -0.2], colour: binGreen })
}

/** Row of three tin garages, photo 4564085236948654 */
function addGarages(spot: Spot) {
  for (const u of [-3.2, 0, 3.2]) {
    spot.box({ material: 'roofMetal', min: [u - 1.52, -0.3, -3], max: [u + 1.52, 2.2, 2.9], colour: garageGrey })
    spot.slab({ material: 'roofMetal', outline: [[u - 1.58, 2.2], [u + 1.58, 2.2], [u, 2.45]], from: -3.05, to: 3, colour: garageGrey })
    for (const side of [-1.5, 1.42]) spot.box({ material: 'metal', min: [u + side, -0.1, 2.9], max: [u + side + 0.08, 2.15, 2.96], colour: rust })
    spot.box({ material: 'metal', min: [u - 0.015, 0, 2.9], max: [u + 0.015, 2.1, 2.93], colour: rust })
  }
}

/** Road board on one or two posts, grey from behind */
function addRoadBoard({ spot, isLarge }: { spot: Spot; isLarge: boolean }) {
  const [half, low, high] = isLarge ? [2.2, 5.2, 7.4] : [1.4, 3.4, 4.8]
  for (const u of isLarge ? [-1.5, 1.5] : [0]) spot.tube({ material: 'metal', path: [[u, -0.3, -0.1], [u, high, -0.1]], radii: [0.09, 0.08], colour: steel })
  spot.box({ material: 'metal', min: [-half, low, -0.03], max: [half, high, 0.03], colour: steel })
  spot.sign({ name: isLarge ? 'direction' : 'distance', from: [-half, low], to: [half, high], depth: 0.04 })
}

function addBin(spot: Spot) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0, 0.17], [0.05, 0.2], [0.8, 0.21], [0.8, 0.17], [0.35, 0.16]], colour: dark })
}

/** Cylinder that hangs beside a post under a tilted lid, photo 155426241 */
function addParkBin(spot: Spot) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.2, 0.19], [0.85, 0.21], [0.85, 0.18], [0.45, 0.17]], colour: hatTile })
  spot.box({ material: 'metal', min: [0.24, -0.1, -0.03], max: [0.3, 1.15, 0.03], colour: dark })
  spot.quad({ material: 'metal', corners: [[-0.24, 1, 0.24], [0.3, 1.18, 0.24], [0.3, 1.18, -0.24], [-0.24, 1, -0.24]], colour: dark })
}

function addStele(spot: Spot) {
  spot.box({ material: 'plinth', min: [-0.9, -0.2, -0.6], max: [0.9, 0.2, 0.6], colour: granite })
  spot.box({ material: 'plinth', min: [-0.55, 0.2, -0.18], max: [0.55, 2.4, 0.18], colour: granite })
}

/** Yellow plastic bell for sorted waste, photo 787352038593041 */
function addRecycling(spot: Spot) {
  spot.box({ material: 'metal', min: [-0.7, -0.1, -0.55], max: [0.7, 0.12, 0.55], colour: dark })
  spot.slab({ material: 'metal', outline: [[-0.75, 0.1], [0.75, 0.1], [0.72, 0.8], [0.69, 1.1], [0.62, 1.32], [0.49, 1.48], [0.3, 1.57], [0, 1.6], [-0.3, 1.57], [-0.49, 1.48], [-0.62, 1.32], [-0.69, 1.1], [-0.72, 0.8]], from: -0.58, to: 0.58, colour: yellow })
  for (const u of [-0.35, 0.35]) spot.box({ material: 'metal', min: [u - 0.14, 1.02, 0.58], max: [u + 0.14, 1.2, 0.6], colour: dark })
  spot.box({ material: 'metal', min: [-0.25, 0.4, 0.58], max: [0.25, 0.85, 0.585], colour: cream })
}

function addCabinet(spot: Spot) {
  spot.box({ material: 'plaster', min: [-0.6, -0.2, -0.25], max: [0.6, 0.15, 0.25], colour: concrete })
  spot.box({ material: 'metal', min: [-0.55, 0.15, -0.22], max: [0.55, 1.45, 0.22], colour: white })
  spot.box({ material: 'metal', min: [-0.008, 0.2, 0.22], max: [0.008, 1.4, 0.225], colour: dark })
}

/** Yellow foot with an arrow and a chevron on the tip of an island */
function addIslandPost(spot: Spot) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.42], [0.55, 0.38], [0.62, 0.3], [0.62, 0.02]], sides: 14, colour: yellow })
  spot.tube({ material: 'metal', path: [[0, 0.5, -0.05], [0, 2.75, -0.05]], radii: [0.035, 0.035], sides: 6, colour: steel })
  spot.sign({ name: 'keepRight', from: [-0.32, 2], to: [0.32, 2.64], depth: 0 })
  spot.sign({ name: 'chevron', from: [-0.32, 1.25], to: [0.32, 1.89], depth: 0 })
}

function addGatePillar(spot: Spot) {
  spot.box({ material: 'plaster', min: [-0.5, -0.3, -0.5], max: [0.5, 0.6, 0.5], colour: cream })
  spot.box({ material: 'plaster', min: [-0.4, 0.6, -0.4], max: [0.4, 3.1, 0.4], colour: cream })
  spot.box({ material: 'plaster', min: [-0.55, 3.1, -0.55], max: [0.55, 3.3, 0.55], colour: white })
  spot.turned({ material: 'plaster', at: [0, 0], profile: [[3.3, 0.24], [3.42, 0.1], [3.55, 0.12], [3.8, 0.3], [3.98, 0.27], [4.05, 0.14], [4.2, 0.02]], colour: white })
}

function addFlowerBed(spot: Spot) {
  spot.turned({ material: 'plaster', at: [0, 0], profile: [[-0.1, 2.1], [0.25, 2.1], [0.25, 1.95], [0.18, 1.95]], sides: 24, colour: concrete })
  spot.turned({ material: 'hedge', at: [0, 0], profile: [[0.2, 1.95], [0.3, 0.02]], sides: 24, colour: soil })
  flowers.forEach((colour, i) => spot.turned({ material: 'hedge', at: [0, 0], profile: [[0.3, 1.9 - i * 0.45], [0.42 + i * 0.02, 1.8 - i * 0.45], [0.42 + i * 0.02, 1.55 - i * 0.45], [0.3, 1.45 - i * 0.45]], sides: 24, colour }))
}

function addBikeStand(spot: Spot, design = 0) {
  if (design === 1) return addBikeHoops(spot)
  for (const u of [-1.2, -0.4, 0.4, 1.2]) spot.tube({ material: 'metal', path: [[u, -0.1, -0.35], [u, 0.75, -0.35], [u, 0.8, 0], [u, 0.75, 0.35], [u, -0.1, 0.35]], radii: [0.025, 0.025, 0.025, 0.025, 0.025], sides: 6, colour: steel })
}

/** Three red hoops with a second bar, joined by rails on the ground */
function addBikeHoops(spot: Spot) {
  for (const u of [-0.6, 0, 0.6]) {
    spot.tube({ material: 'metal', path: [[u, 0, -0.3], [u, 0.88, -0.3], [u, 0.95, -0.23], [u, 0.95, 0.23], [u, 0.88, 0.3], [u, 0, 0.3]], radii: [0.028, 0.028, 0.028, 0.028, 0.028, 0.028], sides: 6, colour: hoopRed })
    spot.tube({ material: 'metal', path: [[u, 0.72, -0.3], [u, 0.72, 0.3]], radii: [0.02, 0.02], sides: 5, colour: hoopRed })
  }
  for (const z of [-0.3, 0.3]) spot.box({ material: 'metal', min: [-0.62, 0, z - 0.02], max: [0.62, 0.035, z + 0.02], colour: hoopRed })
}
