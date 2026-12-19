import * as THREE from 'three'
import { ART_WIND_ATTRIBUTE, artVariation, createArtStream } from '../art/index.ts'
import type { ZoneId } from '../types.ts'
import type { NormalizedRegion } from './TerrainSystem.ts'
import type { WorldSurfaceField } from './WorldSurfaceField.ts'

const TILE = 64
const TINT: Record<ZoneId, number> = { forest: 0x90dabe, palace: 0xc8dbb2, neutral: 0xffde87, fort: 0xd5ac98 }
const HEIGHT: Record<ZoneId, number> = { forest: .87, palace: .72, neutral: .83, fort: .64 }

/** Transparent pixels are cut out, not blended: the two sides never sort through one another. */
export function createMeadowAtlas(): THREE.DataTexture {
  const width = TILE * 4
  const pixels = new Uint8Array(width * TILE * 2 * 4)
  const art = artVariation(419, 'wildflower-swatches')
  const petals = [0xfffcdf, 0xffb62c, 0xff6950, 0xa7a3ff]
  for (let tile = 0; tile < 8; tile++) {
    const left = tile % 4 * TILE, bottom = Math.floor(tile / 4) * TILE
    const dot = (x: number, y: number, rgb: number) => {
      x = Math.round(x)
      y = Math.round(y)
      if (x < 2 || x >= TILE - 2 || y < 2 || y >= TILE - 2) return
      const offset = ((bottom + y) * width + left + x) * 4
      pixels[offset] = rgb >> 16
      pixels[offset + 1] = rgb >> 8
      pixels[offset + 2] = rgb
      pixels[offset + 3] = 255
    }
    const sway = art.signed(8)
    for (let blade = 0; blade < 42; blade++) {
      const root = art.range(9, 55)
      const lean = (root - 32) * .32 + art.signed(9) + sway
      const height = art.range(16, blade < 18 ? 54 : 36)
      const depth = art.range(.64, 1.04)
      for (let y = 2; y <= height; y++) {
        const t = y / height
        const x = root + lean * t * t
        const r = Math.floor((47 + t * 152) * depth)
        const g = Math.floor((80 + t * 149) * depth)
        const b = Math.floor((46 + t * 63) * depth)
        const color = (r << 16) | (g << 8) | b
        dot(x, y, color)
        if (t < .75) dot(x + 1, y, color)
        if (t < .42) dot(x - 1, y, color)
      }
    }
    if (tile < 4) continue
    for (let stem = 0; stem < 3; stem++) {
      const x = 15 + 16 * stem + art.signed(4), y = art.range(33, 56)
      const lean = art.signed(8)
      for (let j = 6; j < y; j++) {
        dot(x + lean * (1 - j / y), j, 0x658731)
        dot(x + 1 + lean * (1 - j / y), j, 0xa7ce45)
      }
      const radius = art.range(3.1, 5.3)
      for (let petal = 0; petal < 6; petal++) {
        const a = petal * Math.PI / 3 + stem
        for (let i = 0; i < radius; i += .5) {
          const dx = x + i * Math.cos(a), dy = y + i * Math.sin(a) * .79
          dot(dx, dy, petals[tile - 4])
          dot(dx + 1, dy, petals[tile - 4])
          dot(dx, dy + 1, petals[tile - 4])
        }
      }
      dot(x, y, 0xf89818)
      dot(x + 1, y, 0xffcf3d)
      dot(x, y + 1, 0xffda48)
    }
  }
  // Bleed pigment under the cutout so minification doesn't put a black keyline
  // on every blade. Only opaque pixels donate; alpha and tile borders stay put.
  for (let i = 4; i < pixels.length - 4; i += 4) {
    if (pixels[i + 3]) continue
    const step = pixels[i - 1] ? -4 : pixels[i + 7] ? 4 : 0
    if (!step) continue
    pixels[i] = pixels[i + step]
    pixels[i + 1] = pixels[i + step + 1]
    pixels[i + 2] = pixels[i + step + 2]
  }
  const atlas = new THREE.DataTexture(pixels, width, TILE * 2)
  atlas.name = 'wildflower-swatches'
  atlas.colorSpace = THREE.SRGBColorSpace
  atlas.magFilter = THREE.LinearFilter
  atlas.minFilter = THREE.LinearMipmapLinearFilter
  atlas.generateMipmaps = true
  atlas.needsUpdate = true
  return atlas
}

export function createTuftGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -.6, -.11, 0, .6, -.11, 0, .62, .7, 0, -.62, .7, 0,
    0, -.11, .6, 0, -.11, -.6, 0, .7, -.62, 0, .7, .62,
  ], 3))
  const uv = [0, 0, 1, 0, 1, 1, 0, 1]
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([...uv, ...uv], 2))
  // Light from above the sward, independent of which side of the crossed blades is visible.
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array(8).fill([0, 1, 0]).flat(), 3))
  geometry.setAttribute(ART_WIND_ATTRIBUTE, new THREE.Float32BufferAttribute([
    0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, .06, 1, .06,
  ], 2))
  geometry.setIndex([0, 1, 2, 2, 3, 0, 4, 5, 6, 6, 7, 4])
  return geometry
}

export function createMeadow(
  seed: number, region: NormalizedRegion, height: (x: number, z: number) => number, field: WorldSurfaceField,
  geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial, high: boolean,
  inClearing: (x: number, z: number) => boolean,
): THREE.InstancedMesh[] {
  const { bounds, blueprint: { biome } } = region
  const grass = field.meadowGrowth(bounds)
  const stream = createArtStream(seed, `meadow:${region.id}`)
  const width = bounds.maxX - bounds.minX
  const size = width / 2
  const patches: THREE.InstancedMesh[] = []
  const attempts = Math.floor(size * size * (high ? 1.8 : .87) * (biome === 'fort' ? .16 : 1))
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3()
  const tint = new THREE.Color(TINT[biome]), color = new THREE.Color(), white = new THREE.Color()
  for (let tile = 0; tile < 4; tile++) {
    const left = bounds.minX + tile % 2 * size
    const top = bounds.minZ + Math.floor(tile / 2) * size
    const mesh = new THREE.InstancedMesh(geometry, material, attempts)
    let count = 0
    for (let i = 0; i < attempts; i++) {
      const x = left + stream.next() * size, z = top + stream.next() * size
      const growth = grass(x, z)
      if (growth <= 0 || stream.next() > .47 + growth * .53 || inClearing(x, z)) continue
      const spread = stream.range(.48, 1.16) * (biome === 'fort' ? .61 : 1)
      scale.set(spread, HEIGHT[biome] * (.44 + growth * .64) * stream.range(.65, 1.32), spread)
      matrix.makeRotationY(stream.next() * Math.PI).scale(scale).setPosition(x, height(x, z), z)
      mesh.setMatrixAt(count, matrix)
      mesh.setColorAt(count, color.copy(tint).lerp(white, stream.next() * .63)
        .multiplyScalar(.43 + .4 * growth + stream.next() * .16))
      count++
    }
    if (count === 0) {
      mesh.dispose()
      continue
    }
    mesh.count = count
    mesh.name = `dressing-cosmetic:ground-meadow:${region.id}:${tile}`
    mesh.userData.cameraPassThrough = true
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    mesh.boundingSphere!.radius += .4
    patches.push(mesh)
  }
  return patches
}
