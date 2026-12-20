import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { ensureVertexColors, tubeAlongPoints } from './GeometryKit.ts'

/** Position along the axis, two radii, then transverse offsets and an optional colour stop. */
type Section = readonly [number, number, number, number?, number?, number?]
type Point = readonly [number, number, number]

/** These painted parts share one layout. Preserve their indices rather than
 * expanding every ring to triangle soup and welding it again at each LOD. */
export function joinForms(parts: THREE.BufferGeometry[], name: string): THREE.BufferGeometry {
  if (parts.length === 1) {
    parts[0].name = name
    return parts[0]
  }
  try {
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]
      part.deleteAttribute('uv')
      if (!part.index) {
        parts[i] = mergeVertices(part, 1e-5)
        part.dispose()
      }
    }
    const merged = mergeGeometries(parts, false)
    if (!merged) throw new Error(`Incompatible painted surfaces: ${name}`)
    merged.name = name
    return merged
  } finally {
    for (const part of parts) part.dispose()
  }
}

/**
 * Unlike a planar armour loft, a muscle needs its normals to follow the slope
 * between sections as well as around them. Share the seam and both end poles.
 */
export function contour(color: number, sides: number, sections: readonly Section[], alongZ = false): THREE.BufferGeometry {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const tint = new THREE.Color(color)
  const vertex = (x: number, axis: number, depth: number) => {
    if (alongZ) positions.push(x, -depth, axis)
    else positions.push(x, axis, depth)
    colors.push(tint.r, tint.g, tint.b)
  }
  for (let j = 0; j < sections.length; j++) {
    const [axis, width, radius, offset = 0, shift = 0, pigment = color] = sections[j]
    tint.setHex(pigment)
    for (let i = 0; i < sides; i++) {
      const angle = i * Math.PI * 2 / sides
      vertex(shift + Math.sin(angle) * width, axis, Math.cos(angle) * radius + (alongZ ? -offset : offset))
      if (!j) continue
      const a = (j - 1) * sides + i, b = (j - 1) * sides + (i + 1) % sides
      indices.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  for (const j of [0, sections.length - 1]) {
    const [axis, , , offset = 0, shift = 0, pigment = color] = sections[j]
    const pole = positions.length / 3
    tint.setHex(pigment)
    vertex(shift, axis, alongZ ? -offset : offset)
    for (let i = 0; i < sides; i++) {
      const a = j * sides + i, b = j * sides + (i + 1) % sides
      if (j === 0) indices.push(pole, b, a)
      else indices.push(pole, a, b)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function oval(color: number, center: Point, radii: Point, sides = 7, tilt = 0): THREE.BufferGeometry {
  const shape = new THREE.SphereGeometry(1, sides, Math.max(3, Math.round(sides * .55)))
  shape.scale(...radii).rotateZ(tilt).translate(...center)
  return ensureVertexColors(shape, color)
}

export function sweep(color: number, radius: number, points: readonly Point[], tip = 1, sides = 5): THREE.BufferGeometry {
  const geometry = tubeAlongPoints(points.map(([x, y, z]) => ({ x, y, z })), {
    radius: (t) => radius * (1 + (tip - 1) * t),
    radialSegments: sides, tubularSegments: points.length - 1, capStart: true, capEnd: true,
  })
  return ensureVertexColors(geometry, color)
}
