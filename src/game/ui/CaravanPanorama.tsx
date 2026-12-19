import { useEffect, useRef } from 'react'
import caravan from '../../assets/caravan-key-art.svg'
import { artVariation, fbm3 } from '../art/index.ts'

// The wagon is the origin on both plates. Sizes are in brush coordinates, not CSS pixels.
const HEIGHT = 520
const SUN = -167
const dust = artVariation(106, 'title:pollen')
const motes = Array.from({ length: 52 }, () => ({
  x: dust.range(-680, 500), y: dust.range(203, 472), size: dust.range(.75, 2.7),
  duration: dust.range(4, 12), offset: dust.range(-14, 0),
}))

type Paint = string | CanvasGradient

function paintPlate(canvas: HTMLCanvasElement, focus: number, foreground: boolean) {
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (!w || !h) return
  const resolution = Math.min(window.devicePixelRatio, 2, 2880 / w)
  canvas.width = Math.round(w * resolution)
  canvas.height = Math.round(h * resolution)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Korovany: could not paint the menu landscape')
  const ctx = context
  const scale = canvas.height / HEIGHT
  const origin = (focus + (w - canvas.parentElement!.clientWidth) * .5) * canvas.width / w
  ctx.setTransform(scale, 0, 0, scale, origin, 0)
  const left = -origin / scale - 2, right = (canvas.width - origin) / scale + 2
  const art = artVariation(407, foreground ? 'title:verge' : 'title:valley')
  const { range, signed, pick } = art
  function gradient(top: number, bottom: number, ...colors: string[]): CanvasGradient {
    const result = ctx.createLinearGradient(0, top, 0, bottom)
    colors.forEach((color, index) => result.addColorStop(index / (colors.length - 1), color))
    return result
  }
  function shape(color: Paint, ...points: number[]) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
    ctx.closePath()
    ctx.fill()
  }
  function glow(x: number, y: number, radius: number, color: string) {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius)
    halo.addColorStop(0, color)
    halo.addColorStop(1, color.slice(0, 7) + '00')
    ctx.fillStyle = halo
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  function pine(x: number, y: number, height: number, color: Paint, light?: string) {
    const spread = range(.13, .24) * height
    const tip = x + signed(height * .047)
    shape(color, x - height * .018, y, tip, y - height, x + height * .021, y)
    const tiers = height > 100 ? 16 : height > 42 ? 8 : 4
    for (let i = 0; i < tiers; i++) {
      const t = (i + 1) / tiers
      const origin = tip + (x - tip) * t
      const top = y - height * (1.06 - t * .78)
      for (const s of [-1, 1]) {
        const reach = s * spread * (.12 + .88 * t) * range(.73, 1.21)
        const end = top + height * range(.18, .28)
        shape(color, origin - s, top, origin + reach * .57, end - height * .068,
          origin + reach, end, origin + reach * .67, end - height * .012,
          origin + reach * .81, end + height * .018, origin + reach * .32, end - height * .016,
          origin - s, end)
        if (light && s * (SUN - x) > 0) {
          shape(light, origin + reach * .19, top + (end - top) * .4, origin + reach, end,
            origin + reach * .57, end - height * .032)
        }
      }
    }
  }

  if (foreground) {
    const field = (x: number) => 375 + 9 * Math.sin(x * .011) + 6 * Math.sin(x * .025) -
      Math.min(145, Math.max(0, Math.abs(x) - 254) * .28) + fbm3(x * .028, 1, 1, 297) * 12
    for (let x = left; x < right; x += range(6, 23)) {
      if (Math.abs(x) < 268) continue
      const distance = Math.min(1, (Math.abs(x) - 263) * .0036)
      pine(x, field(x) + 14, 22 + distance * range(60, 310), pick(['#192537', '#213447', '#253b45']), '#be7853aa')
    }
    for (const x of [-439, -370, 364, 460]) pine(x, field(x) + 20, range(205, 379), '#122332', '#a16a48')
    const bank: number[] = []
    for (let x = left; x < right + 6; x += 5) bank.push(x, field(x))
    shape(gradient(334, 485, '#d98c47', '#733832', '#211c2c', '#151a23'), ...bank, right, HEIGHT, left, HEIGHT)
    shape('#fdb259', -390, 373, -160, 377, 82, 380, 296, 374, 535, 401, 205, 399, 8, 410, -223, 398)
    for (let i = 0; i < 1000; i++) {
      const x = signed(530), y = range(381, 432)
      shape(pick(['#f99e5080', '#ffdd8699', '#8d443470', '#3b222d55']),
        x, y, x + range(2, 66), y + signed(4), x + range(0, 25), y + range(1, 5))
    }
    for (let i = 0; i < 2900; i++) {
      const x = range(left, right)
      const y = Math.abs(x) < 185 ? range(416, 464) : field(x) + range(5, 120)
      const high = range(12, 46)
      const green = pick(['#523331', '#553636', '#382638', '#192530', '#142629', '#151c29'])
      shape(green, x - 3, y + 33, x - 6, y - high, x, y - 6, x + 3, y - high * .72,
        x + 4, y, x + 14, y - high * .48, x + 5, y + 35, x, y + 45)
      if (i % 4 === 0) {
        const flower = pick(['#ff6a55', '#ea6458', '#ffc75f', '#d54358', '#a04753'])
        shape(flower, x - 7, y - high, x - 8, y - high - 6, x - 5, y - high - 5,
          x - 2, y - high - 8, x, y - high - 4, x - 3, y - high)
      }
    }
    for (const x of [-591, -494, 530]) pine(x, 480, 545, '#111c29', '#583044')
    return
  }

  ctx.fillStyle = gradient(0, 330, '#384875', '#b16986', '#fd8b65', '#ffd075', '#ffecac')
  ctx.fillRect(left, 0, right - left, HEIGHT)
  glow(SUN, 180, 418, '#ffd268ee')
  glow(SUN, 175, 146, '#fff68bee')
  for (let i = 0; i < 54; i++) {
    const cx = range(left, right), cy = range(-12, 186)
    const width = range(45, 370) * (1 - cy / 325)
    const contour: number[] = []
    for (let j = -24; j <= 24; j++) {
      const sweep = Math.abs(j / 24)
      contour.push(cx + j / 24 * width, cy - width * (.052 + .08 * fbm3(j * .14, i, 0, 323)) * (1 - sweep) + j * .38)
    }
    const lit = cy > 120 || Math.abs(cx - SUN) < 190
    shape(lit ? '#ffd4818c' : '#fa927477', ...contour, cx + width * .24, cy + 11, cx - width * .62, cy - 2)
    shape(lit ? '#e8735f7a' : '#683e668a', ...contour, cx + width * .24, cy + 7, cx - width * .62, cy - 4)
  }

  for (let layer = 0; layer < 3; layer++) {
    if (layer === 0) {
      ctx.fillStyle = '#fffdca'
      ctx.beginPath()
      ctx.arc(SUN, 161, 49, 0, Math.PI * 2)
      ctx.fill()
    }
    const ridge = (x: number) => 205 + 41 * layer - Math.min(1, Math.abs(x - SUN) / 310) * (94 - 13 * layer)
      + (fbm3(x * .009, layer, .5, 713, 5) * 85 + fbm3(x * .064, layer, .23, 78) * 19)
        * (.32 + .68 * Math.min(1, Math.abs(x - SUN) / 240))
    const edge: number[] = []
    for (let x = left; x < right + 4; x += 3) edge.push(x, ridge(x))
    const ink = ['#ab6880', '#71456a', '#3f3a5b'][layer]
    shape(gradient(82, 331, ink, layer < 2 ? '#db7975' : '#85526d'), ...edge, right, HEIGHT, left, HEIGHT)
    if (layer < 2) {
      for (let j = 4; j < edge.length; j += 2) {
        const x = edge[j], y = edge[j + 1]
        if ((y - edge[j - 1]) * (x - SUN) > 0) continue
        const slope = Math.sign(SUN - x) * range(13, 48)
        shape(layer === 0 ? '#ffc38395' : '#fa956878', x, y, edge[j - 2], edge[j - 1],
          x + slope, y + range(18, 78), x + .36 * slope, y + 17)
      }
    } else {
      for (let x = left; x < right; x += range(3, 7)) pine(x, ridge(x) + 4, range(6, 27), '#59425c')
    }
    glow(SUN, 259, 196 - 26 * layer, '#ffac4c87')
  }
  ctx.fillStyle = gradient(277, 407, '#ffb574', '#ce7770', '#493858')
  ctx.fillRect(left, 280, right - left, 240)
  for (let i = 0; i < 1000; i++) {
    const x = range(-660, 480), y = range(280, 387)
    ctx.fillStyle = Math.abs(x - SUN) < range(16, 106) ? '#fff7aeeb' : pick(['#f9937b80', '#ffca8880', '#66386166'])
    ctx.fillRect(x, y, range(2, 34), range(.4, 2.5))
  }

  // The old viaduct spans the last bright gap between the two wooded shores.
  const stone = '#563750'
  ctx.fillStyle = stone
  ctx.fillRect(-43, 245, 313, 7)
  for (let i = 0; i < 7; i++) {
    const x = -43 + i * 45
    ctx.beginPath()
    ctx.moveTo(x, 302)
    ctx.lineTo(x, 248)
    ctx.lineTo(x + 45, 248)
    ctx.lineTo(x + 45, 302)
    ctx.lineTo(x + 40, 302)
    ctx.quadraticCurveTo(x + 39, 253, x + 22, 253)
    ctx.quadraticCurveTo(x + 5, 253, x + 4, 302)
    ctx.fill()
    ctx.fillStyle = '#ffb46b'
    ctx.fillRect(x - 2, 246, 1.6, 44)
    ctx.fillStyle = stone
    ctx.fillRect(x - 3, 238, 6, 12)
  }
  const tower = (x: number, bottom: number, w: number, h: number, flag: boolean) => {
    const y = bottom - h
    ctx.fillStyle = '#49304b'
    ctx.fillRect(x - w / 2, y, w, h)
    ctx.fillStyle = '#e88c62'
    ctx.fillRect(x - w / 2, y, w * .32, h)
    ctx.fillStyle = '#915068'
    ctx.fillRect(x - w * .18, y, w * .19, h)
    ctx.fillStyle = '#372c4a'
    ctx.fillRect(x - w * .6, y - 3, w * 1.2, w * .24)
    ctx.fillStyle = '#ffb568'
    ctx.fillRect(x - w * .6, y - 3, w * .64, 2)
    const tip = y - w * 1.6 - 7
    shape('#402a48', x - w * .74, y - 4, x - w * .36, y - w * .56, x, tip,
      x + w * .4, y - w * .52, x + w * .74, y - 4)
    shape('#ba4a50', x - w * .74, y - 4, x - w * .36, y - w * .56, x, tip, x - 1, y - 4)
    ctx.fillStyle = '#322340'
    ctx.fillRect(x - .8, tip - 11, 1.6, 16)
    if (flag) shape('#ca2340', x, tip - 11, x - w * .79, tip - 16, x - w * 1.47, tip - 12,
      x - w, tip - 9, x - w * 1.34, tip - 5, x - w * .72, tip - 8, x, tip - 3)
    for (let j = y + w * .33; j < bottom - 3; j += 14) {
      ctx.fillStyle = '#392943'
      ctx.fillRect(x - w * .42, j, 2, 7)
      ctx.fillStyle = '#ffda7c'
      ctx.fillRect(x + 3, j + 2, 2.5, 5.5)
      if (w > 18) ctx.fillRect(x + 8, j + 2, 2, 5.5)
    }
  }
  for (const [x, w, height] of [[169, 23, 76], [214, 27, 125], [242, 19, 97], [193, 19, 90], [275, 17, 67]]) {
    tower(x, 218, w, height, true)
  }
  ctx.fillStyle = '#54314a'
  ctx.fillRect(139, 166, 139, 65)
  shape('#7a374f', 141, 166, 178, 137, 235, 137, 269, 166)
  for (let i = 0; i < 21; i++) {
    ctx.fillStyle = '#422947'
    ctx.fillRect(140 + i * 7, 164, 4, 7)
    ctx.fillStyle = '#ffcd78'
    ctx.fillRect(140 + i * 7, 176, 2.5, 7)
  }
  for (const x of [136, 180, 227, 279]) tower(x, 224, range(18, 24), range(49, 78), false)
  for (let i = 0; i < 26; i++) {
    const x = range(86, 322), y = 189 + Math.abs(x - 210) * .33 + signed(8)
    ctx.fillStyle = pick(['#aa5c61', '#e78b60', '#70405c'])
    ctx.fillRect(x, y, 21, 24)
    shape('#512e48', x - 3, y, x + 9, y - 11, x + 23, y)
    ctx.fillStyle = '#ffcc66'
    ctx.fillRect(x + 5, y + 4, 3, 4)
  }
  shape('#40304c', 57, 266, 146, 205, 226, 194, 304, 215, right, 168, right, 368, 89, 329)
  for (let i = 0; i < 95; i++) {
    const x = range(93, 396), y = 195 + Math.abs(x - 216) * .36 + signed(12)
    shape(pick(['#853f52', '#67405a', '#392944', '#dc7861']), x, y, x + range(3, 29), y - 6,
      x - range(2, 36), y + range(33, 92))
  }
  for (const side of [-1, 1]) {
    const front: number[] = []
    for (let n = 0; n <= Math.max(-left, right) + 320; n += 4) {
      const x = n * side - 49
      const y = 341 - Math.min(174, n * .27) + Math.sin(n * .028) * 16
      front.push(x, y)
      pine(x, y + 6, range(12, 52), '#302e48')
    }
    shape(gradient(235, 405, '#302e48', '#673445'), ...front, front.at(-2)!, HEIGHT, -49, HEIGHT)
  }
  glow(SUN, 265, 290, '#ff9c4c47')
}

