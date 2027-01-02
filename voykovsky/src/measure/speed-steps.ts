import type { config } from '../config'

/** What a step of the speed test draws differently from the untouched picture */
export interface SpeedState {
  /** Share of the shown width and height that is drawn */
  scale: number
  /** Names from world/list-layers.ts that are left out of the picture; what is already in the shadow maps stays there */
  hidden: readonly string[]
  /** Leaves out the leaves of the trees and keeps their wood */
  hidesLeaves: boolean
  /** Draws all shadow maps of the sun again in every frame, as the most that walking can ask for */
  redrawsShadows: boolean
  /** Metres per second sideways */
  walk: number
  /** Radians per second around */
  turn: number
  /** Looks this many radians up instead of along the view */
  pitch: number | undefined
  /** Mipmap levels by which the scans of walls, ground, bark and leaves are read coarser: 3 reads an eighth of their width, which shows what smaller or packed textures could gain */
  blur: number
  /** False leaves out every timestamp on the graphics chip, also the one that the page always takes, so only the gap between frames is known */
  isTimed: boolean
  /** Waits with a new frame while the chip still has two */
  isQueued: boolean
  /** Draws every house in the version made for far away */
  hasCoarseHouses: boolean
  /** Samples that find the dark corners; undefined for what the config says */
  occlusionSamples: number | undefined
  /** Frames between two new pictures of the dark corners; undefined for what the config says */
  occlusionEvery: number | undefined
  /** When the leaves of trees are drawn: usual is what the config says, early before all else, late after houses, cars and wood, once without the pass that finds their depth first, farOnce the same for the levels from far on alone, which halves their triangles and lights what they hide of each other, and depthOnly leaves out the lit pass, which shows what each of the two passes costs */
  leaves: 'usual' | 'early' | 'late' | 'once' | 'farOnce' | 'depthOnly'
  /** Share of the distances at which trees get coarser, as if fewer pixels were drawn; undefined for what the drawn pixels say (config.trees.pixels) */
  treeDistances: number | undefined
  /** config.trees.farShares for this step: shares of their metres at which the middle, far and distant levels end; undefined for what the config says */
  farShares: number[] | undefined
  /** False draws the nearest leaf cards with their fold at any distance; only differs where config.trees.flatFrom was set when the page loaded */
  hasFlatCards: boolean
  /** False draws all of the nearest leaves up to the middle level, instead of half as many larger cards; only differs where config.trees.closeFrom was set when the page loaded */
  hasCloseCards: boolean
  /** Leaf clusters on the far side of distant crowns that are left out, as config.treeCost.leafBackCut; undefined for what the config says */
  leafBackCut: number | undefined
  /** False builds the depth pass of leaves with all lights again; undefined for what the config says */
  leafDepthBare: boolean | undefined
  /** Reads of a leaf picture seen from the side and whether two sizes of it are mixed, undefined for what the config says, and mipmap levels by which leaves alone are read coarser, which only shows what sharp reads cost */
  leafAnisotropy: number | undefined
  leafMipBlend: boolean | undefined
  leafBlur: number
  /** Finishing steps without the depth buffers that nothing reads, and without the glow; undefined for what the config says. A change makes all finishing steps anew */
  sparesDepth: boolean | undefined
  hasGlow: boolean | undefined
  /** Our own temporal upscaling (config.upscaling.isFine) or that of three.js; undefined for what the config says. A change makes all finishing steps anew */
  isFine: boolean | undefined
  /** False sorts the squares of houses and ground in every frame, as before */
  skipsStill: boolean
  /** Steps of config.groundCost that differ from the config for this step. The ground is compiled again, and for another anisotropy its scans go to the chip again; storesTone is fixed at loading */
  ground: Partial<Omit<typeof config.groundCost, 'storesTone'>>
  /** Steps of config.corners that differ from the config for this step; a change makes all finishing steps anew */
  corners: Partial<typeof config.corners>
  /** False lets three.js compare every value of every object in every pass, true only what changed; undefined for what the config says */
  skipsUnchanged: boolean | undefined
  /** False asks three.js node by node whether it was called in this pass, true reads its notes; undefined for what the config says. Only matters with skipsUnchanged */
  readsMarks: boolean | undefined
  /** False copies the places of every InstancedMesh after each draw, as three.js does; undefined for what the config says */
  skipsInstanceCopy: boolean | undefined
}

