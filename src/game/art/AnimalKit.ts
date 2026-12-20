import * as THREE from 'three'
import type { BeastKind } from './CharacterKit.ts'
import { contour, joinForms, oval, sweep } from './FigureForms.ts'
import { paintVertexColors } from './GeometryKit.ts'

type Kind = BeastKind | 'ox' | 'deer'
type Quadruped = Exclude<Kind, 'troll'>
const COAT = { wolf: 0x786f66, boar: 0x754431, bear: 0x573730, deer: 0xb76536, ox: 0x97472c, troll: 0x698373 }
const DARK = { wolf: 0x39383c, boar: 0x39272a, bear: 0x301e1e, deer: 0x5b2d21, ox: 0x422522, troll: 0x39514e }
const BIB = { wolf: 0xe4d3b8, boar: 0xa16c48, bear: 0x8d593e, deer: 0xffdeaa, ox: 0xe9c69a }
const NOSE = 0x241d21
const IVORY = 0xf2d49c

function pelt(body: THREE.BufferGeometry, kind: Quadruped) {
  const bottom = new THREE.Color(BIB[kind]), top = new THREE.Color(DARK[kind])
  return paintVertexColors(body, ({ y, z, x }, color) => {
    const edge = Math.sin(z * 14 + x * 7) * .032
    const saddle = THREE.MathUtils.smoothstep(y + edge, .04, .45)
    const belly = 1 - THREE.MathUtils.smoothstep(y + edge, -.36, -.061)
    color.lerp(top, saddle * .84).lerp(bottom, kind === 'ox' ? belly * .37 : belly)
    if (kind === 'ox') {
      const piebald = Math.cos(z * 4.1 - y * 1.1 + x * .8) + .26 * Math.sin(y * 12 + z * 6)
      color.lerp(bottom, THREE.MathUtils.smoothstep(piebald, .24, .85) * .85)
    }
  })
}

