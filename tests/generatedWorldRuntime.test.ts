import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import {
  createGeneratedEncounterPlan,
  createGeneratedEncounterPlans,
  getBlueprintRegionBounds,
  getSiteWorldPosition2D,
  isInsideRegionWater,
} from '../src/game/content/registry.ts'
import type { Faction } from '../src/game/types.ts'
import { StylizedArtLibrary, hasStylizedShader } from '../src/game/art/index.ts'
import { resolveVisualPolicy } from '../src/game/visualPolicy.ts'
import { GeneratedWorldRuntime } from '../src/game/world/GeneratedWorldRuntime.ts'
import { generateWorld } from '../src/game/world/WorldGenerator.ts'
import type {
  RegionId,
  WorldBlueprint,
  WorldRegion,
} from '../src/game/world/worldTypes.ts'

const RUNTIME_OPTIONS = {
  terrainResolution: 6,
  decorationDensity: 0.35,
} as const

function createRuntime(
  seed: string | number,
  // Annotated, not inferred: `RUNTIME_OPTIONS` is `as const`, so the default's type is
  // the literal `0.35` and every caller passing 1 or 0 is a type error. Nothing caught it
  // because no tsconfig includes `tests/`.
  decorationDensity: number = RUNTIME_OPTIONS.decorationDensity,
) {
  const scene = new THREE.Scene()
  const blueprint = generateWorld(seed)
  const runtime = new GeneratedWorldRuntime(
    scene,
    blueprint,
    { ...RUNTIME_OPTIONS, decorationDensity },
  )
  return { scene, blueprint, runtime }
}

function regionAt(
  blueprint: WorldBlueprint,
  x: number,
  y: number,
): WorldRegion {
  const region = blueprint.regions.find(
    (candidate) =>
      candidate.coordinate.x === x && candidate.coordinate.y === y,
  )
  assert.ok(region)
  return region
}

function sceneRegionRoots(scene: THREE.Scene): THREE.Group[] {
  return scene.children.filter(
    (child): child is THREE.Group =>
      child instanceof THREE.Group &&
      child.userData.generatedWorldRegionId !== undefined,
  )
}

function colliderIds(runtime: GeneratedWorldRuntime): string[] {
  return runtime.collision
    .queryBounds(runtime.bounds)
    .map((collider) => collider.id)
    .sort()
}

function cosmeticRenderCount(scene: THREE.Scene): number {
  let count = 0
  scene.traverse((object) => {
    if (
      object instanceof THREE.InstancedMesh &&
      object.name.startsWith('dressing-cosmetic:')
    ) {
      count += object.count
    }
  })
  return count
}

function regionRoot(
  scene: THREE.Scene,
  regionId: RegionId,
): THREE.Group | undefined {
  return sceneRegionRoots(scene).find(
    (root) => root.userData.generatedWorldRegionId === regionId,
  )
}

function materialMap(object: THREE.Object3D | undefined): THREE.Texture | null {
  assert.ok(object instanceof THREE.Mesh)
  const material = Array.isArray(object.material)
    ? object.material[0]
    : object.material
  assert.ok(material instanceof THREE.MeshStandardMaterial)
  return material.map
}

function renderedTerrainHeight(
  terrain: THREE.Mesh,
  x: number,
  z: number,
): number {
  const position = terrain.geometry.getAttribute('position')
  const index = terrain.geometry.getIndex()
  assert.ok(index)
  for (let offset = 0; offset < index.count; offset += 3) {
    const first = index.getX(offset)
    const second = index.getX(offset + 1)
    const third = index.getX(offset + 2)
    const ax = position.getX(first)
    const az = position.getZ(first)
    const bx = position.getX(second)
    const bz = position.getZ(second)
    const cx = position.getX(third)
    const cz = position.getZ(third)
    const denominator = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
    if (Math.abs(denominator) <= Number.EPSILON) continue
    const firstWeight =
      ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / denominator
    const secondWeight =
      ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / denominator
    const thirdWeight = 1 - firstWeight - secondWeight
    if (
      firstWeight < -0.0001 ||
      secondWeight < -0.0001 ||
      thirdWeight < -0.0001
    ) {
      continue
    }
    return (
      position.getY(first) * firstWeight +
      position.getY(second) * secondWeight +
      position.getY(third) * thirdWeight
    )
  }
  assert.fail(`Could not sample rendered terrain at (${x}, ${z})`)
}

function assertSurfaceFollowsRenderedTerrain(
  surface: THREE.Mesh,
  terrain: THREE.Mesh,
  heightOffset: number,
  indexed = true,
): void {
  assert.equal(surface.geometry.type, 'BufferGeometry')
  const position = surface.geometry.getAttribute('position')
  const index = surface.geometry.getIndex()
  assert.ok(position.count >= 6)
  if (indexed) assert.ok(index)
  assert.ok((index?.count ?? position.count) > 0)
  surface.updateWorldMatrix(true, false)
  const worldPoint = new THREE.Vector3()
  const assertPoint = (x: number, y: number, z: number, label: string): void => {
    worldPoint.set(x, y, z).applyMatrix4(surface.matrixWorld)
    assert.ok(
      Math.abs(worldPoint.y - renderedTerrainHeight(terrain, worldPoint.x, worldPoint.z) - heightOffset) <
        0.002,
      `${surface.name} ${label} is not projected onto rendered terrain`,
    )
  }
  for (let vertex = 0; vertex < position.count; vertex += 1) {
    assertPoint(
      position.getX(vertex),
      position.getY(vertex),
      position.getZ(vertex),
      `vertex ${vertex}`,
    )
  }
  for (let offset = 0; offset < (index?.count ?? position.count); offset += 3) {
    const first = index ? index.getX(offset) : offset
    const second = index ? index.getX(offset + 1) : offset + 1
    const third = index ? index.getX(offset + 2) : offset + 2
    assertPoint(
      (position.getX(first) + position.getX(second) + position.getX(third)) /
        3,
      (position.getY(first) + position.getY(second) + position.getY(third)) /
        3,
      (position.getZ(first) + position.getZ(second) + position.getZ(third)) /
        3,
      `triangle ${offset / 3}`,
    )
  }
}

function expectedNeighborhood(
  blueprint: WorldBlueprint,
  focus: WorldRegion,
  radius: number,
  cardinal: boolean,
): RegionId[] {
  return blueprint.regions
    .filter((region) => {
      const dx = Math.abs(region.coordinate.x - focus.coordinate.x)
      const dy = Math.abs(region.coordinate.y - focus.coordinate.y)
      return cardinal ? dx + dy <= radius : Math.max(dx, dy) <= radius
    })
    .map((region) => region.id)
    .sort()
}

