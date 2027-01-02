import place from 'place-data'
import type { TextureName } from '../materials/load-textures'
import type { MoreTrees } from '../place/place-data'

export type LeafShape = 'heart' | 'palmate' | 'oval' | 'pinnate' | 'triangle' | 'needle'

/** How the leafless tree branches; guessed from what photos of the same species in the area show */
export interface Habit {
  /** Colour of the finest twigs */
  colour: string
  /** Colour of the trunk where it differs from summer: damp wood without green light from the leaves is darker and greyer */
  bark?: string
  /** Twigs of a crown of the usual height, and short side shoots on each */
  twigs: number
  shoots: number
  /** How much wider twigs stand in the heart of the crown than at its outside */
  hollow: number
  /** Share of the height up to which the trunk goes on as one, how far it leans against its height, and how crooked all wood is */
  leader: number
  lean: number
  crook: number
  /** Limbs along the trunk, the share of the trunk from which they start, their angle from vertical in degrees, and how steeply they climb */
  limbs: number
  limbsFrom: number
  limbAngle: number
  rise: number
  /** Share of the way to the middle of its twigs that a branch goes before it forks: low forks early and often */
  lead: number
  /** Bend towards the light and by the weight */
  lift: number
  hang: number
  /** Least share of its twigs that a branch hands on at a fork: low keeps one main line, 0.5 forks evenly */
  share: number
  /** Widest angle of a fork, degrees */
  forkAngle: number
  /** Only for crowns that spread from a few forks: how much the way back to the ground counts when a twig joins a branch (high gives many straight limbs, low few winding ones), and how much it avoids growing level or down */
  balance?: number
  climb?: number
  /** Length of the free end of each twig, metres */
  tail: number
}

/** Flowers of a tree in spring */
export interface Flowers {
  /** A raceme is a hanging spike of many small flowers, a corymb a handful of wide ones */
  kind: 'raceme' | 'corymb'
  /** Days of the year on which buds show, all flowers are open, petals begin to fall and are gone; usual for Moscow, not read off photos of one year */
  days: [number, number, number, number]
  /** Metres across one flower */
  size: number
  petal: string
  /** Colour of closed flowers, and a touch of it on open ones */
  bud: string
}

export interface TreeSpecies {
  /** Height of the mature skeleton the other values describe, metres */
  height: number
  /** Heights modelled separately, so young trees are not shrunken old ones, metres */
  sizes: number[]
  /** Different skeletons per size, so neighbours of one species are no copies */
  variants: number
  /** Where the crown starts, 0-1 of the height */
  crownBase: number
  /** Widest crown radius, 0-1 of the height */
  crownRadius: number
  /** Crown width at the bottom, middle and top, 0-1 of crownRadius */
  crownProfile: [number, number, number]
  /** Where between crown base and top the crown is widest, 0-1 */
  crownWidest: number
  stems: number
  /** Radius above the root flare, metres */
  trunkRadius: number
  trunkBend: number
  /** Chance that the trunk splits into two or three steep leaders at the crown base, 0-1 */
  split: number
  /** Extra radius at the ground, 0-1 of the trunk radius */
  rootFlare: number
  /** Limbs growing from the trunk */
  branches: number
  /** Limb angle from vertical at the crown base and at the top, degrees */
  branchAngles: [number, number]
  /** Limb thickness against the trunk where it forks */
  branchThickness: number
  /** Thickest a limb gets, 0-1 of its length */
  limbGirth: number
  /** Positive bends limbs up, negative makes them hang */
  branchLift: number
  branchWander: number
  /** Side branches on each limb and their length against the limb */
  forks: number
  forkLength: number
  /** Leafy twigs on each side branch and their length against that branch */
  twigs: number
  twigLength: number
  /** Positive makes twigs hang */
  twigDroop: number
  leavesPerTwig: number
  /** How far leaf clusters stray from the direction of their twig; low keeps flat, combed sprays */
  leafScatter: number
  /** Size of one leaf cluster, metres */
  leafSize: number
  /** Length of one leaf (whole compound leaf for ash), metres */
  leafLength: number
  /** Leaves drawn on one cluster */
  leafCount: number
  leafShape: LeafShape
  leafColour: string
  /** Colour of sunlight shining through a leaf */
  leafGlow: string
  /** Strength of that light, 0-1 */
  leafTranslucency: number
  leafColourVariation: number
  leafRoughness: number
  /** Days of the year on which buds open, leaves are grown, turn yellow and are gone, guessed from what is usual in Moscow; conifers have none and stay green */
  leafDays?: [number, number, number, number]
  /** Only for trees whose flowers show */
  flowers?: Flowers
  /** Shape without leaves; evergreen conifers have none */
  habit?: Habit
  /** Average colour of the trunk */
  barkColour: string
  /** Colour of the upper trunk and the limbs, where it differs (pine) */
  upperBark?: string
  barkSet: TextureName
  /** Metres covered by one repeat of the scanned bark */
  barkSize: number
  /** Mean brightness of the scan, so barkColour alone sets the colour */
  barkLevel: number
  /** Dark patches on light bark (birch), 0-1 */
  barkMarks: number
}

