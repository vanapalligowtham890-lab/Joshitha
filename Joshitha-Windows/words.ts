import { Easing } from '@tweenjs/tween.js'
import { W, H, tilt, sat, smooth, surface, portrait } from './portrait'
import { seededRandom } from './sky'

const word = 'JOSHITHA'
const tw = 28,
  th = 6
export const finish = 6100
export const lift = (time: number) => Easing.Cubic.InOut(sat((time - 1200) / 2450))

// Collect positions on the actual title strokes so the first words grow out of the ink.
function titleInk() {
  const sample = surface(800, 320)
  sample.fillStyle = 'white'
  sample.font = '200px "Great Vibes", serif'
  sample.textAlign = 'center'
  sample.textBaseline = 'middle'
  sample.fillText('Joshitha', 400, 160)
  const pixels = sample.getImageData(0, 0, 800, 320).data
  const points: number[] = []
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] > 140) points.push(i / 4)
  return points
}

function stamp(color: string) {
  const text = surface(168, 36)
  text.fillStyle = text.strokeStyle = color
  text.font = 'bold 35px monospace'
  text.textAlign = 'center'
  text.textBaseline = 'middle'
  text.lineWidth = 1.5
  text.strokeText(word, 84, 19, 161)
  text.fillText(word, 84, 19, 161)
  return text.canvas
}