export interface SpeedStep { name: string; change: Partial<SpeedState> }

export const usualState: SpeedState = { scale: 1, hidden: [], hidesLeaves: false, redrawsShadows: false, walk: 0, turn: 0, pitch: undefined, blur: 0, isTimed: true, isQueued: true, hasCoarseHouses: false, occlusionSamples: undefined, occlusionEvery: undefined, leaves: 'usual', treeDistances: undefined, farShares: undefined, hasFlatCards: true, hasCloseCards: true, leafBackCut: undefined, leafDepthBare: undefined, leafAnisotropy: undefined, leafMipBlend: undefined, leafBlur: 0, sparesDepth: undefined, hasGlow: undefined, isFine: undefined, skipsStill: true, ground: {}, corners: {}, skipsUnchanged: undefined, readsMarks: undefined, skipsInstanceCopy: undefined }

const solid = ['buildings', 'ground', 'trees', 'grass', 'cars', 'signs', 'furniture', 'wires', 'leaves', 'snow', 'far']

/** Each is drawn between two untouched pictures, because a phone gets warm and slower while it measures */
export const speedSteps: SpeedStep[] = [
  { name: 'sharp75', change: { scale: 0.75 } },
  { name: 'sharp50', change: { scale: 0.5 } },
  { name: 'sharp25', change: { scale: 0.25 } },
  { name: 'nothing', change: { hidden: [...solid, 'sky'] } },
  { name: 'skyOnly', change: { hidden: solid } },
  { name: 'groundOnly', change: { hidden: [...solid.filter((name) => name !== 'ground'), 'sky'] } },
  { name: 'noTrees', change: { hidden: ['trees'] } },
  { name: 'noLeaves', change: { hidesLeaves: true } },
  { name: 'noGrass', change: { hidden: ['grass'] } },
  { name: 'noGround', change: { hidden: ['ground'] } },
  { name: 'noHouses', change: { hidden: ['buildings'] } },
  { name: 'noCars', change: { hidden: ['cars'] } },
  { name: 'noStreet', change: { hidden: ['furniture', 'wires', 'signs'] } },
  { name: 'noLitter', change: { hidden: ['leaves', 'snow'] } },
  { name: 'noFar', change: { hidden: ['far'] } },
  { name: 'coarseHouses', change: { hasCoarseHouses: true } },
  { name: 'blurTextures', change: { blur: 3 } },
  { name: 'shadows', change: { redrawsShadows: true } },
  { name: 'walking', change: { walk: 2.2 } },
  { name: 'turning', change: { turn: 0.5 } },
  { name: 'lookUp', change: { pitch: 1.4 } },
  { name: 'lookDown', change: { pitch: -1.4 } },
  { name: 'noQueue', change: { isQueued: false } },
  { name: 'noTimers', change: { isTimed: false } },
]

/** Settings that are candidates for phones, each against the picture as the config has it; chosen with &steps=trials. Both values of a setting are in the list, so the table does not depend on which of them the config holds */
export const trialSteps: SpeedStep[] = [
  { name: 'corners16', change: { occlusionSamples: 16 } },
  { name: 'corners8', change: { occlusionSamples: 8 } },
  { name: 'corners12', change: { occlusionSamples: 12 } },
  { name: 'objectsAll', change: { skipsUnchanged: false } },
  { name: 'objectsChanged', change: { skipsUnchanged: true, readsMarks: true } },
  { name: 'nodesAsked', change: { skipsUnchanged: true, readsMarks: false } },
  { name: 'placesCopied', change: { skipsInstanceCopy: false } },
  { name: 'placesKept', change: { skipsInstanceCopy: true } },
  { name: 'pageAsBefore', change: { skipsUnchanged: false, skipsInstanceCopy: false } },
  { name: 'leavesLate', change: { leaves: 'late' } },
  { name: 'leafDepthOnly', change: { leaves: 'depthOnly' } },
  { name: 'sharp60', change: { scale: 0.6, isFine: false } },
  { name: 'sharp67', change: { scale: 0.67, isFine: false } },
  { name: 'fine100', change: { isFine: true } },
  { name: 'fine67', change: { scale: 0.67, isFine: true } },
  { name: 'fine60', change: { scale: 0.6, isFine: true } },
  { name: 'fine50', change: { scale: 0.5, isFine: true } },
  { name: 'together', change: { scale: 0.6, isFine: true, occlusionSamples: 12 } },
]

