import type { RouteStop, TramRoutes } from '@app/trams/moves/route-list'

const alighting: RouteStop = { name: 'Метро «Войковская» (высадка)', at: [-150.22, -88.64], past: 0 }
/** The inner track of the terminal; lines 27 and 31 have a track of their own in reality, which is not drawn */
const boarding: RouteStop = { name: 'Метро «Войковская»', at: [-225.61, -143.24], past: 2 }
const boardingOuter: RouteStop = { name: 'Метро «Войковская»', at: [-222.54, -144.34], past: 2 }
// the two shelters stand 24 to 31 m past the point of the map
const laneSouth: RouteStop = { name: '1-й Новоподмосковный переулок', at: [-54.65, -45.27], past: 24 }
const laneNorth: RouteStop = { name: '1-й Новоподмосковный переулок', at: [-59.94, -65.14], past: 0 }
const schoolOut: RouteStop = { name: 'Школа имени Зои и Александра Космодемьянских', at: [266.35, -277.95], past: 2 }
const schoolIn: RouteStop = { name: 'Школа имени Зои и Александра Космодемьянских', at: [288.67, -291.6], past: 0 }
const bridgeWest: RouteStop = { name: 'Мост Победы', at: [-160.75, 345.08], past: 2 }
const bridgeEast: RouteStop = { name: 'Мост Победы', at: [-124.01, 338.48], past: 0 }

const paths: TramRoutes['paths'] = {
  eastLoop: { from: 'east', stops: [schoolIn, alighting, boarding, schoolOut], to: 'east' },
  eastWest: { from: 'east', stops: [schoolIn, laneSouth, bridgeWest], to: 'west' },
  westLoopEast: { from: 'west', stops: [bridgeEast, laneNorth, alighting, boarding, schoolOut], to: 'east' },
  westLoopEastOuter: { from: 'west', stops: [bridgeEast, laneNorth, alighting, boardingOuter, schoolOut], to: 'east' },
  westLoop: { from: 'west', stops: [bridgeEast, laneNorth, alighting, boarding, laneSouth, bridgeWest], to: 'west' },
}

const lines: TramRoutes['lines'] = [
  { number: '27', destination: 'м. Войковская', path: 'eastLoop', shift: 0 },
  { number: '23', destination: 'м. Сокол', path: 'eastWest', shift: 2.6 },
  { number: '30', destination: 'ул. Кулакова', path: 'eastWest', shift: 5.3 },
  { number: '23', destination: 'Михалково', path: 'westLoopEast', shift: 1.2 },
  { number: '30', destination: 'Михалково', path: 'westLoopEastOuter', shift: 3.9 },
  { number: '31', destination: 'м. Войковская', path: 'westLoop', shift: 6.4 },
]

const outerTracks: TramRoutes['outerTracks'] = {
  east: {
    into: [[743.14, -503.57], [576.98, -424.73], [562.51, -417.85], [540.38, -407.7], [527.33, -401.59], [446.62, -363.82], [420, -351.54]],
    away: [[420, -348.92], [447.66, -361.55], [503.1, -387.27], [528.43, -399.04], [541.67, -405.18], [578.21, -421.72], [744.75, -500.03]],
  },
  west: {
    into: [[-446.97, 432.46], [-432.59, 423.08], [-416.04, 415.32], [-404.67, 411.72], [-382.11, 407.18], [-341.64, 399.63], [-334.04, 397.96], [-313.25, 393.85], [-256.69, 380]],
    away: [[-272.67, 380], [-314.42, 390.17], [-334.79, 394.22], [-373.32, 401.85], [-382.66, 403.7], [-405.09, 408.78], [-417.68, 412.42], [-434.1, 420.57], [-448.51, 429.87]],
  },
}

const slowPlaces: TramRoutes['slowPlaces'] = [
  { at: [-205, -150], radius: 85, speed: 4.2 },
  { at: [-86, -108], radius: 30, speed: 3.6 },
  { at: [47, 333], radius: 28, speed: 4.2 },
  { at: [67, 255], radius: 20, speed: 6 },
  { at: [10, 336], radius: 14, speed: 6 },
  { at: [7, 91.5], radius: 5, speed: 5.6 },
  { at: [-36, -8.7], radius: 5, speed: 5.6 },
  { at: [256.5, -275], radius: 4, speed: 5.6 },
  { at: [152.6, -226.4], radius: 5, speed: 8.3 },
  { at: [368.5, -326.6], radius: 5, speed: 8.3 },
  { at: [-118.8, 334.4], radius: 4, speed: 5.6 },
  { at: [-167.8, 349.8], radius: 4, speed: 5.6 },
]

const junctions: TramRoutes['junctions'] = [{ at: [-86, -110], radius: 33 }]

export const tramRoutes: TramRoutes = { paths, lines, lastStop: 'Метро «Войковская»', outerTracks, slowPlaces, junctions }
