/** node --import ./tmp/ts-hook.mjs scripts/simulate-traffic.ts <noon|rush|night|snow|ice|rain> <minutes> [far|stand|walk] [seed] : runs cars with people and trams and checks them */
import { readFileSync, writeFileSync } from 'node:fs'
import { uniform } from 'three/tsl'
import { Color, Group } from 'three/webgpu'
import { GlyphSet } from '../src/signs/glyph-set'
import { planTrams } from '../src/trams/moves/plan-trams'
import { TramTraffic, type TramPlace } from '../src/trams/moves/tram-traffic'
import { tramTypes } from '../src/trams/moves/tram-types'
import { People } from '../src/people/people'
import { WalkNetwork } from '../src/people/walk-network'
import { WalkField } from '../src/people/walk-field'
import { TrafficNet } from '../src/traffic/traffic-net'
import { CarTraffic } from '../src/traffic/car-traffic'
import { TrafficFloor } from '../src/traffic/traffic-floor'
import { carBodies } from '../src/traffic/car-bodies'
import { PeopleNearLanes } from '../src/traffic/people-near-lanes'
import { SharedStreet } from '../src/crowd/shared-street'
import { readDrivingWeather } from '../src/traffic/read-driving-weather'

const [name = 'noon', minutes = '30', view = 'far', seed = '5', from = '0'] = process.argv.slice(2)
const read = (n: string) => JSON.parse(readFileSync(`public/data/${n}.json`, 'utf8'))
const area = read('area')
const network = new WalkNetwork(read('walk-network'))
const field = new WalkField({ pixels: readFileSync(process.env.FIELD ?? '../people-walk/tmp/field.rgb'), stride: 3 })
const fine = { hour: 12, isWeekend: false, temperature: 15, wind: 2, rain: 0, snowfall: 0, ice: 0, puddles: 0, flood: 0, clearedSnow: 0, troddenSnow: 0, drivenSnow: 0, openSnow: 0 }
const kinds: any = {
  noon: [fine, {}], rush: [{ ...fine, hour: 18 }, {}], night: [{ ...fine, hour: 2.5 }, {}],
  snow: [{ ...fine, hour: 17, temperature: -8, snowfall: 0.4, clearedSnow: 0.04, troddenSnow: 0.15, drivenSnow: 0.06, openSnow: 0.45 }, { snow: 0.09 }],
  ice: [{ ...fine, hour: 9, ice: 1, temperature: -4 }, { ice: 1 }], rain: [{ ...fine, hour: 18, rain: 0.8, puddles: 1 }, { wetness: 1 }],
}
const [walkWeather, road] = kinds[name]
const { hour } = walkWeather
const fakes = (known: any) => new Proxy(known, { get: (t, k) => t[k] ?? (t[k] = /olour/.test(String(k)) ? uniform(new Color()) : uniform(0)) })
const environment: any = { settings: { hour }, uniforms: fakes({ streetSnow: uniform(road.snow || road.ice ? 0.05 : 0) }) }
const sight: any = { framesCell: () => false, hidesCylinder: () => false, distanceToCell: () => 30 }
const day = planTrams({ area, kinds: 'both', lengths: { modern: tramTypes.modern.length, old: tramTypes.old.length }, isSlippery: !!(road.snow || road.ice) })
const trams = new TramTraffic({ types: tramTypes, movers: { register: () => ({ headlamps: 0, isBraking: false, remove() {} }) } as any, glyphs: new GlyphSet(read('glyphs')), environment, sight, kinds: 'both', plan: async (i) => planTrams(i), day })
new Group().add(trams.group)
const people = new People({ area, network, field, seed: 11 })
Object.assign(people.weather, walkWeather)
const viewer = people.viewer
const spots: any = { far: [0, 0, 0], stand: [-3.2, 88, 0], lane: [-116, 344, 0], walk: [-120, 300, 0], yard: [100, 0, 0] }
Object.assign(viewer, { x: spots[view][0], z: spots[view][1], heading: 0, y: 1.7, isWalking: view !== 'far' })
const net = new TrafficNet(read('traffic'))
const began = performance.now()
const floor = new TrafficFloor({ net, area })
console.log('floor ms', (performance.now() - began).toFixed(0), 'raised', floor.isRaised.reduce((a, b) => a + b, 0))
const nearLanes = new PeopleNearLanes(people.state)
const cars = new CarTraffic({ net, floor, crossings: network.crossings as any, seed: Number(seed), users: { walking: people.crossings.walking, waiting: people.crossings.waiting, findRoomAhead: (lane) => nearLanes.findRoomAhead(lane), viewer, readTrams: (request) => trams.readAt(request) } })
readDrivingWeather({ road: { wetness: 0, slush: 0, snow: 0, ice: 0, fog: 0, ...road }, into: cars.weather })
cars.followWeather()
cars.hour = hour
cars.density = Number(process.env.DENSITY ?? 1)
const street = new SharedStreet({ people, trams, network })
street.cars = cars
let jumps = trams.jumps
trams.clock.isRunning = true
trams.update(0.01)
people.followWeather(); street.update(); people.settle(); nearLanes.update(); cars.settle()