/** What the ground costs and what its lighter versions gain; chosen with &steps=ground. Lean and full, with and without the walls around level ground, the three anisotropies, noise read or worked out and 3 reads for the edge of the shadow are the candidates; the rest spoils the picture and only shows where the time goes: one read for the shadow, no shade of small roofs and no walls around, one even light from around, then without the scans, without the noise, and one flat colour that leaves only the light */
export const groundSteps: SpeedStep[] = [
  { name: 'groundFull', change: { ground: { skipsUnused: false } } },
  { name: 'groundLean', change: { ground: { skipsUnused: true } } },
  { name: 'groundWalls', change: { ground: { skipsLevelWalls: false } } },
  { name: 'groundNoWalls', change: { ground: { skipsLevelWalls: true } } },
  { name: 'groundReads8', change: { ground: { anisotropy: 8 } } },
  { name: 'groundReads4', change: { ground: { anisotropy: 4 } } },
  { name: 'groundReads2', change: { ground: { anisotropy: 2 } } },
  { name: 'groundNoiseRead', change: { ground: { readsNoise: true } } },
  { name: 'groundNoiseMath', change: { ground: { readsNoise: false } } },
  { name: 'groundShadows3', change: { ground: { shadowSamples: 3 } } },
  { name: 'groundShadows1', change: { ground: { shadowSamples: 1 } } },
  { name: 'groundNoShelters', change: { ground: { skipsShelters: true } } },
  { name: 'groundNoAmbient', change: { ground: { hidesAmbient: true } } },
  { name: 'groundNoScans', change: { ground: { hidesScans: true } } },
  { name: 'groundNoNoise', change: { ground: { hidesNoise: true } } },
  { name: 'groundFlat', change: { ground: { isFlat: true } } },
  { name: 'noGround', change: { hidden: ['ground'] } },
]

/** What could make leaves cheaper, each against the picture as the config has it; chosen with &steps=leaves, and part of the trials too. noLeaves is all that leaves cost, and the steps after it say which of the two leaf passes is the dear one and whether one pass does for all leaves or for those of distant crowns. leafCardsAll, treeLevelsFar and treesAsBefore switch off what phones got to draw fewer triangles (half as many leaf cards from config.trees.closeFrom on, far levels that begin nearer, and both), so a plus there is their gain; the line of leaf triangles gives the counts. Both values of a setting are in the list. The leafReads steps price the reads of leaf pictures: fewer from the side, one size instead of two mixed, and coarser ones, which softens the crowns and is only there to tell what sharp reads cost */
export const leafSteps: SpeedStep[] = [
  { name: 'noLeaves', change: { hidesLeaves: true } },
  { name: 'leavesLate', change: { leaves: 'late' } },
  { name: 'leafDepthOnly', change: { leaves: 'depthOnly' } },
  { name: 'leavesOnce', change: { leaves: 'once' } },
  { name: 'leavesFarOnce', change: { leaves: 'farOnce' } },
  { name: 'leafDepthLit', change: { leafDepthBare: false } },
  { name: 'leafDepthBare', change: { leafDepthBare: true } },
  { name: 'leafCardsFolded', change: { hasFlatCards: false } },
  { name: 'leafCardsAll', change: { hasCloseCards: false } },
  { name: 'treeLevelsFar', change: { farShares: [1, 1, 1] } },
  { name: 'treeLevelsNear', change: { farShares: [0.7, 0.625, 0.643] } },
  { name: 'treesAsBefore', change: { hasCloseCards: false, farShares: [1, 1, 1] } },
  { name: 'treesAt80', change: { treeDistances: 0.8 } },
  { name: 'treesAt60', change: { treeDistances: 0.6 } },
  { name: 'leafBacksKept', change: { leafBackCut: 0 } },
  { name: 'leafBacksCut', change: { leafBackCut: 0.7 } },
  { name: 'leafReadsPlain', change: { leafAnisotropy: 1 } },
  { name: 'leafReadsTwo', change: { leafAnisotropy: 2 } },
  { name: 'leafReadsOneSize', change: { leafMipBlend: false } },
  { name: 'leafReadsCoarse', change: { leafBlur: 1.3 } },
  { name: 'leavesCheap', change: { treeDistances: 0.8, leafBackCut: 0.7 } },
]