export function CaravanPanorama() {
  const root = useRef<HTMLDivElement>(null)
  const valley = useRef<HTMLCanvasElement>(null)
  const verge = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const host = root.current!, far = valley.current!, near = verge.current!
    const resize = new ResizeObserver(() => {
      const w = host.clientWidth
      const focus = w <= 720 ? w * .53 : Math.min(w * .713, w * .5 + 407)
      host.style.setProperty('--focus', `${focus}px`)
      paintPlate(far, focus, false)
      paintPlate(near, focus, true)
    })
    resize.observe(host)
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') {
        host.style.setProperty('--pan', `${(event.clientX / window.innerWidth - .5) * 30}px`)
      }
    }
    window.addEventListener('pointermove', move)
    return () => {
      resize.disconnect()
      window.removeEventListener('pointermove', move)
    }
  }, [])
  return (
    <div className="menu-atmosphere" aria-hidden="true" ref={root}>
      <canvas className="painted-valley" ref={valley} />
      <canvas className="painted-verge" ref={verge} />
      <img className="hero-key-art" src={caravan} alt="" draggable={false} />
      <svg className="evening-air" viewBox="-500 0 1000 520">
        {motes.map(({ x, y, size, duration, offset }, i) => (
          <circle key={i} cx={x} cy={y} r={size} style={{ animationDuration: `${duration}s`, animationDelay: `${offset}s` }} />
        ))}
        <g className="evening-flock">
          {[[0, 0], [-29, 12], [-67, 20], [-54, -4], [-96, 3], [-124, -10], [-80, -14]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x - 70},${y + 115}) scale(${.95 - i * .06})`}>
              <path d="M-11 -5Q-4 -6 0 0Q5 -6 11 -4Q4 -4 0 3Q-5 -4 -11 -5Z" style={{ animationDelay: `${i * -.43}s` }} />
            </g>
          ))}
        </g>
      </svg>
    </div>
  )
}