test('generated scene regions stream a 3x3 visible and cardinal simulated neighborhood', () => {
  const { scene, blueprint, runtime } = createRuntime('runtime-streaming')
  const centerRegion = regionAt(blueprint, 2, 2)
  const center = runtime.getRegionCenter(centerRegion.id)
  assert.ok(center)

  runtime.update({ deltaSeconds: 1 / 60, focus: center })
  assert.deepEqual(
    [...runtime.regions.getVisibleRegionIds()].sort(),
    expectedNeighborhood(blueprint, centerRegion, 1, false),
  )
  assert.deepEqual(
    [...runtime.regions.getSimulatedRegionIds()].sort(),
    expectedNeighborhood(blueprint, centerRegion, 1, true),
  )
  assert.equal(sceneRegionRoots(scene).length, 9)
  assert.ok(
    sceneRegionRoots(scene).every(
      (root) =>
        root.parent === scene &&
        root.name.startsWith('generated-region:'),
    ),
  )

  const initialRoots = new Map(
    sceneRegionRoots(scene).map((root) => [
      root.userData.generatedWorldRegionId as RegionId,
      root,
    ]),
  )
  const eastRegion = regionAt(blueprint, 3, 2)
  const east = runtime.getRegionCenter(eastRegion.id)
  assert.ok(east)
  runtime.update({ deltaSeconds: 1 / 30, focus: east })

  const nextRoots = new Map(
    sceneRegionRoots(scene).map((root) => [
      root.userData.generatedWorldRegionId as RegionId,
      root,
    ]),
  )
  assert.deepEqual(
    [...nextRoots.keys()].sort(),
    expectedNeighborhood(blueprint, eastRegion, 1, false),
  )
  for (const [regionId, root] of initialRoots) {
    if (nextRoots.has(regionId)) assert.equal(nextRoots.get(regionId), root)
    else assert.equal(root.parent, null)
  }
  assert.equal(runtime.getDebugSnapshot().sceneRegionRootCount, 9)
  runtime.dispose()
})

test('generated world bounds are centered and site positions belong to their regions', () => {
  const { blueprint, runtime } = createRuntime('runtime-positioning')
  assert.deepEqual(runtime.bounds, {
    minX: -200,
    maxX: 200,
    minZ: -200,
    maxZ: 200,
  })
  assert.deepEqual(blueprint.origin, { x: -200, z: -200 })
  assert.equal(blueprint.regionSize, 80)

  for (const faction of ['elf', 'guard', 'villain'] as const) {
    for (const [siteId, position] of [
      [blueprint.starts[faction], runtime.getStartPosition(faction)],
      [blueprint.finales[faction], runtime.getFinalePosition(faction)],
    ] as const) {
      const site = blueprint.sites.find((candidate) => candidate.id === siteId)
      assert.ok(site)
      assert.equal(runtime.getRegionIdAt(position.x, position.z), site.regionId)
      assert.ok(Number.isFinite(position.y))
      assert.equal(position.y, runtime.sampleHeight(position.x, position.z))
      const bounds = runtime.getRegionBounds(site.regionId)
      assert.ok(bounds)
      assert.ok(position.x >= bounds.minX && position.x <= bounds.maxX)
      assert.ok(position.z >= bounds.minZ && position.z <= bounds.maxZ)
    }
  }

  const center = runtime.getRegionCenter(regionAt(blueprint, 2, 2).id)
  assert.ok(center)
  assert.ok(Number.isFinite(center.y))
  runtime.dispose()
})

/**
 * Roadmap 1.5 — the same question asked of a river that turns.
 *
 * A square where the macro river changes column carries an L of water: in from the edge it
 * came by, out by the edge it leaves by. That is a real barrier in two directions rather
 * than one, and it is the thing that would strand a run if it were drawn but not collided,
 * or collided but not drawn. Seeds are searched rather than pinned, so the case is found
 * however the meander moves.
 */
test('a river that turns blocks both of its legs, and its ford still opens', () => {
  let checkedBend = 0
  let checkedFord = 0
  for (let seed = 0; seed < 12 && (checkedBend === 0 || checkedFord === 0); seed += 1) {
    const { blueprint, runtime } = createRuntime(seed)
    try {
      const regionById = new Map(blueprint.regions.map((region) => [region.id, region]))
      const rows = new Map<number, string[]>()
      for (const regionId of blueprint.river.regionPath) {
        const row = regionById.get(regionId)?.coordinate.y ?? -1
        rows.set(row, [...(rows.get(row) ?? []), regionId])
      }
      const bendRegionId = [...rows.values()].find((ids) => ids.length > 1)?.[0]
      if (bendRegionId && checkedBend === 0) {
        const centre = runtime.getRegionCenter(bendRegionId)
        assert.ok(centre)
        runtime.update({ deltaSeconds: 0, focus: centre })
        // The turning square's entry leg comes down from the north edge, so a crossing that
        // walks north of the centre meets water whichever way it is travelling.
        const acrossTheEntry = runtime.collision.resolveMovement(
          { x: centre.x - 9, z: centre.z - 14 },
          { x: centre.x + 9, z: centre.z - 14 },
          0.45,
        )
        assert.equal(
          acrossTheEntry.blocked,
          true,
          `seed ${seed}: ${bendRegionId} let a crossing through its entry leg`,
        )
        assert.ok(acrossTheEntry.collisionIds.some((id) => id.startsWith('water:')))
        // And no bridge is ever built on a turning square, which is the invariant that
        // keeps that barrier honest rather than a trap.
        assert.equal(
          blueprint.bridges.some((bridge) => bridge.regionId === bendRegionId),
          false,
          `seed ${seed}: ${bendRegionId} carries a bridge over a turn`,
        )
        checkedBend += 1
      }

      const fordRegionId = blueprint.bridges[0]?.regionId
      if (fordRegionId && checkedFord === 0) {
        const centre = runtime.getRegionCenter(fordRegionId)
        assert.ok(centre)
        runtime.update({ deltaSeconds: 0, focus: centre })
        const crossing = runtime.collision.resolveMovement(
          { x: centre.x - 9, z: centre.z },
          { x: centre.x + 9, z: centre.z },
          0.45,
        )
        assert.ok(
          crossing.x > centre.x + 8,
          `seed ${seed}: the ford at ${fordRegionId} did not open`,
        )
        checkedFord += 1
      }
    } finally {
      runtime.dispose()
    }
  }
  assert.equal(checkedBend, 1, 'no seed in the first twelve produced a river that turns')
  assert.equal(checkedFord, 1, 'no seed in the first twelve produced a bridge')
})

