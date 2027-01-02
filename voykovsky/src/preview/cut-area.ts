import type { Area } from '../world/area'
import { isNear, type Circle } from './is-near'

/** The rails and the ground pattern of the tram bed are measured along whole tracks, so these stay whole a bit longer */
const trackMargin = 30

/** The same area with only what stands in one of the circles (everything without circles). Lines and buildings are kept whole or left out; lists that others point into keep their order */
export function cutArea({ area, circles }: { area: Area; circles: Circle[] | undefined }): Area {
  if (!circles) return area
  const { street } = area
  const isSpotNear = (x: number, z: number) => isNear({ circles, points: [[x, z]] })
  const near = new Set(area.buildings.filter(({ rings }) => isNear({ circles, points: rings[0].points, isClosed: true })).map(({ id }) => id))
  // signs, passages and texts count the buildings, so far ones are marked as replaced and stay in the list
  const far = area.buildings.flatMap(({ id }, index) => (near.has(id) ? [] : [index]))
  const tracks = area.tracks.some(({ points }) => isNear({ circles, points, margin: trackMargin })) ? area.tracks : []
  return {
    ...area,
    landmarks: area.landmarks?.filter(({ id }) => isLandmarkNear({ area, id, near })),
    curbs: area.curbs.filter((points) => isNear({ circles, points })),
    marks: area.marks.filter(([x, z, dx, dz, length]) => isNear({ circles, points: [[x - (dx * length) / 2, z - (dz * length) / 2], [x + (dx * length) / 2, z + (dz * length) / 2]] })),
    arrows: area.arrows.filter(([x, z]) => isSpotNear(x, z)),
    medians: area.medians.filter((points) => isNear({ circles, points })),
    lamps: area.lamps.filter(([x, z]) => isSpotNear(x, z)),
    signs: area.signs.filter(([, x, z]) => isSpotNear(x, z)),
    benches: area.benches.filter(([x, z]) => isSpotNear(x, z)),
    tracks,
    sports: area.sports.filter(({ x, z, length }) => isNear({ circles, points: [[x, z]], margin: length / 2 })),
    street: {
      ...street,
      decks: street.decks.filter(({ sections }) => isNear({ circles, points: sections.map(([ax, az, bx, bz]) => [(ax + bx) / 2, (az + bz) / 2]), margin: 15 })),
      masonry: street.masonry.filter((line) => isNear({ circles, points: line.map(([x, z]) => [x, z]) })),
      // a beam runs from column to column
      columns: street.columns.some(([x, z]) => isSpotNear(x, z)) ? street.columns : [],
      deckMarks: street.deckMarks.filter(([x, z]) => isSpotNear(x, z)),
      barriers: street.barriers.filter(({ points }) => isNear({ circles, points })),
      objects: street.objects.filter(([, x, z]) => isSpotNear(x, z)),
      details: street.details.filter(([, x, z]) => isSpotNear(x, z)),
      pavilions: street.pavilions.filter(({ outline }) => isNear({ circles, points: outline, isClosed: true })),
      hedges: street.hedges.filter((points) => isNear({ circles, points })),
      clippedHedges: street.clippedHedges?.filter(({ points }) => isNear({ circles, points })),
      masts: tracks.length > 0 ? street.masts : [],
      cables: street.cables.filter(([ax, az, , bx, bz]) => isNear({ circles, points: [[ax, az], [bx, bz]] })),
      replaced: [...street.replaced, ...far],
    },
  }
}

/** Street furniture made as a landmark has no body and is always kept */
function isLandmarkNear({ area, id, near }: { area: Area; id: string; near: Set<Area['buildings'][number]['id']> }) {
  const bodies = area.buildings.filter(({ landmark }) => landmark === id)
  return bodies.length === 0 || bodies.some((body) => near.has(body.id))
}
