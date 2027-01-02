import { Vector3 } from 'three/webgpu'
import type { TreeSpecies } from './tree-species'
import { addCushions, type Cushion } from './add-cushions'
import { addLimbs } from './add-limbs'
import { createTreeBuffers, type TreeBuffers } from './create-tree-buffers'
import type { LeafBox } from './leaf-boxes'
import { measureSkyLight } from './measure-sky-light'
import { packTreePart, type TreePart } from './pack-tree-part'
import { planCushions } from './plan-cushions'

export interface Limb { points: Vector3[]; radii: number[]; order: number }

export interface Leaf { position: Vector3; direction: Vector3; random: number; light: number }

/** firstLeaf is where the leaves begin in the index of joined levels, which start with their wood, and firstCushion where the snow on them begins, which comes last */
export interface TreeParts { wood: TreePart | undefined; leaves: TreePart; firstLeaf: number; firstCushion: number }

interface Detail { sides: number[]; skipRings: number; keep: number; grow: number; curved: boolean; joined: boolean; picture: 'spray' | 'clump'; snow?: { keep: number; grow: number; isRound?: boolean } }

const up = new Vector3(0, 1, 0)
/** How far close leaf clusters hang down at their tip, 0-1 of their size */
const droop = 0.32
/** How far the sides of a card with a fold stand out from its middle, 0-1 of its size */
const fold = 0.22
const whole: LeafBox = [0, 0, 1, 1]
/** The nearest level once more for config.trees.closeFrom: half as many flat cards, each larger by as much as keeps the cover and the outline of the crown, all the wood with fewer sides and every second ring, and the loads of snow as they are close by, since their shape shows against the sky */
const close: Detail = { sides: [10, 5, 3, 3], skipRings: 2, keep: 0.5, grow: 1.38, curved: false, joined: false, picture: 'spray', snow: { keep: 1, grow: 1, isRound: true } }

/** Sides per limb order, share of leaf clusters kept and their growth; joined levels draw wood and leaves in one go; picture is the leaf picture that the material of the level shows; snow says the same for the loads on the boughs of conifers, which are round on levels with curved cards and where isRound says so */
const details: Record<'near' | 'middle' | 'far' | 'distant' | 'remote' | 'nearShadow' | 'ringShadow' | 'distantShadow', Detail> = {
  near: { sides: [18, 5, 3, 3], skipRings: 1, keep: 1, grow: 1, curved: true, joined: false, picture: 'spray', snow: { keep: 1, grow: 1 } },
  middle: { sides: [7, 4, 3, 0], skipRings: 2, keep: 0.26, grow: 1.85, curved: false, joined: false, picture: 'spray', snow: { keep: 0.5, grow: 1.4 } },
  far: { sides: [5, 3, 0, 0], skipRings: 3, keep: 0.125, grow: 2.55, curved: false, joined: true, picture: 'clump', snow: { keep: 0.24, grow: 1.95 } },
  distant: { sides: [3, 0, 0, 0], skipRings: 6, keep: 0.045, grow: 4, curved: false, joined: true, picture: 'clump', snow: { keep: 0.09, grow: 3 } },
  remote: { sides: [3, 0, 0, 0], skipRings: 12, keep: 0.013, grow: 7.2, curved: false, joined: true, picture: 'clump', snow: { keep: 0.03, grow: 4.6 } },
  nearShadow: { sides: [6, 3, 3, 0], skipRings: 3, keep: 0.17, grow: 1.9, curved: false, joined: true, picture: 'spray' },
  ringShadow: { sides: [4, 0, 0, 0], skipRings: 6, keep: 0.11, grow: 2.5, curved: false, joined: true, picture: 'spray' },
  distantShadow: { sides: [3, 0, 0, 0], skipRings: 6, keep: 0.025, grow: 5.5, curved: false, joined: true, picture: 'spray' },
}