test('river water blocks ordinary crossings while bridge gaps remain traversable', () => {
  const { blueprint, runtime } = createRuntime('generated-runtime-test')
  const bridgedRegionId = blueprint.bridges[0]?.regionId
  const bridgeRegionIds = new Set(
    blueprint.bridges.map((bridge) => bridge.regionId),
  )
  const blockedRegionId = blueprint.river.regionPath.find(
    (regionId) => !bridgeRegionIds.has(regionId),
  )
  assert.ok(bridgedRegionId)
  assert.ok(blockedRegionId)

  const bridgeCenter = runtime.getRegionCenter(bridgedRegionId)
  assert.ok(bridgeCenter)
  runtime.update({ deltaSeconds: 0, focus: bridgeCenter })
  assert.equal(
    runtime.collision.overlapsCircle(
      bridgeCenter.x,
      bridgeCenter.z,
      0.45,
    ),
    false,
  )
  const bridgeCrossing = runtime.collision.resolveMovement(
    { x: bridgeCenter.x - 9, z: bridgeCenter.z },
    { x: bridgeCenter.x + 9, z: bridgeCenter.z },
    0.45,
  )
  assert.ok(bridgeCrossing.x > bridgeCenter.x + 8)
  assert.equal(
    bridgeCrossing.collisionIds.some((id) => id.startsWith('water:')),
    false,
  )

  const blockedCenter = runtime.getRegionCenter(blockedRegionId)
  assert.ok(blockedCenter)
  runtime.update({ deltaSeconds: 0, focus: blockedCenter })
  assert.equal(
    runtime.collision.overlapsCircle(
      blockedCenter.x,
      blockedCenter.z,
      0.45,
    ),
    true,
  )
  const blockedCrossing = runtime.collision.resolveMovement(
    { x: blockedCenter.x - 9, z: blockedCenter.z },
    { x: blockedCenter.x + 9, z: blockedCenter.z },
    0.45,
  )
  assert.equal(blockedCrossing.blocked, true)
  assert.ok(
    blockedCrossing.collisionIds.some((id) => id.startsWith('water:')),
  )
  runtime.dispose()
})

test('road and river surfaces form continuous terrain-projected ribbons', () => {
  const { scene, blueprint, runtime } = createRuntime(3_427_774_947)
  // Roadmap 1.5 — the macro river meanders, so consecutive river squares are not always
  // stacked north-to-south. The shared-boundary assertion below needs a vertical pair, and
  // the ribbon assertions need a square that has a road *and* enough relief for following
  // the ground to be visible, so this picks the hilliest roaded vertical pair rather than a
  // fixed index. One vertical pair always exists: the ford row's step south never jogs.
  const regionOf = (regionId: string) =>
    blueprint.regions.find((candidate) => candidate.id === regionId)
  const hasRoad = (regionId: string): boolean =>
    blueprint.roads.segments.some(
      (segment) => segment.fromRegionId === regionId || segment.toRegionId === regionId,
    )
  const verticalPairs = blueprint.river.regionPath
    .map((regionId, index) => ({ regionId, next: blueprint.river.regionPath[index + 1] }))
    .filter((pair) => {
      const first = regionOf(pair.regionId)
      const second = regionOf(pair.next)
      return (
        !!first &&
        !!second &&
        first.coordinate.x === second.coordinate.x &&
        second.coordinate.y === first.coordinate.y + 1 &&
        hasRoad(pair.regionId)
      )
    })
    .sort(
      (first, second) =>
        (regionOf(second.regionId)?.heightProfile.relief ?? 0) -
        (regionOf(first.regionId)?.heightProfile.relief ?? 0),
    )
  assert.ok(verticalPairs.length > 0)
  const northRegionId = verticalPairs[0].regionId
  const southRegionId = verticalPairs[0].next
  assert.ok(northRegionId)
  assert.ok(southRegionId)
  const focus = runtime.getRegionCenter(northRegionId)
  assert.ok(focus)
  runtime.update({ deltaSeconds: 0, focus })

  const northRoot = regionRoot(scene, northRegionId)
  const southRoot = regionRoot(scene, southRegionId)
  assert.ok(northRoot)
  assert.ok(southRoot)
  const northRiver = northRoot.getObjectByName(`river:${northRegionId}`)
  const southRiver = southRoot.getObjectByName(`river:${southRegionId}`)
  assert.ok(northRiver instanceof THREE.Mesh)
  assert.ok(southRiver instanceof THREE.Mesh)
  const roadSurfaces = northRoot.children.filter(
    (child): child is THREE.Mesh =>
      child instanceof THREE.Mesh && child.name.startsWith(`road:${northRegionId}:`),
  )
  assert.ok(roadSurfaces.length > 0)
  const roadHeights = roadSurfaces.flatMap((surface) => {
    const position = surface.geometry.getAttribute('position')
    return Array.from({ length: position.count }, (_, index) =>
      position.getY(index),
    )
  })
  assert.ok(Math.max(...roadHeights) - Math.min(...roadHeights) > 3)

  const northTerrain = northRoot.getObjectByName(`terrain:${northRegionId}`)
  const southTerrain = southRoot.getObjectByName(`terrain:${southRegionId}`)
  assert.ok(northTerrain instanceof THREE.Mesh)
  assert.ok(southTerrain instanceof THREE.Mesh)
  for (const surface of [northRiver, ...roadSurfaces]) {
    assertSurfaceFollowsRenderedTerrain(
      surface,
      northTerrain,
      surface.name.startsWith('river:') ? 0.1 : 0.14,
    )
  }
  assertSurfaceFollowsRenderedTerrain(southRiver, southTerrain, 0.1)

  const northBounds = runtime.getRegionBounds(northRegionId)
  assert.ok(northBounds)
  const boundaryZ = northBounds.maxZ
  const boundaryVertices = (
    mesh: THREE.Mesh,
    axis: 'x' | 'z',
    boundary: number,
  ): Array<[number, number]> => {
    const position = mesh.geometry.getAttribute('position')
    const vertices = new Map<string, [number, number]>()
    for (let index = 0; index < position.count; index += 1) {
      const boundaryCoordinate =
        axis === 'x' ? position.getX(index) : position.getZ(index)
      if (Math.abs(boundaryCoordinate - boundary) >= 0.001) continue
      const vertex: [number, number] = [
        Number(
          (axis === 'x'
            ? position.getZ(index)
            : position.getX(index)
          ).toFixed(4),
        ),
        Number(position.getY(index).toFixed(4)),
      ]
      vertices.set(vertex.join(':'), vertex)
    }
    return [...vertices.values()].sort((first, second) => first[0] - second[0])
  }
  assert.deepEqual(
    boundaryVertices(northRiver, 'z', boundaryZ),
    boundaryVertices(southRiver, 'z', boundaryZ),
  )

  const region = blueprint.regions.find(
    (candidate) => candidate.id === northRegionId,
  )
  assert.ok(region)
  const direction = roadSurfaces[0].name.split(':').at(-1)
  assert.ok(direction)
  const offsets: Record<string, [number, number]> = {
    north: [0, -1],
    south: [0, 1],
    east: [1, 0],
    west: [-1, 0],
  }
  const opposites: Record<string, string> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east',
  }
  const offset = offsets[direction]
  assert.ok(offset)
  const adjacentRegion = regionAt(
    blueprint,
    region.coordinate.x + offset[0],
    region.coordinate.y + offset[1],
  )
  const adjacentRoot = regionRoot(scene, adjacentRegion.id)
  assert.ok(adjacentRoot)
  const adjacentRoad = adjacentRoot.getObjectByName(
    `road:${adjacentRegion.id}:${opposites[direction]}`,
  )
  assert.ok(adjacentRoad instanceof THREE.Mesh)
  const roadAxis = direction === 'east' || direction === 'west' ? 'x' : 'z'
  const roadBoundary =
    direction === 'east'
      ? northBounds.maxX
      : direction === 'west'
        ? northBounds.minX
        : direction === 'north'
          ? northBounds.minZ
          : northBounds.maxZ
  assert.deepEqual(
    boundaryVertices(roadSurfaces[0], roadAxis, roadBoundary),
    boundaryVertices(adjacentRoad, roadAxis, roadBoundary),
  )
  runtime.dispose()
})

