import type { NodeMaterial } from 'three/webgpu'

/** Materials that are copies of a model hold the very same nodes, so that three.js writes the program once for all of them, which shortens the start. What differs between them is read from the userData of the material of each drawn object */
class ModelCopies {
  private readonly models = new WeakMap<object, NodeMaterial>()

  /** values become the userData of the copy, beside that of the model */
  copy<Kind extends NodeMaterial>({ model, values }: { model: Kind; values: Record<string, unknown> }): Kind {
    const { userData } = model
    // three.js copies userData by writing it out as text, which nodes and pictures must not go through
    model.userData = {}
    const copy = model.clone()
    model.userData = userData
    copy.userData = { ...userData, ...values }
    this.models.set(copy, model)
    return copy
  }

  modelOf(material: object) {
    return this.models.get(material)
  }

  /** Gives a copy the nodes that its model has got since the copy was made */
  follow(copy: NodeMaterial) {
    const model = this.models.get(copy)
    if (!model) throw new Error('This material is not a copy of a model')
    for (const key of Object.keys(model)) if (key.endsWith('Node')) Reflect.set(copy, key, Reflect.get(model, key))
  }
}

export const modelCopies = new ModelCopies()
