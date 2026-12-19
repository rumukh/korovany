import * as THREE from 'three'
import { hasOutlineNormals } from './GeometryKit.ts'
import { SURFACE_WEATHER_RESPONSE } from './AtmospherePresentation.ts'
import {
  artShaderKey,
  getArtMaterialFeatures,
  validateArtDeformationLayout,
  validateArtEnvironment,
  type ArtAttributeLayout,
  type ArtEnvironmentUniforms,
  type ArtMapping,
  type ArtShaderFeatures,
  type LandscapeDetail,
  type StylizedPresentationEnvironment,
} from './ArtPresentation.ts'
import {
  ArtRenderBindings,
  type ArtGeometryLease,
  type ArtGeometryReplacementOutcome,
  type ArtRenderSourceBinding,
  type ArtRenderSourceOptions,
} from './ArtRenderBinding.ts'
import {
  applyArtDepthShader,
  applyOutlineShader,
  applyStylizedShader,
  hasStylizedShader,
  type OutlineSharedUniforms,
  type StylizedSharedUniforms,
} from './stylizedShader.ts'

/**
 * The one material family in the game.
 *
 * Before this existed, characters were `MeshToonMaterial` and the world was
 * `MeshStandardMaterial`: two lighting models sharing one camera, which is why a
 * screenshot read as two drawings stapled together. Everything lit now comes from
 * here, so the ramp, the rim, the ambient tint and the ink are decided once.
 *
 * Ownership is the other half of the job and it has exactly two answers:
 *
 * - `createMaterial()` hands back a **caller-owned** material. Whoever made it
 *   disposes it, normally through scene-traversal teardown.
 * - `acquireMaterial()` hands back a **library-owned** shared instance. Callers
 *   must never dispose it; `dispose()` here releases it exactly once.
 *
 * Anything the library owns is marked with a module-private symbol, on materials,
 * geometries and textures alike, so every teardown path in the codebase can use one
 * predicate (`isLibraryOwned`) instead of guessing. Use `markLibraryOwned()` to hand
 * a caller-built resource over; the marker is deliberately not a `userData` key, so
 * cloning a shared resource cannot forge ownership.
 */

export type StylizedSurface =
  | 'cloth'
  | 'skin'
  | 'metal'
  | 'dark'
  | 'leather'
  | 'bark'
  | 'foliage'
  | 'stone'
  | 'ground'
  | 'water'
  | 'glow'

export type OutlineKind = 'player' | 'enemy' | 'interactable' | 'landmark' | 'structural'

export interface StylizedInkPalette {
  player: THREE.ColorRepresentation
  enemy: THREE.ColorRepresentation
  interactable: THREE.ColorRepresentation
  landmark: THREE.ColorRepresentation
}

export interface StylizedArtLibraryOptions {
  ink: StylizedInkPalette
  enhanced?: boolean
  /** Rim colour. Normally the sky colour of the current day/night keyframe. */
  rimColor?: THREE.ColorRepresentation
  /** Ambient tint applied where a surface is unlit. */
  shadowTint?: THREE.ColorRepresentation
  /** Direct-light luminance that maps to the top of the ramp. */
  keyIntensity?: number
  /** World-space luminance wobble that keeps large flat surfaces from going dead. */
  paperStrength?: number
  /** View-space ink width per unit of depth. */
  outlineThickness?: number
  /** Four ramp stops in `[0, 1]`, dark to light. */
  ramp?: readonly [number, number, number, number]
}

export interface StylizedMaterialOptions {
  color: THREE.ColorRepresentation
  surface: StylizedSurface
  map?: THREE.Texture | null
  emissive?: THREE.ColorRepresentation
  emissiveIntensity?: number
  vertexColors?: boolean
  transparent?: boolean
  opacity?: number
  side?: THREE.Side
  flatShading?: boolean
  depthWrite?: boolean
  roughness?: number
  metalness?: number
  /** `0` disables banding for this surface, `1` is full comic. */
  bandStrength?: number
  rimStrength?: number
  name?: string
  mapping?: ArtMapping
  metersPerRepeat?: number
  detail?: LandscapeDetail
  attributes?: ArtAttributeLayout
}

export interface OutlineOptions {
  /** Also shell `InstancedMesh` sources. Off by default. */
  instanced?: boolean
  /** Extra predicate on top of the standard eligibility rules. */
  include?: (mesh: THREE.Mesh) => boolean
}

export interface OutlineBinding {
  root: THREE.Object3D
  shells: THREE.Mesh[]
  kind: OutlineKind
}

export interface StylizedAdoptOptions {
  /** Surface preset whose banding, rim and roughness feel the material inherits. */
  surface?: StylizedSurface
  bandStrength?: number
  rimStrength?: number
}

export interface ContactShadowOptions {
  /** World radius of the ink pool. */
  radius?: number
  /** Shared per value, quantized to 1/100. Each distinct value is one material. */
  opacity?: number
  name?: string
}

interface SurfacePreset {
  roughness: number
  metalness: number
  bandStrength: number
  rimStrength: number
  rimPower: number
  flatShading: boolean
}

