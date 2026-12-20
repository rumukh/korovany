import * as THREE from 'three'
import {
  bakeOutlineNormals,
  extrudeProfile,
  latheProfile,
  loftProfile,
  mergeAll,
  polygonProfile,
  rectProfile,
  taperedBox,
  transformed,
  tubeAlongPoints,
  type LoftSection,
  type LoftOptions,
  type TaperedBoxOptions,
  type TransformOptions,
  type Vec2Like,
} from './GeometryKit.ts'

/**
 * Everything the game's people, animals and carts are made of.
 *
 * `GeometryKit` is the vocabulary; this is the sentence. It owns the character
 * *taxonomy* — which faction wears what, which role reads as what shape, which
 * weapon hangs off which kit — and the builders that turn that taxonomy into
 * buffers. See `docs/09-npc-and-creature-models-spec.md` for the contract.
 *
 * Three rules hold the module together:
 *
 * 1. **No randomness lives here.** Every builder is a pure function of its
 *    arguments, so a `GeometryCache` key fully determines the buffer it names.
 *    Variation enters through {@link resolveCharacterPlan}'s integer `variant`,
 *    which the engine draws from an `art:` stream.
 * 2. **No materials live here.** Geometry in, geometry out. The engine decides
 *    what is cloth and what is steel, because only the engine has the palette.
 * 3. **No engine imports.** `three` and `GeometryKit`, nothing else, so the whole
 *    module stays importable from a Node test with no DOM.
 */

// ---------------------------------------------------------------------------
// Taxonomy
// ---------------------------------------------------------------------------

/**
 * The three factions, as data rather than as a type.
 *
 * Declared this way round — array first, type derived — so that a fourth faction
 * cannot be added without joining every sweep that iterates this. A hand-written
 * `readonly CharacterFaction[]` in a test is checked against the union in one
 * direction only: removing a member breaks it, **adding** one escapes it silently,
 * and every population claim in `tests/characterArt.test.ts` is built on these
 * arrays. A reviewer found that hole; this closes it by construction.
 */
export const CHARACTER_FACTIONS = ['elf', 'guard', 'villain'] as const

export type CharacterFaction = (typeof CHARACTER_FACTIONS)[number]

/**
 * The nine shapes a person can be.
 *
 * Gameplay roles map onto these many-to-one, which is what keeps the cached
 * geometry space small: `soldier` and `minion` are the same silhouette problem.
 */
export type CharacterKitId =
  | 'line'
  | 'light'
  | 'ranged'
  | 'heavy'
  | 'officer'
  | 'elite'
  | 'civil'
  | 'bound'
  | 'hero'

export type ArmourWeight = 'none' | 'light' | 'medium' | 'heavy'

export type WeaponKind =
  | 'sword'
  | 'greatsword'
  | 'sabre'
  | 'dagger'
  | 'axe'
  | 'cleaver'
  | 'spear'
  | 'glaive'
  | 'mace'
  | 'maul'
  | 'bow'
  | 'staff'

export type HeadgearKind =
  | 'none'
  | 'circlet'
  | 'crown'
  | 'hood'
  | 'kettle'
  | 'nasal'
  | 'crested'
  | 'greathelm'
  | 'hornedHelm'
  | 'boneMask'
  | 'ragHood'
  | 'cap'
  | 'strap'

export type HairKind = 'none' | 'long' | 'crop' | 'topknot' | 'ragged'

export type CloakKind = 'none' | 'cape' | 'cloak' | 'mantle' | 'rags'

export type TrimKind =
  | 'none'
  | 'belt'
  | 'beltPouch'
  | 'quiver'
  | 'pack'
  | 'harness'
  | 'sash'
  | 'rope'

export type OffhandKind =
  | 'none'
  | 'heater'
  | 'roundSpiked'
  | 'leafKite'
  | 'buckler'
  | 'bundle'

/** Shapes that share a torso build. Five classes instead of nine kits. */
export type TorsoClass = 'light' | 'line' | 'heavy' | 'officer' | 'civil'

/** How many headgear/hair/weapon/tint variants a kit offers. */
export const CHARACTER_VARIANTS = 3

/** Distance at which face, hair, trim and bare hands stop being drawn. */
export const CHARACTER_DETAIL_DISTANCE = 26

export interface CharacterProportions {
  /** Height of the shoulder joints above the actor's feet. */
  shoulderY: number
  /** Half the distance between the two shoulder joints. */
  shoulderX: number
  hipY: number
  hipX: number
  /** Centre of the torso mesh. */
  torsoY: number
  /** Centre of the head mesh. */
  headY: number
  upperArm: number
  forearm: number
  thigh: number
  shin: number
  chestWidth: number
  chestDepth: number
  waistScale: number
  headScale: number
  /** Resting forward hunch of the whole torso, in radians. */
  lean: number
  /** Resting outward roll of the arms, in radians. */
  armSplay: number
  /** Resting outward roll of the legs, in radians. */
  legSplay: number
  /** Resting elbow flex, in radians. */
  elbowRest: number
}

export interface CharacterPlan {
  faction: CharacterFaction
  kit: CharacterKitId
  torsoClass: TorsoClass
  armour: ArmourWeight
  proportions: CharacterProportions
  headgear: HeadgearKind
  hair: HairKind
  weapon: WeaponKind
  offhand: OffhandKind
  cloak: CloakKind
  trim: TrimKind
  /** Selects one of four pre-mixed cloth tints. Never mutates a material. */
  tint: number
  skinTone: number
  hairTone: number
  /** Which hand the weapon pivot tracks. Archers hold the bow in the left. */
  mainHand: 'left' | 'right'
  /** Gloved kits fold the fist into the forearm; bare kits get a skin hand. */
  gloved: boolean
  armed: boolean
  /** A captive's arms are roped together and do not swing. */
  boundArms: boolean
}

/** Every cached geometry a plan needs, named so the engine and the tests agree. */
export interface CharacterPartKeys {
  torso: string
  head: string
  face: string
  hair: string | null
  upperArm: string
  forearm: string
  hand: string | null
  thigh: string
  shin: string
  trim: string | null
  cloak: string | null
  headgear: string | null
  weaponHead: string | null
  weaponGrip: string | null
  offhand: string | null
}

const KIT_BY_ROLE: Record<string, CharacterKitId> = {
  soldier: 'line',
  minion: 'line',
  scout: 'light',
  archer: 'ranged',
  brute: 'heavy',
  commander: 'officer',
  champion: 'elite',
  peasant: 'civil',
  captive: 'bound',
  player: 'hero',
}

const TORSO_CLASS_BY_KIT: Record<CharacterKitId, TorsoClass> = {
  line: 'line',
  light: 'light',
  ranged: 'light',
  heavy: 'heavy',
  officer: 'officer',
  elite: 'heavy',
  civil: 'civil',
  bound: 'civil',
  hero: 'line',
}

const ARMOUR_BY_KIT: Record<CharacterKitId, ArmourWeight> = {
  line: 'medium',
  light: 'light',
  ranged: 'light',
  heavy: 'heavy',
  officer: 'medium',
  elite: 'heavy',
  civil: 'none',
  bound: 'none',
  hero: 'medium',
}

/**
 * Weapon families, in the order a variant index walks them.
 *
 * A faction's list is its fighting style: elves reach, guards form a line,
 * villains swing something heavy they found.
 */
const WEAPONS: Record<CharacterFaction, Record<CharacterKitId, readonly WeaponKind[]>> = {
  elf: {
    line: ['sabre', 'spear', 'sword'],
    light: ['dagger', 'sabre', 'dagger'],
    ranged: ['bow', 'bow', 'bow'],
    heavy: ['glaive', 'axe', 'glaive'],
    officer: ['sabre', 'staff', 'sabre'],
    elite: ['glaive', 'greatsword', 'glaive'],
    civil: ['staff', 'staff', 'staff'],
    bound: ['dagger', 'dagger', 'dagger'],
    hero: ['sabre', 'sabre', 'sabre'],
  },
  guard: {
    line: ['sword', 'spear', 'mace'],
    light: ['sword', 'dagger', 'sword'],
    ranged: ['bow', 'bow', 'bow'],
    heavy: ['maul', 'axe', 'maul'],
    officer: ['sword', 'mace', 'sword'],
    elite: ['greatsword', 'glaive', 'greatsword'],
    civil: ['staff', 'staff', 'staff'],
    bound: ['dagger', 'dagger', 'dagger'],
    hero: ['sword', 'sword', 'sword'],
  },
  villain: {
    line: ['cleaver', 'axe', 'spear'],
    light: ['dagger', 'cleaver', 'dagger'],
    ranged: ['bow', 'bow', 'bow'],
    heavy: ['maul', 'cleaver', 'maul'],
    officer: ['cleaver', 'mace', 'cleaver'],
    elite: ['greatsword', 'maul', 'greatsword'],
    civil: ['staff', 'staff', 'staff'],
    bound: ['dagger', 'dagger', 'dagger'],
    hero: ['cleaver', 'cleaver', 'cleaver'],
  },
}

const HEADGEAR: Record<CharacterFaction, Record<CharacterKitId, readonly HeadgearKind[]>> = {
  elf: {
    line: ['circlet', 'hood', 'circlet'],
    light: ['hood', 'hood', 'circlet'],
    ranged: ['hood', 'circlet', 'hood'],
    heavy: ['strap', 'circlet', 'strap'],
    officer: ['crown', 'crown', 'circlet'],
    elite: ['crown', 'crown', 'crown'],
    civil: ['cap', 'none', 'cap'],
    bound: ['none', 'none', 'none'],
    hero: ['circlet', 'circlet', 'circlet'],
  },
  guard: {
    line: ['kettle', 'nasal', 'kettle'],
    light: ['cap', 'kettle', 'cap'],
    ranged: ['cap', 'kettle', 'cap'],
    heavy: ['strap', 'nasal', 'strap'],
    officer: ['crested', 'crested', 'nasal'],
    elite: ['greathelm', 'greathelm', 'crested'],
    civil: ['cap', 'none', 'cap'],
    bound: ['none', 'none', 'none'],
    hero: ['nasal', 'nasal', 'nasal'],
  },
  villain: {
    line: ['hornedHelm', 'boneMask', 'ragHood'],
    light: ['ragHood', 'boneMask', 'ragHood'],
    ranged: ['ragHood', 'cap', 'ragHood'],
    heavy: ['strap', 'boneMask', 'strap'],
    officer: ['hornedHelm', 'hornedHelm', 'boneMask'],
    elite: ['hornedHelm', 'boneMask', 'hornedHelm'],
    civil: ['cap', 'none', 'cap'],
    bound: ['none', 'none', 'none'],
    hero: ['hornedHelm', 'hornedHelm', 'hornedHelm'],
  },
}

const HAIR: Record<CharacterFaction, readonly HairKind[]> = {
  elf: ['long', 'long', 'crop'],
  guard: ['crop', 'crop', 'topknot'],
  villain: ['ragged', 'topknot', 'ragged'],
}

const CLOAK: Record<CharacterKitId, CloakKind> = {
  line: 'none',
  light: 'cape',
  ranged: 'none',
  heavy: 'none',
  officer: 'cloak',
  elite: 'mantle',
  civil: 'none',
  bound: 'rags',
  hero: 'cape',
}

const TRIM: Record<CharacterKitId, TrimKind> = {
  line: 'beltPouch',
  light: 'harness',
  ranged: 'quiver',
  heavy: 'belt',
  officer: 'sash',
  elite: 'belt',
  civil: 'pack',
  bound: 'rope',
  hero: 'beltPouch',
}

const OFFHAND: Record<CharacterFaction, Record<CharacterKitId, OffhandKind>> = {
  elf: {
    line: 'leafKite',
    light: 'none',
    ranged: 'none',
    heavy: 'none',
    officer: 'buckler',
    elite: 'leafKite',
    civil: 'none',
    bound: 'none',
    hero: 'leafKite',
  },
  guard: {
    line: 'heater',
    light: 'buckler',
    ranged: 'none',
    heavy: 'none',
    officer: 'heater',
    elite: 'heater',
    civil: 'none',
    bound: 'none',
    hero: 'heater',
  },
  villain: {
    line: 'roundSpiked',
    light: 'none',
    ranged: 'none',
    heavy: 'none',
    officer: 'roundSpiked',
    elite: 'roundSpiked',
    civil: 'none',
    bound: 'none',
    hero: 'roundSpiked',
  },
}

/** Two-handed weapons never carry an offhand, whatever the kit table says. */
const TWO_HANDED: ReadonlySet<WeaponKind> = new Set<WeaponKind>([
  'greatsword',
  'glaive',
  'maul',
  'staff',
  'bow',
  'spear',
])

// ---------------------------------------------------------------------------
// Proportions
// ---------------------------------------------------------------------------

/**
 * The frozen skeleton the old rig implied, kept so colliders, health-bar heights
 * and camera framing all still land where gameplay expects them.
 */
const BASE_PROPORTIONS: CharacterProportions = {
  shoulderY: 2.24,
  shoulderX: 0.62,
  hipY: 1.26,
  hipX: 0.28,
  torsoY: 1.84,
  headY: 2.78,
  upperArm: 0.58,
  forearm: 0.54,
  thigh: 0.61,
  shin: 0.61,
  chestWidth: 0.9,
  chestDepth: 0.58,
  waistScale: 0.88,
  headScale: 1,
  lean: 0,
  armSplay: 0.06,
  legSplay: 0.02,
  elbowRest: 0.16,
}

type ProportionPatch = Partial<CharacterProportions>

const FACTION_PROPORTIONS: Record<CharacterFaction, ProportionPatch> = {
  // Tallest and narrowest. The height comes from the legs and the neck, not from
  // a uniform scale, so an elf reads as long rather than as large.
  elf: {
    shoulderY: 2.34,
    shoulderX: 0.58,
    hipY: 1.34,
    torsoY: 1.92,
    headY: 2.9,
    upperArm: 0.6,
    forearm: 0.58,
    thigh: 0.65,
    shin: 0.65,
    chestWidth: 0.82,
    chestDepth: 0.54,
    waistScale: 0.82,
    headScale: 0.94,
    armSplay: 0.04,
  },
  // Squarest. Wide shoulders, short neck, low waist, feet planted.
  guard: {
    shoulderY: 2.2,
    shoulderX: 0.68,
    hipY: 1.24,
    hipX: 0.3,
    torsoY: 1.82,
    headY: 2.72,
    thigh: 0.6,
    shin: 0.6,
    chestWidth: 0.98,
    chestDepth: 0.62,
    waistScale: 0.92,
    headScale: 1,
    armSplay: 0.1,
    legSplay: 0.04,
  },
  // Hunched and long-armed, head carried forward of the shoulders.
  villain: {
    shoulderY: 2.16,
    shoulderX: 0.66,
    hipY: 1.2,
    torsoY: 1.78,
    headY: 2.64,
    upperArm: 0.62,
    forearm: 0.6,
    thigh: 0.58,
    shin: 0.58,
    chestWidth: 0.94,
    chestDepth: 0.6,
    waistScale: 0.9,
    headScale: 1.04,
    lean: 0.13,
    armSplay: 0.14,
    legSplay: 0.06,
    elbowRest: 0.24,
  },
}

const KIT_PROPORTIONS: Record<CharacterKitId, ProportionPatch> = {
  line: {},
  // A scout is narrow through the shoulders and leans into the walk.
  light: {
    shoulderX: 0.56,
    chestWidth: 0.8,
    chestDepth: 0.52,
    waistScale: 0.8,
    lean: 0.09,
    elbowRest: 0.24,
  },
  ranged: {
    shoulderX: 0.58,
    chestWidth: 0.82,
    chestDepth: 0.53,
    waistScale: 0.82,
    elbowRest: 0.3,
  },
  // A brute's shoulders sit above its ears and its arms hang past its knees.
  heavy: {
    shoulderY: 2.12,
    shoulderX: 0.82,
    hipY: 1.16,
    hipX: 0.34,
    torsoY: 1.74,
    headY: 2.5,
    upperArm: 0.66,
    forearm: 0.64,
    thigh: 0.56,
    shin: 0.56,
    chestWidth: 1.16,
    chestDepth: 0.74,
    waistScale: 1.02,
    headScale: 0.9,
    lean: 0.2,
    armSplay: 0.2,
    legSplay: 0.08,
    elbowRest: 0.3,
  },
  // Rank stands up straight and keeps its hands away from its body.
  officer: {
    shoulderY: 2.32,
    hipY: 1.32,
    torsoY: 1.9,
    headY: 2.88,
    thigh: 0.64,
    shin: 0.64,
    chestWidth: 0.92,
    waistScale: 0.84,
    lean: -0.04,
    armSplay: 0.14,
  },
  elite: {
    shoulderY: 2.3,
    shoulderX: 0.76,
    hipY: 1.28,
    torsoY: 1.88,
    headY: 2.84,
    thigh: 0.63,
    shin: 0.63,
    chestWidth: 1.08,
    chestDepth: 0.7,
    waistScale: 0.96,
    armSplay: 0.15,
  },
  // Small, round-shouldered, and standing slightly bow-legged from the work.
  civil: {
    shoulderY: 2.14,
    shoulderX: 0.55,
    hipY: 1.2,
    torsoY: 1.74,
    headY: 2.64,
    upperArm: 0.54,
    forearm: 0.5,
    thigh: 0.58,
    shin: 0.58,
    chestWidth: 0.84,
    chestDepth: 0.56,
    waistScale: 0.94,
    headScale: 1.02,
    lean: 0.1,
    armSplay: 0.08,
    legSplay: 0.06,
    elbowRest: 0.2,
  },
  bound: {
    shoulderY: 2.12,
    shoulderX: 0.54,
    hipY: 1.2,
    torsoY: 1.72,
    headY: 2.62,
    thigh: 0.58,
    shin: 0.58,
    chestWidth: 0.82,
    waistScale: 0.9,
    lean: 0.18,
    armSplay: -0.16,
    elbowRest: 0.72,
  },
  hero: {
    shoulderX: 0.66,
    chestWidth: 1.02,
    chestDepth: 0.62,
    waistScale: 0.86,
  },
}

function patchProportions(
  base: CharacterProportions,
  patch: ProportionPatch,
): CharacterProportions {
  return { ...base, ...patch }
}

/** Maps a gameplay role onto one of the nine silhouettes. */
export function characterKitForRole(role: string, player: boolean): CharacterKitId {
  if (player) return 'hero'
  return KIT_BY_ROLE[role] ?? 'line'
}

/**
 * Every non-player role a character plan can be built for, from the kit map itself.
 *
 * The one authority on which roles exist is `KIT_BY_ROLE`, so a sweep that wants to
 * cover them should read it rather than restate it. A hand-written list is a claim
 * about a population, and a new role added to the map would slip past every such
 * list in the test file without a single assertion noticing — the type only catches
 * a member *removed*.
 */
export function characterRoles(): readonly string[] {
  return Object.keys(KIT_BY_ROLE).filter((role) => role !== 'player')
}

/**
 * Turns a faction, a role and one integer into a complete description of a person.
 *
 * `variant` is the only place chance enters, and it enters as an index rather than
 * as a float, so every distinct person the game can build is enumerable — which is
 * exactly what lets the geometry cache hold them all.
 */
export function resolveCharacterPlan(
  faction: CharacterFaction,
  role: string,
  variant: number,
  player = false,
): CharacterPlan {
  const kit = characterKitForRole(role, player)
  const index = ((Math.floor(variant) % CHARACTER_VARIANTS) + CHARACTER_VARIANTS) %
    CHARACTER_VARIANTS
  const torsoClass = TORSO_CLASS_BY_KIT[kit]
  const armour = ARMOUR_BY_KIT[kit]
  const proportions = patchProportions(
    patchProportions(BASE_PROPORTIONS, FACTION_PROPORTIONS[faction]),
    KIT_PROPORTIONS[kit],
  )
  const armed = kit !== 'civil'
  const weapon = WEAPONS[faction][kit][index]
  const headgear = HEADGEAR[faction][kit][index]
  const rawOffhand = OFFHAND[faction][kit]
  const offhand =
    kit === 'civil'
      ? 'bundle'
      : !armed || TWO_HANDED.has(weapon)
        ? 'none'
        : rawOffhand
  return {
    faction,
    kit,
    torsoClass,
    armour,
    proportions,
    headgear,
    hair: HAIR[faction][index],
    weapon,
    offhand,
    cloak: CLOAK[kit],
    trim: TRIM[kit],
    tint: index % 4,
    skinTone: (index + (faction === 'elf' ? 1 : faction === 'villain' ? 2 : 0)) % 4,
    hairTone: faction === 'elf' ? index % 2 : faction === 'guard' ? 2 : 3,
    mainHand: weapon === 'bow' ? 'left' : 'right',
    gloved: armour !== 'none',
    armed,
    boundArms: kit === 'bound',
  }
}

/**
 * The cache keys a plan needs. **Each key fully determines its geometry.**
 *
 * That is the whole contract of a shared cache and it is easy to get subtly wrong in
 * both directions. Too coarse and two different shapes share a buffer: `torsoClass`
 * collapses `line` with `hero` and `heavy` with `elite`, but those pairs have
 * different chest widths, and the limb builders take a *length* that varies by kit
 * even when the faction and the armour weight agree — so the torso keys by kit and
 * each limb carries its own length. Too fine and one shape gets several buffers:
 * a guard and a villain in light armour build byte-identical arms, so limbs and
 * cloaks key by the discriminant their builder actually reads, published by the
 * builder itself as a `*Variant` function rather than restated here.
 */
export function characterPartKeys(plan: CharacterPlan): CharacterPartKeys {
  const armour = plan.armour
  const p = plan.proportions
  const size = (value: number): string => value.toFixed(3)
  return {
    torso: `char-torso:${plan.faction}:${plan.kit}`,
    head: `char-head:${plan.faction}`,
    face: `char-face:${plan.faction}`,
    hair: plan.hair === 'none' ? null : `char-hair:${plan.hair}`,
    upperArm: `char-upper-arm:${upperArmVariant(plan.faction, armour)}:${size(p.upperArm)}`,
    forearm: `char-forearm:${forearmVariant(plan.faction, armour, plan.gloved)}:${size(
      p.forearm,
    )}`,
    hand: plan.gloved ? null : 'char-hand',
    thigh: `char-thigh:${thighVariant(plan.faction, armour)}:${size(p.thigh)}`,
    shin: `char-shin:${shinVariant(plan.faction, armour)}:${size(p.shin)}`,
    trim: plan.trim === 'none' ? null : `char-trim:${plan.trim}`,
    cloak: plan.cloak === 'none' ? null : `char-cloak:${cloakVariant(plan.faction, plan.cloak)}`,
    headgear: plan.headgear === 'none' ? null : `char-headgear:${plan.headgear}`,
    weaponHead: plan.armed ? `char-weapon:${plan.weapon}:head` : null,
    weaponGrip: plan.armed ? `char-weapon:${plan.weapon}:grip` : null,
    offhand: plan.offhand === 'none' ? null : `char-offhand:${plan.offhand}`,
  }
}

// ---------------------------------------------------------------------------
// The rig
// ---------------------------------------------------------------------------

/**
 * The pivots a person is posed through, already wired to each other.
 *
 * A pivot is a *joint*, and a joint has two properties that are easy to state and
 * were both wrong here: it sits where the bones meet, and it hangs off the bone
 * above it. `head-pivot` had neither. It was built as a sibling of `torso-pivot`
 * at the actor's own origin — the ground between the feet — with the head placed
 * at `headY` above it. In the rest pose that is indistinguishable from a neck,
 * which is why it survived review: with every rotation at zero the head lands
 * exactly where the chest puts it, measured at **0.0000 for all 27 proportion
 * sets**.
 *
 * It comes apart the moment anything rotates. `animateActorCharacter` writes the
 * plan's own `lean` into `torso-pivot.rotation.x`, which swings the collar forward
 * through the whole 2.12-2.34 m lever arm from the ground to the shoulders, while a
 * head rooted at the feet on a *different* pivot does not move at all. Measured on
 * the sibling rig, as the distance between the head and where `torso-pivot` puts
 * it — a brute standing still, `lean` 0.20: **0.4992 m**. A captive: 0.4710. A
 * villain champion: 0.3690, and a villain soldier, minion or archer: 0.3430 — the
 * three share a `lean` and differ by head height, which is why "any villain" was the
 * wrong way to say it. A peasant: 0.2639. A head is 0.66 m deep, so a standing brute
 * wore its skull three-quarters of a head behind its own neck.
 * Walking takes the worst case to **0.6603 m** at the 1.18 cap `motionBlend` is
 * clamped to, and the deepest pose the simulation can actually reach — attack and
 * stagger cannot co-occur, because the stagger branch clears `actor.action` — is
 * worth **1.7189 m** on a villain champion.
 *
 * The roles whose `lean` is zero — an elf or guard soldier, minion, archer or
 * champion — measured 0.0000 standing and came apart only once they moved, which
 * is exactly the kind of partial symptom that gets a bug reported as "some of
 * them". The player was never affected at all, because `animateCharacter`, the
 * only pose pass the player gets, never writes `torso-pivot`'s transform; only
 * actors run `animateActorCharacter`. That asymmetry is the whole of "the NPC
 * heads are wrong and mine is fine", and it is why the fix is structural rather
 * than a nudge: no offset can be right for a displacement that is a rotation times
 * a lever arm and changes every frame.
 *
 * Hanging the head off the chest also makes six existing animation terms mean what
 * they say for the first time. `head-pivot`'s rotations are written as the *opposite
 * sign* of `torso-pivot`'s — the torso pitches `+forwardLean` and the head
 * `-forwardLean * 0.35`, the torso rolls `-turnLean * 0.16` and the head
 * `+turnLean * 0.06`, the torso takes `+idleWeightShift * 0.55` and the head
 * `-idleWeightShift * 0.2`. Partial counter-rotations only make sense against a
 * transform you inherit. As siblings they were not corrections at all; they were
 * the head and the chest leaning opposite ways in world space. So the animation was
 * already written for this hierarchy, and nothing in it needs to change.
 *
 * ## `torso-pivot` had the second property and not the first
 *
 * The head hung off nothing; the chest hung off `body-pivot` correctly and then sat at
 * **the ground between the feet**, which is not where a spine meets a pelvis. Every
 * chest rotation was therefore a rotation about the actor's own origin, and a rotation
 * about a point 1.16-1.34 m below the joint it is meant to bend at is a *translation* of
 * everything above it. The whole upper body — chest, shoulders, arms, weapon, cloak and
 * the head now hanging off it — swung forward and down as one block while the pelvis and
 * legs, which hang off `pelvis-pivot`, stayed planted. GFX-011: humanoid torsos detach
 * and pitch forward from the pelvis.
 *
 * It survived for the same reason the head did. At rest every rotation is zero, the
 * offsets sum to the old ones, and the body is identical to the float — so the defect is
 * invisible on a body nothing has posed and appears the moment one leans.
 *
 * The joint is `hipY`: **the height the legs already hang from**, so nothing new is
 * authored and nothing can drift. It sits 0.06-0.14 above the bottom rim of the torso
 * mesh on all 30 plans, which is the waist, and it is the one height at which the chest
 * and the pelvis share a point — the definition of a joint that connects them.
 *
 * What that is worth is measured by `the torso bends at the waist and stays on the
 * pelvis`: on the shipped rig the *spine itself* — the line from the hip line to the
 * shoulder line — pitched up to **2.9980x** the lean the animation authored and sat
 * **29.50°** off the chest it belongs to, bending a body **58.07°** forward where
 * **29.14°** was asked for. The chest block stood up to **0.6891 m** from where a waist
 * hinge puts it, two-thirds of a head. Here the waist point does not move at all and
 * the spine lies along the chest's own axis, to the float.
 */
