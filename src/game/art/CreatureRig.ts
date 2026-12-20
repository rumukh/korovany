import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { GeometryCache } from './GeometryCache.ts'
import { StylizedArtLibrary } from './StylizedArtLibrary.ts'
import { ART_SURFACE_ATTRIBUTE } from './ArtPresentation.ts'
import { SURFACE_WEATHER_RESPONSE, bakeWeatherResponse } from './AtmospherePresentation.ts'
import type { ArtGeometryLease, ArtRenderSourceBinding } from './ArtRenderBinding.ts'
import { bakeOutlineNormals, ensureVertexColors } from './GeometryKit.ts'
import type { BeastKind, CharacterVisualLevel } from './CharacterKit.ts'
import { animalFoot, animalLimb } from './AnimalKit.ts'
import { FootStep, MotionBlend, TurnFollow } from './Locomotion.ts'
import type { VisualQualityPolicy } from '../visualPolicy.ts'
import type { VisualAllocationReceipt } from '../diagnostics/VisualBudgetAccounting.ts'
import { disposeOwnedVisualResources } from '../visualLifecycle.ts'
import { TerrainFootFrame, selectCharacterVisualLevel, type CharacterContact, type CharacterContactPart } from './CharacterRig.ts'

const CREATURES = new WeakMap<THREE.Object3D, CreaturePresenter>()
export function creaturePresenter(root: THREE.Object3D): CreaturePresenter | undefined { return CREATURES.get(root) }

export interface CreatureLeg {
  readonly kind: BeastKind | 'deer' | 'ox'
  readonly upper: THREE.Object3D
  readonly knee: THREE.Object3D
  readonly foot: THREE.Object3D
  readonly upperLength: number
  readonly lowerLength: number
  readonly front: boolean
  readonly side: number
  readonly supportsWeight: boolean
}

/** Shared by beasts, deer and the ox team; geometry is fresh until the caller caches it. */
export function createCreatureLeg(
  kind: BeastKind | 'deer' | 'ox', name: string, length: number, front: boolean, side: number,
  material: THREE.MeshStandardMaterial, build: (key: string, factory: () => THREE.BufferGeometry) => THREE.BufferGeometry,
): CreatureLeg {
  const upper = new THREE.Group()
  upper.name = name
  const upperLength = length * (kind === 'deer' ? 0.55 : 0.52)
  const lowerLength = length - upperLength
  const key = `${kind}:${front ? 'fore' : 'hind'}`
  const thigh = new THREE.Mesh(build(`creature-upper:${key}:${length}`, () => animalLimb(kind, upperLength, true, front)), material)
  thigh.name = `${name}-upper`
  upper.add(thigh)
  const knee = new THREE.Group()
  knee.name = name === 'leftArm' ? 'leftElbow' : name === 'rightArm' ? 'rightElbow'
    : name === 'leftLeg' ? 'leftKnee' : name === 'rightLeg' ? 'rightKnee' : `${name}-knee`
  knee.position.y = -upperLength
  upper.add(knee)
  const shin = new THREE.Mesh(build(`creature-lower:${key}:${length}`, () => animalLimb(kind, lowerLength, false, front)), material)
  shin.name = `${name}-lower`
  knee.add(shin)
  const foot = new THREE.Group()
  foot.name = `${name}-foot`
  foot.position.y = -lowerLength
  knee.add(foot)
  const hoof = new THREE.Mesh(build(`creature-foot:${kind}:${kind === 'troll' && front ? 'hand' : 'foot'}`,
    () => animalFoot(kind, front)), material)
  hoof.name = `${name}-sole`
  foot.add(hoof)
  return { kind, upper, knee, foot, upperLength, lowerLength, front, side, supportsWeight: !(kind === 'troll' && front) }
}

// A slow walk separates all four footfalls. A trotting wolf lands diagonally.
const FORE_PHASE = { bear: 1.17, ox: 1.28, deer: 1.12, wolf: .09, boar: .46, troll: 0 }

/**
 * Batches the production animal without replacing its pose hierarchy. Named meshes
 * become bone anchors; the roots of the legs also flex with the flank.
 */
