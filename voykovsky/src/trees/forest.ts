import { BufferAttribute, BufferGeometry, Color, Frustum, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, PerspectiveCamera, Sphere, Vector3, Vector4, type Material, type NodeMaterial, type WebGPURenderer } from 'three/webgpu'
import type { Background } from '../background/background'
import { config } from '../config'
import { nextFrame } from '../next-frame'
import type { Sight } from '../culling/sight'
import { createBarkMaterial, type BarkModels } from '../materials/create-bark-material'
import type { Environment } from '../environment/environment'
import { createLeafMaterials, type LeafModels } from '../materials/create-leaf-material'
import { leafPasses } from '../materials/leaf-passes'
import type { TextureName, TextureSet } from '../materials/load-textures'
import { createPictureSource } from '../materials/create-picture-source'
import { createTwigMaterials } from '../materials/create-twig-materials'
import { addFlatCards, flatStep } from './add-flat-cards'
import { everywhere, leafBands, type Band } from './create-bands'
import { FarTrees, type FarTreeShape } from './far-trees'
import { FallenLoads, fallenReach } from './fallen-loads'
import { findFoliage, type Foliage } from './find-foliage'
import { hasPictures } from './has-pictures'
import type { DrawnLeaves } from './leaf-pictures'
import { findPlaceTag } from './find-place-tag'
import { findTreeOptions } from './find-tree-options'
import type { GrownBareTree } from './generate-bare-tree'
import type { GrownTree } from './generate-tree'
import { needsBareTree } from './needs-bare-tree'
import { needsLeafyTree } from './needs-leafy-tree'
import { releaseShape } from './release-shape'
import type { TreePart } from './pack-tree-part'
import type { Tree, TreeKind } from './plan-forest'
import { joinAtOnce, joinInSteps, SharedMesh, type Joined, type Slot } from './shared-mesh'
import { treeBands } from './tree-bands'
import { treeSpecies, type TreeSpecies } from './tree-species'
import { uploadStart } from './upload-start'
import type { Steps } from '../weather/steps'
import { workInTurns } from '../work-in-turns'

/** What a level is drawn with; leaves begin at firstLeaf in the index, Infinity for wood alone, and the snow on them at firstCushion. A part with a list of slots is drawn by a mesh that it shares with other shapes and levels, any other by its own. first, end and step are for parts that share a shape, see Slot */
interface Part { shape: TreePart | undefined; material: Material; firstLeaf: number; firstCushion?: number; slots?: Slot[]; first?: number; end?: number; step?: number }

/** Parts with distances of their own inside a level: the number of the band, see leafBands */
interface Extra { parts: Part[]; band: number }

interface Drawn { mesh: InstancedMesh; firstLeaf: number; isOn: boolean }

/** Own meshes and slots in shared ones that show the same trees, how many of them are in use, and where those stand */
interface Level { drawn: Drawn[]; slots: Slot[]; count: number; places: InstancedBufferAttribute; band: Band }

/** Leafy parts of one species, sorted by the mesh that draws them: wood and leaves of the near levels, whole trees of the far ones, and shadow casters */
interface SharedParts { wood: Slot[]; close: Slot[]; far: Slot[]; shadows: Slot[][] }

/** Leafless parts of all species that lose their leaves at the same time: the wood of each, and twigs and shadow casters, which look alike */
interface BareParts { wood: Map<Kind, Slot[]>; twigs: Slot[]; shadows: Slot[][] }

/** Shared meshes whose trees change with the view, and those of the shadow map that covers the whole area */
interface SharedMeshes { moving: SharedMesh[]; still: SharedMesh[] }

/** All levels of one tree shape, with or without its leaves; the remote one is shared by all shapes of a species and height, as they cannot be told apart from there */
interface Look { shown: Level[]; remote: Level; nearShadow: Level; ringShadow: Level; areaShadow: Level }

/** Trees of one shape, numbered through all species; each of the two looks is only grown once a season needs it, and open buds need both */
interface Batch { number: number; trees: Tree[]; height: number; seed: number; leafy: Look | undefined; growingLeafy: Promise<GrownTree> | undefined; bare: Look | undefined; growing: Promise<GrownBareTree> | undefined; looks: Look[] }

/** One species, and the season it was last drawn for */
interface Kind { name: string; species: TreeSpecies; seen: string; foliage: Foliage; batches: Batch[]; leaf: ReturnType<typeof createLeafMaterials>; wood: Material; pictureWood: NodeMaterial; shared: SharedMeshes }