const boxes = (read('parked-cars').cars as number[][]).map(([x, z, angle, body]) => ({ x, z, heading: -angle, halfLength: carBodies[body % 7].halfLength, halfWidth: carBodies[body % 7].halfWidth - 0.08 }))
const grid = new Map<number, typeof boxes>()
const key = (x: number, z: number) => Math.floor(x / 8) * 10000 + Math.floor(z / 8)
for (const b of boxes) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = key(b.x + i * 8, b.z + j * 8); grid.has(k) ? grid.get(k)!.push(b) : grid.set(k, [b]) }
const step = 1 / 30
const total = Number(minutes) * 60 * 30
const hits = { cars: new Map<string, string>(), parked: new Map<string, string>(), trams: new Map<string, string>(), people: new Map<string, string>(), /** People whom the crowd puts onto a car that is there already */ appeared: new Map<string, string>(), viewer: new Map<string, string>() }
const list: TramPlace[] = []
const last = { x: new Float32Array(256), z: new Float32Array(256), h: new Float32Array(256), v: new Float32Array(256), g: new Uint16Array(256) }
const worst = { jump: 0, turn: 0, brake: 0, push: 0, slowTurn: 0 }
const lastHard: number[] = []
/** Room to parked cars, moving and standing: least, and moments below 0.3, 0.4 and 0.48 m */
const beside = { moving: { least: 9, moments: 0, below: [0, 0, 0] }, standing: { least: 9, moments: 0, below: [0, 0, 0] } }
const tight = new Map<string, number>()
const stuck = new Map<string, number>()
let sum = 0, slowest = 0, driven = 0, seconds = 0, most = 0, counted = 0, hard = 0
const flows: Record<string, number> = { avenue: 0, street: 0, yard: 0 }
const speeds: Record<string, number[]> = { avenue: [0, 0], street: [0, 0], yard: [0, 0] }
const times: number[] = []
const tracks: number[] = []
const seen = new Set<string>()
const oldX = new Float64Array(4096).fill(NaN), oldZ = new Float64Array(4096), born = new Float64Array(4096)
let frame = 0
for (let i = 0; i < total; i++) {
  if (view === 'walk') { const back = Math.floor(i / 1800) % 2; viewer.x += (back ? -1 : 1) * 0.35 * step * 2; viewer.z += (back ? -1 : 1) * 1.1 * step }
  frame = i
  // JUMPS=1 sets the clock of the trams to another minute every five minutes
  if (process.env.JUMPS && i % 9000 === 8999) environment.settings.hour += (i / 9000 | 0) % 2 ? 0.217 : -0.217
  trams.update(step)
  street.update()
  if (jumps !== trams.jumps) cars.clearWay()
  jumps = trams.jumps
  people.update(step)
  for (let p = 0; p < people.state.capacity; p++) { const o = people.state; if (!o.active[p]) { oldX[p] = NaN; continue } if (!(Math.hypot(oldX[p] - o.x[p], oldZ[p] - o.z[p]) < 0.5)) born[p] = i; oldX[p] = o.x[p]; oldZ[p] = o.z[p] }
  if (view !== 'far' && i % 10 === 0) for (let c = 0; c < 256; c++) cars.seen[c] = cars.z[c] < viewer.z && Math.hypot(cars.x[c] - viewer.x, cars.z[c] - viewer.z) < 160 ? 1 : 0
  const t = performance.now()
  nearLanes.update()
  cars.update(step)
  const took = performance.now() - t
  if (i > 300) { sum += took; times.push(took); slowest = Math.max(slowest, took) }
  most = Math.max(most, cars.count); counted += cars.count
  const now = `${(i / 30).toFixed(0)}s`
  for (let c = 0; c < 256; c++) {
    if (cars.route[c] < 0) continue
    const route = net.routes[cars.route[c]]
    const tag = `${c}.${cars.generation[c]}`
    if (!seen.has(tag)) { seen.add(tag); flows[route.kind]++ }
    speeds[route.kind][0] += cars.speed[c] * step; speeds[route.kind][1] += step
    driven += cars.speed[c] * step; seconds += step
    if (last.g[c] === cars.generation[c]) {
      const moved = Math.hypot(cars.x[c] - last.x[c], cars.z[c] - last.z[c])
      worst.jump = Math.max(worst.jump, moved - Math.max(cars.speed[c], last.v[c]) * step)
      const turn = Math.abs(cars.heading[c] - last.h[c])
      worst.turn = Math.max(worst.turn, turn / step)
      if (cars.speed[c] < 0.05) worst.slowTurn = Math.max(worst.slowTurn, turn)
      const acc = (cars.speed[c] - last.v[c]) / step
      if (acc < -4) hard++
      if (process.env.HARD && acc < -4 && !(lastHard[c] > i - 60)) { lastHard[c] = i; const g = (cars as any).dbg?.[c]; console.log('hard', now, c, 'r' + cars.route[c], cars.x[c].toFixed(0), cars.z[c].toFixed(0), 'v', cars.speed[c].toFixed(1), JSON.stringify(g, (_, n) => typeof n === 'number' ? Number.isFinite(n) ? +n.toFixed(1) : 'inf' : n), whoNear(c, g.room)) }
      worst.brake = Math.min(worst.brake, acc); worst.push = Math.max(worst.push, acc)
    }
    last.x[c] = cars.x[c]; last.z[c] = cars.z[c]; last.h[c] = cars.heading[c]; last.v[c] = cars.speed[c]; last.g[c] = cars.generation[c]
    if (process.env.HARD && cars.still[c] > 60 && i % 510 === 0) console.log('stood', now, c, 'r' + cars.route[c], cars.x[c].toFixed(0), cars.z[c].toFixed(0), JSON.stringify((cars as any).dbg?.[c]), whoNear(c, (cars as any).dbg?.[c].room), why(c))
    if (cars.still[c] > 60) stuck.set(tag, Math.max(stuck.get(tag) ?? 0, cars.still[c]))
  }
  for (const part of process.env.TRACE?.split('/') ?? []) { const [f, t, ...ids] = part.split(',').map(Number); if (i / 30 >= f && i / 30 <= t && i % 15 === 0) for (const c of ids) { const r = net.routes[cars.route[c]]; if (r) { const k = (cars as any).claimed[c], q = cars.cell[c]; console.log((i / 30).toFixed(1), c, 'r' + cars.route[c], cars.x[c].toFixed(1), cars.z[c].toFixed(1), 'v', cars.speed[c].toFixed(1), 'cell', q, 'claimed', k, 'gate', (r.at[k] - cars.metres[c]).toFixed(1), 'zone', r.zoneEnd[q], 'join', r.isJoining[q], 'beside', net.beside.starts[r.cells[q] + 1] - net.beside.starts[r.cells[q]], 'letIn', (cars as any).letIn.slice(c * 6, c * 6 + 6).join("/"), why(c), persons(c)) } } }
  if (process.env.HEADS && i % 3600 === 3599) { const kindsNow: any = { avenue: 0, street: 0, yard: 0 }; for (let c = 0; c < 256; c++) if (cars.route[c] >= 0) kindsNow[net.routes[cars.route[c]].kind]++; console.log('-- min', ((i + 1) / 1800).toFixed(0), cars.count, JSON.stringify(kindsNow)); for (let c = 0; c < 256; c++) if (cars.route[c] >= 0 && cars.speed[c] < 1 && cars.still[c] > 8) { const text = why(c); if (Number(/gate (\S+)/.exec(text)![1]) < 2.5) { let behind = 0; for (let d = 0; d < 256; d++) if (cars.route[d] >= 0 && cars.speed[d] < 2 && Math.hypot(cars.x[d] - cars.x[c], cars.z[d] - cars.z[c]) < 60) behind++; console.log('  ', c, 'r' + cars.route[c], cars.x[c].toFixed(0), cars.z[c].toFixed(0), 'still', cars.still[c].toFixed(0), 'slow near', behind, text) } } }
  if (i % 5 === 0) check(now)
  if (process.env.STUCK && i % 30 === 0) for (let c = 0; c < 256; c++) if (cars.route[c] >= 0 && cars.still[c] >= 60 && cars.still[c] < 61) console.log('stuck', (i / 30).toFixed(0), c, 'r' + cars.route[c], cars.x[c].toFixed(0), cars.z[c].toFixed(0), 'cell', cars.cell[c], why(c).slice(0, 200))
  if (i % 15 === 0 && i / 30 >= Number(from) && i / 30 < Number(from) + 240) for (let c = 0; c < 256; c++) if (cars.route[c] >= 0) tracks.push(i / 30, c, cars.x[c], cars.z[c], cars.heading[c], cars.speed[c], cars.body[c], cars.still[c], cars.route[c])
}
writeFileSync(`tmp/tracks-${name}.bin`, Float32Array.from(tracks))
times.sort((a, b) => a - b)
console.log(`== ${name} ${minutes} min, visitor ${view}, seed ${seed}, jumps of the trams ${trams.jumps}, density ${cars.density}`)
console.log('cars at once: mean', (counted / total).toFixed(0), 'most', most, '| trips', JSON.stringify(flows), '| mean km/h', Object.entries(speeds).map(([k, [m, s]]) => `${k} ${(m / Math.max(s, 1) * 3.6).toFixed(0)}`).join(' '))
console.log('cpu ms: mean', (sum / times.length).toFixed(3), 'middle', times[times.length >> 1].toFixed(3), '99 %', times[Math.floor(times.length * 0.99)].toFixed(3), 'most', slowest.toFixed(2))
for (const [what, map] of Object.entries(hits)) console.log('hits', what, map.size, [...map].slice(0, 12).map(([k, v]) => `${k} @${v}`).join(' ; '))
for (const [what, { least, moments, below }] of Object.entries(beside)) console.log('room to parked', what, 'least', least.toFixed(2), 'below .3 .4 .48 m %', below.map((n) => (n / Math.max(moments, 1) * 100).toFixed(2)).join(' '))
console.log('tight spots', tight.size, [...tight].sort((a, b) => a[1] - b[1]).slice(0, 12).map(([k, v]) => `${k}:${v.toFixed(2)}`).join(' '))
console.log('jump beyond speed m', worst.jump.toFixed(3), 'turn rad/s', worst.turn.toFixed(2), 'turn at standstill', worst.slowTurn.toFixed(4), 'brake', worst.brake.toFixed(1), 'push', worst.push.toFixed(1), 'frames harder than 4 m/s2', hard)
const long = [...stuck].filter(([, s]) => s > 90).sort((a, b) => b[1] - a[1])
console.log('stood > 90 s:', long.length, long.slice(0, 10).map(([k, s]) => `${k}:${s.toFixed(0)}`).join(' '))
for (const [tag, s] of long.slice(0, 8)) { const c = Number(tag.split('.')[0]); if (`${c}.${cars.generation[c]}` === tag && cars.route[c] >= 0 && cars.still[c] > 60) console.log('  still there', tag, s.toFixed(0), net.routes[cars.route[c]].kind, 'route', cars.route[c], 'at', cars.x[c].toFixed(1), cars.z[c].toFixed(1), why(c)) }