/** Cross sections run rump to breast. Legs share the shoulder and haunch volumes. */
export function animalBody(kind: Kind): THREE.BufferGeometry {
  const coat = COAT[kind], dark = DARK[kind]
  const parts: THREE.BufferGeometry[] = []
  if (kind === 'troll') {
    parts.push(contour(coat, 13, [
      [-.88, .27, .26, .045, 0, dark], [-.69, .432, .331], [-.39, .481, .411, .084],
      [-.14, .42, .375, .102], [.128, .535, .436], [.38, .681, .486, -.031],
      [.583, .637, .482, -.063], [.77, .422, .38, -.109], [.876, .182, .191, -.08, 0, dark],
    ]))
    parts.push(contour(0x57362d, 12, [[-.84, .46, .38], [-.586, .49, .424], [-.484, .486, .431, .021, 0, 0xc08040]]))
    for (let i = 0; i < 5; i++) {
      const y = .73 - i * .215
      parts.push(sweep(0x37424b, .105, [[0, y, -.29], [0, y + .15, -.51], [0, y + .23, -.66]], .05))
    }
    for (const side of [-1, 1]) {
      parts.push(oval(0x798875, [side * .237, .34, .345], [.299, .20, .119], 9, .135 * side))
      parts.push(oval(0x4d585d, [side * .591, .538, -.018], [.191, .196, .33], 8))
    }
  } else if (kind === 'wolf') {
    parts.push(pelt(contour(coat, 12, [
      [-1.08, .112, .122, .039], [-.87, .264, .269], [-.6, .305, .303, .015],
      [-.3, .233, .233, .028], [0, .237, .286], [.3, .295, .38, -.017],
      [.61, .35, .454], [.772, .331, .455, .034], [.98, .241, .303, .111],
      [1.09, .12, .196, .175],
    ], true), kind))
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) parts.push(sweep(j === 3 ? 0xcbb496 : j === 1 ? 0x5e5853 : coat, .105,
        [[side * .19, .29 - j * .097, .777], [side * .297, .22 - j * .104, .649],
          [side * .317, .133 - j * .109, .512 - (j % 2) * .048]], .19))
    }
  } else if (kind === 'boar') {
    parts.push(pelt(contour(coat, 12, [
      [-1, .081, .145, .063], [-.852, .286, .326], [-.57, .36, .412],
      [-.226, .381, .44, .019], [.19, .418, .507, .037],
      [.482, .429, .565, .079], [.686, .408, .514, .073], [.91, .301, .361, -.01],
      [1.156, .18, .245, -.059],
    ], true), kind))
    for (let i = 0; i < 13; i++) {
      const h = .54 - i * .02, z = .66 - i * .101, wave = Math.sin(i * 2.51)
      parts.push(sweep(i % 3 ? 0x41292a : 0x572e2b, .091,
        [[0, h - .066, z], [wave * .04, h + .112, z - .069],
          [wave * .065, h + .193 - i * .004 + wave * .03, z - .204]], .1, 5))
    }
  } else if (kind === 'bear') {
    parts.push(pelt(contour(coat, 14, [
      [-1.082, .124, .198, -.045], [-.962, .361, .395, -.028], [-.73, .494, .552, -.053],
      [-.415, .525, .582, -.083], [-.097, .54, .607, -.091], [.217, .542, .66, .002],
      [.43, .551, .704, .069], [.691, .56, .678, .047], [.878, .472, .558],
      [1.043, .35, .393, .071], [1.218, .237, .269, .093],
    ], true), kind))
  } else if (kind === 'deer') {
    parts.push(pelt(contour(coat, 12, [
      [-.817, .083, .13, .025], [-.704, .205, .213], [-.489, .258, .298, .009],
      [-.178, .214, .238, .031], [.16, .229, .277, .008],
      [.475, .259, .339, .003], [.634, .201, .32, .058], [.751, .092, .164, .061],
    ], true), kind))
    parts.push(oval(0xf2cca0, [0, .078, -.743], [.138, .155, .132]),
      sweep(coat, .081, [[0, .142, -.683], [0, .184, -.835], [0, .246, -.941]], .13))
    for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
      const z = -.57 + .088 * i, y = .084 + .083 * (i % 2)
      const x = .224 - (i % 2) * .044 + (i < 3 ? .022 : 0)
      parts.push(oval(0xffdf9c, [side * x, y, z], [.018, .023, .037], 5))
    }
  } else {
    parts.push(pelt(contour(coat, 18, [
      [-1.08, .16, .203], [-.96, .317, .38], [-.797, .431, .455, .026],
      [-.56, .487, .49], [-.387, .497, .508, -.017], [-.21, .506, .506, -.036],
      [-.074, .511, .514, -.034], [.083, .513, .53, -.015], [.24, .546, .561, .013],
      [.427, .57, .581, .038], [.661, .535, .531, .077],
      [.91, .362, .402, .147], [1.22, .242, .267, .224],
    ], true), kind).translate(0, 1.44, 0))
    parts.push(sweep(dark, .046, [[0, 1.74, -.965], [.028, 1.23, -1.112], [.074, .74, -1.231]], .58),
      oval(dark, [.083, .643, -1.251], [.068, .183, .062]))
    for (const side of [-1, 1]) {
      parts.push(sweep(0x492923, .048, [[0, 2.014, .61], [side * .44, 1.829, .654],
        [side * .549, 1.531, .65], [side * .441, 1.222, .653], [side * .153, 1.07, .71]]))
      parts.push(oval(0xe6b65d, [side * .547, 1.557, .65], [.038, .068, .063]))
    }
  }
  return joinForms(parts, `coat:${kind}`)
}

function eyes(kind: Kind, x: number, y: number, z: number, size: number) {
  const parts: THREE.BufferGeometry[] = []
  for (const side of [-1, 1]) {
    parts.push(oval(DARK[kind], [x * side, y, z], [size, size * 1.06, size * 1.25], 6, .3 * side),
      oval(kind === 'wolf' || kind === 'troll' ? 0xffbf51 : 0x6e3b20,
        [side * (x + size * .52), y, z + size * .46], [size * .61, size * .67, size * .73]),
      oval(0x100f16, [side * (x + size * .76), y, z + size * .82], [size * .41, size * .53, size * .46], 6),
      oval(0xfff3d2, [side * (x + size * 1.016), y + size * .212, z + size * 1.064], [size * .165, size * .17, size * .173], 5))
  }
  return parts
}

function snout(kind: Quadruped, y: number, z: number, w: number, h: number) {
  const color = kind === 'boar' ? 0xb87563 : kind === 'ox' ? 0xb8756a : NOSE
  const parts = [oval(color, [0, y, z], [w, h, w * .52], 10)]
  for (const s of [-1, 1]) {
    parts.push(oval(0x160f15, [s * w * .46, y + .004, z + w * .44], [w * .19, h * .38, w * .083], 6, s * .25))
    parts.push(sweep(0x321b21, .009, [[s * w * .23, y - h, z + w * .13],
      [s * w * 1.053, y - h * .8, z - .08], [s * w * 1.25, y - h * .73, z - .177]], .4, 4))
  }
  return parts
}

