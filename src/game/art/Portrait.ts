import * as THREE from 'three'
import type { CharacterPlan } from './CharacterKit.ts'
import { contour, joinForms, oval, sweep } from './FigureForms.ts'
import { paintVertexColors } from './GeometryKit.ts'

export function eyeLight() {
  return joinForms([-1, 1].map((side) =>
    new THREE.CircleGeometry(.0036, 4).translate(side * .078 - .0035, .056, .174)), 'eye-light')
}

/** Local pigment follows the cheeks and eye sockets, not the lighting or the UI theme. */
export function complexion(skull: THREE.BufferGeometry, plan: CharacterPlan, skin: number) {
  const base = new THREE.Color(skin)
  const blush = new THREE.Color(0xb54a35)
  const beard = new THREE.Color(0x463639)
  return paintVertexColors(skull, ({ x, y, z }, out) => {
    const cheek = Math.max(0, 1 - Math.abs(y + .035) * 9) * Math.max(0, 1 - Math.abs(Math.abs(x) - .12) * 12)
    const shade = Math.max(0, 1 - Math.abs(y - .055) * 19)
    const jaw = plan.faction !== 'elf' && y > -.27
      ? THREE.MathUtils.smoothstep(-y + Math.abs(x) * .53, .096, .21) : 0
    out.copy(base).lerp(blush, cheek * .37 + (z > .2 ? .17 : 0))
      .lerp(beard, jaw * (plan.tint === 2 ? .84 : plan.tint === 0 ? .55 : .24))
      .multiplyScalar(.88 + .12 * Math.min(1, (z + .2) * 3.2) - shade * .29)
  })
}

/** Hero-only close-up details; each set is baked into the existing head skin. */
export function heroFeatures(plan: CharacterPlan, skin: number) {
  const elf = plan.faction === 'elf', guard = plan.faction === 'guard'
  const hair = elf ? 0x743e1a : guard ? 0x513127 : 0x331e24
  const iris = elf ? 0x288f72 : guard ? 0x577e90 : 0xb0672e
  const lip = elf ? 0x9c5142 : 0x814135
  const parts = [
    oval(0x552f29, [0, -.109, .157], [.059, .008, .012], 10),
    oval(lip, [0, -.12, .153], [.045, .009, .013], 10),
  ]
  for (const side of [-1, 1]) {
    const x = side * .079
    const eye = oval(0xeee0bf, [0, 0, 0], [.039, .0155, .012], 12, side * .087)
    eye.rotateY(side * .19).translate(x, .05, .158)
    parts.push(eye,
      oval(iris, [side * .077, .05, .1695], [.0145, .0145, .0045], 10),
      oval(0x201c22, [side * .077, .051, .173], [.0086, .011, .0028], 9),
      oval(0xfff7d4, [side * .077 - .004, .056, .176], [.0039, .0037, .0018], 6),
      sweep(0x382424, .0048, [[side * .038, .045, .165], [side * .064, .064, .172],
        [side * .091, .066, .168], [side * .122, .057, .15], [side * .137, .063, .14]], .62),
      sweep(lip, .0037, [[side * .05, .041, .17], [side * .079, .035, .169], [side * .121, .051, .153]], .45),
      sweep(hair, .011, [[side * .033, guard ? .088 : .083, .174], [side * .069, .095, .173],
        [side * .107, .103, .16], [side * .145, .091, .134]], .29, 6),
      oval(skin, [side * .026, -.032, .189], [.019, .015, .024], 9),
      oval(0x61372f, [side * .026, -.043, .204], [.0095, .0045, .0095]),
      sweep(lip, .006, [[0, -.098, .164], [side * .019, -.094, .165], [side * .055, -.107, .157]], .34),
      oval(lip, [side * (elf ? .209 : .192), .027, -.015], [elf ? .033 : .019, .019, .008], 8, side * .75),
    )
    if (elf) {
      parts.push(sweep(0xe7b861, .005, [[side * .204, -.008, .023], [side * .213, -.04, .022],
        [side * .211, -.072, .018], [side * .187, -.07, .018], [side * .185, -.026, .014]]))
    } else {
      parts.push(sweep(hair, .023, [[side * .006, -.078, .173], [side * .048, -.08, .166],
        [side * .078, -.108, .155], [side * .12, -.131, .144]], .32, 7))
      for (let i = 0; i < 6; i++) {
        const t = i / 5
        const a = side * (.016 + .135 * t)
        parts.push(sweep(i % 2 ? hair : guard ? 0x5c382d : 0x45282a, .031, [
          [a, -.126 + .12 * t ** 2, .142 - .069 * t * t],
          [a, -.165 + .075 * t, .162 - .054 * t * t],
          [a * .87, -.24 + .1 * t, .151 - .051 * t],
          [a * .71, (guard ? -.264 : -.32) + .153 * t, .133 - .071 * t],
        ], .14))
      }
    }
  }
  if (!elf) parts.push(contour(hair, 12, [
    [guard ? -.256 : -.303, .035, .033, .088], [-.207, .116, .086, .072],
    [-.145, .139, .086, .06], [-.126, .114, .053, .062],
  ]))
  return joinForms(parts, 'portrait-features')
}