/** Species common in Moscow yards and squares; tune these to match site photos */
const usualSpecies: Record<string, TreeSpecies> = {
  linden: {
    height: 15, sizes: [6, 10, 15, 21], variants: 3, crownBase: 0.27, crownRadius: 0.33, crownProfile: [0.72, 1, 0.3], crownWidest: 0.36, stems: 1,
    trunkRadius: 0.17, trunkBend: 0.4, split: 0.45, rootFlare: 0.55, branches: 26, branchAngles: [62, 18], branchThickness: 0.42, limbGirth: 0.022, branchLift: 0.3, branchWander: 0.24,
    forks: 6, forkLength: 0.46, twigs: 8, twigLength: 0.5, twigDroop: 0.3, leavesPerTwig: 7, leafScatter: 1.3, leafSize: 0.4, leafLength: 0.085, leafCount: 27, leafShape: 'heart',
    leafColour: '#566a36', leafGlow: '#87a636', leafTranslucency: 0.55, leafColourVariation: 0.1, leafRoughness: 0.6, barkColour: '#4f4942', barkSet: 'bark-linden', barkSize: 1.8, barkLevel: 0.27, barkMarks: 0,
    leafDays: [122, 143, 262, 290],
    habit: { colour: '#4d4540', bark: '#46423e', twigs: 4200, shoots: 3, hollow: 0.2, leader: 0.33, lean: 0.03, crook: 0.75, limbs: 3, limbsFrom: 0.5, limbAngle: 55, rise: 0.75, lead: 0.4, lift: 0.22, hang: 0.03, share: 0.22, forkAngle: 50, balance: 0.42, climb: 0.45, tail: 0.24 },
  },
  maple: {
    height: 15, sizes: [6, 10, 15, 21], variants: 3, crownBase: 0.28, crownRadius: 0.36, crownProfile: [0.66, 1, 0.42], crownWidest: 0.46, stems: 1,
    trunkRadius: 0.17, trunkBend: 0.55, split: 0.7, rootFlare: 0.45, branches: 23, branchAngles: [54, 18], branchThickness: 0.5, limbGirth: 0.022, branchLift: 0.35, branchWander: 0.28,
    forks: 6, forkLength: 0.5, twigs: 8, twigLength: 0.5, twigDroop: 0.12, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.48, leafLength: 0.135, leafCount: 17, leafShape: 'palmate',
    leafColour: '#577536', leafGlow: '#90b43a', leafTranslucency: 0.6, leafColourVariation: 0.13, leafRoughness: 0.55, barkColour: '#565048', barkSet: 'bark-maple', barkSize: 1.8, barkLevel: 0.049, barkMarks: 0,
    leafDays: [113, 138, 258, 290],
    habit: { colour: '#514943', bark: '#4a4743', twigs: 3600, shoots: 3, hollow: 0.2, leader: 0.3, lean: 0.05, crook: 0.6, limbs: 2, limbsFrom: 0.6, limbAngle: 48, rise: 0.9, lead: 0.45, lift: 0.25, hang: 0.02, share: 0.26, forkAngle: 44, balance: 0.4, climb: 0.6, tail: 0.24 },
  },
  birch: {
    height: 16, sizes: [6, 10, 15, 21], variants: 3, crownBase: 0.3, crownRadius: 0.27, crownProfile: [0.72, 1, 0.16], crownWidest: 0.34, stems: 1,
    trunkRadius: 0.15, trunkBend: 0.4, split: 0.12, rootFlare: 0.4, branches: 25, branchAngles: [48, 16], branchThickness: 0.3, limbGirth: 0.022, branchLift: -0.3, branchWander: 0.2,
    forks: 6, forkLength: 0.5, twigs: 8, twigLength: 0.75, twigDroop: 1.5, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.34, leafLength: 0.055, leafCount: 36, leafShape: 'oval',
    leafColour: '#5a7040', leafGlow: '#8caf48', leafTranslucency: 0.6, leafColourVariation: 0.1, leafRoughness: 0.5, barkColour: '#d6d3ca', barkSet: 'bark-birch', barkSize: 1.6, barkLevel: 0.155, barkMarks: 1,
    leafDays: [111, 133, 256, 294],
    habit: { colour: '#443936', twigs: 1900, shoots: 2, hollow: 0.3, leader: 0.93, lean: 0.09, crook: 0.4, limbs: 26, limbsFrom: 0.24, limbAngle: 40, rise: 0.9, lead: 0.45, lift: 0.15, hang: 0.9, share: 0.24, forkAngle: 34, tail: 0.75 },
  },
  ash: {
    height: 15, sizes: [6, 10, 15, 21], variants: 2, crownBase: 0.31, crownRadius: 0.35, crownProfile: [0.55, 1, 0.45], crownWidest: 0.52, stems: 1,
    trunkRadius: 0.17, trunkBend: 0.5, split: 0.5, rootFlare: 0.4, branches: 21, branchAngles: [52, 22], branchThickness: 0.55, limbGirth: 0.022, branchLift: 0.45, branchWander: 0.32,
    forks: 6, forkLength: 0.52, twigs: 10, twigLength: 0.5, twigDroop: 0.35, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.46, leafLength: 0.25, leafCount: 9, leafShape: 'pinnate',
    leafColour: '#5b7240', leafGlow: '#8cb048', leafTranslucency: 0.6, leafColourVariation: 0.12, leafRoughness: 0.55, barkColour: '#5f574c', barkSet: 'bark', barkSize: 2.15, barkLevel: 0.2, barkMarks: 0,
    leafDays: [131, 156, 262, 282],
    habit: { colour: '#56504a', bark: '#4f4b45', twigs: 3000, shoots: 2, hollow: 0.25, leader: 0.36, lean: 0.04, crook: 0.4, limbs: 3, limbsFrom: 0.6, limbAngle: 42, rise: 1, lead: 0.5, lift: 0.28, hang: 0.05, share: 0.24, forkAngle: 38, balance: 0.45, climb: 0.7, tail: 0.22 },
  },
  poplar: {
    height: 22, sizes: [17, 25], variants: 2, crownBase: 0.2, crownRadius: 0.25, crownProfile: [0.62, 1, 0.45], crownWidest: 0.5, stems: 1,
    trunkRadius: 0.46, trunkBend: 0.35, split: 0.4, rootFlare: 0.45, branches: 24, branchAngles: [42, 16], branchThickness: 0.42, limbGirth: 0.022, branchLift: 0.3, branchWander: 0.24,
    forks: 7, forkLength: 0.45, twigs: 10, twigLength: 0.5, twigDroop: 0.2, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.5, leafLength: 0.105, leafCount: 26, leafShape: 'triangle',
    leafColour: '#5a7046', leafGlow: '#7bab38', leafTranslucency: 0.5, leafColourVariation: 0.1, leafRoughness: 0.45, barkColour: '#6a6962', barkSet: 'bark', barkSize: 2.15, barkLevel: 0.2, barkMarks: 0,
    leafDays: [120, 140, 258, 296],
    habit: { colour: '#555048', bark: '#4d4c47', twigs: 5500, shoots: 2, hollow: 0.1, leader: 0.14, lean: 0.07, crook: 0.4, limbs: 3, limbsFrom: 0.6, limbAngle: 28, rise: 2, lead: 0.5, lift: 0.34, hang: 0.02, share: 0.24, forkAngle: 28, balance: 0.8, climb: 1.5, tail: 0.3 },
  },
  /** Old poplar cut back to its main fork, with steep young shoots on the stubs */
  'topped-poplar': {
    height: 15, sizes: [15], variants: 2, crownBase: 0.34, crownRadius: 0.17, crownProfile: [0.9, 1, 0.5], crownWidest: 0.3, stems: 1,
    trunkRadius: 0.3, trunkBend: 0.6, split: 0.6, rootFlare: 0.4, branches: 11, branchAngles: [34, 12], branchThickness: 0.75, limbGirth: 0.05, branchLift: 0.5, branchWander: 0.3,
    forks: 7, forkLength: 0.42, twigs: 4, twigLength: 0.6, twigDroop: -0.5, leavesPerTwig: 4, leafScatter: 1, leafSize: 0.42, leafLength: 0.09, leafCount: 28, leafShape: 'triangle',
    leafColour: '#51693a', leafGlow: '#7bab38', leafTranslucency: 0.5, leafColourVariation: 0.1, leafRoughness: 0.45, barkColour: '#4a443c', barkSet: 'bark', barkSize: 2.15, barkLevel: 0.2, barkMarks: 0,
    leafDays: [120, 140, 258, 296],
    habit: { colour: '#555048', twigs: 1800, shoots: 3, hollow: 0.3, leader: 0.38, lean: 0.04, crook: 0.4, limbs: 5, limbsFrom: 0.62, limbAngle: 40, rise: 1.4, lead: 0.4, lift: 0.4, hang: 0, share: 0.2, forkAngle: 30, balance: 0.6, climb: 1.2, tail: 0.4 },
  },
  /** Young street maple with dark red leaves, along the front of Leningradskoe 8k2 */
  'red-maple': {
    height: 8, sizes: [8], variants: 2, crownBase: 0.4, crownRadius: 0.25, crownProfile: [0.7, 1, 0.4], crownWidest: 0.45, stems: 1,
    trunkRadius: 0.065, trunkBend: 0.25, split: 0.4, rootFlare: 0.3, branches: 15, branchAngles: [56, 20], branchThickness: 0.5, limbGirth: 0.022, branchLift: 0.35, branchWander: 0.3,
    forks: 5, forkLength: 0.5, twigs: 3, twigLength: 0.5, twigDroop: 0.12, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.36, leafLength: 0.1, leafCount: 16, leafShape: 'palmate',
    leafColour: '#35262a', leafGlow: '#5a2a2e', leafTranslucency: 0.4, leafColourVariation: 0.08, leafRoughness: 0.5, barkColour: '#6a6359', barkSet: 'bark-maple', barkSize: 1.8, barkLevel: 0.049, barkMarks: 0,
    leafDays: [122, 142, 270, 296],
    habit: { colour: '#4d3e3b', twigs: 1200, shoots: 3, hollow: 0.3, leader: 0.42, lean: 0.02, crook: 0.3, limbs: 5, limbsFrom: 0.7, limbAngle: 45, rise: 1, lead: 0.45, lift: 0.28, hang: 0, share: 0.24, forkAngle: 40, balance: 0.5, climb: 0.8, tail: 0.2 },
  },
  spruce: {
    height: 13, sizes: [3.5, 6, 10, 16], variants: 1, crownBase: 0.05, crownRadius: 0.21, crownProfile: [1, 0.62, 0.02], crownWidest: 0.42, stems: 1,
    trunkRadius: 0.15, trunkBend: 0.12, split: 0, rootFlare: 0.5, branches: 96, branchAngles: [100, 52], branchThickness: 0.22, limbGirth: 0.022, branchLift: 0.16, branchWander: 0.06,
    forks: 12, forkLength: 0.36, twigs: 0, twigLength: 0, twigDroop: 0.35, leavesPerTwig: 17, leafScatter: 0.75, leafSize: 0.31, leafLength: 0.021, leafCount: 15, leafShape: 'needle',
    leafColour: '#586b4e', leafGlow: '#66803f', leafTranslucency: 0.2, leafColourVariation: 0.08, leafRoughness: 0.7, barkColour: '#54463b', barkSet: 'bark-spruce', barkSize: 1.5, barkLevel: 0.07, barkMarks: 0,
  },
  /** Self-sown ash-leaved maple: a few leaning stems and a crown almost as wide as high */
  boxelder: {
    height: 8, sizes: [6, 10], variants: 2, crownBase: 0.2, crownRadius: 0.42, crownProfile: [0.7, 1, 0.5], crownWidest: 0.45, stems: 3,
    trunkRadius: 0.11, trunkBend: 0.7, split: 0.5, rootFlare: 0.4, branches: 20, branchAngles: [60, 32], branchThickness: 0.55, limbGirth: 0.022, branchLift: 0.3, branchWander: 0.42,
    forks: 5, forkLength: 0.5, twigs: 4, twigLength: 0.5, twigDroop: 0.35, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.46, leafLength: 0.18, leafCount: 14, leafShape: 'pinnate',
    leafColour: '#5b7437', leafGlow: '#8cae40', leafTranslucency: 0.6, leafColourVariation: 0.13, leafRoughness: 0.55, barkColour: '#4f4539', barkSet: 'bark', barkSize: 1.6, barkLevel: 0.2, barkMarks: 0,
    leafDays: [112, 136, 262, 290],
    habit: { colour: '#504b43', twigs: 1300, shoots: 2, hollow: 0.4, leader: 0.24, lean: 0.12, crook: 0.6, limbs: 1, limbsFrom: 0.6, limbAngle: 50, rise: 0.8, lead: 0.42, lift: 0.18, hang: 0.12, share: 0.24, forkAngle: 48, balance: 0.35, climb: 0.3, tail: 0.3 },
  },
  chestnut: {
    height: 13, sizes: [9, 14], variants: 2, crownBase: 0.24, crownRadius: 0.36, crownProfile: [0.85, 1, 0.45], crownWidest: 0.36, stems: 1,
    trunkRadius: 0.21, trunkBend: 0.35, split: 0.5, rootFlare: 0.4, branches: 27, branchAngles: [68, 24], branchThickness: 0.45, limbGirth: 0.022, branchLift: 0.1, branchWander: 0.24,
    forks: 6, forkLength: 0.48, twigs: 8, twigLength: 0.45, twigDroop: 0.35, leavesPerTwig: 6, leafScatter: 1.2, leafSize: 0.58, leafLength: 0.24, leafCount: 14, leafShape: 'palmate',
    leafColour: '#4f7034', leafGlow: '#8cb43c', leafTranslucency: 0.6, leafColourVariation: 0.1, leafRoughness: 0.55, barkColour: '#4a4b44', barkSet: 'bark-maple', barkSize: 1.8, barkLevel: 0.049, barkMarks: 0,
    leafDays: [117, 137, 256, 290],
    habit: { colour: '#4a423d', twigs: 2200, shoots: 2, hollow: 0.4, leader: 0.36, lean: 0.02, crook: 0.45, limbs: 4, limbsFrom: 0.55, limbAngle: 58, rise: 0.7, lead: 0.45, lift: 0.3, hang: 0.1, share: 0.25, forkAngle: 48, balance: 0.4, climb: 0.4, tail: 0.18 },
  },
  'bird-cherry': {
    height: 6, sizes: [6], variants: 1, crownBase: 0.18, crownRadius: 0.38, crownProfile: [0.6, 1, 0.55], crownWidest: 0.55, stems: 4,
    trunkRadius: 0.06, trunkBend: 0.4, split: 0, rootFlare: 0.3, branches: 24, branchAngles: [50, 24], branchThickness: 0.55, limbGirth: 0.022, branchLift: 0.35, branchWander: 0.3,
    forks: 5, forkLength: 0.5, twigs: 4, twigLength: 0.5, twigDroop: 0.3, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.34, leafLength: 0.085, leafCount: 23, leafShape: 'oval',
    leafColour: '#4c6e3a', leafGlow: '#80ac42', leafTranslucency: 0.55, leafColourVariation: 0.1, leafRoughness: 0.55, barkColour: '#4d463f', barkSet: 'bark-linden', barkSize: 1.4, barkLevel: 0.27, barkMarks: 0,
    leafDays: [107, 129, 256, 284],
    flowers: { kind: 'raceme', days: [119, 125, 135, 143], size: 0.017, petal: '#dfddd0', bud: '#bcc59a' },
    habit: { colour: '#453d39', twigs: 1100, shoots: 2, hollow: 0.3, leader: 0.22, lean: 0.1, crook: 0.45, limbs: 0, limbsFrom: 0.5, limbAngle: 40, rise: 1, lead: 0.42, lift: 0.18, hang: 0.08, share: 0.24, forkAngle: 42, balance: 0.45, climb: 0.6, tail: 0.24 },
  },
  pine: {
    height: 18, sizes: [12, 19], variants: 2, crownBase: 0.55, crownRadius: 0.19, crownProfile: [0.75, 1, 0.5], crownWidest: 0.45, stems: 1,
    trunkRadius: 0.19, trunkBend: 0.95, split: 0.15, rootFlare: 0.25, branches: 17, branchAngles: [78, 34], branchThickness: 0.45, limbGirth: 0.03, branchLift: 0.35, branchWander: 0.4,
    forks: 8, forkLength: 0.45, twigs: 6, twigLength: 0.5, twigDroop: -0.3, leavesPerTwig: 5, leafScatter: 1.2, leafSize: 0.36, leafLength: 0.055, leafCount: 11, leafShape: 'needle',
    leafColour: '#5c7350', leafGlow: '#6f8a48', leafTranslucency: 0.2, leafColourVariation: 0.08, leafRoughness: 0.7, barkColour: '#5a4c47', upperBark: '#a2673f', barkSet: 'bark-spruce', barkSize: 1.5, barkLevel: 0.07, barkMarks: 0,
  },
  /** Slim spruce of the park with a bare lower trunk */
  'old-spruce': {
    height: 18, sizes: [18], variants: 2, crownBase: 0.2, crownRadius: 0.14, crownProfile: [0.9, 0.8, 0.03], crownWidest: 0.35, stems: 1,
    trunkRadius: 0.2, trunkBend: 0.28, split: 0, rootFlare: 0.65, branches: 80, branchAngles: [108, 58], branchThickness: 0.2, limbGirth: 0.022, branchLift: 0.12, branchWander: 0.1,
    forks: 9, forkLength: 0.38, twigs: 0, twigLength: 0, twigDroop: 0.5, leavesPerTwig: 15, leafScatter: 0.6, leafSize: 0.34, leafLength: 0.021, leafCount: 15, leafShape: 'needle',
    leafColour: '#4f6048', leafGlow: '#5a7238', leafTranslucency: 0.2, leafColourVariation: 0.08, leafRoughness: 0.7, barkColour: '#4f443b', barkSet: 'bark-spruce', barkSize: 1.5, barkLevel: 0.07, barkMarks: 0,
  },
  shrub: {
    height: 2.4, sizes: [2.4], variants: 2, crownBase: 0.06, crownRadius: 0.62, crownProfile: [0.8, 1, 0.6], crownWidest: 0.45, stems: 7,
    trunkRadius: 0.022, trunkBend: 0.2, split: 0, rootFlare: 0.1, branches: 14, branchAngles: [56, 24], branchThickness: 0.6, limbGirth: 0.022, branchLift: 0.3, branchWander: 0.3,
    forks: 5, forkLength: 0.5, twigs: 3, twigLength: 0.6, twigDroop: 0.1, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.2, leafLength: 0.045, leafCount: 22, leafShape: 'oval',
    leafColour: '#4d6a2f', leafGlow: '#7bab38', leafTranslucency: 0.5, leafColourVariation: 0.13, leafRoughness: 0.55, barkColour: '#5c4f43', barkSet: 'bark-maple', barkSize: 1.8, barkLevel: 0.049, barkMarks: 0,
    leafDays: [114, 135, 274, 308],
    habit: { colour: '#4e453d', twigs: 520, shoots: 1, hollow: 0, leader: 0.12, lean: 0.1, crook: 0.4, limbs: 0, limbsFrom: 0.5, limbAngle: 35, rise: 1, lead: 0.42, lift: 0.15, hang: 0.05, share: 0.26, forkAngle: 38, balance: 0.6, climb: 0.6, tail: 0.14 },
  },
  /** Tall larch of the garden: a straight trunk up to the top, and level, drooping branches with tufts of soft needles */
  larch: {
    height: 18, sizes: [18], variants: 2, crownBase: 0.28, crownRadius: 0.2, crownProfile: [0.9, 0.85, 0.08], crownWidest: 0.3, stems: 1,
    trunkRadius: 0.2, trunkBend: 0.2, split: 0, rootFlare: 0.5, branches: 62, branchAngles: [98, 56], branchThickness: 0.2, limbGirth: 0.02, branchLift: 0.12, branchWander: 0.16,
    forks: 9, forkLength: 0.36, twigs: 0, twigLength: 0, twigDroop: 0.6, leavesPerTwig: 10, leafScatter: 0.8, leafSize: 0.34, leafLength: 0.03, leafCount: 14, leafShape: 'needle',
    leafColour: '#62793f', leafGlow: '#86a644', leafTranslucency: 0.35, leafColourVariation: 0.08, leafRoughness: 0.65, barkColour: '#5b5148', barkSet: 'bark', barkSize: 1.6, barkLevel: 0.2, barkMarks: 0,
    leafDays: [114, 136, 270, 305],
    habit: { colour: '#50453c', bark: '#4a443f', twigs: 2600, shoots: 3, hollow: 0, leader: 0.97, lean: 0.015, crook: 0.7, limbs: 84, limbsFrom: 0.2, limbAngle: 80, rise: -0.08, lead: 0.36, lift: 0.12, hang: 0.25, share: 0.2, forkAngle: 60, tail: 0.3 },
  },
  // a cherry or pear planted along a street: the leaves and bark of the bird-cherry on one bare stem, steep limbs fanning into an upright oval
  'street-cherry': {
    height: 7, sizes: [7], variants: 2, crownBase: 0.33, crownRadius: 0.27, crownProfile: [0.45, 1, 0.6], crownWidest: 0.6, stems: 1,
    trunkRadius: 0.085, trunkBend: 0.25, split: 0.6, rootFlare: 0.35, branches: 20, branchAngles: [42, 14], branchThickness: 0.5, limbGirth: 0.022, branchLift: 0.35, branchWander: 0.24,
    forks: 5, forkLength: 0.45, twigs: 4, twigLength: 0.5, twigDroop: 0.15, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.34, leafLength: 0.085, leafCount: 23, leafShape: 'oval',
    leafColour: '#4c6e3a', leafGlow: '#80ac42', leafTranslucency: 0.55, leafColourVariation: 0.1, leafRoughness: 0.55, barkColour: '#4d463f', barkSet: 'bark-linden', barkSize: 1.4, barkLevel: 0.27, barkMarks: 0,
    leafDays: [107, 129, 256, 284],
    habit: { colour: '#453d39', twigs: 1200, shoots: 2, hollow: 0.3, leader: 0.36, lean: 0.02, crook: 0.35, limbs: 5, limbsFrom: 0.8, limbAngle: 34, rise: 1.2, lead: 0.45, lift: 0.28, hang: 0.02, share: 0.24, forkAngle: 36, balance: 0.5, climb: 1, tail: 0.22 },
  },
  /** Column of steep limbs hugging the trunk, leafy almost to the ground; only male trees are planted, so it sheds no fluff */
  'lombardy-poplar': {
    height: 28, sizes: [28], variants: 2, crownBase: 0.07, crownRadius: 0.125, crownProfile: [0.62, 1, 0.42], crownWidest: 0.45, stems: 1,
    trunkRadius: 0.42, trunkBend: 0.2, split: 0.25, rootFlare: 0.5, branches: 44, branchAngles: [30, 12], branchThickness: 0.35, limbGirth: 0.02, branchLift: 0.45, branchWander: 0.16,
    forks: 6, forkLength: 0.42, twigs: 6, twigLength: 0.5, twigDroop: -0.3, leavesPerTwig: 6, leafScatter: 1.1, leafSize: 0.5, leafLength: 0.09, leafCount: 26, leafShape: 'triangle',
    leafColour: '#5a7046', leafGlow: '#7bab38', leafTranslucency: 0.5, leafColourVariation: 0.1, leafRoughness: 0.45, barkColour: '#6a6962', barkSet: 'bark', barkSize: 2.15, barkLevel: 0.2, barkMarks: 0,
    leafDays: [115, 135, 262, 300],
    habit: { colour: '#555048', bark: '#4d4c47', twigs: 5000, shoots: 2, hollow: 0.1, leader: 0.6, lean: 0.02, crook: 0.25, limbs: 12, limbsFrom: 0.1, limbAngle: 18, rise: 2, lead: 0.5, lift: 0.4, hang: 0, share: 0.24, forkAngle: 20, balance: 0.8, climb: 1.5, tail: 0.3 },
  },
}

