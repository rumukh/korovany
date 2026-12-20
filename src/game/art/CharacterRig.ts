import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  CHARACTER_ART_REVISION, CHARACTER_PHYSICAL_PALETTE,
  buildCharacterSkeleton, buildIllustratedHead, buildIllustratedFace,
  buildIllustratedHair, buildIllustratedHeadgear, buildIllustratedTorso, buildIllustratedEyes, buildIllustratedHorns,
  buildIllustratedChestArmor, buildIllustratedShoulder, buildIllustratedHand,
  buildIllustratedTrim, buildIllustratedArm, buildIllustratedCompactLimb,
  buildIllustratedBowString, buildIllustratedNockedArrow,
  buildUpperArm, buildForearm, buildThigh, buildIllustratedShin, buildIllustratedBoot, buildCloak, buildHeroCape,
  buildWeaponHead, buildWeaponGrip, buildOffhand, buildWristRope, elbowRotation, swivelElbowTowardPole,
  type CharacterPlan, type CharacterVisualLevel, type CharacterPhysicalSurface, type WeaponKind,
} from './CharacterKit.ts'
import { bakeOutlineNormals, ensureVertexColors, mergeAll, paintVertexColors, transformed } from './GeometryKit.ts'
import { GeometryCache } from './GeometryCache.ts'
import { StylizedArtLibrary } from './StylizedArtLibrary.ts'
import { ART_SURFACE_ATTRIBUTE, ART_WEATHER_ATTRIBUTE, artGeometryBytes } from './ArtPresentation.ts'
import { SURFACE_WEATHER_RESPONSE, bakeWeatherResponse } from './AtmospherePresentation.ts'
import type { ArtGeometryLease, ArtRenderSourceBinding } from './ArtRenderBinding.ts'
import { disposeOwnedVisualResources } from '../visualLifecycle.ts'
import type { VisualAllocationReceipt } from '../diagnostics/VisualBudgetAccounting.ts'
import type { VisualQualityPolicy } from '../visualPolicy.ts'
import type { VisualQuality } from '../visualSettings.ts'
import { BOW_AIM_DRAW, BowAimPose } from './BowAimPose.ts'
import { FootStep, MotionBlend, TurnFollow } from './Locomotion.ts'
import { bootLeather, breeches, cuirass, fieldBoot, fieldCoat, greave, hasPauldron, mantle, pauldron, sleeve, swordBelt, vambrace } from './FieldDress.ts'
import { complexion, eyeLight, heroFeatures, heroHair, heroHelm } from './Portrait.ts'

export type CharacterLimb = 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg'
export type CharacterLimbAppearance = 'healthy' | 'wounded' | 'missing' | 'prosthetic'
export type CharacterAppearance = Readonly<Partial<Record<CharacterLimb, CharacterLimbAppearance>>>
export type CharacterContactPart = 'torso' | 'head' | CharacterLimb | 'weapon' | 'weaponGrip' | 'weaponTip' | 'shield'

export interface CharacterAnimationRig {
  torsoPivot: THREE.Object3D
  leftArm: THREE.Object3D | null
  rightArm: THREE.Object3D | null
  leftElbow: THREE.Object3D | null
  rightElbow: THREE.Object3D | null
  leftLeg: THREE.Object3D | null
  rightLeg: THREE.Object3D | null
  leftKnee: THREE.Object3D | null
  rightKnee: THREE.Object3D | null
  weapon: THREE.Object3D | null
  cloak: THREE.Object3D | null
  waistY: number
  shoulderY: number
  upperArm: number
  forearm: number
  elbowRest: number
  armSplay: number
  legSplay: number
  mainHand: number
  beast: null
  boundArms: boolean
  lean: number
}

interface Part {
  readonly bone: THREE.Bone
  readonly build: (level: CharacterVisualLevel) => THREE.BufferGeometry
  readonly surface: CharacterPhysicalSurface
  readonly color: number
  readonly limb: CharacterLimb | null
}

interface ContactAnchor {
  readonly node: THREE.Object3D
  readonly point: THREE.Vector3
  readonly normal: THREE.Vector3
  readonly surface: CharacterPhysicalSurface
  readonly limb: CharacterLimb | null
}

interface BowRestoreTransform {
  readonly node: THREE.Object3D
  readonly position: THREE.Vector3
  readonly quaternion: THREE.Quaternion
  readonly scale: THREE.Vector3
  readonly matrix: THREE.Matrix4
  readonly matrixAutoUpdate: boolean
}

export interface CharacterContact {
  readonly point: THREE.Vector3
  readonly normal: THREE.Vector3
  surface: CharacterPhysicalSurface
}

const LIMBS = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg'] as const
const SUPPORT_WEAPONS = new Set(['spear', 'glaive', 'maul', 'greatsword', 'staff'])
const VISUAL_LEVELS: readonly CharacterVisualLevel[] = ['far', 'mid', 'near']
const PROJECTED_THRESHOLDS = [0.055, 0.13] as const
const BODY_GEOMETRY_RETENTION = 2
const ARROW_PRESENTATION_SECONDS = 0.35
const SHADOW_NORMAL = new THREE.Vector3(0, 1, 0)
const RING_NORMAL = new THREE.Vector3(0, 0, 1)
const SURFACES: Record<CharacterPhysicalSurface, readonly [number, number, number, number]> = {
  skin: [0.79, 0, 0.46, 0.13], hair: [0.93, 0, 0.56, 0.08],
  cloth: [0.94, 0, 0.62, 0.12], leather: [0.86, 0.02, 0.62, 0.11],
  bone: [0.79, 0, 0.51, 0.1], metal: [0.45, 0.38, 0.61, 0.19],
  dark: [0.94, 0, 0.52, 0.08],
}

function paint(geometry: THREE.BufferGeometry, color: number, surface: CharacterPhysicalSurface): THREE.BufferGeometry {
  ensureVertexColors(geometry, color)
  const count = geometry.getAttribute('position').count
  const response = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) response.set(SURFACES[surface], i * 4)
  geometry.setAttribute(ART_SURFACE_ATTRIBUTE, new THREE.BufferAttribute(response, 4))
  return bakeWeatherResponse(geometry, SURFACE_WEATHER_RESPONSE[
    surface === 'hair' ? 'cloth' : surface === 'bone' ? 'skin' : surface
  ])
}

function paintOffhand(plan: CharacterPlan, color: number): THREE.BufferGeometry {
  const geometry = buildOffhand(plan.offhand)
  if (plan.offhand === 'bundle') return paint(geometry, color, 'leather')
  paint(geometry, color, 'metal')
  const brass = new THREE.Color(0xe8b464), hide = new THREE.Color(0x885835)
  return paintVertexColors(geometry, ({ x, y, z, normalZ }, out) => {
    if (z < -.059 && Math.abs(x) < .34 && Math.abs(y) < .17) out.copy(hide)
    else if (Math.abs(normalZ) < .75 || (z > .068 && Math.abs(x) < .16)) out.copy(brass)
    else out.multiplyScalar(.86 + y * .45)
  })
}

function ownedLease(geometry: THREE.BufferGeometry): ArtGeometryLease {
  StylizedArtLibrary.markLibraryOwned(geometry)
  let released = false
  return {
    geometry,
    release() {
      if (released) return
      released = true
      geometry.dispose()
    },
  }
}

function cachedLease(cache: GeometryCache, key: string, build: () => THREE.BufferGeometry): ArtGeometryLease {
  const geometry = cache.acquire(key, () => {
    const result = build()
    StylizedArtLibrary.markLibraryOwned(result)
    return result
  })
  let released = false
  return { geometry, release() { if (!released) { released = true; cache.release(key) } } }
}

const PRESENTERS = new WeakMap<THREE.Object3D, CharacterPresenter>()
export function characterPresenter(root: THREE.Object3D): CharacterPresenter | undefined {
  return PRESENTERS.get(root)
}

/** Presentation importance uses camera distance/zoom, not simulation actor distance. */
export function selectCharacterVisualLevel(
  previous: CharacterVisualLevel, projectedHeight: number, hero: boolean, hysteresis: number,
): CharacterVisualLevel {
  if (!Number.isFinite(projectedHeight) || projectedHeight < 0 ||
      !Number.isFinite(hysteresis) || hysteresis < 0 || hysteresis >= 1) {
    throw new RangeError('Invalid character projected importance')
  }
  if (hero) return 'hero'
  const current = Math.max(0, VISUAL_LEVELS.indexOf(previous))
  let level = current
  while (level < 2 && projectedHeight > PROJECTED_THRESHOLDS[level] * (1 + hysteresis)) level++
  while (level > 0 && projectedHeight < PROJECTED_THRESHOLDS[level - 1] * (1 - hysteresis)) level--
  return VISUAL_LEVELS[level]
}