export interface CharacterSkeleton {
  /** The actor's own group. Every pivot below is already parented into it. */
  root: THREE.Group
  bodyPivot: THREE.Group
  /**
   * The waist: the chest's joint on the pelvis, sitting at {@link waistY} above the
   * feet. Everything it carries is measured from there, not from the ground.
   */
  torsoPivot: THREE.Group
  /**
   * The joint at the top of the spine. A child of {@link torsoPivot}, carrying the
   * neck's *height* and nothing else the animation writes.
   *
   * It exists so that {@link headPivot} can be a pure rotation. `torso-pivot` is
   * not only a joint: `applyActorVisualVariation` puts the actor's shoulder width
   * on its `scale.x` and the breathing pass writes its `scale.y` every frame, and
   * a head is not a pair of shoulders. Dividing that width back out has to happen
   * in the *same* axis-aligned frame it was applied in, which means above the head's
   * rotation, not on it. Measured over both shoulder extremes, both breath extremes
   * and a 462-pose look grid across all 30 plans: no correction at all leaves the
   * head **8.59%** anisotropic; the correction on the rotated pivot leaves it
   * **6.05%**, because a shrink along the head's local x and a stretch along the
   * world's X stop cancelling once the two frames differ; on this node it is
   * **1.00%**, and that residue is the chest's breath. What is being accepted there
   * is a **vertical stretch of the skull mesh itself** — not, as an earlier draft of
   * this docblock said, merely "a chest lifting a head as it inhales". The lift is a
   * translation and the head keeps it either way, because the neck's *position*
   * rides the chest's scale; cancelling `scale.y` would not cost it. A reviewer
   * caught that the sentence was naming a benefit the decision
   * was not buying. The stretch is kept because it is a hundredth of the shoulder
   * problem and a chest that breathes without moving its head is worse, but the
   * honest statement is the stretch, not the lift.
   */
  neckPivot: THREE.Group
  /** The head's own rotation: look, counter-pitch, counter-roll. */
  headPivot: THREE.Group
  pelvisPivot: THREE.Group
  /**
   * Height of the waist joint — `torso-pivot` itself — above the feet.
   *
   * The one number that is still in ground space, because it is what converts the
   * other two into it. Anything parented to `torso-pivot` from outside this module —
   * the shield's rest pose is the only one — subtracts it.
   */
  waistY: number
  /**
   * Y for the `torso` mesh and its trim, in `torso-pivot` space.
   *
   * Measured from the waist rather than from the ground, for the reason
   * {@link waistY} gives.
   */
  torsoY: number
  /**
   * Y for the shoulder joints, the cloak and the weapon's rest pose, in
   * `torso-pivot` space — and the height `neck-pivot` is placed at.
   *
   * Measured from the waist. Read it from here rather than recomputing
   * `shoulderY - hipY` at the call site: an arm and a neck that disagree about where
   * the shoulder line is are a shoulder that has come apart.
   */
  shoulderY: number
  /**
   * Y for `head`, `face`, `hair` and `headgear`, in `head-pivot` space.
   *
   * Measured from the neck rather than from the ground, because that is where the
   * pivot now is. Read it from here rather than recomputing `headY - shoulderY` at
   * the call site: the two numbers have to move together, and a joint that has
   * drifted from the mesh it carries is the defect this type exists to prevent.
   */
  headY: number
}

/**
 * Builds the load-bearing pivots for one person and parents them anatomically.
 *
 * Lives here rather than in the engine so the layout is reachable from a Node test
 * with no DOM — see {@link CharacterSkeleton} for what that test is for. It builds
 * groups and nothing else: no geometry, no materials, no cache.
 */
export function buildCharacterSkeleton(p: CharacterProportions): CharacterSkeleton {
  const root = new THREE.Group()
  const bodyPivot = new THREE.Group()
  bodyPivot.name = 'body-pivot'
  root.add(bodyPivot)
  const torsoPivot = new THREE.Group()
  torsoPivot.name = 'torso-pivot'
  // The waist, which is the hip line the legs already hang from — so the chest turns
  // on the joint the pelvis ends at rather than on the ground between the feet.
  torsoPivot.position.y = p.hipY
  bodyPivot.add(torsoPivot)
  const neckPivot = new THREE.Group()
  neckPivot.name = 'neck-pivot'
  // The base of the neck, which is the shoulder line — the same height the arms
  // hang from, and within 0.09 of where every head mesh's neck stub ends.
  neckPivot.position.y = p.shoulderY - p.hipY
  torsoPivot.add(neckPivot)
  const headPivot = new THREE.Group()
  headPivot.name = 'head-pivot'
  neckPivot.add(headPivot)
  const pelvisPivot = new THREE.Group()
  pelvisPivot.name = 'pelvis-pivot'
  bodyPivot.add(pelvisPivot)
  return {
    root,
    bodyPivot,
    torsoPivot,
    neckPivot,
    headPivot,
    pelvisPivot,
    waistY: p.hipY,
    torsoY: p.torsoY - p.hipY,
    shoulderY: p.shoulderY - p.hipY,
    headY: p.headY - p.shoulderY,
  }
}

/**
 * The head-yaw that makes an actor look where it means to, through a twisted chest.
 *
 * `lookYaw` is authored in *body* space — `updateActors` measures it from the
 * actor's own facing to whatever it is tracking. `head-pivot` hangs off
 * `torso-pivot`, so the value has to be expressed in *chest* space before it is
 * written, and the chest does not merely yaw: it pitches into the run and the storm
 * and rolls with the turn.
 *
 * Subtracting the chest's `rotation.y` is the obvious answer and it is wrong for the
 * same reason a scale correction on a rotated pivot is wrong — it cancels only while
 * the other two axes are zero. Measured over the swept chest envelope and look range
 * by `the head tracks its target through the chest, not past it`, which evaluates
 * both rejected rules itself rather than leaving them to be quoted: no correction at
 * all is out by up to **43.64°**; the scalar subtraction still by **20.30°**, and in
 * **3.90%** of those states it is *worse than doing nothing*.
 *
 * This solve is exact wherever the chest's forward axis still points forward — the
 * linear equation has two roots half a turn apart and `atan2` selects the one facing
 * `+Z`, which requires `M₁₁ > 0`. Over the swept envelope `min M₁₁` is **0.5301**, at
 * chest `[0.70, 0.48, 0.30]` with head pitch 0.18, and the equation is never
 * near-degenerate — so the precondition holds with room to spare for anything the
 * engine writes. It is stated because this function is exported and a caller inverting
 * a chest would get a head exactly backwards, silently.
 *
 * That figure read 0.55 for one commit, from an estimate rather than an enumeration.
 * It was safe either way, which is exactly why nobody would have checked it: **a
 * margin quoted loosely still sounds like a margin**, and the only thing distinguishing
 * a measured bound from a remembered one is whether someone ran it.
 *
 * It takes the head's own pitch because the pitch is applied *after* it, in the same
 * Euler, and therefore changes where the head ends up pointing. Roll does not: a
 * rotation about Z leaves the +Z axis fixed, so `head-pivot.rotation.z` cannot move
 * the gaze and is not a parameter — argued, and then swept anyway, which is how the
 * argument earns its place. Omitting the pitch costs **9.71°** over the sweep and
 * **4.952°** on a jointly-reachable first stagger frame — the solve was exact for the
 * case the test drove and inexact for the case the engine writes, which is the same
 * defect as validating a conversion only where it happens to work.
 *
 * The derivation. Let `M = R_chest · Rx(headPitch)`, with first column **a** and
 * third column **c**. A head yawed by θ under that points along `a·sinθ + c·cosθ`;
 * asking for that to have heading `L` in the XZ plane is one linear equation:
 *
 * ```text
 * sinθ (a₁cosL − a₃sinL) + cosθ (c₁cosL − c₃sinL) = 0
 * ```
 *
 * The four elements come straight out of the two Euler triples, so this allocates
 * nothing and builds no matrix — it runs for every actor every frame.
 *
 * **Both pivots must use three.js's default `XYZ` Euler order.** The columns below are
 * written out by hand for `Rx·Ry·Rz`, and every term in them is order-specific; under
 * `ZYX` the head's roll becomes outermost, reaches the gaze directly, and the claim
 * that roll cannot matter stops being true. That requirement went unstated while being
 * load-bearing, and was caught only because a bound aimed at something else happened to
 * notice a 143° error. `the head tracks its target through the chest, not past it` now
 * asserts the order directly, so the failure names the cause.
 *
 * Damp `lookYaw` *before* calling this, never the result. A frame change is not a
 * motion: damping the converted angle leaves the head chasing the chest's gait twist
 * a fraction of a second late, which measures as 2.84° of wobble at a soldier's
 * 1.44 Hz cadence.
 */
export function solveHeadYaw(
  chestX: number,
  chestY: number,
  chestZ: number,
  headPitch: number,
  lookYaw: number,
): number {
  // Columns of three.js's XYZ Euler matrix for the chest, by hand.
  const cx = Math.cos(chestX)
  const sx = Math.sin(chestX)
  const cy = Math.cos(chestY)
  const sy = Math.sin(chestY)
  const cz = Math.cos(chestZ)
  const sz = Math.sin(chestZ)
  // Column 0, and columns 1 and 2, which the head's pitch mixes together.
  const a1 = cy * cz
  const a3 = sx * sz - cx * cz * sy
  const oneX = -cy * sz
  const oneZ = sx * cz + cx * sz * sy
  const twoX = sy
  const twoZ = cx * cy
  // `R_chest · Rx(headPitch)` rotates column 2 toward column 1.
  const cp = Math.cos(headPitch)
  const sp = Math.sin(headPitch)
  const c1 = cp * twoX - sp * oneX
  const c3 = cp * twoZ - sp * oneZ
  const cosL = Math.cos(lookYaw)
  const sinL = Math.sin(lookYaw)
  return Math.atan2(-(c1 * cosL - c3 * sinL), a1 * cosL - a3 * sinL)
}

/**
 * Widens an actor's chest without widening its head.
 *
 * Both halves live here, in one function, rather than as two lines in the engine —
 * because a test can call this and cannot call `applyActorVisualVariation`, which
 * needs a DOM. Split across two call sites the cancellation was provably correct and
 * *untested*: mutating the engine's half left every numerical assertion green,
 * because the test had applied its own copy of the same arithmetic. A reviewer found
 * that by mutating production instead of the test, which is the only way to find it.
 *
 * `torso-pivot` carries the width so the shoulder joints move out with the chest —
 * the arms are its children. `neck-pivot` divides it straight back out, because a
 * head is not a pair of shoulders and `headScale` is meant to be the only thing that
 * sizes a skull. It has to be `neck-pivot` and not `head-pivot`: a scale and a
 * rotation do not commute, so a cancellation below a rotation is valid only in the
 * rest pose, and the animation yaws `head-pivot` by up to 0.65 rad. Measured over
 * both shoulder extremes, both breath extremes and a 462-pose look grid: **8.59%**
 * head anisotropy uncancelled, **6.05%** cancelled on the rotated pivot — worse than
 * nothing at some angles — **1.00%** here, which is the chest's breath and nothing
 * else.
 *
 * A beast now has a neck too — `buildBeastSkeleton` puts one at the front limb joint —
 * and it reaches this function through the very lookup that was written to allow it:
 * `mesh.getObjectByName('neck-pivot')`, a name test rather than a role test. Passing
 * `null` still divides nothing out, for anything that has no neck at all.
 */
/**
 * How much of its gait yaw a chest carries, and how fast a stagger takes it away.
 *
 * These two lines used to live inline in `animateActorCharacter` and `updateActors`,
 * pinned by source regexes in `the engine wires the rig the way these tests measure it`.
 * Three review passes produced five ways past those regexes — matching a prefix, adding
 * a statement after the pinned line, compound assignment, hoisting the term out of the
 * matched window, and writing it somewhere else entirely — and the third reviewer drew
 * the conclusion the first two had earned:
 *
 * **A source regex cannot pin a behavioural invariant. It can only pin the current
 * spelling of one**, so the class of evasions is unbounded and each new pattern buys
 * exactly one more instance. Putting the arithmetic where a test can *drive* it is the
 * same move `setCharacterShoulderWidth` made for the anisotropy test.
 *
 * What the assertions were trying to say, and now say by calling:
 *
 * - the chest's gait yaw reads `actor.stride`, not `pose.stride` — `pose.stride` only
 *   ever reaches limbs, so a stagger that zeroes it leaves the chest turning;
 * - a stagger *damps* the stride rather than clearing it, at rate 13, so the first
 *   frame of a stagger still carries `e^(-13/60)` = **80.6%** of its gait yaw — and
 *   that frame is where `pose.stagger` peaks, which is what makes the pairing the
 *   reachability model once called impossible not merely reachable but simultaneous.
 */
/**
 * Writes the head's pose, and re-asserts the Euler order every time it does.
 *
 * `solveHeadYaw` derives the columns of `Rx·Ry·Rz` by hand, so **every term in it
 * assumes three.js's default XYZ order**. That requirement was unstated for ten
 * commits, then asserted on a freshly built skeleton — which a reviewer pointed out
 * pins *construction*, not the object the engine actually animates. `Euler.order` is a
 * mutable per-object property, so the engine can change it at any point after the rig
 * is built, and a test that constructs its own skeleton will never see that.
 *
 * The realistic edit is not the loud one. `ZYX` moves the gaze by 143° and any bound
 * catches it; **`YXZ` is the order everyone reaches for when a head gimbal-locks at
 * extreme pitch**, it is applied at the animation site rather than the builder, and
 * under it roll stays inert — so the conspicuous signature never appears.
 *
 * So this does not detect the change, it **prevents** it: `Euler.set` takes the order
 * as its fourth argument, and passing it here means any runtime reassignment is
 * overwritten on the next frame. A guard that can be walked around is worth less than
 * an invariant that reasserts itself, and the difference costs one argument.
 *
 * **It is not the sole writer of the head's Euler, and a commit of mine said it was.**
 * A reviewer checked rather than accepting it: `applyActorVisualVariation` writes
 * `headPivot.rotation.y` directly at spawn, and `animateBeastPosture` writes x, y and z
 * for quadrupeds — outside the slice the wiring assertions inspect. Neither is a live
 * defect: the variation write predates any pose pass and is overwritten on the first
 * frame, and the beast pass now goes through this function too. But *"sole writer"* was
 * asserted from the two call sites in front of me rather than from a search, which is
 * the same population defect this work has been cataloguing, committed inside the rule
 * that describes it. The sentence that followed it — *"beasts never reach
 * `solveHeadYaw`"* — was true when it was written and stopped being true the moment
 * their skulls were hung off their ribs, which is the other half of the same lesson:
 * **a fact about the population decays when the population changes.**
 *
 * What is true, and is what the reassertion actually rests on: **every write that
 * matters for the gaze goes through here, and it runs after the others.** A write
 * placed after this call still wins — which is why the posture pass separately asserts
 * that nothing assigns `rotation.order` at all.
 */
export function applyHeadPose(
  headPivot: THREE.Object3D,
  pitch: number,
  yaw: number,
  roll: number,
): void {
  headPivot.rotation.set(pitch, yaw, roll, 'XYZ')
}

/**
 * The same, for the chest — and it is the half that was missing.
 *
 * `solveHeadYaw`'s docblock says **both** pivots must use XYZ, because it reads the
 * columns of `Rx·Ry·Rz` from `torsoPivot.rotation.{x,y,z}` by hand. `applyHeadPose`
 * covered one of the two. The chest was written field by field, and **a field write
 * never touches `.order`**, so nothing reasserted it and nothing checked it at runtime.
 *
 * A reviewer measured the cost against the gaze bound's 0.9650°:
 *
 * ```text
 * chest order XYZ    0.9392 deg   (baseline)
 * chest order YXZ   17.8932 deg
 * chest order ZYX   30.0230 deg
 * chest order ZXY   19.9081 deg
 * ```
 *
 * 30° is within a factor of 1.5 of the 43.6° the original bug was worth, and the suite
 * was blind to it: setting the chest order at animation time passed 22/0.
 *
 * The lesson is the one that produced `applyHeadPose` and then failed to finish the
 * job: **a fix scoped to the instance that was reported is a fix scoped to a sample.**
 * The head was the pivot in the finding; the derivation names two.
 */
export function applyChestPose(
  torsoPivot: THREE.Object3D,
  pitch: number,
  yaw: number,
  roll: number,
): void {
  torsoPivot.rotation.set(pitch, yaw, roll, 'XYZ')
}

export function chestGaitYaw(stride: number, heavy: boolean): number {
  return -stride * (heavy ? 0.08 : 0.12)
}

/**
 * One frame of a stagger's effect on the stride. Damped, never cleared — see above.
 */
export function decayStrideOnStagger(stride: number, delta: number): number {
  return THREE.MathUtils.damp(stride, 0, 13, delta)
}

export function setCharacterShoulderWidth(
  torsoPivot: THREE.Object3D | null | undefined,
  neckPivot: THREE.Object3D | null | undefined,
  shoulders: number,
): void {
  if (torsoPivot) torsoPivot.scale.x = shoulders
  if (neckPivot) neckPivot.scale.x = 1 / shoulders
}

// ---------------------------------------------------------------------------
// Local construction helpers
// ---------------------------------------------------------------------------

/** A tapered box with its transform already baked in. */
function block(
  options: TaperedBoxOptions,
  place: TransformOptions = {},
): THREE.BufferGeometry {
  return transformed(taperedBox(options), place)
}

/** A wedge: a box whose top face has collapsed to a ridge along X. */
function wedge(
  width: number,
  height: number,
  depth: number,
  place: TransformOptions = {},
): THREE.BufferGeometry {
  return block(
    { width, height, depth, topScale: 0.92, topDepthScale: 0.06, bevel: 0 },
    place,
  )
}

/** A spike: a four-sided pyramid pointing along +Y. */
function spike(
  radius: number,
  height: number,
  place: TransformOptions = {},
): THREE.BufferGeometry {
  return transformed(
    loft({
      profile: polygonProfile(radius, 4, Math.PI / 4),
      sections: [
        { y: 0, scaleX: 1 },
        { y: height * 0.45, scaleX: 0.52 },
        { y: height, scaleX: 0.02 },
      ],
      name: 'spike',
    }),
    place,
  )
}

/** A flat plate cut from a drawn outline. Used for anything armour-shaped. */
function plate(
  points: readonly Vec2Like[],
  depth: number,
  place: TransformOptions = {},
  bevel = 0.012,
): THREE.BufferGeometry {
  return transformed(extrudeProfile(points, { depth, bevelSize: bevel }), place)
}

function mirroredPair(
  build: (side: number) => THREE.BufferGeometry,
): THREE.BufferGeometry[] {
  return [build(-1), build(1)]
}

const MIRROR_X = new THREE.Matrix4().makeScale(-1, 1, 1)
const MIRROR_Z = new THREE.Matrix4().makeScale(1, 1, -1)

const WIND_A = new THREE.Vector3()
const WIND_B = new THREE.Vector3()
const WIND_C = new THREE.Vector3()
const WIND_EDGE_ONE = new THREE.Vector3()
const WIND_EDGE_TWO = new THREE.Vector3()
const WIND_FACE = new THREE.Vector3()
const WIND_VERTEX = new THREE.Vector3()

/** Reverses one triangle's winding in place, indexed or not. */
function reverseTriangle(geometry: THREE.BufferGeometry, triangle: number): void {
  const index = geometry.getIndex()
  if (index) {
    const array = index.array
    const swap = array[triangle + 1]
    array[triangle + 1] = array[triangle + 2]
    array[triangle + 2] = swap
    return
  }
  for (const name of Object.keys(geometry.attributes)) {
    const attribute = geometry.getAttribute(name)
    const array = attribute.array as unknown as { [key: number]: number }
    const size = attribute.itemSize
    for (let component = 0; component < size; component += 1) {
      const a = (triangle + 1) * size + component
      const b = (triangle + 2) * size + component
      const swap = array[a]
      array[a] = array[b]
      array[b] = swap
    }
  }
}

/** Reverses every triangle's winding in place, indexed or not. */
function reverseWinding(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const index = geometry.getIndex()
  const count = index ? index.count : geometry.getAttribute('position').count
  for (let triangle = 0; triangle + 2 < count; triangle += 3) {
    reverseTriangle(geometry, triangle)
  }
  if (index) index.needsUpdate = true
  else {
    for (const name of Object.keys(geometry.attributes)) {
      geometry.getAttribute(name).needsUpdate = true
    }
  }
  return geometry
}

/**
 * Triangles {@link ensureOutwardWinding} has had to reverse since the last reset.
 *
 * A silent runtime fixup does not protect an invariant — it destroys the evidence
 * that the invariant broke. `ensureOutwardWinding` runs inside `loft()` and inside
 * `finish()`, which is to say inside every builder in this module, so any downstream
 * assertion that winding agrees with normals is answering a question the builder has
 * already forced. This counter is the evidence surviving the repair: the repair still
 * happens, so a regression cannot ship broken art, and the count still rises, so a
 * regression cannot ship unnoticed either.
 *
 * Measured Wave 4, across all 1235 parts the game can build — every faction x role x
 * variant, every headgear and weapon the tables do not reach, the four beasts, the
 * deer, the bird, the ox, the wagon, the harness and the rope: **0 of 196,705
 * triangles reversed.** The repair is already a no-op, which its own docblock
 * predicted would happen "the day the kit itself is corrected". The foundation
 * corrected `loftProfile` and nothing recorded that this had become dead weight.
 *
 * It is kept rather than deleted because deleting it removes the guard as well as
 * the dead code, and this counter is what makes the guard honest.
 *
 * Validated by mutation, because a counter that reads 0 is the same shape as a counter
 * that cannot count. With `loftProfile`'s normals negated — the regression this repair
 * was written for — one torso reports **444** and one head **248**, and the roster
 * assertion in `tests/characterArt.test.ts` goes red naming the figure. On the real
 * tree both read 0.
 */
let windingRepairsMade = 0

/** How many triangles the winding repair has reversed. See {@link windingRepairsMade}. */
export function characterWindingRepairs(): number {
  return windingRepairsMade
}

/** Zeroes the repair counter, so a test can attribute repairs to its own builds. */
export function resetCharacterWindingRepairs(): void {
  windingRepairsMade = 0
}

/**
 * Makes every triangle's winding agree with its own normals.
 *
 * `loftProfile` — which is most of this module, directly or through `taperedBox` —
 * *used to* emit triangles wound the opposite way round from the normals it writes.
 * A `FrontSide` material then draws the *inside* of the far wall, and, far more
 * visibly, the `BackSide` ink shell ends up in front of its own source and paints
 * the whole silhouette solid ink.
 *
 * The repair belongs here rather than in `GeometryKit`, which this pass does not
 * own. It works triangle by triangle rather than flipping whole geometries,
 * because a merged part routinely mixes builders that disagree with each other —
 * `tubeAlongPoints` winds its walls one way and its caps the other — and a
 * majority vote would fix one and break the other. It is a measurement, so it is
 * idempotent and becomes a no-op the day the kit itself is corrected.
 *
 * **That day has arrived**, and the past tense above is deliberate. Wave 4 measured
 * every part this module can build with the repair disabled and found 0 inside-out
 * triangles in 196,705. Two things follow. The first is that no assertion anywhere
 * can distinguish this module's builders from the repair's output, so the winding
 * tests in `tests/characterArt.test.ts` were never testing this module. The second
 * is that the fixup is now purely a tripwire that swallows its own alarm — hence
 * {@link windingRepairsMade}, which is asserted to be zero rather than assumed.
 */
function ensureOutwardWinding(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  if (!position || !normal) return geometry
  const index = geometry.getIndex()
  const count = index ? index.count : position.count
  let reversed = 0
  for (let triangle = 0; triangle + 2 < count; triangle += 3) {
    const first = index ? index.getX(triangle) : triangle
    const second = index ? index.getX(triangle + 1) : triangle + 1
    const third = index ? index.getX(triangle + 2) : triangle + 2
    WIND_A.fromBufferAttribute(position, first)
    WIND_B.fromBufferAttribute(position, second)
    WIND_C.fromBufferAttribute(position, third)
    WIND_EDGE_ONE.subVectors(WIND_B, WIND_A)
    WIND_EDGE_TWO.subVectors(WIND_C, WIND_A)
    WIND_FACE.crossVectors(WIND_EDGE_ONE, WIND_EDGE_TWO)
    if (WIND_FACE.lengthSq() < 1e-14) continue
    WIND_VERTEX.fromBufferAttribute(normal, first)
    if (WIND_FACE.dot(WIND_VERTEX) >= 0) continue
    reverseTriangle(geometry, triangle)
    reversed += 1
  }
  if (reversed === 0) return geometry
  windingRepairsMade += reversed
  if (index) index.needsUpdate = true
  else {
    for (const name of Object.keys(geometry.attributes)) {
      geometry.getAttribute(name).needsUpdate = true
    }
  }
  return geometry
}

/**
 * Mirrors a finished part across X, winding and all.
 *
 * Baking a mirror into a buffer is a trap: three.js flips the face winding for a
 * *mesh* whose world matrix has a negative determinant, but a baked mirror leaves
 * the object matrix positive, so every triangle ends up back-facing and the part
 * renders hollow. Reversing the winding by hand is the whole fix — `applyMatrix4`
 * already handles the normals, because the normal matrix of a pure mirror is the
 * mirror itself.
 *
 * `transformed()` has since grown the same repair for a negative scale, but this is
 * a raw `applyMatrix4` and is not routed through it, so the reversal below is still
 * load-bearing. Do not delete it on the strength of that fix; either keep this as
 * it is, or replace the whole body with a `transformed()` call.
 */
function mirrorX(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.applyMatrix4(MIRROR_X)
  return reverseWinding(geometry)
}

/** The same, across Z, and with the same warning. For fore-and-aft pairs. */
function mirrorZ(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.applyMatrix4(MIRROR_Z)
  return reverseWinding(geometry)
}

/**
 * `loftProfile` with its section order and its winding both made safe.
 *
 * Two traps, and the limbs fell into the first one. `loftProfile` takes its
 * sections **bottom to top**: hand a hanging limb its sections in the order they
 * are read — shoulder first, wrist last — and the whole part comes out with its
 * normals *and* its winding reversed. It then lights from the inside and its ink
 * shell extrudes inward and vanishes, which is subtle enough to survive a
 * screenshot. Reversing a descending list is unambiguous, so this does it rather
 * than making every call site remember.
 *
 * The second trap is the kit's own winding, which `ensureOutwardWinding` measures
 * and repairs. `finish` repairs the merged result too, but a part that is already
 * self-consistent is far easier to reason about when it is going to be transformed
 * or mirrored before it gets there.
 */
function loft(options: LoftOptions): THREE.BufferGeometry {
  const sections = options.sections
  const descending =
    sections.length > 1 && sections[0].y > sections[sections.length - 1].y
  return ensureOutwardWinding(
    loftProfile(
      descending ? { ...options, sections: [...sections].reverse() } : options,
    ),
  )
}

/**
 * A left/right pair from one right-hand builder.
 *
 * Use this whenever the two sides are genuine mirror images — a horn, an antler,
 * a swept pauldron — rather than the same shape at two positions.
 */
function mirroredPairX(
  build: () => THREE.BufferGeometry,
): THREE.BufferGeometry[] {
  return [mirrorX(build()), build()]
}

/**
 * A fore/aft pair from one +Z builder.
 *
 * The wagon runs along X, so its two sides are separated on **Z**, not on X.
 * Mirroring those across X moves a part to the other end of the cart instead of
 * to the other side of it, and mirrors an X-centred part onto itself.
 */
function mirroredPairZ(
  build: () => THREE.BufferGeometry,
): THREE.BufferGeometry[] {
  return [mirrorZ(build()), build()]
}

function finish(
  parts: readonly THREE.BufferGeometry[],
  name: string,
): THREE.BufferGeometry {
  // The winding repair runs once, on the finished part, because a merge routinely
  // combines builders that disagree with each other about which way round a
  // triangle goes. Outline normals are baked afterwards so the ink shell reads the
  // corrected geometry.
  return bakeOutlineNormals(ensureOutwardWinding(mergeAll(parts, { name })))
}

// ---------------------------------------------------------------------------
// Torso
// ---------------------------------------------------------------------------

const TORSO_TOP = 0.74
const TORSO_BOTTOM = -0.66

function torsoCoreSections(plan: CharacterPlan): LoftSection[] {
  const waist = plan.proportions.waistScale
  const heavy = plan.torsoClass === 'heavy'
  const chestSwell = heavy ? 1.06 : plan.torsoClass === 'light' ? 0.96 : 1
  return [
    { y: TORSO_BOTTOM, scaleX: waist * 1.02, scaleZ: waist * 1.02 },
    { y: -0.5, scaleX: waist * 1.05, scaleZ: waist * 1.04 },
    // The belt line is the narrowest point; everything above it flares.
    { y: -0.32, scaleX: waist, scaleZ: waist },
    { y: -0.12, scaleX: waist * 1.06, scaleZ: waist * 1.04 },
    { y: 0.16, scaleX: 0.98, scaleZ: 0.98 },
    { y: 0.44, scaleX: chestSwell, scaleZ: 0.95 },
    { y: 0.6, scaleX: chestSwell * 0.9, scaleZ: 0.86 },
    { y: TORSO_TOP, scaleX: 0.4, scaleZ: 0.42 },
  ]
}

function elfPauldron(reach: number): THREE.BufferGeometry {
  // A blade that sweeps up and back off the shoulder rather than out from it — the
  // elves' height has to come from the vertical, or they end up broader than a
  // palace guard, which is the one silhouette read that must never invert.
  return plate(
    [
      { x: 0, y: -0.2 },
      { x: 0.16, y: -0.15 },
      { x: 0.24, y: 0.12 },
      { x: 0.19, y: 0.4 },
      { x: 0.09, y: 0.19 },
      { x: 0.01, y: 0.02 },
    ],
    0.34,
    {
      position: { x: reach - 0.08, y: 0.44, z: 0 },
      rotation: { x: 0, y: 0, z: 0.12 },
    },
  )
}

function guardPauldron(side: number, reach: number): THREE.BufferGeometry {
  const cap = block(
    {
      width: 0.34,
      height: 0.2,
      depth: 0.44,
      topScale: 0.72,
      topDepthScale: 0.86,
      bevel: 0.05,
    },
    { position: { x: side * reach, y: 0.46, z: 0 }, rotation: { x: 0, y: 0, z: -side * 0.22 } },
  )
  const lame = block(
    { width: 0.36, height: 0.11, depth: 0.42, topScale: 1.02, bevel: 0.04 },
    { position: { x: side * (reach + 0.02), y: 0.3, z: 0 }, rotation: { x: 0, y: 0, z: -side * 0.3 } },
  )
  return mergeAll([cap, lame], { name: 'guard-pauldron' })
}