export function heroHair(plan: CharacterPlan) {
  const elf = plan.faction === 'elf', guard = plan.faction === 'guard'
  const base = elf ? 0xb76a27 : guard ? 0x553626 : 0x3c2831
  const light = elf ? 0xe6ab50 : guard ? 0x81533a : 0x60404a
  const parts = [contour(base, 16, [
    [-.163, .141, .065, -.092], [-.028, .185, .124, -.092],
    [.136, .19, .154, -.062], [.236, .158, .166, -.007], [.308, .047, .047],
  ])]
  for (let i = -6; i <= 6; i++) {
    const angle = i * .232
    const x = Math.sin(angle), z = -Math.cos(angle)
    const length = (elf ? .57 : .32) + .063 * Math.sin(i * 3.7)
    parts.push(sweep(i % 3 === 0 ? light : base, .056, [
      [x * .116, .244, z * .135], [x * .169, .146, z * .183],
      [x * .189, .025, z * .21], [x * .176, .102 - length * .59, z * .204 - .055],
      [x * .171 + .022, .157 - length, z * .194 - .055],
    ], .11, 6))
  }
  if (elf) for (const sign of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = i / 4
      parts.push(sweep(i % 2 ? light : base, .043, [
        [sign * .036, .264, .063], [sign * (.07 + a * .03), .225 - a * .042, .134],
        [sign * .14, .203 - a * .09, .13], [sign * .183, .117 - a * .068, .087],
        [sign * .165, -.094 - a * .103, .066],
      ], .06, 6))
    }
  }
  return joinForms(parts, 'layered-hair')
}

export function heroHelm(plan: CharacterPlan) {
  const elf = plan.faction === 'elf', guard = plan.faction === 'guard'
  const steel = guard ? 0x839aba : 0x4c414c, brass = guard ? 0xe5ad55 : 0xca8951
  const parts: THREE.BufferGeometry[] = []
  if (elf) {
    parts.push(contour(0xdca954, 22, [[.12, .207, .211, -.012], [.141, .213, .222, -.012],
      [.157, .21, .22, -.012], [.176, .204, .206, -.012]]))
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const a = .2 + i * .35
        parts.push(oval(i % 2 ? 0xe7ae58 : 0xffdb79, [sign * Math.sin(a) * .215, .167,
          Math.cos(a) * .217 - .014], [.025, .079 - i * .006, .018], 7, -sign * (.44 + i * .09)))
      }
    }
    parts.push(oval(0xffd47a, [0, .15, .216], [.042, .069, .018], 8),
      oval(0x1a9379, [0, .149, .232], [.026, .048, .015], 8))
  } else {
    parts.push(contour(steel, 20, [
      [.118, .223, .226, -.006, 0, 0x242335], [.149, .235, .237, -.006],
      [.211, .221, .218, -.011], [.284, .18, .181, -.014],
      [.339, .092, .112, -.022], [.357, .03, .038, -.025],
    ]))
    parts.push(contour(brass, 22, [
      [.103, .224, .227, -.006], [.117, .243, .246, -.006],
      [.142, .244, .246, -.006, 0, steel], [.16, .237, .241, -.006],
    ]))
    for (const sign of [-1, 1]) {
      parts.push(contour(steel, 8, [
        [-.147, .019, .042, .082, sign * .149, brass], [-.10, .032, .086, .069, sign * .175],
        [.062, .039, .114, .052, sign * .199], [.119, .03, .114, .04, sign * .186],
      ]))
      for (let i = 0; i < 5; i++) {
        const angle = .23 + i * .38
        parts.push(oval(0xffcf77, [Math.sin(angle) * .242 * sign, .131, Math.cos(angle) * .245 - .007],
          [.009, .009, .01], 5))
      }
    }
    parts.push(sweep(brass, .019, [[0, .11, .242], [0, .185, .221], [0, .267, .174],
      [0, .332, .092], [0, .36, -.014], [0, .298, -.179], [0, .132, -.248]]))
    if (guard) {
      parts.push(contour(brass, 8, [[-.023, .014, .015, .232], [.007, .024, .015, .24],
        [.078, .021, .016, .22], [.141, .04, .02, .224]]))
      for (let i = -2; i <= 2; i++) {
        const x = i * .016
        parts.push(sweep(i % 2 ? 0x244a83 : 0x336cb0, .041, [[x, .346, .013],
          [x, .418, -.052], [x, .437 - i * .009, -.192], [x, .383, -.296],
          [x, .233 + i * .018, -.357]], .18, 6))
      }
    } else {
      parts.push(oval(0xc6443a, [0, .14, .252], [.025, .04, .016]))
    }
  }
  return joinForms(parts, 'chased-headgear')
}