test('enhanced world surfaces preserve physical ribbons, colliders and projected court support', () => {
  const blueprint = generateWorld(20260906)
  const scene = new THREE.Scene(), originalScene = new THREE.Scene()
  const art = new StylizedArtLibrary({
    enhanced: true, ink: { player: 0x111111, enemy: 0x111111, interactable: 0x111111, landmark: 0x111111 },
  })
  const original = new GeneratedWorldRuntime(originalScene, blueprint)
  const enhanced = new GeneratedWorldRuntime(scene, blueprint, {
    art, visualPolicy: resolveVisualPolicy({ visualMode: 'enhanced' }),
  })
  let ribbons = 0, courts = 0, contacts = 0, reeds = 0
  try {
    for (const region of blueprint.regions.filter((r) => r.biome === 'palace' ||
      blueprint.bridges.some((b) => b.regionId === r.id))) {
      const focus = original.getRegionCenter(region.id)!
      original.update({ deltaSeconds: 0, focus }); enhanced.update({ deltaSeconds: 0, focus })
      assert.deepEqual(enhanced.collision.queryBounds(enhanced.bounds), original.collision.queryBounds(original.bounds))
      const root = regionRoot(scene, region.id)!
      const terrain = root.getObjectByName(`terrain:${region.id}`)
      assert.ok(terrain instanceof THREE.Mesh)
      for (const surface of root.children) {
        if (!(surface instanceof THREE.Mesh)) continue
        if (surface.name.startsWith('road:') || surface.name.startsWith('river:')) {
          const old = originalScene.getObjectByName(surface.name)
          assert.ok(old instanceof THREE.Mesh)
          assert.deepEqual(surface.geometry.getAttribute('position').array, old.geometry.getAttribute('position').array)
          assert.deepEqual(surface.geometry.index?.array, old.geometry.index?.array)
          assertSurfaceFollowsRenderedTerrain(surface, terrain, surface.name.startsWith('river:') ? 0.1 : 0)
          if (surface.name.startsWith('river:')) {
            const map = materialMap(surface)
            assert.ok(map)
            map.updateMatrix()
            const uv = surface.geometry.getAttribute('uv')
            const across = Array.from({ length: uv.count }, (_, i) =>
              new THREE.Vector2().fromBufferAttribute(uv, i).applyMatrix3(map.matrix).x)
            assert.ok(Math.abs(Math.min(...across)) < 1e-5 && Math.abs(Math.max(...across) - 1) < 1e-5,
              'the shoreline shader must read the entire river as one bank-to-bank interval')
          }
          ribbons++
        }
        if (surface instanceof THREE.InstancedMesh && surface.name.startsWith('dressing-cosmetic:reeds:')) {
          const matrix = new THREE.Matrix4()
          for (let i = 0; i < surface.count; i++) {
            surface.getMatrixAt(i, matrix)
            const { x, z } = new THREE.Vector3().setFromMatrixPosition(matrix)
            assert.notEqual(enhanced.surfaces!.sample(x, z).material, 'bridge', 'reeds must not grow through the deck')
            reeds++
          }
        }
        if (surface.name.startsWith('paving:')) {
          assertSurfaceFollowsRenderedTerrain(surface, terrain, 0, false)
          if (courts === 0) {
            const detached = surface.geometry.clone().translate(0, 0.3, 0)
            try {
              assert.throws(() => assertSurfaceFollowsRenderedTerrain(
                new THREE.Mesh(detached, surface.material), terrain, 0, false,
              ), /not projected/)
            } finally { detached.dispose() }
          }
          courts++
        }
      }
      root.traverse((object) => {
        if (!object.name.startsWith('water-contact:') || !(object instanceof THREE.Mesh)) return
        assert.equal(object.parent?.parent instanceof THREE.LOD, true)
        assert.equal((object.parent!.parent as THREE.LOD).levels[0].object, object.parent)
        contacts++
      })
      for (const density of [0, 0.55, 1]) {
        enhanced.setDecorationDensity(density)
        assert.deepEqual(enhanced.collision.queryBounds(enhanced.bounds), original.collision.queryBounds(original.bounds))
      }
    }
    assert.ok(ribbons > 0 && courts > 0 && contacts > 0 && reeds > 0)
  } finally {
    original.dispose(); enhanced.dispose(); art.dispose()
  }
})

