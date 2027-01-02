import { Color, Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'
import type { StreetMaterial, StreetParts } from '../street/street-parts'
import { addCanopy } from './add-canopy'
import type { PlatformLook, RailwayPlatform } from './railway'

const concrete = new Color('#a8a298')
const wall = new Color('#8f8a81')
const shade = new Color('#5e5a54')
const pillar = new Color('#99948a')
/** Usual high platform: greyish red slabs, grass and dirt in the joint behind them, tiles that have lost their ochre, grey brown stones (Commons 201594813, 201594947) */
const usual: PlatformLook = { bands: [{ to: 0.97, colour: '#75675f', isConcrete: true }, { to: 1, colour: '#45422f', isConcrete: true }], strip: { from: 1, to: 1.55, colour: '#75684c' }, paving: '#6b645c' }
const ridges = 7
const slabThick = 0.24
/** How far the wall stands back under the edge, where someone who fell finds room */
const recess = 0.38

/** Platform with reddish edge slabs, ribbed ochre tiles for the blind and a paved middle */
export function addPlatform({ area, parts, platform }: { area: Area; parts: StreetParts; platform: RailwayPlatform }) {
  const { sections, faces, kind, look = usual } = platform
  for (let i = 1; i < sections.length; i++) for (const edge of [0, 1]) addEdge({ area, parts, sections: [sections[i - 1], sections[i]], edge, hasTrack: faces[edge], isHigh: kind === 'high', look })
  for (let i = 1; i < sections.length; i++) addMiddle({ parts, sections: [sections[i - 1], sections[i]], faces, look })
  addEnd({ area, parts, section: sections[0], isFirst: true })
  addEnd({ area, parts, section: sections[sections.length - 1], isFirst: false })
  for (const [x, z, angle, length] of platform.canopies) addCanopy({ parts, x, z, angle, length, floor: sections[0][4] })
}

/** Point on a cross-section some metres inwards from one of its edges */
function inside({ section: [ax, az, bx, bz, height], edge, inset, lift = 0 }: { section: number[]; edge: number; inset: number; lift?: number }) {
  const share = inset / Math.hypot(bx - ax, bz - az)
  const s = edge === 0 ? share : 1 - share
  return new Vector3(ax + (bx - ax) * s, height + lift, az + (bz - az) * s)
}

/** Quad along one edge; low and high are inset and lift of its two long sides, outer first */
function addBand({ parts, material, sections: [first, last], edge, outer, inner, colour }: { parts: StreetParts; material: StreetMaterial; sections: number[][]; edge: number; outer: [number, number]; inner: [number, number]; colour: Color }) {
  // seen from its track the right-hand edge runs the way of the sections, the other one against it
  const [from, to] = edge === 0 ? [first, last] : [last, first]
  const [a, b, c, d] = [[from, outer], [to, outer], [to, inner], [from, inner]].map(([section, place]) => {
    const [inset, lift] = place
    return inside({ section, edge, inset, lift })
  })
  parts.at({ material, x: a.x, z: a.z }).quad(a, b, c, d, [0, 0, a.distanceTo(b), a.distanceTo(d)], colour)
}

function addEdge({ area, parts, sections, edge, hasTrack, isHigh, look: { bands, strip } }: { look: PlatformLook; area: Area; parts: StreetParts; sections: number[][]; edge: number; hasTrack: boolean; isHigh: boolean }) {
  const common = { parts, sections, edge }
  const [x, z, , , height] = sections[0]
  const drop = groundHeight({ area, x, z }) - 0.1 - height
  const thick = isHigh ? slabThick : height
  addBand({ ...common, material: 'plaster', outer: [0, -thick], inner: [0, 0], colour: concrete })
  if (isHigh) {
    addBand({ ...common, material: 'plaster', outer: [recess, -slabThick], inner: [0, -slabThick], colour: shade })
    addBand({ ...common, material: 'plaster', outer: [recess, drop], inner: [recess, -slabThick], colour: wall })
    addPillar({ ...common, drop })
  }
  if (!hasTrack) return
  let from = 0
  for (const { to, colour, isConcrete } of bands) {
    addBand({ ...common, material: isConcrete ? 'deck' : 'platformPaving', outer: [from, 0], inner: [to, 0], colour: new Color(colour) })
    from = to
  }
  addJoint({ parts, sections, edge, wide: bands[0].to })
  if (!strip) return
  const tile = new Color(strip.colour)
  const wide = (strip.to - strip.from) / ridges
  for (let k = 0; k < ridges; k++) {
    const start = strip.from + k * wide
    addBand({ ...common, material: 'deck', outer: [start, 0], inner: [start + 0.03, 0], colour: tile })
    addBand({ ...common, material: 'deck', outer: [start + 0.03, 0], inner: [start + 0.04, 0.006], colour: tile })
    addBand({ ...common, material: 'deck', outer: [start + 0.04, 0.006], inner: [start + wide - 0.01, 0.006], colour: tile })
    addBand({ ...common, material: 'deck', outer: [start + wide - 0.01, 0.006], inner: [start + wide, 0], colour: tile })
  }
}

/** Dark gaps between the slabs of the edge, which are three metres long */
function addJoint({ parts, sections: [first, last], edge, wide }: { parts: StreetParts; sections: number[][]; edge: number; wide: number }) {
  for (const share of [0.02, 0.52]) {
    const [near, far] = [share, share + 0.0035].map((s) => first.map((value, i) => value + (last[i] - value) * s))
    addBand({ parts, material: 'paint', sections: [near, far], edge, outer: [0.005, 0.003], inner: [wide, 0.003], colour: shade })
    addBand({ parts, material: 'paint', sections: [near, far], edge, outer: [-0.003, -slabThick], inner: [-0.003, 0], colour: shade })
  }
}

function addPillar({ parts, sections: [first, last], edge, drop }: { parts: StreetParts; sections: number[][]; edge: number; drop: number }) {
  const [near, far] = [0.46, 0.54].map((s) => first.map((value, i) => value + (last[i] - value) * s))
  const [a, b, c, d] = [{ section: near, inset: 0.12 }, { section: far, inset: 0.12 }, { section: far, inset: recess }, { section: near, inset: recess }].map(({ section, inset }) => inside({ section, edge, inset }))
  const ring = edge === 0 ? [a, b, c, d] : [b, a, d, c]
  const builder = parts.at({ material: 'plaster', x: a.x, z: a.z })
  for (const [k, j] of [[0, 1], [1, 2], [3, 0]]) {
    const [p, q] = [ring[k], ring[j]]
    builder.quad(p.clone().setY(p.y + drop), q.clone().setY(q.y + drop), q.clone().setY(q.y - slabThick), p.clone().setY(p.y - slabThick), [0, 0, p.distanceTo(q), -drop], pillar)
  }
}

function addMiddle({ parts, sections: [first, last], faces, look: { bands, strip, paving } }: { parts: StreetParts; sections: number[][]; faces: [boolean, boolean]; look: PlatformLook }) {
  const start = strip?.to ?? bands[bands.length - 1].to
  const [right, left] = faces.map((hasTrack) => (hasTrack ? start : 0))
  const [a, b, c, d] = [inside({ section: first, edge: 0, inset: right }), inside({ section: last, edge: 0, inset: right }), inside({ section: last, edge: 1, inset: left }), inside({ section: first, edge: 1, inset: left })]
  parts.at({ material: 'platformPaving', x: a.x, z: a.z }).quad(a, b, c, d, [0, 0, a.distanceTo(b), a.distanceTo(d)], new Color(paving))
}

function addEnd({ area, parts, section, isFirst }: { area: Area; parts: StreetParts; section: number[]; isFirst: boolean }) {
  const [a, b] = [0, 1].map((edge) => inside({ section, edge: isFirst ? 1 - edge : edge, inset: 0 }))
  const foot = groundHeight({ area, x: a.x, z: a.z }) - 0.1
  parts.at({ material: 'plaster', x: a.x, z: a.z }).quad(a.clone().setY(foot), b.clone().setY(foot), b, a, [0, 0, a.distanceTo(b), a.y - foot], wall)
}