function why(c: number) {
  const t = cars as any
  const route = net.routes[cars.route[c]]
  const front = cars.metres[c] + carBodies[cars.body[c]].halfLength
  t.findLeader({ car: c, route, front, until: front + 40 })
  const next = t.claimed[c]
  const end = route.zoneEnd[next]
  let reason = ''
  if (end >= 0) {
    if (!t.hasRoomBehind({ car: c, route, front, from: next, end, length: carBodies[cars.body[c]].halfLength * 2 })) reason += ' no room behind'
    for (let i = next; i < end; i++) {
      const cell = route.cells[i]
      for (let m = net.meets.starts[cell]; m < net.meets.starts[cell + 1]; m++) if (t.claims[net.meets.values[m]] > t.hasClaimed(c, net.meets.values[m])) { reason += ` claimed ${net.meets.values[m]}`; break }
      if (route.isJoining[i] && !t.canJoin({ car: c, route, index: i, front, needed: 3, waited: t.waits[c] })) reason += ` cannot join ${cell}`
      if (!t.mayCross({ cell, isEntry: route.isEntry[i] === 1, seconds: 1, waited: 0 })) { const k = net.crossings.values[net.crossings.starts[cell]]; reason += ` crossing ${k} walking ${people.crossings.walking[k]} waiting ${people.crossings.waiting[k]} waited ${t.waits[c].toFixed(0)} green ${cars.lights.greenForCars(k).toFixed(0)}` }
      if (net.rails[cell] && t.tramAt[cell] - t.clock < 10) reason += ' tram'
    }
  }
  if (end >= 0 && cars.still[c] > 60) { const o: number[] = []; for (let i = next; i < end; i++) { const l = net.meets; for (let m = l.starts[route.cells[i]]; m < l.starts[route.cells[i] + 1]; m++) { const q = l.values[m]; if (t.clock - t.asked[q] < 0.25 && t.askedFor[q] > t.waits[c]) o.push(q) } } if (o.length) reason += ` asked ${o.slice(0, 3)}` }
  return `leader ${t.leader} gap ${t.gap.toFixed(1)} gate ${(route.at[next] - front).toFixed(1)}${reason.slice(0, 260)}`
}