test('enhanced road and paving receivers do not bury the joined-opening contact discs', () => {
  const scene = new THREE.Scene()
  const art = new StylizedArtLibrary({
    enhanced: true, ink: { player: 0x111111, enemy: 0x111111, interactable: 0x111111, landmark: 0x111111 },
  })
  const runtime = new GeneratedWorldRuntime(scene, generateWorld(20260906), {
    art, visualPolicy: resolveVisualPolicy({ visualMode: 'enhanced', visualQuality: 'balanced' }),
  })
  // Actual roots in the joined 8823c17 guard opening, not a flat synthetic floor.
  const subjects = [
    { id: 'player', x: 161.8642216574657, z: -162.05014414416382, scale: 1 },
    { id: 'soldier', x: 158.6642216574657, z: -158.65014414416382, scale: 1 },
    { id: 'archer', x: 165.06422165746568, z: -158.65014414416382, scale: 0.94 },
    { id: 'rear-soldier', x: 161.8642216574657, z: -156.55014414416382, scale: 1 },
  ]
  try {
    runtime.update({ focus: subjects[0], deltaSeconds: 0 })
    scene.updateMatrixWorld(true)
    const receivers: THREE.Mesh[] = []
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh &&
          /^(terrain|road|paving):/.test(object.name)) receivers.push(object)
    })
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0))
    let roadHits = 0, pavingHits = 0
    for (const subject of subjects) {
      const root = new THREE.Group()
      const shadow = art.createContactShadow()
      root.position.set(subject.x, runtime.sampleHeight(subject.x, subject.z), subject.z)
      root.scale.setScalar(subject.scale)
      root.add(shadow)
      root.updateMatrixWorld(true)
      const contact = shadow.getWorldPosition(new THREE.Vector3())
      ray.ray.origin.set(subject.x, contact.y + 10, subject.z)
      const hits = ray.intersectObjects(receivers, false)
      assert.ok(hits.some((hit) => hit.object.name.startsWith('terrain:')))
      for (const hit of hits) {
        if (hit.object.name.startsWith('road:')) roadHits++
        if (hit.object.name.startsWith('paving:')) pavingHits++
        assert.ok(hit.point.y < contact.y - 0.001,
          `${subject.id}: ${hit.object.name} at ${hit.point.y} buries contact at ${contact.y}`)
        const source = hit.object
        assert.ok(source instanceof THREE.Mesh && source.material instanceof THREE.MeshStandardMaterial)
        assert.equal(hasStylizedShader(source.material), true)
        assert.equal(source.material.depthTest, true)
        assert.equal(source.material.depthWrite, true)
        if (/^(road|paving):/.test(source.name)) {
          assert.equal(source.material.polygonOffset, true)
          assert.equal(source.material.polygonOffsetFactor, 0, 'a slope-dependent bias can swallow small soles')
          assert.equal(source.material.polygonOffsetUnits, source.name.startsWith('road:') ? -8 : -16)
        } else assert.equal(source.material.polygonOffset, false, 'the shared terrain must not inherit road bias')
      }
    }
    assert.ok(roadHits > 0 && pavingHits > 0, 'the probe must exercise both overlay populations')
    const roads = receivers.filter((mesh) => mesh.name.startsWith('road:'))
    const terrains = receivers.filter((mesh) => mesh.name.startsWith('terrain:'))
    const roadMaterial = roads[0].material, terrainMaterial = terrains[0].material
    assert.ok(roadMaterial instanceof THREE.MeshStandardMaterial && terrainMaterial instanceof THREE.MeshStandardMaterial)
    assert.ok(roads.every((mesh) => mesh.material === roadMaterial), 'one scoped material, not one per region')
    assert.notEqual(roadMaterial, terrainMaterial, 'road depth bias must not mutate the shared terrain')
    assert.notEqual(roadMaterial.customProgramCacheKey(), terrainMaterial.customProgramCacheKey(),
      'wheel tracks and meadow ground share a map, not a shader program')
    assert.equal(roadMaterial.map, terrainMaterial.map, 'the new material borrows the existing world texture')
    assert.ok(roadMaterial.map)
    let materialDisposals = 0, textureDisposals = 0
    roadMaterial.addEventListener('dispose', () => { materialDisposals++ })
    roadMaterial.map.addEventListener('dispose', () => { textureDisposals++ })
    runtime.dispose()
    assert.equal(materialDisposals, 1)
    assert.equal(textureDisposals, 1, 'the shared map has one runtime owner despite two materials')
  } finally { runtime.dispose(); art.dispose() }
})

test('meadow roots follow visible triangles and survive density changes and a streaming round trip', () => {
  const scene = new THREE.Scene(), blueprint = generateWorld(20260906)
  const art = new StylizedArtLibrary({ enhanced: true, ink: { player: 0, enemy: 0, interactable: 0, landmark: 0 } })
  const world = new GeneratedWorldRuntime(scene, blueprint, { art, visualPolicy: resolveVisualPolicy({}), decorationDensity: 1 })
  try {
    const start = world.getStartPosition('elf')
    world.update({ focus: start, deltaSeconds: 0 })
    const id = world.currentRegionId!
    const root = regionRoot(scene, id)!
    const terrain = root.getObjectByName(`terrain:${id}`)
    assert.ok(terrain instanceof THREE.Mesh)
    const patches = root.children.filter((mesh): mesh is THREE.InstancedMesh =>
      mesh instanceof THREE.InstancedMesh && mesh.name.startsWith('dressing-cosmetic:ground-meadow:'))
    assert.ok(patches.length > 1)
    const map = materialMap(patches[0])
    assert.ok(map instanceof THREE.DataTexture)
    const matrix = new THREE.Matrix4(), point = new THREE.Vector3()
    const normal = new THREE.Vector3()
    for (const patch of patches) {
      assert.ok(patch.count > 0 && patch.count <= patch.instanceMatrix.count)
      assert.equal(materialMap(patch), map)
      for (let i = 0; i < patch.count; i += 37) {
        patch.getMatrixAt(i, matrix)
        point.setFromMatrixPosition(matrix)
        assert.ok(Math.abs(point.y - renderedTerrainHeight(terrain, point.x, point.z)) < 1e-4)
        const height = world.projectGroundMarker(point.x, point.z, normal)
        assert.ok(height !== undefined && Math.abs(point.y - height) < 1e-4)
        assert.ok(normal.y > 0 && Math.abs(normal.length() - 1) < 1e-6)
        const surface = world.surfaces!.sample(point.x, point.z)
        assert.ok(surface.road < .9 && surface.material !== 'bridge' && surface.material !== 'water')
      }
    }
    const grove = root.getObjectByName(`dressing-cosmetic:fir-grove:${id}`)
    assert.ok(grove instanceof THREE.InstancedMesh)
    const original = patches[0], count = original.count
    const before = original.instanceMatrix.array.slice(0, count * 16)
    const colliders = colliderIds(world)
    world.setDecorationDensity(0)
    assert.ok([grove, ...patches].every((mesh) => !mesh.visible && mesh.count === 0))
    world.setDecorationDensity(.5)
    assert.equal(original.count, Math.floor(count / 2))
    assert.deepEqual(colliderIds(world), colliders)
    let released = 0
    original.addEventListener('dispose', () => { released++ })
    world.update({ focus: world.getRegionCenter(regionAt(blueprint, 2, 2).id)!, deltaSeconds: 0 })
    assert.equal(released, 1)
    assert.equal(world.projectGroundMarker(start.x, start.z, normal), undefined)
    world.setDecorationDensity(1)
    world.update({ focus: start, deltaSeconds: 0 })
    const rebuilt = scene.getObjectByName(original.name)
    assert.ok(rebuilt instanceof THREE.InstancedMesh)
    assert.equal(rebuilt.count, count)
    assert.deepEqual(rebuilt.instanceMatrix.array.slice(0, count * 16), before)
    assert.equal(materialMap(rebuilt), map)
    let disposed = 0
    map.addEventListener('dispose', () => { disposed++ })
    world.dispose()
    assert.equal(disposed, 1)
  } finally { world.dispose(); art.dispose() }
})

