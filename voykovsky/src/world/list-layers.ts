import type { Group, Object3D } from 'three/webgpu'
import type { SceneLayer } from '../layers/scene-layers'
import type { Movers } from '../movers/movers'
import type { CachedShadowNode } from '../rendering/cached-shadow-node'
import type { LampShadows } from '../rendering/lamp-shadows'

const farNames = ['surroundings', 'backdrop']
const groundNames = ['gravel', 'deck', 'rail']
const signNames = ['sign', 'roadSign', 'advert']
/** Of the street, what belongs to other layers than the furniture */
const otherNames = new Set([...groundNames, ...signNames, 'hedge', 'cable'])

type Groups = Record<'ground' | 'buildings' | 'street' | 'signs' | 'cars' | 'trams' | 'trees', Group>
/** Lists of things that may be missing in some seasons */
type Parts = Record<'grass' | 'leaves' | 'snow' | 'sky' | 'glow' | 'moving' | 'people', Object3D[]>
interface Shadows { shadows: CachedShadowNode; lampShadows: Pick<LampShadows, 'isShown'>; movers: Pick<Movers, 'show'> }

/** What can be hidden here. Another place only needs a list of its own */
export function listLayers({ ground, buildings, street, signs, cars, trams, trees, grass, leaves, snow, sky, glow, moving, people, movers, shadows, lampShadows }: Groups & Parts & Shadows): SceneLayer[] {
  return [
    { name: 'buildings', colour: '#c2571a', objects: buildings.children.filter(({ name }) => name !== 'sign') },
    { name: 'ground', colour: '#7a6a58', objects: [...ground.children.filter(({ name }) => !farNames.includes(name)), ...pick(street, groundNames)] },
    { name: 'trees', colour: '#1f8a3b', objects: [trees] },
    { name: 'grass', colour: '#8fb31d', objects: [...grass, ...pick(street, ['hedge'])] },
    { name: 'cars', colour: '#1769d6', objects: [cars, ...moving], cast: (isShown) => movers.show({ layer: 'cars', isShown }) },
    { name: 'trams', colour: '#e0a000', objects: [trams], cast: (isShown) => movers.show({ layer: 'trams', isShown }) },
    { name: 'people', colour: '#b0389e', objects: people },
    { name: 'signs', colour: '#d6249f', objects: [signs, ...pick(buildings, ['sign']), ...pick(street, signNames)] },
    { name: 'furniture', colour: '#7a35c9', objects: [...street.children.filter(({ name }) => !otherNames.has(name)), ...glow] },
    { name: 'wires', colour: '#d11f1f', objects: pick(street, ['cable']) },
    { name: 'leaves', colour: '#b98a10', objects: leaves },
    { name: 'snow', colour: '#3fa7d6', objects: snow },
    { name: 'far', colour: '#4f7f92', objects: pick(ground, farNames) },
    { name: 'sky', colour: '#5aa9e6', objects: sky },
    { name: 'shadows', colour: '#000000', objects: [], cast: (isShown) => castShadows({ shadows, lampShadows, isShown }) },
  ]
}

/** Those of the sun and of the lamps */
function castShadows({ shadows, lampShadows, isShown }: Omit<Shadows, 'movers'> & { isShown: boolean }) {
  shadows.cast(isShown)
  lampShadows.isShown = isShown
}

function pick(group: Group, names: string[]) {
  return group.children.filter(({ name }) => names.includes(name))
}
