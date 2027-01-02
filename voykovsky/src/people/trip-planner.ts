import { local } from '../place/local'
import type { PartyKind } from './party-kinds'
import { peopleSettings } from './people-settings'
import type { WalkingWeather } from './walking-weather'
import type { EndKind } from './walk-network-file'
import type { WalkNetwork } from './walk-network'

/** From where to where, and how often among the trips of these hours */
interface Flow { from: EndKind; to: EndKind; share: number }

const morning: Flow[] = [
  { from: 'home', to: 'metro', share: 5 }, { from: 'home', to: 'tram', share: 1.5 }, { from: 'home', to: 'bus', share: 1.2 }, { from: 'bus', to: 'metro', share: 1 }, { from: 'home', to: 'edge', share: 3 }, { from: 'home', to: 'shop', share: 0.6 },
  { from: 'edge', to: 'metro', share: 2.5 }, { from: 'metro', to: 'edge', share: 1.5 }, { from: 'metro', to: 'door', share: 1.2 }, { from: 'metro', to: 'shop', share: 1 }, { from: 'edge', to: 'edge', share: 1 },
]
const midday: Flow[] = [
  { from: 'home', to: 'shop', share: 3 }, { from: 'shop', to: 'home', share: 3 }, { from: 'home', to: 'edge', share: 1.2 }, { from: 'edge', to: 'home', share: 1.2 }, { from: 'metro', to: 'shop', share: 1.5 }, { from: 'shop', to: 'metro', share: 1.5 },
  { from: 'home', to: 'metro', share: 1 }, { from: 'metro', to: 'home', share: 1 }, { from: 'edge', to: 'metro', share: 1.2 }, { from: 'metro', to: 'edge', share: 1.2 }, { from: 'shop', to: 'shop', share: 1 }, { from: 'edge', to: 'edge', share: 1 },
  { from: 'home', to: 'tram', share: 0.6 }, { from: 'tram', to: 'home', share: 0.6 }, { from: 'home', to: 'bus', share: 0.5 }, { from: 'bus', to: 'home', share: 0.5 },
]
const evening: Flow[] = [
  { from: 'metro', to: 'home', share: 4 }, { from: 'metro', to: 'shop', share: 2 }, { from: 'shop', to: 'home', share: 3 }, { from: 'metro', to: 'edge', share: 2.5 }, { from: 'edge', to: 'home', share: 2 }, { from: 'home', to: 'shop', share: 1.2 },
  { from: 'door', to: 'metro', share: 0.8 }, { from: 'edge', to: 'metro', share: 1 }, { from: 'edge', to: 'edge', share: 1 }, { from: 'tram', to: 'home', share: 1.5 }, { from: 'bus', to: 'home', share: 1.2 }, { from: 'metro', to: 'bus', share: 0.8 },
]
const night: Flow[] = [{ from: 'metro', to: 'home', share: 3 }, { from: 'edge', to: 'home', share: 1.5 }, { from: 'home', to: 'edge', share: 0.7 }, { from: 'edge', to: 'edge', share: 0.6 }]
/** Out for the air, there and back */
const strolls: Flow[] = [{ from: 'home', to: 'bench', share: 3 }, { from: 'home', to: 'edge', share: 1 }, { from: 'edge', to: 'home', share: 1 }, { from: 'home', to: 'shop', share: 0.8 }, { from: 'shop', to: 'home', share: 0.8 }]
const plays: Flow[] = [{ from: 'home', to: 'playground', share: 3 }, { from: 'home', to: 'edge', share: 1 }, { from: 'edge', to: 'home', share: 1 }, { from: 'home', to: 'shop', share: 0.7 }, { from: 'shop', to: 'home', share: 0.7 }]
const dogs: Flow[] = [{ from: 'home', to: 'bench', share: 3 }, { from: 'home', to: 'edge', share: 1 }, { from: 'edge', to: 'home', share: 1 }]

const fromStops: EndKind[] = ['home', 'home', 'home', 'metro', 'shop', 'edge']

/** Metres of the longest walk that has to do with a busy place */
const nearBusy = 260

/** Where a party comes from and where it goes, by hour and by who they are */
export class TripPlanner {
  /** Result of plan(): numbers of ends in the network */
  origin = 0
  goal = 0
  /** Trams come only once a module moves them, see street-traffic.ts */
  hasTrams = false
  private network: WalkNetwork
  private random: () => number
  private byKind = new Map<EndKind, number[]>()
  /** Ends around each busy place, and the share of all trips that has to do with it */
  private busy: { ends: number[]; share: number }[]