function ears(kind: Quadruped, x: number, y: number, z: number, length: number, spread: number) {
  const parts: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    if (kind === 'bear') {
      parts.push(oval(COAT.bear, [s * x, y, z], [.106, .132, .068], 9, -s * .48),
        oval(0x331c21, [s * x, y + .01, z + .046], [.069, .079, .047], 7, -s * .48))
      continue
    }
    const w = kind === 'deer' ? .068 : kind === 'ox' ? .107 : .093
    const pinna = contour(DARK[kind], 8, [
      [0, w * .79, .054], [length * .41, w, .05, -.004, 0, COAT[kind]],
      [length * .8, w * .54, .033, -.024], [length, .008, .008, -.05],
    ])
    parts.push(pinna.rotateZ(-s * spread).translate(s * x, y, z))
    parts.push(oval(kind === 'wolf' ? 0xc78e77 : 0xb96954, [0, length * .414, .041],
      [w * .6, length * .354, .016], 7).rotateZ(-s * spread).translate(s * x, y, z))
  }
  return parts
}

export function animalHead(kind: Kind): THREE.BufferGeometry {
  const coat = COAT[kind], dark = DARK[kind]
  const parts: THREE.BufferGeometry[] = []
  if (kind === 'wolf') {
    parts.push(contour(coat, 12, [
      [-.31, .18, .203, .025], [-.154, .28, .282, .038], [.012, .265, .262, .051],
      [.139, .218, .235, .027], [.235, .153, .144, -.018], [.456, .109, .105, -.043, 0, 0xb29272],
      [.527, .096, .083, -.042, 0, BIB.wolf],
    ], true), ...ears(kind, .163, .164, -.054, .342, .282), ...eyes(kind, .156, .058, .197, .037),
    ...snout(kind, -.004, .54, .096, .062),
    oval(BIB.wolf, [0, -.124, .295], [.148, .087, .224], 9))
    for (const s of [-1, 1]) {
      parts.push(contour(BIB.wolf, 8, [
        [-.254, .025, .018, -.114, s * .277, 0x918475],
        [-.125, .097, .089, -.079, s * .196, 0xb2a08d],
        [.047, .108, .116, -.068, s * .17], [.158, .089, .071, -.057, s * .135],
        [.293, .031, .049, -.073, s * .097],
      ], true))
      parts.push(sweep(0xb9a38d, .039, [[s * .09, .112, .196], [s * .175, .124, .162], [s * .231, .145, .088]], .32))
    }
  } else if (kind === 'boar') {
    parts.push(contour(coat, 12, [
      [-.265, .226, .243, .094], [-.081, .319, .337, .104],
      [.16, .274, .275, .039], [.316, .215, .19, -.037],
      [.516, .171, .16, -.109], [.651, .144, .142, -.103, 0, dark],
    ], true), ...ears(kind, .215, .209, -.023, .28, .77), ...eyes(kind, .242, .087, .227, .033),
    ...snout(kind, -.089, .667, .153, .116))
    for (const s of [-1, 1]) {
      parts.push(sweep(IVORY, .056, [[s * .14, -.197, .385], [s * .226, -.13, .482],
        [s * .262, -.012, .498], [s * .247, .126, .437]], .055, 8))
      parts.push(oval(dark, [s * .221, .16, .19], [.068, .042, .127], 7, s * .4))
    }
  } else if (kind === 'bear') {
    parts.push(contour(coat, 14, [
      [-.354, .234, .279], [-.216, .36, .344], [.009, .382, .357],
      [.166, .346, .321, .01], [.274, .261, .211, -.023], [.345, .146, .153, -.057],
    ], true), ...ears(kind, .263, .267, -.094, 0, 0), ...eyes(kind, .187, .092, .295, .041),
    oval(0xbf8e61, [0, -.054, .354], [.204, .181, .237], 11),
    ...snout(kind, .006, .534, .151, .102))
    for (const s of [-1, 1]) parts.push(oval(0x734a37, [s * .178, .167, .228], [.121, .051, .09], 7, .21 * s))
  } else if (kind === 'deer') {
    // The base sits at the brisket; neck, antlers, eyes and muzzle all turn about it.
    parts.push(contour(coat, 10, [
      [-.092, .196, .18], [.15, .178, .192, .074], [.376, .135, .152, .179],
      [.55, .107, .129, .262], [.709, .119, .122, .309, 0, dark],
    ]))
    const skull = contour(coat, 12, [
      [-.13, .081, .124], [-.04, .152, .18], [.09, .14, .153, -.008],
      [.214, .094, .09, -.053], [.351, .075, .068, -.117, 0, BIB.deer],
    ], true)
    parts.push(skull.translate(0, .696, .315), ...ears(kind, .091, .761, .271, .265, 1.08),
      ...eyes(kind, .114, .717, .469, .033), ...snout(kind, .583, .68, .067, .047),
      oval(BIB.deer, [0, .447, .325], [.092, .209, .065], 8))
    for (const s of [-1, 1]) {
      parts.push(sweep(0x98653c, .037, [[s * .079, .795, .309], [s * .139, .928, .276],
        [s * .199, 1.076, .161], [s * .287, 1.209, .111], [s * .344, 1.361, .029]], .18, 6))
      for (let j = 0; j < 3; j++) {
        const h = .913 + j * .14, x = s * (.133 + j * .066), z = .282 - j * .084
        parts.push(sweep(0xc89660, .023, [[x, h, z], [x * 1.13, h + .088, z + .077],
          [x * 1.1, h + .21, z + .117]], .11))
      }
    }
  } else if (kind === 'ox') {
    parts.push(contour(coat, 14, [
      [-.333, .158, .224, -.086], [-.197, .277, .304], [.034, .278, .301, .016],
      [.196, .236, .271, -.007, 0, 0xc4874e], [.449, .189, .207, -.049, 0, BIB.ox],
      [.629, .203, .16, -.087, 0, BIB.ox],
    ], true), ...ears(kind, .191, .072, -.133, .292, 1.87), ...eyes(kind, .226, .076, .196, .044),
    ...snout(kind, -.074, .646, .237, .15),
    sweep(0xffdea9, .064, [[0, .294, .036], [0, .28, .184], [0, .177, .438]], .72),
    contour(0x45232a, 12, [[.422, .218, .236, -.058], [.488, .219, .228, -.062]], true))
    for (const s of [-1, 1]) {
      parts.push(sweep(IVORY, .084, [[s * .169, .173, -.049], [s * .324, .21, -.04],
        [s * .487, .294, .038], [s * .57, .43, .079], [s * .592, .527, .124]], .04, 8))
      parts.push(sweep(0x54272a, .024, [[s * .213, -.038, .472], [s * .272, -.031, .139],
        [s * .287, .012, -.133], [s * .183, .284, -.154]]))
      parts.push(oval(0xffbc53, [s * .268, -.025, .122], [.031, .053, .044]))
    }
  } else {
    parts.push(oval(coat, [0, .005, .06], [.349, .389, .382], 12), ...eyes(kind, .148, .046, .39, .065),
      oval(0x708978, [0, -.198, .284], [.296, .174, .23], 9),
      oval(dark, [0, -.004, .435], [.107, .114, .108]),
      oval(0x352831, [0, -.172, .492], [.209, .024, .031]))
    for (const s of [-1, 1]) {
      parts.push(oval(dark, [s * .146, .142, .371], [.195, .076, .091], 8, s * .23),
        sweep(IVORY, .045, [[s * .155, -.246, .443], [s * .173, -.153, .50], [s * .15, -.054, .49]], .12),
        sweep(0x404c50, .116, [[s * .2, .237, .041], [s * .319, .377, .027], [s * .387, .448, -.02]], .055))
    }
  }
  return joinForms(parts, `muzzle:${kind}`)
}

