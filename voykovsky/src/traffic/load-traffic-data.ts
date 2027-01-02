import type { WalkNetworkFile } from '../people/walk-network-file'
import { WalkNetwork } from '../people/walk-network'
import { siteFiles } from '../storage/site-files'
import { workInTurns } from '../work-in-turns'
import type { TrafficFile } from './traffic-file'
import { TrafficNet } from './traffic-net'

/** The lanes of cars and the crossings of people, from the files of scripts/bake-traffic.py and scripts/bake-walks.py; the routes are laid between pictures */
export async function loadTrafficData() {
  const [traffic, walks] = await Promise.all([readTraffic(), readWalks()])
  return { net: await workInTurns(TrafficNet.inSteps(traffic)), network: new WalkNetwork(walks) }
}

async function readTraffic(): Promise<TrafficFile> {
  const response = await siteFiles.load('data/traffic.json')
  if (!response.ok) throw new Error('Lanes of cars are missing, run scripts/bake-traffic.py')
  return response.json()
}

async function readWalks(): Promise<WalkNetworkFile> {
  const response = await siteFiles.load('data/walk-network.json')
  if (!response.ok) throw new Error('Ways of people are missing, run scripts/bake-walks.py')
  return response.json()
}