export class CreaturePresenter {
  readonly root: THREE.Group
  readonly source: THREE.SkinnedMesh
  readonly skeleton: THREE.Skeleton
  readonly binding: ArtRenderSourceBinding
  readonly legs: readonly CreatureLeg[]
  readonly wings: readonly [THREE.Object3D, THREE.Object3D] | null
  readonly perchFeet: readonly THREE.Object3D[]
  level: CharacterVisualLevel = 'near'
  private readonly art: StylizedArtLibrary
  private readonly cache: GeometryCache
  private readonly key: string
  private readonly base: THREE.BufferGeometry
  private readonly limbByBone: string[]
  private readonly hidden = new Set<string>()
  private readonly contacts = new Map<CharacterContactPart, THREE.Object3D>()
  private readonly normalMatrix = new THREE.Matrix3()
  private readonly world = new THREE.Vector3()
  private readonly inverse = new THREE.Matrix4()
  private readonly footFrame = new TerrainFootFrame()
  private readonly steps: readonly FootStep[]
  private readonly turn = new TurnFollow()
  private readonly body: THREE.Object3D | undefined
  private readonly neck: THREE.Object3D | undefined
  private readonly restHeight: number
  private bodyOffset = 0
  private gallop = 0
  private phase: number | undefined
  private readonly motion = new MotionBlend()
  private readonly escape = new MotionBlend()
  private readonly height: number
  private disposed = false