function villainPauldron(side: number, reach: number): THREE.BufferGeometry {
  // Asymmetric on purpose: one shoulder is armoured to the ear, the other is not.
  const big = side > 0
  const pad = block(
    {
      width: big ? 0.42 : 0.24,
      height: big ? 0.3 : 0.16,
      depth: big ? 0.46 : 0.3,
      topScale: 0.6,
      bevel: 0.04,
      shearX: side * 0.06,
    },
    {
      position: { x: side * (reach + (big ? 0.05 : 0)), y: big ? 0.5 : 0.44, z: 0 },
      rotation: { x: 0, y: 0, z: -side * 0.24 },
    },
  )
  if (!big) return pad
  const spikes = [-0.13, 0.05, 0.22].map((z) =>
    spike(0.055, 0.24, {
      position: { x: side * (reach + 0.13), y: 0.6, z },
      rotation: { x: 0, y: 0, z: -side * 0.5 },
    }),
  )
  return mergeAll([pad, ...spikes], { name: 'villain-pauldron' })
}

function torsoSkirt(plan: CharacterPlan): THREE.BufferGeometry[] {
  const width = plan.proportions.chestWidth
  const depth = plan.proportions.chestDepth
  if (plan.armour === 'none') {
    // A smock: one soft panel that widens to the knee, hem cut straight.
    return [
      block(
        {
          width: width * 0.92,
          height: 0.4,
          depth: depth * 0.94,
          topScale: 0.94,
          bottomScale: 1.16,
          bottomDepthScale: 1.12,
          bevel: 0.05,
        },
        { position: { x: 0, y: -0.82, z: 0 } },
      ),
    ]
  }
  if (plan.faction === 'guard') {
    // Tassets: three plates that hang free, which is what makes plate read as plate.
    return [-1, 0, 1].map((slot) =>
      block(
        {
          width: slot === 0 ? width * 0.44 : width * 0.34,
          height: 0.34,
          depth: slot === 0 ? depth * 0.5 : depth * 0.72,
          bottomScale: 0.86,
          bevel: 0.03,
        },
        {
          position: {
            x: slot * width * 0.36,
            y: -0.84,
            z: slot === 0 ? depth * 0.34 : 0,
          },
          rotation: { x: 0, y: 0, z: -slot * 0.1 },
        },
      ),
    )
  }
  if (plan.faction === 'elf') {
    // A coat that splits into two tails, front panels shorter than the back.
    return mirroredPairX(() =>
      plate(
        [
          { x: 0, y: 0 },
          { x: 0.3, y: 0 },
          { x: 0.34, y: -0.34 },
          { x: 0.2, y: -0.62 },
          { x: 0.02, y: -0.4 },
        ],
        depth * 0.9,
        { position: { x: width * 0.12, y: -0.62, z: 0 } },
      ),
    )
  }
  // A hem that has been cut to pieces and never repaired.
  return [0, 1, 2, 3].map((slot) => {
    const angle = (slot / 4) * Math.PI * 2 + Math.PI / 4
    return block(
      {
        width: width * 0.34,
        height: 0.26 + (slot % 2) * 0.16,
        depth: 0.08,
        bottomScale: 0.34,
        bevel: 0,
      },
      {
        position: {
          x: Math.cos(angle) * width * 0.42,
          y: -0.78 - (slot % 2) * 0.08,
          z: Math.sin(angle) * depth * 0.56,
        },
        rotation: { x: 0, y: -angle, z: (slot % 2 === 0 ? 1 : -1) * 0.12 },
      },
    )
  })
}

function torsoCollar(plan: CharacterPlan): THREE.BufferGeometry[] {
  const depth = plan.proportions.chestDepth
  if (plan.faction === 'elf') {
    // A standing collar that frames the jaw and adds height without a helmet.
    return [
      block(
        {
          width: 0.42,
          height: 0.34,
          depth: depth * 0.66,
          topScale: 1.2,
          topDepthScale: 1.16,
          bevel: 0.04,
        },
        { position: { x: 0, y: 0.68, z: -0.02 } },
      ),
    ]
  }
  if (plan.faction === 'guard') {
    return [
      block(
        { width: 0.5, height: 0.14, depth: depth * 0.78, topScale: 0.86, bevel: 0.04 },
        { position: { x: 0, y: 0.62, z: 0 } },
      ),
    ]
  }
  // A fur-and-rag mantle, thicker at the back than the front.
  return [
    block(
      {
        width: 0.72,
        height: 0.22,
        depth: depth * 1.02,
        topScale: 0.78,
        bevel: 0.06,
        shearZ: -0.05,
      },
      { position: { x: 0, y: 0.6, z: -0.04 } },
    ),
  ]
}

function torsoChestPiece(plan: CharacterPlan): THREE.BufferGeometry[] {
  const width = plan.proportions.chestWidth
  const depth = plan.proportions.chestDepth
  if (plan.armour === 'none') {
    // An apron with a strap, which is the whole story a peasant torso has to tell.
    return [
      plate(
        [
          { x: -0.2, y: -0.5 },
          { x: 0.2, y: -0.5 },
          { x: 0.26, y: 0.16 },
          { x: 0.1, y: 0.3 },
          { x: -0.1, y: 0.3 },
          { x: -0.26, y: 0.16 },
        ],
        0.06,
        { position: { x: 0, y: -0.06, z: depth * 0.52 } },
      ),
    ]
  }
  if (plan.faction === 'guard') {
    // A sternum ridge. It catches the key light and splits the chest in two, which
    // is the cheapest way to say "plate" at thirty metres.
    const ridge = wedge(0.14, 0.62, 0.16, {
      position: { x: 0, y: 0.22, z: depth * 0.5 },
      rotation: { x: Math.PI / 2, y: 0, z: 0 },
    })
    const bands = [-0.06, -0.26, -0.46].map((y) =>
      block(
        { width: width * 0.92, height: 0.06, depth: depth * 0.94, topScale: 1.04, bevel: 0.02 },
        { position: { x: 0, y, z: 0 } },
      ),
    )
    return [ridge, ...bands]
  }
  if (plan.faction === 'elf') {
    // Leaf scale: four overlapping rows, each narrower than the one below.
    return [0, 1, 2, 3].map((row) =>
      block(
        {
          width: width * (0.94 - row * 0.06),
          height: 0.15,
          depth: depth * (0.98 - row * 0.04),
          topScale: 0.88,
          topDepthScale: 0.9,
          bevel: 0.05,
        },
        { position: { x: 0, y: -0.34 + row * 0.22, z: 0.01 } },
      ),
    )
  }
  // Scavenged plates, lashed on crooked.
  return [
    plate(
      [
        { x: -0.26, y: -0.3 },
        { x: 0.22, y: -0.36 },
        { x: 0.3, y: 0.22 },
        { x: -0.18, y: 0.3 },
      ],
      0.08,
      { position: { x: -0.04, y: 0.12, z: depth * 0.5 }, rotation: { x: 0, y: 0, z: 0.1 } },
    ),
    plate(
      [
        { x: -0.18, y: -0.24 },
        { x: 0.2, y: -0.2 },
        { x: 0.16, y: 0.18 },
        { x: -0.22, y: 0.14 },
      ],
      0.07,
      { position: { x: 0.14, y: -0.3, z: depth * 0.48 }, rotation: { x: 0, y: 0, z: -0.18 } },
    ),
  ]
}

/** Chest, waist, shoulders, collar, skirt and pauldrons, merged into one buffer. */
export function buildTorso(plan: CharacterPlan): THREE.BufferGeometry {
  const p = plan.proportions
  const bevel = plan.faction === 'guard' ? 0.09 : plan.faction === 'elf' ? 0.14 : 0.11
  const core = loft({
    profile: rectProfile(p.chestWidth, p.chestDepth, bevel),
    sections: torsoCoreSections(plan),
    name: 'torso-core',
  })
  const reach = p.chestWidth * 0.5 + 0.09
  const pauldrons =
    plan.armour === 'none'
      ? []
      : plan.faction === 'elf'
      ? mirroredPairX(() => elfPauldron(reach))
        : plan.faction === 'guard'
          ? mirroredPair((side) => guardPauldron(side, reach))
          : mirroredPair((side) => villainPauldron(side, reach))
  return finish(
    [
      core,
      ...torsoCollar(plan),
      ...torsoChestPiece(plan),
      ...torsoSkirt(plan),
      ...pauldrons,
    ],
    'character-torso',
  )
}

// ---------------------------------------------------------------------------
// Torso trim: belts, packs, quivers, ropes
// ---------------------------------------------------------------------------

/** The leather layer. One buffer, one material, culled with the detail LOD. */
export function buildTorsoTrim(trim: TrimKind): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const belt = (): void => {
    parts.push(
      block(
        { width: 0.96, height: 0.13, depth: 0.66, bevel: 0.04 },
        { position: { x: 0, y: -0.33, z: 0 } },
      ),
      block(
        { width: 0.17, height: 0.17, depth: 0.09, bevel: 0.02 },
        { position: { x: 0, y: -0.33, z: 0.34 } },
      ),
    )
  }
  if (trim === 'belt' || trim === 'beltPouch' || trim === 'quiver' || trim === 'harness') {
    belt()
  }
  if (trim === 'beltPouch') {
    parts.push(
      block(
        { width: 0.2, height: 0.24, depth: 0.14, bottomScale: 0.86, bevel: 0.03 },
        { position: { x: -0.36, y: -0.46, z: 0.24 } },
      ),
      block(
        { width: 0.14, height: 0.18, depth: 0.11, bevel: 0.03 },
        { position: { x: 0.34, y: -0.44, z: 0.26 } },
      ),
    )
  }
  if (trim === 'harness' || trim === 'quiver') {
    // A strap across the chest. Two crossing bands read as webbing from any angle.
    parts.push(
      block(
        { width: 0.13, height: 0.92, depth: 0.06 },
        { position: { x: 0.02, y: 0.12, z: 0.31 }, rotation: { x: 0, y: 0, z: 0.42 } },
      ),
      block(
        { width: 0.13, height: 0.92, depth: 0.06 },
        { position: { x: 0.02, y: 0.12, z: -0.31 }, rotation: { x: 0, y: 0, z: 0.42 } },
      ),
    )
  }
  if (trim === 'quiver') {
    const tube = transformed(
      loft({
        profile: polygonProfile(0.11, 7),
        sections: [
          { y: -0.3, scaleX: 0.86 },
          { y: 0.12, scaleX: 1 },
          { y: 0.32, scaleX: 1.04 },
        ],
        name: 'quiver',
      }),
      { position: { x: -0.24, y: 0.14, z: -0.32 }, rotation: { x: 0.16, y: 0, z: -0.42 } },
    )
    parts.push(tube)
    for (const offset of [-0.05, 0, 0.05]) {
      parts.push(
        block(
          { width: 0.035, height: 0.3, depth: 0.035 },
          {
            position: { x: -0.4 + offset, y: 0.5, z: -0.36 + offset * 1.4 },
            rotation: { x: 0.16, y: 0, z: -0.42 },
          },
        ),
        // Fletching, three flat vanes, because an empty tube reads as a thermos.
        block(
          { width: 0.02, height: 0.12, depth: 0.09 },
          {
            position: { x: -0.44 + offset, y: 0.6, z: -0.38 + offset * 1.4 },
            rotation: { x: 0.16, y: 0, z: -0.42 },
          },
        ),
      )
    }
  }
  if (trim === 'pack') {
    parts.push(
      block(
        {
          width: 0.5,
          height: 0.46,
          depth: 0.3,
          topScale: 0.84,
          bottomScale: 0.94,
          bevel: 0.06,
        },
        { position: { x: 0, y: 0.06, z: -0.44 } },
      ),
      block(
        { width: 0.1, height: 0.7, depth: 0.06 },
        { position: { x: -0.24, y: 0.18, z: 0.02 }, rotation: { x: 0, y: 0, z: -0.14 } },
      ),
      block(
        { width: 0.1, height: 0.7, depth: 0.06 },
        { position: { x: 0.24, y: 0.18, z: 0.02 }, rotation: { x: 0, y: 0, z: 0.14 } },
      ),
      // A bedroll lashed across the top of the pack.
      transformed(
        loft({
          profile: polygonProfile(0.09, 6),
          sections: [
            { y: -0.26, scaleX: 0.9 },
            { y: 0.26, scaleX: 0.9 },
          ],
          name: 'bedroll',
        }),
        { position: { x: 0, y: 0.3, z: -0.46 }, rotation: { x: 0, y: 0, z: Math.PI / 2 } },
      ),
    )
  }
  if (trim === 'sash') {
    parts.push(
      plate(
        [
          { x: -0.14, y: -0.52 },
          { x: 0.14, y: -0.56 },
          { x: 0.2, y: 0.46 },
          { x: -0.08, y: 0.5 },
        ],
        0.05,
        { position: { x: 0.08, y: 0, z: 0.3 }, rotation: { x: 0, y: 0, z: -0.24 } },
      ),
      block(
        { width: 0.9, height: 0.16, depth: 0.62, bevel: 0.05 },
        { position: { x: 0, y: -0.36, z: 0 } },
      ),
      block(
        { width: 0.22, height: 0.2, depth: 0.1, bevel: 0.03 },
        { position: { x: 0.06, y: -0.36, z: 0.33 } },
      ),
    )
  }
  if (trim === 'rope') {
    // Wrists are roped in `buildForearm`; this is the loop left round the waist.
    for (const y of [-0.3, -0.38]) {
      parts.push(
        transformed(
          latheProfile(
            [
              { x: 0.42, y: -0.03 },
              { x: 0.47, y: 0 },
              { x: 0.42, y: 0.03 },
            ],
            { segments: 10, name: 'rope-loop' },
          ),
          { position: { x: 0, y, z: 0 }, scale: { x: 1.02, y: 1, z: 0.72 } },
        ),
      )
    }
  }
  if (parts.length === 0) {
    parts.push(block({ width: 0.9, height: 0.1, depth: 0.6, bevel: 0.03 }, { position: { x: 0, y: -0.33, z: 0 } }))
  }
  return finish(parts, `character-trim:${trim}`)
}

/**
 * The cord between a captive's wrists.
 *
 * Built at a half-width of `0.5` and scaled to the wearer's shoulders on attach, so
 * one buffer serves every body type. The two loops are what read at distance — a
 * bare cord between two fists is invisible against a torso — and the slack between
 * them is what says the hands are tied *together* rather than merely held low.
 */
export function buildWristRope(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  for (const side of [-1, 1]) {
    parts.push(
      transformed(
        latheProfile(
          [
            { x: 0.12, y: -0.04 },
            { x: 0.155, y: 0 },
            { x: 0.12, y: 0.04 },
          ],
          { segments: 9, name: 'wrist-loop' },
        ),
        { position: { x: side * 0.5, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 0.86 } },
      ),
    )
  }
  // The cord itself, sagging a little between the wrists.
  parts.push(
    tubeAlongPoints(
      [
        { x: -0.44, y: 0, z: 0.02 },
        { x: -0.18, y: -0.07, z: 0.05 },
        { x: 0.18, y: -0.07, z: 0.05 },
        { x: 0.44, y: 0, z: 0.02 },
      ],
      { radius: 0.036, radialSegments: 4, tubularSegments: 8, name: 'wrist-cord' },
    ),
  )
  return finish(parts, 'wrist-rope')
}

// ---------------------------------------------------------------------------
// Head, face, hair
// ---------------------------------------------------------------------------

/**
 * A skull with a face on it.
 *
 * The face is built, not painted: spec 08 forbids vertex colours on character
 * materials, and a flat mask would read as a mask. A brow that stands proud of the
 * sockets, a nose with a bridge, cheekbones and a jaw give the banded shader three
 * planes to separate, which is what makes a head read as a head at ten metres.
 */
export function buildHead(faction: CharacterFaction): THREE.BufferGeometry {
  const elf = faction === 'elf'
  const villain = faction === 'villain'
  const width = elf ? 0.6 : villain ? 0.68 : 0.66
  const depth = elf ? 0.62 : 0.66
  const skull = loft({
    profile: rectProfile(width, depth, elf ? 0.16 : 0.13),
    sections: [
      // Neck. Short on a guard, long on an elf, thick on a villain.
      { y: -0.5, scaleX: elf ? 0.34 : 0.42, scaleZ: elf ? 0.36 : 0.44 },
      { y: -0.34, scaleX: elf ? 0.36 : 0.46, scaleZ: elf ? 0.38 : 0.46 },
      // Jaw.
      { y: -0.24, scaleX: elf ? 0.62 : 0.78, scaleZ: 0.8, offsetZ: villain ? 0.05 : 0.02 },
      { y: -0.1, scaleX: elf ? 0.84 : 0.95, scaleZ: 0.94, offsetZ: villain ? 0.03 : 0.01 },
      // Cheekbones — the widest point of the face, always above the jaw.
      { y: 0.04, scaleX: 1, scaleZ: 1 },
      { y: 0.18, scaleX: 0.98, scaleZ: 0.98 },
      // Cranium.
      { y: 0.34, scaleX: 0.86, scaleZ: 0.88 },
      { y: 0.46, scaleX: 0.52, scaleZ: 0.56 },
    ],
    name: 'skull',
  })
  const parts: THREE.BufferGeometry[] = [skull]

  // Brow ridge. It overhangs the sockets, so the eyes sit in shadow.
  parts.push(
    block(
      {
        width: width * 0.94,
        height: 0.1,
        depth: 0.16,
        topScale: 0.84,
        bevel: 0.02,
        shearZ: villain ? 0.05 : 0.02,
      },
      { position: { x: 0, y: 0.14, z: depth * 0.44 }, rotation: { x: villain ? -0.16 : -0.08, y: 0, z: 0 } },
    ),
  )
  // Nose: a bridge and a tip, angled differently per faction.
  parts.push(
    wedge(0.13, 0.26, 0.17, {
      position: { x: 0, y: 0.01, z: depth * 0.48 },
      rotation: { x: Math.PI / 2 - (elf ? 0.16 : 0.06), y: 0, z: 0 },
    }),
  )
  // Chin.
  parts.push(
    block(
      {
        width: elf ? 0.2 : 0.3,
        height: 0.14,
        depth: 0.14,
        topScale: 1.3,
        bevel: 0.03,
      },
      { position: { x: 0, y: -0.22, z: depth * (villain ? 0.44 : 0.38) } },
    ),
  )
  // Cheekbones.
  parts.push(
    ...mirroredPair((side) =>
      block(
        { width: 0.14, height: 0.09, depth: 0.2, topScale: 0.7, bevel: 0.02 },
        {
          position: { x: side * width * 0.4, y: 0.02, z: depth * 0.3 },
          rotation: { x: 0, y: -side * 0.3, z: 0 },
        },
      ),
    ),
  )
  // Ears. Elves get long swept blades; the other two get a lobe.
  parts.push(
    ...mirroredPairX(() =>
      elf
        ? plate(
            [
              { x: 0, y: -0.09 },
              { x: 0.06, y: -0.05 },
              { x: 0.3, y: 0.24 },
              { x: 0.04, y: 0.09 },
            ],
            0.045,
            {
              position: { x: width * 0.48, y: 0.06, z: -0.02 },
              rotation: { x: 0, y: -Math.PI / 2, z: 0 },
            },
          )
        : block(
            { width: 0.06, height: 0.16, depth: 0.11, topScale: 0.8, bevel: 0.02 },
            { position: { x: width * 0.5, y: 0.04, z: -0.02 } },
          ),
    ),
  )
  if (villain) {
    // Lower tusks. They belong to the head rather than the face mesh so they stay
    // bone-coloured with the skin instead of turning into two black pegs.
    parts.push(
      ...mirroredPair((side) =>
        spike(0.035, 0.15, {
          position: { x: side * 0.13, y: -0.19, z: depth * 0.4 },
          rotation: { x: 0.2, y: 0, z: side * 0.14 },
        }),
      ),
    )
    // Brow spur.
    parts.push(spike(0.05, 0.11, { position: { x: 0, y: 0.22, z: depth * 0.38 }, rotation: { x: -0.6, y: 0, z: 0 } }))
  }
  return finish(parts, `character-head:${faction}`)
}

/** Eyes and mouth: the dark layer, drawn only inside the detail distance. */
export function buildFace(faction: CharacterFaction): THREE.BufferGeometry {
  const elf = faction === 'elf'
  const villain = faction === 'villain'
  const depth = elf ? 0.62 : 0.66
  const eyeZ = depth * 0.41
  const parts: THREE.BufferGeometry[] = []
  parts.push(
    ...mirroredPair((side) =>
      block(
        {
          width: elf ? 0.13 : 0.11,
          height: elf ? 0.05 : 0.06,
          depth: 0.05,
          bevel: 0.01,
          shearX: side * 0.02,
        },
        {
          position: { x: side * (elf ? 0.15 : 0.14), y: 0.04, z: eyeZ },
          rotation: { x: 0, y: -side * 0.24, z: side * (elf ? -0.22 : villain ? 0.2 : 0) },
        },
      ),
    ),
  )
  // Mouth: a slot, wider and lower on a villain.
  parts.push(
    block(
      { width: villain ? 0.24 : 0.17, height: 0.035, depth: 0.05 },
      { position: { x: 0, y: -0.14, z: depth * 0.42 } },
    ),
  )
  // Brow hairs sit on the dark layer so they read even under a helmet's shadow.
  parts.push(
    ...mirroredPair((side) =>
      block(
        { width: 0.15, height: 0.035, depth: 0.05 },
        {
          position: { x: side * 0.15, y: 0.115, z: depth * 0.43 },
          rotation: { x: 0, y: 0, z: side * (villain ? -0.34 : elf ? 0.2 : 0.1) },
        },
      ),
    ),
  )
  return finish(parts, `character-face:${faction}`)
}

export function buildHair(kind: HairKind): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  if (kind === 'long') {
    parts.push(
      block(
        { width: 0.62, height: 0.5, depth: 0.5, topScale: 0.94, bottomScale: 0.86, bevel: 0.08 },
        { position: { x: 0, y: 0.2, z: -0.06 } },
      ),
      // Two locks down the back, one longer than the other.
      block(
        { width: 0.24, height: 0.6, depth: 0.14, bottomScale: 0.5, bevel: 0.04 },
        { position: { x: -0.16, y: -0.16, z: -0.28 }, rotation: { x: -0.14, y: 0, z: 0.05 } },
      ),
      block(
        { width: 0.2, height: 0.48, depth: 0.13, bottomScale: 0.5, bevel: 0.04 },
        { position: { x: 0.18, y: -0.1, z: -0.28 }, rotation: { x: -0.14, y: 0, z: -0.05 } },
      ),
    )
  } else if (kind === 'crop') {
    parts.push(
      block(
        { width: 0.64, height: 0.28, depth: 0.62, topScale: 0.82, bevel: 0.1 },
        { position: { x: 0, y: 0.26, z: -0.02 } },
      ),
    )
  } else if (kind === 'topknot') {
    parts.push(
      block(
        { width: 0.5, height: 0.14, depth: 0.5, topScale: 0.7, bevel: 0.08 },
        { position: { x: 0, y: 0.3, z: -0.02 } },
      ),
      block(
        { width: 0.15, height: 0.34, depth: 0.15, topScale: 0.5, bevel: 0.03 },
        { position: { x: 0, y: 0.5, z: -0.1 }, rotation: { x: -0.4, y: 0, z: 0 } },
      ),
    )
  } else {
    // Ragged: uneven tufts, deliberately not symmetrical.
    const tufts: readonly (readonly [number, number, number])[] = [
      [-0.2, 0.3, -0.1],
      [0.06, 0.34, 0.05],
      [0.22, 0.28, -0.12],
      [-0.04, 0.3, -0.24],
    ]
    for (const [x, y, z] of tufts) {
      parts.push(
        block(
          { width: 0.2, height: 0.24, depth: 0.18, topScale: 0.34, bevel: 0.03 },
          { position: { x, y, z }, rotation: { x: z * 0.8, y: 0, z: x * 1.4 } },
        ),
      )
    }
  }
  return finish(parts, `character-hair:${kind}`)
}

// ---------------------------------------------------------------------------
// Headgear
// ---------------------------------------------------------------------------

function helmDome(radius: number, height: number, segments = 9): THREE.BufferGeometry {
  return latheProfile(
    [
      { x: 0.001, y: -height * 0.42 },
      { x: radius * 0.86, y: -height * 0.42 },
      { x: radius, y: -height * 0.3 },
      { x: radius * 0.96, y: -height * 0.06 },
      { x: radius * 0.82, y: height * 0.2 },
      { x: radius * 0.5, y: height * 0.42 },
      { x: 0.001, y: height * 0.5 },
    ],
    { segments, name: 'helm-dome' },
  )
}

