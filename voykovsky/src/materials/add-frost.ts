import type { Node } from 'three/webgpu'
import { cameraPosition, float, int, mix, positionWorld, smoothstep, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { findRime, rimeColour } from './find-rime'
import { leafCover, leafCrust } from './leaf-cover'
import { mirrorShare, standingWater } from './standing-water'
import type { Variable } from './variable'

interface FrostyGround {
  /** Metres on the map */
  at: Node<'vec2'>
  ground: { colour: Variable<'vec3'>; rough: Variable<'float'>; gloss: Variable<'float'> }
  shares: { asphalt: Node<'float'>; paving: Node<'float'>; soil: Node<'float'>; lawn: Node<'float'>; tram: Node<'float'> }
  /** 0 in joints, 1 on stones and blade tips */
  height: Node<'float'>
  environment: Environment
}

/** How white frost makes the ground at most: asphalt and stone keep the warmth of the day, grass and loose soil do not */
const most = { asphalt: 0.2, paving: 0.4, soil: 0.5, lawn: 0.58, tram: 0.35 }

/** Lets white crystals grow on the ground, first on what stands out. Call after addWater(), which they do not grow on before it is frozen */
export function addFrost({ at, ground: { colour, rough, gloss }, shares, height, environment }: FrostyGround) {
  const { ice } = environment.uniforms
  const grain = texture(environment.cover.tile, at.div(1.7)).depth(int(0)).toVar()
  const holds = shares.asphalt.mul(most.asphalt).add(shares.paving.mul(most.paving)).add(shares.soil.mul(most.soil)).add(shares.lawn.mul(most.lawn)).add(shares.tram.mul(most.tram))
  const rime = findRime({ environment, place: positionWorld, stray: grain.r }).mul(standingWater.mul(ice.mul(-0.35).add(1)).oneMinus()).toVar()
  // crystals stand upright, so a flat view meets more of them
  const flat = positionWorld.sub(cameraPosition).normalize().y.abs().oneMinus()
  const clumps = smoothstep(0.25, 0.75, grain.a.mul(0.55).add(height.mul(0.45))).mul(0.65).add(0.35)
  const share = rime.mul(mix(holds.mul(clumps), leafCrust, leafCover)).mul(flat.mul(flat).mul(0.5).add(0.75)).clamp().toVar()
  colour.assign(mix(colour, rimeColour, share))
  rough.assign(mix(rough, float(0.85), share))
  gloss.assign(mix(gloss, float(0.5), share))
  mirrorShare.mulAssign(share.oneMinus())
}
