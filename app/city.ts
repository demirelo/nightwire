// Draw the nocturnal skyline on a pixel grid once per resize. Animate only beacons.
type Light = { x: number; y: number; r: number; offset: number }

export function paint(canvas: HTMLCanvasElement, width: number, height: number) {
  const mobile = width < 680
  const zoom = Math.max(1.35, Math.min(3, Math.max(width / 800, height / 450)))
  const W = (canvas.width = Math.max(1, Math.round(width / zoom)))
  const H = (canvas.height = Math.max(1, Math.round(height / zoom)))
  const ctx = canvas.getContext('2d', { alpha: false })!
  const lights: Light[] = []
  const round = Math.round
  const size = Math.max(0.6, Math.min(1.4, H / 450))
  const u = (n: number) => round(n * size)
  let seed = 323
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (n: number) => Math.floor(n * rng())
  const one = (colors: string[]) => colors[pick(colors.length)]
  type Ink = CanvasGradient | string
  function box(x: number, y: number, w: number, h: number, c: Ink) {
    ctx.fillStyle = c
    ctx.fillRect(round(x), round(y), round(w), round(h))
  }
  function line(x0: number, y0: number, x1: number, y1: number, c: Ink, n = 1, drop = 0) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      box(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + 4 * t * (1 - t) * drop, n, n, c)
    }
  }
  function vertical(y: number, h: number, stops: [number, string][]) {
    const g = ctx.createLinearGradient(0, y, 0, y + h)
    for (const [stop, c] of stops) g.addColorStop(stop, c)
    return g
  }
  function glow(x: number, y: number, r: number, c: string) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, c)
    g.addColorStop(1, c.slice(0, 7) + '00')
    box(x - r, y - r, r * 2, r * 2, g)
  }
  function orb(x: number, y: number, r: number, c: Ink) {
    for (let i = -r; i <= r; i++) {
      const half = round(Math.sqrt(r * r - i * i))
      box(x - half, y + i, 2 * half + 1, 1, c)
    }
  }
  function beacon(x: number, y: number, r = 7) {
    lights.push({ x: round(x), y: round(y), r, offset: r > 8 ? 0 : rng() * 5 })
  }
  const horizon = round(H * (mobile ? 0.32 : 0.58))
  const moonX = round(W * (mobile ? 0.86 : Math.max(0.802, Math.min(0.9, 0.5 + 353 / width))))
  const moonY = round(H * (mobile ? 0.119 : 0.237))
  const radius = Math.max(1, round(Math.min(H * 0.064, W * (mobile ? 0.078 : 0.072))))
  const base = vertical(0, horizon, [
    [0, '#090919'],
    [0.17, '#18123a'],
    [0.39, '#412279'],
    [0.57, '#7b3797'],
    [0.74, '#d05595'],
    [0.86, '#f97c85'],
    [1, '#ffd299'],
  ])
  box(0, 0, W, H, base)
  for (let i = 0; i < (W * horizon) / 330; i++) {
    const x = pick(W),
      y = pick(horizon * 0.67)
    const c = one(['#937cb4', '#7963b4', '#fff1db', '#9381e1', '#c6a7de'])
    if (rng() < 0.042) {
      glow(x, y, 5, '#bc88ff8a')
      box(x, y - 1, 1, 3, '#bc9ddb')
      box(x - 1, y, 3, 1, '#bc9ddb')
    }
    box(x, y, 1, 1, c)
  }
  glow(moonX, moonY, radius * 4.5, '#ff806360')
  glow(moonX, moonY, radius * 2, '#ff9c6ec0')
  glow(moonX, moonY, radius * 1.23, '#ffe3a7')
  orb(
    moonX,
    moonY,
    radius,
    vertical(moonY - radius, radius * 2, [
      [0, '#fff0c3'],
      [0.57, '#ffcc95'],
      [1, '#ff967d'],
    ]),
  )
  for (let i = 0; i < 4; i++) {
    const y = moonY + radius * (0.35 + i * 0.143)
    box(moonX - radius * 1.7 + pick(radius * 0.5), y, radius * (0.3 + rng() * 1.35), 1, '#ffab9f90')
  }
  function cloud(x: number, y: number, w: number, depth: number, top: string, rim: string) {
    const layers = 5 + pick(5)
    for (let i = 0; i < layers; i++) {
      const a = x + rng() * w * 0.74,
        b = w * (0.12 + rng() * 0.43)
      const d = 1 + pick(depth)
      const v = y + rng() * depth * 0.54
      for (let r = 0; r < d; r++)
        box(a + (r / d) * b * 0.45, v - r, b * (1 - r / d) + pick(8), 1, r === 0 ? rim : top)
      if (i % 3 === 0) box(a - pick(12), v + 2, b * 0.7, 1, rim)
    }
  }
  for (let i = 0; i < W / 53; i++) {
    const x = pick(W + 130) - 90,
      y = horizon * (0.31 + rng() * 0.45)
    const high = y < horizon * 0.57
    if (high && Math.abs(y - moonY) < radius * 0.55 && Math.abs(x + 40 - moonX) < radius + 60) continue
    cloud(
      x,
      y,
      u(67 + pick(130)),
      u(2 + pick(5)),
      high ? '#28176269' : '#57256ba6',
      high ? '#af60948d' : '#ef819d92',
    )
  }
  for (let i = 0; i < W / 36; i++)
    cloud(
      pick(W + 60) - 60,
      horizon * (0.77 + rng() * 0.19),
      u(50 + pick(80)),
      u(4 + pick(10)),
      '#87307475',
      '#ffbe8ca6',
    )
  box(moonX - radius * 1.33, moonY + radius * 0.61, radius * 2.62, 2, '#e57c8cc9')
  box(moonX - radius * 1.91, moonY + radius * 0.83, radius * 3.52, 1, '#c3678be0')
  box(moonX - radius * 0.56, moonY + radius * 0.94, radius * 1.7, 1, '#bb5394')

  // Progressively darker layers give the city a sense of scale.
  function skyline(
    y: number,
    height: number,
    min: number,
    max: number,
    body: string,
    side: string,
    windowColors: string[],
    step: number,
  ) {
    let x = -pick(max)
    while (x < W) {
      const w = min + pick(max - min),
        z = round(y - height * (0.18 + rng() * 0.8))
      const edge = round(w * (0.15 + rng() * 0.23)),
        left = x < W * 0.56
      if (rng() < 0.28) box(x + pick(w - 2), z - pick(9), 1, 10, body)
      box(x + pick(w * 0.5), z - pick(5), round(w * 0.46), 6, body)
      box(x, z, w, H, body)
      box(x + (left ? w - edge : 0), z, edge, H, side)
      const lit = one(windowColors)
      const rows = step * (1 + pick(2))
      for (let j = z + 3; j < Math.min(H, z + height + 56); j += rows) {
        if (rng() < 0.3) continue
        for (let k = x + 2; k < x + w - 2; k += step)
          if (rng() < 0.47) box(k, j, step < 4 ? 1 : step - 2, 1, rng() < 0.1 ? one(windowColors) : lit)
      }
      x += w + pick(2)
    }
  }
  skyline(horizon * 1.05, horizon * 0.18, 4, 11, '#b0598a', '#ca6b88', ['#f99993', '#f3a295'], 2)
  skyline(horizon * 1.13, horizon * 0.27, 7, 17, '#713a76', '#985086', ['#ca7a9f', '#ffc1a3', '#aa67ac'], 3)
  const roofY = round(H * (mobile ? 0.54 : 0.7))
  function highrise(x: number, y: number, w: number, accent: string) {
    const dark = '#211b4d',
      mid = '#352166'
    const side = round(w * 0.24)
    box(x + 3, y - 6, w - 6, 7, mid)
    box(x + 6, y - 9, w * 0.4, 5, dark)
    box(x + 6, y - 20, 1, 18, dark)
    box(x + w - 8, y - 13, 1, 10, dark)
    beacon(x + 6, y - 20, 4)
    box(x, y, w, H, dark)
    box(x + w - side, y, side, H, mid)
    box(x + 2, y, w - 3, 1, accent)
    for (let j = y + 3; j < roofY + 20; j += 4) {
      const c = one(['#493884', '#563391', '#9d5192', '#5e4baa'])
      for (let i = x + 2; i < x + w - 1; i += 3) if (rng() < 0.64) box(i, j, 2, 2, rng() < 0.12 ? accent : c)
      if (rng() < 0.13) box(x - 1, j, w + 2, 2, dark)
    }
    box(x - 1, y + 6, 1, w * 0.9, accent)
    glow(x + w * 0.5, y, w * 0.96, accent + '3d')
  }
  highrise(round(W * 0.022), round(horizon * 0.74), u(19), '#ff9aca')
  highrise(round(W * 0.21), round(horizon * 0.81), u(28), '#ff998a')
  highrise(round(W * 0.742), round(horizon * 0.75), u(31), '#9988ff')
  highrise(round(W * 0.894), round(horizon * 0.815), u(23), '#f677a2')
  skyline(horizon * 1.26, horizon * 0.29, 11, 23, '#331e58', '#4d2874', ['#9c55b2', '#f69098', '#9072d1'], 4)
  skyline(
    horizon * 1.39,
    horizon * 0.34,
    14,
    32,
    '#1a153e',
    '#271950',
    ['#6d4cb1', '#c75094', '#4348a9', '#ff9498'],
    5,
  )
  if (mobile) skyline(H * 0.67, H * 0.21, 16, 32, '#17112f', '#231741', ['#7657c8', '#903982', '#c96086'], 6)
  const near = '#0d0b22',
    detail = '#21193f',
    shadow = '#070719'
  function aerial(x: number, y: number, h: number) {
    box(x, y - h, 1, h, near)
    box(x - 7, y - h + 2, 15, 1, near)
    for (let k = -6; k <= 6; k += 4) box(x + k, y - h, 1, 5, near)
    box(x - 4, y - h + 8, 9, 1, near)
  }
  function rooftop(x: number, y: number, w: number, wall: string, edge: string, lit: boolean) {
    box(x, y, w, H, wall)
    box(x - 2, y - 1, w + 4, 3, shadow)
    box(x - 2, y - 1, w + 4, 1, edge)
    box(x + w - 3, y + 2, 3, H, detail)
    for (let j = y + 8; j < H; j += 12) {
      box(x, j + 7, w, 1, shadow)
      for (let k = x + 6; k < x + w - 5; k += 7) {
        const isLit = lit && rng() < 0.14
        const c = isLit ? one(['#ff907b', '#98599f', '#6965cd', '#d6408d']) : '#191737'
        box(k - 1, j - 1, 5, 7, shadow)
        box(k, j, 3, 4, c)
        if (isLit) glow(k + 1, j + 1, 7, c + '46')
        if (rng() < 0.7) box(k, j + 1, 3, 1, wall)
      }
    }
  }
  const dark = vertical(0, H, [
    [0, '#2d154f'],
    [0.45, '#130e2e'],
    [1, '#09091c'],
  ])
  // Guyed lattice tower, with outdoor equipment and maintenance platforms.
  const mastX = round(W * (mobile ? 0.126 : Math.min(0.135, Math.max(0.082, 0.5 - 332 / width))))
  const top = round(H * (mobile ? 0.088 : 0.19))
  const foot = roofY - u(5)
  const mastHeight = foot - top
  const spread = round(Math.min(mastHeight * 0.127, W * 0.052))
  const baseX = mastX + spread
  rooftop(-2, roofY + u(18), mastX + spread + u(37), near, '#773a7a', true)
  rooftop(mastX - spread - u(12), roofY, spread * 2 + u(24), near, '#7a428d', true)
  aerial(baseX + u(18), roofY + u(18), u(29))
  aerial(mastX - spread - u(18), roofY + u(18), u(43))
  for (let i = 0; i < 3; i++) {
    box(baseX + 5 + i * 7, roofY + 11, 6, 6, near)
    box(baseX + 4 + i * 7, roofY + 10, 8, 1, detail)
  }
  const topFrame = round(top + mastHeight * 0.218)
  for (const side of [-1, 1]) {
    const x = mastX + side * spread * 3
    line(mastX, topFrame + 7, x, foot + 54, '#25133d85')
    line(mastX, topFrame + mastHeight * 0.28, x, foot + 50, '#25133d90')
  }
  box(mastX, top, 1, foot - top, dark)
  for (let i = 0; i < 4; i++) {
    box(mastX - 1, top + 4 + i * 6, 3, 4, near)
    box(mastX + 1, top + 4 + i * 6, 1, 3, '#ff4586')
  }
  box(mastX - 1, top + 25, 3, topFrame - top - 24, near)
  let prevS = 1,
    prevY = topFrame
  for (let i = 1; i <= 13; i++) {
    const a = round(spread * (i / 13) ** 1.74) + 1
    const y = round(topFrame + ((foot - topFrame) * i) / 13)
    for (const side of [-1, 1]) {
      line(mastX + side * prevS, prevY, mastX + side * a, y, dark, i < 6 ? 1 : 2)
      line(mastX + side * prevS, prevY, mastX - side * a, y, '#160e2e')
      if (side === 1 && i > 4) line(mastX + prevS + 2, prevY, mastX + a + 2, y, '#ac467e99')
    }
    box(mastX - a, y, 2 * a + 1, 1, dark)
    if ([1, 4, 8, 11].includes(i)) {
      box(mastX - a - 4, y, 2 * a + 9, 2, near)
      box(mastX - a - 4, y - 3, 2 * a + 9, 1, dark)
      for (let k = -a - 4; k <= a + 4; k += 3) box(mastX + k, y - 3, 1, 3, dark)
      if (i === 4 || i === 8) beacon(mastX + a + 4, y - 4, 6)
    }
    if (i === 2 || i === 5) {
      box(mastX - a - 4, y - 3, 4, 7, near)
      box(mastX - a - 7, y - 6, 3, 12, near)
      box(mastX - a - 6, y - 6, 1, 12, '#4f3572')
      box(mastX + a + 1, y - 4, 5, 1, near)
      box(mastX + a + 5, y - 8, 2, 9, near)
    }
    prevS = a
    prevY = y
  }
  for (let i = -1; i <= 1; i++) box(mastX + spread * i - 3, foot, 7, 6, near)
  beacon(mastX, top, 12)
  line(-5, roofY - u(97), mastX - spread * 0.45, foot - mastHeight * 0.31, near, 1, u(18))
  line(-5, roofY - u(89), mastX - spread * 0.45, foot - mastHeight * 0.31, near, 1, u(16))

  // Water tank and power lines on the opposite side of the city.
  const tankX = round(W * (mobile ? 0.88 : Math.max(0.875, Math.min(0.932, 0.5 + 332 / width))))
  const tankY = round(roofY - u(15))
  const half = round(Math.min(W * 0.06, u(19)))
  rooftop(tankX - half - u(17), tankY - u(3), W - tankX + half + u(24), near, '#663176', true)
  for (const side of [-1, 1]) {
    line(tankX + side * (half - 3), tankY - u(32), tankX - side * (half - 3), tankY - 5, near, 2)
    box(tankX + side * (half - 3), tankY - u(34), 2, u(32), near)
  }
  for (let i = 0; i < 10; i++) box(tankX - (i * half) / 9, tankY - u(73) + i, (2 * i * half) / 9 + 1, 1, near)
  box(tankX - half, tankY - u(73) + 9, half * 2 + 1, u(45) - 9, near)
  box(tankX - half + 1, tankY - u(73) + 10, half * 0.36, u(45) - 12, '#28184a')
  for (let k = 2; k < half * 2; k += 3) box(tankX - half + k, tankY - u(73) + 9, 1, u(45) - 10, '#16112f')
  for (let i = 0; i < 4; i++)
    box(tankX - half - 2, tankY - u(73) + 9 + (i * (u(45) - 10)) / 3, half * 2 + 5, 2, near)
  box(tankX - 1, tankY - u(73) - 3, 3, 6, near)
  box(tankX - half - 3, tankY - u(73) + 8, half * 2 + 7, 2, near)
  line(tankX, tankY - u(73), tankX - half - 2, tankY - u(73) + 8, '#65356f')
  aerial(tankX + half + 9, tankY - 4, u(64))
  const poleX = round(W * 0.979)
  const poleY = round(H * (mobile ? 0.385 : 0.38))
  const farX = tankX - u(134),
    farY = tankY - u(42)
  box(farX, farY - 6, 2, H, near)
  box(poleX, poleY, 3, H, near)
  for (let i = 0; i < 3; i++) {
    box(poleX - 10, poleY + 7 + i * 8, 23, 2, near)
    for (const off of [-9, -5, 5, 9]) box(poleX + off, poleY + 4 + i * 8, 2, 3, near)
    box(farX - 5, farY + i * 6, 10, 1, near)
    line(poleX - 8, poleY + 5 + i * 8, farX + 4, farY + i * 6, near, 1, u(25 + i * 5))
    line(poleX + 9, poleY + 5 + i * 8, W + 1, poleY - 8 + i * 7, near, 1, 1)
  }
  for (let i = 0; i < 2; i++) {
    const x = i ? W * 0.76 : -W * 0.04
    const y = H * (i ? 0.81 : 0.84)
    rooftop(x, y, W * 0.29, shadow, '#2b1b4a', false)
    for (let j = 0; j < W * 0.29; j += 9) box(x + j, y - 10, 1, 10, near)
    box(x, y - 11, W * 0.29, 1, near)
    box(x, y - 7, W * 0.29, 1, near)
    for (let j = 0; j < 2; j++) {
      box(x + u(36 + 25 * j), y - u(23), u(22), u(23), shadow)
      box(x + u(35 + 25 * j), y - u(24), u(24), 2, detail)
      for (let k = 0; k < 4; k++) box(x + u(39 + 25 * j), y - u(20) + k * 3, u(15), 1, '#19132d')
    }
  }
  box(
    0,
    0,
    W,
    H,
    vertical(0, H, [
      [0, '#0908201f'],
      [0.58, '#07071b00'],
      [0.81, '#05051677'],
      [1, '#050515ef'],
    ]),
  )
  for (let i = 0; i < W * H * 0.032; i++) box(pick(W), pick(H), 1, 1, rng() > 0.5 ? '#c3a1ff0d' : '#11052f16')
  return lights
}