/** Species that only some places have, as every species costs each place two pictures of its leaves */
const moreSpecies: Record<MoreTrees, TreeSpecies> = {
  /** Old apple tree of a garden: a short crooked trunk and a low crown as wide as it is high. Leaves and bark as on the bird-cherry, a little smaller */
  apple: {
    height: 4.2, sizes: [4.2], variants: 2, crownBase: 0.26, crownRadius: 0.48, crownProfile: [0.75, 1, 0.6], crownWidest: 0.45, stems: 1,
    trunkRadius: 0.1, trunkBend: 0.7, split: 0.7, rootFlare: 0.35, branches: 20, branchAngles: [72, 30], branchThickness: 0.6, limbGirth: 0.028, branchLift: 0.3, branchWander: 0.42,
    forks: 6, forkLength: 0.5, twigs: 4, twigLength: 0.42, twigDroop: 0.3, leavesPerTwig: 6, leafScatter: 1.3, leafSize: 0.3, leafLength: 0.075, leafCount: 23, leafShape: 'oval',
    leafColour: '#56733f', leafGlow: '#8ab148', leafTranslucency: 0.55, leafColourVariation: 0.1, leafRoughness: 0.6, barkColour: '#5a5148', barkSet: 'bark-linden', barkSize: 1.2, barkLevel: 0.27, barkMarks: 0,
    leafDays: [110, 134, 262, 290],
    flowers: { kind: 'corymb', days: [121, 125, 137, 143], size: 0.04, petal: '#e4dad4', bud: '#cf7f92' },
    habit: { colour: '#4b423c', twigs: 1000, shoots: 2, hollow: 0.2, leader: 0.26, lean: 0.08, crook: 0.8, limbs: 4, limbsFrom: 0.7, limbAngle: 58, rise: 0.5, lead: 0.4, lift: 0.3, hang: 0.12, share: 0.3, forkAngle: 52, balance: 0.35, climb: 0.3, tail: 0.16 },
  },
  /** Garden thuja: an egg of steep soft sprays down to the ground, greener and denser than a spruce */
  thuja: {
    height: 3.5, sizes: [2.6, 3.8], variants: 2, crownBase: 0.02, crownRadius: 0.25, crownProfile: [0.8, 1, 0.12], crownWidest: 0.3, stems: 1,
    trunkRadius: 0.05, trunkBend: 0.05, split: 0, rootFlare: 0.3, branches: 84, branchAngles: [58, 14], branchThickness: 0.3, limbGirth: 0.018, branchLift: 0.5, branchWander: 0.14,
    forks: 6, forkLength: 0.5, twigs: 0, twigLength: 0, twigDroop: -0.5, leavesPerTwig: 7, leafScatter: 0.9, leafSize: 0.24, leafLength: 0.017, leafCount: 17, leafShape: 'needle',
    leafColour: '#5f7a3c', leafGlow: '#83a040', leafTranslucency: 0.28, leafColourVariation: 0.1, leafRoughness: 0.7, barkColour: '#5f4c3e', barkSet: 'bark-spruce', barkSize: 1, barkLevel: 0.07, barkMarks: 0,
  },
  /** Pine on the rock of Helsinki: a broad dark crown from the middle of the trunk on, dull red bark above (photos 2559170891169567 and 948621438206860) */
  'forest-pine': {
    height: 15, sizes: [9, 15], variants: 2, crownBase: 0.4, crownRadius: 0.22, crownProfile: [0.8, 1, 0.42], crownWidest: 0.42, stems: 1,
    trunkRadius: 0.17, trunkBend: 0.6, split: 0.12, rootFlare: 0.3, branches: 21, branchAngles: [84, 34], branchThickness: 0.36, limbGirth: 0.026, branchLift: 0.3, branchWander: 0.34,
    forks: 8, forkLength: 0.48, twigs: 5, twigLength: 0.5, twigDroop: -0.25, leavesPerTwig: 5, leafScatter: 1.2, leafSize: 0.6, leafLength: 0.055, leafCount: 24, leafShape: 'needle',
    leafColour: '#4d6447', leafGlow: '#64803f', leafTranslucency: 0.18, leafColourVariation: 0.08, leafRoughness: 0.7, barkColour: '#4d443f', upperBark: '#84583e', barkSet: 'bark-spruce', barkSize: 1.5, barkLevel: 0.07, barkMarks: 0,
  },
}

/** All species of the place by their names; the further ones come last, as trees are planned in this order and would change otherwise */
export const treeSpecies: Record<string, TreeSpecies> = { ...usualSpecies, ...Object.fromEntries((place.moreTrees ?? []).map((name) => [name, moreSpecies[name]])) }
