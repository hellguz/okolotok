import type { Node } from 'three/webgpu'
import { float, floor, Fn, fract, If, int, mix, positionWorld, select, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { isOpen } from '../weather/is-open'
import { readSoil } from '../weather/read-soil'
import type { TrackMap } from './create-track-map'
import { findSnowGrime } from './find-snow-grime'
import { findTramSnow } from './find-tram-snow'
import { findBesideTracks } from './locate-track'
import { snowTileWidth } from './snow-look'

/** Metres of the pictures of drifts and of waves, as on the ground (materials/lay-snow.ts) */
const driftWidth = 23
const waveTile: [number, number] = [8.5, 15]
/** Colours of grit and of soil on snow, how dirty the packed snow of the strip is and how much of it counts as driven on, all as on the ground */
const [gritColour, soilColour] = [vec3(0.148, 0.143, 0.134), vec3(0.122, 0.102, 0.08)]
const packedDirt = 0.42
const drivenShare = 0.7

/**
 * For slabs and ballast that are built as things and not painted on the ground, the same snow that trams leave there: share is what is left of it, strip whether a place lies where they run, with its dirt,
 * and wet how bare and wet the slab is along the rails. stain lays the grit of the days since the last snowfall on the colour of the snow. Away from tracks nothing changes
 */
export function findSweptShare({ maps, environment }: { maps: TrackMap[]; environment: Environment }) {
  const { snowCover, snowGrime, wetness } = environment.uniforms
  const found = Fn(() => {
    // whole steps of 1/255 of one value and the rest for another, twice
    const result = vec4(1, 0, 0, 0).toVar()
    const at = positionWorld.xz
    const besideTracks = maps.map((map): Node<'vec3'> => findBesideTracks({ map, place: at, isNeeded: snowCover.greaterThan(0) })).reduce((nearest, next) => pickNearer(nearest, next)).toVar()
    If(besideTracks.z.lessThan(2), () => {
      const [broad, fine, waves] = [vec2(driftWidth), vec2(snowTileWidth), vec2(...waveTile)].map((width) => texture(environment.cover.tile, at.div(width)).depth(int(0)).toVar())
      const { strip, most, bare } = findTramSnow({ besideTracks, broad, fine, environment })
      const laid = smoothstep(-0.004, 0.014, most.sub(fine.r.mul(0.016).add(0.012)))
      const dirt = strip.mul(packedDirt).mul(broad.a.mul(0.7).add(0.65))
      const wet = bare.mul(snowCover).mul(isOpen({ environment, place: positionWorld })).mul(wetness.oneMinus())
      const grime = vec2(0).toVar()
      If(snowGrime.greaterThan(0), () => {
        const shares = { lawn: float(0), walked: float(0), driven: strip.mul(drivenShare) }
        const soil = readSoil({ environment, at })
        grime.assign(findSnowGrime({ environment, shares, traffic: float(0), soil, broad, waves, fine, shade: fine.r }).mul(vec2(strip, 1)))
      })
      result.assign(vec4(mix(float(1), laid, strip).mul(bare.oneMinus()), pack(strip, dirt), wet, pack(grime.x, grime.y)))
    })
    return result
  })().toVar()
  const [strip, dirt, hides, earth] = [floor(found.y).div(255), fract(found.y).div(0.99), floor(found.w).div(255), fract(found.w).div(0.99)]
  return { share: found.x, strip, dirt, wet: found.z, stain: (colour: Node<'vec3'>) => mix(colour, mix(gritColour, soilColour, earth.mul(0.7)), hides) }
}

function pickNearer(a: Node<'vec3'>, b: Node<'vec3'>): Node<'vec3'> {
  return select(a.x.min(a.y).lessThan(b.x.min(b.y)), a, b)
}

function pack(whole: Node<'float'>, rest: Node<'float'>) {
  return floor(whole.clamp().mul(255)).add(rest.clamp().mul(0.99))
}
