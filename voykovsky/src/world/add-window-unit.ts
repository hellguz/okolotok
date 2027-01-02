import { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'
import type { Layers } from './facade-job'
import { planWindow, type WindowAge, type WindowCell, type WindowType } from './plan-window'
import { packRoom, type RoomKind } from './pack-room'
import { scatter } from './scatter'
import type { WindowDisplay } from './window-display'

export type { RoomKind }

/** Colour, width of the fixed frame and width of the sash */
const looks: Record<WindowAge, { colours: Color[]; frame: number; sash: number }> = {
  white: { colours: ['#dcdcd8', '#d3d3ce', '#e2e1db'].map((c) => new Color(c)), frame: 0.055, sash: 0.055 },
  brown: { colours: ['#4a2f20', '#3b2519', '#5a3a26'].map((c) => new Color(c)), frame: 0.055, sash: 0.055 },
  wood: { colours: ['#b9b4a6', '#6b4a33', '#7a5238', '#c6c1b2'].map((c) => new Color(c)), frame: 0.04, sash: 0.05 },
  steel: { colours: ['#3c4146', '#4a4c4d'].map((c) => new Color(c)), frame: 0.045, sash: 0.035 },
}
/** How far frame and sash stand in front of the glass */
const [frameDepth, sashDepth] = [0.045, 0.06]
/** From afar one plate behind the panes stands for all bars; in a recess it reaches behind the wall and hides the missing sides of the hole */
const plate = { depth: 0.1, recessDepth: 0.2, across: 0.7, up: 0.3 }
/** Depth of the opening behind a tilted sash */
const gapDepth = 0.13

interface Unit { layers: Layers; face: Face; rect: number[]; d: number; colour: Color; data: Color }

/**
 * One window of any kind: frame, sashes and slightly uneven panes; the material shows a room behind them.
 * rect holds u0, u1, y0, y1 on the face, d is the plane of the glass, seed decides everything a household would, unless panes tells how many there are or cells where each one is, as shares of the window;
 * isRecessed tells that the hole loses its sides from afar, display what stands behind a shop window.
 */
export function addWindowUnit({ layers, face, rect, d, type = 'casement', age = 'white', room = 'home', seed, colour, panes, cells, isRecessed = false, display }: { layers: Layers; face: Face; rect: number[]; d: number; type?: WindowType; age?: WindowAge; room?: RoomKind; seed: number; colour?: Color; panes?: [number, number]; cells?: number[][]; isRecessed?: boolean; display?: WindowDisplay }) {
  const [width, height] = [rect[1] - rect[0], rect[3] - rect[2]]
  if (width < 0.1 || height < 0.1) return
  const { colours, frame, sash } = looks[age]
  const data = new Color(width, height, packRoom({ room, seed, display }))
  const unit: Unit = { layers, face, rect, d, data, colour: colour ?? colours[Math.floor(scatter(seed, 11) * colours.length)] }
  addPlate({ unit, isRecessed })
  const parts = planWindow({ type, age, width, height, seed, panes, cells })
  // bars between two cells are shared, so each gives half of them
  for (const [index, cell] of parts.entries()) addCell({ unit, cell, frame: type === 'shopfront' ? 0.05 : frame, sash, seed: seed + index * 0.137 })
}

function addPlate({ unit: { layers: { frame }, face, rect: [u0, u1, y0, y1], d, colour }, isRecessed }: { unit: Unit; isRecessed: boolean }) {
  const { depth, recessDepth, across, up } = plate
  // it must not come out of the next wall
  const [a, b] = isRecessed ? [Math.min(Math.max(u0 - across, 0.05), u0), Math.max(Math.min(u1 + across, face.length - 0.05), u1)] : [u0, u1]
  const [low, high] = isRecessed ? [y0 - up, y1 + up] : [y0, y1]
  const back = d - (isRecessed ? recessDepth : depth)
  frame.standIn(face.point(a, low, back), face.point(b, low, back), face.point(b, high, back), face.point(a, high, back), [0, 0, 1, 0.06], colour)
}

function addCell({ unit, cell, frame, sash, seed }: { unit: Unit; cell: WindowCell; frame: number; sash: number; seed: number }) {
  const { layers, rect, d, colour } = unit
  const [u0, u1, y0, y1] = cell.rect
  const [width, height] = [rect[1] - rect[0], rect[3] - rect[2]]
  const half = frame * 0.55
  const hole = [u0 + (u0 < 0.01 ? frame : half), u1 - (u1 > width - 0.01 ? frame : half), y0 + (y0 < 0.01 ? frame : half), y1 - (y1 > height - 0.01 ? frame : half)]
  const outerRing = addRing({ builder: layers.frame, unit, outer: cell.rect, inner: hole, front: d + frameDepth, back: cell.lean ? d - gapDepth : d, lean: 0 })
  if (!cell.isSash) linkFar({ builder: layers.frame, outer: outerRing, inner: outerRing })
  if (cell.isPanel) return addSmallPlane({ builder: layers.frame, unit, rect: hole, d: d + 0.01, colour })
  if (cell.lean) addSmallPlane({ builder: layers.glass, unit, rect: hole, d: d - gapDepth, colour: unit.data })
  const pane = cell.isSash ? [hole[0] + sash, hole[1] - sash, hole[2] + sash, hole[3] - sash] : hole
  if (cell.isSash) linkFar({ builder: layers.frame, outer: outerRing, inner: addRing({ builder: layers.frame, unit, outer: hole, inner: pane, front: d + sashDepth, back: d, lean: cell.lean }) })
  // panes sit a few millimetres askew, so that neighbours mirror different parts of the sky
  const askew = 0.012 * Math.min(pane[1] - pane[0], 1)
  const depths = [0, 0, cell.lean, cell.lean].map((lean, corner) => d - lean + (scatter(seed, corner) - 0.5) * askew)
  addPlane({ builder: layers.glass, unit, rect: pane, depths, colour: unit.data })
}

/** Plane that the remote version does without */
function addSmallPlane({ builder, unit, rect, d, colour }: { builder: MeshBuilder; unit: Unit; rect: number[]; d: number; colour: Color }) {
  builder.isSmall = true
  addPlane({ builder, unit, rect, depths: [d, d, d, d], colour })
  builder.isSmall = false
}

/** Quad whose uv is the place on the window; depths belong to the lower left, lower right, upper right and upper left corner */
function addPlane({ builder, unit: { face, rect: [u, , y] }, rect: [u0, u1, y0, y1], depths, colour }: { builder: MeshBuilder; unit: Unit; rect: number[]; depths: number[]; colour: Color }) {
  builder.quad(face.point(u + u0, y + y0, depths[0]), face.point(u + u1, y + y0, depths[1]), face.point(u + u1, y + y1, depths[2]), face.point(u + u0, y + y1, depths[3]), [u0, y0, u1, y1], colour)
}

/** One flat ring from the outside of the frame to the pane, over the vertices of the first quads of both rings */
function linkFar({ builder, outer, inner }: { builder: MeshBuilder; outer: number; inner: number }) {
  for (const at of [0, 4, 8, 12]) builder.farQuad(outer + at, outer + at + 1, inner + at + 2, inner + at + 3)
}

/** Front of a frame and its four inner sides; returns the first vertex */
function addRing({ builder, unit: { face, rect: [u, , y], colour }, outer, inner, front, back, lean }: { builder: MeshBuilder; unit: Unit; outer: number[]; inner: number[]; front: number; back: number; lean: number }) {
  const [a, b, c, e] = corners({ face, u, y, rect: outer, d: front, lean })
  const [p, q, r, s] = corners({ face, u, y, rect: inner, d: front, lean })
  const [i, j, k, l] = corners({ face, u, y, rect: inner, d: back, lean })
  const uv = [0, 0, 1, 0.06]
  builder.isFine = true
  const start = builder.quad(a, b, q, p, uv, colour)
  builder.quad(b, c, r, q, uv, colour)
  builder.quad(c, e, s, r, uv, colour)
  builder.quad(e, a, p, s, uv, colour)
  builder.quad(p, q, j, i, uv, colour)
  builder.quad(q, r, k, j, uv, colour)
  builder.quad(r, s, l, k, uv, colour)
  builder.quad(s, p, i, l, uv, colour)
  builder.isFine = false
  return start
}

function corners({ face, u, y, rect: [u0, u1, y0, y1], d, lean }: { face: Face; u: number; y: number; rect: number[]; d: number; lean: number }) {
  return [face.point(u + u0, y + y0, d), face.point(u + u1, y + y0, d), face.point(u + u1, y + y1, d - lean), face.point(u + u0, y + y1, d - lean)]
}
