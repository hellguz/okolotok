import type { PlaceParts } from '@app/place/place-parts'
import { tramRoutes } from './tram-routes'

const parts: PlaceParts = {
  trams: tramRoutes,
  tramBed: { west: -190, smoothWest: -85, smoothNorth: -97, platform: { north: -172, south: -122 } },
  // the striped path in photo 134286138658282; the same line is in scripts/bake-area.py
  boulevard: { line: [[-396, 10], [-358, -0.5], [-322, -22]], turn: -15 },
  houses: {
    tramPavilion: 391198583,
    // the former cinema, whose street front (its last wall) and plain white side are known from photos
    cinema: { id: 28609004, frontEdge: 7, sideEdge: 6, sideWall: '#d9d7d0' },
    // grey brick shed beside the yard entrance at Ленинградское шоссе 8 к2; its gate is put on the end towards the asphalt and a door on the yard side
    shed: { id: 386148495, gateEdge: 1, doorEdge: 2 },
  },
  // the garden of 1-й Новоподмосковный 4
  surveyedYards: [[[-26, -12], [13, -26], [55, 61], [16, 79]]],
  secondShopWestOf: -200,
}
export default parts
