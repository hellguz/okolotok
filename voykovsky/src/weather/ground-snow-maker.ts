import type { Area, Point2 } from '../world/area'
import { floorHeight } from '../world/floor-height'
import { smoothTracks } from '../world/smooth-tracks'
import { addTrunkCollars } from './add-trunk-collars'
import { bankTrunks } from './bank-trunks'
import { blurField } from './blur-field'
import { coverKerbs, type Kerb } from './cover-kerbs'
import { fieldGrid } from './field-grid'
import { fillBehindWalls } from './fill-behind-walls'
import { findHeapAge } from './find-heap-age'
import { findNearWalls } from './find-near-walls'
import { laySheet } from './lay-sheet'
import { meltRims } from './melt-rims'
import type { Wall } from './list-walls'
import { shapeGroundSnow, type GroundShape } from './shape-ground-snow'
import { SnowBlanket } from './snow-blanket'
import { createSnowField, type SnowField } from './snow-field'
import type { LyingSnow, SnowSheet } from './snow-sheet'
import type { Steps } from './steps'
import { isSwept, sweepTracks, type TrackPiece } from './sweep-tracks'
import { throwClods } from './throw-clods'
import type { Trunk } from './trunk'

/** Passes that round off heaps, and what lies on them */
const softened = { heights: 3, looks: 2 }
/** Metres beside a cell from which trunks still shape the snow in it */
const besideTrunks = 2.5
/** Metres beside a cell from which tracks still shape the snow in it, with the longest piece of one */
const besideTracks = 6

/** Metres above or below the deck of a bridge at which things still count as lying on it */
const onDeckAt = 0.3

/** Joins the snow that fell on the ground of a cell, heaps and traces to one smooth surface */
export class GroundSnowMaker {
  private area: Area
  private walls: Wall[]
  private kerbs: Kerb[]
  private trunks: Trunk[]
  private tracks: TrackPiece[]
  private deckTracks: TrackPiece[]
  private blanket: SnowBlanket

  constructor({ area, walls, trunks }: { area: Area; walls: Wall[]; trunks: Trunk[] }) {
    this.area = area
    this.walls = walls
    this.trunks = trunks
    this.kerbs = area.curbs.flatMap((points) => points.slice(1).map((to, i): Kerb => [points[i], to]))
    const trams = smoothTracks(area.tracks).filter(({ kind }) => kind === 'tram')
    this.tracks = listPieces(trams.filter(({ onDeck }) => !onDeck))
    this.deckTracks = listPieces(trams.filter(({ onDeck }) => onDeck))
    this.blanket = new SnowBlanket({ area, walls })
  }

  /** The snow of the cell that begins at a place; sheets are all that may reach into it, also from beside it */
  *shape({ left, top, snow, sheets }: { left: number; top: number; snow: LyingSnow; sheets: SnowSheet[] }): Steps<GroundShape> {
    const field = createSnowField({ left, top })
    yield
    yield* this.blanket.lay({ field, snow })
    const { up, dirt, blend, bare } = field
    const half = fieldGrid.metres / 2
    const walls = findNearWalls({ walls: this.walls, x: left + half, z: top + half, reach: half + 1.5 })
    yield* laySheets({ sheets: sheets.filter(({ isFine }) => !isFine), field })
    fillBehindWalls({ walls, left, top, fields: [up, dirt, blend, bare] })
    yield
    yield* blurField({ values: up, passes: softened.heights })
    for (const values of [dirt, blend, bare]) yield* blurField({ values, passes: softened.looks })
    yield* meltRims({ field, age: findHeapAge(snow.stores) })
    const trunks = this.trunks.filter((trunk) => Math.max(Math.abs(trunk.x - left - half), Math.abs(trunk.z - top - half)) < half + besideTrunks)
    yield* bankTrunks({ field, trunks })
    yield* laySheets({ sheets: sheets.filter(({ isFine }) => isFine), field })
    yield* coverKerbs({ field, kerbs: this.findNearKerbs({ x: left + half, z: top + half, reach: half + 2 }), area: this.area })
    yield* sweepTracks({ field, pieces: this.tracks.filter(([[x, z]]) => Math.max(Math.abs(x - left - half), Math.abs(z - top - half)) < half + besideTracks) })
    for (const values of [up, dirt, blend, bare]) yield* blurField({ values, passes: 1, isNarrow: true })
    // after the last smoothing, which would make dough of them
    yield* throwClods(field)
    const shape = yield* shapeGroundSnow({ field, walls })
    addTrunkCollars({ field, trunks, shape })
    return shape
  }

  /** Whether trams sweep a thing on the ground, such as the edge of a slab or a sleeper */
  isSwept(place: { x: number; z: number }) {
    return isSwept({ ...place, pieces: this.tracks })
  }

  /** The same on a bridge, where y tells it from what stands below */
  isSweptOnDeck({ x, y, z }: { x: number; y: number; z: number }) {
    return isSwept({ x, z, pieces: this.deckTracks }) && Math.abs(y - floorHeight({ area: this.area, x, z })) < onDeckAt
  }

  private findNearKerbs({ x, z, reach }: { x: number; z: number; reach: number }) {
    return this.kerbs.filter(([[a, b], [c, d]]) => Math.max(a, c) > x - reach && Math.min(a, c) < x + reach && Math.max(b, d) > z - reach && Math.min(b, d) < z + reach)
  }
}

function listPieces(tracks: { points: Point2[] }[]) {
  return tracks.flatMap(({ points }) => points.slice(1).map((to, i): TrackPiece => [points[i], to]))
}

function* laySheets({ sheets, field }: { sheets: SnowSheet[]; field: SnowField }): Steps<void> {
  for (const sheet of sheets) {
    laySheet({ sheet, field })
    yield
  }
}