/** Shared affine sole frame for people, paws and hooves. Never writes a simulation root. */
export class TerrainFootFrame {
  private readonly point = new THREE.Vector3()
  private readonly normal = new THREE.Vector3()
  private readonly forward = new THREE.Vector3()
  private readonly right = new THREE.Vector3()
  private readonly frame = new THREE.Matrix4()
  private readonly inverse = new THREE.Matrix4()

  apply(foot: THREE.Object3D, facing: THREE.Object3D, sampleHeight: (x: number, z: number) => number, toePitch = 0): void {
    const parent = foot.parent
    if (!parent) throw new Error('A terrain foot needs its articulated parent')
    parent.updateWorldMatrix(true, false)
    facing.updateWorldMatrix(true, false)
    this.point.copy(foot.position).applyMatrix4(parent.matrixWorld)
    const x = this.point.x, z = this.point.z
    const dx = (sampleHeight(x + 0.12, z) - sampleHeight(x - 0.12, z)) / 0.24
    const dz = (sampleHeight(x, z + 0.12) - sampleHeight(x, z - 0.12)) / 0.24
    if (!Number.isFinite(dx) || !Number.isFinite(dz)) throw new Error('Foot terrain normal is non-finite')
    this.normal.set(-THREE.MathUtils.clamp(dx, -0.65, 0.65), 1, -THREE.MathUtils.clamp(dz, -0.65, 0.65)).normalize()
    this.forward.set(0, 0, 1).transformDirection(facing.matrixWorld)
    this.forward.addScaledVector(this.normal, -this.forward.dot(this.normal))
    if (this.forward.lengthSq() < 1e-10) {
      this.right.set(1, 0, 0).transformDirection(facing.matrixWorld)
      this.forward.crossVectors(this.right, this.normal)
    }
    this.forward.normalize()
    this.right.crossVectors(this.normal, this.forward).normalize()
    if (toePitch !== 0) {
      this.normal.applyAxisAngle(this.right, toePitch)
      this.forward.crossVectors(this.right, this.normal)
    }
    const e = parent.matrixWorld.elements
    this.right.multiplyScalar(Math.hypot(e[0], e[1], e[2]))
    this.forward.multiplyScalar(Math.hypot(e[8], e[9], e[10]))
    this.normal.multiplyScalar(Math.hypot(e[4], e[5], e[6]))
    this.frame.makeBasis(this.right, this.normal, this.forward).setPosition(this.point)
    this.inverse.copy(parent.matrixWorld).invert()
    foot.matrixAutoUpdate = false
    foot.matrix.multiplyMatrices(this.inverse, this.frame)
    foot.matrixWorldNeedsUpdate = true
  }

  reset(foot: THREE.Object3D): void {
    foot.matrixAutoUpdate = true
    foot.rotation.set(0, 0, 0, 'XYZ')
    foot.scale.setScalar(1)
  }
}

/**
 * The engine's real named rig, with one body draw and independently addressable equipment.
 * Bone children follow the existing Group joints; the simulation never follows a bone.
 */
export class CharacterPresenter {
  readonly root: THREE.Group
  readonly rig: CharacterAnimationRig
  readonly sources: THREE.Mesh[] = []
  readonly bindings: ArtRenderSourceBinding[] = []
  readonly skeleton: THREE.Skeleton
  readonly body: THREE.SkinnedMesh
  readonly plan: CharacterPlan
  readonly anchors = new Map<CharacterContactPart, ContactAnchor>()
  readonly hands: readonly [THREE.Bone, THREE.Bone]
  readonly feet: readonly [THREE.Object3D, THREE.Object3D]
  readonly anatomy
  level: CharacterVisualLevel
  private readonly art: StylizedArtLibrary
  private readonly cache: GeometryCache
  private readonly player: boolean
  private readonly quality: VisualQuality
  private readonly compact: boolean
  private readonly lowDetail: boolean
  private readonly parts: Part[] = []
  private readonly bones: THREE.Bone[] = []
  private readonly boneLimb: number[] = []
  private readonly bindMatrices: THREE.Matrix4[] = []
  private readonly appearance: Record<CharacterLimb, CharacterLimbAppearance> = {
    leftArm: 'healthy', rightArm: 'healthy', leftLeg: 'healthy', rightLeg: 'healthy',
  }
  private readonly sourceBases = new Map<THREE.Mesh, ArtGeometryLease>()
  private readonly recentBodies = new Map<string, ArtGeometryLease>()
  private contactShadow: THREE.Object3D | null = null
  private factionRing: THREE.Object3D | null = null
  private healthBarVisible = false
  private alive = true
  private wristRope: THREE.Object3D | null = null
  private ropeLease: ArtGeometryLease | null = null
  private weaponSource: THREE.SkinnedMesh | null = null
  private weaponBinding: ArtRenderSourceBinding | null = null
  private weaponSkeleton: THREE.Skeleton | null = null
  private readonly bowString = new THREE.Bone()
  private activeWeapon: WeaponKind
  private bowReleased = false
  private arrowRemaining = 0
  private bowAiming = false
  private readonly bowAimPose: BowAimPose
  private bowRestore: BowRestoreTransform[] = []
  private readonly arrowDirection = new THREE.Vector3()
  private readonly aimSide = new THREE.Vector3()
  private readonly aimUp = new THREE.Vector3()
  private readonly aimForward = new THREE.Vector3()
  private readonly aimMatrix = new THREE.Matrix4()
  private readonly scratch = new THREE.Vector3()
  private readonly inverse = new THREE.Matrix4()
  private readonly normalMatrix = new THREE.Matrix3()
  private readonly armTarget = new THREE.Vector3()
  private readonly armLocal = new THREE.Vector3()
  private readonly elbowPole = new THREE.Vector3()
  private readonly orientation = new THREE.Quaternion()
  private readonly steps = [new FootStep(), new FootStep()]
  private readonly footFrame = new TerrainFootFrame()
  private readonly turn = new TurnFollow()
  private readonly drive = new MotionBlend()
  private readonly airborne = new MotionBlend()
  private readonly airPlane = () => this.root.position.y
  private run = 0
  private lateral = 0
  private longitudinal = 1
  private pelvisOffset = 0
  private clothPitch = 0
  private clothRoll = 0
  private readonly capeEnds?: readonly [THREE.Bone, THREE.Bone]
  private flutter = 0
  private disposed = false

