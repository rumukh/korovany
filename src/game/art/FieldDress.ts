import * as THREE from 'three'
import { contour, joinForms, oval, sweep } from './FigureForms.ts'
import { ensureVertexColors, extrudeProfile, paintVertexColors, taperedBox } from './GeometryKit.ts'
import type { CharacterPlan, CharacterVisualLevel } from './CharacterKit.ts'

const BRASS = 0xe1ad58
const HIDE = 0x693c29
const EDGE = 0x39242a
const STEEL = 0x91a6b9
const RIM = { elf: 0xbed77a, guard: BRASS, villain: 0xd59873 }
const LINING = { elf: 0x133d34, guard: 0x142d55, villain: 0x462337 }

function plate(color: number, path: readonly [number, number][], z: number, depth = .018) {
  const panel = extrudeProfile(path.map(([x, y]) => ({ x, y })), { depth, bevelSize: 0 })
  return ensureVertexColors(panel.translate(0, 0, z), color)
}

/** All body sections are relative to the ribcage bone, not to a common waist height. */
export function fieldCoat(plan: CharacterPlan, level: CharacterVisualLevel, cloth: number): THREE.BufferGeometry {
  const { proportions: p, faction, kit } = plan
  const w = p.chestWidth * .5, d = p.chestDepth * .5
  const hips = Math.max(w, p.hipX + .207)
  const top = p.shoulderY - p.torsoY, belt = -.33
  const lining = LINING[faction]
  const fine = level === 'near' || level === 'hero'
  const sides = level === 'hero' ? 20 : fine ? 10 : 8
  const hem = p.hipY - p.torsoY - (kit === 'civil' ? .33 : faction === 'elf' ? .28 : .19)
  const coat = contour(cloth, sides, [
    [hem, hips * 1.075, d * 1.26, 0, 0, lining],
    [hem + .05, hips * 1.072, d * 1.24],
    [-.54, hips, d * 1.18, -.003],
    [belt, w * .79, d * .87, -.013, 0, lining],
    [-.09, w * .87, d * .91], [.14, w, d, .012],
    [top - .08, w * 1.01, d * .91], [top, w * .87, d * .81, -.02],
    [top + .075, .142, .135, -.02, 0, lining],
  ])
  const position = coat.getAttribute('position')
  for (let i = 0; i < sides * 2; i++) {
    const angle = i * Math.PI * 2 / sides
    const pleat = .019 * Math.sin(5 * angle + .7)
    const tails = faction === 'elf' ? -.17 * Math.abs(Math.sin(2 * angle))
      : faction === 'villain' ? .073 * Math.sin(3 * angle) : 0
    position.setXYZ(i, position.getX(i) + Math.sin(angle) * pleat, position.getY(i) + tails,
      position.getZ(i) + Math.cos(angle) * pleat)
  }
  position.setY(sides * 9, hem + .015)
  coat.computeVertexNormals()
  const parts = [coat]
  if (faction === 'guard' && plan.armour !== 'none') {
    parts.push(plate(cloth, [
      [-w * .38, -.413], [-w * .32, -.83], [0, -1.01], [w * .32, -.83], [w * .38, -.413],
    ], d * 1.29))
    if (fine) parts.push(plate(BRASS, [[-.087, -.66], [0, -.83], [.087, -.66], [0, -.71]], d * 1.29 + .015))
  }
  if (plan.armour !== 'none') {
    const collar = contour(lining, sides, [
      [top - .079, w * .82, d * .98], [top + .028, w * .75, d * .91, -.013, 0, cloth],
      [top + .088, .194, .175, -.016, 0, cloth], [top + .109, .17, .154, -.015, 0, lining],
    ])
    parts.push(collar)
    if (fine) parts.push(sweep(RIM[faction], .012, [
      [-.19, top + .022, d * .794], [-.09, top + .005, d * .957], [0, top - .018, d * 1.014],
      [.09, top + .005, d * .957], [.19, top + .022, d * .794],
    ], 1, 4))
  }
  return joinForms(parts, 'pleated-field-coat')
}