/**
 * Ownership marker.
 *
 * A symbol on the resource, not a `userData` key: `Material.copy()` deep-clones
 * `userData` through JSON, so a string key would make every clone of a shared
 * material falsely claim library ownership — and the engine's teardown paths
 * skip disposing anything that claims it, leaking the clone forever.
 *
 * Non-enumerable for the same reason one step further out. A symbol survives
 * `Object.assign` and object spread, both of which copy own *enumerable* symbol
 * keys; `Object.assign(new MeshStandardMaterial(), shared)` is an ordinary way to
 * derive a variant, and it would have carried the marker onto a material the
 * library never disposes. Hiding the key from enumeration closes every copy path
 * three.js or a caller can reach, so ownership is only ever granted deliberately.
 */
const ART_LIBRARY_OWNED = Symbol('artLibraryOwned')

type OwnableResource = THREE.Material | THREE.BufferGeometry | THREE.Texture

function markOwned(resource: OwnableResource): void {
  Object.defineProperty(resource, ART_LIBRARY_OWNED, {
    value: true,
    enumerable: false,
    writable: false,
    configurable: true,
  })
}

const OUTLINE_MARKER = 'comicOutline'
/** Holds a shell's own instance buffer while it borrows its source's. */
const SHELL_OWN_MATRIX = 'comicOutlineOwnMatrix'
/**
 * The first stop is zero on purpose.
 *
 * The injection can only see the aggregate direct-light term, which already has the
 * shadow factor folded in. A non-zero floor would therefore lift every shadowed
 * fragment back to 30% of full key light and erase cast shadows entirely. Direct
 * light bands down to nothing and the hemisphere ambient carries the dark side,
 * which is also what makes the shadowed half read as a colour rather than as grey.
 */
const DEFAULT_RAMP: readonly [number, number, number, number] = [0, 0.42, 0.72, 1]

/**
 * Surface presets are tuning, not shader permutations: every one of them compiles
 * the same program. `surface` picks how metallic, how banded and how rimmed a thing
 * is, and nothing else.
 */
const SURFACE_PRESETS: Record<StylizedSurface, SurfacePreset> = {
  cloth: {
    roughness: 0.92,
    metalness: 0,
    bandStrength: 1,
    rimStrength: 0.34,
    rimPower: 2.6,
    flatShading: false,
  },
  skin: {
    roughness: 0.78,
    metalness: 0,
    bandStrength: 0.88,
    rimStrength: 0.42,
    rimPower: 2.2,
    flatShading: false,
  },
  metal: {
    roughness: 0.42,
    metalness: 0.35,
    bandStrength: 1,
    rimStrength: 0.62,
    rimPower: 3.2,
    flatShading: false,
  },
  dark: {
    roughness: 0.86,
    metalness: 0.08,
    bandStrength: 1,
    rimStrength: 0.46,
    rimPower: 2.8,
    flatShading: false,
  },
  leather: {
    roughness: 0.88,
    metalness: 0.04,
    bandStrength: 0.94,
    rimStrength: 0.3,
    rimPower: 2.6,
    flatShading: false,
  },
  bark: {
    roughness: 0.98,
    metalness: 0,
    bandStrength: 0.86,
    rimStrength: 0.24,
    rimPower: 2.4,
    flatShading: false,
  },
  foliage: {
    roughness: 0.95,
    metalness: 0,
    bandStrength: 0.78,
    rimStrength: 0.36,
    rimPower: 2,
    flatShading: false,
  },
  stone: {
    roughness: 0.94,
    metalness: 0.02,
    bandStrength: 0.9,
    rimStrength: 0.22,
    rimPower: 2.8,
    flatShading: false,
  },
  ground: {
    roughness: 1,
    metalness: 0,
    bandStrength: 0.62,
    rimStrength: 0,
    rimPower: 3,
    flatShading: false,
  },
  water: {
    roughness: 0.24,
    metalness: 0.06,
    bandStrength: 0.5,
    rimStrength: 0.5,
    rimPower: 2,
    flatShading: false,
  },
  glow: {
    roughness: 0.7,
    metalness: 0,
    bandStrength: 0.25,
    rimStrength: 0.15,
    rimPower: 2,
    flatShading: false,
  },
}

function createInkColor(value: THREE.ColorRepresentation): THREE.Color {
  const color = new THREE.Color(value)
  const hsl = { h: 0, s: 0, l: 0 }
  color.getHSL(hsl)
  color.setHSL(hsl.h, Math.min(0.55, hsl.s), Math.min(0.11, hsl.l))
  return color
}

/**
 * Turns a lighting colour into a *tint*.
 *
 * The ambient tint multiplies `indirectDiffuse`, so it has to sit around 1.0 or it
 * is not a tint at all — it is a dimmer. Feeding the hemisphere's ground colour
 * straight in (a genuinely dark palette value) would multiply the unlit half of
 * every surface by roughly 0.3 and crush it to black. Normalize to the brightest
 * channel, then pull most of the way back to white so only the hue survives.
 */
function writeShadowTint(source: THREE.Color, target: THREE.Color): THREE.Color {
  const peak = Math.max(source.r, source.g, source.b, 1e-4)
  const normalizedR = source.r / peak
  const normalizedG = source.g / peak
  const normalizedB = source.b / peak
  const keep = 0.42
  target.setRGB(
    1 - keep + normalizedR * keep,
    1 - keep + normalizedG * keep,
    1 - keep + normalizedB * keep,
  )
  return target
}