export function mountCity(canvas: HTMLCanvasElement): () => void {
  let timer = 0,
    resize = 0
  let lights: Light[] = []
  const base = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })!
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  function pulse() {
    for (const { x, y, r, offset } of lights) {
      const power = motion.matches
        ? 0.77
        : 0.2 + 0.8 * ((Math.sin(Date.now() * 0.0032 + offset) + 1) * 0.5) ** 4
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, 'rgba(255,87,91,' + power + ')')
      g.addColorStop(0.34, 'rgba(255,19,80,' + power * 0.51 + ')')
      g.addColorStop(1, 'rgba(255,0,86,0)')
      ctx.drawImage(base, x - r, y - r, 2 * r, 2 * r, x - r, y - r, 2 * r, 2 * r)
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
      ctx.fillStyle = power > 0.48 ? '#ffddd7' : '#ff4268'
      ctx.fillRect(x, y, r > 8 ? 2 : 1, r > 8 ? 2 : 1)
    }
  }
  function draw() {
    if (!canvas.clientWidth || !canvas.clientHeight) return
    lights = paint(base, canvas.clientWidth, canvas.clientHeight)
    canvas.width = base.width
    canvas.height = base.height
    ctx.drawImage(base, 0, 0)
    pulse()
  }
  function refresh() {
    window.clearInterval(timer)
    if (!motion.matches && !document.hidden) timer = window.setInterval(pulse, 100)
    pulse()
  }
  draw()
  refresh()
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(resize)
    resize = requestAnimationFrame(draw)
  })
  observer.observe(canvas)
  motion.addEventListener('change', refresh)
  document.addEventListener('visibilitychange', refresh)
  return () => {
    window.clearInterval(timer)
    cancelAnimationFrame(resize)
    observer.disconnect()
    motion.removeEventListener('change', refresh)
    document.removeEventListener('visibilitychange', refresh)
  }
}