export function buildHeadgear(kind: HeadgearKind, compact = false): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  if (kind === 'circlet' || kind === 'crown') {
    const band = latheProfile(
      [
        { x: 0.37, y: -0.05 },
        { x: 0.4, y: -0.02 },
        { x: 0.4, y: 0.04 },
        { x: 0.37, y: 0.06 },
      ],
      { segments: 12, name: 'circlet-band' },
    )
    parts.push(transformed(band, { position: { x: 0, y: 0.2, z: 0 } }))
    const blades = kind === 'crown' ? 5 : 3
    for (let index = 0; index < blades; index += 1) {
      const spread = (index / (blades - 1) - 0.5) * (kind === 'crown' ? 2.1 : 1.2)
      const height = kind === 'crown' ? 0.3 - Math.abs(spread) * 0.09 : 0.17
      parts.push(
        plate(
          [
            { x: -0.035, y: 0 },
            { x: 0.035, y: 0 },
            { x: 0, y: height },
          ],
          0.035,
          {
            position: { x: Math.sin(spread) * 0.38, y: 0.24, z: Math.cos(spread) * 0.38 },
            rotation: { x: 0, y: spread, z: 0 },
          },
        ),
      )
    }
  } else if (kind === 'hood' || kind === 'ragHood') {
    // A cone with a broken peak, open at the face, with the drape resolved as two
    // folds rather than a smooth surface. Cloth in this game is folded, not draped.
    const shell = latheProfile(
      [
        { x: 0.001, y: -0.44 },
        { x: 0.4, y: -0.46 },
        { x: 0.47, y: -0.3 },
        { x: 0.47, y: -0.02 },
        { x: 0.4, y: 0.2 },
        { x: 0.22, y: 0.38 },
        { x: 0.08, y: 0.5 },
        { x: 0.001, y: 0.54 },
      ],
      { segments: kind === 'ragHood' ? 7 : 9, name: 'hood-shell' },
    )
    parts.push(shell)
    parts.push(
      // The peak flops backwards, which is what stops a hood reading as a traffic cone.
      block(
        { width: 0.16, height: 0.34, depth: 0.16, topScale: 0.25, bevel: 0.03 },
        { position: { x: 0, y: 0.5, z: -0.18 }, rotation: { x: -0.9, y: 0, z: 0 } },
      ),
    )
    if (kind === 'ragHood') {
      parts.push(
        // A jaw guard of lashed rags.
        block(
          { width: 0.42, height: 0.2, depth: 0.28, topScale: 1.1, bevel: 0.04 },
          { position: { x: 0.02, y: -0.28, z: 0.24 }, rotation: { x: 0.2, y: 0, z: 0.08 } },
        ),
      )
    }
  } else if (kind === 'kettle') {
    parts.push(transformed(helmDome(0.4, 0.44), { position: { x: 0, y: 0.16, z: 0 } }))
    parts.push(
      transformed(
        latheProfile(
          [
            { x: 0.3, y: -0.03 },
            { x: 0.52, y: -0.09 },
            { x: 0.52, y: -0.03 },
            { x: 0.3, y: 0.05 },
          ],
          { segments: 12, name: 'kettle-brim' },
        ),
        { position: { x: 0, y: 0.08, z: 0 } },
      ),
    )
  } else if (kind === 'nasal' || kind === 'crested') {
    parts.push(transformed(helmDome(0.42, 0.5, compact ? 6 : 9), { position: { x: 0, y: 0.2, z: 0 } }))
    parts.push(
      // Nasal bar.
      block(
        { width: 0.08, height: 0.34, depth: 0.09, topScale: 1.5, bevel: compact ? 0 : 0.02 },
        { position: { x: 0, y: 0.02, z: 0.36 } },
      ),
      // Cheek plates.
      ...mirroredPairX(() =>
        plate(
          [
            { x: -0.07, y: 0.16 },
            { x: 0.09, y: 0.13 },
            { x: 0.06, y: -0.2 },
            { x: -0.07, y: -0.12 },
          ],
          0.05,
          {
            position: { x: 0.31, y: 0.02, z: 0.2 },
            rotation: { x: 0, y: -1.2, z: 0 },
          },
          compact ? 0 : 0.012,
        ),
      ),
      // Brow band, riveted.
      transformed(
        latheProfile(
          [
            { x: 0.4, y: -0.04 },
            { x: 0.45, y: -0.01 },
            { x: 0.45, y: 0.04 },
            { x: 0.4, y: 0.06 },
          ],
          { segments: compact ? 6 : 12, name: 'helm-band' },
        ),
        { position: { x: 0, y: 0.09, z: 0 } },
      ),
    )
    if (kind === 'crested') {
      parts.push(
        plate(
          [
            { x: -0.3, y: 0 },
            { x: -0.14, y: 0.2 },
            { x: 0.1, y: 0.26 },
            { x: 0.3, y: 0.16 },
            { x: 0.26, y: 0.02 },
          ],
          0.06,
          { position: { x: 0, y: 0.4, z: -0.02 }, rotation: { x: 0, y: Math.PI / 2, z: 0 } },
        ),
        // A plume falling off the back of the crest.
        block(
          { width: 0.13, height: 0.42, depth: 0.13, topScale: 0.4, bottomScale: 0.7, bevel: 0.03 },
          { position: { x: 0, y: 0.42, z: -0.3 }, rotation: { x: 0.9, y: 0, z: 0 } },
        ),
      )
    }
  } else if (kind === 'greathelm') {
    parts.push(
      block(
        {
          width: 0.66,
          height: 0.74,
          depth: 0.68,
          topScale: 0.86,
          topDepthScale: 0.9,
          bottomScale: 0.94,
          bevel: 0.09,
        },
        { position: { x: 0, y: 0.12, z: 0 } },
      ),
      // Vision slit: two bars leaving a gap, which reads darker than a painted line.
      block(
        { width: 0.6, height: 0.08, depth: 0.08 },
        { position: { x: 0, y: 0.12, z: 0.35 } },
      ),
      block(
        { width: 0.09, height: 0.34, depth: 0.09 },
        { position: { x: 0, y: 0.04, z: 0.36 } },
      ),
      // Breath holes as a raised grid on the right cheek.
      block(
        { width: 0.22, height: 0.16, depth: 0.06 },
        { position: { x: 0.14, y: -0.16, z: 0.34 } },
      ),
      plate(
        [
          { x: -0.3, y: 0 },
          { x: -0.1, y: 0.22 },
          { x: 0.14, y: 0.24 },
          { x: 0.3, y: 0.1 },
          { x: 0.24, y: -0.02 },
        ],
        0.07,
        { position: { x: 0, y: 0.48, z: 0 }, rotation: { x: 0, y: Math.PI / 2, z: 0 } },
      ),
    )
  } else if (kind === 'hornedHelm') {
    parts.push(transformed(helmDome(0.42, 0.42, 7), { position: { x: 0, y: 0.18, z: 0 } }))
    parts.push(
      ...mirroredPairX(() =>
        transformed(
          tubeAlongPoints(
            [
              { x: 0, y: 0, z: 0 },
              { x: 0.1, y: 0.16, z: -0.03 },
              { x: 0.26, y: 0.3, z: -0.1 },
              { x: 0.46, y: 0.3, z: -0.22 },
            ],
            {
              radius: (t) => 0.1 * (1 - t) + 0.014,
              radialSegments: 6,
              tubularSegments: 9,
              capStart: true,
              name: 'horn',
            },
          ),
          { position: { x: 0.24, y: 0.16, z: 0 } },
        ),
      ),
      // A crown of small spikes between the horns.
      ...[-0.12, 0, 0.12].map((x) =>
        spike(0.035, 0.13, { position: { x, y: 0.42, z: -0.04 } }),
      ),
    )
  } else if (kind === 'boneMask') {
    parts.push(
      plate(
        [
          { x: -0.3, y: 0.26 },
          { x: 0.3, y: 0.26 },
          { x: 0.32, y: -0.06 },
          { x: 0.16, y: -0.3 },
          { x: -0.16, y: -0.3 },
          { x: -0.32, y: -0.06 },
        ],
        0.11,
        { position: { x: 0, y: -0.02, z: 0.3 } },
      ),
      // Two hollow sockets cut as raised rims rather than holes.
      ...mirroredPair((side) =>
        block(
          { width: 0.16, height: 0.12, depth: 0.06 },
          { position: { x: side * 0.14, y: 0.07, z: 0.37 } },
        ),
      ),
      // A skullcap so it does not float in front of the face.
      transformed(helmDome(0.4, 0.3, 7), { position: { x: 0, y: 0.2, z: -0.02 } }),
    )
  } else if (kind === 'cap') {
    parts.push(
      // Lathe profiles run bottom to top. Reversed, `LatheGeometry` writes its
      // normals and its winding inside out and the whole cap vanishes.
      latheProfile(
        [
          { x: 0.001, y: -0.05 },
          { x: 0.36, y: -0.06 },
          { x: 0.43, y: -0.02 },
          { x: 0.4, y: 0.08 },
          { x: 0.24, y: 0.24 },
          { x: 0.001, y: 0.3 },
        ],
        { segments: compact ? 6 : 9, name: 'cap' },
      ),
      // A knotted tail at the back — a headscarf, not a beanie.
      block(
        { width: 0.14, height: 0.24, depth: 0.12, topScale: 0.4, bevel: 0.03 },
        { position: { x: 0, y: 0.02, z: -0.4 }, rotation: { x: 1.1, y: 0, z: 0 } },
      ),
    )
  } else {
    // 'strap' — a leather band with one riveted plate over the brow.
    parts.push(
      transformed(
        latheProfile(
          [
            { x: 0.4, y: -0.06 },
            { x: 0.44, y: -0.03 },
            { x: 0.44, y: 0.05 },
            { x: 0.4, y: 0.08 },
          ],
          { segments: 10, name: 'strap-band' },
        ),
        { position: { x: 0, y: 0.14, z: 0 } },
      ),
      block(
        { width: 0.3, height: 0.18, depth: 0.1, topScale: 0.8, bevel: 0.03 },
        { position: { x: 0, y: 0.15, z: 0.34 } },
      ),
    )
  }
  return finish(parts, `character-headgear:${kind}`)
}

// ---------------------------------------------------------------------------
// Limbs
// ---------------------------------------------------------------------------

/** Upper arm, hanging from the shoulder joint at the origin. */
/**
 * The only thing a limb's silhouette takes from the armour weight: its bulk.
 *
 * `light` and `medium` build the same width, so keying a limb by the raw armour
 * weight buys two buffers for one shape.
 */
function limbBulk(armour: ArmourWeight): string {
  return armour === 'heavy' ? 'heavy' : armour === 'none' ? 'bare' : 'clad'
}

/**
 * The part of a plan an upper arm actually looks at.
 *
 * Cache keys have to be injective on geometry, but they must not be *finer* than
 * the geometry either: `guard` and `villain` in light armour build byte-identical
 * arms, and keying by faction bought two buffers for one shape. The builder names
 * itself with this same token, so a predicate can never drift away from the key
 * that is supposed to describe it — and the fingerprint test would catch it if it
 * ever did, in both directions.
 */
export function upperArmVariant(faction: CharacterFaction, armour: ArmourWeight): string {
  const lame = armour === 'heavy' || (armour === 'medium' && faction === 'guard')
  const wrap = faction === 'villain' && armour !== 'none'
  return `${limbBulk(armour)}${lame ? '+lame' : ''}${wrap ? '+wrap' : ''}`
}

export function buildUpperArm(
  faction: CharacterFaction,
  armour: ArmourWeight,
  length: number,
): THREE.BufferGeometry {
  const heavy = armour === 'heavy'
  const width = heavy ? 0.32 : armour === 'none' ? 0.24 : 0.28
  const parts: THREE.BufferGeometry[] = [
    loft({
      profile: rectProfile(width, width * 1.06, 0.06),
      sections: [
        // Deltoid cap. Shoulders are a volume, not a hinge.
        { y: 0.1, scaleX: 0.78, scaleZ: 0.8 },
        { y: 0.04, scaleX: 1.06, scaleZ: 1.06 },
        { y: -0.12, scaleX: 1, scaleZ: 1 },
        { y: -length * 0.6, scaleX: 0.88, scaleZ: 0.88 },
        // Elbow.
        { y: -length, scaleX: 0.82, scaleZ: 0.86 },
      ],
      name: 'upper-arm',
    }),
  ]
  if (armour === 'heavy' || (armour === 'medium' && faction === 'guard')) {
    parts.push(
      block(
        { width: width * 1.24, height: 0.12, depth: width * 1.26, bevel: 0.03 },
        { position: { x: 0, y: -length * 0.5, z: 0 } },
      ),
    )
  }
  if (faction === 'villain' && armour !== 'none') {
    // A rag wrap partway down. Villains never finish anything.
    parts.push(
      block(
        { width: width * 1.2, height: 0.16, depth: width * 1.18, topScale: 0.86, bevel: 0.02 },
        { position: { x: 0, y: -length * 0.72, z: 0 }, rotation: { x: 0.1, y: 0, z: 0.14 } },
      ),
    )
  }
  return finish(parts, `character-upper-arm:${upperArmVariant(faction, armour)}`)
}

function fistParts(scale: number, offsetY: number): THREE.BufferGeometry[] {
  // A fist: a palm block, a thumb ridge and three knuckles. Four small boxes read
  // as a hand from any angle the camera can reach.
  return [
    block(
      { width: 0.2 * scale, height: 0.2 * scale, depth: 0.24 * scale, bevel: 0.04 * scale },
      { position: { x: 0, y: offsetY, z: 0.01 } },
    ),
    block(
      { width: 0.19 * scale, height: 0.07 * scale, depth: 0.1 * scale, bevel: 0.02 * scale },
      { position: { x: 0, y: offsetY + 0.07 * scale, z: 0.13 * scale } },
    ),
    block(
      { width: 0.08 * scale, height: 0.14 * scale, depth: 0.1 * scale, bevel: 0.02 * scale },
      {
        position: { x: 0.1 * scale, y: offsetY + 0.04 * scale, z: 0.09 * scale },
        rotation: { x: 0, y: 0, z: -0.5 },
      },
    ),
  ]
}

/** The part of a plan a forearm actually looks at. See `upperArmVariant`. */
export function forearmVariant(
  faction: CharacterFaction,
  armour: ArmourWeight,
  gloved: boolean,
): string {
  const lame = armour !== 'none' && (faction === 'guard' || armour === 'heavy')
  return `${limbBulk(armour)}${lame ? '+lame' : ''}${gloved ? '+glove' : ''}`
}

/** Forearm, hanging from the elbow at the origin. Gloved kits get a fist. */
export function buildForearm(
  faction: CharacterFaction,
  armour: ArmourWeight,
  gloved: boolean,
  length: number,
): THREE.BufferGeometry {
  const heavy = armour === 'heavy'
  const width = heavy ? 0.29 : armour === 'none' ? 0.21 : 0.25
  const parts: THREE.BufferGeometry[] = [
    loft({
      profile: rectProfile(width, width * 1.04, 0.05),
      sections: [
        { y: 0.06, scaleX: 0.9, scaleZ: 0.94 },
        { y: -0.02, scaleX: 1.04, scaleZ: 1.02 },
        { y: -length * 0.45, scaleX: 0.9, scaleZ: 0.9 },
        // Wrist.
        { y: -length, scaleX: 0.66, scaleZ: 0.7 },
      ],
      name: 'forearm',
    }),
  ]
  if (armour !== 'none') {
    // Bracer: a band at the wrist and a lame at the elbow.
    parts.push(
      block(
        { width: width * 1.22, height: 0.2, depth: width * 1.2, topScale: 1.06, bevel: 0.03 },
        { position: { x: 0, y: -length * 0.78, z: 0 } },
      ),
    )
    if (faction === 'guard' || heavy) {
      parts.push(
        block(
          { width: width * 1.3, height: 0.1, depth: width * 1.28, bevel: 0.03 },
          { position: { x: 0, y: -0.02, z: 0 } },
        ),
      )
    }
  }
  if (gloved) parts.push(...fistParts(1, -length - 0.11))
  return finish(parts, `character-forearm:${forearmVariant(faction, armour, gloved)}`)
}

/** A bare hand, hanging from the wrist at the origin. Skin material. */
export function buildHand(): THREE.BufferGeometry {
  return finish(fistParts(0.94, -0.09), 'character-hand')
}

/** The part of a plan a thigh actually looks at. See `upperArmVariant`. */
export function thighVariant(faction: CharacterFaction, armour: ArmourWeight): string {
  const cop = armour === 'heavy' || (armour === 'medium' && faction === 'guard')
  return `${limbBulk(armour)}${cop ? '+cop' : ''}`
}

/** Thigh, hanging from the hip joint at the origin. */
export function buildThigh(
  faction: CharacterFaction,
  armour: ArmourWeight,
  length: number,
): THREE.BufferGeometry {
  const width = armour === 'heavy' ? 0.38 : armour === 'none' ? 0.3 : 0.34
  const parts: THREE.BufferGeometry[] = [
    loft({
      profile: rectProfile(width, width * 1.1, 0.06),
      sections: [
        { y: 0.1, scaleX: 0.9, scaleZ: 0.92 },
        { y: 0, scaleX: 1.04, scaleZ: 1.04 },
        { y: -length * 0.5, scaleX: 0.92, scaleZ: 0.94 },
        // Knee.
        { y: -length, scaleX: 0.82, scaleZ: 0.86 },
      ],
      name: 'thigh',
    }),
  ]
  if (armour === 'heavy' || (armour === 'medium' && faction === 'guard')) {
    // A knee cop. It is the joint a viewer looks for when a leg bends.
    parts.push(
      block(
        { width: width * 0.9, height: 0.16, depth: 0.16, topScale: 0.8, bevel: 0.03 },
        { position: { x: 0, y: -length + 0.02, z: width * 0.52 } },
      ),
    )
  }
  return finish(parts, `character-thigh:${thighVariant(faction, armour)}`)
}

/** The part of a plan a shin actually looks at. See `upperArmVariant`. */
export function shinVariant(faction: CharacterFaction, armour: ArmourWeight): string {
  const greave = armour === 'heavy' || (armour === 'medium' && faction !== 'elf')
  const wrap = faction === 'elf'
  return `${limbBulk(armour)}${greave ? '+greave' : ''}${wrap ? '+wrap' : ''}`
}

/** Shin and foot, hanging from the knee at the origin. */
export function buildShin(
  faction: CharacterFaction,
  armour: ArmourWeight,
  length: number,
): THREE.BufferGeometry {
  const width = armour === 'heavy' ? 0.32 : armour === 'none' ? 0.25 : 0.28
  const bootTop = -length + 0.2
  const parts: THREE.BufferGeometry[] = [
    loft({
      profile: rectProfile(width, width * 1.12, 0.05),
      sections: [
        { y: 0.06, scaleX: 0.94, scaleZ: 0.96 },
        // The calf sits high and at the back, which is what makes a leg read as a leg.
        { y: -length * 0.28, scaleX: 1.02, scaleZ: 1.1, offsetZ: -0.03 },
        { y: -length * 0.7, scaleX: 0.78, scaleZ: 0.8 },
        { y: bootTop, scaleX: 0.74, scaleZ: 0.78 },
      ],
      name: 'shin',
    }),
    // Boot: an ankle collar, a sole that runs forward, and a heel behind it.
    block(
      { width: width * 0.96, height: 0.14, depth: width * 1.16, topScale: 1.06, bevel: 0.03 },
      { position: { x: 0, y: bootTop - 0.04, z: 0.01 } },
    ),
    block(
      {
        width: width * 0.92,
        height: 0.11,
        depth: width * 1.9,
        topScale: 0.94,
        bottomScale: 1.04,
        bevel: 0.04,
        shearZ: 0.03,
      },
      { position: { x: 0, y: -length + 0.05, z: width * 0.44 } },
    ),
    block(
      { width: width * 0.7, height: 0.08, depth: width * 0.5, bevel: 0.02 },
      { position: { x: 0, y: -length + 0.02, z: -width * 0.4 } },
    ),
  ]
  if (armour === 'heavy' || (armour === 'medium' && faction !== 'elf')) {
    // Greave: a front plate strapped over the shin.
    parts.push(
      plate(
        [
          { x: -0.12, y: 0.22 },
          { x: 0.12, y: 0.22 },
          { x: 0.1, y: -0.2 },
          { x: -0.1, y: -0.2 },
        ],
        0.07,
        { position: { x: 0, y: -length * 0.5, z: width * 0.6 } },
      ),
    )
  }
  if (faction === 'elf') {
    // A wrap that spirals up the calf.
    for (const y of [-0.16, -0.3, -0.44]) {
      parts.push(
        block(
          { width: width * 1.08, height: 0.07, depth: width * 1.18, bevel: 0.02 },
          { position: { x: 0, y, z: 0 }, rotation: { x: 0, y: 0, z: 0.06 } },
        ),
      )
    }
  }
  return finish(parts, `character-shin:${shinVariant(faction, armour)}`)
}

// ---------------------------------------------------------------------------
// Cloaks
// ---------------------------------------------------------------------------

/** The part of a plan a cloak actually looks at: the yoke width and the kind. */
export function cloakVariant(faction: CharacterFaction, kind: CloakKind): string {
  return `${kind}:${faction === 'guard' ? 'wide' : 'narrow'}`
}

/**
 * Cloth, resolved as folds.
 *
 * A cape is built from five flat panels fanned around the back rather than from
 * one curved surface: the creases catch the band edges and the whole thing reads
 * as drawn cloth instead of as a shrink-wrapped cone.
 */
export function buildCloak(
  faction: CharacterFaction,
  kind: CloakKind,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const panelCount = kind === 'rags' ? 4 : 5
  const length = kind === 'cloak' ? 1.5 : kind === 'cape' ? 0.86 : kind === 'mantle' ? 0.62 : 0.7
  const spread = kind === 'cloak' ? 1.5 : 1.25
  for (let index = 0; index < panelCount; index += 1) {
    const t = index / (panelCount - 1) - 0.5
    const angle = t * spread
    const drop = length * (1 - Math.abs(t) * (kind === 'cloak' ? 0.18 : 0.3))
    const panelWidth = (kind === 'rags' ? 0.24 : 0.32) - Math.abs(t) * 0.06
    parts.push(
      block(
        {
          width: panelWidth,
          height: drop,
          depth: 0.06,
          bottomScale: kind === 'cloak' ? 1.5 : 1.28,
          topScale: 0.92,
          bevel: 0.015,
          shearZ: -0.08 - Math.abs(t) * 0.05,
        },
        {
          position: {
            x: Math.sin(angle) * 0.34,
            y: -drop / 2 + 0.04,
            z: -0.24 - Math.cos(angle) * 0.06,
          },
          rotation: { x: 0.06, y: -angle, z: t * 0.12 },
        },
      ),
    )
  }
  // A yoke over the shoulders so the cloth has something to hang from.
  parts.push(
    block(
      {
        width: faction === 'guard' ? 0.86 : 0.74,
        height: 0.18,
        depth: 0.62,
        topScale: 0.9,
        bevel: 0.06,
      },
      { position: { x: 0, y: 0.06, z: -0.06 } },
    ),
  )
  if (kind === 'mantle') {
    // A fur roll on top of the yoke.
    for (const x of [-0.24, 0, 0.24]) {
      parts.push(
        block(
          { width: 0.28, height: 0.2, depth: 0.34, topScale: 0.7, bevel: 0.07 },
          { position: { x, y: 0.16, z: -0.04 }, rotation: { x: 0, y: 0, z: x * 0.6 } },
        ),
      )
    }
  }
  if (kind === 'cloak') {
    // A clasp on the chest, so the cloak is worn rather than draped.
    parts.push(
      block(
        { width: 0.14, height: 0.14, depth: 0.1, topScale: 0.6, bevel: 0.03 },
        { position: { x: 0, y: 0.1, z: 0.3 } },
      ),
    )
  }
  return finish(parts, `character-cloak:${cloakVariant(faction, kind)}`)
}

/** Back panel and needlework share the cape joint. Local +Z faces the wearer. */
export function buildHeroCape(faction: CharacterFaction): THREE.BufferGeometry {
  const cloth = { elf: 0x008775, guard: 0x215cbd, villain: 0xa42c53 }[faction]
  const gold = faction === 'villain' ? 0xffc592 : 0xffda79
  const light = 0xffefd1
  const positions: number[] = [], colors: number[] = []
  const tint = new THREE.Color()
  const point = (u: number, t: number, color: number, lift: number) => {
    const wave = Math.cos(u * Math.PI * 3.5 + t * .8)
    const side = Math.abs(u)
    const hem = faction === 'villain' ? .13 * Math.abs(Math.sin(u * 11)) : faction === 'elf' ? side * .32 : side * .1
    positions.push(
      u * (.36 + .18 * t) + .075 * t * t,
      .037 - 1.39 * t + hem * t ** 5,
      -.291 - .105 * THREE.MathUtils.smoothstep(t, 0, .27) - .133 * t * t +
        .116 * u * u + wave * (.013 + .039 * t) - lift,
    )
    tint.setHex(color).multiplyScalar(color === cloth ? .82 - wave * .21 - t * .23 : 1)
    colors.push(tint.r, tint.g, tint.b)
  }
  const panel = (l: number, r: number, top: number, bottom: number, color: number) => {
    point(l, top, color, 0); point(r, top, color, 0); point(l, bottom, color, 0)
    point(l, bottom, color, 0); point(r, top, color, 0); point(r, bottom, color, 0)
    // The inside shows between the shoulders and when the hem swings out.
    point(l, top, cloth, -.008); point(l, bottom, cloth, -.008); point(r, top, cloth, -.008)
    point(l, bottom, cloth, -.008); point(r, bottom, cloth, -.008); point(r, top, cloth, -.008)
  }
  const rows = [0, .05, .17, .33, .5, .66, .8, .9, .927, .962, 1]
  for (let i = 0; i < 22; i++) for (let j = 0; j < rows.length - 1; j++) {
    const trim = i === 0 || i === 21 || j === 0 || j === 7 || j === 9
    panel(i / 11 - 1, (i + 1) / 11 - 1, rows[j], rows[j + 1], trim ? gold : cloth)
  }
  // Narrow stitched strokes conform to the folds rather than bridging across them.
  const stitch = (x: number, y: number, ex: number, ey: number, width: number, color = gold) => {
    const length = Math.hypot(ex - x, ey - y)
    const dx = (y - ey) * width / length, dy = (ex - x) * width / length
    const count = Math.ceil(length / .035)
    const edge = (i: number, side: number) => {
      const t = i / count
      point((x + (ex - x) * t + dx * side) * 2.28, (y + (ey - y) * t + dy * side) / 1.39, color, .023)
    }
    for (let i = 0; i < count; i++) {
      edge(i, -1); edge(i + 1, -1); edge(i, 1)
      edge(i, 1); edge(i + 1, -1); edge(i + 1, 1)
    }
  }
  for (const side of [-1, 1]) {
    stitch(0, 1.08, side * .32, .84, .012)
    if (faction === 'elf') {
      stitch(0, .26, side * .156, .54, .027)
      stitch(side * .156, .54, 0, .8, .03)
      stitch(0, .64, side * .15, .49, .018, light)
    } else if (faction === 'guard') {
      stitch(side * .175, .34, side * .175, .67, .049, light)
      stitch(side * .083, .43, side * .083, .67, .048, light)
      stitch(side * .16, .48, 0, .48, .055, light)
      stitch(side * .2, .73, 0, .84, .021)
      stitch(side * .14, .263, 0, .135, .018)
    } else {
      stitch(side * .058, .54, side * .23, .41, .049)
      stitch(side * .23, .41, side * .268, .24, .028)
      stitch(side * .15, .55, 0, .79, .038, light)
      stitch(side * .072, .75, side * .04, .87, .024)
    }
  }
  if (faction === 'elf') stitch(0, .32, 0, .91, .019, light)
  if (faction === 'guard') stitch(0, .32, 0, .55, .041, light)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

// ---------------------------------------------------------------------------
// Offhand
// ---------------------------------------------------------------------------

export function buildOffhand(kind: OffhandKind): THREE.BufferGeometry {
  if (kind === 'heater') {
    const board = plate(
      [
        { x: -0.4, y: 0.6 },
        { x: 0.4, y: 0.6 },
        { x: 0.42, y: 0.08 },
        { x: 0.24, y: -0.34 },
        { x: 0, y: -0.62 },
        { x: -0.24, y: -0.34 },
        { x: -0.42, y: 0.08 },
      ],
      0.11,
      {},
      0.03,
    )
    const boss = transformed(
      latheProfile(
        [
          { x: 0.001, y: 0 },
          { x: 0.15, y: 0.012 },
          { x: 0.12, y: 0.08 },
          { x: 0.001, y: 0.11 },
        ],
        { segments: 8, name: 'shield-boss' },
      ),
      // +π/2 about X, not −π/2: the dome has to face the enemy, and the face a
      // shield presents to the enemy is +Z, where the rim and the boss live.
      { rotation: { x: Math.PI / 2, y: 0, z: 0 }, position: { x: 0, y: 0.08, z: 0.06 } },
    )
    const rib = block(
      { width: 0.08, height: 1.14, depth: 0.05 },
      { position: { x: 0, y: 0, z: 0.078 } },
    )
    const straps = mirroredPair((side) =>
      block(
        { width: 0.09, height: 0.34, depth: 0.05 },
        { position: { x: side * 0.16, y: 0.06, z: -0.07 }, rotation: { x: 0, y: 0, z: Math.PI / 2 } },
      ),
    )
    return finish([board, boss, rib, ...straps], 'character-offhand:heater')
  }
  if (kind === 'leafKite') {
    const board = plate(
      [
        { x: 0, y: 0.68 },
        { x: 0.3, y: 0.36 },
        { x: 0.34, y: -0.12 },
        { x: 0, y: -0.66 },
        { x: -0.34, y: -0.12 },
        { x: -0.3, y: 0.36 },
      ],
      0.09,
      {},
      0.03,
    )
    const veins = [-0.34, 0, 0.34].map((angle) =>
      block(
        { width: 0.05, height: 0.9, depth: 0.05 },
        { position: { x: 0, y: 0, z: 0.05 }, rotation: { x: 0, y: 0, z: angle } },
      ),
    )
    const straps = mirroredPair((side) =>
      block(
        { width: 0.08, height: 0.3, depth: 0.05 },
        { position: { x: side * 0.14, y: 0.02, z: -0.06 }, rotation: { x: 0, y: 0, z: Math.PI / 2 } },
      ),
    )
    return finish([board, ...veins, ...straps], 'character-offhand:leafKite')
  }
  if (kind === 'roundSpiked') {
    const board = transformed(
      latheProfile(
        [
          { x: 0.001, y: -0.06 },
          { x: 0.44, y: -0.05 },
          { x: 0.5, y: 0 },
          { x: 0.44, y: 0.05 },
          { x: 0.001, y: 0.09 },
        ],
        { segments: 9, name: 'round-shield' },
      ),
      { rotation: { x: Math.PI / 2, y: 0, z: 0 } },
    )
    const spikes: THREE.BufferGeometry[] = []
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2
      spikes.push(
        // +π/2 points the tip along +Z, away from the arm behind the straps.
        spike(0.05, 0.19, {
          position: { x: Math.cos(angle) * 0.3, y: Math.sin(angle) * 0.3, z: 0.07 },
          rotation: { x: Math.PI / 2, y: 0, z: 0 },
        }),
      )
    }
    const hubSpike = spike(0.09, 0.3, {
      position: { x: 0, y: 0, z: 0.07 },
      rotation: { x: Math.PI / 2, y: 0, z: 0 },
    })
    const straps = mirroredPair((side) =>
      block(
        { width: 0.08, height: 0.3, depth: 0.05 },
        { position: { x: side * 0.14, y: 0, z: -0.06 }, rotation: { x: 0, y: 0, z: Math.PI / 2 } },
      ),
    )
    return finish([board, hubSpike, ...spikes, ...straps], 'character-offhand:roundSpiked')
  }
  if (kind === 'buckler') {
    const board = transformed(
      latheProfile(
        [
          { x: 0.001, y: -0.05 },
          { x: 0.26, y: -0.04 },
          { x: 0.3, y: 0 },
          { x: 0.24, y: 0.06 },
          { x: 0.1, y: 0.13 },
          { x: 0.001, y: 0.15 },
        ],
        { segments: 10, name: 'buckler' },
      ),
      { rotation: { x: Math.PI / 2, y: 0, z: 0 } },
    )
    const grip = block(
      { width: 0.07, height: 0.24, depth: 0.05 },
      { position: { x: 0, y: 0, z: -0.07 }, rotation: { x: 0, y: 0, z: Math.PI / 2 } },
    )
    return finish([board, grip], 'character-offhand:buckler')
  }
  // 'bundle' — a sack of somebody's belongings, carried rather than fought with.
  const sack = loft({
    profile: polygonProfile(0.26, 7),
    sections: [
      { y: -0.3, scaleX: 0.5 },
      { y: -0.18, scaleX: 0.98 },
      { y: 0.06, scaleX: 1.04 },
      { y: 0.22, scaleX: 0.62 },
      { y: 0.32, scaleX: 0.22 },
    ],
    name: 'bundle',
  })
  const tie = transformed(
    latheProfile(
      [
        { x: 0.14, y: -0.03 },
        { x: 0.18, y: 0 },
        { x: 0.14, y: 0.03 },
      ],
      { segments: 8, name: 'bundle-tie' },
    ),
    { position: { x: 0, y: 0.22, z: 0 } },
  )
  return finish([sack, tie], 'character-offhand:bundle')
}

// ---------------------------------------------------------------------------
// Weapons
// ---------------------------------------------------------------------------

/**
 * Every weapon is authored with the **centre of its grip at the origin** and its
 * business end towards +Y, so the engine can drop any of them into the same hand
 * pivot without a per-weapon offset table.
 *
 * Each one is two buffers: the `head` (steel) and the `grip` (wood and leather).
 * Two draw calls on the object the player looks at most is a good trade.
 */