  constructor(
    root: THREE.Group, art: StylizedArtLibrary, cache: GeometryCache, key: string,
    legs: readonly CreatureLeg[] = [], excludedNames: readonly string[] = [],
  ) {
    this.root = root; this.art = art; this.cache = cache; this.key = key; this.legs = legs
    this.steps = legs.map(() => new FootStep())
    this.body = root.children.find((child) => child.name === 'body-pivot' || child.name === 'deer-body')
    this.restHeight = this.body?.position.y ?? 0
    const leftWing = root.getObjectByName('leftWing'), rightWing = root.getObjectByName('rightWing')
    this.wings = leftWing && rightWing ? [leftWing, rightWing] : null
    const leftFoot = root.getObjectByName('leftBirdFoot'), rightFoot = root.getObjectByName('rightBirdFoot')
    this.perchFeet = leftFoot && rightFoot ? [leftFoot, rightFoot] : []
    const originals: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []
    root.traverse((node) => {
      if (node instanceof THREE.Mesh && !(node instanceof THREE.SkinnedMesh) &&
          !excludedNames.includes(node.name) && node.material instanceof THREE.MeshStandardMaterial &&
          StylizedArtLibrary.isOpaque(node.material) && !node.userData.noComicOutline) originals.push(node)
    })
    if (!originals.length || originals.length > 64) throw new Error('Creature requires 1..64 physical rigid parts')
    root.updateWorldMatrix(true, true)
    const rootInverse = root.matrixWorld.clone().invert()
    const binds = originals.map((node) => new THREE.Matrix4().multiplyMatrices(rootInverse, node.matrixWorld))
    this.limbByBone = originals.map((node) => {
      for (let parent: THREE.Object3D | null = node; parent && parent !== root; parent = parent.parent) {
        if (['leftArm', 'rightArm', 'leftLeg', 'rightLeg'].includes(parent.name)) return parent.name
      }
      return ''
    })
    this.base = cache.acquire(key, () => {
      const parts: THREE.BufferGeometry[] = []
      const torso = originals.findIndex((source) => source.name === 'torso')
      try {
        originals.forEach((source, bone) => {
          const copy = source.geometry.clone()
          copy.deleteAttribute('uv')
          let geometry: THREE.BufferGeometry
          if (copy.index) geometry = copy
          else {
            try { geometry = mergeVertices(copy, 1e-5) } finally { copy.dispose() }
          }
          parts.push(geometry)
          const local = geometry.getAttribute('position')
          const count = local.count
          const response = new Float32Array(count * 4)
          const indices = new Uint16Array(count * 4), weights = new Float32Array(count * 4)
          ensureVertexColors(geometry, source.material.color)
          const shoulder = torso >= 0 && legs.some((leg) => leg.supportsWeight && leg.upper === source.parent)
          for (let i = 0; i < count; i++) {
            response[i * 4] = source.material.roughness; response[i * 4 + 1] = source.material.metalness
            response[i * 4 + 2] = 0.58; response[i * 4 + 3] = 0.12
            indices[i * 4] = bone; weights[i * 4] = 1
            if (shoulder) {
              // The upper rings belong to the flank, not to the swinging knee.
              const blend = THREE.MathUtils.smoothstep(local.getY(i), -.16, .18)
              indices[i * 4 + 1] = torso
              weights[i * 4] = 1 - blend
              weights[i * 4 + 1] = blend
            }
          }
          geometry.applyMatrix4(binds[bone])
          bakeOutlineNormals(geometry)
          geometry.setAttribute(ART_SURFACE_ATTRIBUTE, new THREE.BufferAttribute(response, 4))
          const weather = Object.entries(SURFACE_WEATHER_RESPONSE)
            .find(([surface]) => surface === source.material.userData.stylizedSurfacePreset)?.[1]
          if (!weather) throw new Error('Creature source material has no physical weather preset')
          bakeWeatherResponse(geometry, weather)
          geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4))
          geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
        })
        const geometry = mergeGeometries(parts, false)
        if (!geometry) throw new Error('Creature rigid parts have incompatible attributes')
        StylizedArtLibrary.markLibraryOwned(geometry)
        return geometry
      } finally { for (const part of parts) part.dispose() }
    })
    const bones = originals.map((source) => {
      const bone = new THREE.Bone()
      bone.name = source.name
      bone.position.copy(source.position)
      bone.quaternion.copy(source.quaternion)
      bone.scale.copy(source.scale)
      source.parent!.add(bone)
      for (const child of [...source.children]) bone.add(child)
      source.removeFromParent()
      return bone
    })
    root.updateWorldMatrix(true, true)
    this.skeleton = new THREE.Skeleton(bones)
    for (const name of ['torso', 'head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'] as const) {
      const node = root.getObjectByName(name)
      if (node) this.contacts.set(name, node)
    }
    let lease: ArtGeometryLease | undefined
    let source: THREE.SkinnedMesh | undefined
    try {
      const material = art.acquireMaterial('creature:mixed:response-weather-v1', {
        color: 0xffffff, surface: 'cloth', vertexColors: true, attributes: { surfaceResponse: true, weatherResponse: true },
      })
      // The rig retains the canonical body independently of the binding's active view.
      cache.acquire(key, () => { throw new Error('Creature canonical body receipt was lost') })
      let released = false
      lease = { geometry: this.base, release: () => {
        if (!released) { released = true; cache.release(key) }
      } }
      this.source = source = new THREE.SkinnedMesh(this.base, material)
      source.name = `${key}-batch`
      source.castShadow = source.receiveShadow = true
      source.userData.visualSubsystem = 'dynamicArt'
      root.add(source)
      source.bind(this.skeleton, root.matrixWorld)
      this.binding = art.bindRenderSource(source, { geometryLease: lease, deformationPadding: 1.2 })
    } catch (error) {
      const cleanup = [
        { dispose: () => cache.release(key) },
        { dispose: () => this.skeleton.dispose() },
        { dispose: () => lease?.release() },
      ]
      source?.removeFromParent()
      for (let i = originals.length - 1; i >= 0; i--) {
        const bone = bones[i], original = originals[i]
        bone.parent?.add(original)
        for (const child of [...bone.children]) original.add(child)
        bone.removeFromParent()
      }
      try { disposeOwnedVisualResources(cleanup) } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Creature construction and cleanup failed')
      }
      throw error
    }
    this.neck = root.getObjectByName('deer-neck')
    this.height = this.base.boundingBox!.max.y - this.base.boundingBox!.min.y
    CREATURES.set(root, this)
  }

  hideLimb(name: string): void {
    if (this.disposed) throw new Error('Creature presenter is disposed')
    if (this.hidden.has(name)) return
    if (!this.limbByBone.includes(name)) throw new Error(`Creature has no limb partition ${name}`)
    const hidden = new Set(this.hidden).add(name)
    const geometry = this.base.clone()
    const index = geometry.index!, skin = geometry.getAttribute('skinIndex')
    const indices: number[] = []
    for (let i = 0; i < index.count; i += 3) {
      if (hidden.has(this.limbByBone[skin.getX(index.getX(i))])) continue
      indices.push(index.getX(i), index.getX(i + 1), index.getX(i + 2))
    }
    geometry.setIndex(indices)
    StylizedArtLibrary.markLibraryOwned(geometry)
    let released = false
    const lease: ArtGeometryLease = { geometry, release: () => {
      if (!released) { released = true; geometry.dispose() }
    } }
    let outcome
    try { outcome = this.art.replaceRenderSourceGeometry(this.binding, lease) }
    catch (error) { lease.release(); throw error }
    this.hidden.add(name)
    const limb = this.contacts.get(name as CharacterContactPart)
    if (limb) limb.visible = false
    if (outcome.status === 'committed-with-errors') throw outcome.error
  }

  poseFeet(
    delta: number, phase: number, motion: number, sampleHeight: (x: number, z: number) => number,
    run = 0, foreReach = 0,
  ): void {
    if (this.disposed) throw new Error('Creature presenter is disposed')
    const body = this.body
    if (!body) throw new Error('Creature gait needs a body pivot')
    this.turn.follow(body, this.root.rotation.y, delta, 14)
    this.gallop = THREE.MathUtils.damp(this.gallop, run, 4.5, delta)
    body.position.y = this.restHeight
    let correction = Infinity
    let parent: THREE.Object3D | null = null
    for (let i = 0; i < this.legs.length; i++) {
      const leg = this.legs[i]
      if (!leg.upper.visible || !leg.supportsWeight) continue
      const step = this.steps[i]
      const length = leg.upperLength + leg.lowerLength
      const diagonal = leg.front === (leg.side < 0) ? Math.PI : 0
      const offset = leg.front ? FORE_PHASE[leg.kind] * (1 - this.gallop) : 0
      const bound = leg.side > 0 && leg.kind !== 'troll' ? this.gallop * 2.47 : 0
      step.sample(phase + diagonal + offset - bound, motion, length * .43, length * (.155 + run * .079), run)
      if (leg.front) {
        step.forward += foreReach * length * .55
        step.lift += Math.abs(foreReach) * length * .36
      }
      if (this.level === 'far') {
        const bend = (leg.front ? -1 : 1) * (.18 + step.lift * 3)
        leg.upper.rotation.set(-step.forward / length - bend * .5, 0, 0)
        leg.knee.rotation.set(bend, 0, 0)
        this.footFrame.reset(leg.foot)
        leg.foot.rotation.x = -leg.upper.rotation.x - bend
        continue
      }
      if (parent !== leg.upper.parent) {
        parent = leg.upper.parent!
        parent.updateWorldMatrix(true, false)
      }
      correction = Math.min(correction, step.project(leg.upper, length, sampleHeight, 0))
    }
    if (this.level === 'far') return
    const offset = correction === Infinity ? 0 : THREE.MathUtils.clamp(
      correction / this.root.scale.y - .019 - motion * .022, -.21, .12)
    this.bodyOffset = THREE.MathUtils.damp(this.bodyOffset, offset, 22, delta)
    body.position.y += this.bodyOffset
    parent = null
    for (let i = 0; i < this.legs.length; i++) {
      const leg = this.legs[i]
      if (!leg.upper.visible || !leg.supportsWeight) continue
      if (parent !== leg.upper.parent) {
        parent = leg.upper.parent!
        parent.updateWorldMatrix(true, false)
        this.inverse.copy(parent.matrixWorld).invert()
      }
      this.steps[i].fit(leg.upper, leg.knee, leg.upperLength, leg.lowerLength, this.inverse, leg.front ? -1 : 1)
      this.footFrame.apply(leg.foot, body, sampleHeight)
    }
  }

  poseWildlife(
    time: number, panic: boolean, delta: number, travelled: number, sampleHeight: (x: number, z: number) => number,
  ): void {
    if (this.disposed) throw new Error('Creature presenter is disposed')
    this.phase ??= time
    const escape = this.escape.advance(panic ? 1 : 0, delta)
    if (this.wings) {
      if (!this.body) throw new Error('Flight needs a body pivot')
      this.turn.follow(this.body, this.root.rotation.y, delta, 19)
      this.phase += delta * (3 + 22 * escape)
      const flap = Math.sin(this.phase) * (.032 + .81 * escape)
      for (let side = 0; side < 2; side++) {
        const sign = side === 0 ? -1 : 1
        const wing = this.wings[side]
        wing.rotation.set(-.12 * escape, sign * (1 - escape) * 1.19, sign * flap, 'YXZ')
        wing.scale.x = .61 + .39 * escape
      }
      for (const foot of this.perchFeet) {
        this.footFrame.reset(foot)
        foot.position.y = .07 * escape
        foot.rotation.x = -.8 * escape
        if (escape === 0 && this.level !== 'far') this.footFrame.apply(foot, this.body, sampleHeight)
      }
      return
    }
    this.phase += Math.min(travelled * 2.65, delta * 14)
    const motion = this.motion.advance(delta > 0 ? Math.min(1, travelled / delta) : 0, delta)
    if (this.neck) {
      const grazing = THREE.MathUtils.smoothstep(Math.sin(time * 1.17), -.6, .85) * (1 - motion * .78)
      this.neck.rotation.x = THREE.MathUtils.damp(this.neck.rotation.x,
        (.12 + grazing * 1.53) * (1 - escape) + escape * .35, 7, delta)
      this.neck.rotation.y = Math.sin(time * 1.45) * .17 * (1 - escape)
    }
    this.poseFeet(delta, this.phase, motion, sampleHeight, escape)
  }

  updateLod(camera: THREE.PerspectiveCamera, policy: VisualQualityPolicy): void {
    if (this.disposed) throw new Error('Creature presenter is disposed')
    this.root.getWorldPosition(this.world)
    const distance = Math.max(0.2, this.world.distanceTo(camera.position))
    const projected = this.height * this.root.scale.y * camera.zoom * policy.lod.distanceScale /
      (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
    const hero = projected > 0.36 * (this.level === 'hero' ? 1 - policy.lod.hysteresis : 1 + policy.lod.hysteresis)
    this.level = selectCharacterVisualLevel(this.level, projected, hero, policy.lod.hysteresis)
    const ink = this.level !== 'far'
    this.source.userData.characterInkEnabled = ink
    this.source.castShadow = policy.quality !== 'low' && (this.level === 'near' || this.level === 'hero')
    for (const child of this.source.children) {
      if (!StylizedArtLibrary.isOutlineShell(child)) continue
      if (typeof child.userData.policyOutlineEnabled === 'boolean') child.visible = child.userData.policyOutlineEnabled && ink
      else if (!ink) child.visible = false
    }
  }

  sampleContact(part: CharacterContactPart, target: CharacterContact): boolean {
    if (this.disposed) throw new Error('Creature presenter is disposed')
    const node = this.contacts.get(part)
    if (!node || this.hidden.has(part)) return false
    for (let parent: THREE.Object3D | null = node; parent; parent = parent.parent) {
      if (!parent.visible) return false
    }
    node.updateWorldMatrix(true, false)
    target.point.set(0, part === 'head' || part === 'torso' ? 0 : -0.2, part === 'head' ? 0.32 : 0.13)
      .applyMatrix4(node.matrixWorld)
    this.normalMatrix.getNormalMatrix(node.matrixWorld)
    target.normal.set(0, 0, 1).applyMatrix3(this.normalMatrix).normalize()
    target.surface = part === 'head' ? 'skin' : 'hair'
    return true
  }

  allocationReceipts(): VisualAllocationReceipt[] {
    if (this.disposed) throw new Error('Creature presenter is disposed')
    const receipts: VisualAllocationReceipt[] = []
    for (const geometry of new Set([this.base, this.source.geometry])) {
      const buffers = new Set<ArrayBufferLike>()
      for (const attribute of Object.values(geometry.attributes)) buffers.add(attribute.array.buffer)
      if (geometry.index) buffers.add(geometry.index.array.buffer)
      for (const identity of buffers) receipts.push({
        identity, chargedTo: 'dynamicArt', kind: 'geometry', cpuBytes: identity.byteLength, gpuBytes: null,
      })
    }
    if (this.skeleton.boneMatrices) receipts.push({
      identity: this.skeleton.boneMatrices.buffer, chargedTo: 'dynamicArt', kind: 'skin',
      cpuBytes: this.skeleton.boneMatrices.byteLength, gpuBytes: null,
    })
    return receipts
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    CREATURES.delete(this.root)
    try { disposeOwnedVisualResources([
      { dispose: () => this.cache.release(this.key) },
      { dispose: () => this.skeleton.dispose() },
      { dispose: () => this.art.releaseRenderSource(this.binding) },
    ]) } finally { this.source.removeFromParent() }
  }
}