test('map markers reveal discovered sites and current region without global spoilers', () => {
  const { blueprint, runtime } = createRuntime('runtime-discovery')
  assert.deepEqual(runtime.getMarkers(), [])

  const centerRegion = regionAt(blueprint, 2, 2)
  const center = runtime.getRegionCenter(centerRegion.id)
  assert.ok(center)
  runtime.update({ deltaSeconds: 0, focus: center })
  const firstMarkers = runtime.getMarkers()
  const discovered = new Set(runtime.discoveredRegionIds)
  assert.ok(
    firstMarkers.some(
      (marker) =>
        marker.kind === 'current-region' &&
        marker.regionId === centerRegion.id,
    ),
  )
  assert.ok(
    firstMarkers
      .filter((marker) => marker.kind !== 'current-region')
      .every(
        (marker) =>
          marker.regionId !== undefined && discovered.has(marker.regionId),
      ),
  )

  const elfStartId = blueprint.starts.elf
  const elfStartSite = blueprint.sites.find((site) => site.id === elfStartId)
  assert.ok(elfStartSite)
  assert.equal(discovered.has(elfStartSite.regionId), false)
  assert.equal(
    firstMarkers.some((marker) => marker.id === `site:${elfStartId}`),
    false,
  )

  const elfStart = runtime.getStartPosition('elf')
  runtime.update({ deltaSeconds: 0, focus: elfStart })
  assert.ok(
    runtime
      .getMarkers()
      .some((marker) => marker.id === `site:${elfStartId}`),
  )
  runtime.dispose()
})

test('streamed regions retain textured surfaces, composite trees, and ground cover', () => {
  const { scene, blueprint, runtime } = createRuntime(
    'runtime-surface-detail',
    1,
  )
  const forestRegion = blueprint.regions.find(
    (region) => region.biome === 'forest',
  )
  assert.ok(forestRegion)
  const forestCenter = runtime.getRegionCenter(forestRegion.id)
  assert.ok(forestCenter)
  runtime.update({ deltaSeconds: 0, focus: forestCenter })

  const forestRoot = regionRoot(scene, forestRegion.id)
  assert.ok(forestRoot)
  const terrain = forestRoot.getObjectByName(`terrain:${forestRegion.id}`)
  assert.ok(terrain instanceof THREE.Mesh)
  assert.ok(terrain.geometry.getAttribute('uv'))
  const terrainTexture = materialMap(terrain)
  assert.ok(terrainTexture instanceof THREE.DataTexture)
  assert.equal(terrainTexture.wrapS, THREE.RepeatWrapping)
  assert.equal(terrainTexture.wrapT, THREE.RepeatWrapping)
  const textureBytes = terrainTexture.image.data as Uint8Array
  assert.ok(new Set(textureBytes).size > 8)

  // §08 — dressing moved from a four-slot material array with a bark texture to one
  // shared vertex-coloured material per biome. The colour that used to come from a
  // 64x64 canvas is baked into the geometry now: no sampler, no texture memory, and
  // it survives instancing. The ink shell shares the source instance matrix, so an
  // outlined forest is still one extra draw call.
  const trees = forestRoot.getObjectByName(
    `dressing-structural:${forestRegion.id}`,
  )
  assert.ok(trees instanceof THREE.InstancedMesh)
  assert.ok(!Array.isArray(trees.material))
  assert.ok(trees.material instanceof THREE.MeshStandardMaterial)
  assert.equal(trees.material.vertexColors, true)
  assert.ok(trees.geometry.getAttribute('color'))
  assert.ok(trees.geometry.getAttribute('outlineNormal'))

  // §10 — a forest is no longer one repeated silhouette. The primary species is the
  // structural, colliding, inked one; the rest are cosmetic instanced kinds drawn
  // from the same per-biome dressing plan.
  const dressingKinds = forestRoot.children.filter(
    (child): child is THREE.InstancedMesh =>
      child instanceof THREE.InstancedMesh &&
      (child.name.startsWith('dressing-structural:') ||
        child.name.startsWith('dressing-cosmetic:tree-') ||
        child.name.startsWith('dressing-cosmetic:under-')),
  )
  assert.ok(dressingKinds.length >= 3)
  assert.equal(
    new Set(dressingKinds.map((mesh) => mesh.geometry.uuid)).size,
    dressingKinds.length,
  )
  for (const mesh of dressingKinds) {
    assert.ok(
      mesh.geometry.getAttribute('color'),
      `${mesh.name} is drawn with a vertex-coloured material and would render black`,
    )
  }

  const grass = forestRoot.getObjectByName(
    `dressing-cosmetic:ground-grass:${forestRegion.id}`,
  )
  const ferns = forestRoot.getObjectByName(
    `dressing-cosmetic:ground-fern:${forestRegion.id}`,
  )
  assert.ok(grass instanceof THREE.InstancedMesh)
  assert.ok(ferns instanceof THREE.InstancedMesh)
  assert.ok(grass.count > 0)
  assert.ok(ferns.count > 0)

  const stronghold = blueprint.sites.find(
    (site) => site.kind === 'final-stronghold',
  )
  assert.ok(stronghold)
  const strongholdCenter = runtime.getRegionCenter(stronghold.regionId)
  assert.ok(strongholdCenter)
  runtime.update({ deltaSeconds: 0, focus: strongholdCenter })
  const strongholdRoot = regionRoot(scene, stronghold.regionId)
  assert.ok(strongholdRoot)

  // §10 — a site is a composed place, not a box with a roof. The keep is a two-level
  // LOD over shared geometry, and the towers, gate, banners and braziers around it
  // merge into one mesh per surface.
  const siteGroup = strongholdRoot.getObjectByName(`site:${stronghold.id}`)
  assert.ok(siteGroup)
  const keep = siteGroup.getObjectByName(`site-body:${stronghold.id}:keep`)
  assert.ok(keep instanceof THREE.LOD)
  assert.equal(keep.levels.length, 2)
  assert.ok(keep.levels[1].distance > keep.levels[0].distance)
  const nearLevel = keep.levels[0].object
  const farLevel = keep.levels[1].object
  assert.ok(nearLevel instanceof THREE.Mesh)
  assert.ok(farLevel instanceof THREE.Mesh)
  assert.ok(
    farLevel.geometry.getAttribute('position').count <
      nearLevel.geometry.getAttribute('position').count,
    'the far building level must be cheaper than the near one',
  )
  assert.ok(nearLevel.geometry.getAttribute('color'))
  assert.ok(nearLevel.geometry.getAttribute('outlineNormal'))

  const siteProps = siteGroup.getObjectByName(
    `site-props:${stronghold.id}:hard`,
  )
  assert.ok(siteProps instanceof THREE.Mesh)
  assert.ok(siteProps.geometry.getAttribute('color'))
  assert.ok(siteProps.geometry.getAttribute('position').count > 0)

  let terrainTextureDisposed = false
  terrainTexture.addEventListener('dispose', () => {
    terrainTextureDisposed = true
  })
  runtime.dispose()
  assert.equal(terrainTextureDisposed, true)
})

