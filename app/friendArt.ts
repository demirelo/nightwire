import { paint } from './city'

type Highlight = { score: number; prompt: string; picked: string; guessed: string }
type Invite = { title: string; name: string; code: string; highlight?: Highlight }
type Pen = CanvasRenderingContext2D
type Ink = string | CanvasGradient
const cream = '#fff3da'
const peach = '#ff9d66'
const mint = '#7df9d8'
const midnight = '#100e26'
const site = 'nightwire-fm.demirelo.chatgpt.site'

function block(c: Pen, ink: Ink, x: number, y: number, w: number, h: number, r = 0) {
  c.fillStyle = ink
  if (!r) return c.fillRect(x, y, w, h)
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

function circle(c: Pen, ink: Ink, x: number, y: number, r: number) {
  c.fillStyle = ink
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}

function fade(c: Pen, y: number, height: number, ...colors: string[]) {
  const gradient = c.createLinearGradient(0, y, 0, y + height)
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}

function label(
  c: Pen,
  text: string,
  x: number,
  y: number,
  width: number,
  size: number,
  color: Ink,
  family = 'Grotesk',
) {
  c.direction = 'ltr'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const font = (s: number) => (family === 'Archivo' ? '400 ' : '700 ') + s + 'px ' + family + ', sans-serif'
  c.font = font(size)
  const measured = c.measureText(text).width
  if (measured > width) c.font = font((size * width) / measured)
  c.fillStyle = color
  c.fillText(text, x, y, width)
}

async function scene(w: number, h: number) {
  await Promise.all(
    ['400 80px Archivo', '700 40px Grotesk', '700 40px Mono'].map((face) =>
      document.fonts.load(face).catch(() => []),
    ),
  )
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  const sky = document.createElement('canvas')
  const wide = w > h
  const top = wide ? -60 : 0
  const lights = paint(sky, wide ? 1200 : 810, wide ? 690 : 1012)
  const pen = sky.getContext('2d')!
  for (const light of lights) {
    pen.shadowBlur = light.r
    pen.shadowColor = '#ff5960'
    block(pen, '#ff7665', light.x - 1, light.y - 1, 2, 2)
  }
  c.imageSmoothingEnabled = false
  c.drawImage(sky, 0, top, w, h - top)
  block(c, fade(c, 0, h, '#0b082433', '#10082900', '#0e0b2600', '#0f0c23e5', '#0c0a1b'), 0, 0, w, h)
  if (wide) {
    const shade = c.createLinearGradient(0, 0, 800, 0)
    shade.addColorStop(0, '#100b29f0')
    shade.addColorStop(0.6, '#100b29aa')
    shade.addColorStop(1, '#100b2900')
    block(c, shade, 0, 0, w, h)
  }
  return c
}

function wordmark(c: Pen, x: number, y: number, w: number) {
  c.save()
  c.translate(x, y)
  c.transform(1, 0, -0.2, 1, 0, 0)
  c.shadowColor = '#f95b7377'
  c.shadowBlur = 38
  label(c, 'NIGHTWIRE', 0, w / 125, w, w / 6, '#da4b54', 'Archivo')
  c.shadowBlur = 0
  label(c, 'NIGHTWIRE', 0, 0, w, w / 6, fade(c, -w / 26, w / 11, '#fffbe6', '#ffe5c0', '#ffa474'), 'Archivo')
  c.restore()
}

function reel(c: Pen, x: number, angle: number) {
  c.save()
  c.translate(x, 225)
  c.rotate(angle)
  circle(c, '#514664', 0, 0, 68)
  circle(c, '#171628', 0, 0, 65)
  for (let i = 0; i < 24; i++) {
    block(c, i % 2 ? '#b3b6c2' : '#f1ede5', -3, -62, 6, 8)
    c.rotate(Math.PI / 12)
  }
  circle(c, cream, 0, 0, 54)
  circle(c, '#b0aab2', 0, 0, 48)
  circle(c, '#0b0b1b', 0, 0, 43)
  for (let i = 0; i < 6; i++) {
    block(c, '#d0bbad', -9, -44, 18, 18, 2)
    block(c, cream, -8, -45, 16, 15, 2)
    c.rotate(Math.PI / 3)
  }
  c.restore()
}

// Draw the cassette at a fixed scale, then position it on either canvas.
function cassette(c: Pen, x: number, y: number, zoom: number, title: string) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.124)
  c.scale(zoom, zoom)
  c.translate(-400, -250)
  c.shadowColor = '#080510cc'
  c.shadowBlur = 48 * zoom
  c.shadowOffsetY = 35 * zoom
  block(c, '#080611', 0, 12, 800, 498, 31)
  c.shadowOffsetY = 0
  c.shadowColor = '#fa7167cc'
  c.shadowBlur = 24 * zoom
  block(c, '#ff7d77', 0, 0, 800, 496, 29)
  c.shadowBlur = 0
  block(c, fade(c, 0, 504, '#fff1cf', '#ff9576', '#71558d', '#594779', '#c59fe0'), 0, 0, 800, 504, 29)
  block(c, fade(c, 0, 492, '#45405d', '#221e39', '#16132b'), 4, 5, 792, 495, 25)
  block(c, '#0c0b1a', 12, 13, 776, 476, 21)
  for (let i = 0; i < 70; i++) block(c, '#343046', 16, 44 + i * 6, 768, 3)
  block(c, '#625976', 47, 27, 706, 344, 20)
  block(c, '#141223', 47, 25, 706, 342, 20)
  block(c, fade(c, 38, 315, '#fff6da', '#f3d8ac'), 60, 38, 680, 316, 10)
  block(c, midnight, 80, 56, 56, 56, 7)
  label(c, 'A', 108, 86, 46, 42, cream, 'Archivo')
  c.save()
  c.translate(386, 88)
  c.transform(1, 0, -0.18, 1, 0, 0)
  label(c, title, 0, 0, 454, 44, midnight, 'Archivo')
  c.restore()
  label(c, 'C60', 672, 88, 86, 42, midnight, 'Mono')
  block(c, midnight, 60, 125, 680, 194)
  const stripes = ['#ff994d', '#fb5265', '#815ce7', '#55d8c2']
  stripes.forEach((tone, i) => block(c, tone, 60, 152 + i * 36, 680, 33))
  block(c, '#292239', 123, 131, 554, 187, 92)
  block(c, '#090815', 126, 134, 548, 181, 90)
  reel(c, 221, -0.23)
  reel(c, 579, 0.16)
  block(c, '#50425d', 307, 166, 186, 118, 16)
  c.save()
  block(c, fade(c, 170, 111, '#17172e', '#332b4c', '#282742'), 310, 169, 180, 112, 13)
  c.clip()
  for (let i = 0; i < 10; i++) {
    const tint = i % 2 ? '#211b2e' : '#100d20'
    circle(c, tint, 221, 225, 145 - i * 3)
    circle(c, tint, 579, 225, 111 - i * 3)
  }
  for (let i = 0; i < 17; i++) block(c, '#fbdcbd', 319 + i * 10, 218, 2, i % 4 === 0 ? 23 : 13)
  block(c, fade(c, 168, 42, '#fff2dc47', '#ffffff00'), 309, 168, 182, 42)
  c.restore()
  for (let i = 0; i < 23; i++) block(c, midnight, 86 + i * 7, 327, i % 3 ? 2 : 5, 18)
  label(c, 'STEREO   •   TYPE I', 401, 337, 255, 18, midnight, 'Mono')
  label(c, '▶   PLAY', 639, 338, 130, 19, midnight, 'Mono')
  for (const [cx, cy] of [
    [31, 32],
    [769, 32],
    [31, 466],
    [769, 466],
  ]) {
    circle(c, '#070715', cx, cy, 15)
    circle(c, fade(c, cy - 11, 22, '#fff1d5', '#655777'), cx, cy, 11)
    block(c, midnight, cx - 7, cy - 2, 14, 4)
    block(c, midnight, cx - 2, cy - 7, 4, 14)
  }
  c.beginPath()
  c.moveTo(132, 499)
  c.lineTo(161, 392)
  c.lineTo(639, 392)
  c.lineTo(668, 499)
  c.closePath()
  c.lineWidth = 4
  c.strokeStyle = '#79618b'
  c.stroke()
  c.fillStyle = fade(c, 392, 107, '#342e46', '#171629', '#363051')
  c.fill()
  for (const cx of [210, 285, 515, 590]) {
    const r = cx === 210 || cx === 590 ? 20 : 14
    circle(c, '#635877', cx, 454, r + 2)
    circle(c, '#080613', cx, 452, r)
  }
  const waveform = [12, 24, 16, 32, 46, 22, 38, 30, 14, 26, 36, 16, 10]
  waveform.forEach((high, i) => {
    block(c, mint, 337 + i * 10, 449 - high / 2, 6, high)
  })
  c.restore()
}