function bladeProfile(
  width: number,
  length: number,
  ricasso: number,
  curve: number,
): THREE.BufferGeometry {
  const sections: LoftSection[] = []
  const steps = 6
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps
    const y = ricasso + (length - ricasso) * t
    const taper = t < 0.7 ? 1 - t * 0.16 : 1 - 0.112 - (t - 0.7) * 2.9
    sections.push({
      y,
      scaleX: Math.max(0.05, taper),
      scaleZ: Math.max(0.12, 1 - t * 0.35),
      offsetX: curve * t * t,
    })
  }
  return loft({
    // A diamond cross-section: a fuller ridge down the middle of a flat blade.
    // Wound the same way round as `rectProfile`, or the walls and the caps end up
    // facing opposite directions and no whole-geometry repair can save it.
    profile: [
      { x: -width / 2, y: 0 },
      { x: 0, y: -0.05 },
      { x: width / 2, y: 0 },
      { x: 0, y: 0.05 },
    ],
    sections: [{ y: ricasso - 0.06, scaleX: 0.86, scaleZ: 0.9 }, ...sections],
    name: 'blade',
  })
}

export function buildWeaponHead(kind: WeaponKind, compact = false): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  if (kind === 'sword' || kind === 'greatsword' || kind === 'dagger') {
    const long = kind === 'greatsword'
    const short = kind === 'dagger'
    const length = short ? 0.5 : long ? 1.72 : 1.04
    const guardY = short ? 0.1 : long ? 0.2 : 0.13
    parts.push(bladeProfile(short ? 0.11 : long ? 0.22 : 0.16, length, guardY + 0.02, 0))
    parts.push(
      // Crossguard. Straight for a sword, swept and heavier for a greatsword.
      block(
        {
          width: short ? 0.24 : long ? 0.62 : 0.44,
          height: short ? 0.06 : 0.09,
          depth: short ? 0.1 : 0.15,
          topScale: 0.78,
          bevel: compact ? 0 : 0.02,
          shearZ: long ? 0.04 : 0,
        },
        { position: { x: 0, y: guardY, z: 0 } },
      ),
    )
    parts.push(
      // Pommel.
      transformed(
        latheProfile(
          [
            { x: 0.001, y: -0.09 },
            { x: 0.07, y: -0.06 },
            { x: 0.085, y: 0 },
            { x: 0.06, y: 0.05 },
            { x: 0.001, y: 0.07 },
          ],
          { segments: compact ? 5 : 7, name: 'pommel' },
        ),
        { position: { x: 0, y: short ? -0.22 : long ? -0.56 : -0.32, z: 0 } },
      ),
    )
  } else if (kind === 'sabre') {
    parts.push(bladeProfile(0.15, 1.02, 0.14, 0.24))
    // A knuckle bow sweeping from the guard back to the pommel.
    parts.push(
      transformed(
        tubeAlongPoints(
          [
            { x: 0, y: 0.14, z: 0 },
            { x: 0.19, y: 0.04, z: 0 },
            { x: 0.21, y: -0.18, z: 0 },
            { x: 0.04, y: -0.3, z: 0 },
          ],
          { radius: 0.032, radialSegments: 5, tubularSegments: 8, name: 'knuckle-bow' },
        ),
        {},
      ),
    )
    parts.push(
      block(
        { width: 0.3, height: 0.07, depth: 0.13, topScale: 0.7, bevel: 0.02 },
        { position: { x: 0.02, y: 0.13, z: 0 }, rotation: { x: 0, y: 0, z: -0.18 } },
      ),
    )
  } else if (kind === 'axe') {
    // A bearded axe: a crescent that hangs below the haft line and bites.
    parts.push(
      plate(
        [
          { x: 0, y: -0.24 },
          { x: 0.1, y: -0.3 },
          { x: 0.36, y: -0.22 },
          { x: 0.46, y: 0.06 },
          { x: 0.34, y: 0.3 },
          { x: 0.08, y: 0.28 },
          { x: 0, y: 0.22 },
        ],
        0.09,
        { position: { x: 0.05, y: 0.78, z: 0 } },
        0.02,
      ),
      block(
        { width: 0.14, height: 0.36, depth: 0.14, bevel: 0.03 },
        { position: { x: 0, y: 0.78, z: 0 } },
      ),
      spike(0.05, 0.2, { position: { x: -0.02, y: 0.98, z: 0 }, rotation: { x: 0, y: 0, z: 0.16 } }),
    )
  } else if (kind === 'cleaver') {
    // A slab with a hook. It reads as scavenged because it is not symmetrical.
    parts.push(
      plate(
        [
          { x: -0.14, y: 0.12 },
          { x: 0.16, y: 0.16 },
          { x: 0.3, y: 0.5 },
          { x: 0.26, y: 0.86 },
          { x: 0.06, y: 0.94 },
          { x: -0.12, y: 0.72 },
        ],
        0.1,
        {},
        0.02,
      ),
      // The hook at the back of the spine.
      plate(
        [
          { x: 0, y: 0.5 },
          { x: -0.2, y: 0.62 },
          { x: -0.14, y: 0.72 },
          { x: 0, y: 0.66 },
        ],
        0.08,
        {},
        0.015,
      ),
      block(
        { width: 0.24, height: 0.08, depth: 0.14, bevel: 0.02 },
        { position: { x: 0.01, y: 0.13, z: 0 }, rotation: { x: 0, y: 0, z: 0.12 } },
      ),
    )
  } else if (kind === 'spear' || kind === 'glaive') {
    const glaive = kind === 'glaive'
    if (glaive) {
      parts.push(
        plate(
          [
            { x: -0.03, y: 0 },
            { x: 0.1, y: 0.16 },
            { x: 0.2, y: 0.5 },
            { x: 0.12, y: 0.76 },
            { x: -0.02, y: 0.6 },
            { x: -0.05, y: 0.24 },
          ],
          0.07,
          { position: { x: 0, y: 1.02, z: 0 } },
          0.02,
        ),
      )
    } else {
      parts.push(
        plate(
          [
            { x: 0, y: 0.42 },
            { x: 0.11, y: 0.14 },
            { x: 0.09, y: -0.06 },
            { x: 0, y: -0.12 },
            { x: -0.09, y: -0.06 },
            { x: -0.11, y: 0.14 },
          ],
          0.06,
          { position: { x: 0, y: 1.4, z: 0 } },
          0.02,
        ),
      )
    }
    // The socket that joins the head to the haft, plus a langet down the shaft.
    parts.push(
      block(
        { width: 0.11, height: 0.2, depth: 0.11, topScale: 0.8, bevel: 0.02 },
        { position: { x: 0, y: glaive ? 1.0 : 1.28, z: 0 } },
      ),
      block(
        { width: 0.07, height: 0.3, depth: 0.07, bevel: 0.015 },
        { position: { x: 0, y: glaive ? 0.86 : 1.12, z: 0 } },
      ),
      // A butt-spike, so the weapon has two ends.
      spike(0.04, 0.16, {
        position: { x: 0, y: glaive ? -0.86 : -0.92, z: 0 },
        rotation: { x: Math.PI, y: 0, z: 0 },
      }),
    )
  } else if (kind === 'mace' || kind === 'maul') {
    const maul = kind === 'maul'
    const headY = maul ? 0.94 : 0.7
    if (maul) {
      parts.push(
        block(
          {
            width: 0.34,
            height: 0.36,
            depth: 0.34,
            topScale: 0.86,
            bottomScale: 0.86,
            bevel: 0.05,
          },
          { position: { x: 0, y: headY, z: 0 } },
        ),
        spike(0.07, 0.24, { position: { x: 0, y: headY, z: 0.2 }, rotation: { x: Math.PI / 2, y: 0, z: 0 } }),
        block(
          { width: 0.4, height: 0.09, depth: 0.4, bevel: 0.03 },
          { position: { x: 0, y: headY + 0.12, z: 0 } },
        ),
      )
    } else {
      // Six flanges around a core. The silhouette is the flanges.
      parts.push(
        transformed(
          latheProfile(
            [
              { x: 0.001, y: -0.16 },
              { x: 0.09, y: -0.13 },
              { x: 0.11, y: 0 },
              { x: 0.09, y: 0.13 },
              { x: 0.001, y: 0.17 },
            ],
            { segments: 8, name: 'mace-core' },
          ),
          { position: { x: 0, y: headY, z: 0 } },
        ),
      )
      for (let index = 0; index < 6; index += 1) {
        const angle = (index / 6) * Math.PI * 2
        parts.push(
          plate(
            [
              { x: 0, y: -0.14 },
              { x: 0.13, y: -0.05 },
              { x: 0.13, y: 0.05 },
              { x: 0, y: 0.14 },
            ],
            0.05,
            {
              position: { x: Math.cos(angle) * 0.06, y: headY, z: Math.sin(angle) * 0.06 },
              rotation: { x: 0, y: -angle, z: 0 },
            },
            0.012,
          ),
        )
      }
    }
    parts.push(
      block(
        { width: 0.12, height: 0.1, depth: 0.12, bevel: 0.02 },
        { position: { x: 0, y: headY - (maul ? 0.24 : 0.2), z: 0 } },
      ),
    )
  } else if (kind === 'bow') {
    // The string and the nocked arrow. The limbs are wood and live on the grip.
    parts.push(
      block(
        { width: 0.022, height: 1.46, depth: 0.022 },
        { position: { x: 0.02, y: 0, z: 0 } },
      ),
      block(
        { width: 0.03, height: 0.03, depth: 0.86 },
        { position: { x: 0.04, y: 0, z: 0.4 } },
      ),
      spike(0.03, 0.12, {
        position: { x: 0.04, y: 0, z: 0.86 },
        rotation: { x: Math.PI / 2, y: 0, z: 0 },
      }),
    )
  } else {
    // 'staff' — a carved head and a binding ring.
    parts.push(
      transformed(
        latheProfile(
          [
            { x: 0.001, y: -0.12 },
            { x: 0.08, y: -0.1 },
            { x: 0.1, y: 0 },
            { x: 0.07, y: 0.1 },
            { x: 0.001, y: 0.16 },
          ],
          { segments: 7, name: 'staff-head' },
        ),
        { position: { x: 0, y: 1.02, z: 0 } },
      ),
      transformed(
        latheProfile(
          [
            { x: 0.055, y: -0.03 },
            { x: 0.07, y: 0 },
            { x: 0.055, y: 0.03 },
          ],
          { segments: 7, name: 'staff-ring' },
        ),
        { position: { x: 0, y: 0.86, z: 0 } },
      ),
    )
  }
  return finish(parts, `character-weapon:${kind}:head`)
}

export function buildWeaponGrip(kind: WeaponKind, compact = false): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const wrap = (
    height: number,
    radius: number,
    centre: number,
    ridges: number,
  ): void => {
    parts.push(
      loft({
        profile: polygonProfile(radius, compact ? 4 : 6),
        sections: [
          { y: centre - height / 2, scaleX: 0.9 },
          { y: centre - height / 2 + 0.03, scaleX: 1 },
          { y: centre + height / 2 - 0.03, scaleX: 1 },
          { y: centre + height / 2, scaleX: 0.9 },
        ],
        name: 'grip',
      }),
    )
    for (let index = 0; index < (compact ? 0 : ridges); index += 1) {
      const t = (index + 0.5) / ridges
      parts.push(
        transformed(
          latheProfile(
            [
              { x: radius * 0.98, y: -0.012 },
              { x: radius * 1.16, y: 0 },
              { x: radius * 0.98, y: 0.012 },
            ],
            { segments: 6, name: 'grip-ridge' },
          ),
          { position: { x: 0, y: centre - height / 2 + height * t, z: 0 } },
        ),
      )
    }
  }
  if (kind === 'sword') wrap(0.4, 0.045, -0.08, 4)
  else if (kind === 'greatsword') wrap(0.66, 0.05, -0.19, 6)
  else if (kind === 'dagger') wrap(0.26, 0.04, -0.06, 3)
  else if (kind === 'sabre') wrap(0.36, 0.045, -0.08, 4)
  else if (kind === 'axe') {
    parts.push(
      loft({
        profile: polygonProfile(0.05, 6),
        sections: [
          { y: -0.52, scaleX: 0.92 },
          { y: -0.3, scaleX: 1 },
          { y: 0.5, scaleX: 1.02 },
          { y: 0.96, scaleX: 0.9 },
        ],
        name: 'axe-haft',
      }),
      block(
        { width: 0.13, height: 0.09, depth: 0.13, bevel: 0.02 },
        { position: { x: 0, y: -0.5, z: 0 } },
      ),
    )
  } else if (kind === 'cleaver') {
    wrap(0.34, 0.05, -0.12, 3)
    parts.push(
      block(
        { width: 0.16, height: 0.06, depth: 0.11, bevel: 0.02 },
        { position: { x: 0, y: -0.3, z: 0 } },
      ),
    )
  } else if (kind === 'spear' || kind === 'glaive') {
    const top = kind === 'glaive' ? 0.92 : 1.2
    parts.push(
      loft({
        profile: polygonProfile(0.048, 7),
        sections: [
          { y: -0.9, scaleX: 0.86 },
          { y: -0.4, scaleX: 1 },
          { y: 0.4, scaleX: 1 },
          { y: top, scaleX: 0.9 },
        ],
        name: 'haft',
      }),
    )
    for (const y of [-0.3, 0.1]) {
      parts.push(
        transformed(
          latheProfile(
            [
              { x: 0.05, y: -0.02 },
              { x: 0.062, y: 0 },
              { x: 0.05, y: 0.02 },
            ],
            { segments: 7, name: 'haft-band' },
          ),
          { position: { x: 0, y, z: 0 } },
        ),
      )
    }
  } else if (kind === 'mace' || kind === 'maul') {
    const top = kind === 'maul' ? 0.74 : 0.54
    parts.push(
      loft({
        profile: polygonProfile(kind === 'maul' ? 0.055 : 0.045, 6),
        sections: [
          { y: kind === 'maul' ? -0.58 : -0.38, scaleX: 0.9 },
          { y: -0.2, scaleX: 1 },
          { y: top, scaleX: 0.96 },
        ],
        name: 'haft',
      }),
      block(
        { width: 0.12, height: 0.08, depth: 0.12, bevel: 0.02 },
        { position: { x: 0, y: kind === 'maul' ? -0.58 : -0.38, z: 0 } },
      ),
    )
  } else if (kind === 'bow') {
    // A recurve: the limbs bend forward at the tips, which is the whole read.
    parts.push(
      tubeAlongPoints(
        [
          { x: 0, y: -0.74, z: -0.06 },
          { x: 0, y: -0.5, z: 0.08 },
          { x: 0, y: -0.16, z: 0.16 },
          { x: 0, y: 0, z: 0.17 },
          { x: 0, y: 0.16, z: 0.16 },
          { x: 0, y: 0.5, z: 0.08 },
          { x: 0, y: 0.74, z: -0.06 },
        ],
        {
          radius: (t) => 0.022 + Math.sin(t * Math.PI) * 0.026,
          radialSegments: 5,
          tubularSegments: 14,
          capStart: true,
          capEnd: true,
          name: 'bow-limbs',
        },
      ),
      block(
        { width: 0.07, height: 0.28, depth: 0.11, bevel: 0.02 },
        { position: { x: 0, y: 0, z: 0.17 } },
      ),
    )
  } else {
    parts.push(
      loft({
        profile: polygonProfile(0.045, 7),
        sections: [
          { y: -0.98, scaleX: 0.8 },
          { y: -0.6, scaleX: 1 },
          { y: 0.3, scaleX: 1.04 },
          { y: 0.88, scaleX: 0.92 },
        ],
        name: 'staff-shaft',
      }),
      // A knot in the wood, so a staff is not a dowel.
      block(
        { width: 0.11, height: 0.11, depth: 0.11, bevel: 0.03 },
        { position: { x: 0.01, y: -0.2, z: 0.01 } },
      ),
    )
  }
  return finish(parts, `character-weapon:${kind}:grip`)
}

// ---------------------------------------------------------------------------
// Rig maths
// ---------------------------------------------------------------------------

/**
 * The elbow joint's `rotation.x` for a bend of `flex` radians.
 *
 * Figures face +Z and an elbow hinges about its own X axis, so a positive rotation
 * swings the forearm towards -Z: behind the line of the upper arm, which no elbow can
 * do. Flexion is a negative rotation. Poses author flex as a positive bend and turn it
 * into a joint angle here, so no pose can hyperextend an arm by writing a flex
 * straight into the joint. Knees are the opposite case: positive is already correct.
 */
export function elbowRotation(flex: number): number {
  return -flex
}

const SWIVEL_ELBOW = new THREE.Vector3()
const SWIVEL_POLE = new THREE.Vector3()
const SWIVEL_CROSS = new THREE.Vector3()
const SWIVEL_TURN = new THREE.Quaternion()

/**
 * Turns a solved arm about its shoulder-to-hand line until the elbow points at `pole`.
 *
 * Any turn about that line keeps the hand on its target, so this moves only the
 * elbow. A shortest-arc solve leaves the elbow wherever the arc happened to carry it,
 * which for a shield or a two-handed grip is inside the chest. `orientation` is the
 * arm's quaternion and `axis` the unit shoulder-to-target direction, both in the
 * arm's parent frame, as is `pole`. A pole along the axis leaves the arm alone.
 */
export function swivelElbowTowardPole(
  orientation: THREE.Quaternion,
  axis: THREE.Vector3,
  pole: THREE.Vector3,
): THREE.Quaternion {
  const elbow = SWIVEL_ELBOW.set(0, -1, 0).applyQuaternion(orientation)
  elbow.addScaledVector(axis, -elbow.dot(axis))
  const preferred = SWIVEL_POLE.copy(pole).addScaledVector(axis, -pole.dot(axis))
  if (elbow.lengthSq() < 1e-10 || preferred.lengthSq() < 1e-10) return orientation
  elbow.normalize()
  preferred.normalize()
  const turn = Math.atan2(SWIVEL_CROSS.crossVectors(elbow, preferred).dot(axis), elbow.dot(preferred))
  return orientation.premultiply(SWIVEL_TURN.setFromAxisAngle(axis, turn))
}

/**
 * Where the hand ends up, given the arm chain's rotation.
 *
 * The weapon pivot is a sibling of the arm rather than its child — `attachTorch`
 * and the player's weapon trail both parent to `weapon` and expect it to sit at
 * hand height in torso space. So the animation solves the two-bone chain by hand
 * every frame, which is six trig calls and no allocation, and writes the answer
 * into the weapon pivot's position.
 *
 * Mirrors `THREE.Euler` order `XYZ`, which is what `Object3D.rotation` uses.
 * `elbowX` is the elbow joint's rotation, as {@link elbowRotation} returns it, not
 * the flex. `shoulderY` turns the upper arm about its own length; a shield arm uses
 * it to bring the forearm across the chest.
 */
export function solveHandOffset(
  target: THREE.Vector3,
  upperArm: number,
  forearm: number,
  shoulderX: number,
  shoulderZ: number,
  elbowX: number,
  shoulderY = 0,
): THREE.Vector3 {
  const along = -(upperArm + forearm * Math.cos(elbowX))
  const ahead = -forearm * Math.sin(elbowX)
  const cosZ = Math.cos(shoulderZ)
  const sinZ = Math.sin(shoulderZ)
  const cosY = Math.cos(shoulderY)
  const sinY = Math.sin(shoulderY)
  const cosX = Math.cos(shoulderX)
  const sinX = Math.sin(shoulderX)
  const rolledX = -along * sinZ
  const rolledY = along * cosZ
  const yawedZ = -rolledX * sinY + ahead * cosY
  return target.set(
    rolledX * cosY + ahead * sinY,
    rolledY * cosX - yawedZ * sinX,
    rolledY * sinX + yawedZ * cosX,
  )
}

// ---------------------------------------------------------------------------
// Beasts
// ---------------------------------------------------------------------------

/** The four beasts. Array first, type derived — see {@link CHARACTER_FACTIONS}. */
export const BEAST_KINDS = ['wolf', 'boar', 'bear', 'troll'] as const

export type BeastKind = (typeof BEAST_KINDS)[number]

export interface BeastRig {
  /** Height of the spine above the ground. */
  backHeight: number
  /** Where the shoulder joints sit, relative to the body centre. */
  frontZ: number
  hindZ: number
  frontX: number
  hindX: number
  frontJointY: number
  hindJointY: number
  frontLimb: number
  hindLimb: number
  headY: number
  headZ: number
  tailY: number
  tailZ: number
  /** Radius of the faction ring and the contact shadow under the animal. */
  footprint: number
}

/**
 * Where each animal's joints are.
 *
 * Shared with the engine rather than duplicated there, because a geometry built at
 * one shoulder height and a pivot placed at another is the single easiest way to
 * end up with a wolf whose legs start inside its ribs. Everything is authored at
 * unit size; `BEAST_PROFILES.scale` sizes the animal in the world.
 *
 * The frame is the same for every creature in this module: **+X is right, +Y is
 * up, +Z is the way it is facing.**
 */
export const BEAST_RIG: Record<BeastKind, BeastRig> = {
  wolf: {
    backHeight: 1.06,
    frontZ: 0.6,
    hindZ: -0.62,
    frontX: 0.24,
    hindX: 0.26,
    frontJointY: 0.94,
    hindJointY: 0.92,
    frontLimb: 0.9,
    hindLimb: 0.88,
    headY: 1.24,
    headZ: 1.08,
    tailY: 1.16,
    tailZ: -1.04,
    footprint: 0.8,
  },
  boar: {
    backHeight: 0.94,
    frontZ: 0.5,
    hindZ: -0.58,
    frontX: 0.26,
    hindX: 0.24,
    frontJointY: 0.82,
    hindJointY: 0.8,
    frontLimb: 0.78,
    hindLimb: 0.76,
    headY: 0.86,
    headZ: 1.16,
    tailY: 1.02,
    tailZ: -0.96,
    footprint: 0.82,
  },
  bear: {
    backHeight: 1.32,
    frontZ: 0.6,
    hindZ: -0.66,
    frontX: 0.36,
    hindX: 0.36,
    frontJointY: 1.2,
    hindJointY: 1.14,
    frontLimb: 1.16,
    hindLimb: 1.1,
    headY: 1.44,
    headZ: 1.2,
    tailY: 1.3,
    tailZ: -0.96,
    footprint: 1.05,
  },
  troll: {
    // Barely a quadruped: it stands on its legs and swings its arms at you, so its
    // body is lofted upright and its "front limbs" are arms.
    backHeight: 1.95,
    frontZ: 0.06,
    hindZ: -0.02,
    frontX: 0.62,
    hindX: 0.34,
    frontJointY: 2.36,
    hindJointY: 1.36,
    frontLimb: 1.5,
    hindLimb: 1.32,
    headY: 2.3,
    headZ: 0.42,
    tailY: 1.5,
    tailZ: -0.52,
    footprint: 1.15,
  },
}

/**
 * The pivots an animal is posed through, already wired to each other.
 *
 * The quadruped half of {@link CharacterSkeleton}, and it exists for the same reason:
 * `createBeast` built `head-pivot` as a **sibling of `torso-pivot` at the animal's own
 * origin** — the ground between its feet — with the skull placed at `headY` up and
 * `headZ` forward of it. That is a second root, not a neck. It was deliberately left
 * alone when the people were fixed, on the argument that a quadruped's neck is not at
 * `shoulderY` and that guessing at one turns one regression into two. The guess is no
 * longer needed: the rig table already says where a beast's shoulder is.
 *
 * ## What it cost, measured over the reachable pose box
 *
 * The population is four — `BEAST_KINDS` — and beasts have **no discrete variant**:
 * `spawnActor` resolves one and hands it only to `createCharacter`. Their per-actor
 * differences are the continuous scales `applyActorVisualVariation` writes, which is
 * why the sweep drives the extremes of each term rather than enumerating people.
 *
 * The reachable box is not the product of the terms. `pose.attack` and
 * `pose.anticipation` come from the same `actor.action` and exclude each other;
 * `pose.flinch` and `pose.stagger` are one `reaction` field; and the stagger branch
 * sets `actor.action = null`, so a staggering animal has no attack to add. Three
 * quantities, because the defect had two halves that peak in different poses: `slip` is
 * the skull against where its own chest would carry it, with the head's rotation held at
 * zero on both sides; `walking` and `dying` are how far the fix **moves** the skull at an
 * identical pose, which also catches the second half — a head rotation about a pivot at
 * the feet swings the skull through the whole ground-to-skull arm instead of the neck's.
 *
 * **The figures live in `FOOT_ROOTED_SKULL` and `WORLD_DEATH_TRAVEL`** in
 * `tests/characterArt.test.ts`, pinned by `what a foot-rooted skull was worth on each of
 * the four animals`, which drives the rejected arrangement out of this builder's own
 * pivots and names the new value in its failure message when one moves. They are not
 * copied here, and that is deliberate rather than lazy: a table in a docblock is a claim
 * nothing re-evaluates. The figures this fix replaced had been carried in exactly such a
 * table, and they were wrong twice over — see below.
 *
 * **What is swept and what is held fixed**, because a large number of samples along one
 * axis is not coverage of the others — a humanoid sweep of 441 poses on this programme
 * held the Euler order at the single value where both implementations agree, and one of
 * 51,480 states held head pitch at zero, precisely where the solve was already correct.
 * Both were large numbers measuring one point. So: swept are the seven action states,
 * three strides, three turn-leans, three breath phases, three look angles, both shoulder
 * extremes, the death family, and the three `body-pivot` scale extremes
 * `applyActorVisualVariation` can write. Held fixed are the actor's world position and
 * facing, which sit above every pivot involved and cancel; `head-pivot`'s own rotation
 * for the `slip` column specifically, on both sides, so the comparison is like for like;
 * and the Euler order, at XYZ — which is the one this programme has been caught by, so
 * it is swept over all five wrong values in its own test rather than left unexamined
 * here.
 *
 * The death column is the one nothing was watching, and it is the worst on all four.
 * `updateActorDeathMotion` writes `head-pivot.rotation.z = side * 0.28 * eased` — a
 * skull lolling as the body goes down — and on a pivot at the feet that swings it
 * through the entire ground-to-skull lever arm. It is not a pose the animation reaches
 * by accident; it happens on **every** death, and the humanoid rig had exactly the same
 * hole covered by exactly as many assertions.
 *
 * The figures previously recorded for this defect — 0.296 on a wolf, 0.368 on a bear,
 * 0.660 on a troll, "under attack plus stagger" — **do not reproduce**, and the pose they
 * name is not reachable, for the same reason the humanoid table had to be corrected: the
 * stagger branch clears `actor.action`. Those three numbers are quoted because they are
 * *retracted*, which is the one thing a stale figure is safe to be used for. What the
 * rejected arrangement is actually worth at that pose is computed by the same test, so
 * the retraction cannot itself go stale.
 *
 * ## Where the neck goes, and why it is not a guess
 *
 * `(0, frontJointY, frontZ)` — the front limb joint. That is the same rule
 * {@link buildCharacterSkeleton} follows, said in the beast's own vocabulary: a
 * person's neck sits at `shoulderY`, *the height the arms hang from*, and a beast's
 * front limbs hang from `frontJointY` at `frontZ`. Nothing new is authored, so nothing
 * can drift: move a shoulder in `BEAST_RIG` and the neck follows it.
 *
 * It reads correctly on all four. A wolf's skull ends up 0.300 above and 0.480 ahead of
 * its shoulder — a neck that runs forward and slightly up, which is the animal that
 * "runs with its head below its shoulders". A boar's is 0.040 up and 0.660 ahead: the
 * short thick neck thrust straight forward off a shoulder hump. A troll's is 0.060
 * *below* its shoulder line and 0.360 ahead, which is docs/09's "small head set low and
 * forward" arriving for free rather than being posed in.
 *
 * At rest the change is invisible to the pixel: the skull's rest position is identical
 * on both arrangements to 0.00e+0, because `torso-pivot` sits at the animal's origin
 * with an identity transform and the two offsets sum to the old one. That is the same
 * property that let the defect survive review on people, so it is asserted rather than
 * assumed.
 *
 * ## Two things the split buys that a single joint would not
 *
 * `neck-pivot` never rotates and `head-pivot` only rotates, for the reason
 * {@link setCharacterShoulderWidth} exists: `applyActorVisualVariation` runs for beasts
 * too, and it puts the actor's shoulder width on `torso-pivot.scale.x`. Once the skull
 * descends from the chest it inherits that width, and a scale cancelled *below* a
 * rotation only cancels at rest. The engine already looks the neck up by name —
 * `mesh.getObjectByName('neck-pivot')` — written that way on purpose so that giving the
 * beasts a neck would start cancelling their width with no further change. It does.
 *
 * And `lookYaw` becomes a chest-space quantity the moment the head hangs off the chest,
 * so `animateBeastPosture` has to convert it with `solveHeadYaw`. That is small here —
 * a beast's chest barely turns — but it is a *new* error the reparenting introduces, so
 * it is not optional. `a beast's head tracks its target through its own chest` computes
 * what it is worth: the uncorrected cost, the scalar rule's cost, and the count of
 * states where the scalar rule is *worse than doing nothing*, all pinned in its
 * `RECORDED` table. The count rather than the share, because a share can survive a
 * change to the population it describes while the count moves.
 *
 * ## What the skull now inherits that it did not, stated rather than glossed
 *
 * The chest carries two scales, and the skull's relationship to each changes:
 *
 * - **The shoulder width does not reach it**, and the *visible result is unchanged*. It
 *   never wore the width on the sibling rig either; what is new is that the width is
 *   now applied and divided back out rather than never applied. What is left on the
 *   skull is the breath and nothing else, which `a beast's skull turns with its chest
 *   and keeps its own proportions` bounds by the closed form
 *   `1/(1 - amplitude·gain) - 1` — a derivation over two engine constants rather than a
 *   recorded measurement, so it moves when they do.
 * - **The breath does reach it, and that is a real change.** The chest's `scale.y` lifts
 *   the neck, so the skull rises as the animal inhales and the skull mesh itself
 *   stretches vertically by that same fraction. The lift is wanted — a chest that
 *   breathes without moving its head is worse. The stretch is accepted, as it is on
 *   people, because it is a hundredth of the shoulder problem; but it is a **stretch of
 *   the skull**, not merely a lift, and saying only "the head rides the breath" would be
 *   naming a cost as a benefit.
 */