export function wolfBrush() {
  return contour(0x716962, 9, [
    [-.97, .018, .018, -.565, 0, 0x211f25], [-.821, .087, .082, -.505, 0, 0x302f33],
    [-.56, .149, .161, -.348], [-.308, .145, .168, -.154], [-.105, .117, .145, -.056],
    [.098, .075, .11, -.046, 0, 0x413d3a],
  ], true)
}

const RADIUS = { wolf: .115, bear: .184, boar: .134, ox: .152, deer: .081, troll: .203 }

export function animalLimb(kind: Kind, length: number, upper: boolean, front: boolean) {
  const w = RADIUS[kind], coat = COAT[kind], dark = DARK[kind]
  const hock = front ? .22 : -.58
  const light = kind === 'wolf' || kind === 'deer' ? BIB[kind] : coat
  if (kind === 'bear' && front && upper) return contour(coat, 10, [
    [-length - .065, .118, .123, .011, 0, dark], [-length * .74, .153, .176, .013],
    [-length * .39, .205, .228, .05], [.02, .234, .302, .03],
    [.196, .218, .259, -.018], [.348, .167, .211, -.052, 0, 0x45282a],
  ])
  if (upper) return contour(coat, 8, [
    [-length - w * .31, w * .61, w * .66, 0, 0, dark],
    [-length * .83, w * .7, w * .87, w * hock * .3],
    [-length * .49, w * .97, w * 1.25, w * hock],
    [-length * .044, w * 1.18, w * 1.52, 0],
    [w * 1.32, w * 1.09, w * 1.39], [w * 2.17, w * .34, w * .57, 0, 0, dark],
  ])
  return contour(dark, 7, [
    [-length + .018, w * .51, w * .65, .013, 0, dark],
    [-length * .817, w * .55, w * .63, -.006, 0, light],
    [-length * .61, w * .44, w * .52, w * hock * .5, 0, light],
    [-length * .27, w * .56, w * .72, w * hock], [-.02, w * .73, w * .78, 0, 0, coat],
    [w * .39, w * .46, w * .58],
  ])
}

