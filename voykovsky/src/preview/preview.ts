import { WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import { Environment } from '../environment/environment'
import { readDateParams } from '../environment/read-date-params'
import { readPackedLists } from '../rendering/read-packed-lists'
import { findBlocks } from '../textures/find-blocks'
import { tellPacking } from '../textures/packing'
import { buildItem, type Item } from './build-item'
import { buildPlace, loadPlaceFiles } from './build-place'
import type { Circle } from './is-near'
import { LazyTextures } from './lazy-textures'
import { PreviewPicture, type View } from './preview-picture'

/** One picture: of a place in the area, or of a single thing on plain ground */
type Shot = { view: View; item?: undefined } | { item: Item; size: [number, number] }

/**
 * Light version of the app for scripts/preview.mjs: the same data, geometry and materials, but only what stands in the circles,
 * with one shadow map and a plain sky. window.preview.draw(shot) gives a picture back as a data address.
 */
const params = new URLSearchParams(location.search)
const circles: Circle[] = JSON.parse(params.get('circles') ?? '[]')
// one map that follows the picture, and a tiny one far below its detail for everything outside
const reach = Math.max(...circles.map(([, , radius]) => radius + 25), 40) / 0.72
Object.assign(config.shadow, { reaches: [reach, 1], mapSizes: [2048, 16], samples: 12 })
Object.assign(config.picture, { groundPixels: 512 })
const files = circles.length > 0 ? loadPlaceFiles() : undefined
const renderer = new WebGPURenderer({ antialias: true })
await renderer.init()
tellPacking(findBlocks((feature) => renderer.hasFeature(feature)))
readPackedLists(renderer)
performance.mark('chip')
renderer.shadowMap.enabled = true
document.body.append(renderer.domElement)
const environment = new Environment()
// this light has nothing but the sun and shares of it, so it would be black below closed clouds
environment.change({ ...readDateParams(params), cloudCover: config.environment.cloudCover, cloudDensity: config.environment.cloudDensity })
environment.update()
const textures = new LazyTextures()
const picture = new PreviewPicture({ renderer, environment, textures })
const place = files ? await buildPlace({ files, circles, hasTrees: params.has('trees'), hasCars: !params.has('noCars'), environment, textures, renderer }) : undefined
performance.mark('built')
Object.assign(window, { preview: { draw, renderer, environment, place } })

async function draw(shot: Shot) {
  if (shot.item) return picture.draw({ ...(await buildItem({ item: shot.item, environment, textures })), size: shot.size })
  if (!place) throw new Error('This page was opened without a place')
  return picture.draw({ place, view: shot.view, size: shot.view.size })
}