const leanest = { isLean: true, levels: 4, slices: 0, follows: false }
/** All samples in every frame, whatever the settings of the device say */
const fullCorners = { occlusionSamples: 16, occlusionEvery: 1 }
const quarterCorners = { corners: { ...leanest, slices: 2, follows: true }, occlusionSamples: 15, occlusionEvery: 2 }

/** What the dark corners cost and what their lighter versions gain; chosen with &steps=corners. Three.js' own step first, then the project's with the same samples, with smaller depth pictures for 2 and for 4 halvings, with two directions instead of three, with 12 samples, and in every 2nd frame with and without following the motion, standing and turning; at last with 2 directions of 5 samples to each side in every 2nd frame, as phones have it. Read the pass of half the drawn size with one channel (r8); the small depth pictures are the pass before it (r32f) */
export const cornerSteps: SpeedStep[] = [
  { name: 'cornersThree', change: { ...fullCorners, corners: { isLean: false, levels: 0, slices: 0, follows: false } } },
  { name: 'cornersLean', change: { ...fullCorners, corners: { ...leanest, levels: 0 } } },
  { name: 'cornersSmall2', change: { ...fullCorners, corners: { ...leanest, levels: 2 } } },
  { name: 'cornersSmall4', change: { ...fullCorners, corners: leanest } },
  { name: 'cornersTwoWays', change: { ...fullCorners, corners: { ...leanest, slices: 2 } } },
  { name: 'cornersSmall12', change: { ...fullCorners, corners: leanest, occlusionSamples: 12 } },
  { name: 'cornersEvery2', change: { ...fullCorners, corners: leanest, occlusionEvery: 2 } },
  { name: 'cornersFollow', change: { ...fullCorners, corners: { ...leanest, follows: true }, occlusionEvery: 2 } },
  { name: 'cornersQuarter', change: quarterCorners },
  { name: 'turning', change: { ...fullCorners, corners: leanest, turn: 0.5 } },
  { name: 'turningFollow', change: { ...quarterCorners, turn: 0.5 } },
]

/** What could make the ground cheaper in the main colour pass, and where its time goes; chosen with &steps=main, nine steps so that two views fit into a minute and a half. Candidates first: the noise of roads and paving read from a layer of the scans instead of worked out, 3 reads for the edge of the sun's shadow on the ground instead of 5, and both together with scans read 4 times from the side instead of 8. Then what spoils the picture and only shows where the time goes: the ground without noise, with one even light in place of all that comes from around (its reads of a list and of the sky), without scans, in one flat colour that leaves only the light, and the picture without the ground and without the houses. The steps of other parts are in the usual set, single settings of the ground in &steps=ground */
export const mainSteps: SpeedStep[] = [
  { name: 'groundNoiseRead', change: { ground: { readsNoise: true } } },
  { name: 'groundShadows3', change: { ground: { shadowSamples: 3 } } },
  { name: 'groundLeanest', change: { ground: { readsNoise: true, shadowSamples: 3, anisotropy: 4 } } },
  { name: 'groundNoNoise', change: { ground: { hidesNoise: true } } },
  { name: 'groundNoAmbient', change: { ground: { hidesAmbient: true } } },
  { name: 'groundNoScans', change: { ground: { hidesScans: true } } },
  { name: 'groundFlat', change: { ground: { isFlat: true } } },
  { name: 'noGround', change: { hidden: ['ground'] } },
  { name: 'noHouses', change: { hidden: ['buildings'] } },
]

const sharedNames = leafSteps.map(({ name }) => name)

export const stepSets = { parts: speedSteps, trials: [...trialSteps.filter(({ name }) => !sharedNames.includes(name)), ...leafSteps], ground: groundSteps, main: mainSteps, leaves: leafSteps, corners: cornerSteps }