/** Shadow casters are separate, simpler trees; each shadow map only looks at the layers it needs */
const layers = { visible: 0, nearShadow: 1, ringShadow: 2, areaShadow: 3 }
/** Room around the view, so trees are ready before they turn into sight */
const spareAngle = 20
/** Metres the walker may move before the trees are sorted again */
const sortStep = 2
/** Share of the leaf clusters that carry young or last leaves on a leafless tree, which has enough to draw already */
const youngClusters = 0.5
/** Triangles of a leaf cluster come in groups of this many indices */
const clusterStep = 12
/** Twigs let what is behind them shine through, so they are drawn last, the farthest first */
const veilOrder = 10
/** The depth of leaves comes before all else, so that what they hide costs nothing; with config.treeCost.leavesLate it comes after houses, cars and wood, followed by the lit leaves, and only the ground and the twigs come later */
const depthOrder = -10
const lateLeaves = { depth: 5, lit: 6 }
/** Detail level of the real trees whose pictures are taken */
const pictureLevel = 2
/** Steps in which snow, frost and rain have pictures of trees drawn again */
const weatherSteps = 16
/** Crown, longest shadow and how far the shadow maps may lag behind the walker */
const shadowReach = 56

/** All trees of the area, instanced per species and size, with detail chosen by distance */
export class Forest {
  readonly group = new Group()
  private kinds: Kind[] = []
  /** Leafless trees of all species */
  private bare: SharedMeshes = { moving: [], still: [] }
  private twig: ReturnType<typeof createTwigMaterials>
  private remotes: Level[] = []
  private background: Background
  /** Makes the materials of trees ready that are grown after the start */
  private prepare: () => Promise<void>
  /** Seasons whose trees are still being grown beside the page */
  private pending = 0
  private environment: Environment
  private firstSeason: Promise<void>
  private onRedrawn: () => void
  /** Leaf textures to be drawn and trees to be added for a new season, one per picture */
  private work: (() => void)[] = []
  private view = new PerspectiveCamera()
  private frustum = new Frustum()
  private sphere = new Sphere()
  /** Leaf meshes with a depth twin and their usual place in the order of drawing */
  private leafMeshes: { shared: SharedMesh; order: number }[] = []
  private sortedAt = new Vector3(Infinity, 0, 0)
  private sortedFacing = new Vector3()
  private facing = new Vector3()
  private sightVersion = 0
  private hasSnow = false
  private fallen: FallenLoads | undefined
  private farTrees: FarTrees | undefined
  private renderer: WebGPURenderer | undefined
  private pictureTwigs: NodeMaterial
  private pictureWeather = ''
  private isPictureSnowy = false
  /** Trees in the picture that were behind houses when the trees were sorted */
  private hidden: Tree[] = []
  /** Ends the following of seasons */
  private forgetSeasons: () => void
  /** After dispose(), when trees that workers were still growing must not be added any more */
  private isGone = false

  /** kinds come from planForest and grown, in the same order, from generateTree, as does growing for the kinds that are leafless at the start; those have nothing in grown. The background grows what is missing once a season needs it, and prepare is called when that has been added. onRedrawn is called when all leaves fit a new season, so that kept shadows can follow. Without a renderer all trees stay real, however far; leaves holds the leaf pictures that are already drawn, by species */
  constructor({ kinds, grown, growing, background, textures, environment, renderer, leaves, prepare, onRedrawn }: { kinds: TreeKind[]; grown: (GrownTree | undefined)[]; growing: (Promise<GrownBareTree> | undefined)[]; background: Background; textures: Record<TextureName, TextureSet>; environment: Environment; renderer?: WebGPURenderer; leaves?: Map<string, DrawnLeaves>; prepare: () => Promise<void>; onRedrawn: () => void }) {
    this.background = background
    this.environment = environment
    this.prepare = prepare
    this.onRedrawn = onRedrawn
    treeBands.reset()
    this.twig = createTwigMaterials({ environment })
    this.pictureTwigs = createPictureSource({ material: this.twig.twigs })
    this.forgetSeasons = environment.onChange(() => this.followSeason())
    if (config.weather.hasSnow) {
      this.fallen = new FallenLoads(environment)
      this.group.add(this.fallen.mesh)
    }
    this.renderer = renderer
    if (renderer && hasPictures()) {
      this.farTrees = new FarTrees({ renderer, shapes: kinds.length, species: Object.keys(treeSpecies).length, capacity: kinds.reduce((sum, { trees }) => sum + trees.length, 0) })
      this.group.add(this.farTrees.group)
    }
    const summer = findFoliage({ species: treeSpecies.linden, settings: { ...environment.settings, leaves: 'full' } })
    const models: LeafModels = new Map()
    const barkModels: BarkModels = {}
    for (const [name, species] of Object.entries(treeSpecies)) {
      // the leaves of the day on which the page opens, as drawing them takes long
      const leaf = createLeafMaterials({ species, foliage: findFoliage({ species, settings: environment.settings }), pictures: leaves?.get(name), environment, models })
      const { material: wood, picture: pictureWood } = createBarkMaterial({ set: textures[species.barkSet], species, environment, models: barkModels })
      const own = kinds.flatMap((kind, i) => (kind.name === name ? [{ kind, number: i, details: grown[i], growing: growing[i] }] : []))
      const batches = own.map(({ kind: { height, seed, trees }, number, growing }): Batch => ({ number, height, seed, trees, leafy: undefined, growingLeafy: undefined, bare: undefined, growing, looks: [] }))
      const details = own.flatMap(({ details }) => details ?? [])
      // without leaves nothing has been seen yet, not even the summer
      const kind: Kind = { name, species, seen: details.length > 0 ? JSON.stringify(summer) : '', foliage: summer, batches, leaf, wood, pictureWood, shared: { moving: [], still: [] } }
      this.kinds.push(kind)
      if (details.length > 0 && details.length < own.length) throw new Error(`Some trees of the species ${name} have leaves and others lack them`)
      if (details.length > 0) this.addLeafy({ kind, details })
    }
    this.farTrees?.show(this.listShapes())
    this.firstSeason = this.followSeason()
    if (this.pending === 0) background.finish()
  }