export interface BeastSkeleton {
  /** The animal's own group. Every pivot below is already parented into it. */
  root: THREE.Group
  bodyPivot: THREE.Group
  torsoPivot: THREE.Group
  /**
   * The base of the neck, at the front limb joint. A child of {@link torsoPivot},
   * carrying the neck's *offset* and nothing the animation writes — so that
   * {@link headPivot} can be a pure rotation and the chest's width can be divided back
   * out in the frame it was applied in.
   */
  neckPivot: THREE.Group
  /** The skull's own rotation: look, lunge, flinch, turn roll, and the death loll. */
  headPivot: THREE.Group
  pelvisPivot: THREE.Group
  /**
   * Y and Z for the `head` mesh, in `head-pivot` space — measured **from the neck**,
   * not from the ground. Read them from here rather than recomputing
   * `headY - frontJointY` at the call site: a joint that has drifted from the mesh it
   * carries is the defect this type exists to prevent.
   */
  headY: number
  headZ: number
}

/**
 * Builds the load-bearing pivots for one animal and parents them anatomically.
 *
 * Lives here rather than in the engine for the same reason {@link buildCharacterSkeleton}
 * does: the layout is then reachable from a Node test with no DOM, so a wolf can be
 * posed and measured instead of read. It builds groups and nothing else.
 */
export function buildBeastSkeleton(rig: BeastRig): BeastSkeleton {
  const root = new THREE.Group()
  const bodyPivot = new THREE.Group()
  bodyPivot.name = 'body-pivot'
  root.add(bodyPivot)
  const torsoPivot = new THREE.Group()
  torsoPivot.name = 'torso-pivot'
  bodyPivot.add(torsoPivot)
  const neckPivot = new THREE.Group()
  neckPivot.name = 'neck-pivot'
  // The front limb joint: a beast's shoulder, which is where its neck starts.
  neckPivot.position.set(0, rig.frontJointY, rig.frontZ)
  torsoPivot.add(neckPivot)
  const headPivot = new THREE.Group()
  headPivot.name = 'head-pivot'
  neckPivot.add(headPivot)
  const pelvisPivot = new THREE.Group()
  pelvisPivot.name = 'pelvis-pivot'
  bodyPivot.add(pelvisPivot)
  return {
    root,
    bodyPivot,
    torsoPivot,
    neckPivot,
    headPivot,
    pelvisPivot,
    headY: rig.headY - rig.frontJointY,
    headZ: rig.headZ - rig.frontZ,
  }
}

/**
 * How far round a beast will turn its head, in its own body space.
 *
 * A wolf is not an owl. This was a magic pair of literals inside
 * `animateBeastPosture`, pinned by a source regex — and this repository has already
 * concluded, three review passes in, that **a source regex cannot pin a behavioural
 * invariant; it can only pin the current spelling of one.** So it lives here, where a
 * test drives the real function instead of a copy of the arithmetic, exactly as
 * {@link setCharacterShoulderWidth} and {@link decayStrideOnStagger} do.
 *
 * The clamp used to be load-bearing for a different reason than it is now. On the
 * sibling rig it was the *only* thing keeping the skull inside the animal: a look yaw
 * about a pivot at the feet swept a wolf's head 0.7337 authored units sideways even at
 * the clamp, and a troll's 1.0433 — under their own contact-shadow radii by a hair,
 * which is what "reads as attached" meant. Hinged at the neck the same look moves them
 * 0.2526 and 0.1629. What is left is anatomy, and that is a better reason.
 */
export const BEAST_LOOK_CLAMP = 0.45

export function beastLookYaw(lookYaw: number): number {
  return THREE.MathUtils.clamp(lookYaw, -BEAST_LOOK_CLAMP, BEAST_LOOK_CLAMP)
}

/**
 * A limb's pose, written so that its Euler order is re-asserted with it.
 *
 * The four limb pivots were classified in this branch's own tests as **order-free, on
 * the grounds that only one axis is ever written to them**. That is true of
 * `animateBeastRig` and of `animateCharacter`, and false over the lifecycle: the death
 * pass writes `rotation.z` *and* `rotation.x` on both arms, field by field, and
 * `applyActorVisualVariation` puts the leg splay on `rotation.z` while every pose pass
 * writes `rotation.x`. Two axes on one node is order-sensitive by definition, and a
 * field write never touches `.order`, so nothing re-asserted it.
 *
 * The composed rotation differs measurably between `XYZ` and `ZYX` at the death pose —
 * the figure is computed and pinned by `every beast pivot uses the Euler order its maths
 * assumes`, which parses the angles out of `updateActorDeathMotion`'s own call so that
 * moving them moves the figure. Not a gaze error; no hand-derived solve reads a limb. It
 * is an arm in the wrong place on a corpse, on every death, which is precisely the class
 * of pose this branch found nothing was watching.
 *
 * `y` is read back and rewritten rather than passed, so this is behaviour-preserving by
 * construction on both rigs: it writes exactly the axes its callers already wrote and
 * changes only the fact that the order comes with them. **It is shared with the humanoid
 * rig**, which is stated rather than buried — the classification it corrects was mine,
 * the death pass it corrects is not beast-specific, and a detector left in place of a
 * setter here would have been a knowingly-false claim guarded by a regex.
 */
export function applyLimbPose(pivot: THREE.Object3D, pitch: number, roll: number): void {
  pivot.rotation.set(pitch, pivot.rotation.y, roll, 'XYZ')
}

/**
 * Everything a beast's secondary pose pass needs, filled in place by the engine.
 *
 * A struct rather than nine arguments because the engine reuses one instance per frame —
 * `docs/09` §4 forbids allocating in the animation path, and this runs once per living
 * beast per frame. Same pattern, and same reason, as the engine's `scratchPose`.
 */
export interface BeastPosture {
  /** A troll stands upright and leans further than something on four legs. */
  upright: boolean
  anticipation: number
  attack: number
  stagger: number
  flinch: number
  /** `actor.stride`, not `pose.stride`: a stagger damps the gait, it does not clear it. */
  stride: number
  turnLean: number
  breathing: number
  /** Already clamped by {@link beastLookYaw} and damped, in **body** space. */
  headYaw: number
}

/**
 * Poses a beast's chest, hips and skull. The whole secondary pass, in production.
 *
 * This lived in `GameEngine.animateBeastPosture`, where nothing could execute it: the
 * engine needs a DOM. Everything asserted about it was therefore asserted about its
 * *source text* — that `applyHeadPose` is called with the right arguments, that no member
 * of `headPivot` is touched afterwards, that the chest is never written field by field.
 *
 * A reviewer walked past all of it with two lines:
 *
 * ```ts
 * const skull = headPivot
 * skull.rotateY(0.2)
 * ```
 *
 * The call stays, the member set sees an identifier it does not know, and the rendered
 * skull gains 11.46° every frame. Their diagnosis is the one this repository keeps
 * arriving at from different directions: **a source regex cannot generalise across object
 * identity.** You can ban the spellings you imagined; an alias is a new spelling, and so
 * is `skull.parent`, and so is putting the alias into the `pivots` object before the call.
 *
 * So the pass moved here, where a test builds a real skeleton, calls this, and reads the
 * resulting world transforms. An alias inside this function still has to produce a head
 * in the wrong place or the wrong orientation, and that is measured rather than spelled.
 * The damping stays in the engine because it needs `actor` and `delta`; it is one line and
 * it is still pinned by a regex, which is stated rather than hidden.
 */
export function poseBeast(
  torsoPivot: THREE.Object3D | null | undefined,
  pelvisPivot: THREE.Object3D | null | undefined,
  headPivot: THREE.Object3D | null | undefined,
  posture: BeastPosture,
): void {
  if (torsoPivot) {
    torsoPivot.position.x = 0
    applyChestPose(
      torsoPivot,
      -posture.anticipation * (posture.upright ? 0.16 : 0.1) +
        posture.attack * (posture.upright ? 0.2 : 0.14) +
        posture.stagger * 0.14,
      -posture.stride * 0.03,
      -posture.turnLean * 0.06,
    )
    torsoPivot.scale.y = beastBreathScale(posture.breathing)
  }
  if (pelvisPivot) {
    // The hindquarters follow the ribs rather than counter-rotating against them.
    pelvisPivot.rotation.set(0, posture.stride * 0.02, posture.turnLean * 0.03, 'XYZ')
  }
  if (headPivot) {
    // Hoisted because the pitch is applied after the yaw in the same Euler, so the solve
    // has to read the value that will actually land on the pivot.
    const headPitch = posture.attack * 0.16 - posture.flinch * 0.2
    applyHeadPose(
      headPivot,
      headPitch,
      torsoPivot
        ? solveHeadYaw(
            torsoPivot.rotation.x,
            torsoPivot.rotation.y,
            torsoPivot.rotation.z,
            headPitch,
            posture.headYaw,
          )
        : posture.headYaw,
      posture.turnLean * 0.04,
    )
  }
}

/**
 * A beast's chest as it breathes: the scale the flank rides on.
 *
 * Here rather than inline in `animateBeastPosture` for the reason
 * {@link setCharacterShoulderWidth} is: the skull's proportion bound is derived from this
 * gain, and until this existed the test **generated its own `scale.y` from its own copy
 * of the same two literals** and compared it against a closed form over those literals.
 * Both sides of that comparison were the test's. What made it a gate at all was a regex
 * bridging to the engine's source — and a reviewer showed that regex was an unanchored
 * prefix, so `* 0.018 * 2` matched it and a doubled breath shipped green.
 *
 * Anchoring the regex closed that instance. Moving the arithmetic here closes the class:
 * the sweep now drives production, so mutating this function moves the measurement rather
 * than leaving a private copy quietly agreeing with itself.
 *
 * The *amplitude* is still the engine's — `animateActorCharacter` needs it for the
 * humanoid path too — so that one number is still bridged by a source regex, and a source
 * regex pins a spelling. Said plainly rather than left to be assumed equivalent.
 */
export function beastBreathScale(breathing: number): number {
  return 1 + breathing * BEAST_BREATH_GAIN
}

/** How much of the breath a beast's ribcage carries. Smaller than a person's 0.55. */
export const BEAST_BREATH_GAIN = 0.3

/**
 * Lofts a body along **Z** rather than Y.
 *
 * A quadruped's length runs forward, not upward. Building the loft on its own axis
 * and then standing it down is far easier to read than trying to think in a rotated
 * frame: a section's `y` is how far along the animal it sits, `scaleX` is its width
 * and `scaleZ` is its height.
 */
function bodyAlongZ(
  profile: readonly Vec2Like[],
  sections: readonly LoftSection[],
  name: string,
): THREE.BufferGeometry {
  return transformed(loft({ profile, sections, name }), {
    rotation: { x: Math.PI / 2, y: 0, z: 0 },
  })
}

export function buildBeastBody(kind: BeastKind): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  if (kind === 'wolf') {
    // Deep chest, tucked belly, long back. Predator proportions.
    parts.push(
      bodyAlongZ(
        rectProfile(0.6, 0.78, 0.16),
        [
          { y: -1.04, scaleX: 0.46, scaleZ: 0.4 },
          { y: -0.74, scaleX: 0.84, scaleZ: 0.8 },
          { y: -0.3, scaleX: 0.8, scaleZ: 0.64 },
          { y: 0.18, scaleX: 0.82, scaleZ: 0.74 },
          { y: 0.6, scaleX: 1, scaleZ: 1 },
          { y: 0.94, scaleX: 0.86, scaleZ: 0.88 },
          { y: 1.1, scaleX: 0.58, scaleZ: 0.6 },
        ],
        'wolf-body',
      ),
      // The neck leaves the chest low and forward, so the head is carried below the
      // shoulders. That line is most of what says "wolf" at thirty metres.
      block(
        { width: 0.38, height: 0.52, depth: 0.42, topScale: 0.84, bevel: 0.08 },
        { position: { x: 0, y: 0.16, z: 1.02 }, rotation: { x: 1.18, y: 0, z: 0 } },
      ),
    )
    // Ruff and hackles along the shoulders.
    for (const z of [0.5, 0.72, 0.9]) {
      parts.push(
        block(
          { width: 0.46, height: 0.16, depth: 0.24, topScale: 0.35, bevel: 0.03 },
          { position: { x: 0, y: 0.34, z }, rotation: { x: -0.5, y: 0, z: 0 } },
        ),
      )
    }
  } else if (kind === 'boar') {
    parts.push(
      bodyAlongZ(
        rectProfile(0.66, 0.7, 0.15),
        [
          { y: -0.96, scaleX: 0.42, scaleZ: 0.38 },
          { y: -0.6, scaleX: 0.76, scaleZ: 0.66 },
          { y: -0.2, scaleX: 0.86, scaleZ: 0.78 },
          { y: 0.28, scaleX: 1, scaleZ: 0.96 },
          { y: 0.6, scaleX: 1.06, scaleZ: 1 },
          { y: 0.9, scaleX: 0.82, scaleZ: 0.82 },
          { y: 1.04, scaleX: 0.56, scaleZ: 0.54 },
        ],
        'boar-body',
      ),
      // The hump. A boar's shoulders stand taller than its hips and that is the
      // entire silhouette; it is a separate mass rather than a fatter section so it
      // sits proud of the back instead of inflating the ribs.
      block(
        { width: 0.6, height: 0.34, depth: 0.72, topScale: 0.62, bevel: 0.1 },
        { position: { x: 0, y: 0.4, z: 0.38 } },
      ),
      block(
        { width: 0.4, height: 0.46, depth: 0.4, topScale: 0.86, bevel: 0.07 },
        { position: { x: 0, y: 0.06, z: 0.94 }, rotation: { x: 1.32, y: 0, z: 0 } },
      ),
    )
    // Bristle ridge down the spine.
    for (let index = 0; index < 5; index += 1) {
      parts.push(
        block(
          {
            width: 0.09,
            height: 0.2 + Math.cos((index / 4) * Math.PI * 0.5) * 0.16,
            depth: 0.14,
            topScale: 0.2,
          },
          {
            position: { x: 0, y: 0.44 - index * 0.05, z: 0.5 - index * 0.3 },
            rotation: { x: -0.4, y: 0, z: 0 },
          },
        ),
      )
    }
  } else if (kind === 'bear') {
    parts.push(
      bodyAlongZ(
        rectProfile(0.84, 0.9, 0.2),
        [
          { y: -0.98, scaleX: 0.6, scaleZ: 0.62 },
          { y: -0.6, scaleX: 0.94, scaleZ: 0.94 },
          { y: -0.1, scaleX: 0.94, scaleZ: 0.9 },
          { y: 0.4, scaleX: 1.02, scaleZ: 1 },
          { y: 0.72, scaleX: 1, scaleZ: 1.02 },
          { y: 0.98, scaleX: 0.82, scaleZ: 0.86 },
          { y: 1.12, scaleX: 0.56, scaleZ: 0.58 },
        ],
        'bear-body',
      ),
      // Shoulder mass, the bear's answer to the boar's hump.
      block(
        { width: 0.76, height: 0.3, depth: 0.84, topScale: 0.72, bevel: 0.12 },
        { position: { x: 0, y: 0.38, z: 0.42 } },
      ),
      block(
        { width: 0.56, height: 0.42, depth: 0.52, topScale: 0.9, bevel: 0.1 },
        { position: { x: 0, y: 0.12, z: 1.02 }, rotation: { x: 1.24, y: 0, z: 0 } },
      ),
    )
  } else {
    // Troll: an upright hunched torso with a stone ridge down its spine. It is not
    // lofted along Z, because it does not walk on its hands.
    parts.push(
      loft({
        profile: rectProfile(1, 0.84, 0.18),
        sections: [
          { y: -0.86, scaleX: 0.82, scaleZ: 0.86 },
          { y: -0.5, scaleX: 0.94, scaleZ: 0.94 },
          { y: 0, scaleX: 1.02, scaleZ: 1 },
          { y: 0.42, scaleX: 1.12, scaleZ: 1.04, offsetZ: -0.06 },
          { y: 0.72, scaleX: 1, scaleZ: 0.92, offsetZ: -0.12 },
          { y: 0.9, scaleX: 0.66, scaleZ: 0.7, offsetZ: -0.1 },
        ],
        name: 'troll-body',
      }),
    )
    for (let index = 0; index < 4; index += 1) {
      parts.push(
        spike(0.13 - index * 0.015, 0.3 - index * 0.04, {
          position: { x: 0, y: 0.5 - index * 0.24, z: -0.42 - index * 0.06 },
          rotation: { x: -1.1, y: 0, z: 0 },
        }),
      )
    }
    parts.push(
      block(
        { width: 0.62, height: 0.34, depth: 0.56, topScale: 0.88, bevel: 0.1 },
        { position: { x: 0, y: 0.62, z: 0.2 }, rotation: { x: 0.75, y: 0, z: 0 } },
      ),
    )
  }
  return finish(parts, `beast-body:${kind}`)
}

export function buildBeastHead(kind: BeastKind): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  if (kind === 'wolf') {
    parts.push(
      bodyAlongZ(
        rectProfile(0.4, 0.4, 0.11),
        [
          { y: -0.42, scaleX: 0.86, scaleZ: 0.9 },
          { y: -0.1, scaleX: 1, scaleZ: 1 },
          { y: 0.16, scaleX: 0.78, scaleZ: 0.82 },
          { y: 0.42, scaleX: 0.5, scaleZ: 0.52 },
          { y: 0.62, scaleX: 0.4, scaleZ: 0.4 },
        ],
        'wolf-skull',
      ),
      // The muzzle drops at the tip, which is what makes it a snout and not a cone.
      block(
        { width: 0.2, height: 0.2, depth: 0.28, topScale: 0.8, bevel: 0.04 },
        { position: { x: 0, y: -0.06, z: 0.56 }, rotation: { x: 0.1, y: 0, z: 0 } },
      ),
      // Pricked ears, set well back.
      ...mirroredPairX(() =>
        plate(
          [
            { x: -0.09, y: -0.1 },
            { x: 0.09, y: -0.12 },
            { x: 0.02, y: 0.26 },
          ],
          0.05,
          { position: { x: 0.15, y: 0.24, z: -0.16 }, rotation: { x: -0.24, y: 0, z: 0.2 } },
        ),
      ),
    )
  } else if (kind === 'boar') {
    parts.push(
      bodyAlongZ(
        rectProfile(0.44, 0.44, 0.12),
        [
          { y: -0.34, scaleX: 1, scaleZ: 1 },
          { y: 0.02, scaleX: 0.9, scaleZ: 0.92 },
          { y: 0.36, scaleX: 0.58, scaleZ: 0.6 },
          { y: 0.6, scaleX: 0.46, scaleZ: 0.48 },
        ],
        'boar-skull',
      ),
      // A blunt disc snout.
      block(
        { width: 0.26, height: 0.24, depth: 0.1, bevel: 0.05 },
        { position: { x: 0, y: -0.02, z: 0.64 } },
      ),
      ...mirroredPairX(() =>
        transformed(
          tubeAlongPoints(
            [
              { x: 0, y: 0, z: 0 },
              { x: 0.03, y: 0.16, z: 0.03 },
              { x: 0.01, y: 0.3, z: -0.06 },
            ],
            {
              radius: (t) => 0.045 * (1 - t) + 0.008,
              radialSegments: 5,
              tubularSegments: 6,
              capStart: true,
              name: 'tusk',
            },
          ),
          { position: { x: 0.13, y: -0.1, z: 0.5 } },
        ),
      ),
      ...mirroredPairX(() =>
        plate(
          [
            { x: -0.07, y: -0.08 },
            { x: 0.07, y: -0.08 },
            { x: 0.03, y: 0.16 },
          ],
          0.04,
          { position: { x: 0.17, y: 0.16, z: -0.14 }, rotation: { x: -0.3, y: 0, z: 0.4 } },
        ),
      ),
    )
  } else if (kind === 'bear') {
    parts.push(
      bodyAlongZ(
        rectProfile(0.5, 0.5, 0.14),
        [
          { y: -0.32, scaleX: 0.96, scaleZ: 0.96 },
          { y: 0.02, scaleX: 1, scaleZ: 1 },
          { y: 0.3, scaleX: 0.7, scaleZ: 0.72 },
          { y: 0.56, scaleX: 0.52, scaleZ: 0.54 },
        ],
        'bear-skull',
      ),
      block(
        { width: 0.24, height: 0.2, depth: 0.14, bevel: 0.05 },
        { position: { x: 0, y: -0.04, z: 0.6 } },
      ),
      // Small round ears, high and wide. A bear's ears are its tell.
      ...mirroredPairX(() =>
        transformed(
          latheProfile(
            [
              { x: 0.001, y: -0.05 },
              { x: 0.11, y: -0.03 },
              { x: 0.11, y: 0.04 },
              { x: 0.001, y: 0.07 },
            ],
            { segments: 7, name: 'bear-ear' },
          ),
          { position: { x: 0.22, y: 0.24, z: -0.1 }, rotation: { x: 0, y: 0, z: Math.PI / 2 } },
        ),
      ),
    )
  } else {
    parts.push(
      bodyAlongZ(
        rectProfile(0.58, 0.54, 0.14),
        [
          { y: -0.34, scaleX: 1.04, scaleZ: 0.96 },
          { y: -0.04, scaleX: 1, scaleZ: 1 },
          { y: 0.24, scaleX: 0.8, scaleZ: 0.84 },
          { y: 0.42, scaleX: 0.52, scaleZ: 0.56 },
        ],
        'troll-skull',
      ),
      // A jaw that juts past the brow, with a lower tooth row.
      block(
        { width: 0.48, height: 0.2, depth: 0.32, topScale: 0.86, bevel: 0.05 },
        { position: { x: 0, y: -0.2, z: 0.24 } },
      ),
      ...mirroredPairX(() =>
        spike(0.05, 0.18, {
          position: { x: 0.15, y: -0.12, z: 0.34 },
          rotation: { x: 0.25, y: 0, z: 0.1 },
        }),
      ),
      // Brow shelf.
      block(
        { width: 0.54, height: 0.11, depth: 0.18, topScale: 0.8, bevel: 0.03 },
        { position: { x: 0, y: 0.14, z: 0.24 }, rotation: { x: -0.28, y: 0, z: 0 } },
      ),
      ...mirroredPairX(() =>
        spike(0.06, 0.22, {
          position: { x: 0.22, y: 0.22, z: -0.04 },
          rotation: { x: -0.2, y: 0, z: 0.42 },
        }),
      ),
    )
  }
  return finish(parts, `beast-head:${kind}`)
}

/** One limb, hanging from its joint at the origin. */
export function buildBeastLimb(
  kind: BeastKind,
  front: boolean,
  length: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const thickness =
    kind === 'wolf' ? 0.17 : kind === 'boar' ? 0.19 : kind === 'bear' ? 0.26 : 0.3
  const upper = length * 0.52
  parts.push(
    loft({
      profile: rectProfile(thickness, thickness * 1.15, 0.04),
      sections: [
        { y: 0.06, scaleX: 1.2, scaleZ: 1.24 },
        { y: -upper * 0.5, scaleX: 1.02, scaleZ: 1.08 },
        { y: -upper, scaleX: 0.82, scaleZ: 0.86 },
      ],
      name: 'limb-upper',
    }),
  )
  // Digitigrade animals get a visible hock that kicks backwards; the troll and the
  // bear stand on their heels.
  const hock = kind === 'wolf' || kind === 'boar' ? (front ? 0.06 : -0.12) : 0
  parts.push(
    transformed(
      loft({
        profile: rectProfile(thickness * 0.82, thickness * 0.94, 0.04),
        sections: [
          { y: 0.04, scaleX: 1, scaleZ: 1.04 },
          { y: -(length - upper) * 0.6, scaleX: 0.82, scaleZ: 0.86 },
          { y: -(length - upper), scaleX: 0.74, scaleZ: 0.8 },
        ],
        name: 'limb-lower',
      }),
      { position: { x: 0, y: -upper, z: hock }, rotation: { x: -hock * 1.6, y: 0, z: 0 } },
    ),
  )
  const pawWidth = thickness * (kind === 'bear' || kind === 'troll' ? 1.5 : 1.1)
  parts.push(
    block(
      {
        width: pawWidth,
        height: thickness * 0.6,
        depth: pawWidth * (kind === 'boar' ? 0.9 : 1.35),
        topScale: 0.9,
        bevel: 0.03,
      },
      { position: { x: 0, y: -length + thickness * 0.28, z: hock + pawWidth * 0.12 } },
    ),
  )
  if (kind === 'bear' || kind === 'troll') {
    // Claws. Only worth building on the animals that show them.
    for (const offset of [-0.28, 0, 0.28]) {
      parts.push(
        spike(thickness * 0.14, thickness * 0.5, {
          position: {
            x: offset * pawWidth,
            y: -length + thickness * 0.22,
            z: hock + pawWidth * 0.68,
          },
          rotation: { x: Math.PI / 2 - 0.3, y: 0, z: 0 },
        }),
      )
    }
  }
  return finish(parts, `beast-limb:${kind}:${front ? 'front' : 'hind'}`)
}

export function buildBeastTail(kind: BeastKind): THREE.BufferGeometry {
  if (kind === 'wolf') {
    return finish(
      [
        tubeAlongPoints(
          [
            { x: 0, y: 0, z: 0 },
            { x: 0, y: -0.16, z: -0.36 },
            { x: 0, y: -0.34, z: -0.72 },
            { x: 0, y: -0.44, z: -1.02 },
          ],
          {
            radius: (t) => 0.12 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.7) + 0.03,
            radialSegments: 6,
            tubularSegments: 9,
            capStart: true,
            capEnd: true,
            name: 'wolf-tail',
          },
        ),
      ],
      'beast-tail:wolf',
    )
  }
  if (kind === 'boar') {
    return finish(
      [
        tubeAlongPoints(
          [
            { x: 0, y: 0, z: 0 },
            { x: 0.04, y: 0.12, z: -0.16 },
            { x: -0.04, y: 0.04, z: -0.3 },
          ],
          { radius: 0.035, radialSegments: 5, tubularSegments: 6, capStart: true, name: 'boar-tail' },
        ),
        block(
          { width: 0.09, height: 0.14, depth: 0.06, topScale: 0.3 },
          { position: { x: -0.04, y: -0.04, z: -0.34 }, rotation: { x: -0.6, y: 0, z: 0 } },
        ),
      ],
      'beast-tail:boar',
    )
  }
  // A stub, for animals that have one.
  return finish(
    [
      block(
        { width: 0.16, height: 0.22, depth: 0.16, topScale: 0.4, bevel: 0.04 },
        { rotation: { x: -1.9, y: 0, z: 0 } },
      ),
    ],
    `beast-tail:${kind}`,
  )
}

// ---------------------------------------------------------------------------
// Ambient fauna
// ---------------------------------------------------------------------------

/** Deer torso, neck, head and tail, merged. Origin at the body centre. */
export function buildDeerBody(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    bodyAlongZ(
      rectProfile(0.46, 0.54, 0.13),
      [
        { y: -0.82, scaleX: 0.54, scaleZ: 0.5 },
        { y: -0.54, scaleX: 0.92, scaleZ: 0.86 },
        { y: -0.16, scaleX: 0.94, scaleZ: 0.8 },
        { y: 0.24, scaleX: 0.86, scaleZ: 0.8 },
        { y: 0.58, scaleX: 1, scaleZ: 1 },
        { y: 0.8, scaleX: 0.74, scaleZ: 0.78 },
      ],
      'deer-torso',
    ),
    // The neck is a curve, not a stick: it leaves the chest forward and rises.
    tubeAlongPoints(
      [
        { x: 0, y: 0.12, z: 0.72 },
        { x: 0, y: 0.36, z: 0.88 },
        { x: 0, y: 0.6, z: 1.0 },
        { x: 0, y: 0.7, z: 1.12 },
      ],
      {
        radius: (t) => 0.17 - t * 0.06,
        radialSegments: 6,
        tubularSegments: 7,
        capStart: true,
        name: 'deer-neck',
      },
    ),
    block(
      { width: 0.24, height: 0.24, depth: 0.42, topScale: 0.8, bevel: 0.05, shearZ: 0.06 },
      { position: { x: 0, y: 0.76, z: 1.28 }, rotation: { x: 0.34, y: 0, z: 0 } },
    ),
    ...mirroredPairX(() =>
      plate(
        [
          { x: -0.06, y: -0.1 },
          { x: 0.07, y: -0.1 },
          { x: 0.01, y: 0.2 },
        ],
        0.04,
        { position: { x: 0.15, y: 0.82, z: 1.16 }, rotation: { x: -0.2, y: 0, z: 0.66 } },
      ),
    ),
    block(
      { width: 0.14, height: 0.2, depth: 0.1, topScale: 0.5, bevel: 0.03 },
      { position: { x: 0, y: 0.22, z: -0.84 }, rotation: { x: 0.8, y: 0, z: 0 } },
    ),
  ]
  return finish(parts, 'deer-body')
}