  constructor(plan: CharacterPlan, art: StylizedArtLibrary, cache: GeometryCache, player: boolean, quality: VisualQuality) {
    this.plan = plan
    this.activeWeapon = plan.weapon
    this.art = art
    this.cache = cache
    this.player = player
    this.quality = quality
    const compact = this.compact = quality !== 'high' && !player
    this.lowDetail = compact && quality === 'low'
    this.level = player ? 'hero' : 'near'
    const p = plan.proportions
    const a = this.anatomy = buildCharacterSkeleton(p)
    this.root = a.root
    const cloth = CHARACTER_PHYSICAL_PALETTE.cloth[plan.faction][plan.tint % 3]
    const skin = CHARACTER_PHYSICAL_PALETTE.skin[plan.skinTone % 4]
    const metal = CHARACTER_PHYSICAL_PALETTE.metal
    const leather = CHARACTER_PHYSICAL_PALETTE.leather
    const dark = CHARACTER_PHYSICAL_PALETTE.dark
    const chestSurface: CharacterPhysicalSurface = plan.armour === 'none' ? 'cloth'
      : plan.faction === 'guard' ? 'metal' : 'leather'
    const bone = (name: string, parent: THREE.Object3D, x: number, y: number, z = 0, limb: CharacterLimb | null = null) => {
      const node = new THREE.Bone()
      node.name = name
      node.position.set(x, y, z)
      parent.add(node)
      this.bones.push(node)
      this.boneLimb.push(limb === null ? 0 : LIMBS.indexOf(limb) + 1)
      return node
    }
    const part = (node: THREE.Bone, build: Part['build'], color: number, surface: CharacterPhysicalSurface, limb: CharacterLimb | null = null) => {
      this.parts.push({ bone: node, build, color, surface, limb })
    }
    const joint = (name: string, parent: THREE.Object3D, x: number, y: number) => {
      const node = new THREE.Group()
      node.name = name
      node.position.set(x, y, 0)
      parent.add(node)
      return node
    }
    const tailored = quality === 'high'
    const portrait = tailored && plan.kit === 'hero'
    const torso = bone('torso', a.torsoPivot, 0, a.torsoY)
    part(torso, (level) => tailored ? fieldCoat(plan, level, cloth) : buildIllustratedTorso(plan, level), cloth, 'cloth')
    part(torso, (level) => tailored && plan.armour !== 'none'
      ? cuirass(plan, level, cloth) : buildIllustratedChestArmor(plan, level),
      chestSurface === 'metal' ? metal : plan.faction === 'villain' && plan.armour !== 'none' ? leather : cloth,
      chestSurface)
    if (tailored && plan.trim !== 'none' && plan.trim !== 'pack' && plan.trim !== 'rope') {
      part(torso, (level) => swordBelt(plan, level), leather, 'leather')
    } else if (plan.trim !== 'none') {
      part(torso, (level) => transformed(buildIllustratedTrim(plan.trim, level), { scale: { x: 0.88, y: 0.9, z: 0.92 } }), leather, 'leather')
    }
    const head = bone('head', a.headPivot, 0, a.headY)
    head.scale.setScalar(p.headScale)
    part(head, (level) => complexion(buildIllustratedHead(plan.faction, level), plan, skin), skin, 'skin')
    if (portrait) part(head, () => heroFeatures(plan, skin), skin, 'skin')
    else {
      part(head, (level) => buildIllustratedFace(level, this.lowDetail), 0x382829, 'dark')
      part(head, (level) => buildIllustratedEyes(false, level, this.lowDetail), 0xede2c9, 'skin')
      part(head, (level) => buildIllustratedEyes(true, level, this.lowDetail), 0x302527, 'dark')
      if (!player && !this.lowDetail) part(head, eyeLight, 0xfff6ca, 'skin')
    }
    if (plan.hair !== 'none') {
      part(head, () => portrait ? heroHair(plan) : buildIllustratedHair(plan.hair, plan.headgear),
        CHARACTER_PHYSICAL_PALETTE.hair[plan.hairTone % 4], 'hair')
    }
    if (plan.headgear !== 'none') {
      const soft = ['hood', 'ragHood', 'cap'].includes(plan.headgear)
      const mask = plan.headgear === 'boneMask'
      part(head, (level) => portrait ? heroHelm(plan) : buildIllustratedHeadgear(plan.headgear, level, this.lowDetail),
        soft ? cloth : mask ? CHARACTER_PHYSICAL_PALETTE.bone : plan.headgear === 'strap' ? leather : metal,
        soft ? 'cloth' : mask ? 'bone' : plan.headgear === 'strap' ? 'leather' : 'metal')
      if (plan.headgear === 'hornedHelm') part(head, buildIllustratedHorns, CHARACTER_PHYSICAL_PALETTE.bone, 'bone')
    }
    const arms: THREE.Group[] = []
    const elbows: THREE.Group[] = []
    const hands: THREE.Bone[] = []
    const legs: THREE.Group[] = []
    const knees: THREE.Group[] = []
    const feet: THREE.Object3D[] = []
    for (const side of [-1, 1]) {
      const limb: CharacterLimb = side < 0 ? 'leftArm' : 'rightArm'
      const arm = joint(limb, a.torsoPivot, side * p.shoulderX, a.shoulderY)
      const upper = bone(`${limb}-upper`, arm, 0, 0, 0, limb)
      part(upper, (level) => tailored ? sleeve(plan, side, cloth, level)
        : level === 'mid' || level === 'far' ? buildIllustratedArm(p.upperArm, false, compact)
        : compact ? buildIllustratedCompactLimb(p.upperArm, 'upperArm', false)
        : buildUpperArm(plan.faction, 'none', p.upperArm), cloth, 'cloth', limb)
      if (hasPauldron(plan)) {
        part(upper, (level) => tailored ? pauldron(plan, side, level)
          : buildIllustratedShoulder(plan, side, compact && (level === 'mid' || level === 'far')),
          plan.faction === 'elf' ? cloth : metal,
          plan.faction === 'elf' ? 'leather' : 'metal', limb)
      }
      const elbow = joint(side < 0 ? 'leftElbow' : 'rightElbow', arm, 0, -p.upperArm)
      const forearm = bone(`${limb}-forearm`, elbow, 0, 0, 0, limb)
      part(forearm, (level) => tailored ? vambrace(plan, level, skin)
        : level === 'mid' || level === 'far' ? buildIllustratedArm(p.forearm, true, compact)
        : compact ? buildIllustratedCompactLimb(p.forearm, 'forearm', false)
        : buildForearm(plan.faction, 'none', false, p.forearm),
        plan.armour === 'none' ? skin : leather, plan.armour === 'none' ? 'skin' : 'leather', limb)
      const hand = bone(side < 0 ? 'leftHand' : 'rightHand', elbow, 0, -p.forearm, 0, limb)
      part(hand, (level) => buildIllustratedHand(side, level, !player), plan.gloved ? leather : skin, plan.gloved ? 'leather' : 'skin', limb)
      arms.push(arm); elbows.push(elbow); hands.push(hand)
    }
    for (const side of [-1, 1]) {
      const limb: CharacterLimb = side < 0 ? 'leftLeg' : 'rightLeg'
      const leg = joint(limb, a.pelvisPivot, side * p.hipX, p.hipY)
      const thigh = bone(`${limb}-thigh`, leg, 0, 0, 0, limb)
      part(thigh, (level) => tailored ? breeches(p.thigh, level)
        : compact ? buildIllustratedCompactLimb(p.thigh, 'thigh', level === 'mid' || level === 'far')
        : buildThigh(plan.faction, 'none', p.thigh), dark, 'cloth', limb)
      const knee = joint(side < 0 ? 'leftKnee' : 'rightKnee', leg, 0, -p.thigh)
      const shin = bone(`${limb}-shin`, knee, 0, 0, 0, limb)
      part(shin, (level) => tailored ? greave(plan, level)
        : compact ? buildIllustratedCompactLimb(p.shin, 'shin', level === 'mid' || level === 'far')
        : buildIllustratedShin(p.shin), leather, 'leather', limb)
      const foot = bone(`${limb}-sole`, knee, 0, -p.shin, 0, limb)
      part(foot, () => tailored ? fieldBoot(portrait) : bootLeather(buildIllustratedBoot(!player)), leather, 'leather', limb)
      legs.push(leg); knees.push(knee); feet.push(foot)
    }
    this.hands = [hands[0], hands[1]]
    this.feet = [feet[0], feet[1]]
    let cloak: THREE.Bone | null = null
    if (plan.cloak !== 'none') {
      cloak = bone('cloak-pivot', a.torsoPivot, 0, a.shoulderY + 0.015)
      if (portrait) this.capeEnds = [
        bone('cape-left-hem', cloak, -.23, -.47, -.366),
        bone('cape-right-hem', cloak, .23, -.47, -.366),
      ]
      part(cloak, () => tailored ? portrait ? buildHeroCape(plan.faction) : mantle(plan, cloth)
        : transformed(buildCloak(plan.faction, plan.cloak), { scale: { x: .87, y: .96, z: .86 } }), cloth, 'cloth')
    }
    const weapon = joint('weapon', a.torsoPivot, 0, 0)
    this.rig = {
      torsoPivot: a.torsoPivot,
      leftArm: arms[0], rightArm: arms[1], leftElbow: elbows[0], rightElbow: elbows[1],
      leftLeg: legs[0], rightLeg: legs[1], leftKnee: knees[0], rightKnee: knees[1],
      weapon, cloak, waistY: a.waistY, shoulderY: a.shoulderY, upperArm: p.upperArm,
      forearm: p.forearm, elbowRest: p.elbowRest, armSplay: p.armSplay, legSplay: p.legSplay,
      mainHand: plan.mainHand === 'right' ? 1 : -1, beast: null, boundArms: plan.boundArms, lean: p.lean,
    }
    this.bowAimPose = new BowAimPose({
      torso: a.torsoPivot, leftArm: arms[0], rightArm: arms[1],
      leftElbow: elbows[0], rightElbow: elbows[1], upperArm: p.upperArm, forearm: p.forearm,
    })
    this.root.updateMatrixWorld(true)
    for (const node of this.bones) this.bindMatrices.push(node.matrixWorld.clone())
    this.skeleton = new THREE.Skeleton(this.bones)
    const material = art.acquireMaterial('character:mixed:response-weather-v1', {
      color: 0xffffff, surface: 'cloth', vertexColors: true, attributes: { surfaceResponse: true, weatherResponse: true },
    })
    const base = this.bodyLease(this.level)
    this.body = new THREE.SkinnedMesh(base.geometry, material)
    this.body.name = 'character-body-batch'
    this.body.bind(this.skeleton, new THREE.Matrix4())
    this.root.add(this.body)
    try {
      this.bind(this.body, base)
      if (plan.armed) {
        const rootBone = new THREE.Bone()
        rootBone.name = 'weapon-root-bone'
        this.bowString.name = 'bow-string-bone'
        rootBone.add(this.bowString)
        weapon.add(rootBone)
        weapon.updateWorldMatrix(true, true)
        this.weaponSkeleton = new THREE.Skeleton([rootBone, this.bowString])
        const lease = this.weaponLease(plan.weapon, false)
        const mesh = new THREE.SkinnedMesh(lease.geometry, material)
        mesh.name = 'weapon-head'
        this.weaponSource = mesh
        weapon.add(mesh)
        mesh.bind(this.weaponSkeleton, weapon.matrixWorld)
        this.bind(mesh, lease)
        this.weaponBinding = this.bindings[this.bindings.length - 1]
        this.updateWeaponAnchors(lease.geometry)
      }
      if (plan.offhand !== 'none') {
        const offhandColor = plan.offhand === 'bundle' ? leather : cloth
        const offhandSurface = plan.offhand === 'bundle' ? 'leather' : 'metal'
        const lease = cachedLease(cache, `illustrated-offhand:${plan.offhand}:${offhandColor}`, () =>
          paintOffhand(plan, offhandColor))
        const shield = new THREE.Mesh(lease.geometry, material)
        shield.name = 'shield'
        shield.position.set(-0.82, 1.85 - a.waistY, 0.08)
        shield.rotation.z = 0.12
        a.torsoPivot.add(shield)
        this.bind(shield, lease)
        this.anchors.set('shield', { node: shield, point: new THREE.Vector3(0, 0, 0.08),
          normal: new THREE.Vector3(0, 0, 1), surface: offhandSurface, limb: 'leftArm' })
      }
      if (plan.boundArms) {
        this.ropeLease = cachedLease(cache, 'wrist-rope', buildWristRope)
        const rope = new THREE.Mesh(
          this.ropeLease.geometry,
          art.acquireMaterial('character:rope', { color: leather, surface: 'leather' }),
        )
        rope.name = 'wrist-rope'
        this.wristRope = rope
        rope.position.set(0, a.shoulderY - p.upperArm - p.forearm, 0.2)
        rope.scale.x = p.shoulderX / 0.5
        a.torsoPivot.add(rope)
      }
    } catch (error) {
      try { this.dispose() } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Character construction and cleanup failed')
      }
      throw error
    }
    this.anchors.set('torso', { node: torso, point: new THREE.Vector3(0, 0.12, p.chestDepth * 0.5),
      normal: new THREE.Vector3(0, 0, 1), surface: chestSurface, limb: null })
    this.anchors.set('head', { node: head, point: new THREE.Vector3(0, 0, 0.175),
      normal: new THREE.Vector3(0, 0, 1), surface: 'skin', limb: null })
    for (const name of LIMBS) {
      const node = this.rig[name]
      if (node) this.anchors.set(name, { node, point: new THREE.Vector3(0, -0.25, 0.13),
        normal: new THREE.Vector3(0, 0, 1), surface: 'cloth', limb: name })
    }
    this.root.userData.rig = this.rig
    this.root.userData.characterPlan = plan
    PRESENTERS.set(this.root, this)
    for (let side = 0; side < 2; side++) {
      arms[side].rotation.z = (side === 0 ? -1 : 1) * p.armSplay
      elbows[side].rotation.x = elbowRotation(p.elbowRest)
      legs[side].rotation.z = (side === 0 ? -1 : 1) * p.legSplay
    }
    weapon.rotation.set(0.34, 0, -this.rig.mainHand * 0.44)
    this.syncAttachments()
    this.poseSupport(0)
  }

  private weaponLease(kind: WeaponKind, released: boolean): ArtGeometryLease {
    const compact = this.compact && ['sword', 'greatsword', 'dagger', 'sabre', 'cleaver'].includes(kind)
    return cachedLease(this.cache, `articulated-weapon:${kind}:${released ? 'released' : 'ready'}:${compact}`, () => {
      const parts: THREE.BufferGeometry[] = []
      const take = (geometry: THREE.BufferGeometry, color: number, surface: CharacterPhysicalSurface, joint: 'rigid' | 'string' | 'arrow') => {
        parts.push(geometry)
        paint(geometry, color, surface)
        const position = geometry.getAttribute('position')
        const indices = new Uint16Array(position.count * 4)
        const weights = new Float32Array(position.count * 4)
        for (let i = 0; i < position.count; i++) {
          const weight = joint === 'arrow' ? 1 : joint === 'string' ? Math.max(0, 1 - Math.abs(position.getY(i)) / 0.74) : 0
          indices[i * 4 + 1] = 1
          weights[i * 4] = 1 - weight
          weights[i * 4 + 1] = weight
        }
        geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4))
        geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
      }
      try {
        if (kind === 'bow') {
          take(buildIllustratedBowString(), CHARACTER_PHYSICAL_PALETTE.dark, 'dark', 'string')
          if (!released) take(buildIllustratedNockedArrow(), CHARACTER_PHYSICAL_PALETTE.metal, 'metal', 'arrow')
        } else take(buildWeaponHead(kind, compact), CHARACTER_PHYSICAL_PALETTE.metal, 'metal', 'rigid')
        take(buildWeaponGrip(kind, compact), CHARACTER_PHYSICAL_PALETTE.leather, 'leather', 'rigid')
        const result = mergeAll(parts, { dispose: false, name: `character-weapon:${kind}:${released ? 'released' : 'ready'}` })
        if (kind === 'bow') result.translate(0, 0, -0.17)
        return result
      } finally { for (const part of parts) part.dispose() }
    })
  }

  private updateWeaponAnchors(geometry: THREE.BufferGeometry): void {
    const positions = geometry.getAttribute('position')
    const bow = this.activeWeapon === 'bow'
    let maximum = -Infinity
    for (let i = 0; i < positions.count; i++) maximum = Math.max(maximum, bow ? positions.getZ(i) : positions.getY(i))
    const tip = new THREE.Vector3()
    let tips = 0
    for (let i = 0; i < positions.count; i++) {
      if (Math.abs((bow ? positions.getZ(i) : positions.getY(i)) - maximum) > 1e-5) continue
      tip.add(this.scratch.fromBufferAttribute(positions, i))
      tips++
    }
    if (tips === 0) throw new Error('Weapon geometry has no finite tip')
    tip.multiplyScalar(1 / tips)
    const limb = this.rig.mainHand > 0 ? 'rightArm' : 'leftArm'
    this.anchors.set('weaponGrip', { node: this.rig.weapon!, point: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 0, 1), surface: 'leather', limb })
    this.anchors.set('weaponTip', { node: bow && !this.bowReleased ? this.bowString : this.rig.weapon!, point: tip,
      normal: new THREE.Vector3(0, bow ? 0 : 1, bow ? 1 : 0), surface: 'metal', limb })
    this.anchors.set('weapon', { node: this.rig.weapon!, point: new THREE.Vector3(0, 0.65, 0),
      normal: new THREE.Vector3(0, 0, 1), surface: bow ? 'leather' : 'metal', limb })
  }

  private selectWieldingHand(): void {
    const preferred = this.activeWeapon === 'bow' ? -1 : this.plan.mainHand === 'right' ? 1 : -1
    const main = preferred > 0 ? 'rightArm' : 'leftArm'
    const other = preferred > 0 ? 'leftArm' : 'rightArm'
    this.rig.mainHand = this.appearance[main] === 'missing' && this.appearance[other] !== 'missing' ? -preferred : preferred
  }

  private setWeapon(kind: WeaponKind, released: boolean, committed?: () => void): void {
    if (!this.weaponSource || !this.weaponBinding) throw new Error('An unarmed character cannot draw a weapon')
    if (kind === this.activeWeapon && released === this.bowReleased) {
      committed?.()
      return
    }
    const lease = this.weaponLease(kind, released)
    let outcome
    try { outcome = this.art.replaceRenderSourceGeometry(this.weaponBinding, lease) }
    catch (error) { lease.release(); throw error }
    this.sourceBases.set(this.weaponSource, lease)
    this.activeWeapon = kind
    this.bowReleased = released
    if (released || kind !== 'bow') this.bowString.position.z = 0
    this.selectWieldingHand()
    this.updateWeaponAnchors(lease.geometry)
    committed?.()
    if (outcome.status === 'committed-with-errors') throw outcome.error
  }

  beginArrowPresentation(direction: THREE.Vector3, verticalAim: number): void {
    this.assertActive()
    if (!this.player || this.plan.faction !== 'elf' ||
        ![direction.x, direction.z, verticalAim].every(Number.isFinite) || Math.hypot(direction.x, direction.z) < 1e-10 ||
        (this.appearance.leftArm === 'missing' && this.appearance.rightArm === 'missing')) {
      throw new Error('Player bow presentation requires an elf and a finite shot direction')
    }
    this.setWeapon('bow', true)
    this.arrowRemaining = ARROW_PRESENTATION_SECONDS
    this.arrowDirection.set(direction.x, verticalAim, direction.z).normalize()
    this.stowOffhand(true)
    if (!this.bowAiming) this.poseArrowRecovery()
  }

  advanceActionPresentation(delta: number, interrupted: boolean): void {
    this.assertActive()
    if (!Number.isFinite(delta) || delta < 0) throw new Error('Invalid character presentation timestep')
    if (interrupted && this.bowAiming) {
      this.setBowAiming(false)
      return
    }
    if (this.arrowRemaining <= 0) return
    this.arrowRemaining = interrupted ? 0 : Math.max(0, this.arrowRemaining - delta)
    if (this.arrowRemaining > 0) return
    if (this.bowAiming) {
      this.setWeapon('bow', false)
      this.bowString.position.z = -BOW_AIM_DRAW
      return
    }
    this.setWeapon(this.plan.weapon, false)
    this.rig.weapon!.matrixAutoUpdate = true
    this.stowOffhand(false)
  }

  private stowOffhand(stowed: boolean): void {
    const shield = this.anchors.get('shield')?.node
    if (!shield) return
    shield.position.set(stowed ? 0 : -0.82,
      stowed ? this.rig.shoulderY - 0.28 : 1.85 - this.rig.waistY, stowed ? -0.44 : 0.08)
    shield.rotation.set(0, stowed ? Math.PI : 0, stowed ? 0 : 0.12)
  }

  poseArrowRecovery(): void {
    this.assertActive()
    if (this.bowAiming || this.arrowRemaining <= 0) return
    const arm = this.rig.mainHand > 0 ? this.rig.rightArm! : this.rig.leftArm!
    const elbow = this.rig.mainHand > 0 ? this.rig.rightElbow! : this.rig.leftElbow!
    const progress = 1 - this.arrowRemaining / ARROW_PRESENTATION_SECONDS
    const recoil = Math.sin(progress * Math.PI)
    arm.rotation.set(-1.22 + recoil * 0.14, 0, this.rig.mainHand * 0.1, 'XYZ')
    elbow.rotation.set(elbowRotation(0.12 + recoil * 0.12), 0, 0, 'XYZ')
    const weapon = this.rig.weapon!
    weapon.matrixAutoUpdate = true
    this.syncAttachments()
    this.aimForward.copy(this.arrowDirection)
    this.aimForward.y += recoil * 0.05
    this.aimForward.normalize()
    this.aimUp.set(0, 1, 0)
    this.aimSide.crossVectors(this.aimUp, this.aimForward).normalize()
    this.aimUp.crossVectors(this.aimForward, this.aimSide).normalize()
    this.scratch.setFromMatrixPosition(this.hands[this.rig.mainHand > 0 ? 1 : 0].matrixWorld)
    const e = this.anatomy.torsoPivot.matrixWorld.elements
    this.aimSide.multiplyScalar(Math.hypot(e[0], e[1], e[2]))
    this.aimUp.multiplyScalar(Math.hypot(e[4], e[5], e[6]))
    this.aimForward.multiplyScalar(Math.hypot(e[8], e[9], e[10]))
    this.aimMatrix.makeBasis(this.aimSide, this.aimUp, this.aimForward).setPosition(this.scratch)
    this.inverse.copy(this.anatomy.torsoPivot.matrixWorld).invert()
    weapon.matrixAutoUpdate = false
    weapon.matrix.multiplyMatrices(this.inverse, this.aimMatrix)
    weapon.matrixWorldNeedsUpdate = true
    this.syncAttachments()
  }

  /** Gameplay owns the mode. This only swaps the existing render source and pose. */
  setBowAiming(enabled: boolean): void {
    this.assertActive()
    if (enabled === this.bowAiming) return
    if (enabled) {
      if (!this.player || this.plan.faction !== 'elf' || !this.weaponSource ||
          (this.appearance.leftArm === 'missing' && this.appearance.rightArm === 'missing')) {
        throw new Error('Held bow presentation requires an armed elf player with a surviving arm')
      }
      const nodes = [
        this.rig.weapon!, this.rig.leftArm!, this.rig.rightArm!, this.rig.leftElbow!, this.rig.rightElbow!,
        ...this.hands, ...[this.anchors.get('shield')?.node].filter((node) => node !== undefined),
      ]
      if (this.arrowRemaining > 0) this.stowOffhand(false)
      const restore = nodes.map((node) => ({
        node, position: node.position.clone(), quaternion: node.quaternion.clone(),
        scale: node.scale.clone(), matrix: node.matrix.clone(), matrixAutoUpdate: node.matrixAutoUpdate,
      }))
      this.setWeapon('bow', this.arrowRemaining > 0, () => {
        this.bowRestore = restore
        this.bowAiming = true
        this.bowAimPose.reset()
        this.bowString.position.z = this.bowReleased ? 0 : -BOW_AIM_DRAW
        this.stowOffhand(true)
      })
    } else {
      this.setWeapon(this.plan.weapon, false, () => {
        this.arrowRemaining = 0
        this.bowAiming = false
        for (const saved of this.bowRestore) {
          saved.node.position.copy(saved.position)
          saved.node.quaternion.copy(saved.quaternion)
          saved.node.scale.copy(saved.scale)
          saved.node.matrix.copy(saved.matrix)
          saved.node.matrixAutoUpdate = saved.matrixAutoUpdate
          saved.node.matrixWorldNeedsUpdate = true
        }
        this.bowRestore = []
        this.rig.weapon!.matrixAutoUpdate = true
        this.selectWieldingHand()
        this.syncAttachments()
      })
    }
  }

  /** Apply last, after the ordinary pose/grounding pass. Never feeds gameplay aim. */
  poseBowAim(origin: THREE.Vector3, direction: THREE.Vector3): void {
    this.assertActive()
    if (!this.bowAiming) return
    const progress = 1 - this.arrowRemaining / ARROW_PRESENTATION_SECONDS
    const recoil = this.arrowRemaining > 0 ? Math.sin(progress * Math.PI) : 0
    const main = this.rig.mainHand > 0 ? 1 : -1
    const otherLimb = main > 0 ? 'leftArm' : 'rightArm'
    const support = this.appearance[otherLimb] !== 'missing'
    this.bowAimPose.apply(origin, direction, main, support, this.bowReleased, recoil)
    const weapon = this.rig.weapon!
    this.inverse.copy(this.anatomy.torsoPivot.matrixWorld).invert()
    weapon.matrixAutoUpdate = false
    weapon.matrix.multiplyMatrices(this.inverse, this.bowAimPose.frame)
    weapon.matrixWorldNeedsUpdate = true
    this.bowString.position.z = this.bowReleased ? 0 : -this.bowAimPose.drawMeters
    this.stowOffhand(true)
    for (const side of [-1, 1]) {
      if (side !== main && !support) continue
      const hand = this.hands[side > 0 ? 1 : 0]
      hand.parent!.updateWorldMatrix(true, false)
      this.inverse.copy(hand.parent!.matrixWorld).invert()
      this.aimMatrix.copy(this.bowAimPose.frame)
      if (side !== main) this.aimMatrix.setPosition(this.bowAimPose.nock)
      hand.matrixAutoUpdate = false
      hand.matrix.multiplyMatrices(this.inverse, this.aimMatrix)
      hand.matrixWorldNeedsUpdate = true
    }
  }

  setBowRelease(released: boolean): void {
    this.assertActive()
    if (this.plan.weapon !== 'bow' || this.arrowRemaining > 0) return
    this.setWeapon('bow', released)
  }

  get arrowPresentationActive(): boolean { return this.arrowRemaining > 0 }
  get bowAimingActive(): boolean { return this.bowAiming }
  get weaponKind(): WeaponKind { return this.activeWeapon }
  get jointCount(): number { return this.skeleton.bones.length + (this.weaponSkeleton?.bones.length ?? 0) }

  private detailLevel(level: CharacterVisualLevel): CharacterVisualLevel {
    return this.quality === 'low' && (level === 'near' || level === 'hero') ? 'mid'
      : this.quality === 'balanced' && level === 'hero' ? 'near' : level
  }

  private bodyLease(level: CharacterVisualLevel): ArtGeometryLease {
    const detail = this.detailLevel(level)
    const key = `${CHARACTER_ART_REVISION}:${JSON.stringify(this.plan)}:${detail}:${this.compact}:${this.quality}`
    const retained = this.recentBodies.get(key)
    if (retained) {
      const lease = cachedLease(this.cache, key, () => { throw new Error('Retained character geometry was lost') })
      this.recentBodies.delete(key)
      this.recentBodies.set(key, retained)
      return lease
    }
    const lease = cachedLease(this.cache, key, () => {
      const geometries: THREE.BufferGeometry[] = []
      try {
        for (const part of this.parts) {
          const built = part.build(detail)
          // Compact within a rigid part before adding constant palette/skin channels.
          // This preserves index reuse instead of expanding every face during merging.
          built.deleteAttribute('uv')
          let geometry = built
          if (!built.index) {
            try { geometry = mergeVertices(built, 1e-5) } finally { built.dispose() }
          }
          geometries.push(geometry)
          paint(geometry, part.color, part.surface)
          const index = this.bones.indexOf(part.bone)
          geometry.applyMatrix4(this.bindMatrices[index])
          // applyMatrix4 does not transform custom outline normals.
          bakeOutlineNormals(geometry)
          const count = geometry.getAttribute('position').count
          const indices = new Uint16Array(count * 4)
          const weights = new Float32Array(count * 4)
          for (let i = 0; i < count; i++) { indices[i * 4] = index; weights[i * 4] = 1 }
          const cape = part.bone === this.rig.cloak ? this.capeEnds : undefined
          if (cape || (this.quality === 'high' && part.bone.name === 'torso')) {
            // Both layers keep their original owner for injury partitioning.
            // Stitching follows the same continuous field as the fabric.
            const position = geometry.getAttribute('position')
            const left = cape ? this.bones.indexOf(cape[0]) : this.bones.findIndex((b) => b.name === 'leftLeg-thigh')
            const right = cape ? this.bones.indexOf(cape[1]) : this.bones.findIndex((b) => b.name === 'rightLeg-thigh')
            const pin = cape ? this.plan.proportions.shoulderY - .23 : this.plan.proportions.hipY
            const width = cape ? .48 : .145
            for (let i = 0; i < count; i++) {
              const below = pin - position.getY(i)
              if (below <= 0) continue
              const follow = cape ? THREE.MathUtils.smoothstep(below, 0, .92)
                : .72 * THREE.MathUtils.smoothstep(below, 0, .29)
              const side = THREE.MathUtils.smoothstep(position.getX(i), -width, width)
              indices[i * 4 + 1] = left
              indices[i * 4 + 2] = right
              weights[i * 4] = 1 - follow
              weights[i * 4 + 1] = follow * (1 - side)
              weights[i * 4 + 2] = follow * side
            }
          }
          geometry.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4))
          geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
        }
        // Every input is now indexed and has the explicit, identical character layout.
        // These are exclusive temporary inputs; finally below releases them, not the result.
        const merged = mergeGeometries(geometries, false)
        if (!merged) throw new Error('Character body parts disagree on their explicit indexed layout')
        merged.name = `character-body:${detail}`
        return merged
      } finally {
        for (const geometry of geometries) geometry.dispose()
      }
    })
    try {
      this.recentBodies.set(key, cachedLease(this.cache, key, () => {
        throw new Error('Newly acquired character geometry was lost')
      }))
      if (this.recentBodies.size > BODY_GEOMETRY_RETENTION) {
        const oldest = this.recentBodies.keys().next().value
        if (oldest === undefined) throw new Error('Character geometry retention is inconsistent')
        const previous = this.recentBodies.get(oldest)!
        this.recentBodies.delete(oldest)
        previous.release()
      }
      return lease
    } catch (error) {
      try { lease.release() } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Character retention and lease cleanup failed')
      }
      throw error
    }
  }

  updateLod(camera: THREE.PerspectiveCamera, policy: VisualQualityPolicy): void {
    this.assertActive()
    this.root.getWorldPosition(this.scratch)
    const distance = Math.max(0.2, this.scratch.distanceTo(camera.position))
    const projected = (this.plan.proportions.headY + 0.32) * this.root.scale.y * camera.zoom *
      policy.lod.distanceScale / (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
    const projectedLevel = selectCharacterVisualLevel(this.level, projected, this.player, policy.lod.hysteresis)
    const level = this.healthBarVisible && projectedLevel === 'far' ? 'mid' : projectedLevel
    if (this.detailLevel(level) !== this.detailLevel(this.level)) {
      const base = this.bodyLease(level)
      const altered = LIMBS.some((name) => this.appearance[name] !== 'healthy')
      let lease = base
      if (altered) {
        try { lease = this.appearanceLease(base.geometry) } finally { base.release() }
      }
      let outcome
      try { outcome = this.art.replaceRenderSourceGeometry(this.bindings[0], lease) }
      catch (error) { lease.release(); throw error }
      this.sourceBases.set(this.body, lease)
      this.level = level
      if (outcome.status === 'committed-with-errors') throw outcome.error
    }
    this.level = level
    // Coarse actors keep equipment, but do not pay all the near ink/shadow passes.
    for (const source of this.sources) {
      source.castShadow = policy.quality !== 'low' && (level === 'hero' || level === 'near')
      const ink = level !== 'far' && (level !== 'mid' || source === this.body)
      source.userData.characterInkEnabled = ink
      for (const child of source.children) {
        if (!StylizedArtLibrary.isOutlineShell(child)) continue
        if (typeof child.userData.policyOutlineEnabled === 'boolean') child.visible = child.userData.policyOutlineEnabled && ink
        else if (!ink) child.visible = false
      }
    }
    this.updateStatusPresentation()
  }

  attachContactShadow(shadow: THREE.Object3D): void {
    this.assertActive()
    if (this.contactShadow) throw new Error('Character contact shadow is already attached')
    this.contactShadow = shadow
    shadow.userData.visualSubsystem = 'dynamicArt'
    this.root.add(shadow)
    this.updateStatusPresentation()
  }

  attachFactionRing(ring: THREE.Object3D): void {
    this.assertActive()
    if (this.factionRing) throw new Error('Character faction ring is already attached')
    this.factionRing = ring
    ring.userData.visualSubsystem = 'dynamicArt'
    this.root.add(ring)
    this.updateStatusPresentation()
  }

  projectGroundMarkers(sample: (x: number, z: number, normal: THREE.Vector3) => number | undefined): void {
    if (!this.contactShadow?.visible && !this.factionRing?.visible) return
    const origin = this.root.getWorldPosition(this.scratch)
    const normal = this.armTarget
    const y = sample(origin.x, origin.z, normal)
    if (y === undefined) {
      if (this.contactShadow) this.contactShadow.visible = false
      if (this.factionRing) this.factionRing.visible = false
      return
    }
    this.inverse.copy(this.root.matrixWorld).invert()
    // World to parent space for a normal is the transpose of the parent's linear transform.
    normal.applyMatrix3(this.normalMatrix.setFromMatrix4(this.root.matrixWorld).transpose()).normalize()
    if (this.contactShadow) {
      this.contactShadow.position.copy(origin).setY(y + .024).applyMatrix4(this.inverse)
      this.contactShadow.quaternion.setFromUnitVectors(SHADOW_NORMAL, normal)
    }
    if (this.factionRing) {
      this.factionRing.position.copy(origin).setY(y + .052).applyMatrix4(this.inverse)
      this.factionRing.quaternion.setFromUnitVectors(RING_NORMAL, normal)
    }
  }

  setStatusPresentation(healthBarVisible: boolean, alive: boolean): void {
    this.assertActive()
    this.healthBarVisible = healthBarVisible
    this.alive = alive
    this.updateStatusPresentation()
  }

  private updateStatusPresentation(): void {
    if (this.factionRing) this.factionRing.visible = this.alive && !this.healthBarVisible &&
      !(this.quality === 'low' && this.level === 'far')
    if (this.contactShadow) this.contactShadow.visible = this.alive && this.level !== 'far' &&
      !(this.quality === 'low' && this.level === 'mid')
  }

  private bind(source: THREE.Mesh, base: ArtGeometryLease): void {
    source.castShadow = true
    source.receiveShadow = true
    source.userData.visualSubsystem = 'dynamicArt'
    let binding: ArtRenderSourceBinding
    try {
      binding = this.art.bindRenderSource(source, { geometryLease: base, visibility: this.player, deformationPadding: 0.9 })
    } catch (error) {
      base.release()
      throw error
    }
    this.sources.push(source)
    this.bindings.push(binding)
    this.sourceBases.set(source, base)
  }

  setAppearance(next: CharacterAppearance): void {
    this.assertActive()
    let changed = false
    for (const name of LIMBS) {
      const status = next[name] ?? this.appearance[name]
      if (!['healthy', 'wounded', 'missing', 'prosthetic'].includes(status)) throw new Error('Invalid character limb appearance')
      changed ||= status !== this.appearance[name]
    }
    if (!changed) return
    const state = { ...this.appearance }
    for (const name of LIMBS) state[name] = next[name] ?? state[name]
    const base = this.bodyLease(this.level)
    let lease: ArtGeometryLease
    try { lease = this.appearanceLease(base.geometry, state) } finally { base.release() }
    let outcome
    try { outcome = this.art.replaceRenderSourceGeometry(this.bindings[0], lease) }
    catch (error) { lease.release(); throw error }
    this.sourceBases.set(this.body, lease)
    Object.assign(this.appearance, state)
    for (const name of LIMBS) {
      const joint = this.rig[name]
      if (joint) joint.visible = state[name] !== 'missing'
    }
    this.selectWieldingHand()
    if (this.bowAiming && state.leftArm === 'missing' && state.rightArm === 'missing') this.setBowAiming(false)
    if (outcome.status === 'committed-with-errors') throw outcome.error
  }

  private appearanceLease(geometry: THREE.BufferGeometry, state = this.appearance): ArtGeometryLease {
    const copy = geometry.clone()
    try {
      const skin = copy.getAttribute('skinIndex')
      const color = copy.getAttribute('color')
      const surface = copy.getAttribute(ART_SURFACE_ATTRIBUTE)
      const weather = copy.getAttribute(ART_WEATHER_ATTRIBUTE)
      const prosthetic = new THREE.Color(CHARACTER_PHYSICAL_PALETTE.metal)
      const wound = new THREE.Color(0x703b35)
      for (let i = 0; i < skin.count; i++) {
        const bone = skin.getX(i), limb = this.boneLimb[bone]
        if (!limb) continue
        const status = state[LIMBS[limb - 1]]
        if (status === 'prosthetic') {
          color.setXYZ(i, prosthetic.r, prosthetic.g, prosthetic.b)
          surface.setXYZW(i, ...SURFACES.metal)
          weather.setXY(i, ...SURFACE_WEATHER_RESPONSE.metal)
        } else if (status === 'wounded' && (this.bones[bone].name.endsWith('-upper') || this.bones[bone].name.endsWith('-thigh'))) {
          this.scratch.fromBufferAttribute(copy.getAttribute('position'), i).applyMatrix4(this.skeleton.boneInverses[bone])
          if (this.scratch.z > 0.05 && this.scratch.y < -0.08 && this.scratch.y > -0.4) {
            color.setXYZ(i, wound.r, wound.g, wound.b)
          }
        }
      }
      const indices: number[] = []
      const index = copy.index!
      for (let i = 0; i < index.count; i += 3) {
        let hidden = false
        for (let corner = 0; corner < 3; corner++) {
          const limb = this.boneLimb[skin.getX(index.getX(i + corner))]
          if (limb && state[LIMBS[limb - 1]] === 'missing') hidden = true
        }
        if (!hidden) indices.push(index.getX(i), index.getX(i + 1), index.getX(i + 2))
      }
      copy.setIndex(indices)
      return ownedLease(copy)
    } catch (error) { copy.dispose(); throw error }
  }

  /** Reads final joint frames, including all axes and nonuniform variation, without gameplay writes. */
  syncAttachments(): void {
    this.assertActive()
    const weapon = this.rig.weapon
    if (!weapon) return
    const hand = this.hands[this.rig.mainHand > 0 ? 1 : 0]
    this.anatomy.torsoPivot.updateWorldMatrix(true, true)
    this.inverse.copy(this.anatomy.torsoPivot.matrixWorld).invert()
    this.scratch.setFromMatrixPosition(hand.matrixWorld).applyMatrix4(this.inverse)
    weapon.position.copy(this.scratch)
    // A local quaternion cannot undo a sheared parent from nonuniform art scale.
    // Preserve the full handle frame so fingers and grip agree on every axis.
    weapon.updateWorldMatrix(true, false)
    this.inverse.copy(hand.parent!.matrixWorld).invert()
    hand.matrixAutoUpdate = false
    hand.matrix.multiplyMatrices(this.inverse, weapon.matrixWorld)
    hand.matrixWorldNeedsUpdate = true
    if (this.wristRope?.visible) {
      this.root.updateWorldMatrix(true, true)
      this.inverse.copy(this.anatomy.torsoPivot.matrixWorld).invert()
      this.armLocal.setFromMatrixPosition(this.hands[0].matrixWorld).applyMatrix4(this.inverse)
      this.armTarget.setFromMatrixPosition(this.hands[1].matrixWorld).applyMatrix4(this.inverse)
      this.wristRope.position.copy(this.armLocal).add(this.armTarget).multiplyScalar(0.5)
      this.armTarget.sub(this.armLocal)
      this.wristRope.scale.set(this.armTarget.length(), 0.65, 0.65)
      this.armLocal.set(1, 0, 0)
      this.wristRope.quaternion.setFromUnitVectors(this.armLocal, this.armTarget.normalize())
    }
  }

  /**
   * Fit a support arm to a real equipment-space handle; never move the shield or collider.
   * `drawing` swings the elbow out and back for a bowstring instead of down at the side.
   */
  private fitArm(side: number, target: THREE.Vector3, drawing = false): void {
    const arm = side < 0 ? this.rig.leftArm! : this.rig.rightArm!
    const elbow = side < 0 ? this.rig.leftElbow! : this.rig.rightElbow!
    if (!arm.visible) return
    this.armTarget.copy(target).sub(arm.position)
    const scale = arm.scale.y
    const upper = this.plan.proportions.upperArm
    const forearm = this.plan.proportions.forearm
    const reach = this.armTarget.length()
    let minimum = 0.02, maximum = 2.55
    // Nonuniform upper-arm scale makes the endpoint locus elliptical, not circular.
    for (let iteration = 0; iteration < 14; iteration++) {
      const angle = (minimum + maximum) * 0.5
      const length = Math.hypot((upper + forearm * Math.cos(angle)) * scale, forearm * Math.sin(angle))
      if (length > reach) minimum = angle
      else maximum = angle
    }
    const angle = (minimum + maximum) * 0.5
    // The bend carries the hand forward of the upper arm, the way an elbow flexes.
    this.armLocal.set(0, -(upper + forearm * Math.cos(angle)) * scale, forearm * Math.sin(angle)).normalize()
    if (reach < 1e-6) return
    this.armTarget.multiplyScalar(1 / reach)
    this.orientation.setFromUnitVectors(this.armLocal, this.armTarget)
    if (drawing) this.elbowPole.set(side * 0.8, -0.1, -1)
    else this.elbowPole.set(side * 0.5, -1, 0)
    swivelElbowTowardPole(this.orientation, this.armTarget, this.elbowPole)
    arm.quaternion.copy(this.orientation)
    elbow.rotation.set(elbowRotation(angle), 0, 0, 'XYZ')
  }

  poseSupport(draw: number): void {
    this.assertActive()
    if (this.bowAiming) return
    const weapon = this.rig.weapon!
    const kind = this.activeWeapon
    const shield = this.arrowRemaining > 0 ? undefined : this.anchors.get('shield')?.node
    this.bowString.position.z = kind === 'bow' && !this.bowReleased ? -draw * 0.3 : 0
    this.anatomy.torsoPivot.updateWorldMatrix(true, true)
    this.inverse.copy(this.anatomy.torsoPivot.matrixWorld).invert()
    if (shield) {
      this.scratch.set(0, 0.02, -0.11).applyMatrix4(shield.matrixWorld).applyMatrix4(this.inverse)
      this.fitArm(-1, this.scratch)
    } else if (SUPPORT_WEAPONS.has(kind) || kind === 'bow') {
      this.scratch.set(kind === 'bow' ? 0.02 : 0, kind === 'bow' ? 0 : -0.28, kind === 'bow' ? -0.23 - draw * 0.3 : 0)
        .applyMatrix4(weapon.matrixWorld).applyMatrix4(this.inverse)
      this.fitArm(-this.rig.mainHand, this.scratch, kind === 'bow')
    }
    const side = this.rig.mainHand > 0 ? 0 : 1
    const hand = this.hands[side]
    if ((shield || SUPPORT_WEAPONS.has(kind)) && hand.parent) {
      hand.parent.updateWorldMatrix(true, false)
      const handle = shield ?? weapon
      handle.updateWorldMatrix(true, false)
      this.inverse.copy(hand.parent.matrixWorld).invert()
      // Keep the solved wrist position while matching the handle orientation.
      this.scratch.set(0, -this.plan.proportions.forearm, 0).applyMatrix4(hand.parent.matrixWorld)
      hand.matrix.copy(handle.matrixWorld).setPosition(this.scratch).premultiply(this.inverse)
      hand.matrixAutoUpdate = false
      hand.matrixWorldNeedsUpdate = true
    }
  }

  secondaryMotion(delta: number, stride: number, attack: number, reducedMotion: boolean): void {
    this.assertActive()
    const cloak = this.rig.cloak
    if (!cloak) return
    const scale = reducedMotion ? 0.15 : 1
    const pitch = (0.035 + Math.abs(stride) * (this.capeEnds ? .13 : .21) + attack * 0.08) * scale
    const roll = stride * 0.065 * scale
    this.clothPitch = THREE.MathUtils.damp(this.clothPitch, pitch, 8, delta)
    this.clothRoll = THREE.MathUtils.damp(this.clothRoll, roll, 6, delta)
    cloak.rotation.set(this.clothPitch, 0, this.clothRoll, 'XYZ')
    if (this.capeEnds) {
      this.flutter += delta * (2.4 + this.clothPitch * 19)
      const flutter = (.046 + this.clothPitch * .83) * scale
      for (let i = 0; i < 2; i++) {
        const wave = this.flutter + i * 1.83
        this.capeEnds[i].rotation.set((.65 + Math.sin(wave)) * flutter,
          Math.cos(wave) * flutter * .42, this.clothRoll * .8, 'XYZ')
      }
    }
  }

  playerStride(delta: number, phase: number, motion: number): number {
    return Math.sin(phase) * .62 * this.drive.advance(motion, delta)
  }

  faceTravel(delta: number, locked: boolean, attacking: boolean, travelYaw?: number): void {
    this.turn.follow(this.anatomy.bodyPivot, this.root.rotation.y, delta, attacking ? 32 : 18, locked)
    // Shield and bow users can strafe or backpedal while the weapon faces the target.
    const direction = locked && travelYaw !== undefined ? travelYaw - this.root.rotation.y : 0
    this.lateral = THREE.MathUtils.damp(this.lateral, Math.sin(direction), 14, delta)
    this.longitudinal = THREE.MathUtils.damp(this.longitudinal, Math.cos(direction), 14, delta)
  }

  ground(
    delta: number, sampleHeight: (x: number, z: number) => number,
    grounded: boolean, baseBodyHeight: number, phase: number, speed = 0, motion = this.drive.value,
  ): void {
    this.assertActive()
    const { bodyPivot: body, pelvisPivot: hips } = this.anatomy
    const { thigh, shin } = this.plan.proportions
    const length = thigh + shin
    this.run = THREE.MathUtils.damp(this.run, THREE.MathUtils.smoothstep(speed, 4, 8), 14, delta)
    body.position.y = baseBodyHeight
    if ((!grounded && !this.player) || this.level === 'far') {
      this.pelvisOffset = 0
      for (const foot of this.feet) this.footFrame.reset(foot)
      return
    }
    const air = this.airborne.advance(grounded ? 0 : 1, delta)
    const surface = grounded ? sampleHeight : this.airPlane
    hips.updateWorldMatrix(true, false)
    let correction = Infinity
    for (let side = 0; side < 2; side++) {
      const name = side === 0 ? 'leftLeg' : 'rightLeg'
      if (this.appearance[name] === 'missing') continue
      const step = this.steps[side]
      step.sample(phase + side * Math.PI, motion, length * (.345 + .07 * this.run),
        length * (.135 + .058 * this.run), this.run)
      step.forward += (side === 0 ? .17 : -.21) * air
      step.lift += (side === 0 ? .158 : .093) * air
      const stance = (side === 0 ? -1 : 1) * this.rig.legSplay * length
      correction = Math.min(correction, step.project(this.rig[name]!, length, surface,
        stance, this.lateral, this.longitudinal))
    }
    // The longer reach constrains the hips; a swinging knee must not lift the planted boot.
    const offset = correction === Infinity ? 0 : THREE.MathUtils.clamp(
      correction / this.root.scale.y - .023 - motion * .032, -.18, .12) * (1 - air)
    this.pelvisOffset = THREE.MathUtils.damp(this.pelvisOffset, offset, 22, delta)
    body.position.y += this.pelvisOffset
    hips.updateWorldMatrix(true, false)
    this.inverse.copy(hips.matrixWorld).invert()
    for (let side = 0; side < 2; side++) {
      const name = side === 0 ? 'leftLeg' : 'rightLeg'
      if (this.appearance[name] === 'missing') continue
      const knee = side === 0 ? this.rig.leftKnee! : this.rig.rightKnee!
      const step = this.steps[side]
      step.fit(this.rig[name]!, knee, thigh, shin, this.inverse)
      const toePitch = step.lift * THREE.MathUtils.clamp(1.35 - step.forward * 3, -.65, 2.8)
      this.footFrame.apply(this.feet[side], body, surface, toePitch)
    }
    // The pelvis adjustment carries the whole skeleton; equipment must see its final frame.
    this.syncAttachments()
  }

  sampleContact(part: CharacterContactPart, target: CharacterContact): boolean {
    this.assertActive()
    const anchor = this.anchors.get(part)
    const weaponPart = part === 'weapon' || part === 'weaponGrip' || part === 'weaponTip'
    const limb = weaponPart ? this.rig.mainHand > 0 ? 'rightArm' : 'leftArm' : anchor?.limb
    if (!anchor || (limb && this.appearance[limb] === 'missing')) return false
    for (let node: THREE.Object3D | null = anchor.node; node; node = node.parent) {
      if (!node.visible) return false
    }
    anchor.node.updateWorldMatrix(true, false)
    target.point.copy(anchor.point).applyMatrix4(anchor.node.matrixWorld)
    this.normalMatrix.getNormalMatrix(anchor.node.matrixWorld)
    target.normal.copy(anchor.normal).applyMatrix3(this.normalMatrix).normalize()
    target.surface = !weaponPart && limb && this.appearance[limb] === 'prosthetic' ? 'metal' : anchor.surface
    return true
  }

  allocationReceipts(): VisualAllocationReceipt[] {
    this.assertActive()
    const receipts: VisualAllocationReceipt[] = []
    const addGeometry = (geometry: THREE.BufferGeometry, kind: 'geometry' | 'binding-clone') => {
      const buffers = new Set<ArrayBufferLike>()
      for (const attribute of Object.values(geometry.attributes)) buffers.add(attribute.array.buffer)
      if (geometry.index) buffers.add(geometry.index.array.buffer)
      for (const identity of buffers) receipts.push({
        identity, chargedTo: 'dynamicArt', kind, cpuBytes: identity.byteLength, gpuBytes: null,
      })
    }
    for (const source of this.sources) {
      const base = this.sourceBases.get(source)!
      addGeometry(base.geometry, 'geometry')
      if (source.geometry !== base.geometry) addGeometry(source.geometry, 'binding-clone')
    }
    for (const retained of this.recentBodies.values()) addGeometry(retained.geometry, 'geometry')
    if (this.ropeLease) addGeometry(this.ropeLease.geometry, 'geometry')
    if (this.skeleton.boneMatrices) receipts.push({
      identity: this.skeleton.boneMatrices.buffer, chargedTo: 'dynamicArt', kind: 'skin',
      cpuBytes: this.skeleton.boneMatrices.byteLength, gpuBytes: null,
    })
    if (this.weaponSkeleton?.boneMatrices) receipts.push({
      identity: this.weaponSkeleton.boneMatrices.buffer, chargedTo: 'dynamicArt', kind: 'skin',
      cpuBytes: this.weaponSkeleton.boneMatrices.byteLength, gpuBytes: null,
    })
    // Matrix4.elements is a JS array, not an observable byte-addressed backing store.
    // Its runtime-dependent storage remains outside this explicitly incomplete inventory.
    return receipts
  }

  get geometryBytes(): number {
    return this.sources.reduce((sum, source) => sum + artGeometryBytes(source.geometry), 0)
  }

  private assertActive(): void {
    if (this.disposed) throw new Error('Character presenter is disposed')
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    PRESENTERS.delete(this.root)
    const owners = [
      ...[...this.recentBodies.values()].map((lease) => ({ dispose: () => lease.release() })),
      { dispose: () => this.skeleton.dispose() },
      { dispose: () => this.weaponSkeleton?.dispose() },
      ...this.bindings.map((binding) => ({ dispose: () => this.art.releaseRenderSource(binding) })),
    ]
    const ropeLease = this.ropeLease
    this.ropeLease = null
    this.recentBodies.clear()
    this.bowRestore = []
    this.bowAiming = false
    this.arrowRemaining = 0
    if (ropeLease) owners.push({ dispose: () => ropeLease.release() })
    try { disposeOwnedVisualResources(owners) }
    finally {
      for (const source of this.sources) source.removeFromParent()
      this.sourceBases.clear()
      this.bindings.length = 0
      this.sources.length = 0
    }
  }
}

export function createCharacterPresenter(
  plan: CharacterPlan, art: StylizedArtLibrary, cache: GeometryCache, player: boolean, quality: VisualQuality = 'balanced',
): CharacterPresenter {
  return new CharacterPresenter(plan, art, cache, player, quality)
}