  /** Lets go of everything the trees hold on the graphics chip, when other trees take their place, see live/remake-forest.ts. The scans of the bark belong to the materials of the place and stay */
  dispose() {
    const steps = this.disposeInSteps()
    while (!steps.next().done) continue
  }

  /** The same with a pause after every thing that is let go, for the running page (see work-in-turns.ts). The first step lists what the trees hold and takes them out of their group, so it has to run before other trees go into that group */
  *disposeInSteps(): Steps<void> {
    this.isGone = true
    this.forgetSeasons()
    this.work.length = 0
    this.farTrees?.dispose()
    const owned = new Set<{ dispose: () => void }>([this.twig.twigs, this.twig.shadow, this.pictureTwigs])
    for (const { leaf, wood, pictureWood } of this.kinds) for (const material of [leaf.near, leaf.distant, leaf.depth.near, leaf.depth.distant, leaf.shadow, leaf.picture, wood, pictureWood]) if (material) owned.add(material)
    this.group.traverse((object) => {
      if (!(object instanceof Mesh)) return
      for (const one of [object.geometry, object.geometry.indirect, ...[object.material].flat(), ...(object instanceof InstancedMesh ? [object, object.instanceMatrix, object.instanceColor] : [])]) if (one) owned.add(one)
    })
    // from here on the group may hold other trees, see live/remake-forest.ts
    this.group.clear()
    yield
    for (const one of owned) {
      one.dispose()
      yield
    }
    leafPasses.forget({ maps: this.kinds.flatMap(({ leaf }) => leaf.maps), materials: this.kinds.flatMap(({ leaf }) => [leaf.near, leaf.distant]) })
    this.kinds.length = 0
  }

  /** Resolves once all trees fit the date on which the page opens; before that they still look as in summer */
  async showFirstSeason() {
    await this.firstSeason
    while (this.work.length > 0) this.redraw()
  }

  /** Resolves once workers have grown the trees of the first season; what update() still has to add shows in isSettled */
  whenGrown() {
    return this.firstSeason
  }

  /** False while trees still change to a new season */
  get isSettled() {
    return this.work.length === 0 && this.pending === 0 && (this.farTrees?.isSettled ?? true)
  }

  /** Draws the pictures of distant trees again, as those taken while the page was loading may lack something */
  redrawPictures() {
    this.farTrees?.redraw()
  }

  /** Re-sort the trees in view into detail levels after the camera has moved or turned a little */
  /** Draws the leaves after houses, cars and wood, or before all else; can change while the page runs */
  setLeavesLate(isLate: boolean) {
    for (const { shared, order } of this.leafMeshes) orderLeaves({ shared, order, isLate })
  }

  /** drawnHeight is the number of pixels that the scene is drawn with from top to bottom */
  update({ camera, sight, drawnHeight = Infinity }: { camera: PerspectiveCamera; sight: Sight; drawnHeight?: number }) {
    if (treeBands.follow(drawnHeight / 2 / Math.tan((camera.fov / 2) * MathUtils.DEG2RAD))) this.sortedAt.set(Infinity, 0, 0)
    this.redraw()
    this.followSnow()
    this.updatePictures()
    this.fallen?.update()
    camera.getWorldDirection(this.facing)
    if (this.sortedAt.distanceTo(camera.position) < sortStep && this.facing.dot(this.sortedFacing) > 0.995 && !this.farTrees?.hasChanged && !this.hasRevealed(sight)) return
    this.sightVersion = sight.version
    this.hidden.length = 0
    this.sortedAt.copy(camera.position)
    this.sortedFacing.copy(this.facing)
    this.widenView(camera)
    for (const level of this.remotes) level.count = 0
    this.fallen?.start()
    this.farTrees?.start()
    for (const { batches } of this.kinds) for (const { number, trees, looks } of batches) {
      const levels = looks.flatMap(({ shown, nearShadow, ringShadow }) => [...shown, nearShadow, ringShadow])
      for (const level of levels) level.count = 0
      // drawn from near to far, so leaves hidden behind others are skipped
      for (const tree of trees) tree.distance = tree.position.distanceTo(camera.position)
      trees.sort((a, b) => a.distance - b.distance)
      for (const tree of trees) this.sortTree({ tree, shape: number, looks, camera, sight })
      levels.forEach(applyCount)
    }
    this.remotes.forEach(applyCount)
    this.fallen?.finish()
    this.farTrees?.finish()
    for (const { shared } of this.kinds) for (const mesh of shared.moving) mesh.pack()
    for (const mesh of this.bare.moving) mesh.pack()
    if (this.renderer) for (const mesh of [...this.kinds.flatMap(({ shared }) => [...shared.moving, ...shared.still]), ...this.bare.moving, ...this.bare.still]) mesh.dropCopies(this.renderer)
  }