function isOpaqueMaterial(material: THREE.Material | THREE.Material[]): boolean {
  const materials = Array.isArray(material) ? material : [material]
  return (
    materials.length > 0 &&
    materials.every((entry) => !entry.transparent && entry.opacity >= 1)
  )
}

export class StylizedArtLibrary {
  readonly enhanced: boolean
  private readonly environmentUniforms: ArtEnvironmentUniforms
  private readonly renderBindings = new ArtRenderBindings(markOwned, disposeShell)
  private readonly depthMaterials = new Map<string, THREE.MeshDepthMaterial>()
  private readonly rampTextureInternal: THREE.DataTexture
  private readonly sharedUniforms: StylizedSharedUniforms
  private readonly outlineUniforms: OutlineSharedUniforms
  private readonly inkColors: Record<OutlineKind, THREE.Color>
  private readonly outlineMaterials = new Map<string, THREE.MeshBasicMaterial>()
  private readonly sharedMaterials = new Map<string, THREE.MeshStandardMaterial>()
  private contactShadowGeometry: THREE.BufferGeometry | null = null
  private readonly contactShadowMaterials = new Map<string, THREE.MeshBasicMaterial>()
  private contactShadowTexture: THREE.DataTexture | null = null
  private disposed = false

  constructor(options: StylizedArtLibraryOptions) {
    this.enhanced = options.enhanced === true
    this.environmentUniforms = {
      uArtTime: { value: 0 },
      uArtWind: { value: new THREE.Vector3() },
      uArtSky: { value: new THREE.Color(0xa6bfd2) },
      uArtHorizon: { value: new THREE.Color(0xb8c5cf) },
      uArtWeather: { value: new THREE.Vector3() },
      uArtAtmosphereEnabled: { value: 0 },
      uArtAtmosphereColor: { value: new THREE.Color() },
      uArtAtmosphereDepth: { value: new THREE.Vector4(32, 77, 132, 0.3) },
      uArtAtmosphereHeight: { value: new THREE.Vector4(0, 0.06, 0.45, 1) },
    }
    this.rampTextureInternal = createRampTexture(options.ramp ?? DEFAULT_RAMP)
    this.sharedUniforms = {
      uToonRamp: { value: this.rampTextureInternal },
      uBandReference: { value: options.keyIntensity ?? 2.65 },
      uRimColor: { value: new THREE.Color(options.rimColor ?? 0x9fc4e6) },
      uShadowTint: {
        value: writeShadowTint(
          new THREE.Color(options.shadowTint ?? 0x8fa6c4),
          new THREE.Color(),
        ),
      },
      uPaperStrength: { value: options.paperStrength ?? (this.enhanced ? 0.022 : 0.05) },
      environment: this.environmentUniforms,
    }
    this.outlineUniforms = {
      // Screen width of the ink works out to `thickness * height / (2 tan(fov/2))`
      // pixels — the depth term cancels — so this is a fixed fraction of the frame,
      // about 0.36% of its height, and it looks the same at 720p and at 4K.
      uOutlineThickness: { value: options.outlineThickness ?? 0.0042 },
      uOutlineMinDepth: { value: 2 },
      uOutlineMaxDepth: { value: 42 },
      uOutlineViewport: { value: new THREE.Vector2(1, 1) },
      uOutlinePixels: { value: new THREE.Vector2(0.65, 1.25) },
    }
    this.inkColors = {
      player: createInkColor(options.ink.player),
      enemy: createInkColor(options.ink.enemy),
      interactable: createInkColor(options.ink.interactable),
      landmark: createInkColor(options.ink.landmark),
      structural: new THREE.Color(0x161b20),
    }
  }

  /** The shared four-band lighting ramp. Library-owned; never dispose it. */
  get rampTexture(): THREE.DataTexture {
    return this.rampTextureInternal
  }

  /** Diagnostic identities only: never creates a contact map or transfers ownership. */
  getStandardTextureInventory(): readonly THREE.DataTexture[] {
    if (this.disposed) return []
    return this.contactShadowTexture
      ? [this.rampTextureInternal, this.contactShadowTexture] : [this.rampTextureInternal]
  }

  /** Count of shared materials handed out by {@link acquireMaterial}. */
  get sharedMaterialCount(): number {
    return this.sharedMaterials.size
  }

  /**
   * Every material this library will dispose: shared, outline and contact shadow.
   *
   * This is the quantity `ART_LIBRARY_MATERIALS` in `docs/08` bounds. It exists so
   * the budget is observable rather than merely asserted in prose — two sibling
   * sessions are adding surfaces against a frozen ceiling, and an unenforced budget
   * is one that has already drifted.
   */
  get libraryOwnedMaterialCount(): number {
    return (
      this.sharedMaterials.size +
      this.outlineMaterials.size +
      this.depthMaterials.size +
      this.contactShadowMaterials.size
    )
  }