function check(now: string) {
  const trammed = trams.readAt({ out: list })
  for (let c = 0; c < 256; c++) {
    if (cars.route[c] < 0) continue
    const a = box(c)
    const tag = `${c}.${cars.generation[c]}`
    const up = cars.isOnBridge(c)
    const place = `${now} ${a.x.toFixed(0)},${a.z.toFixed(0)} v${cars.speed[c].toFixed(1)}`
    for (let d = 0; d < c; d++) if (cars.route[d] >= 0 && cars.isOnBridge(d) === up && Math.hypot(cars.x[d] - a.x, cars.z[d] - a.z) < 6 && gap(a, box(d)) < 0 && !hits.cars.has(`${tag}/${d}`)) hits.cars.set(`${tag}/${d}`, `${place} r${cars.route[c]}/${cars.route[d]} v${cars.speed[d].toFixed(1)}`)
    let room = 9
    for (const b of grid.get(key(a.x, a.z)) ?? []) room = Math.min(room, gap(a, b))
    const share = cars.speed[c] > 0.1 ? beside.moving : beside.standing
    share.moments++
    share.least = Math.min(share.least, room)
    for (let k = 0; k < 3; k++) if (room < [0.3, 0.4, 0.48][k]) share.below[k]++
    if (room < 0.48) { const spot = `${net.routes[cars.route[c]].kind} ${Math.round(a.x / 4) * 4},${Math.round(a.z / 4) * 4}`; tight.set(spot, Math.min(tight.get(spot) ?? 9, room)) }
    for (const b of grid.get(key(a.x, a.z)) ?? []) if (gap(a, b) < -0.03 && !hits.parked.has(`r${cars.route[c]} ${b.x} ${b.z}`)) hits.parked.set(`r${cars.route[c]} ${b.x} ${b.z}`, `${place} ${gap(a, b).toFixed(2)}`)
    if (up) continue
    for (let t = 0; t < trammed; t++) for (const b of list[t].boxes) if (Math.hypot(b.x - a.x, b.z - a.z) < 14 && Math.abs(b.y - floor.height[net.routes[cars.route[c]].cells[cars.cell[c]] * 2]) < 3 && gap(a, b) < 0 && !hits.trams.has(tag)) hits.trams.set(tag, place)
    const s = people.state
    const near = (px: number, pz: number, r: number) => { const dx = px - a.x, dz = pz - a.z, co = Math.cos(a.heading), si = Math.sin(a.heading); return Math.abs(dx * co + dz * si) < a.halfLength + r && Math.abs(dz * co - dx * si) < a.halfWidth - 0.08 + r }
    for (let p = 0; p < s.capacity; p++) if (s.active[p] && s.doorway[p] < 0.5 && s.level[p] !== 1 && Math.abs(s.x[p] - a.x) < 4 && Math.abs(s.z[p] - a.z) < 4 && near(s.x[p], s.z[p], 0.15) && !hits.people.has(`${tag}/${p}`) && !hits.appeared.has(`${tag}/${p}`)) (frame - born[p] <= 5 ? hits.appeared : hits.people).set(`${tag}/${p}`, `${place} walks ${s.speed[p].toFixed(1)} ${rel(a, s.x[p], s.z[p])} bend ${cars.bend[c].toFixed(2)} r${cars.route[c]} cell ${cars.cell[c]} room ${(cars as any).dbg?.[c]?.room?.toFixed(1)} p ${s.x[p].toFixed(1)},${s.z[p].toFixed(1)}`)
    if (view !== 'far' && near(viewer.x, viewer.z, 0.15) && cars.speed[c] > 0.1) hits.viewer.set(tag, place)
  }
}
function box(c: number) { const { halfLength, halfWidth } = carBodies[cars.body[c]]; return { x: cars.x[c], z: cars.z[c], heading: cars.heading[c], halfLength, halfWidth: halfWidth - 0.08 } }
function rel(a: any, x: number, z: number) { const dx = x - a.x, dz = z - a.z, c = Math.cos(a.heading), n = Math.sin(a.heading); return `along ${(dx * c + dz * n).toFixed(1)} side ${(dz * c - dx * n).toFixed(1)} of ${a.halfLength} ${a.halfWidth.toFixed(2)}` }
function gap(p: any, q: any) {
  let best = -99
  for (const h of [p.heading, p.heading + Math.PI / 2, q.heading, q.heading + Math.PI / 2]) {
    const [c, s] = [Math.cos(h), Math.sin(h)]
    const r = (b: any) => Math.abs(Math.cos(b.heading) * c + Math.sin(b.heading) * s) * b.halfLength + Math.abs(-Math.sin(b.heading) * c + Math.cos(b.heading) * s) * b.halfWidth
    best = Math.max(best, Math.abs((p.x - q.x) * c + (p.z - q.z) * s) - r(p) - r(q))
  }
  return best
}