  /** True when a tree has come out from behind the houses since the trees were sorted; those that went behind them can wait */
  private hasRevealed(sight: Sight) {
    if (this.sightVersion === sight.version) return false
    this.sightVersion = sight.version
    return this.hidden.some((tree) => !isBehindHouses({ tree, sight }))
  }

  /** The loads on conifers are only drawn while there is snow */
  private followSnow() {
    const hasSnow = this.environment.uniforms.branchSnow.value > 0
    if (hasSnow === this.hasSnow) return
    this.hasSnow = hasSnow
    for (const { shared } of this.kinds) for (const mesh of shared.moving) mesh.hasSnow = hasSnow
    this.sortedAt.set(Infinity, 0, 0)
  }

  private async followSeason() {
    const changed = this.kinds.filter((kind) => {
      const foliage = findFoliage({ species: kind.species, settings: this.environment.settings })
      const now = JSON.stringify(foliage)
      if (now === kind.seen) return false
      kind.seen = now
      kind.foliage = foliage
      return true
    })
    if (changed.length === 0) return
    for (const { leaf, foliage } of changed) this.work.push(...leaf.follow(foliage))
    await this.growLeafy(changed.filter(needsLeafyTree))
    if (this.isGone) return
    const missing = changed.filter(needsBareTree).flatMap((kind) => kind.batches.filter(({ bare }) => !bare).map((batch) => ({ kind, batch })))
    if (missing.length > 0) {
      this.pending++
      const grown = await Promise.all(missing.map(({ kind: { name }, batch }) => (batch.growing ??= this.background.run('bareTree', { name, height: batch.height, seed: batch.seed, hasFineTwigs: config.trees.hasFineTwigs }))))
      this.pending--
      if (this.pending === 0) this.background.finish()
      if (this.isGone) return
      const parts: BareParts | undefined = config.trees.isShared ? { wood: new Map(), twigs: [], shadows: [[], [], []] } : undefined
      this.work.push(...missing.map(({ kind, batch }, i) => () => this.addBare({ kind, batch, details: grown[i], parts })))
      if (parts) this.work.push(() => this.addBareWood(parts), () => this.addBareTwigs(parts), () => this.addBareShadows(parts))
    }
    // all change at once, when everything is ready
    this.work.push(() => {
      this.kinds.forEach(showSeason)
      for (const mesh of this.bare.still) mesh.pack()
      this.farTrees?.show(this.listShapes())
      this.sortedAt.set(Infinity, 0, 0)
    })
  }

  /** Trees with leaves for the species that had none so far */
  private async growLeafy(kinds: Kind[]) {
    const missing = kinds.filter(({ batches }) => batches.some(({ leafy }) => !leafy))
    if (missing.length === 0) return
    this.pending++
    const grown = await Promise.all(missing.map(({ name, batches }) => Promise.all(batches.map((batch) => (batch.growingLeafy ??= this.background.run('tree', { name, height: batch.height, seed: batch.seed, ...findTreeOptions() }))))))
    for (const [i, kind] of missing.entries()) {
      if (this.isGone) break
      // not all in one picture: the meshes of one species alone take a frame each
      await workInTurns(this.addLeafyInSteps({ kind, details: grown[i] }))
      await nextFrame()
    }
    if (!this.isGone) await this.prepare()
    this.pending--
    if (this.pending === 0) this.background.finish()
  }

  /** Takes pictures while no season is being changed, and all of them again when the weather has changed how trees look */
  private updatePictures() {
    if (!this.farTrees || this.work.length > 0 || this.pending > 0) return
    const { branchSnow, frost, wetness, snowCover } = this.environment.uniforms
    // under snow and without leaves pictures cost as much as they save
    const isSnowy = branchSnow.value > 0
    if (isSnowy !== this.isPictureSnowy) {
      this.isPictureSnowy = isSnowy
      this.farTrees.show(this.listShapes())
    }
    const weather = [branchSnow, frost, wetness, snowCover].map(({ value }) => Math.round(value * weatherSteps)).join()
    if (weather !== this.pictureWeather && this.farTrees.isSettled) {
      this.pictureWeather = weather
      this.farTrees.redraw()
    }
    this.farTrees.work()
  }

  /** What each shape looks like now, in the order of their numbers */
  private listShapes() {
    const shapes: FarTreeShape[] = []
    this.kinds.forEach(({ species, batches, leaf, pictureWood }, k) => {
      for (const { number, height, looks } of batches) {
        const [look] = looks
        const isBare = look !== undefined && batches.some(({ bare }) => bare === look)
        const base = species.crownBase * height
        const materials = isBare ? [pictureWood, this.pictureTwigs] : [leaf.picture]
        // a few leaves on a bare tree are neither the one nor the other
        const isPictured = looks.length === 1 && !(config.farTrees.onlyLeafy && (isBare || this.isPictureSnowy))
        const parts = isPictured ? look.shown[pictureLevel].slots.map(({ shape }) => ({ shape, material: materials[shape.uv ? 0 : materials.length - 1] })) : []
        shapes[number] = { species: k, isBare, crown: base + (height - base) * (species.leafShape === 'needle' ? 0.2 : 0.42), glow: leaf.findGlow(), parts }
      }
    })
    return shapes
  }