export function animalFoot(kind: Kind, front: boolean) {
  const w = RADIUS[kind], parts = []
  if (kind === 'ox' || kind === 'deer' || kind === 'boar') {
    for (const side of [-1, 1]) parts.push(contour(0x332027, 7, [
      [0, w * .4, w, w * .24, side * w * .43],
      [w * .31, w * .48, w * 1.08, w * .2, side * w * .43],
      [w * .92, w * .32, w * .59, -.002, side * w * .29, 0x5a3b31],
    ]))
  } else if (front && kind === 'troll') {
    parts.push(oval(COAT.troll, [0, -.067, .014], [.181, .23, .165], 8))
    for (let i = -1; i <= 2; i++) parts.push(oval(DARK.troll, [(i - .5) * .083, -.192, .094], [.044, .096, .077], 6))
  } else {
    const width = w * (kind === 'wolf' ? 1.05 : 1.23)
    parts.push(oval(DARK[kind], [0, w * .506, w * .28], [width, w * .53, w * 1.18], 7))
    for (let i = -1; i <= 1; i++) {
      parts.push(oval(kind === 'wolf' ? BIB.wolf : COAT[kind], [i * width * .58, w * .31, w * (1.14 - Math.abs(i) * .13)],
        [width * .36, w * .31, w * .58], 5))
    }
  }
  return joinForms(parts, `${kind}-foot`)
}

export function songbird() {
  const parts = [
    oval(0x47465a, [0, .008, .012], [.11, .116, .202], 10),
    oval(0xd97739, [0, -.018, .089], [.096, .093, .153], 9),
    oval(0x31334a, [0, .106, .148], [.098, .096, .102], 9),
    oval(0xffb656, [0, .071, .186], [.081, .067, .066], 7),
  ]
  for (const side of [-1, 1]) {
    parts.push(oval(0xf8ce87, [side * .079, .121, .186], [.019, .025, .026]),
      oval(0x15151f, [side * .086, .12, .189], [.018, .019, .021]),
      oval(0xffffff, [side * .096, .126, .201], [.005, .005, .005], 5))
  }
  for (let i = -2; i <= 2; i++) parts.push(oval(i === 0 ? 0x8a7764 : 0x35344a, [0, .005, -.244],
    [.027, .015, .151 - .012 * Math.abs(i)], 6).rotateY(i * .121).rotateX(.135))
  return joinForms(parts, 'redbreast')
}

export function flightFeathers(side: number) {
  const parts = [oval(0x515368, [side * .126, 0, .006], [.157, .036, .107], 9)]
  for (let i = 0; i < 8; i++) {
    const length = .207 - i * .012
    const angle = .27 + i * .131
    const plume = oval(i % 2 ? 0x30344b : 0x41485f, [side * length * .81, .012, 0], [length, .014, .033], 6)
    parts.push(plume.rotateY(side * angle).translate(side * (.197 - i * .013), 0, .069 - i * .014))
  }
  parts.push(oval(0xf0ca90, [side * .154, .028, -.024], [.116, .012, .039], 7).rotateY(side * .41))
  return joinForms(parts, 'flight-feathers')
}
