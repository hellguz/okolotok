import type { Object3D } from 'three/webgpu'

/** A part of the scene that can be hidden; colour marks it in the wireframe, and its words are in ui/panel/texts.ts. objects, and cast for something that is not an object */
export interface SceneLayer { name: string; colour: string; objects: Object3D[]; cast?: (isShown: boolean) => void }

/** Hides parts of the scene, also from the sun, so that they throw no shadows. While all are shown nothing is done */
export class SceneLayers {
  readonly list: SceneLayer[]
  private readonly hidden = new Set<string>()
  private readonly owners = new WeakMap<Object3D, SceneLayer>()
  private readonly redrawShadows: () => void
  /** Kept to make no list per frame */
  private readonly paused: Object3D[] = []

  constructor({ list, redrawShadows }: { list: SceneLayer[]; redrawShadows: () => void }) {
    this.list = list
    this.redrawShadows = redrawShadows
  }

  get hiddenNames() {
    return [...this.hidden]
  }

  isShown(name: string) {
    return !this.hidden.has(name)
  }

  show({ name, isShown }: { name: string; isShown: boolean }) {
    const layer = this.list.find((one) => one.name === name)
    if (!layer) throw new Error(`There is no layer ${name}`)
    if (isShown === this.isShown(name)) return
    if (isShown) this.hidden.delete(name)
    else this.hidden.add(name)
    layer.cast?.(isShown)
    this.redrawShadows()
  }

  /** Hides things only while drawing, because many of them decide in every frame by themselves whether they are visible */
  draw(drawScene: () => void) {
    if (this.hidden.size === 0) return drawScene()
    for (const { name, objects } of this.list) if (this.hidden.has(name)) this.pause(objects)
    try {
      drawScene()
    } finally {
      for (const object of this.paused) object.visible = true
      this.paused.length = 0
    }
  }

  /** The layer an object belongs to, by itself or by what it is part of */
  find(object: Object3D): SceneLayer | undefined {
    const known = this.owners.get(object)
    if (known) return known
    const own = this.list.find(({ objects }) => objects.includes(object)) ?? (object.parent ? this.find(object.parent) : undefined)
    if (own) this.owners.set(object, own)
    return own
  }

  private pause(objects: Object3D[]) {
    for (const object of objects) {
      if (!object.visible) continue
      object.visible = false
      this.paused.push(object)
    }
  }
}
