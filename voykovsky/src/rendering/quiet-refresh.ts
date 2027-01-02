import { DynamicDrawUsage, Node, NodeUpdateType, RenderObjectRefreshType, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import { WatchedInput, type Keepers, type ValueNode } from './watched-input'

/** A node of a material that three.js calls before an object is drawn */
interface UpdatedNode extends ValueNode { updateType: string; updateBeforeType: string; isUniformNode?: boolean; isTextureNode?: boolean; isUniformGroup?: boolean; name?: string; type: string; updateReference(frame: NodeFrame): object }
/** Where three.js notes the pass and the frame in which it last called a node */
interface Called { renderId: number; frameId: number }
/** What three.js made of one material for one kind of pass */
interface BuilderState { updateNodes: UpdatedNode[]; updateBeforeNodes: UpdatedNode[]; updateAfterNodes: UpdatedNode[] }
interface Uniform { name: string; nodeUniform: { node: UpdatedNode } }
/** A buffer of uniforms, a texture or a sampler as the graphics chip gets it */
interface Binding {
  groupNode: { shared: boolean }
  isNodeUniformsGroup?: boolean
  isNodeUniformBuffer?: boolean
  isSampler?: boolean
  isStorageBuffer?: boolean
  uniforms: Uniform[]
  /** Of a list of numbers: the node itself */
  nodeUniform: UpdatedNode
  textureNode: UpdatedNode
  /** Of a texture or sampler: what three.js last saw of it */
  texture: { version: number; name: string } | null
  version: number
  generation: number | null
  updateRanges: unknown[]
  updateByType(uniform: Uniform): boolean
  update(): boolean
  clearUpdateRanges(): void
}
interface BindGroup { bindings: Binding[] }
/** Numbers per corner, per instance or per draw, as a geometry holds them */
interface Attribute { version: number; usage?: number; isInterleavedBufferAttribute?: boolean }
interface Geometry { index: Attribute | null; indirect: Attribute | null }
/** An object in one pass, as three.js keeps it (RenderObject) */
interface Drawn { object: { isSkinnedMesh?: boolean; isBatchedMesh?: boolean; isInstancedMesh?: boolean; instanceMatrix?: { version: number }; morphTexture?: object | null; morphTargetInfluences?: number[]; name: string }; material: { name: string; type: string; wireframe?: boolean }; geometry: Geometry; getNodeBuilderState(): BuilderState; getBindings(): BindGroup[]; getAttributes(): Attribute[] }
interface NodeFrame { renderId: number; frameId: number; updateNode(node: UpdatedNode): void; updateBeforeNode(node: UpdatedNode): void; updateMap: WeakMap<object, Called>; updateBeforeMap: WeakMap<object, Called> }
interface Parts {
  /** Counts all passes */
  info: { calls: number }
  nodes: { needsRefresh(drawn: Drawn): number; updateBefore(drawn: Drawn): void; updateForRender(drawn: Drawn): void; updateAfter(drawn: Drawn): void; updateGroup(buffer: Binding): boolean; getNodeFrameForRender(drawn: Drawn): NodeFrame }
  geometries: { updateForRender(drawn: Drawn): void }
  bindings: { getForRender(drawn: Drawn): BindGroup[]; updateForRender(drawn: Drawn): void; updateSharedForRender(drawn: Drawn): void }
  attributes: Keepers['attributes'] & { disposeVersion: number }
  textures: { get(texture: object): { version?: number; generation?: number } }
  backend: { updateBinding(binding: Binding): void; updateBindings(...input: unknown[]): unknown; updateTexture(...input: unknown[]): unknown; createTexture(...input: unknown[]): unknown; updateAttribute(...input: unknown[]): unknown; createAttribute(...input: unknown[]): unknown; createIndexAttribute(...input: unknown[]): unknown; createStorageAttribute(...input: unknown[]): unknown; createIndirectStorageAttribute(...input: unknown[]): unknown; draw(drawn: Drawn, info: unknown): void }
}

/** A node to call, and the note of three.js about its last call where one call per pass or frame is enough; nodes that work per object, or keep their notes by something else than themselves, have none */
class Mark {
  readonly node: UpdatedNode
  readonly isPerFrame: boolean
  readonly isNoted: boolean
  /** Called for every object; such a node writes only uniforms that belong to the object */
  readonly isPerObject: boolean
  /** A uniform that works out its own value, a list that fills itself, or a group that counts its calls: a call changes nothing else. A texture node may do more, such as drawing what it shows */
  readonly writesItself: boolean
  readonly isBefore: boolean
  /** Of a node that is known to change nothing but values it keeps itself, unless it draws: these values */
  readonly ownValues: UpdatedNode[] | undefined
  called: Called | undefined = undefined

  constructor({ node, type, isBefore }: { node: UpdatedNode; type: string; isBefore: boolean }) {
    this.node = node
    this.isBefore = isBefore
    this.writesItself = !isBefore && ((node.isUniformNode === true && node.isTextureNode !== true) || node.isUniformGroup === true)
    this.isPerFrame = type === NodeUpdateType.FRAME
    this.isPerObject = type === NodeUpdateType.OBJECT
    this.isNoted = !this.isPerObject && node.updateReference === Node.prototype.updateReference
    // PMREMNode of three.js 0.188 shows the blurred surroundings: before the drawing it sets its own texture and two numbers, or has the blur drawn first
    this.ownValues = isBefore && node.type === 'PMREMNode' ? Object.values(node).filter(isUniformNode) : undefined
  }
}

/** What all objects of one material share: the nodes that work per object, the uniforms these write, and why three.js has to do it all itself, if so */
class Shared {
  readonly perObject: UpdatedNode[] = []
  /** All nodes to call before the drawing, in the two rounds of three.js, and the frame keeper whose notes they hold */
  readonly before: Mark[] = []
  readonly updated: Mark[] = []
  frame: NodeFrame | undefined = undefined
  readonly written = new Set<ValueNode>()
  reason: string | undefined = undefined
  /** Nodes work after the drawing too, such as the one that keeps the places of trees for the next frame */
  hasAfter = false
  /** The pass in which the nodes that work once per pass or frame were last called */
  renderId = -1
}

/** What is looked at for one object in one pass instead of everything */
class Plan {
  state: BuilderState | undefined = undefined
  groups: BindGroup[] | undefined = undefined
  shared: Shared | undefined = undefined
  /** Values that are the same for every object, and where they changed last */
  inputs: WatchedInput[] = []
  /** Uniforms that nodes write per object, in pairs with their buffer */
  ownBuffers: Binding[] = []
  ownUniforms: Uniform[] = []
  /** Textures and their samplers that nodes pick per object, as materials do that share one program (materials/model-copies.ts) */
  ownTextures: Binding[] = []
  /** Buffers of uniforms that all objects of a pass share */
  sharedBuffers: Binding[] = []
  /** The geometry that the chip has: its lists as three.js binds them, their versions then, and the count of lists thrown away then; undefined while three.js has to look */
  attributes: Attribute[] | undefined = undefined
  versions: number[] = []
  geometry: Geometry | undefined = undefined
  index: Attribute | null = null
  indirect: Attribute | null = null
  disposed = -1
  /** The count of changes up to which the chip has everything */
  seen = -1
  epoch = -1
  refreshed = 0
  skipped = 0
}

/**
 * three.js compares every uniform, texture and sampler of every drawn object in every pass with what the graphics chip has, and asks every node of its material
 * whether it was updated yet: about 90 values and 60 nodes per object, most of them the same for all (sun, weather, scans). This does the same work once per value
 * and pass, and per object only what belongs to the object (its place, values of its material). Whatever it does not know for sure is left to three.js as before.
 */
export class QuietRefresh {
  /** Objects per kind of answer since the start, for measuring */
  readonly counts = { skipped: 0, refreshed: 0, left: 0, compared: 0 }
  /** With config.page.checksSkipped: what three.js would have sent for an object that was skipped, which must stay empty */
  readonly missed = new Set<string>()
  /** How often which node made all values be looked at again, for finding what keeps the comparing from being spared */
  readonly stirs = new Map<string, number>()
  private readonly parts: Parts
  private readonly usual: (drawn: Drawn) => number
  private readonly plans = new WeakMap<Drawn, Plan>()
  private readonly shared = new WeakMap<BuilderState, Shared>()
  private readonly inputs = new WeakMap<ValueNode, WatchedInput>()
  /** For the list of reasons: weak maps cannot be listed */
  private readonly known = new Set<WeakRef<Plan>>()
  private readonly names = new WeakMap<Plan, string>()
  private readonly changed: Binding[] = []
  /** For every InstancedMesh the places that were last copied for the frame after, and their version then */
  private readonly copies = new WeakMap<object, { places: object; version: number }>()
  /** Counts the changes of all watched values */
  private clock = 0
  /** Counts the calls of nodes that may change a value which many objects read; until it moves on, a value that was looked at in this pass is still the same */
  private stir = 0
  /** Counts the times this was switched on: what was skipped before says nothing about now */
  private epoch = 0
  private wasOn = false
  /** Counts textures, samplers and sets of bindings that three.js made or sent again, only while skipped objects are checked */
  private touched = 0
  /** The object whose nodes are to be called once it is drawn; three.js does that only for objects it looked at itself */
  private awaited: Drawn | undefined = undefined
  private isCounting = false

  constructor(renderer: WebGPURenderer) {
    this.parts = { info: renderer.info, nodes: readPart(renderer, '_nodes'), geometries: readPart(renderer, '_geometries'), bindings: readPart(renderer, '_bindings'), textures: readPart(renderer, '_textures'), attributes: readPart(renderer, '_attributes'), backend: readPart(renderer, 'backend') }
    const { nodes, geometries, bindings, textures, attributes } = this.parts
    if (typeof attributes?.get !== 'function' || typeof nodes?.needsRefresh !== 'function' || typeof geometries?.updateForRender !== 'function' || typeof bindings?.updateSharedForRender !== 'function' || typeof textures?.get !== 'function') throw new Error('This three.js keeps its objects differently, see rendering/quiet-refresh.ts')
    this.usual = nodes.needsRefresh.bind(nodes)
    nodes.needsRefresh = (drawn) => this.refresh(drawn)
    const { backend } = this.parts
    const draw = backend.draw.bind(backend)
    backend.draw = (drawn, info) => {
      draw(drawn, info)
      if (this.awaited !== drawn) return
      this.awaited = undefined
      nodes.updateAfter(drawn)
    }
    const updateAfter = nodes.updateAfter.bind(nodes)
    nodes.updateAfter = (drawn) => {
      if (!this.hasCopy(drawn)) updateAfter(drawn)
    }
  }

  /** Materials that three.js still handles alone, with the reason, and for the others the values that change most often; nameOf may know a better name for a node than its kind */
  describe(nameOf: (node: ValueNode) => string | undefined = () => undefined) {
    const lines = new Map<string, number>()
    for (const reference of this.known) {
      const plan = reference.deref()
      if (!plan) continue
      const line = `${this.names.get(plan)}: ${plan.shared?.reason ?? `skipped ${plan.skipped}, refreshed ${plan.refreshed}, own ${plan.ownUniforms.length}, shared ${plan.inputs.length}, often: ${plan.inputs.filter(({ changes }) => changes > 3).sort((a, b) => b.changes - a.changes).slice(0, 4).map(({ node, name, changes }) => `${nameOf(node) ?? name} ${changes}`).join(', ')}`}`
      lines.set(line, (lines.get(line) ?? 0) + 1)
    }
    return [...lines].map(([line, count]) => `${count} x ${line}`).sort()
  }

  /** Stands in for the question of three.js whether an object needs its values looked at; does that itself where it can and answers no */
  private refresh(drawn: Drawn) {
    // an object that was not drawn after all, as its program was not ready
    this.awaited = undefined
    const isOn = config.page.skipsUnchanged
    if (isOn && !this.wasOn) this.epoch++
    this.wasOn = isOn
    if (!isOn) return this.usual(drawn)
    const plan = this.findPlan(drawn)
    const { shared } = plan
    if (!shared || shared.reason !== undefined) {
      this.counts.left++
      this.stir++
      return this.usual(drawn)
    }
    const { nodes, bindings, info } = this.parts
    // a node of this material was called that may change more than itself: without drawing a pass it can only have changed what this material reads, with one anything
    let isStirred = false
    let isFrameMoved = false
    const frame = nodes.getNodeFrameForRender(drawn)
    const { renderId } = frame
    if (shared.hasAfter) this.awaited = drawn
    const isFirst = shared.renderId !== renderId
    shared.renderId = renderId
    // nodes that work once per pass or frame did so with the first object of this material
    if (config.page.readsMarks) {
      if (shared.frame !== frame) forgetCalls({ shared, frame })
      for (const mark of shared.before) {
        if (!isDue(mark, frame)) continue
        const passes = info.calls
        call(mark, nodes.getNodeFrameForRender(drawn))
        isFrameMoved = true
        if (info.calls !== passes) this.noteStir(mark.node)
        // every material has such a node of its own, and comparing all its values for it was most of the comparing
        if (mark.ownValues) for (const value of mark.ownValues) this.forget(value)
        else isStirred = true
      }
      // a node may have drawn a whole pass, which leaves the frame keeper with the last object of that pass
      if (isFrameMoved) nodes.getNodeFrameForRender(drawn)
      this.sendGeometry({ plan, drawn })
      for (const mark of shared.updated) {
        if (!isDue(mark, frame)) continue
        const passes = info.calls
        call(mark, frame)
        if (info.calls !== passes) this.noteStir(mark.node)
        if (mark.isPerObject) continue
        // the value of such a uniform is looked at again; any other node may have changed anything
        if (mark.writesItself) this.forget(mark.node)
        else isStirred = true
      }
    } else if (isFirst) {
      this.stir++
      isStirred = true
      nodes.updateBefore(drawn)
      this.sendGeometry({ plan, drawn })
      nodes.updateForRender(drawn)
    } else {
      this.sendGeometry({ plan, drawn })
      for (const node of shared.perObject) frame.updateNode(node)
    }
    let isChanged = plan.seen < 0
    const { stir } = this
    for (const input of plan.inputs) {
      if (isStirred || input.stir !== stir || input.renderId !== renderId) {
        input.stir = stir
        input.renderId = renderId
        this.counts.compared++
        if (input.look(this.parts, renderId)) input.changedAt = ++this.clock
      }
      if (input.changedAt > plan.seen) isChanged = true
    }
    if (!isChanged) isChanged = hasOtherPicture(plan)
    if (isChanged) {
      plan.seen = this.clock
      plan.refreshed++
      this.counts.refreshed++
      bindings.updateForRender(drawn)
      // which may make a texture anew
      this.stir++
      return RenderObjectRefreshType.NONE
    }
    if (config.page.checksSkipped) this.check({ drawn, plan })
    this.sendOwn(plan)
    if (isFirst) this.sendShared(plan)
    plan.skipped++
    this.counts.skipped++
    return RenderObjectRefreshType.NONE
  }

  private noteStir(node: UpdatedNode) {
    this.stir++
    const name = describeNode(node)
    this.stirs.set(name, (this.stirs.get(name) ?? 0) + 1)
  }

  /** Has the value of a node looked at again for the next object */
  private forget(node: UpdatedNode) {
    const input = this.inputs.get(node)
    if (input) input.renderId = -1
  }

  /**
   * After every draw of an InstancedMesh in a pass that writes movement, three.js copies all its places into the list of the frame before (nodes/accessors/Instance.js).
   * While the places have the version of the last copy, that copy is still right: a change without a new version reaches the chip in neither list.
   */
  private hasCopy(drawn: Drawn) {
    if (!config.page.skipsInstanceCopy) return false
    const { object } = drawn
    const places = object.instanceMatrix
    if (!object.isInstancedMesh || !places || object.morphTexture) return false
    const after = drawn.getNodeBuilderState().updateAfterNodes
    // only if that copy is all that is done after the drawing
    if (after.length !== 1 || after[0].type !== 'EventNode') return false
    const copy = this.copies.get(object)
    if (copy?.places === places && copy.version === places.version) return true
    this.copies.set(object, { places, version: places.version })
    return false
  }

  /** What Bindings.updateSharedForRender of three.js does, without going through all textures of the object to find the shared buffers */
  private sendShared({ sharedBuffers }: Plan) {
    const { nodes, backend } = this.parts
    for (const buffer of sharedBuffers) {
      if (!nodes.updateGroup(buffer)) continue
      if (buffer.update()) backend.updateBinding(buffer)
      if (buffer.updateRanges.length > 0) buffer.clearUpdateRanges()
    }
  }

  /** Has three.js send the lists of the geometry, unless they are the same lists in the same versions as when it last did and none was thrown away since */
  private sendGeometry({ plan, drawn }: { plan: Plan; drawn: Drawn }) {
    const list = drawn.getAttributes()
    const { geometry } = drawn
    const { index, indirect } = geometry
    const { versions } = plan
    const { attributes } = this.parts
    let isSame = config.page.skipsSameGeometry && plan.attributes === list && plan.geometry === geometry && plan.index === index && plan.indirect === indirect && plan.disposed === attributes.disposeVersion
    for (let i = 0; isSame && i < list.length; i++) isSame = versions[i] === list[i].version
    if (isSame && (index?.version ?? -1) === versions[list.length] && (indirect?.version ?? -1) === versions[list.length + 1]) return
    this.parts.geometries.updateForRender(drawn)
    // lists that are sent in every frame, or kept in another way, stay with three.js; so does the index of a wireframe, which it makes itself
    const isPlain = drawn.material.wireframe !== true && list.every(({ usage, isInterleavedBufferAttribute }) => usage !== DynamicDrawUsage && !isInterleavedBufferAttribute) && index?.usage !== DynamicDrawUsage && indirect?.usage !== DynamicDrawUsage
    plan.attributes = isPlain ? list : undefined
    plan.geometry = geometry
    plan.index = index
    plan.indirect = indirect
    plan.disposed = attributes.disposeVersion
    for (let i = 0; i < list.length; i++) versions[i] = list[i].version
    versions[list.length] = index?.version ?? -1
    versions[list.length + 1] = indirect?.version ?? -1
  }

  /** Compares what belongs to the object alone, as three.js does */
  private sendOwn({ ownBuffers, ownUniforms }: Plan) {
    const { changed } = this
    for (let i = 0; i < ownUniforms.length; i++) if (ownBuffers[i].updateByType(ownUniforms[i]) && !changed.includes(ownBuffers[i])) changed.push(ownBuffers[i])
    for (const buffer of changed) {
      this.parts.backend.updateBinding(buffer)
      if (buffer.updateRanges.length > 0) buffer.clearUpdateRanges()
    }
    changed.length = 0
  }

  /** Lets three.js look at a skipped object after all and notes what it found to send; for trying out, as it costs more than it saves */
  private check({ drawn, plan }: { drawn: Drawn; plan: Plan }) {
    const { nodes, bindings, backend } = this.parts
    this.countTouched()
    nodes.updateBefore(drawn)
    nodes.updateForRender(drawn)
    const name = this.names.get(plan)
    const suspects: string[] = []
    for (const { bindings: group } of plan.groups ?? []) {
      if (group[0].groupNode.shared) continue
      for (const binding of group) {
        // three.js notes the contents of a newly shown picture only at its second look, without sending anything; so these are only named if something reaches the chip
        if (binding.isSampler && (binding.texture !== binding.textureNode.value || binding.version !== binding.texture?.version)) suspects.push(`${describeNode(binding.textureNode)} ${binding.texture?.name ?? ''}`)
        if (!binding.isNodeUniformsGroup) continue
        let isSent = false
        for (const uniform of binding.uniforms) {
          if (plan.ownUniforms.includes(uniform) || !binding.updateByType(uniform)) continue
          this.missed.add(`${name}: uniform ${uniform.name}`)
          isSent = true
        }
        if (isSent) backend.updateBinding(binding)
        if (isSent && binding.updateRanges.length > 0) binding.clearUpdateRanges()
      }
    }
    const before = this.touched
    bindings.updateForRender(drawn)
    if (this.touched !== before) this.missed.add(`${name}: a texture was sent or a set of bindings made (${suspects.join(', ')})`)
    const sent = this.touched
    this.parts.geometries.updateForRender(drawn)
    if (this.touched !== sent) this.missed.add(`${name}: a list of the geometry was sent`)
  }

  /** Counts what reaches the chip beside uniforms, from the first time that a skipped object is looked at after all */
  private countTouched() {
    if (this.isCounting) return
    this.isCounting = true
    const { backend } = this.parts
    for (const name of ['updateTexture', 'createTexture', 'updateBindings', 'updateAttribute', 'createAttribute', 'createIndexAttribute', 'createStorageAttribute', 'createIndirectStorageAttribute'] as const) {
      const usual = backend[name].bind(backend)
      backend[name] = (...input) => {
        this.touched++
        return usual(...input)
      }
    }
  }

  private findPlan(drawn: Drawn) {
    let plan = this.plans.get(drawn)
    if (!plan) {
      plan = new Plan()
      this.plans.set(drawn, plan)
      this.known.add(new WeakRef(plan))
      this.names.set(plan, `${drawn.material.name || drawn.material.type} [${drawn.object.name}]`)
    }
    const state = drawn.getNodeBuilderState()
    if (plan.state === state && plan.groups === drawn.getBindings() && plan.epoch === this.epoch) return plan
    // also makes them on the chip, as the first look of three.js would
    const groups = this.parts.bindings.getForRender(drawn)
    Object.assign(plan, { state, groups, epoch: this.epoch, seen: -1, inputs: [], ownBuffers: [], ownUniforms: [], ownTextures: [], sharedBuffers: [], attributes: undefined })
    plan.shared = this.findShared(state)
    const { object } = drawn
    const reason = object.isSkinnedMesh || object.isBatchedMesh || object.morphTargetInfluences ? 'the object changes its shape' : this.sortBindings(plan)
    // one object that cannot be skipped says nothing about the others of its material
    if (reason !== undefined) plan.shared = Object.assign(new Shared(), { reason })
    return plan
  }

  private findShared(state: BuilderState) {
    const known = this.shared.get(state)
    if (known) return known
    const shared = new Shared()
    this.shared.set(state, shared)
    shared.hasAfter = state.updateAfterNodes.length > 0
    for (const node of state.updateBeforeNodes) {
      shared.before.push(new Mark({ node, type: node.updateBeforeType, isBefore: true }))
      if (node.updateBeforeType === NodeUpdateType.OBJECT) shared.reason = `${describeNode(node)} works per object before the drawing`
    }
    for (const node of state.updateNodes) {
      shared.updated.push(new Mark({ node, type: node.updateType, isBefore: false }))
      if (node.updateType !== NodeUpdateType.OBJECT) continue
      shared.perObject.push(node)
      // the group of the uniforms of an object only counts its calls
      if (node.isUniformGroup) continue
      const before = shared.written.size
      if (node.isUniformNode) shared.written.add(node)
      // a node around a uniform keeps it as one of its own values: the place of the object, a value of its material, the place before
      for (const value of Object.values(node)) if (isUniformNode(value)) shared.written.add(value)
      if (shared.written.size === before) shared.reason = `${describeNode(node)} works per object on something unknown`
    }
    return shared
  }

  /** Sorts what the chip gets for one object into values of the object and values shared by all; returns the reason if three.js has to do it */
  private sortBindings(plan: Plan) {
    const { shared, groups } = plan
    if (!shared || !groups) throw new Error('A plan without its material')
    for (const { bindings } of groups) {
      // buffers shared by all objects are sent once per pass
      if (bindings[0].groupNode.shared) {
        for (const binding of bindings) if (binding.isNodeUniformsGroup || binding.isNodeUniformBuffer) plan.sharedBuffers.push(binding)
        continue
      }
      for (const binding of bindings) {
        if (binding.isNodeUniformsGroup) {
          for (const uniform of binding.uniforms) {
            const { node } = uniform.nodeUniform
            if (shared.written.has(node)) {
              plan.ownBuffers.push(binding)
              plan.ownUniforms.push(uniform)
            } else plan.inputs.push(this.watch(node))
          }
          continue
        }
        const node = binding.isNodeUniformBuffer || binding.isStorageBuffer ? binding.nodeUniform : binding.isSampler ? binding.textureNode : undefined
        if (!node) return `has a binding of an unknown kind (${Object.keys(binding).filter((key) => key.startsWith('is')).join(' ')})`
        if (shared.written.has(node)) {
          if (!binding.isSampler) return `${describeNode(node)} is a list per object`
          plan.ownTextures.push(binding)
          continue
        }
        const input = this.watch(node)
        // a texture comes twice, with its sampler
        if (!plan.inputs.includes(input)) plan.inputs.push(input)
      }
    }
    return undefined
  }

  private watch(node: UpdatedNode) {
    const known = this.inputs.get(node)
    if (known) return known
    const input = new WatchedInput({ node, name: describeNode(node) })
    this.inputs.set(node, input)
    return input
  }
}

/** True if a node has picked another picture for this object than the chip has for it, or one with new contents; that is how three.js finds it too (Sampler.update) */
function hasOtherPicture({ ownTextures }: Plan) {
  for (const binding of ownTextures) {
    const picture = binding.textureNode.value
    if (binding.texture !== picture || binding.version !== binding.texture?.version) return true
  }
  return false
}

/** Whether three.js would call the node now: always per object, otherwise once per pass or frame */
function isDue(mark: Mark, frame: NodeFrame) {
  if (mark.isPerObject) return true
  // a node that keeps its notes by something else, such as the renderer, is asked for it as three.js would
  const called = mark.isNoted ? mark.called : (mark.isBefore ? frame.updateBeforeMap : frame.updateMap).get(mark.node.updateReference(frame))
  return called === undefined || (mark.isPerFrame ? called.frameId !== frame.frameId : called.renderId !== frame.renderId)
}

/** Many times per frame, so the two come one by one instead of as an object that would have to be made each time */
function call(mark: Mark, frame: NodeFrame) {
  if (mark.isBefore) frame.updateBeforeNode(mark.node)
  else frame.updateNode(mark.node)
  if (mark.isNoted && mark.called === undefined) mark.called = (mark.isBefore ? frame.updateBeforeMap : frame.updateMap).get(mark.node)
}

function forgetCalls({ shared, frame }: { shared: Shared; frame: NodeFrame }) {
  shared.frame = frame
  for (const mark of shared.before) mark.called = undefined
  for (const mark of shared.updated) mark.called = undefined
}

/** A part of the renderer that its types do not show */
function readPart(renderer: object, name: string) {
  return Reflect.get(renderer, name)
}

function isUniformNode(value: unknown): value is UpdatedNode {
  return typeof value === 'object' && value !== null && 'isUniformNode' in value && value.isUniformNode === true
}

function describeNode(node: UpdatedNode) {
  return `${node.type}${node.name ? ` ${node.name}` : ''}`
}