  /**
   * Keeps the look anchored to the current lighting.
   *
   * All stylized materials point at the same uniform objects, so this is one write
   * per frame regardless of how many materials exist — and it means the library
   * never has to hold a reference to a caller-owned material.
   */
  setLightingReference(reference: {
    keyIntensity?: number
    rimColor?: THREE.Color
    shadowTint?: THREE.Color
    environment?: StylizedPresentationEnvironment
  }): void {
    if (reference.environment) {
      validateArtEnvironment(reference.environment)
      const environment = reference.environment
      if (!this.enhanced && (environment.atmosphere || environment.wetness > 0)) {
        throw new Error('Atmosphere and wetness require the explicit enhanced library')
      }
      this.environmentUniforms.uArtTime.value = environment.timeSeconds
      this.environmentUniforms.uArtWind.value.set(environment.windX, environment.windZ, environment.windStrength)
      this.environmentUniforms.uArtSky.value.copy(environment.skyColor)
      this.environmentUniforms.uArtHorizon.value.copy(environment.horizonColor)
      this.environmentUniforms.uArtWeather.value.set(environment.rain, environment.snow, environment.wetness)
      const atmosphere = environment.atmosphere
      this.environmentUniforms.uArtAtmosphereEnabled.value = atmosphere ? 1 : 0
      if (atmosphere) {
        this.environmentUniforms.uArtAtmosphereColor.value.copy(atmosphere.color)
        this.environmentUniforms.uArtAtmosphereDepth.value.set(
          atmosphere.nearDepth, atmosphere.midDepth, atmosphere.farDepth, atmosphere.midOpacity,
        )
        this.environmentUniforms.uArtAtmosphereHeight.value.set(
          atmosphere.baseHeight, atmosphere.heightFalloff, atmosphere.heightInfluence, atmosphere.farOpacity,
        )
      }
    }
    if (reference.keyIntensity !== undefined) {
      this.sharedUniforms.uBandReference.value = Math.max(0.15, reference.keyIntensity)
    }
    if (reference.rimColor) this.sharedUniforms.uRimColor.value.copy(reference.rimColor)
    if (reference.shadowTint) {
      writeShadowTint(reference.shadowTint, this.sharedUniforms.uShadowTint.value)
      if (this.enhanced) {
        const tint = this.sharedUniforms.uShadowTint.value
        tint.setRGB((tint.r + 1) * 0.5, (tint.g + 1) * 0.5, (tint.b + 1) * 0.5)
      }
    }
  }

  /** Creates a **caller-owned** stylized material. */
  createMaterial(options: StylizedMaterialOptions): THREE.MeshStandardMaterial {
    this.assertActive('create a material')
    const mapping = options.mapping ?? 'uv'
    const metersPerRepeat = options.metersPerRepeat ?? 1
    if (!['uv', 'world-xz', 'world-triplanar'].includes(mapping) ||
        !Number.isFinite(metersPerRepeat) || metersPerRepeat <= 0) throw new RangeError('Invalid art material mapping')
    if (!this.enhanced && (options.detail || mapping !== 'uv' || Object.values(options.attributes ?? {}).some(Boolean))) {
      throw new Error('Enhanced art attributes require the explicit enhanced library')
    }
    if ((options.detail === 'track' || options.detail === 'meadow') && !options.map) {
      throw new Error('Tracks and meadow swatches require a texture with UVs')
    }
    if (options.detail === 'meadow' && !options.attributes?.wind) {
      throw new Error('Meadow swatches require the wind layout')
    }
    const preset = SURFACE_PRESETS[options.surface]
    const material = new THREE.MeshStandardMaterial({
      color: options.color,
      map: options.map ?? null,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissiveIntensity ?? 1,
      roughness: options.roughness ?? preset.roughness,
      metalness: options.metalness ?? preset.metalness,
      vertexColors: options.vertexColors === true,
      transparent: options.transparent === true,
      opacity: options.opacity ?? 1,
      side: options.side ?? THREE.FrontSide,
      flatShading: options.flatShading ?? preset.flatShading,
      depthWrite: options.depthWrite ?? true,
    })
    material.name = options.name ?? `stylized-${options.surface}`
    // A preset *label*, for debugging and inspection. Never an injection marker:
    // `Material.clone()` deep-copies userData through JSON, so a clone keeps this
    // string while losing the shader entirely. Ask `hasStylizedShader(material)`.
    material.userData.stylizedSurfacePreset = options.surface
    applyStylizedShader(material, this.sharedUniforms, {
      bandStrength: (options.bandStrength ?? preset.bandStrength) * (this.enhanced ? 0.65 : 1),
      rimStrength: (options.rimStrength ?? preset.rimStrength) * (this.enhanced ? 0.45 : 1),
      rimPower: preset.rimPower,
      weatherResponse: SURFACE_WEATHER_RESPONSE[options.surface],
      weatherEligible: options.surface !== 'water' && options.surface !== 'glow' && !options.attributes?.water,
    }, { enhanced: this.enhanced, attributes: options.attributes ?? {}, mapping, metersPerRepeat, detail: options.detail })
    return material
  }