/** Antlers and muzzle: the dark layer of a deer. */
export function buildDeerCrown(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    block(
      { width: 0.15, height: 0.14, depth: 0.16, topScale: 0.72, bevel: 0.03 },
      { position: { x: 0, y: 0.7, z: 1.48 } },
    ),
  ]
  const antlerSide = (): THREE.BufferGeometry[] => {
    const side: THREE.BufferGeometry[] = [
      transformed(
        tubeAlongPoints(
          [
            { x: 0, y: 0, z: 0 },
            { x: 0.1, y: 0.22, z: -0.04 },
            { x: 0.18, y: 0.44, z: -0.14 },
            { x: 0.3, y: 0.56, z: -0.28 },
          ],
          {
            radius: (t) => 0.05 * (1 - t) + 0.012,
            radialSegments: 5,
            tubularSegments: 8,
            capStart: true,
            name: 'antler-beam',
          },
        ),
        { position: { x: 0.1, y: 0.9, z: 1.12 } },
      ),
    ]
    for (const [t, lift] of [
      [0.24, 0.22],
      [0.52, 0.26],
    ] as const) {
      side.push(
        transformed(
          tubeAlongPoints(
            [
              { x: 0, y: 0, z: 0 },
              { x: 0.04, y: lift * 0.6, z: 0.06 },
              { x: 0.06, y: lift, z: 0.14 },
            ],
            {
              radius: (p) => 0.03 * (1 - p) + 0.008,
              radialSegments: 4,
              tubularSegments: 5,
              capStart: true,
              name: 'antler-tine',
            },
          ),
          { position: { x: 0.1 + t * 0.22, y: 0.9 + t * 0.5, z: 1.12 - t * 0.3 } },
        ),
      )
    }
    return side
  }
  parts.push(...antlerSide(), ...antlerSide().map((geometry) => mirrorX(geometry)))
  return finish(parts, 'deer-crown')
}

/** One deer leg, hanging from the hip at the origin. */
export function buildDeerLeg(front: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    loft({
      profile: rectProfile(0.14, 0.16, 0.03),
      sections: [
        { y: 0.06, scaleX: 1.3, scaleZ: 1.3 },
        { y: -0.34, scaleX: 0.86, scaleZ: 0.88 },
        { y: -0.5, scaleX: 0.62, scaleZ: 0.66 },
      ],
      name: 'deer-upper-leg',
    }),
    transformed(
      loft({
        profile: rectProfile(0.09, 0.1, 0.02),
        sections: [
          { y: 0.04, scaleX: 1, scaleZ: 1 },
          { y: -0.36, scaleX: 0.78, scaleZ: 0.8 },
        ],
        name: 'deer-lower-leg',
      }),
      { position: { x: 0, y: -0.5, z: front ? 0.03 : -0.05 }, rotation: { x: front ? -0.06 : 0.1, y: 0, z: 0 } },
    ),
    block(
      { width: 0.1, height: 0.09, depth: 0.14, bevel: 0.02 },
      { position: { x: 0, y: -0.9, z: front ? 0.05 : -0.02 } },
    ),
  ]
  return finish(parts, `deer-leg:${front ? 'front' : 'hind'}`)
}

export function buildBirdBody(): THREE.BufferGeometry {
  // Authored nose-forward in the shared frame rather than lofted upright and
  // rotated afterwards: `BufferGeometry.rotateX` transforms position and normal
  // but not custom attributes, so rotating after `finish` would leave the baked
  // `outlineNormal` pointing along the old axes and crack the ink.
  const parts: THREE.BufferGeometry[] = [
    bodyAlongZ(
      rectProfile(0.19, 0.19, 0.06),
      [
        { y: -0.2, scaleX: 0.34, scaleZ: 0.3 },
        { y: -0.06, scaleX: 0.86, scaleZ: 0.86 },
        { y: 0.1, scaleX: 1, scaleZ: 1 },
        { y: 0.24, scaleX: 0.72, scaleZ: 0.74 },
      ],
      'bird-torso',
    ),
    block(
      { width: 0.14, height: 0.13, depth: 0.15, bevel: 0.04 },
      { position: { x: 0, y: 0.08, z: 0.18 } },
    ),
    // A tail fan, three vanes rather than one bar.
    ...[-0.22, 0, 0.22].map((angle) =>
      block(
        { width: 0.06, height: 0.03, depth: 0.24, bottomScale: 0.6 },
        { position: { x: 0, y: 0.02, z: -0.28 }, rotation: { x: 0.12, y: angle, z: 0 } },
      ),
    ),
  ]
  return finish(parts, 'bird-body')
}

/** Both wings in one buffer, so a single `rotation.z` flaps them in opposition. */
export function buildBirdWing(): THREE.BufferGeometry {
  const parts = mirroredPairX(() =>
    plate(
      [
        { x: 0, y: -0.05 },
        { x: 0.22, y: -0.09 },
        { x: 0.4, y: -0.04 },
        { x: 0.34, y: 0.05 },
        { x: 0.1, y: 0.07 },
      ],
      0.022,
      { rotation: { x: Math.PI / 2, y: 0, z: 0 } },
    ),
  )
  return finish(parts, 'bird-wing')
}

// ---------------------------------------------------------------------------
// The caravan
// ---------------------------------------------------------------------------

/**
 * The game is named after this thing, so it gets built like a cart: a ladder
 * frame, an axle, wheels with spokes, a plank bed, a tilt over five bows, and a
 * team in harness. Length runs along +X, which is the direction it travels.
 */
export function buildWagonFrame(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  // Two side rails running the length of the cart...
  for (const z of [-1.24, 1.24]) {
    parts.push(
      block(
        { width: 5.1, height: 0.22, depth: 0.24, bevel: 0.04 },
        { position: { x: 0, y: 1.5, z } },
      ),
    )
  }
  // ...and five cross members between them. A ladder frame, which is what a cart
  // that carries anything heavier than hay actually needs.
  for (const x of [-2.1, -1.05, 0, 1.05, 2.1]) {
    parts.push(
      block(
        { width: 0.2, height: 0.16, depth: 2.7, bevel: 0.03 },
        { position: { x, y: 1.46, z: 0 } },
      ),
    )
  }
  parts.push(
    // The draw pole and the bolster the front axle swivels on.
    block(
      { width: 2.9, height: 0.18, depth: 0.18, topScale: 0.7, bevel: 0.03 },
      { position: { x: 3.6, y: 1.16, z: 0 }, rotation: { x: 0, y: 0, z: -0.06 } },
    ),
    block(
      { width: 0.36, height: 0.2, depth: 1.6, bevel: 0.04 },
      { position: { x: 2.1, y: 1.3, z: 0 } },
    ),
    // Two braces from the pole up to the frame. They sit on either side of the
    // cart, which is a separation on Z — the wagon runs along X.
    ...mirroredPairZ(() =>
      block(
        { width: 1.5, height: 0.11, depth: 0.11 },
        { position: { x: 2.9, y: 1.3, z: 0.34 }, rotation: { x: 0, y: -0.28, z: 0.12 } },
      ),
    ),
  )
  return finish(parts, 'wagon-frame')
}

export function buildWagonAxle(width: number): THREE.BufferGeometry {
  return finish(
    [
      block(
        { width: 0.17, height: 0.17, depth: width, bevel: 0.03 },
        {},
      ),
      ...mirroredPairZ(() =>
        block(
          { width: 0.24, height: 0.24, depth: 0.22, bevel: 0.03 },
          { position: { x: 0, y: 0, z: width / 2 - 0.16 } },
        ),
      ),
    ],
    'wagon-axle',
  )
}

/** A wheel in the XY plane, so the engine can spin it on Z. */
export function buildWagonWheel(radius: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const width = 0.2
  // Hub.
  parts.push(
    transformed(
      latheProfile(
        [
          { x: 0.001, y: -width * 0.9 },
          { x: 0.15, y: -width * 0.9 },
          { x: 0.19, y: -width * 0.4 },
          { x: 0.19, y: width * 0.4 },
          { x: 0.15, y: width * 0.9 },
          { x: 0.001, y: width * 0.9 },
        ],
        { segments: 9, name: 'wheel-hub' },
      ),
      { rotation: { x: Math.PI / 2, y: 0, z: 0 } },
    ),
  )
  const spokes = 10
  for (let index = 0; index < spokes; index += 1) {
    const angle = (index / spokes) * Math.PI * 2
    parts.push(
      block(
        { width: 0.075, height: radius - 0.12, depth: 0.085, topScale: 0.8, bevel: 0.015 },
        {
          position: {
            x: Math.cos(angle) * (radius * 0.5),
            y: Math.sin(angle) * (radius * 0.5),
            z: 0,
          },
          rotation: { x: 0, y: 0, z: angle - Math.PI / 2 },
        },
      ),
    )
  }
  // Felloe and iron tyre, built as a low-segment lathe ring in the XY plane.
  parts.push(
    transformed(
      latheProfile(
        [
          { x: radius - 0.13, y: -width * 0.5 },
          { x: radius - 0.02, y: -width * 0.5 },
          { x: radius, y: 0 },
          { x: radius - 0.02, y: width * 0.5 },
          { x: radius - 0.13, y: width * 0.5 },
        ],
        { segments: 14, name: 'wheel-rim' },
      ),
      { rotation: { x: Math.PI / 2, y: 0, z: 0 } },
    ),
  )
  return finish(parts, `wagon-wheel:${radius.toFixed(2)}`)
}

export function buildWagonBed(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  // Planks with visible seams. Six boards read as a deck; one box reads as a lid.
  for (let index = 0; index < 6; index += 1) {
    parts.push(
      block(
        { width: 4.9, height: 0.13, depth: 0.4, bevel: 0.02 },
        { position: { x: 0, y: 1.68, z: -1.05 + index * 0.42 } },
      ),
    )
  }
  // Side boards and a tail board.
  for (const z of [-1.3, 1.3]) {
    parts.push(
      block(
        { width: 4.9, height: 0.46, depth: 0.13, topScale: 0.96, bevel: 0.03 },
        { position: { x: 0, y: 1.94, z } },
      ),
    )
  }
  parts.push(
    block(
      { width: 0.13, height: 0.66, depth: 2.6, topScale: 0.94, bevel: 0.03 },
      { position: { x: -2.42, y: 2.02, z: 0 }, rotation: { x: 0, y: 0, z: -0.14 } },
    ),
    block(
      { width: 0.13, height: 0.4, depth: 2.6, bevel: 0.03 },
      { position: { x: 2.42, y: 1.92, z: 0 } },
    ),
    // A bench for whoever is driving.
    block(
      { width: 0.5, height: 0.14, depth: 1.5, bevel: 0.03 },
      { position: { x: 2.05, y: 2.3, z: 0 } },
    ),
    block(
      { width: 0.14, height: 0.42, depth: 1.5, bevel: 0.03 },
      { position: { x: 2.28, y: 2.5, z: 0 }, rotation: { x: 0, y: 0, z: 0.12 } },
    ),
  )
  return finish(parts, 'wagon-bed')
}

/** The tilt: four bows over the front of the bed and the canvas stretched on them. */
export function buildWagonTilt(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  // The tilt covers the front of the bed and stops short of the tail, so the load
  // stays visible. That is also the shape the interaction code needs: `cargo` is
  // what the player robs, and a canopy over the whole bed hides both the crates
  // and the interactable ink that marks them.
  const bowXs = [-0.15, 0.55, 1.25, 1.9]
  for (const x of bowXs) {
    parts.push(
      transformed(
        tubeAlongPoints(
          [
            { x: 0, y: 0, z: -1.3 },
            { x: 0, y: 0.72, z: -1.16 },
            { x: 0, y: 1.16, z: -0.66 },
            { x: 0, y: 1.28, z: 0 },
            { x: 0, y: 1.16, z: 0.66 },
            { x: 0, y: 0.72, z: 1.16 },
            { x: 0, y: 0, z: 1.3 },
          ],
          { radius: 0.055, radialSegments: 5, tubularSegments: 14, name: 'tilt-bow' },
        ),
        { position: { x, y: 2.16, z: 0 } },
      ),
    )
  }
  // The canvas: eight longitudinal panels following the bows, so it creases.
  const arc: readonly (readonly [number, number])[] = [
    [-1.34, 0],
    [-1.2, 0.74],
    [-0.68, 1.2],
    [0, 1.32],
    [0.68, 1.2],
    [1.2, 0.74],
    [1.34, 0],
  ]
  for (let index = 0; index < arc.length - 1; index += 1) {
    const [z0, y0] = arc[index]
    const [z1, y1] = arc[index + 1]
    const midZ = (z0 + z1) / 2
    const midY = (y0 + y1) / 2
    const span = Math.hypot(z1 - z0, y1 - y0)
    parts.push(
      block(
        { width: 2.35, height: 0.05, depth: span * 1.04, bevel: 0.01 },
        {
          position: { x: 0.88, y: 2.16 + midY, z: midZ },
          // A box's depth axis is +Z; rotating it by θ about X sends that axis to
          // (0, −sinθ, cosθ). Aligning it with the arc segment (0, Δy, Δz) is
          // therefore `atan2(−Δy, Δz)`, and the unnegated version lays every
          // panel across its own bow instead of along it.
          rotation: { x: Math.atan2(-(y1 - y0), z1 - z0), y: 0, z: 0 },
        },
      ),
    )
  }
  // A rolled front flap and a scalloped rear hem.
  parts.push(
    transformed(
      tubeAlongPoints(
        [
          { x: 0, y: 0, z: -1.16 },
          { x: 0, y: 0.5, z: -1.02 },
          { x: 0, y: 0.86, z: -0.56 },
          { x: 0, y: 0.96, z: 0 },
          { x: 0, y: 0.86, z: 0.56 },
          { x: 0, y: 0.5, z: 1.02 },
          { x: 0, y: 0, z: 1.16 },
        ],
        { radius: 0.12, radialSegments: 5, tubularSegments: 12, name: 'tilt-roll' },
      ),
      { position: { x: 1.86, y: 2.36, z: 0 } },
    ),
  )
  for (let index = 0; index < 5; index += 1) {
    parts.push(
      block(
        { width: 0.05, height: 0.2, depth: 0.4, bottomScale: 0.4 },
        { position: { x: -0.24, y: 2.02, z: -1.0 + index * 0.5 } },
      ),
    )
  }
  return finish(parts, 'wagon-tilt')
}

export function buildWagonCargo(gilded: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const barrel = (x: number, z: number, height: number): THREE.BufferGeometry =>
    transformed(
      latheProfile(
        [
          { x: 0.001, y: -height / 2 },
          { x: 0.3, y: -height / 2 },
          { x: 0.36, y: -height * 0.2 },
          { x: 0.36, y: height * 0.2 },
          { x: 0.3, y: height / 2 },
          { x: 0.001, y: height / 2 },
        ],
        { segments: 9, name: 'barrel' },
      ),
      { position: { x, y: 1.78 + height / 2, z } },
    )
  parts.push(barrel(-1.5, -0.6, 0.86), barrel(-1.5, 0.6, 0.86), barrel(-0.7, 0, 0.72))
  for (const [x, z, y, size] of [
    [0.6, -0.55, 0, 0.72],
    [0.55, 0.6, 0, 0.62],
    [0.62, -0.2, 0.72, 0.5],
  ] as const) {
    parts.push(
      block(
        { width: size * 1.4, height: size, depth: size * 1.2, bevel: 0.05 },
        { position: { x, y: 1.78 + y + size / 2, z }, rotation: { x: 0, y: x * 0.3, z: 0 } },
      ),
    )
  }
  // Sacks: lumpy, so the load does not read as a stack of dice.
  for (const [x, z] of [
    [1.35, -0.4],
    [1.3, 0.5],
  ] as const) {
    parts.push(
      transformed(
        loft({
          profile: polygonProfile(0.34, 7),
          sections: [
            { y: -0.3, scaleX: 0.66 },
            { y: -0.1, scaleX: 1.04 },
            { y: 0.16, scaleX: 0.92 },
            { y: 0.32, scaleX: 0.4 },
          ],
          name: 'sack',
        }),
        { position: { x, y: 2.1, z } },
      ),
    )
  }
  // Lashings across the whole load.
  for (const x of [-1.5, 0.6]) {
    parts.push(
      block(
        { width: 0.07, height: 0.07, depth: 2.7 },
        { position: { x, y: 2.6, z: 0 } },
      ),
    )
  }
  if (gilded) {
    // A strongbox, because a gilded caravan needs one thing worth stealing.
    parts.push(
      block(
        { width: 0.9, height: 0.5, depth: 0.7, bevel: 0.05 },
        { position: { x: -0.05, y: 2.66, z: 0 } },
      ),
      block(
        { width: 0.96, height: 0.12, depth: 0.16, bevel: 0.03 },
        { position: { x: -0.05, y: 2.92, z: 0 } },
      ),
    )
  }
  return finish(parts, `wagon-cargo:${gilded ? 'gilded' : 'plain'}`).translate(0, -2.45, 0)
}

/** A draft ox: heavy at the shoulder, head carried low. Origin between its feet. */
export function buildOxBody(articulated = false): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    bodyAlongZ(
      rectProfile(0.86, 0.92, 0.18),
      [
        { y: -1.0, scaleX: 0.66, scaleZ: 0.66 },
        { y: -0.6, scaleX: 0.96, scaleZ: 0.92 },
        { y: -0.1, scaleX: 1, scaleZ: 0.98 },
        { y: 0.44, scaleX: 1.04, scaleZ: 1.06 },
        { y: 0.78, scaleX: 0.9, scaleZ: 0.96 },
        { y: 0.98, scaleX: 0.6, scaleZ: 0.66 },
      ],
      'ox-torso',
    ).translate(0, 1.44, 0),
    // Withers hump, the mark of a draft animal.
    block(
      { width: 0.6, height: 0.32, depth: 0.7, topScale: 0.7, bevel: 0.1 },
      { position: { x: 0, y: 1.82, z: 0.42 } },
    ),
    // Neck, dropping forward and down into the yoke.
    block(
      { width: 0.52, height: 0.6, depth: 0.5, topScale: 0.82, bevel: 0.08 },
      { position: { x: 0, y: 1.6, z: 0.94 }, rotation: { x: 1.05, y: 0, z: 0 } },
    ),
    // Dewlap.
    block(
      { width: 0.24, height: 0.4, depth: 0.34, topScale: 0.6, bevel: 0.05 },
      { position: { x: 0, y: 1.24, z: 1.02 }, rotation: { x: 0.4, y: 0, z: 0 } },
    ),
    block(
      { width: 0.12, height: 0.5, depth: 0.12, bottomScale: 0.4, bevel: 0.03 },
      { position: { x: 0, y: 1.5, z: -1.06 }, rotation: { x: -0.35, y: 0, z: 0 } },
    ),
  ]
  for (const [x, z] of [
    [-0.34, 0.6],
    [0.34, 0.6],
    [-0.34, -0.6],
    [0.34, -0.6],
  ] as const) {
    if (articulated) continue
    parts.push(
      loft({
        profile: rectProfile(0.24, 0.26, 0.05),
        sections: [
          { y: 0.1, scaleX: 1.3, scaleZ: 1.3 },
          { y: -0.6, scaleX: 0.9, scaleZ: 0.92 },
          { y: -1.1, scaleX: 0.8, scaleZ: 0.84 },
        ],
        name: 'ox-leg',
      }).translate(x, 1.2, z),
      block(
        { width: 0.28, height: 0.14, depth: 0.32, bevel: 0.03 },
        { position: { x, y: 0.14, z } },
      ),
    )
  }
  return finish(parts, 'ox-body')
}

export function buildOxHead(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    bodyAlongZ(
      rectProfile(0.34, 0.38, 0.09),
      [
        { y: -0.28, scaleX: 1, scaleZ: 1 },
        { y: 0.04, scaleX: 0.92, scaleZ: 0.94 },
        { y: 0.34, scaleX: 0.6, scaleZ: 0.66 },
        { y: 0.62, scaleX: 0.52, scaleZ: 0.56 },
      ],
      'ox-skull',
    ),
    // A long blunt muzzle, so the head reads as a head and not as a disc.
    block(
      { width: 0.22, height: 0.2, depth: 0.26, topScale: 0.9, bevel: 0.05 },
      { position: { x: 0, y: -0.05, z: 0.72 } },
    ),
    ...mirroredPairX(() =>
      transformed(
        tubeAlongPoints(
          [
            { x: 0, y: 0, z: 0 },
            { x: 0.14, y: 0.08, z: -0.02 },
            { x: 0.26, y: 0.17, z: -0.08 },
            { x: 0.33, y: 0.29, z: -0.06 },
          ],
          {
            radius: (t) => 0.06 * (1 - t) + 0.012,
            radialSegments: 5,
            tubularSegments: 8,
            capStart: true,
            name: 'ox-horn',
          },
        ),
        { position: { x: 0.13, y: 0.16, z: -0.06 } },
      ),
    ),
    ...mirroredPairX(() =>
      block(
        { width: 0.07, height: 0.17, depth: 0.12, topScale: 0.6, bevel: 0.03 },
        { position: { x: 0.2, y: 0.03, z: -0.1 }, rotation: { x: 0, y: 0, z: 0.7 } },
      ),
    ),
  ]
  return finish(parts, 'ox-head')
}

/** Yoke, traces and collar bars linking the team to the draw pole. */
export function buildHarness(): THREE.BufferGeometry {
  const yokeX = 5.62
  const parts: THREE.BufferGeometry[] = [
    block(
      { width: 0.22, height: 2.5, depth: 0.22, bevel: 0.04 },
      { position: { x: yokeX, y: 2.16, z: 0 }, rotation: { x: Math.PI / 2, y: 0, z: 0 } },
    ),
  ]
  for (const side of [-1, 1]) {
    parts.push(
      // Bows under the neck.
      transformed(
        tubeAlongPoints(
          [
            { x: 0, y: 0, z: -0.34 },
            { x: 0, y: -0.42, z: -0.3 },
            { x: 0, y: -0.56, z: 0 },
            { x: 0, y: -0.42, z: 0.3 },
            { x: 0, y: 0, z: 0.34 },
          ],
          { radius: 0.055, radialSegments: 5, tubularSegments: 10, name: 'yoke-bow' },
        ),
        { position: { x: yokeX, y: 2.16, z: side * WAGON_RIG.oxZ } },
      ),
      // Traces running back to the pole.
      block(
        { width: 2.6, height: 0.07, depth: 0.07 },
        { position: { x: 4.4, y: 1.9, z: side * 0.62 }, rotation: { x: 0, y: side * 0.14, z: 0.14 } },
      ),
    )
  }
  return finish(parts, 'wagon-harness')
}

/** Where the wagon's parts sit, shared with the engine so nothing drifts. */
export const WAGON_RIG = {
  rearWheelRadius: 1.02,
  frontWheelRadius: 0.78,
  rearAxleX: -1.62,
  frontAxleX: 1.66,
  wheelZ: 1.42,
  axleWidth: 3.1,
  oxZ: 0.78,
  oxX: 4.72,
  oxHeadY: 1.74,
  oxHeadZ: 1.24,
} as const

// Enhanced anatomy uses the same joint vocabulary, not the legacy head's bounding box.
export type CharacterVisualLevel = 'hero' | 'near' | 'mid' | 'far'
export type CharacterPhysicalSurface = 'skin' | 'hair' | 'cloth' | 'leather' | 'bone' | 'metal' | 'dark'

export const CHARACTER_ART_REVISION = 'character-field-dress-4'
export const CHARACTER_PHYSICAL_PALETTE = {
  skin: [0xd6a582, 0xb98161, 0x956749, 0x684a39],
  hair: [0x594536, 0x997747, 0x302b29, 0x655b52],
  cloth: { elf: [0x288361, 0x43724b, 0x539870], guard: [0x285fb0, 0x3e79ae, 0x315f91], villain: [0xb13c5c, 0x943356, 0xb65469] },
  leather: 0x79503b,
  bone: 0xc3b59a,
  metal: 0x8b969e,
  dark: 0x282c2d,
} as const

export function illustratedCharacterPlan(plan: CharacterPlan): CharacterPlan {
  const p = plan.proportions
  const heavy = plan.kit === 'heavy' || plan.kit === 'elite'
  const chestWidth = p.chestWidth * (heavy ? 0.87 : 0.8)
  return {
    ...plan,
    proportions: {
      ...p,
      headY: p.shoulderY + (heavy ? .32 : .335),
      headScale: heavy ? 0.9 : plan.faction === 'elf' ? 0.78 : plan.faction === 'guard' ? 0.82 : 0.85,
      chestWidth,
      chestDepth: p.chestDepth * 0.82,
      shoulderX: chestWidth * 0.55,
      hipX: p.hipX * .68,
      waistScale: heavy ? 0.87 : 0.76,
      armSplay: Math.min(p.armSplay, 0.1),
      lean: plan.faction === 'villain' ? Math.min(p.lean, 0.1) : p.lean,
    },
  }
}

/** A continuous skull surface: mandible, cheek, orbital recess and cranial vault. */
export function buildIllustratedHead(faction: CharacterFaction, level: CharacterVisualLevel): THREE.BufferGeometry {
  const sides = level === 'hero' ? 24 : level === 'near' ? 16 : level === 'mid' ? 8 : 6
  const wide = faction === 'guard' ? 1.04 : faction === 'villain' ? 1.07 : 0.94
  // [height, half width, face depth, occipital depth]. The eye line is below the vault.
  const allRings = [
    [-0.24, 0.051, 0.119, 0.038],
    [-0.205, 0.089, 0.146, 0.069],
    [-0.15, 0.137, 0.147, 0.125],
    [-0.075, 0.151, 0.16, 0.166],
    [0, 0.178, 0.166, 0.188],
    [0.06, 0.176, 0.145, 0.202],
    [0.11, 0.186, 0.177, 0.197],
    [0.18, 0.175, 0.172, 0.186],
    [0.235, 0.145, 0.14, 0.155],
    [0.275, 0.086, 0.078, 0.095],
    [0.29, 0.015, 0.014, 0.02],
  ] as const
  const rings = level === 'hero' || level === 'near' ? allRings
    : allRings.filter((_, i) => ![3, 7, 9].includes(i))
  const positions: number[] = []
  const indices: number[] = []
  for (const [y, width, front, back] of rings) {
    for (let segment = 0; segment < sides; segment++) {
      const a = segment * Math.PI * 2 / sides
      const s = Math.sin(a)
      const c = Math.cos(a)
      // Flatten the central face, keeping temples round. A sphere cannot form these planes.
      const facialPlane = c > 0 ? Math.pow(c, 0.56) : c
      const cheek = c > 0 && y === 0 ? Math.abs(s) * c * .026 : 0
      positions.push(s * width * wide, y, facialPlane * (c > 0 ? front : back) + cheek)
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let s = 0; s < sides; s++) {
      const a = ring * sides + s
      const b = ring * sides + (s + 1) % sides
      indices.push(a, b, b + sides, a, b + sides, a + sides)
    }
  }
  const bottom = positions.length / 3
  positions.push(0, rings[0][0], 0, 0, rings[rings.length - 1][0], 0)
  for (let s = 0; s < sides; s++) {
    indices.push(bottom, (s + 1) % sides, s)
    const top = (rings.length - 1) * sides
    indices.push(bottom + 1, top + s, top + (s + 1) % sides)
  }
  const skull = new THREE.BufferGeometry()
  skull.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  skull.setIndex(indices)
  skull.computeVertexNormals()
  const nose = loft({
    profile: polygonProfile(.034, 8),
    sections: [
      { y: -.052, scaleX: .63, scaleZ: .8, offsetZ: .171 },
      { y: -.024, scaleX: .98, scaleZ: 1.34, offsetZ: .19 },
      { y: .046, scaleX: .54, scaleZ: .93, offsetZ: .171 },
      { y: .112, scaleX: .68, scaleZ: .46, offsetZ: .157 },
    ],
    name: 'nasal-bridge',
  })
  const parts = [skull, nose,
    loft({
      profile: polygonProfile(0.098, level === 'hero' || level === 'near' ? 10 : 6),
      sections: [{ y: -.396, scaleX: 1.3, scaleZ: 1.22, offsetZ: -.037 }, { y: -.12, scaleX: .96, scaleZ: 1, offsetZ: -.027 }],
      name: 'neck',
    }),
  ]
  for (const side of [-1, 1]) {
    const ear = plate(
      [
        { x: -.013, y: -.075 }, { x: .038, y: -.055 },
        { x: faction === 'elf' ? .174 : .057, y: faction === 'elf' ? .125 : .047 },
        { x: .021, y: .068 }, { x: -.012, y: .026 },
      ], .035, { position: { x: .164 * wide, y: .014, z: -.018 }, rotation: { x: -.23, y: .29, z: 0 } },
      level === 'hero' || level === 'near' ? 0.004 : 0,
    )
    parts.push(side < 0 ? mirrorX(ear) : ear)
  }
  return finish(parts, `illustrated-head:${faction}:${level}`)
}

