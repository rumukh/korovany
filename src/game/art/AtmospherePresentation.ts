import * as THREE from 'three'
import { createArtStream } from './ArtRandom.ts'
import { ART_WEATHER_ATTRIBUTE, type StylizedAtmosphere } from './ArtPresentation.ts'
import type { StylizedSurface } from './StylizedArtLibrary.ts'

export const ATMOSPHERE_REVISION = 'painted-sky-2'
export const WEATHER_ROUGHNESS_DROP_MAX = 0.3
export const WEATHER_VALUE_DROP_MAX = 0.22
export const WEATHER_ROUGHNESS_FLOOR = 0.35

/** Material defaults; packed geometry may narrow or replace these within the same bounds. */
export const SURFACE_WEATHER_RESPONSE: Readonly<Record<StylizedSurface, readonly [number, number]>> =
  Object.freeze({
    cloth: Object.freeze([0.08, 0.1] as const),
    skin: Object.freeze([0.04, 0.02] as const),
    metal: Object.freeze([0.06, 0.03] as const),
    dark: Object.freeze([0.08, 0.06] as const),
    leather: Object.freeze([0.14, 0.12] as const),
    bark: Object.freeze([0.1, 0.12] as const),
    foliage: Object.freeze([0.08, 0.04] as const),
    stone: Object.freeze([0.18, 0.12] as const),
    ground: Object.freeze([0.2, 0.16] as const),
    water: Object.freeze([0, 0] as const),
    glow: Object.freeze([0, 0] as const),
  })

/** Bake only on exclusive builder geometry, before cache insertion or mixed-surface merging. */
export function bakeWeatherResponse(
  geometry: THREE.BufferGeometry,
  response: readonly [number, number],
): THREE.BufferGeometry {
  if (!Number.isFinite(response[0]) || response[0] < 0 || response[0] > WEATHER_ROUGHNESS_DROP_MAX ||
      !Number.isFinite(response[1]) || response[1] < 0 || response[1] > WEATHER_VALUE_DROP_MAX) {
    throw new RangeError('Invalid baked weather response')
  }
  if (geometry.hasAttribute(ART_WEATHER_ATTRIBUTE)) return geometry
  const position = geometry.getAttribute('position')
  if (!position) throw new Error('Weather response requires geometry positions')
  const values = new Float32Array(position.count * 2)
  for (let index = 0; index < position.count; index++) values.set(response, index * 2)
  geometry.setAttribute(ART_WEATHER_ATTRIBUTE, new THREE.BufferAttribute(values, 2))
  return geometry
}

type MutableAtmosphere = { -readonly [Key in keyof StylizedAtmosphere]: StylizedAtmosphere[Key] }

export function createAtmospherePresentation(): MutableAtmosphere {
  return {
    color: new THREE.Color(), nearDepth: 32, midDepth: 77, farDepth: 132,
    midOpacity: 0.3, farOpacity: 1, baseHeight: 0, heightFalloff: 0.06, heightInfluence: 0.45,
  }
}

export function writeAtmospherePresentation(
  target: MutableAtmosphere,
  color: THREE.Color,
  fogNear: number,
  fogFar: number,
): void {
  if (!Number.isFinite(fogNear) || !Number.isFinite(fogFar) || fogNear < 0 || fogFar <= fogNear) {
    throw new RangeError('Atmosphere requires ordered finite fog distances')
  }
  target.color.copy(color)
  target.nearDepth = Math.max(22, fogNear * 2 / 3)
  target.farDepth = Math.max(target.nearDepth + 2, fogFar)
  target.midDepth = target.nearDepth + (target.farDepth - target.nearDepth) * 0.45
}

function unit(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function ramp(near: number, far: number, depth: number): number {
  const value = unit((depth - near) / (far - near))
  return value * value * (3 - 2 * value)
}

/** CPU reference for the same analytical shader ramp; callers validate the profile once. */
export function sampleAtmosphereOpacity(profile: StylizedAtmosphere, depth: number, worldHeight: number): number {
  const near = ramp(profile.nearDepth, profile.midDepth, depth)
  const far = ramp(profile.midDepth, profile.farDepth, depth)
  const opacity = profile.midOpacity * near + (profile.farOpacity - profile.midOpacity) * far
  const height = Math.exp(-Math.min(80, Math.max(0, worldHeight - profile.baseHeight) * profile.heightFalloff))
  return opacity * (1 - profile.heightInfluence + profile.heightInfluence * height)
}

export function weatheredRoughness(dry: number, drop: number, wetness: number): number {
  return Math.max(Math.min(dry, WEATHER_ROUGHNESS_FLOOR), dry - Math.min(WEATHER_ROUGHNESS_DROP_MAX, Math.max(0, drop)) * unit(wetness))
}

/** A single recycled volume of sunlit seeds by day and fireflies at dusk. */
export class MeadowLights extends THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  constructor() {
    const stream = createArtStream(178, 'meadow-lights')
    const points = new Float32Array(176 * 3)
    for (let i = 0; i < points.length; i += 3) {
      points[i] = stream.range(-16, 16)
      points[i + 1] = stream.range(.4, 5.4)
      points[i + 2] = stream.range(-16, 16)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(points, 3))
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        time: { value: 0 }, night: { value: 0 },
        drift: { value: new THREE.Vector2() },
      },
      vertexShader: /* glsl */ `
        uniform float time, night;
        uniform vec2 drift;
        varying float vGlow;
        void main() {
          float phase = float( gl_VertexID ) * 2.39996;
          vec2 wave = vec2( cos( .57 * time + phase ), sin( .42 * time + 3.0 * phase ) );
          vec2 p = mod( position.xz - modelMatrix[3].xz + 16.0 + wave * .71 + drift * time, 32.0 ) - 16.0;
          float height = position.y * ( 1.0 - .59 * night ) + wave.y * .23;
          vec4 view = modelViewMatrix * vec4( p.x, height, p.y, 1 );
          float pulse = .5 + .5 * sin( phase + time * ( 1.13 + .34 * sin( phase ) ) );
          vGlow = ( .13 + .87 * pulse * pulse ) * ( 1.0 - smoothstep( 12., 16., length( p ) ) ) *
            smoothstep( 2., 7., -view.z );
          gl_Position = projectionMatrix * view;
          gl_PointSize = clamp( ( 78.0 + 123.0 * night ) / max( 1., -view.z ), 2.0, 24.0 );
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float night;
        varying float vGlow;
        void main() {
          float r = 2.0 * length( gl_PointCoord - .5 );
          float light = exp( -18.0 * r * r ) + night * .24 * exp( -3.6 * r * r );
          vec3 glow = mix( vec3( 1., .83, .32 ), vec3( .82, 1., .21 ), night );
          gl_FragColor = vec4( glow * ( 1.05 + 1.32 * night ), vGlow * light );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
    super(geometry, material)
    this.name = 'meadow-lights'
    this.frustumCulled = false
    this.visible = false
  }

  update(time: number, night: number, wind: THREE.Vector2, density: number): void {
    const count = Math.floor(this.geometry.getAttribute('position').count * density)
    this.geometry.setDrawRange(0, count)
    this.visible = count > 0
    const { uniforms } = this.material
    uniforms.time.value = time
    uniforms.night.value = night
    uniforms.drift.value.copy(wind).multiplyScalar(.23)
  }
}