test('encounter plans are deterministic, serializable, and respect actor budgets', () => {
  const blueprint = generateWorld('runtime-encounters')
  const completePlans = createGeneratedEncounterPlans(blueprint, 'elf')
  assert.deepEqual(Object.keys(completePlans).sort(), [
    ...blueprint.encounters.map((slot) => slot.id).sort(),
  ])

  for (const slot of blueprint.encounters) {
    const playerFaction = slot.hostileTo[0] as Faction
    const first = createGeneratedEncounterPlan(
      blueprint,
      slot,
      playerFaction,
    )
    const second = createGeneratedEncounterPlan(
      blueprint,
      slot,
      playerFaction,
    )
    assert.deepEqual(first, second)
    assert.deepEqual(JSON.parse(JSON.stringify(first)), first)
    assert.notEqual(first.hostileFaction, playerFaction)
    assert.ok(
      first.spawns.every(
        (spawn) =>
          spawn.id.startsWith(`${slot.id}:actor:`) &&
          spawn.encounterId === slot.id &&
          Number.isFinite(spawn.localX) &&
          Number.isFinite(spawn.localZ) &&
          Number.isFinite(spawn.worldX) &&
          Number.isFinite(spawn.worldZ),
      ),
    )

    if (slot.kind === 'boss') {
      assert.equal(first.bossCount, 1)
      assert.equal(first.ordinaryCount, 2)
      assert.equal(first.spawns.length, 3)
      const bosses = first.spawns.filter((spawn) => spawn.unique)
      assert.equal(bosses.length, 1)
      assert.equal(bosses[0].objective, true)
      assert.ok(
        bosses[0].role === 'commander' || bosses[0].role === 'champion',
      )
    } else {
      assert.equal(first.bossCount, 0)
      assert.ok(first.spawns.length >= 2 && first.spawns.length <= 4)
      assert.equal(first.ordinaryCount, first.spawns.length)
      assert.equal(first.spawns.some((spawn) => spawn.unique), false)
    }

    for (const faction of ['elf', 'guard', 'villain'] as const) {
      const plan = createGeneratedEncounterPlan(blueprint, slot, faction)
      const hostileToPlayer = slot.hostileTo.includes(faction)
      assert.equal(plan.hostileToPlayer, hostileToPlayer)
      if (hostileToPlayer) {
        assert.notEqual(plan.hostileFaction, faction)
      } else {
        assert.equal(plan.hostileFaction, faction)
        assert.ok(plan.spawns.every((spawn) => spawn.faction === faction))
      }
    }
  }
})

/**
 * Roadmap 1.5 — the encounter grammar, which is the half of this milestone that makes a
 * place read as a place.
 *
 * Layout permutation alone is isomorphic: a river in a different column is the same
 * campaign somewhere else. What is asserted here is that a pack is arranged *by what the
 * square is* — and, in the same breath, that it is arranged somewhere an actor can stand,
 * because a bridge toll standing in the river would be worse than a generic pack.
 */
test('encounter packs are composed around what is actually in the square', () => {
  const seen = new Map<string, number>()
  let bridgeChecked = 0
  let forestChecked = 0
  let siegeChecked = 0

  for (let seed = 0; seed < 60; seed += 1) {
    const blueprint = generateWorld(seed)
    const regionById = new Map(blueprint.regions.map((region) => [region.id, region]))
    for (const slot of blueprint.encounters) {
      const plan = createGeneratedEncounterPlan(blueprint, slot, 'elf')
      seen.set(plan.terrain, (seen.get(plan.terrain) ?? 0) + 1)
      const region = regionById.get(String(slot.regionId))
      assert.ok(region)
      const bounds = getBlueprintRegionBounds(blueprint, region)
      assert.ok(bounds)

      // Whatever the template, nobody starts in the water.
      for (const spawn of plan.spawns) {
        assert.equal(
          isInsideRegionWater(blueprint, region, spawn.worldX, spawn.worldZ, 0.45),
          false,
          `seed ${seed}: ${spawn.id} (${plan.terrain}) spawned in the river`,
        )
      }

      const centre = {
        x: (bounds.minX + bounds.maxX) / 2,
        z: (bounds.minZ + bounds.maxZ) / 2,
      }
      if (plan.terrain === 'bridge-toll') {
        bridgeChecked += 1
        assert.ok(
          blueprint.bridges.some((bridge) => bridge.regionId === region.id),
          `seed ${seed}: a bridge toll with no bridge`,
        )
        // A toll is collected at the crossing: somebody is on the deck, and everybody is on
        // the same bank, which is what makes it a toll rather than a pack standing about.
        const onDeck = plan.spawns.filter(
          (spawn) => Math.hypot(spawn.worldX - centre.x, spawn.worldZ - centre.z) < 6,
        )
        assert.equal(onDeck.length, 1, `seed ${seed}: ${onDeck.length} collectors on the deck`)
        const sides = new Set(plan.spawns.map((spawn) => Math.sign(spawn.worldX - centre.x)))
        assert.equal(sides.size, 1, `seed ${seed}: the toll party straddles its own river`)
      }
      if (plan.terrain === 'settlement-siege') {
        siegeChecked += 1
        const site = blueprint.sites.find(
          (candidate) =>
            candidate.regionId === region.id &&
            ['settlement', 'shop', 'recovery', 'faction-start'].includes(candidate.kind),
        )
        assert.ok(site, `seed ${seed}: a siege with nothing to besiege`)
        const target = getSiteWorldPosition2D(blueprint, site.id)
        assert.ok(target)
        // A ring around the place, not a pile beside it.
        for (const spawn of plan.spawns) {
          const distance = Math.hypot(spawn.worldX - target.x, spawn.worldZ - target.z)
          assert.ok(
            distance > 6 && distance < 34,
            `seed ${seed}: ${spawn.id} besieges from ${distance.toFixed(1)}`,
          )
        }
      }
      if (plan.terrain === 'forest-crossfire') {
        forestChecked += 1
        assert.equal(region.biome, 'forest', `seed ${seed}: a crossfire outside the woods`)
        // Two firing lines rather than one clump: measured against the pack's own centroid,
        // because the lane is wherever the road runs, not through the middle of the square.
        if (plan.spawns.length >= 2) {
          const middleX =
            plan.spawns.reduce((sum, spawn) => sum + spawn.worldX, 0) / plan.spawns.length
          const middleZ =
            plan.spawns.reduce((sum, spawn) => sum + spawn.worldZ, 0) / plan.spawns.length
          const straddles = (pick: (spawn: (typeof plan.spawns)[number]) => number, middle: number) =>
            plan.spawns.some((spawn) => pick(spawn) - middle > 6) &&
            plan.spawns.some((spawn) => pick(spawn) - middle < -6)
          assert.ok(
            straddles((spawn) => spawn.worldX, middleX) ||
              straddles((spawn) => spawn.worldZ, middleZ),
            `seed ${seed}: the crossfire is all on one side`,
          )
          assert.ok(
            plan.spawns.some((spawn) => spawn.role === 'archer'),
            `seed ${seed}: a crossfire with nobody shooting`,
          )
        }
      }
      if (plan.terrain === 'open-ground') {
        assert.equal(
          blueprint.bridges.some((bridge) => bridge.regionId === region.id) &&
            slot.kind !== 'boss',
          false,
          `seed ${seed}: a bridge square left on the generic arrangement`,
        )
      }
    }
  }

  // Non-vacuity: every template has to have actually fired, and the generic arrangement has
  // to still be the common case, or "terrain-bound" would just mean "renamed".
  assert.ok(bridgeChecked > 40, `only ${bridgeChecked} bridge tolls across 60 seeds`)
  assert.ok(forestChecked > 40, `only ${forestChecked} forest crossfires across 60 seeds`)
  assert.ok(siegeChecked > 40, `only ${siegeChecked} settlement sieges across 60 seeds`)
  assert.ok((seen.get('open-ground') ?? 0) > 200, 'the generic arrangement vanished')
})