/** Low facial marks retain their front polygons, not subpixel box/extrusion walls. */
function facialFront(geometry: THREE.BufferGeometry, frontOnly: boolean): THREE.BufferGeometry {
  if (!frontOnly) return geometry
  const normals = geometry.getAttribute('normal')
  const index = geometry.getIndex()
  const count = index?.count ?? normals.count
  const indices: number[] = []
  for (let i = 0; i < count; i += 3) {
    const a = index ? index.getX(i) : i
    const b = index ? index.getX(i + 1) : i + 1
    const c = index ? index.getX(i + 2) : i + 2
    if (normals.getZ(a) > 0.9 && normals.getZ(b) > 0.9 && normals.getZ(c) > 0.9) indices.push(a, b, c)
  }
  if (!indices.length) {
    geometry.dispose()
    throw new Error('A facial mark has no front surface')
  }
  // Leave original backing attributes intact; their bytes are still owned and billed.
  geometry.setIndex(indices)
  return geometry
}

export function buildIllustratedFace(level: CharacterVisualLevel, frontOnly = false): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const coarse = level === 'mid' || level === 'far'
  for (const side of [-1, 1]) {
    parts.push(plate([
      { x: -.044, y: .002 }, { x: -.025, y: -.011 }, { x: 0, y: -.015 }, { x: .025, y: -.011 },
      { x: .044, y: .002 }, { x: .021, y: .016 }, { x: 0, y: .021 }, { x: -.021, y: .016 },
    ].filter((_, i) => !coarse || i % 2 === 0), .008,
    { position: { x: side * .08, y: .05, z: .156 }, rotation: { x: 0, y: side * .21, z: side * .09 } }, 0))
    if (level === 'hero' || level === 'near') {
      parts.push(plate([
        { x: side * -.049, y: -.005 }, { x: side * -.007, y: .001 },
        { x: side * .052, y: -.003 }, { x: side * .017, y: .012 }, { x: side * -.041, y: .009 },
      ], .011, { position: { x: side * .081, y: .092, z: .166 }, rotation: { x: 0, y: side * .21, z: side * .15 } }, 0))
      parts.push(block({ width: 0.016, height: 0.009, depth: 0.009 },
        { position: { x: side * .022, y: -.039, z: .203 } }))
    }
  }
  parts.push(coarse ? block({ width: .084, height: .009, depth: .015 },
    { position: { x: 0, y: -.107, z: .155 } }) : plate([
      { x: -.048, y: -.002 }, { x: .008, y: -.008 }, { x: .048, y: 0 }, { x: -.014, y: .004 },
    ], .011, { position: { x: 0, y: -.106, z: .155 } }, 0))
  return facialFront(finish(parts, `illustrated-face:${level}`), frontOnly)
}

export function buildIllustratedEyes(
  iris: boolean, level: CharacterVisualLevel = 'near', frontOnly = false,
): THREE.BufferGeometry {
  return facialFront(finish(mirroredPair((side) => {
    if (!iris) return plate([
      { x: -.037, y: 0 }, { x: -.013, y: -.01 }, { x: .015, y: -.01 },
      { x: .037, y: .002 }, { x: .012, y: .012 }, { x: -.014, y: .011 },
    ], .005, { position: { x: side * .08, y: .05, z: .163 }, rotation: { x: 0, y: side * .21, z: side * .09 } }, 0)
    const position = { x: side * .078, y: .052, z: .17 }
    if (level === 'mid' || level === 'far') return block({ width: .019, height: .024, depth: .005 }, { position })
    return plate(polygonProfile(.012, 6), .005, { position, scale: { x: .91, y: 1.12, z: 1 } }, 0)
  }),
  iris ? 'iris' : 'sclera'), frontOnly)
}

/** Thick open-front cloth; no closed lathe wall between the eyes and the camera. */
function openHeadCover(ragged: boolean, level: CharacterVisualLevel): THREE.BufferGeometry {
  const segments = level === 'far' ? 8 : 14
  const ringData = [
    [-0.30, 0.23, 0.205], [-0.15, 0.24, 0.22], [0.055, 0.235, 0.232],
    [0.22, 0.211, 0.214], [0.33, 0.14, 0.156], [0.37, 0.032, 0.046],
  ] as const
  const positions: number[] = []
  const indices: number[] = []
  const count = ringData.length * (segments + 1)
  for (const thickness of [0, -0.022]) {
    for (const [y, rx, rz] of ringData) {
      const gap = .85 - .81 * THREE.MathUtils.smoothstep(y, .09, .37)
      for (let s = 0; s <= segments; s++) {
        const angle = gap + (Math.PI * 2 - gap * 2) * s / segments
        positions.push(
          Math.sin(angle) * (rx + thickness),
          y + (ragged && y === -0.30 ? Math.cos(s * 2.2) * 0.027 : 0),
          Math.cos(angle) * (rz + thickness) - 0.015,
        )
      }
    }
  }
  const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d)
  for (let r = 0; r < ringData.length - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * (segments + 1) + s
      const b = a + 1
      const d = a + segments + 1
      quad(a, b, d + 1, d)
      quad(a + count, d + count, d + count + 1, b + count)
    }
    const a = r * (segments + 1)
    const b = a + segments + 1
    quad(a, b, b + count, a + count)
    quad(a + segments, a + segments + count, b + segments + count, b + segments)
  }
  for (let s = 0; s < segments; s++) {
    quad(s, s + count, s + count + 1, s + 1)
    const a = (ringData.length - 1) * (segments + 1) + s
    quad(a, a + 1, a + count + 1, a + count)
  }
  const shell = new THREE.BufferGeometry()
  shell.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  shell.setIndex(indices)
  shell.computeVertexNormals()
  return finish([shell], ragged ? 'ragged-open-hood' : 'open-hood')
}

export function buildIllustratedHeadgear(
  kind: HeadgearKind, level: CharacterVisualLevel, compact = false,
): THREE.BufferGeometry {
  if (kind === 'hood' || kind === 'ragHood') return openHeadCover(kind === 'ragHood', compact ? 'far' : level)
  if (kind === 'kettle' && (level === 'mid' || level === 'far')) {
    const segments = level === 'mid' && !compact ? 8 : 6
    return finish([
      transformed(helmDome(0.228, 0.273, segments), { position: { x: 0, y: 0.1892, z: -0.006 } }),
      transformed(latheProfile([
        { x: 0.171, y: -0.0186 }, { x: 0.2964, y: -0.0558 },
        { x: 0.2964, y: -0.0186 }, { x: 0.171, y: 0.031 },
      ], { segments }), { position: { x: 0, y: 0.1396, z: -0.006 }, scale: { x: 1, y: 1, z: 0.59 / 0.57 } }),
    ], 'coarse-fitted-kettle')
  }
  if (kind === 'hornedHelm') {
    return finish([
      transformed(helmDome(0.229, 0.27, 10), { position: { x: 0, y: 0.229, z: -0.006 } }),
      block({ width: 0.365, height: 0.046, depth: 0.044, bevel: 0.011 },
        { position: { x: 0, y: 0.136, z: 0.173 } }),
    ], 'fitted-iron-helm')
  }
  if (kind === 'boneMask') {
    // Brow, temples and nasal bridge leave both eyes and lower face physically open.
    return finish([
      block({ width: 0.38, height: 0.043, depth: 0.044, bevel: 0.012 },
        { position: { x: 0, y: 0.13, z: 0.184 } }),
      block({ width: 0.037, height: 0.15, depth: 0.05, bevel: 0.009 },
        { position: { x: 0, y: 0.06, z: 0.214 } }),
      ...mirroredPairX(() => plate([
        { x: 0, y: 0.13 }, { x: 0.05, y: 0.1 }, { x: 0.045, y: -0.09 }, { x: 0, y: -0.03 },
      ], 0.026, { position: { x: 0.161, y: 0, z: 0.126 }, rotation: { x: 0, y: -0.3, z: 0 } }, 0.004)),
    ], 'open-bone-mask')
  }
  if (kind === 'greathelm') {
    return finish([
      transformed(helmDome(0.221, 0.3, 10), { position: { x: 0, y: 0.255, z: -0.01 } }),
      ...mirroredPairX(() => block({ width: 0.055, height: 0.28, depth: 0.32, bevel: 0.014 },
        { position: { x: 0.197, y: 0.035, z: -0.01 } })),
      block({ width: 0.37, height: 0.09, depth: 0.05, bevel: 0.01 },
        { position: { x: 0, y: -0.08, z: 0.183 } }),
      block({ width: 0.033, height: 0.22, depth: 0.039, bevel: 0.005 },
        { position: { x: 0, y: 0.062, z: 0.205 } }),
    ], 'fitted-open-greathelm')
  }
  // Keep the recognizable guard brim, nasal bar and officer crest, fitted to the new skull.
  return transformed(buildHeadgear(kind, compact), {
    scale: { x: 0.57, y: 0.62, z: 0.59 }, position: { x: 0, y: kind === 'cap' ? .155 : .09, z: -.006 },
  })
}

export function buildIllustratedHair(kind: HairKind, headgear: HeadgearKind = 'none'): THREE.BufferGeometry {
  const hood = headgear === 'hood' || headgear === 'ragHood'
  const covered = hood || !['none', 'strap', 'circlet', 'crown', 'boneMask'].includes(headgear)
  const long = kind === 'long'
  const sections: LoftSection[] = [
    { y: long ? -.355 : -.156, scaleX: long ? .151 : .116, scaleZ: .052, offsetZ: hood ? -.123 : -.148 },
    { y: -.032, scaleX: .174, scaleZ: .135, offsetZ: -.076 },
    { y: .119, scaleX: .202, scaleZ: .17, offsetZ: -.043 },
  ]
  if (!covered || hood) sections.push({ y: .222, scaleX: .181, scaleZ: .198, offsetZ: -.005 })
  sections.push({ y: covered && !hood ? .18 : .316, scaleX: .089, scaleZ: .081, offsetZ: -.031 })
  const parts = [loft({ profile: polygonProfile(1, 8), sections, smooth: true })]
  if (!covered && kind === 'topknot') {
    parts.push(loft({ profile: polygonProfile(.074, 6), sections: [
      { y: .265, scaleX: .61, offsetZ: -.072 }, { y: .35, offsetZ: -.103 },
      { y: .422, scaleX: .43, offsetZ: -.137 },
    ] }))
  }
  if (!covered && (long || kind === 'ragged')) {
    for (const side of [-1, 1]) parts.push(tubeAlongPoints([
      { x: side * .11, y: .245, z: .088 }, { x: side * .18, y: .12, z: .061 },
      { x: side * .164, y: long ? -.24 : -.081, z: .057 },
    ], { radius: (t) => .042 * (1 - .88 * t), radialSegments: 4, tubularSegments: 3, capEnd: true }))
  }
  return finish(parts, `fitted-hair:${kind}`)
}

export function buildIllustratedHorns(): THREE.BufferGeometry {
  return finish(mirroredPairX(() => tubeAlongPoints([
    { x: 0.17, y: 0.2, z: -0.015 },
    { x: 0.239, y: 0.249, z: -0.035 },
    { x: 0.287, y: 0.33, z: -0.07 },
    { x: 0.3, y: 0.409, z: -0.079 },
  ], { radius: (t) => 0.049 * (1 - t) + 0.007, radialSegments: 6, tubularSegments: 7, capStart: true, capEnd: true })),
  'fitted-bone-horns')
}

export function buildIllustratedTorso(plan: CharacterPlan, level: CharacterVisualLevel = 'near'): THREE.BufferGeometry {
  const p = plan.proportions
  const height = p.shoulderY - p.hipY
  const coarse = level === 'mid' || level === 'far'
  const sections: LoftSection[] = [
    { y: -0.53, scaleX: 0.78, scaleZ: 0.86 },
    { y: -0.36, scaleX: p.waistScale, scaleZ: 0.8 },
    { y: -0.1, scaleX: 0.9, scaleZ: 0.94 },
    { y: 0.16, scaleX: 1, scaleZ: 1 },
    { y: height - (p.torsoY - p.hipY) - 0.03, scaleX: 0.86, scaleZ: 0.83 },
    { y: height - (p.torsoY - p.hipY) + 0.06, scaleX: 0.28, scaleZ: 0.35 },
  ]
  const skirt = coarse && plan.faction === 'guard' && plan.armour !== 'none'
    ? [-1, 0, 1].map((side) => block({
      width: p.chestWidth * (side === 0 ? 0.44 : 0.34), height: 0.34,
      depth: p.chestDepth * (side === 0 ? 0.5 : 0.72), bottomScale: 0.86,
    }, { position: { x: side * p.chestWidth * 0.36, y: -0.84, z: side === 0 ? p.chestDepth * 0.34 : 0 },
      rotation: { x: 0, y: 0, z: -side * 0.1 } }))
    : torsoSkirt(plan)
  return finish([loft({
    profile: rectProfile(p.chestWidth, p.chestDepth, 0.12),
    sections: coarse ? sections.filter((_, index) => index !== 2) : sections,
    name: 'fitted-ribcage',
  }), ...skirt], 'illustrated-torso')
}

export function buildIllustratedChestArmor(plan: CharacterPlan, level: CharacterVisualLevel = 'near'): THREE.BufferGeometry {
  if ((level === 'mid' || level === 'far') && plan.faction === 'guard' && plan.armour !== 'none') {
    return finish([
      wedge(0.14, 0.62, 0.16, { position: { x: 0, y: 0.22, z: plan.proportions.chestDepth * 0.5 },
        rotation: { x: Math.PI / 2, y: 0, z: 0 } }),
      ...[-0.06, -0.26, -0.46].map((y) => block({
        width: plan.proportions.chestWidth * 0.92, height: 0.06, depth: plan.proportions.chestDepth * 0.94, topScale: 1.04,
      }, { position: { x: 0, y, z: 0 } })),
    ], 'coarse-banded-cuirass')
  }
  return finish([...torsoChestPiece(plan)], 'illustrated-chest-layer')
}

export function buildIllustratedTrim(trim: TrimKind, level: CharacterVisualLevel): THREE.BufferGeometry {
  if ((level === 'mid' || level === 'far') && (trim === 'belt' || trim === 'beltPouch')) {
    const parts = [
      block({ width: 0.96, height: 0.13, depth: 0.66 }, { position: { x: 0, y: -0.33, z: 0 } }),
      block({ width: 0.17, height: 0.17, depth: 0.09 }, { position: { x: 0, y: -0.33, z: 0.34 } }),
    ]
    if (trim === 'beltPouch') for (const side of [-1, 1]) parts.push(block({
      width: 0.18, height: 0.22, depth: 0.13, bottomScale: 0.86,
    }, { position: { x: side * 0.35, y: -0.45, z: 0.25 } }))
    return finish(parts, 'coarse-belt-pouches')
  }
  return buildTorsoTrim(trim)
}

export function buildIllustratedArm(length: number, forearm: boolean, compact = false): THREE.BufferGeometry {
  return finish([block({
    width: forearm ? 0.21 : 0.24, height: length + 0.05, depth: forearm ? 0.218 : 0.254,
    topScale: 1, bottomScale: forearm ? 0.66 : 0.82, bevel: compact ? 0 : 0.036,
  }, { position: { x: 0, y: -length * 0.5 + 0.025, z: 0 } })], 'coarse-arm')
}

export function buildIllustratedShoulder(plan: CharacterPlan, side: number, compact = false): THREE.BufferGeometry {
  const width = plan.kit === 'heavy' || plan.kit === 'elite' ? 0.36 : 0.29
  if (plan.faction === 'elf') {
    return finish([plate([
      { x: -0.12, y: -0.15 }, { x: 0.12, y: -0.17 }, { x: 0.16, y: 0.07 }, { x: 0, y: 0.13 }, { x: -0.15, y: 0.07 },
    ], 0.28, { position: { x: 0, y: 0.015, z: -0.04 } }, 0.012)], 'leaf-shoulder')
  }
  const cap = block({ width, height: 0.18, depth: 0.34, topScale: 0.76, bevel: compact ? 0 : 0.047 },
    { position: { x: side * 0.016, y: 0.015, z: 0 } })
  if (plan.faction === 'villain' && side > 0) {
    return finish([cap, spike(0.04, 0.16, { position: { x: 0.075, y: 0.09, z: -0.04 }, rotation: { x: -0.3, y: 0, z: -0.4 } })], 'scavenged-shoulder')
  }
  return finish([cap], 'fitted-shoulder')
}

/** Palm and curled fingers surround a +Y handle rather than intersecting its centre. */
export function buildIllustratedHand(
  side: number, level: CharacterVisualLevel = 'near', compact = false,
): THREE.BufferGeometry {
  const coarse = level === 'mid' || level === 'far'
  const parts = [
    block({ width: 0.125, height: 0.15, depth: 0.06, bevel: compact && coarse ? 0 : 0.022 },
      { position: { x: 0, y: -0.04, z: -0.052 } }),
    block({ width: 0.045, height: 0.11, depth: 0.09, bevel: compact && coarse ? 0 : 0.014 },
      { position: { x: side * 0.069, y: -0.016, z: -0.006 }, rotation: { x: 0, y: side * 0.24, z: side * 0.24 } }),
  ]
  const fingers = coarse || compact ? 1 : 4
  for (let finger = 0; finger < fingers; finger++) {
    const outline = [
      { x: -0.068, y: -0.052 }, { x: -0.075, y: 0.01 }, { x: -0.055, y: 0.045 },
      { x: -0.02, y: 0.06 }, { x: 0.04, y: 0.043 }, { x: 0.045, y: 0.019 },
      { x: 0.023, y: 0.014 }, { x: -0.021, y: 0.034 }, { x: -0.043, y: 0.018 },
      { x: -0.045, y: -0.052 },
    ]
    const curl = plate(compact ? outline.filter((_, i) => i !== 2 && i !== 8 && (!coarse || (i !== 4 && i !== 6)))
      : outline, fingers === 1 ? 0.105 : 0.026, {
      position: { x: 0, y: fingers === 1 ? -0.04 : 0.011 - finger * 0.033, z: 0 },
      rotation: { x: Math.PI / 2, y: 0, z: 0 },
    }, 0)
    parts.push(side < 0 ? mirrorX(curl) : curl)
  }
  return finish(parts, `gripping-hand:${side}`)
}

/** Keep joint bulges and extremities; spend fewer rings on almost straight limb spans. */
export function buildIllustratedCompactLimb(
  length: number, kind: 'upperArm' | 'forearm' | 'thigh' | 'shin', coarse: boolean,
): THREE.BufferGeometry {
  const width = kind === 'upperArm' ? 0.24 : kind === 'forearm' ? 0.21 : kind === 'thigh' ? 0.3 : 0.2
  const depth = width * (kind === 'upperArm' ? 1.06 : kind === 'forearm' ? 1.04 : kind === 'thigh' ? 1.1 : 1.175)
  const bevel = kind === 'forearm' ? 0.05 : kind === 'shin' ? 0.044 : 0.06
  const x = width * 0.5, z = depth * 0.5
  const profile = coarse ? [
    { x: -x + bevel, y: -z }, { x: x - bevel, y: -z }, { x, y: 0 },
    { x: x - bevel, y: z }, { x: -x + bevel, y: z }, { x: -x, y: 0 },
  ] : rectProfile(width, depth, bevel)
  const sections: LoftSection[] = kind === 'upperArm' ? [
    { y: 0.1, scaleX: 0.78, scaleZ: 0.8 },
    { y: 0.04, scaleX: 1.06, scaleZ: 1.06 },
    { y: -length, scaleX: 0.82, scaleZ: 0.86 },
  ] : kind === 'forearm' ? [
    { y: 0.06, scaleX: 0.9, scaleZ: 0.94 },
    { y: -0.02, scaleX: 1.04, scaleZ: 1.02 },
    { y: -length, scaleX: 0.66, scaleZ: 0.7 },
  ] : kind === 'thigh' ? [
    { y: 0.1, scaleX: 0.9, scaleZ: 0.92 },
    { y: 0, scaleX: 1.04, scaleZ: 1.04 },
    { y: -length, scaleX: 0.82, scaleZ: 0.86 },
  ] : [
    { y: -length + 0.1, scaleX: 0.63, scaleZ: 0.67 },
    { y: -length * 0.24, scaleX: 1, scaleZ: 1, offsetZ: -0.023 },
    { y: 0.055, scaleX: 0.9, scaleZ: 0.93 },
  ]
  return finish([loft({ profile, sections })], `compact-${kind}`)
}

export function buildIllustratedShin(length: number): THREE.BufferGeometry {
  return finish([loft({
    profile: rectProfile(0.2, 0.235, 0.044),
    sections: [
      { y: -length + 0.1, scaleX: 0.63, scaleZ: 0.67 },
      { y: -length * 0.62, scaleX: 0.79, scaleZ: 0.88 },
      { y: -length * 0.24, scaleX: 1, scaleZ: 1, offsetZ: -0.023 },
      { y: 0.055, scaleX: 0.9, scaleZ: 0.93 },
    ], name: 'fitted-shin',
  })], 'illustrated-shin')
}

/** Foot origin is the sole contact, so terrain correction never guesses its height. */
export function buildIllustratedBoot(compact = false): THREE.BufferGeometry {
  if (compact) {
    // One closed outside skin instead of three mutually intersecting capped blocks.
    // Each side-profile point carries its width; the ankle is not as wide as the sole.
    const contour = [
      [-0.115, 0, 0.0915], [0.254, 0, 0.1025], [0.265, 0.028, 0.0915],
      [0.255, 0.106, 0.073], [0.076, 0.106, 0.0875],
      [0.0634, 0.243, 0.07525], [-0.0914, 0.243, 0.07525],
      [-0.104, 0.106, 0.0875],
    ] as const
    const points = contour.map(([z, y]) => new THREE.Vector2(z, y))
    const caps = THREE.ShapeUtils.triangulateShape(points, [])
    const positions: number[] = []
    const indices: number[] = []
    for (const side of [-1, 1]) for (const [z, y, width] of contour) positions.push(side * width, y, z)
    const n = contour.length
    for (const [a, b, c] of caps) indices.push(a, b, c, a + n, c + n, b + n)
    for (let a = 0; a < n; a++) {
      const b = (a + 1) % n
      indices.push(a, a + n, b + n, a, b + n, b)
    }
    const indexed = new THREE.BufferGeometry()
    indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    indexed.setIndex(indices)
    const geometry = indexed.toNonIndexed()
    indexed.dispose()
    geometry.computeVertexNormals()
    return finish([geometry], 'compact-boot')
  }
  return finish([
    block({ width: 0.19, height: 0.1, depth: 0.36, topScale: 0.91, bevel: 0.032 },
      { position: { x: 0, y: 0.056, z: 0.075 } }),
    block({ width: 0.175, height: 0.19, depth: 0.18, topScale: 0.86, bevel: 0.028 },
      { position: { x: 0, y: 0.148, z: -0.014 } }),
    block({ width: 0.205, height: 0.028, depth: 0.38, bevel: 0.011 },
      { position: { x: 0, y: 0.014, z: 0.075 } }),
  ], 'illustrated-boot')
}

export function buildCreatureLimbSegment(
  kind: BeastKind | 'deer' | 'ox', length: number, upper: boolean,
): THREE.BufferGeometry {
  const width = kind === 'deer' ? 0.12 : kind === 'wolf' ? 0.16 : kind === 'boar' ? 0.2
    : kind === 'bear' ? 0.3 : kind === 'ox' ? 0.23 : 0.32
  return finish([loft({
    profile: rectProfile(width * (upper ? 1 : 0.7), width * (upper ? 1.12 : 0.8), width * 0.2),
    sections: [
      { y: -length, scaleX: upper ? 0.72 : 0.68, scaleZ: 0.76 },
      { y: -length * 0.58, scaleX: upper ? 1.02 : 0.77, scaleZ: upper ? 1.12 : 0.8, offsetZ: upper ? -width * 0.12 : 0 },
      { y: 0.035, scaleX: upper ? 1.26 : 1, scaleZ: upper ? 1.2 : 1 },
    ], name: `${kind}-${upper ? 'upper' : 'lower'}-limb`,
  })], `${kind}-limb-segment`)
}

export function buildCreatureFoot(kind: BeastKind | 'deer' | 'ox'): THREE.BufferGeometry {
  const hoof = kind === 'boar' || kind === 'deer' || kind === 'ox'
  const width = kind === 'deer' ? 0.11 : kind === 'wolf' ? 0.21 : kind === 'boar' ? 0.22 : kind === 'ox' ? 0.27 : 0.4
  const parts: THREE.BufferGeometry[] = []
  if (hoof) {
    for (const side of [-1, 1]) parts.push(block({
      width: width * 0.46, height: width * 0.53, depth: width * 1.27, bevel: width * 0.1, topScale: 0.77,
    }, { position: { x: side * width * 0.25, y: width * 0.28, z: width * 0.12 } }))
  } else {
    parts.push(block({ width, height: width * 0.42, depth: width * 1.32, topScale: 0.76, bevel: width * 0.17 },
      { position: { x: 0, y: width * 0.22, z: width * 0.16 } }))
    for (const side of [-1, 0, 1]) parts.push(block({
      width: width * 0.24, height: width * 0.22, depth: width * 0.38, bevel: width * 0.06,
    }, { position: { x: side * width * 0.29, y: width * 0.14, z: width * 0.69 } }))
  }
  return finish(parts, `${kind}-${hoof ? 'cloven-hoof' : 'paw'}`)
}

export function buildArticulatedBirdWing(side: number): THREE.BufferGeometry {
  const wing = plate([
    { x: 0, y: -0.07 }, { x: 0.14, y: -0.15 }, { x: 0.3, y: -0.16 },
    { x: 0.44, y: -0.1 }, { x: 0.4, y: -0.06 }, { x: 0.36, y: -0.02 },
    { x: 0.28, y: 0.055 }, { x: 0.13, y: 0.1 }, { x: 0, y: 0.06 },
  ], 0.021, { rotation: { x: Math.PI / 2, y: 0, z: 0 } }, 0)
  return finish([side < 0 ? mirrorX(wing) : wing], `articulated-wing:${side}`)
}

export function buildBirdFoot(): THREE.BufferGeometry {
  const parts = [
    tubeAlongPoints([
      { x: 0, y: 0.015, z: 0 }, { x: 0, y: 0.075, z: -0.01 }, { x: 0, y: 0.145, z: 0.008 },
    ], { radius: 0.009, radialSegments: 5, tubularSegments: 3, capStart: true, capEnd: true }),
  ]
  for (const side of [-1, 0, 1]) parts.push(tubeAlongPoints([
    { x: 0, y: 0.02, z: 0 }, { x: side * 0.018, y: 0.009, z: 0.033 },
    { x: side * 0.03, y: 0.006, z: side === 0 ? 0.082 : 0.062 },
  ], { radius: 0.006, radialSegments: 4, tubularSegments: 3, capStart: true, capEnd: true }))
  parts.push(tubeAlongPoints([
    { x: 0, y: 0.018, z: 0 }, { x: 0, y: 0.008, z: -0.032 }, { x: 0.01, y: 0.004, z: -0.056 },
  ], { radius: 0.005, radialSegments: 4, tubularSegments: 3, capStart: true, capEnd: true }))
  return finish(parts, 'bird-foot')
}

export function buildIllustratedBowString(): THREE.BufferGeometry {
  return finish([tubeAlongPoints([
    { x: 0.02, y: -0.74, z: -0.06 }, { x: 0.02, y: 0, z: -0.06 }, { x: 0.02, y: 0.74, z: -0.06 },
  ], { radius: 0.008, radialSegments: 4, tubularSegments: 2, capStart: true, capEnd: true })], 'bow-string')
}

export function buildIllustratedNockedArrow(): THREE.BufferGeometry {
  return finish([
    tubeAlongPoints([
      { x: 0.02, y: 0, z: -0.06 }, { x: 0.02, y: 0, z: 0.88 },
    ], { radius: 0.009, radialSegments: 4, tubularSegments: 1, capStart: true, capEnd: true }),
    spike(0.035, 0.12, { position: { x: 0.02, y: 0, z: 0.88 }, rotation: { x: Math.PI / 2, y: 0, z: 0 } }),
  ], 'nocked-arrow')
}

export function buildDraftYoke(): THREE.BufferGeometry {
  const parts = [block({ width: 0.2, height: 0.18, depth: 2.3, bevel: 0.035 })]
  for (const side of [-1, 1]) parts.push(tubeAlongPoints([
    { x: 0, y: 0, z: side * WAGON_RIG.oxZ - 0.25 },
    { x: 0, y: -0.28, z: side * WAGON_RIG.oxZ - 0.2 },
    { x: 0, y: -0.4, z: side * WAGON_RIG.oxZ },
    { x: 0, y: -0.28, z: side * WAGON_RIG.oxZ + 0.2 },
    { x: 0, y: 0, z: side * WAGON_RIG.oxZ + 0.25 },
  ], { radius: 0.045, radialSegments: 5, tubularSegments: 8, capStart: true, capEnd: true }))
  return finish(parts, 'load-bearing-yoke')
}