  private redraw() {
    const next = this.work.shift()
    if (!next) return
    next()
    if (this.work.length === 0) this.onRedrawn()
  }

  private sortTree({ tree, shape, looks, camera, sight }: { tree: Tree; shape: number; looks: Look[]; camera: PerspectiveCamera; sight: Sight }) {
    const { distance } = tree
    this.sphere.center.copy(tree.middle)
    this.sphere.radius = tree.reach
    const isFramed = this.frustum.intersectsSphere(this.sphere)
    const isHidden = isFramed && isBehindHouses({ tree, sight })
    if (isHidden) this.hidden.push(tree)
    if (isFramed && !isHidden && distance < fallenReach + sortStep) this.fallen?.add(tree)
    const isReal = isFramed && !isHidden && !this.farTrees?.add({ tree, shape, eye: camera.position })
    if (isReal) for (const { shown, remote } of looks) for (const level of [...shown, remote]) if (distance > level.band.from - sortStep && distance < level.band.gone + sortStep) addInstance(level, tree)
    // shadow maps are kept while the view turns, so their trees are chosen in every direction
    const across = Math.hypot(tree.position.x - camera.position.x, tree.position.z - camera.position.z)
    const [close, ring] = config.shadow.reaches
    if (across < close + shadowReach) for (const { nearShadow } of looks) addInstance(nearShadow, tree)
    if (across >= close + shadowReach && across < ring + shadowReach) for (const { ringShadow } of looks) addInstance(ringShadow, tree)
  }