  /**
   * Returns a **library-owned** shared material for the given key.
   *
   * Use this for anything drawn more than a handful of times. One material per mesh
   * is the fastest way to turn a streamed 5x5 world into a state-change storm.
   */
  acquireMaterial(
    key: string,
    options: StylizedMaterialOptions,
  ): THREE.MeshStandardMaterial {
    if (this.disposed) {
      throw new Error('Cannot acquire a material from a disposed art library')
    }
    const existing = this.sharedMaterials.get(key)
    if (existing) return existing
    if (this.enhanced && this.sharedMaterials.size >= 128) throw new Error('Enhanced shared material budget exceeded')
    const material = this.createMaterial({ ...options, name: options.name ?? key })
    markOwned(material)
    this.sharedMaterials.set(key, material)
    return material
  }

  /**
   * Applies the stylized look to a material the caller already built.
   *
   * For meshes constructed elsewhere in the engine that still have to band, catch
   * the rim and follow the shadow tint. **Ownership does not move** — the caller
   * disposes it, and `isLibraryOwned` stays false. Adopting twice is a no-op.
   *
   * This is also the repair path for a cloned material. `Material.clone()` copies
   * `userData` but not `onBeforeCompile`, so a clone of a stylized material
   * renders unstyled; passing it here reinstates the injection.
   */
  adoptMaterial(
    material: THREE.MeshStandardMaterial,
    options: StylizedAdoptOptions = {},
  ): THREE.MeshStandardMaterial {
    if (this.disposed) {
      throw new Error('Cannot adopt a material into a disposed art library')
    }
    // Keyed off the injection itself, not the userData label: a clone inherits the
    // label through the userData copy while losing the shader, so trusting userData
    // here would refuse to repair exactly the case that needs it.
    if (hasStylizedShader(material)) return material
    const surface = options.surface ?? 'cloth'
    const preset = SURFACE_PRESETS[surface]
    material.userData.stylizedSurfacePreset = surface
    applyStylizedShader(material, this.sharedUniforms, {
      bandStrength: (options.bandStrength ?? preset.bandStrength) * (this.enhanced ? 0.65 : 1),
      rimStrength: (options.rimStrength ?? preset.rimStrength) * (this.enhanced ? 0.45 : 1),
      rimPower: preset.rimPower,
      weatherResponse: SURFACE_WEATHER_RESPONSE[surface],
      weatherEligible: surface !== 'water' && surface !== 'glow',
    }, { enhanced: this.enhanced, attributes: {}, mapping: 'uv', metersPerRepeat: 1 })
    // A repaired clone already has a compiled program; force the recompile.
    material.needsUpdate = true
    return material
  }

  getOutlineMaterial(kind: OutlineKind, smooth: boolean, sourceFeatures?: ArtShaderFeatures): THREE.MeshBasicMaterial {
    // Without this guard a post-dispose call would repopulate the cleared map
    // with a fresh library-owned material, and the idempotent second `dispose()`
    // returns early — so that material would never be freed.
    this.assertActive('build an outline material')
    const features: ArtShaderFeatures = {
      enhanced: this.enhanced, attributes: { wind: sourceFeatures?.attributes.wind },
      mapping: 'uv', metersPerRepeat: 1,
    }
    const effectiveKind = this.enhanced ? 'structural' : kind
    const key = `${effectiveKind}:${smooth ? 'smooth' : 'flat'}${features.attributes.wind ? ':wind' : ''}`
    const existing = this.outlineMaterials.get(key)
    if (existing) return existing
    const material = new THREE.MeshBasicMaterial({
      color: this.inkColors[effectiveKind],
      side: THREE.BackSide,
      depthTest: true,
      // Writing depth is what stops a wall drawn later from painting over the ink
      // that sits outside its owner's silhouette.
      depthWrite: true,
      toneMapped: false,
      fog: true,
    })
    material.name = `ink-outline:${key}`
    markOwned(material)
    applyOutlineShader(material, this.outlineUniforms, smooth, features, this.environmentUniforms)
    this.outlineMaterials.set(key, material)
    return material
  }