export function cuirass(plan: CharacterPlan, level: CharacterVisualLevel, cloth: number): THREE.BufferGeometry {
  const { chestWidth, chestDepth } = plan.proportions
  const w = chestWidth * .5, d = chestDepth * .5
  const guard = plan.faction === 'guard', elf = plan.faction === 'elf'
  const hero = level === 'hero', fine = hero || level === 'near'
  const sides = hero ? 22 : fine ? 10 : 8
  const metal = guard ? STEEL : elf ? 0x286854 : 0x633830
  const trim = RIM[plan.faction]
  const shadow = guard ? 0x374867 : elf ? 0x153f36 : 0x331e26
  const top = plan.proportions.shoulderY - plan.proportions.torsoY
  const parts = [contour(metal, sides, [
    [-.28, w * .88, d * 1.02, 0, 0, shadow],
    [-.18, w * .89, d * 1.045, .01], [.015, w, d * 1.13, .014],
    [.15, w * 1.025, d * 1.18, .02], [top - .14, w, d * 1.13, .02],
    [top - .034, w * .94, d * .98], [top + .036, w * .62, d * .8, -.01, 0, shadow],
  ])]
  if (guard && fine) {
    parts.push(sweep(0xdfebf0, .014, [[0, .29, d * 1.14], [0, .15, d * 1.19 + .024], [0, -.18, d * 1.08]], 1, 4))
  }
  for (const sign of [-1, 1]) {
    if (fine) {
      const strap = guard ? 0x344f84 : elf ? 0x553725 : EDGE
      parts.push(sweep(strap, .046, [
        [sign * w * .63, top - .12, -d * .83], [sign * w * .68, top + .019, -.078],
        [sign * w * .64, top, .093], [sign * w * .57, top - .135, d * .98],
        [sign * w * .55, .105, d * 1.025], [sign * w * .42, -.28, d * .87],
      ], .88, 5))
      parts.push(oval(trim, [sign * w * .564, .205, d * 1.1], [.05, .05, .021], hero ? 9 : 5))
    }
    if (!fine) continue
    if (elf) {
      for (let j = 0; j < (hero ? 4 : 2); j++) {
        const y = .13 - j * .095
        parts.push(oval(j % 2 === 0 ? 0x47916a : 0x61aa70,
          [sign * .106, y, d * 1.18 - j * .01], [.128, .046, .026], hero ? 9 : 5, sign * .57))
      }
    } else {
      const edge = guard ? 0x52678a : 0xa86945
      for (let j = 0; j < 2; j++) parts.push(sweep(edge, .018, [
        [0, -.08 - j * .106, d * 1.18 - j * .015],
        [sign * w * .59, -.013 - j * .106, d * .9],
        [sign * w * .96, .045 - j * .106, d * .2],
      ], 1, 4))
    }
  }
  if (fine) parts.push(oval(trim, [0, .177, d * 1.19 + .035], [.061, .077, .021], hero ? 10 : 6))
  if (hero) {
    parts.push(oval(cloth, [0, .18, d * 1.19 + .049], [.037, .052, .016]))
    if (!guard && !elf) {
      for (const sign of [-1, 1]) parts.push(sweep(0xf1d1a1, .032,
        [[sign * .079, .201, d * 1.19 + .052], [sign * .104, .116, d * 1.19 + .054],
          [sign * .067, .054, d * 1.16 + .05]], .08))
    }
  }
  return joinForms(parts, 'fitted-cuirass')
}