  private widenView(camera: PerspectiveCamera) {
    this.view.position.copy(camera.position)
    this.view.quaternion.copy(camera.quaternion)
    this.view.fov = Math.min(camera.fov + spareAngle, 150)
    const acrossFov = 2 * Math.atan(Math.tan((camera.fov * MathUtils.DEG2RAD) / 2) * camera.aspect) + spareAngle * MathUtils.DEG2RAD
    this.view.aspect = Math.tan(Math.min(acrossFov, 2.8) / 2) / Math.tan((this.view.fov * MathUtils.DEG2RAD) / 2)
    this.view.near = 0.1
    this.view.far = camera.far
    this.view.updateProjectionMatrix()
    this.view.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(this.view.projectionMatrix, this.view.matrixWorldInverse), this.view.coordinateSystem)
  }

  /** The leafy trees of a species, one shape for each of its batches */
  private addLeafy(trees: { kind: Kind; details: GrownTree[] }) {
    const steps = this.addLeafyInSteps(trees)
    while (!steps.next().done) continue
  }

  /** The same with a pause after every mesh, for trees that come while the page runs (see work-in-turns.ts) */
  private *addLeafyInSteps({ kind, details }: { kind: Kind; details: GrownTree[] }): Steps<void> {
    const { batches, leaf, wood } = kind
    // two seasons may have asked for them
    if (batches.some(({ leafy }) => leafy)) return
    const remotes = new Map<number, Level>()
    const parts: SharedParts | undefined = config.trees.isShared ? { wood: [], close: [], far: [], shadows: [[], [], []] } : undefined
    for (const [i, batch] of batches.entries()) {
      const { trees, height, bare } = batch
      const alike = batches.filter((other) => other.height === height)
      batch.leafy = this.createLeafy({ details: details[i], trees, height, leaf, wood, remotes, count: countBatches(alike), parts })
      batch.growingLeafy = undefined
      if (bare) switchOn({ look: batch.leafy, isOn: false })
      else batch.looks = [batch.leafy]
    }
    if (parts) kind.shared = yield* this.addShared({ parts, leaf, wood, count: countBatches(batches) })
    for (const mesh of kind.shared.moving) mesh.hasSnow = this.hasSnow
  }

  /** count is the number of all trees of this species and height */
  private createLeafy({ details, trees, height, leaf, wood, remotes, count, parts }: { details: GrownTree; trees: Tree[]; height: number; leaf: Kind['leaf']; wood: Material; remotes: Map<number, Level>; count: number; parts: SharedParts | undefined }) {
    const { near, close, middle, far, distant, remote, nearShadow, ringShadow, distantShadow } = details
    const shared = remotes.get(height) ?? this.addRemote({ parts: [{ shape: remote.leaves, material: leaf.distant, firstLeaf: remote.firstLeaf, firstCushion: remote.firstCushion, slots: parts?.far }], count })
    remotes.set(height, shared)
    const nearest = { shape: near.leaves, material: leaf.near, firstLeaf: 0, firstCushion: near.firstCushion, slots: parts?.close }
    // shared meshes can draw the same corners with other indices, and give each part of a level distances of its own
    const split = parts && config.trees.flatFrom > 0 ? splitNearest(nearest) : parts && close ? [{ parts: [nearest], band: leafBands.folded }] : undefined
    const fineWood = { shape: near.wood, material: wood, firstLeaf: Infinity, slots: parts?.wood }
    const larger: Extra[] = close ? [{ parts: [fineWood], band: leafBands.fineWood }, { parts: [{ shape: close.wood, material: wood, firstLeaf: Infinity, slots: parts?.wood }, { shape: close.leaves, material: leaf.near, firstLeaf: 0, firstCushion: close.firstCushion, slots: parts?.close, step: flatStep }], band: leafBands.close }] : []
    return this.addLook({
      trees,
      remote: shared,
      extra: split && [...split, ...larger],
      shown: [
        [...(close ? [] : [fineWood]), ...(split ? [] : [nearest])],
        [{ shape: middle.wood, material: wood, firstLeaf: Infinity, slots: parts?.wood }, { shape: middle.leaves, material: leaf.near, firstLeaf: 0, firstCushion: middle.firstCushion, slots: parts?.close }],
        [{ shape: far.leaves, material: leaf.distant, firstLeaf: far.firstLeaf, firstCushion: far.firstCushion, slots: parts?.far }],
        [{ shape: distant.leaves, material: leaf.distant, firstLeaf: distant.firstLeaf, firstCushion: distant.firstCushion, slots: parts?.far }],
      ],
      shadows: [nearShadow, ringShadow, distantShadow].map(({ leaves: shape, firstLeaf }, i) => ({ shape, material: leaf.shadow, firstLeaf, slots: parts?.shadows[i] })),
    })
  }

  /** One mesh for all shapes and sizes of a species in several detail levels; count is the number of its trees */
  private *addShared({ parts: { wood: barked, close, far, shadows }, leaf, wood, count }: { parts: SharedParts; leaf: Kind['leaf']; wood: Material; count: number }): Steps<SharedMeshes> {
    const made: SharedMesh[] = []
    for (const [i, slots] of shadows.entries()) {
      made.push(this.addSharedMesh({ slots, joined: yield* joinInSteps({ slots }), material: leaf.shadow, capacity: count, layer: layers.nearShadow + i, order: 0 }))
      yield
    }
    const [nearShadow, ringShadow, areaShadow] = made
    areaShadow.pack()
    barked.sort(byLevel)
    const barky = this.addSharedMesh({ slots: barked, joined: yield* joinInSteps({ slots: barked }), material: wood, capacity: count * (config.trees.closeFrom > 0 ? 3 : 2), layer: layers.visible, order: 0 })
    yield
    close.sort(byLevel)
    const leafy = this.addSharedMesh({ slots: close, joined: yield* joinInSteps({ slots: close, isPacked: config.trees.packsCorners }), material: leaf.near, depthMaterial: leaf.depth.near, capacity: count * (2 + (config.trees.flatFrom > 0 ? 1 : 0) + (config.trees.closeFrom > 0 ? 1 : 0)), layer: layers.visible, order: 0 })
    yield
    far.sort(byLevel)
    const clumps = this.addSharedMesh({ slots: far, joined: yield* joinInSteps({ slots: far, isPacked: config.trees.packsCorners }), material: leaf.distant, depthMaterial: leaf.depth.distant, capacity: count * 4, layer: layers.visible, order: 2 })
    yield
    return {
      moving: [barky, leafy, clumps, nearShadow, ringShadow],
      still: [areaShadow],
    }
  }

  /** Slots are drawn in the order of the list */
  private addSharedMesh({ slots, joined = joinAtOnce({ slots }), material, depthMaterial, capacity, layer, order }: { slots: Slot[]; joined?: Joined; material: Material; depthMaterial?: Material; capacity: number; layer: number; order: number }) {
    const shared = new SharedMesh({ slots, joined, material, depthMaterial, capacity, keptLevel: pictureLevel })
    shared.mesh.renderOrder = order
    placeOnLayer({ mesh: shared.mesh, layer })
    this.group.add(shared.mesh)
    if (shared.depthMesh) {
      this.leafMeshes.push({ shared, order })
      orderLeaves({ shared, order, isLate: config.treeCost.leavesLate })
      placeOnLayer({ mesh: shared.depthMesh, layer })
      this.group.add(shared.depthMesh)
    }
    return shared
  }

  /** The wood of each species in one mesh, near trees first */
  private addBareWood({ wood }: BareParts) {
    for (const [{ wood: material, batches }, slots] of wood) this.bare.moving.push(this.addSharedMesh({ slots: slots.sort(byLevel), material, capacity: countBatches(batches) * 2, layer: layers.visible, order: 0 }))
  }

  /** The twigs of all species in one mesh, the farthest first */
  private addBareTwigs({ twigs, wood }: BareParts) {
    const capacity = countBatches([...wood.keys()].flatMap(({ batches }) => batches)) * 2
    this.bare.moving.push(this.addSharedMesh({ slots: twigs.sort((a, b) => byLevel(b, a)), material: this.twig.twigs, capacity, layer: layers.visible, order: veilOrder }))
  }

  private addBareShadows({ shadows, wood }: BareParts) {
    const capacity = countBatches([...wood.keys()].flatMap(({ batches }) => batches))
    const [near, ring, area] = shadows.map((slots, i) => this.addSharedMesh({ slots, material: this.twig.shadow, capacity, layer: layers.nearShadow + i, order: 0 }))
    this.bare.moving.push(near, ring)
    this.bare.still.push(area)
  }

  private addBare({ kind, batch, details, parts }: { kind: Kind; batch: Batch; details: GrownBareTree; parts: BareParts | undefined }) {
    if (batch.bare) return
    const { batches, wood } = kind
    const { twig } = this
    const species = Object.keys(treeSpecies).indexOf(kind.name)
    if (parts && !parts.wood.has(kind)) parts.wood.set(kind, [])
    const { near, middle, far, distant, remote, nearShadow, ringShadow, distantShadow } = details
    const alike = batches.filter(({ height }) => height === batch.height)
    const count = alike.reduce((sum, { trees }) => sum + trees.length, 0)
    const [twigged, barked] = [{ material: twig.twigs, firstLeaf: Infinity, slots: parts?.twigs }, { material: wood, firstLeaf: Infinity, slots: parts?.wood.get(kind) }]
    batch.bare = this.addLook({
      trees: batch.trees,
      species,
      remote: alike.find(({ bare }) => bare)?.bare?.remote ?? this.addRemote({ parts: [{ shape: remote.wood, ...barked }, { shape: remote.twigs, ...twigged }], count, species }),
      shown: [near, middle, far, distant].map((level) => [{ shape: level.wood, ...barked }, { shape: level.twigs, ...twigged }]),
      shadows: [nearShadow, ringShadow, distantShadow].map(({ twigs: shape }, i) => ({ shape, material: twig.shadow, firstLeaf: Infinity, slots: parts?.shadows[i] })),
    })
    batch.growing = undefined
    switchOn({ look: batch.bare, isOn: false })
  }

  private addRemote({ parts, count, species }: { parts: Part[]; count: number; species?: number }) {
    const level = this.addLevel({ parts, count, species, layer: layers.visible, order: 4, band: treeBands.list[4] })
    this.remotes.push(level)
    return level
  }

  /** Farther levels have a higher order, so they are drawn after the buildings and trees that may hide them */
  private addLook({ trees, species, shown, extra = [], remote, shadows: [near, ring, area] }: { trees: Tree[]; species?: number; shown: Part[][]; extra?: Extra[]; remote: Level; shadows: Part[] }): Look {
    const bands = treeBands.list
    const count = trees.length
    const areaShadow = this.addLevel({ parts: [area], count, layer: layers.areaShadow })
    for (const tree of trees) addInstance(areaShadow, tree)
    applyCount(areaShadow)
    return {
      // the extra ones come last, so that the levels keep their numbers
      shown: [...shown.map((parts, order) => this.addLevel({ parts, count, species, layer: layers.visible, order, band: bands[order] })), ...extra.map(({ parts, band }) => this.addLevel({ parts, count, species, layer: layers.visible, band: bands[band], tag: band }))],
      remote,
      nearShadow: this.addLevel({ parts: [near], count, layer: layers.nearShadow }),
      ringShadow: this.addLevel({ parts: [ring], count, layer: layers.ringShadow }),
      areaShadow,
    }
  }

  /** species is its number for materials that all species share, tag the number of the distances that the graphics chip uses where that is not the level */
  private addLevel({ parts, count, species = 0, layer, order = 0, band = everywhere, tag }: { parts: Part[]; count: number; species?: number; layer: number; order?: number; band?: Band; tag?: number }): Level {
    const drawn: Drawn[] = []
    const own: Slot[] = []
    const places = new InstancedBufferAttribute(new Float32Array(count * 4).fill(findPlaceTag({ level: order, species })), 4)
    for (const { shape, material, firstLeaf, firstCushion = Infinity, slots, first = 0, end = shape?.index.length ?? 0, step } of parts) {
      if (!shape?.index.length) continue
      if (slots) {
        const slot: Slot = { shape, level: order, species, firstLeaf, firstCushion, start: first, length: end - first, trees: [], count: 0, first, end, band: tag, step }
        slots.push(slot)
        own.push(slot)
        continue
      }
      const geometry = createGeometry(shape)
      geometry.setAttribute('place', places)
      const mesh = new InstancedMesh(geometry, material, count)
      mesh.userData.band = new Vector4(band.from, band.full, band.leave, band.gone)
      mesh.setColorAt(0, new Color(1, 1, 1))
      placeOnLayer({ mesh, layer })
      mesh.renderOrder = material.transparent ? veilOrder - order : order
      mesh.frustumCulled = false
      mesh.visible = false
      drawn.push({ mesh, firstLeaf, isOn: true })
      this.group.add(mesh)
    }
    return { drawn, slots: own, count: 0, places, band }
  }
}