  /**
   * Shells every eligible opaque mesh under `root` with an inverted hull.
   *
   * Shells are parented to their source, so limb pivots, weapon swings and corpse
   * poses move their ink for free — no per-frame transform copy anywhere.
   */
  applyOutline(
    root: THREE.Object3D,
    kind: OutlineKind,
    options: OutlineOptions = {},
  ): OutlineBinding {
    this.assertActive('apply an outline')
    const sources: THREE.Mesh[] = []
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      if (object instanceof THREE.InstancedMesh && options.instanced !== true) return
      if (StylizedArtLibrary.isOutlineShell(object)) return
      if (object.userData.noComicOutline === true) return
      if (object.name === 'faction-ring') return
      if (!isOpaqueMaterial(object.material)) return
      if (options.include && !options.include(object)) return
      validateArtDeformationLayout(object)
      sources.push(object)
    })

    const shells = sources.map((source) => {
      const smooth = hasOutlineNormals(source.geometry)
      const sourceMaterial = Array.isArray(source.material) ? source.material[0] : source.material
      const material = this.getOutlineMaterial(kind, smooth, getArtMaterialFeatures(sourceMaterial))
      const shell =
        source instanceof THREE.InstancedMesh
          ? createInstancedShell(source, material)
          : source instanceof THREE.SkinnedMesh
            ? createSkinnedShell(source, material)
            : new THREE.Mesh(source.geometry, material)
      shell.name = `${source.name || 'mesh'}-ink`
      shell.castShadow = false
      shell.receiveShadow = false
      shell.frustumCulled = source.frustumCulled
      shell.renderOrder = source.renderOrder - 1
      shell.userData[OUTLINE_MARKER] = true
      if (source instanceof THREE.InstancedMesh && shell instanceof THREE.InstancedMesh) {
        // `count` is mutable: density and LOD passes lower it at runtime. Tracking
        // it here rather than snapshotting means a shell can never draw instances
        // its source has hidden, and callers cannot forget to resync.
        shell.onBeforeRender = () => {
          shell.count = source.count
        }
      }
      source.add(shell)
      this.renderBindings.attachShell(source, shell)
      return shell
    })

    return { root, shells, kind }
  }

  /**
   * Detaches shells and releases the renderer state they own.
   *
   * Shells share `geometry`, `material` and (when instanced) `instanceMatrix` with
   * their source, so none of those are freed here — but an instanced shell still
   * holds a vertex array object of its own, and that has to go.
   */
  releaseOutline(binding: OutlineBinding): void {
    const errors: unknown[] = []
    for (const shell of binding.shells.splice(0)) {
      try {
        this.renderBindings.detachShell(shell)
        disposeShell(shell)
      } catch (error) { errors.push(error) }
    }
    if (errors.length) throw new AggregateError(errors, 'Outline cleanup was incomplete')
  }

  setViewport(width: number, height: number, minPixels: number, maxPixels: number): void {
    if (![width, height, minPixels, maxPixels].every(Number.isFinite) ||
        width < 1 || height < 1 || minPixels < 0 || maxPixels < minPixels) {
      throw new RangeError('Invalid ink viewport')
    }
    this.outlineUniforms.uOutlineViewport!.value.set(width, height)
    this.outlineUniforms.uOutlinePixels!.value.set(minPixels, maxPixels)
  }

  bindRenderSource(source: THREE.Mesh, options: ArtRenderSourceOptions = {}): ArtRenderSourceBinding {
    this.assertActive('bind a render source')
    const wind = validateArtDeformationLayout(source)
    const shadow = options.shadowParticipation === true
    let depth: THREE.MeshDepthMaterial | undefined
    if (wind || shadow) {
      if (source.customDepthMaterial) throw new Error('Art binding cannot replace an independently owned depth shader')
      const features: ArtShaderFeatures = {
        enhanced: this.enhanced, attributes: { wind }, mapping: 'uv', metersPerRepeat: 1,
        shadowParticipation: shadow,
      }
      const key = artShaderKey(features)
      depth = this.depthMaterials.get(key)
      if (!depth) {
        depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
        applyArtDepthShader(depth, features, this.environmentUniforms)
        markOwned(depth)
        this.depthMaterials.set(key, depth)
      }
    }
    const binding = this.renderBindings.bind(source, options, depth)
    for (const child of source.children) {
      if (child instanceof THREE.Mesh && StylizedArtLibrary.isOutlineShell(child)) {
        this.renderBindings.attachShell(source, child)
      }
    }
    return binding
  }

  replaceRenderSourceGeometry(binding: ArtRenderSourceBinding, lease: ArtGeometryLease): ArtGeometryReplacementOutcome {
    this.assertActive('replace a render source')
    return this.renderBindings.replace(binding, lease)
  }

  refreshRenderSource(binding: ArtRenderSourceBinding): void { this.renderBindings.refresh(binding) }
  releaseRenderSource(binding: ArtRenderSourceBinding): void { this.renderBindings.release(binding) }
  getRenderSourceBinding(source: THREE.Mesh): ArtRenderSourceBinding | undefined { return this.renderBindings.get(source) }
  setSourceVisibility(binding: ArtRenderSourceBinding, value: number, instance?: number): void {
    this.renderBindings.setVisibility(binding, value, instance)
  }
  getSourceVisibility(binding: ArtRenderSourceBinding, instance?: number): number {
    return this.renderBindings.getVisibility(binding, instance)
  }
  setShadowParticipation(binding: ArtRenderSourceBinding, value: number, instance?: number): void {
    this.renderBindings.setShadowParticipation(binding, value, instance)
  }
  getRenderBindingStats(): ReturnType<ArtRenderBindings['getStats']> { return this.renderBindings.getStats() }

  /**
   * An ink pool that grounds an object.
   *
   * Shadow maps are tight, cheap and sometimes off; a soft dark ellipse under a
   * thing costs one shared geometry and one shared 64x64 texture for the entire
   * game, and it is the difference between an actor standing on the ground and an
   * actor hovering a centimetre above it.
   *
   * Materials are shared per opacity, so asking for a lighter pool really gets one
   * — but every distinct opacity is another material against the library budget.
   * Quantized to 1/100 so near-identical requests still collapse onto one.
   */
  createContactShadow(options: ContactShadowOptions = {}): THREE.Mesh {
    if (this.disposed) {
      throw new Error('Cannot create a contact shadow from a disposed art library')
    }
    if (!this.contactShadowGeometry) {
      const geometry = new THREE.CircleGeometry(1, 18)
      geometry.rotateX(-Math.PI / 2)
      geometry.name = 'contact-shadow'
      markOwned(geometry)
      this.contactShadowGeometry = geometry
    }
    if (!this.contactShadowTexture) {
      const texture = createContactShadowTexture()
      markOwned(texture)
      this.contactShadowTexture = texture
    }
    const opacity = THREE.MathUtils.clamp(options.opacity ?? 0.34, 0, 1)
    const key = (Math.round(opacity * 100) / 100).toFixed(2)
    let material = this.contactShadowMaterials.get(key)
    if (!material) {
      material = new THREE.MeshBasicMaterial({
        map: this.contactShadowTexture,
        color: this.inkColors.player,
        transparent: true,
        opacity: Number(key),
        depthWrite: false,
        toneMapped: false,
        fog: true,
      })
      material.name = `contact-shadow:${key}`
      markOwned(material)
      material.userData.noComicOutline = true
      this.contactShadowMaterials.set(key, material)
    }
    const mesh = new THREE.Mesh(this.contactShadowGeometry, material)
    mesh.name = options.name ?? 'contact-shadow'
    mesh.scale.setScalar(options.radius ?? 0.8)
    mesh.position.y = 0.02
    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.renderOrder = 1
    mesh.userData.noComicOutline = true
    return mesh
  }

  /**
   * Disposal is terminal for every factory on this library.
   *
   * Producing a resource after `dispose()` would attach the disposed ramp
   * texture and, for the cached maps, re-add a library-owned material that the
   * idempotent second `dispose()` would never free.
   */
  private assertActive(action: string): void {
    if (this.disposed) {
      throw new Error(`Cannot ${action} on a disposed art library`)
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    const errors: unknown[] = []
    const release = (resource: { dispose(): void } | null): void => {
      try { resource?.dispose() } catch (error) { errors.push(error) }
    }
    release(this.renderBindings)
    release(this.rampTextureInternal)
    for (const material of this.outlineMaterials.values()) release(material)
    this.outlineMaterials.clear()
    for (const material of this.depthMaterials.values()) release(material)
    this.depthMaterials.clear()
    for (const material of this.sharedMaterials.values()) release(material)
    this.sharedMaterials.clear()
    release(this.contactShadowGeometry)
    for (const material of this.contactShadowMaterials.values()) release(material)
    this.contactShadowMaterials.clear()
    release(this.contactShadowTexture)
    this.contactShadowGeometry = null
    if (errors.length) throw new AggregateError(errors, 'Art library cleanup was incomplete')
    this.contactShadowTexture = null
  }

  /**
   * True for a material that writes a solid silhouette.
   *
   * Public because two passes need the same answer and used to guess it separately.
   * `applyOutline` has always asked this — a 62%-opaque ring has no silhouette to ink
   * — but the engine's shadow pass asked a different question, `userData.noComicOutline`,
   * which is an *ink* marker that covers transparent decorations only by coincidence.
   * The two sets agreed on contact shadows and faction rings and diverged on the
   * gilded caravan's beacon, which cast a solid torus shadow on the ground.
   *
   * Opacity, not intent: a caller that wants a transparent thing to cast a shadow
   * anyway can still say so on the object, and a caller that forgets no longer gets a
   * silhouette it never drew.
   */
  static isOpaque(material: THREE.Material | THREE.Material[]): boolean {
    return isOpaqueMaterial(material)
  }

  /**
   * True for anything the library disposes itself.
   *
   * Scene-traversal teardown must skip these or a shared ramp gets freed while
   * another engine instance is still drawing with it.
   */
  static isLibraryOwned(
    resource: THREE.Material | THREE.BufferGeometry | THREE.Texture,
  ): boolean {
    return (resource as unknown as Record<symbol, boolean>)[ART_LIBRARY_OWNED] === true
  }

  /**
   * Transfers ownership of a caller-built resource to the library's teardown.
   *
   * Use this instead of writing the marker by hand: the marker is a module-private
   * non-enumerable symbol, so it cannot be named from outside this file, and it is
   * not carried by `clone()`, `copy()`, `Object.assign` or spread. Ownership is
   * therefore always an explicit act, never something a resource inherits.
   */
  static markLibraryOwned(
    resource: THREE.Material | THREE.BufferGeometry | THREE.Texture,
  ): void {
    markOwned(resource)
  }

  /**
   * True for an inverted-hull outline shell — including a clone of one.
   *
   * Scene-traversal teardown must not dispose these directly. A shell borrows its
   * source's geometry and, when instanced, the source's `instanceMatrix` — so a
   * bare `InstancedMesh.dispose()` on one frees a buffer the source is still
   * drawing from. Release the binding through `releaseOutline` instead; this
   * predicate exists so a sweep that cannot know about bindings can at least
   * decline to touch a shell, turning silent corruption into a bounded leak.
   *
   * This marker is a plain `userData` string, deliberately, and the opposite of
   * the symbol rule that governs `isLibraryOwned`. The two predicates answer
   * different questions. Ownership is a *relationship* to the library, so it must
   * not survive a copy — a cloned material the library never built must report
   * `isLibraryOwned() === false` or teardown skips it forever. Shell-ness is an
   * *intrinsic* property of the object, and `Object3D.copy` deep-copies
   * `userData`, so it travels. That is required, not tolerated:
   * `Mesh.copy` assigns `geometry` by reference, so a cloned shell shares the
   * very buffer the original was borrowing, and disposing the clone frees the
   * source's geometry exactly as disposing the original would. A sweep that
   * failed to recognise the clone would commit the corruption this predicate
   * exists to prevent. Promoting this to a symbol would therefore be a
   * regression, not a hardening — `outline shells survive cloning` in
   * `tests/art.test.ts` pins it.
   */
  static isOutlineShell(object: THREE.Object3D): boolean {
    return object.userData[OUTLINE_MARKER] === true
  }
}