/** Turn a skeleton into one geometry set per detail level, plus light shadow casters; with boxes each leaf card is only as large as the leaves of its picture need, see leaf-boxes.ts. hasClose adds the level between near and middle */
export function meshTree({ species, height, limbs, leaves, boxes, hasClose = false }: { species: TreeSpecies; height: number; limbs: Limb[]; leaves: Leaf[]; boxes?: { spray: LeafBox; clump: LeafBox }; hasClose?: boolean }) {
  const lights = measureSkyLight({ leaves, size: species.leafSize })
  leaves.forEach((leaf, i) => {
    leaf.light = lights[i].light
    // loners go first when the crown is thinned, or they would float where their twigs are no longer drawn
    leaf.random = lights[i].alone ? 1 + leaf.random : leaf.random
  })
  leaves.sort((a, b) => a.random - b.random)
  // trees that shed their needles are bare before it snows
  const cushions = species.leafShape === 'needle' && !species.leafDays ? planCushions({ species, leaves }) : []
  const shared = { species, height, limbs, leaves, cushions, boxes }
  return {
    near: meshDetail({ ...shared, detail: details.near }),
    close: hasClose ? meshDetail({ ...shared, detail: close }) : undefined,
    middle: meshDetail({ ...shared, detail: details.middle }),
    far: meshDetail({ ...shared, detail: details.far }),
    distant: meshDetail({ ...shared, detail: details.distant }),
    remote: meshDetail({ ...shared, detail: details.remote }),
    nearShadow: meshDetail({ ...shared, detail: details.nearShadow }),
    ringShadow: meshDetail({ ...shared, detail: details.ringShadow }),
    distantShadow: meshDetail({ ...shared, detail: details.distantShadow }),
  }
}

function meshDetail({ species, height, limbs, leaves, cushions, detail, boxes }: { species: TreeSpecies; height: number; limbs: Limb[]; leaves: Leaf[]; cushions: Cushion[]; detail: Detail; boxes: { spray: LeafBox; clump: LeafBox } | undefined }): TreeParts {
  const wood = createTreeBuffers()
  addLimbs({ buffers: wood, limbs, species, sides: detail.sides, skipRings: detail.skipRings, height })
  const crown = detail.joined ? wood : createTreeBuffers()
  const firstLeaf = crown.indices.length
  addCrown({ buffers: crown, leaves: leaves.slice(0, Math.ceil(leaves.length * detail.keep)), total: leaves.length, species, height, detail, box: boxes?.[detail.picture] ?? whole })
  const firstCushion = crown.indices.length
  const { snow } = detail
  if (snow) addCushions({ buffers: crown, cushions: cushions.slice(0, Math.ceil(cushions.length * snow.keep)), species, grow: snow.grow, isSimple: !detail.curved && !snow.isRound })
  return { wood: detail.joined ? undefined : packTreePart(wood), leaves: packTreePart(crown), firstLeaf, firstCushion }
}

/** The colour attribute of leaves is sky light, hue shift, rank among all clusters and 0 for "not wood"; box is the part of the leaf picture that a card shows, and the card is as much smaller */
function addCrown({ buffers, leaves, total, species, height, detail, box: [left, top, right, bottom] }: { buffers: TreeBuffers; leaves: Leaf[]; total: number; species: TreeSpecies; height: number; detail: Detail; box: LeafBox }) {
  const { positions, normals, uvs, colours, indices } = buffers
  const size = species.leafSize * detail.grow
  const base = species.crownBase * height
  const middle = new Vector3(0, base + (height - base) * (species.leafShape === 'needle' ? 0.2 : 0.42), 0)
  const columns = detail.curved ? [left, 0.5, right] : [left, right]
  const rows = [top, bottom]
  const hang = species.leafShape === 'needle' ? droop * 0.3 : droop
  leaves.forEach(({ position, direction, random, light }, rank) => {
    const outward = position.clone().sub(middle).normalize()
    // leaves turn their faces up and out, towards the light
    const facing = new Vector3(Math.sin(random * 911), Math.sin(random * 577) * 0.6 + 0.55, Math.cos(random * 733)).addScaledVector(outward, 0.7)
    const side = direction.clone().cross(facing).normalize()
    const face = side.clone().cross(direction).normalize()
    if (face.dot(facing) < 0) face.negate()
    const normal = outward.clone().addScaledVector(face, 0.55).addScaledVector(up, 0.2).normalize()
    const hue = (Math.sin(random * 1543) * 0.5 + 0.5)
    const start = positions.length / 3
    for (const v of rows) {
      for (const u of columns) {
        const lift = detail.curved ? Math.abs(u - 0.5) * 2 * fold : 0
        const p = position.clone().addScaledVector(side, (u - 0.5) * size).addScaledVector(direction, (v - 0.2) * size).addScaledVector(face, lift * size)
        p.y -= Math.pow(Math.max(v - 0.2, 0), 2) * hang * size
        const n = normal.clone().addScaledVector(side, detail.curved ? (0.5 - u) * 0.5 : 0).normalize()
        positions.push(p.x, p.y, p.z)
        normals.push(n.x, n.y, n.z)
        uvs.push(u, v)
        colours.push(light, hue, rank / total, 0)
      }
    }
    for (let row = 0; row < rows.length - 1; row++) {
      for (let i = 0; i < columns.length - 1; i++) {
        const a = start + row * columns.length + i
        const b = a + columns.length
        indices.push(a, a + 1, b + 1, a, b + 1, b)
      }
    }
  })
}