function persons(c: number) {
  const s = people.state
  let text = ''
  for (let p = 0; p < s.capacity; p++) if (s.active[p] && Math.hypot(s.x[p] - cars.x[c], s.z[p] - cars.z[c]) < 6) text += ` | ${p} ${rel(box(c), s.x[p], s.z[p])} v ${s.speed[p].toFixed(1)} level ${s.level[p]} door ${s.doorway[p].toFixed(1)} wish ${(people as any).walk.parts.steering.wishX[p].toFixed(2)},${(people as any).walk.parts.steering.wishZ[p].toFixed(2)} at ${s.x[p].toFixed(2)},${s.z[p].toFixed(2)} room ${(people as any).walk.parts.space.room(0,s.x[p],s.z[p]).toFixed(2)} dir ${(people as any).parties.dirX[s.party[p]].toFixed(2)},${(people as any).parties.dirZ[s.party[p]].toFixed(2)} party ${partyOf(s.party[p])}`
  return text
}

/** who near the front */
function whoNear(c: number, room: number) {
  if (!Number.isFinite(room)) return ''
  const s = people.state, reach = carBodies[cars.body[c]].halfLength + room
  const x = cars.x[c] + Math.cos(cars.heading[c]) * reach, z = cars.z[c] + Math.sin(cars.heading[c]) * reach
  let text = `floor ${floor.height[net.routes[cars.route[c]].cells[cars.cell[c]] * 2].toFixed(1)} up ${cars.isOnBridge(c)} spot ${x.toFixed(1)},${z.toFixed(1)} head ${cars.heading[c].toFixed(2)}`
  for (let p = 0; p < s.capacity; p++) if (s.active[p] && Math.hypot(s.x[p] - x, s.z[p] - z) < 2.2) text += ` | ${p} ${s.x[p].toFixed(1)},${s.z[p].toFixed(1)} level ${s.level[p]} y ${s.y[p].toFixed(1)} v ${s.speed[p].toFixed(1)} door ${s.doorway[p]}`
  return text
}

function partyOf(party: number) {
  const q = (people as any).parties
  return `state ${q.state[party]} ${q.kinds[party]} count ${q.count[party]} held ${q.heldAt[party]} may ${q.mayCross[party]} pause ${q.pause[party].toFixed(0)} timer ${q.timer[party].toFixed(0)} stuck ${q.stuck[party].toFixed(0)}`
}
