import { MathUtils } from 'three/webgpu'
import { findBranchLoad } from './find-branch-load'

/** Load at which the first boughs dump theirs in calm frost, and how much earlier a storm and a thaw make them */
const most = { calm: 0.85, storm: 0.2, thaw: 0.2 }

/** What branches carry and how far it once went over the limit */
export interface Branches {
  load: number
  dumped: number
  limit: number
}

/** One step of time for branches, after snow fell or melted there */
export function stepBranches({ branches, depth, wind, temperature }: { branches: Branches; depth: number; wind: number; temperature: number }) {
  const { load } = findBranchLoad({ depths: { branch: depth }, branchLimit: 1 })
  const limit = most.calm - Math.min(wind / 9, 1) * most.storm - MathUtils.clamp(temperature / 3, 0, 1) * most.thaw
  // new snow fills up what was bare
  const bare = Math.min(branches.dumped - Math.max(load - branches.load, 0), load)
  branches.dumped = Math.max(load - limit, bare, 0)
  branches.load = load
  branches.limit = branches.dumped > 0 ? load - branches.dumped : limit
}