function createInstancedShell(
  source: THREE.InstancedMesh,
  material: THREE.Material,
): THREE.InstancedMesh {
  // Allocated at one instance, not at the source's capacity. The shell never draws
  // from its own buffer — the next line replaces it with the source's, and that is
  // the one the renderer uploads and `count` indexes into. Sizing this to capacity
  // would identity-fill `capacity * 16` floats per shell per region load and throw
  // them away immediately, which on the streaming path is pure garbage.
  const shell = new THREE.InstancedMesh(source.geometry, material, 1)
  // Sharing the matrix buffer is what keeps an outlined forest at one extra draw
  // call. But three.js frees a per-`InstancedMesh` VAO only from the `dispose`
  // event, and that same handler removes `instanceMatrix` — which is now the
  // source's. So park the shell's own buffer here and swap it back before
  // disposing, and the VAO is released without touching the source. The parked
  // buffer was never uploaded, so removing it is a no-op rather than a free.
  shell.userData[SHELL_OWN_MATRIX] = shell.instanceMatrix
  shell.instanceMatrix = source.instanceMatrix
  shell.count = source.count
  shell.instanceColor = null
  return shell
}

function createSkinnedShell(source: THREE.SkinnedMesh, material: THREE.Material): THREE.SkinnedMesh {
  const shell = new THREE.SkinnedMesh(source.geometry, material)
  shell.skeleton = source.skeleton
  shell.bindMode = source.bindMode
  shell.bindMatrix.copy(source.bindMatrix)
  shell.bindMatrixInverse.copy(source.bindMatrixInverse)
  shell.boundingBox = source.boundingBox
  shell.boundingSphere = source.boundingSphere
  return shell
}