export function swordBelt(plan: CharacterPlan, level: CharacterVisualLevel): THREE.BufferGeometry {
  const radius = plan.proportions.chestWidth * .44, depth = plan.proportions.chestDepth * .56
  const fine = level === 'hero' || level === 'near'
  const parts = [contour(HIDE, fine ? 12 : 8, [
    [-.416, radius * 1.04, depth, 0, 0, EDGE], [-.388, radius * 1.05, depth * 1.02],
    [-.287, radius, depth], [-.273, radius * .99, depth * .97, 0, 0, EDGE],
  ]), ensureVertexColors(taperedBox({ width: .18, height: .131, depth: .052, bevel: .02 })
    .translate(0, -.345, depth), BRASS)]
  if (fine) {
    parts.push(ensureVertexColors(taperedBox({ width: .113, height: .065, depth: .035 })
      .translate(0, -.345, depth + .014), EDGE))
    for (const side of [-1, 1]) parts.push(oval(BRASS, [side * .165, -.34, depth * .9], [.018, .018, .016], 5))
  }
  if (plan.trim === 'beltPouch') {
    const x = radius * .8
    parts.push(contour(HIDE, 7, [
      [-.60, .079, .073, .139, x, EDGE], [-.57, .115, .086, .15, x],
      [-.414, .11, .072, .154, x, 0x946042], [-.36, .092, .043, .141, x],
    ]))
    if (fine) {
      parts.push(plate(0x9c5e39, [[x - .098, -.415], [x, -.51], [x + .098, -.415]], .24))
      parts.push(oval(BRASS, [x, -.475, .254], [.021, .024, .013], 5))
    }
  }
  if (plan.trim === 'sash' || plan.trim === 'quiver' || plan.trim === 'harness') {
    const sash = plan.trim === 'sash'
    const top = plan.proportions.shoulderY - plan.proportions.torsoY
    const strap = sash ? RIM[plan.faction] : 0x704431
    const w = sash ? .085 : .048
    parts.push(contour(strap, 6, [
      [-.32, w, .012, depth * .92, -.123, EDGE], [-.13, w, .024, depth * 1.029, -.059],
      [.097, w, .023, depth * 1.116, .045], [top - .106, w, .027, depth * .97, .189],
      [top + .016, w * .88, .116, .034, .228],
    ]))
    if (fine) parts.push(oval(BRASS, [.146, top - .155, depth * 1.085], [.045, .045, .017], 6))
  }
  if (plan.trim === 'quiver') {
    const back = -depth - .139
    const tube = contour(HIDE, 9, [
      [-.36, .078, .088, 0, 0, EDGE], [-.28, .097, .104],
      [.317, .109, .116], [.348, .12, .121, 0, 0, BRASS], [.388, .119, .12, 0, 0, EDGE],
    ])
    parts.push(tube.rotateZ(-.42).translate(.079, .102, back))
    for (let i = -1; i <= 1; i++) {
      const x = .23 + i * .052, y = .657 + i * .025
      parts.push(sweep(0xcb905c, .011, [[x - .038, .382, back], [x + .054, y, back + i * .03]], 1, 4))
      parts.push(oval(i ? 0xe6ca95 : RIM[plan.faction], [x + .042, y - .027, back + i * .03],
        [.025, .082, .022], 5, -.38))
    }
  }
  return joinForms(parts, 'sword-belt')
}

export function hasPauldron(plan: CharacterPlan) {
  return plan.armour !== 'none' && plan.kit !== 'light' && plan.kit !== 'ranged'
}

export function sleeve(plan: CharacterPlan, side: number, cloth: number, level: CharacterVisualLevel) {
  const length = plan.proportions.upperArm
  const radius = plan.armour === 'heavy' ? .17 : .132
  const cap = hasPauldron(plan) ? radius * .82 : radius * 1.12
  return contour(cloth, level === 'hero' ? 14 : level === 'near' ? 7 : 6, [
    [-length - .039, .078, .085, -.007, 0, LINING[plan.faction]],
    [-length + .04, radius * .81, radius * .86, -.019],
    [-length * .47, radius * .96, radius * 1.03, .009], [-.13, cap, cap, .007],
    [-.03, cap, cap, 0, -side * .011],
    [.062, cap * .91, cap * .89, 0, -side * .028], [.099, .058, .061, -.013, -side * .043],
  ])
}

export function vambrace(plan: CharacterPlan, level: CharacterVisualLevel, skin: number) {
  const length = plan.proportions.forearm, bare = plan.armour === 'none'
  const tint = bare ? skin : plan.faction === 'guard' ? 0x54647b : HIDE
  const trim = bare ? skin : RIM[plan.faction]
  const sides = level === 'hero' ? 14 : level === 'near' ? 7 : 6
  const parts = [contour(tint, sides, [
    [-length + .006, .067, .066], [-length * .89, .078, .081, 0, 0, bare ? skin : EDGE],
    [-length * .82, .092, .089], [-length * .4, .108, .117, .016],
    [-length * .31, .113, .12, .015, 0, trim], [-.053, .107, .106, .011],
    [.053, .084, .08, -.016, 0, bare ? skin : EDGE],
  ])]
  if (level === 'hero' && !bare) {
    for (const y of [-.45, -.223]) {
      const r = y < -.3 ? .096 : .121
      parts.push(contour(BRASS, 12, [[y, r, r, .008], [y + .028, r, r, .008]]))
    }
  }
  return joinForms(parts, 'vambrace')
}