export function createWords(img: HTMLImageElement) {
  const { field, buf, update } = portrait(img)
  const ink = titleInk()
  const rand = seededRandom(148)
  const colors = ['#ffccd3', '#fff3d9', '#dbc8ff', '#aecbff'].map(stamp)
  const grid = surface(W * 2, H * 2)
  const layer = surface(W * 2, H * 2)
  grid.scale(2, 2)
  layer.scale(2, 2)
  const tiles: Array<{
    x: number
    y: number
    dx: number
    dy: number
    radius: number
    angle: number
    delay: number
    land: number
    color: number
  }> = []
  for (let row = 0; row < H / th; row++) {
    for (let x = tw / 2 + ((row % 2) * tw) / 2; x < W; x += tw) {
      const y = row * th + th / 2
      const index = (y * W + x) * 4
      if (!buf[index + 3]) continue
      const origin = ink[Math.floor(rand() * ink.length)] ?? 128400
      const radius = Math.sqrt(rand()) * 0.47
      const angle = rand() * Math.PI * 2
      // Stagger across the face from the irises out to the temples.
      const irisX = x < W / 2 ? 271 : 824
      const d = Math.hypot(x - irisX, y - (x < W / 2 ? 285 : 264))
      tiles.push({
        x,
        y,
        dx: (origin % 800) - 400,
        dy: Math.floor(origin / 800) - 160,
        radius,
        angle,
        delay: rand(),
        land: sat(d / 440) * 0.57 + rand() * 0.43,
        color: Math.floor(rand() * 4),
      })
      grid.drawImage(colors[0], x - tw / 2, y - th / 2, tw, th)
    }
  }
  let cached = false
  const detail = surface(1, 1)
  let hoverX = 0,
    hoverY = 0,
    hovered = -2000
  function highlight(x: number, y: number, time: number) {
    hoverX = x
    hoverY = y
    hovered = time
  }

  function weave() {
    layer.save()
    // During normal play only the eyes change. Reuse the rest of the texture.
    if (cached) {
      layer.beginPath()
      layer.rect(120, 150, 830, 232)
      layer.clip()
    }
    cached = true
    layer.clearRect(0, 0, W, H)
    layer.drawImage(grid.canvas, 0, 0, W, H)
    layer.globalCompositeOperation = 'source-in'
    layer.drawImage(field.canvas, 0, 0)
    layer.restore()
  }

  // Draw close-ups directly at screen resolution. This keeps the letters sharp
  // and avoids animating thousands of words outside the visible part of the face.
  function magnify(
    ctx: CanvasRenderingContext2D,
    time: number,
    zoom: number,
    focusX: number,
    focusY: number,
    age: number,
    still: boolean
  ) {
    const { width, height } = ctx.canvas
    if (detail.canvas.width !== width || detail.canvas.height !== height) {
      detail.canvas.width = width
      detail.canvas.height = height
    }
    detail.clearRect(0, 0, width, height)
    const m = ctx.getTransform()
    const inv = m.inverse()
    const midX = width / 2,
      midY = height / 2
    const cx = midX * inv.a + midY * inv.c + inv.e,
      cy = midX * inv.b + midY * inv.d + inv.f
    const rx = midX * Math.abs(inv.a) + midY * Math.abs(inv.c) + tw
    const ry = midX * Math.abs(inv.b) + midY * Math.abs(inv.d) + th + 16
    const hotX = hoverX * inv.a + hoverY * inv.c + inv.e
    const hotY = hoverX * inv.b + hoverY * inv.d + inv.f
    const touch = still ? 0 : zoom * (1 - smooth((time - hovered) / 1200))
    detail.save()
    detail.setTransform(m)
    for (const p of tiles) {
      if (Math.abs(p.x - cx) > rx || Math.abs(p.y - cy) > ry) continue
      const dx = p.x - focusX,
        dy = p.y - focusY
      const d = Math.hypot(dx, dy)
      const ring =
        age < 1 && age >= 0 ? Math.exp(-(((d - age * 280) / 38) ** 2)) * Math.sin(age * Math.PI) : 0
      const wave = Math.sin(d * 0.066 - time * 0.0035)
      const pull = still ? 0 : ((ring * 12 + wave * 1.3) * zoom) / (d + 1)
      const near = touch * Math.exp(-((p.x - hotX) ** 2 + (p.y - hotY) ** 2) / 980)
      const x = p.x + dx * pull + (p.x - hotX) * near * 0.28
      const y =
        p.y +
        dy * pull +
        (p.y - hotY) * near * 0.19 +
        (still ? 0 : 0.48 * zoom * Math.cos(time * 0.0025 - d * 0.041))
      detail.drawImage(colors[0], x - tw / 2, y - th / 2, tw, th)
    }
    // A single glyph mask carries both the moving portrait and the passing light.
    detail.globalCompositeOperation = 'source-in'
    detail.drawImage(field.canvas, 0, 0)
    if (!still) {
      const radius = 400 * ((time % 4200) / 4200)
      const shine = detail.createRadialGradient(
        focusX,
        focusY,
        Math.max(0, radius - 28),
        focusX,
        focusY,
        radius + 28
      )
      shine.addColorStop(0, '#ffafdb00')
      shine.addColorStop(0.5, '#ffeac773')
      shine.addColorStop(1, '#ccbfff00')
      detail.globalAlpha = zoom
      detail.globalCompositeOperation = 'source-atop'
      detail.fillStyle = shine
      detail.fillRect(0, 0, W, H)
      if (touch > 0) {
        const light = detail.createRadialGradient(hotX, hotY, 2, hotX, hotY, 48)
        light.addColorStop(0, '#ffddabda')
        light.addColorStop(1, '#ff81ae00')
        detail.globalAlpha = touch
        detail.fillStyle = light
        detail.fillRect(hotX - 48, hotY - 48, 96, 96)
      }
    }
    detail.restore()
    ctx.resetTransform()
    ctx.drawImage(detail.canvas, 0, 0)
  }

  function scatter(
    ctx: CanvasRenderingContext2D,
    time: number,
    w: number,
    h: number,
    size: number,
    originY: number,
    scale: number,
    baseY: number
  ) {
    if (time < 800 || time > finish) return
    const c = Math.cos(tilt),
      sn = Math.sin(tilt)
    const mobile = w < 640
    ctx.save()
    for (let i = 0; i < tiles.length; i += mobile ? 7 : 3) {
      const p = tiles[i]
      const start = 800 + p.delay * 840
      if (time < start) continue
      const out = smooth((time - start) / 1780)
      const back = Easing.Cubic.InOut(sat((time - 2170 - p.land * 1480) / 2240))
      if (back === 1) continue
      const a = p.angle + out * 0.6 + back * 0.46
      const ox = (p.dx * size) / 200,
        oy = (p.dy * size) / 200 + originY
      const x = ox + (Math.cos(a) * w * p.radius - ox) * out
      const y = oy + ((0.49 + Math.sin(a) * p.radius) * h - oy) * out
      const dx = p.x - W / 2,
        dy = p.y - H / 2
      const tx = (dx * c - dy * sn) * scale,
        ty = (dx * sn + dy * c) * scale + baseY
      const width =
        Math.max(14, Math.min(37, w / 41)) * (0.52 + p.delay * 0.66) * (1 - back) + tw * scale * back
      const height = (width * th) / tw
      const fadeByTitle = 1 - 0.8 * smooth((h * 0.27 - y) / (0.13 * h))
      ctx.globalAlpha =
        smooth((time - start) / 420) *
        (0.21 + 0.51 * p.delay) *
        (1 - smooth((back - 0.71) / 0.29)) *
        fadeByTitle
      ctx.drawImage(
        colors[p.color],
        w / 2 + x + (tx - x) * back - width / 2,
        y + (ty - y) * back - height / 2,
        width,
        height
      )
    }
    ctx.restore()
  }

  function render(
    ctx: CanvasRenderingContext2D,
    time: number,
    scale: number,
    centerX: number,
    centerY: number,
    zoom: number,
    focusX: number,
    focusY: number,
    age: number,
    still: boolean
  ) {
    const reveal = smooth((time - 2970) / 2940)
    if (!reveal) return
    ctx.save()
    ctx.translate(centerX, centerY)
    ctx.scale(scale, scale)
    ctx.rotate(tilt)
    ctx.translate(-W / 2, -H / 2)
    const close = smooth((zoom - 0.15) / 0.5)
    if (close < 1) {
      weave()
      ctx.imageSmoothingQuality = 'medium'
      ctx.globalAlpha = reveal * (1 - close)
      ctx.drawImage(layer.canvas, 0, 0, W, H)
      ctx.globalAlpha = reveal * 0.6 * (1 - close)
      ctx.drawImage(layer.canvas, 0, 0, W, H)
    }
    if (close > 0) {
      ctx.globalAlpha = close
      if (close < 1) ctx.globalCompositeOperation = 'lighter'
      magnify(ctx, time, zoom, focusX, focusY, age, still)
    }
    ctx.restore()
  }
  return { scatter, render, update, highlight }
}