function png(c: Pen): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image export failed'))), 'image/png'),
  )
}

export async function socialCover(): Promise<Blob> {
  const c = await scene(1200, 630)
  wordmark(c, 338, 162, 555)
  label(c, 'How well do they', 338, 281, 562, 68, cream, 'Grotesk')
  label(c, 'know you?', 338, 356, 562, 68, cream)
  label(c, 'Six choices. One minute.', 338, 471, 558, 35, mint, 'Mono')
  cassette(c, 904, 333, 0.621, 'Secret Tape')
  return png(c)
}

function reveal(c: Pen, name: string, h: Highlight) {
  const score = h.score === 6 ? 'I got all 6 right.' : 'I got ' + h.score + ' of 6 right.'
  label(c, score, 540, 211, 948, 88, cream, 'Archivo')
  c.font = '700 48px Grotesk'
  const width = c.measureText(h.prompt).width
  if (width > 932 && h.prompt.includes(' ')) {
    // Break at the space nearest the visual center of the question.
    let split = 0
    let best = Infinity
    for (let at = 0; at < h.prompt.length; at++) {
      if (h.prompt[at] !== ' ') continue
      const gap = Math.abs(c.measureText(h.prompt.slice(0, at)).width - width / 2)
      if (gap < best) {
        split = at
        best = gap
      }
    }
    label(c, h.prompt.slice(0, split), 540, 858, 932, 48, cream)
    label(c, h.prompt.slice(split + 1), 540, 918, 932, 48, cream)
  } else {
    label(c, h.prompt, 540, 895, 932, 48, cream)
  }
  if (h.picked === h.guessed) {
    label(c, 'WE BOTH PICKED', 540, 1022, 928, 33, mint, 'Mono')
    label(c, h.picked, 540, 1107, 915, 76, cream, 'Archivo')
  } else {
    block(c, '#685378', 539, 996, 2, 155)
    label(c, 'I guessed', 284, 1022, 428, 35, peach, 'Mono')
    label(c, h.guessed, 284, 1100, 425, 50, cream)
    c.font = '700 26px Mono'
    const who = name && c.measureText(name + ' picked').width <= 428 ? name : 'They'
    label(c, who + ' picked', 796, 1022, 428, 35, mint, 'Mono')
    label(c, h.picked, 796, 1100, 425, 50, cream)
  }
}

export async function makeCard({ title, name, code, highlight }: Invite): Promise<Blob> {
  const c = await scene(1080, 1350)
  wordmark(c, 540, 98, highlight ? 604 : 812)
  if (highlight) {
    cassette(c, 540, 549, 0.859, title)
    reveal(c, name, highlight)
  } else {
    label(c, (name || 'Someone') + ' left you a tape.', 540, 226, 936, 62, cream)
    cassette(c, 540, 590, 1.059, title)
    label(c, 'Guess all six picks in 60 seconds.', 540, 974, 958, 58, cream)
    label(c, 'ENTER TAPE CODE', 540, 1072, 925, 30, peach, 'Mono')
    label(c, code, 540, 1155, 876, 100, mint, 'Mono')
  }
  block(c, '#413855', 75, 1230, 930, 2)
  label(c, site, 540, 1285, 920, 36, '#e6d9ef', 'Mono')
  return png(c)
}