/** Leafy, leafless, or a leafless tree with young or last leaves on it; until a missing look is grown, the other one stays */
function showSeason(kind: Kind) {
  const needsBare = needsBareTree(kind)
  const hasLeaves = needsLeafyTree(kind)
  for (const batch of kind.batches) {
    const { leafy, bare } = batch
    const isBare = bare !== undefined && (needsBare || !leafy)
    if (leafy) switchOn({ look: leafy, isOn: hasLeaves || !isBare, hasWood: !isBare })
    if (bare) switchOn({ look: bare, isOn: isBare })
    batch.looks = [isBare ? bare : undefined, hasLeaves || !isBare ? leafy : undefined].flatMap((look) => look ?? [])
  }
  for (const mesh of kind.shared.still) mesh.pack()
}

/** Without its wood, a leafy tree shows only the leaves that a leafless one is to carry */
function switchOn({ look: { shown, remote, nearShadow, ringShadow, areaShadow }, isOn, hasWood = true }: { look: Look; isOn: boolean; hasWood?: boolean }) {
  for (const { drawn, slots, count } of [...shown, remote, nearShadow, ringShadow, areaShadow]) {
    for (const part of drawn) {
      const { mesh: { geometry }, firstLeaf } = part
      part.isOn = isOn && (hasWood || firstLeaf < Infinity)
      part.mesh.visible = part.isOn && count > 0
      if (firstLeaf === Infinity) continue
      if (hasWood) geometry.setDrawRange(0, Infinity)
      else geometry.setDrawRange(firstLeaf, countYoung({ indices: geometry.index?.count ?? 0, firstLeaf }))
    }
    for (const slot of slots) {
      const { shape: { index }, firstLeaf, first = 0, end = index.length, step } = slot
      const isWhole = hasWood || firstLeaf === Infinity
      slot.start = isWhole ? first : firstLeaf
      slot.length = !isOn || (!hasWood && isWhole) ? 0 : hasWood ? end - first : countYoung({ indices: end, firstLeaf, step })
    }
  }
}