/**
 * Frees a shell's renderer state without freeing anything it borrowed.
 *
 * Streamed regions build and drop these constantly; skipping this leaks one vertex
 * array object per shell per region load, for the lifetime of the page.
 *
 * The `InstancedMesh` guard below is not merely "a plain `Mesh` has no `dispose()`".
 * three.js keys binding state by `object.isInstancedMesh === true ? object.id : 0`
 * (`WebGLBindingStates.js`), so *every* non-instanced mesh shares bucket `0`.
 * Routing a plain shell through the dispose event would therefore call
 * `releaseStatesOfObject` against that shared bucket and drop the binding state of
 * every non-instanced mesh in the scene, for every geometry. Do not "simplify" it.
 */
const releasedShells = new WeakSet<THREE.Mesh>()

function disposeShell(shell: THREE.Mesh): void {
  if (releasedShells.has(shell)) return
  releasedShells.add(shell)
  shell.removeFromParent()
  if (!(shell instanceof THREE.InstancedMesh)) return
  const own = shell.userData[SHELL_OWN_MATRIX] as THREE.InstancedBufferAttribute | undefined
  if (own) {
    shell.instanceMatrix = own
    delete shell.userData[SHELL_OWN_MATRIX]
  }
  shell.dispose()
}

function createRampTexture(
  stops: readonly [number, number, number, number],
): THREE.DataTexture {
  const bytes = new Uint8Array(
    stops.map((stop) => Math.round(THREE.MathUtils.clamp(stop, 0, 1) * 255)),
  )
  const texture = new THREE.DataTexture(
    bytes,
    stops.length,
    1,
    THREE.RedFormat,
    THREE.UnsignedByteType,
  )
  texture.name = 'stylized-band-ramp'
  texture.minFilter = THREE.NearestFilter
  texture.magFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  // The ramp is a lighting intensity curve, not a display colour.
  texture.colorSpace = THREE.NoColorSpace
  markOwned(texture)
  texture.needsUpdate = true
  return texture
}

const CONTACT_SHADOW_SIZE = 64

function createContactShadowTexture(): THREE.DataTexture {
  const size = CONTACT_SHADOW_SIZE
  const pixels = new Uint8Array(size * size * 4)
  const center = (size - 1) / 2
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4
      const distance = Math.hypot(x - center, y - center) / center
      const falloff = Math.max(0, 1 - distance)
      // Squared falloff with a soft shoulder: dense in the middle, gone by the rim.
      const alpha = falloff * falloff * (0.55 + 0.45 * falloff)
      pixels[offset] = 255
      pixels[offset + 1] = 255
      pixels[offset + 2] = 255
      pixels[offset + 3] = Math.round(THREE.MathUtils.clamp(alpha, 0, 1) * 255)
    }
  }
  const texture = new THREE.DataTexture(
    pixels,
    size,
    size,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  )
  texture.name = 'contact-shadow-falloff'
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}