export function pauldron(plan: CharacterPlan, side: number, level: CharacterVisualLevel) {
  const fine = level === 'hero' || level === 'near'
  const elf = plan.faction === 'elf', iron = plan.faction === 'villain'
  const color = elf ? 0x468863 : iron ? 0x584452 : STEEL
  const rim = RIM[plan.faction]
  const w = plan.armour === 'heavy' ? .225 : .182
  const x = side * .018
  const parts = [contour(color, level === 'hero' ? 15 : fine ? 9 : 6, [
    [-.167, w * .91, .177, 0, x, LINING[plan.faction]], [-.14, w, .198, 0, x, rim],
    [-.116, w, .198, 0, x], [.02, w * .97, .189, 0, x],
    [.105, w * .75, .147, 0, -x], [.14, w * .28, .068, -.01, -side * .067],
  ])]
  if (fine) {
    parts.push(oval(rim, [x, -.046, .191], [.026, .026, .018], 5))
    if (iron) {
      parts.push(sweep(0xe2c69a, .064, [[x, .064, 0], [side * .11, .18, 0], [side * .15, .25, -.03]], .06))
    } else if (elf) {
      parts.push(oval(0x76af57, [side * .134, .047, .007], [.064, .177, .139], 6, side * .74))
    }
  }
  if (level === 'hero') {
    parts.push(contour(color, 12, [[-.246, w * .92, .166, 0, x, EDGE], [-.215, w * .91, .163, 0, x, rim],
      [-.106, w * .82, .163, 0, x]]))
    for (const a of [-.62, .62]) parts.push(oval(rim, [x + Math.sin(a) * w, -.063, .155], [.019, .019, .019]))
  }
  return joinForms(parts, 'overlapping-pauldron')
}

export function breeches(length: number, level: CharacterVisualLevel) {
  return contour(0x3b3640, level === 'hero' ? 14 : level === 'near' ? 7 : 6, [
    [-length - .05, .09, .093, .022, 0, 0x221e2e], [-length + .054, .118, .139, .019],
    [-length * .54, .131, .141, .016], [-length * .22, .144, .153],
    [.015, .133, .141, -.021], [.097, .095, .125, -.01, 0, 0x272333],
  ])
}

export function greave(plan: CharacterPlan, level: CharacterVisualLevel) {
  const length = plan.proportions.shin
  const guard = plan.faction === 'guard' && plan.armour !== 'none'
  const leather = plan.faction === 'elf' ? 0x794932 : 0x573634
  const parts = [contour(leather, level === 'hero' ? 12 : level === 'near' ? 8 : 6, [
    [-length + .115, .079, .085, -.01, 0, EDGE], [-length + .22, .087, .094, -.017],
    [-length * .44, .11, .132, -.033], [-.132, .122, .137, -.018],
    [-.102, .136, .144, -.016, 0, 0xab7747], [-.066, .122, .129],
    [.04, .108, .113, .009, 0, EDGE],
  ])]
  if (guard || plan.armour === 'heavy') parts.push(oval(guard ? STEEL : 0x63545b,
    [0, -.014, .094], [.123, .138, .068], level === 'hero' ? 10 : 6))
  if (level === 'hero' && plan.armour !== 'none') {
    parts.push(plate(RIM[plan.faction], [[-.032, -.155], [0, -.385], [.032, -.155]], .112))
  }
  return joinForms(parts, 'turned-boot-cuff')
}

export function fieldBoot(hero: boolean) {
  if (!hero) return contour(0x66412e, 6, [
    [0, .121, .194, .075, 0, 0x201822], [.036, .122, .204, .077, 0, 0x342126],
    [.102, .111, .177, .059], [.197, .1, .104, -.009, 0, 0x492720],
  ])
  return contour(0x71412c, 14, [
    [0, .107, .201, .079, 0, 0x211821], [.031, .11, .207, .08, 0, 0x2c1b1a],
    [.048, .108, .203, .077, 0, 0x925c37], [.088, .101, .178, .061],
    [.115, .095, .139, .024], [.153, .088, .098, -.006, 0, 0x422427],
    [.22, .093, .094, -.012],
  ])
}

export function bootLeather(boot: THREE.BufferGeometry) {
  return paintVertexColors(boot, ({ y, z }, out) => {
    out.setHex(y <= .029 ? 0x251c23 : z > .16 ? 0x65402d : 0x4f3025)
  })
}

export function mantle(plan: CharacterPlan, cloth: number): THREE.BufferGeometry {
  const long = plan.cloak === 'cloak'
  const parts = [
    contour(cloth, 10, [
      [long ? -1.31 : -.86, .45, .086, -.49, 0, LINING[plan.faction]],
      [-.49, .402, .102, -.35], [-.093, .381, .13, -.202], [.049, .26, .095, -.116],
    ]),
  ]
  if (plan.cloak === 'mantle') {
    parts.push(oval(0x9e8162, [0, .016, -.105], [.51, .151, .254], 9))
  }
  return joinForms(parts, 'shoulder-mantle')
}
