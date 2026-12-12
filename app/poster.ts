import { paint } from './city'

// Draw a portable invite without sending the code to a remote renderer.
export async function poster(code: string, frequency: string, notes: number, sender: string) {
  const image = document.createElement('canvas')
  image.width = 1080
  image.height = 1350
  const c = image.getContext('2d')!
  const sky = document.createElement('canvas')
  paint(sky, 810, 1012)
  c.imageSmoothingEnabled = false
  c.drawImage(sky, 0, 0, 1080, 1350)
  const shade = c.createLinearGradient(0, 0, 0, 1350)
  shade.addColorStop(0, '#100e2680')
  shade.addColorStop(0.47, '#04051e00')
  shade.addColorStop(0.72, '#07061dbb')
  shade.addColorStop(1, '#04031cff')
  c.fillStyle = shade
  c.fillRect(0, 0, 1080, 1350)
  await document.fonts.ready
  await Promise.all([document.fonts.load('400 140px Archivo'), document.fonts.load('700 35px Mono')])
  c.textAlign = 'center'
  c.font = '700 32px Mono'
  c.fillStyle = '#ffb085'
  c.fillText('P I R A T E    R A D I O     /     ' + frequency + '  FM', 540, 116)
  c.save()
  c.translate(540, 295)
  c.transform(1, 0, -0.2, 1, 0, 0)
  c.font = '400 142px Archivo'
  c.fillStyle = '#dc5756'
  c.fillText('NIGHTWIRE', 0, 8, 925)
  c.fillStyle = '#fff0da'
  c.fillText('NIGHTWIRE', 0, 0, 925)
  c.restore()
  c.font = '700 42px Grotesk'
  c.fillStyle = '#fff7f0'
  c.shadowColor = '#080316'
  c.shadowBlur = 15
  c.fillText(sender + (notes === 8 ? ' left you a track.' : ' left you a signal.'), 540, 381)
  c.shadowBlur = 0
  c.fillStyle = '#ffb58c'
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i < notes ? '#ff9962' : '#595269'
    c.fillRect(210 + 84 * i, 895, 72, 14)
  }
  c.fillStyle = '#ffe7d4'
  c.font = '700 34px Mono'
  c.fillText(notes === 8 ? 'SIDE A   /   TRACK UNLOCKED' : notes + ' OF 8 NOTES   /   YOUR TURN', 540, 987)
  c.font = '700 85px Mono'
  c.fillText(code, 540, 1126, 970)
  c.fillStyle = '#ffb088'
  c.font = '700 34px Grotesk'
  c.fillText(
    notes === 8
      ? 'Enter the code in Nightwire to hear the track.'
      : 'Enter the code in Nightwire. Echo it. Add a note.',
    540,
    1248,
  )
  return new Promise<Blob>((ok, no) =>
    image.toBlob((b) => (b ? ok(b) : no(new Error('PNG failed'))), 'image/png'),
  )
}