  constructor({ network, random }: { network: WalkNetwork; random: () => number }) {
    this.network = network
    this.random = random
    network.ends.forEach(({ kind }, end) => this.byKind.set(kind, [...(this.byKind.get(kind) ?? []), end]))
    const everyone = local.people * Math.max(...peopleSettings.weekday) + local.busy.reduce((sum, { people }) => sum + people, 0)
    this.busy = local.busy.map(({ at, reach, people }) => ({ share: people / everyone, ends: network.ends.flatMap(({ node, kind }, end) => (kind !== 'tram' && kind !== 'bus' && Math.hypot(network.nodeX[node] - at[0], network.nodeZ[node] - at[1]) < reach ? [end] : [])) }))
  }

  /** False if chance found no trip this time; ask again in the next picture */
  plan(kind: PartyKind, weather: WalkingWeather) {
    if (kind !== 'dog' && this.busy.length > 0 && this.planBusy()) return true
    const flow = this.pickFlow(findFlows(kind, weather))
    const from = this.byKind.get(flow.from)
    const to = this.byKind.get(flow.to)
    if (!from || !to) return false
    const longest = kind === 'dog' || flow.to === 'bench' || flow.to === 'playground' ? 260 : 700
    this.origin = from[Math.floor(this.random() * from.length)]
    for (let attempt = 0; attempt < 8; attempt++) {
      this.goal = to[Math.floor(this.random() * to.length)]
      if (this.isTrip(longest)) return true
    }
    return false
  }

  /** A walk to or from a busy place, for as many as it draws */
  private planBusy() {
    let left = this.random()
    for (const { ends, share } of this.busy) {
      left -= share
      if (left >= 0) continue
      const near = ends[Math.floor(this.random() * ends.length)]
      if (near === undefined) throw new Error('A busy place without doors or edges')
      const isStart = this.random() < 0.5
      for (let attempt = 0; attempt < 20; attempt++) {
        const far = Math.floor(this.random() * this.network.ends.length)
        this.origin = isStart ? near : far
        this.goal = isStart ? far : near
        if (this.isStop(far) || this.network.ends[this.origin].kind === 'bench') continue
        if (this.isTrip(nearBusy)) return true
      }
      return false
    }
    return false
  }

  private isStop(end: number) {
    const { kind } = this.network.ends[end]
    return kind === 'tram' || kind === 'bus'
  }

  /** A trip from a given place, for those who get off a tram */
  planFrom(origin: number) {
    this.origin = origin
    for (let attempt = 0; attempt < 60; attempt++) {
      const goals = this.byKind.get(fromStops[Math.floor(this.random() * fromStops.length)])
      if (!goals) continue
      this.goal = goals[Math.floor(this.random() * goals.length)]
      if (this.isTrip(700)) return true
    }
    return false
  }

  private pickFlow(flows: Flow[]) {
    let sum = 0
    for (let i = 0; i < flows.length; i++) sum += this.findShare(flows[i])
    let left = this.random() * sum
    for (let i = 0; i < flows.length; i++) {
      left -= this.findShare(flows[i])
      if (left < 0) return flows[i]
    }
    return flows[0]
  }

  private findShare({ from, to, share }: Flow) {
    return !this.hasTrams && (from === 'tram' || to === 'tram') ? 0 : share
  }

  private isTrip(longest: number) {
    const { ends, nodeX, nodeZ, nodePart } = this.network
    const a = ends[this.origin].node
    const b = ends[this.goal].node
    const distance = Math.hypot(nodeX[a] - nodeX[b], nodeZ[a] - nodeZ[b])
    return nodePart[a] === nodePart[b] && distance > 40 && distance < longest
  }
}

function findFlows(kind: PartyKind, { hour, isWeekend, rain, snowfall, temperature }: WalkingWeather) {
  const isPleasant = rain < 0.05 && snowfall < 0.3 && temperature > -12
  if (kind === 'dog') return dogs
  if (isPleasant && hour > 9 && hour < 21) {
    if (kind === 'elder' || kind === 'elders') return strolls
    if (kind === 'pram' || kind === 'family' || kind === 'parentAndChild' || kind === 'pupils') return plays
  }
  if (hour < 5 || hour >= 23) return night
  if (!isWeekend && hour < 9.5) return morning
  return hour < 16 || isWeekend && hour < 19 ? midday : evening
}