function isBehindHouses({ tree: { middle, reach }, sight }: { tree: Tree; sight: Sight }) {
  return sight.hidesCylinder({ x: middle.x, z: middle.z, radius: reach, top: middle.y + reach })
}

/** Indices of the leaf clusters that a leafless tree carries */
function countYoung({ indices, firstLeaf, step = clusterStep }: { indices: number; firstLeaf: number; step?: number }) {
  return Math.ceil(((indices - firstLeaf) * youngClusters) / step) * step
}

/** The nearest leaves in two parts with the same corners: cards with a fold close by, flat ones behind them */
function splitNearest(part: Part & { shape: TreePart; firstCushion: number }): Extra[] {
  const { shape, firstFlat, firstFlatCushion } = addFlatCards(part)
  // the new shape has taken over the corners, and nothing draws the old one
  releaseShape(part.shape)
  return [
    { parts: [{ ...part, shape, end: firstFlat }], band: leafBands.folded },
    { parts: [{ ...part, shape, firstLeaf: firstFlat, firstCushion: firstFlatCushion, first: firstFlat, step: flatStep }], band: leafBands.flat },
  ]
}

function countBatches(batches: Batch[]) {
  return batches.reduce((sum, { trees }) => sum + trees.length, 0)
}

function byLevel(a: Slot, b: Slot) {
  return a.level - b.level
}

function placeOnLayer({ mesh, layer }: { mesh: InstancedMesh; layer: number }) {
  mesh.layers.set(layer)
  mesh.matrixAutoUpdate = false
  mesh.castShadow = layer !== layers.visible
  mesh.receiveShadow = layer === layers.visible
}

function createGeometry({ position, normal, uv, color, index }: TreePart) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true))
  if (uv) geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setAttribute('color', new BufferAttribute(color, 4, true))
  geometry.setIndex(new BufferAttribute(index, 1))
  return geometry
}

function addInstance(level: Level, tree: Tree) {
  const { matrix, colour, position } = tree
  for (const { trees } of level.slots) trees[level.count] = tree
  for (const { mesh } of level.drawn) {
    mesh.setMatrixAt(level.count, matrix)
    mesh.setColorAt(level.count, colour)
  }
  position.toArray(level.places.array, level.count * 4)
  level.count++
}

function applyCount({ drawn, slots, count, places }: Level) {
  for (const slot of slots) slot.count = count
  if (count > 0 && drawn.length > 0) uploadStart(places, count * 4)
  for (const { mesh, isOn } of drawn) {
    mesh.count = count
    mesh.visible = isOn && count > 0
    if (count === 0) continue
    uploadStart(mesh.instanceMatrix, count * 16)
    if (mesh.instanceColor) uploadStart(mesh.instanceColor, count * 3)
  }
}

function orderLeaves({ shared: { mesh, depthMesh }, order, isLate }: { shared: SharedMesh; order: number; isLate: boolean }) {
  mesh.renderOrder = isLate ? lateLeaves.lit + order : order
  if (depthMesh) depthMesh.renderOrder = isLate ? lateLeaves.depth : depthOrder
}