test('decoration quality changes only deterministic nonblocking cosmetics', () => {
  const densities = [0, 0.55, 1] as const
  const snapshots = densities.map((density) => {
    const { scene, blueprint, runtime } = createRuntime(
      'runtime-decoration-quality',
      density,
    )
    const center = runtime.getRegionCenter(regionAt(blueprint, 2, 2).id)
    assert.ok(center)
    runtime.update({ deltaSeconds: 0, focus: center })
    const debug = runtime.getDebugSnapshot()
    const snapshot = {
      runtime,
      ids: colliderIds(runtime),
      colliderCount: debug.collision.colliderCount,
      structuralCount: debug.decorations.structuralInstanceCount,
      cosmeticCount: debug.decorations.cosmeticInstanceCount,
      maximumCosmeticCount: debug.decorations.maxCosmeticInstanceCount,
      renderCount: cosmeticRenderCount(scene),
    }
    assert.equal(snapshot.cosmeticCount, snapshot.renderCount)
    return snapshot
  })

  assert.deepEqual(snapshots[0].ids, snapshots[1].ids)
  assert.deepEqual(snapshots[0].ids, snapshots[2].ids)
  assert.equal(snapshots[0].colliderCount, snapshots[1].colliderCount)
  assert.equal(snapshots[0].colliderCount, snapshots[2].colliderCount)
  assert.equal(snapshots[0].structuralCount, snapshots[1].structuralCount)
  assert.equal(snapshots[0].structuralCount, snapshots[2].structuralCount)
  assert.equal(
    snapshots[0].maximumCosmeticCount,
    snapshots[1].maximumCosmeticCount,
  )
  assert.equal(
    snapshots[0].maximumCosmeticCount,
    snapshots[2].maximumCosmeticCount,
  )
  assert.equal(snapshots[0].cosmeticCount, 0)
  assert.ok(snapshots[1].cosmeticCount > snapshots[0].cosmeticCount)
  assert.ok(snapshots[2].cosmeticCount > snapshots[1].cosmeticCount)

  for (const snapshot of snapshots) snapshot.runtime.dispose()
})

test('live decoration density updates render counts without rebuilding collision', () => {
  const { scene, blueprint, runtime } = createRuntime(
    'runtime-live-decoration-quality',
    1,
  )
  const center = runtime.getRegionCenter(regionAt(blueprint, 2, 2).id)
  assert.ok(center)
  runtime.update({ deltaSeconds: 0, focus: center })
  const initialColliderIds = colliderIds(runtime)
  const initial = runtime.getDebugSnapshot().decorations
  assert.equal(initial.cosmeticInstanceCount, cosmeticRenderCount(scene))
  assert.equal(initial.cosmeticInstanceCount, initial.maxCosmeticInstanceCount)

  runtime.setDecorationDensity(0)
  const off = runtime.getDebugSnapshot().decorations
  assert.equal(off.density, 0)
  assert.equal(off.cosmeticInstanceCount, 0)
  assert.equal(cosmeticRenderCount(scene), 0)
  assert.deepEqual(colliderIds(runtime), initialColliderIds)

  runtime.setDecorationDensity(0.55)
  const low = runtime.getDebugSnapshot().decorations
  assert.ok(low.cosmeticInstanceCount > 0)
  assert.ok(low.cosmeticInstanceCount < low.maxCosmeticInstanceCount)
  assert.equal(low.cosmeticInstanceCount, cosmeticRenderCount(scene))
  assert.deepEqual(colliderIds(runtime), initialColliderIds)

  runtime.setDecorationDensity(1)
  const high = runtime.getDebugSnapshot().decorations
  assert.equal(high.cosmeticInstanceCount, high.maxCosmeticInstanceCount)
  assert.equal(high.cosmeticInstanceCount, cosmeticRenderCount(scene))
  assert.deepEqual(colliderIds(runtime), initialColliderIds)

  runtime.setDecorationDensity(0)
  const corner = runtime.getRegionCenter(regionAt(blueprint, 0, 0).id)
  assert.ok(corner)
  runtime.update({ deltaSeconds: 0, focus: corner })
  assert.equal(runtime.getDebugSnapshot().decorations.cosmeticInstanceCount, 0)
  assert.equal(cosmeticRenderCount(scene), 0)
  runtime.dispose()
})

test('dispose removes region roots and colliders exactly once', () => {
  const { scene, blueprint, runtime } = createRuntime('runtime-dispose')
  const center = runtime.getRegionCenter(regionAt(blueprint, 2, 2).id)
  assert.ok(center)
  runtime.update({ deltaSeconds: 0, focus: center })
  assert.equal(sceneRegionRoots(scene).length, 9)
  assert.ok(runtime.collision.size > 0)

  runtime.dispose()
  const disposed = runtime.getDebugSnapshot()
  assert.equal(sceneRegionRoots(scene).length, 0)
  assert.equal(disposed.sceneRegionRootCount, 0)
  assert.equal(disposed.collision.colliderCount, 0)
  assert.equal(disposed.regionRoots.length, 0)
  assert.equal(disposed.materials.disposed, disposed.materials.owned)

  assert.doesNotThrow(() => runtime.dispose())
  assert.deepEqual(runtime.getDebugSnapshot().materials, disposed.materials)
})
