import { surface } from './portrait'

export function seededRandom(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

function light(color: string, star = false) {
  const sprite = surface(48, 48)
  const glow = sprite.createRadialGradient(24, 24, 0, 24, 24, 24)
  glow.addColorStop(0, color + 'd0')
  glow.addColorStop(0.3, color + '44')
  glow.addColorStop(1, color + '00')
  sprite.fillStyle = glow
  sprite.fillRect(0, 0, 48, 48)
  sprite.fillStyle = color
  if (star) {
    sprite.fillRect(22, 8, 4, 32)
    sprite.fillRect(12, 22, 24, 4)
    sprite.fillRect(19, 19, 10, 10)
  }
  sprite.fillStyle = '#fffce9'
  sprite.fillRect(22, 22, 4, 4)
  return sprite.canvas
}

function petal(high: string, low: string) {
  const sprite = surface(9, 7)
  const map = ['     ++  ', '   ++**++', '  +****+ ', ' +****++ ', ' ****++  ', ' *+++    ', ' ++      ']
  map.forEach((line, y) =>
    [...line].forEach((cell, x) => {
      if (cell === ' ') return
      sprite.fillStyle = cell === '*' ? high : low
      sprite.fillRect(x, y, 1, 1)
    })
  )
  return sprite.canvas
}

export function sky(ctx: CanvasRenderingContext2D) {
  const rand = seededRandom(19)
  const flecks = Array.from({ length: 340 }, () => ({
    x: rand(),
    y: rand(),
    z: rand(),
    phase: rand() * 2 * Math.PI,
    speed: rand() * 0.7 + 0.5,
  }))
  const gold = light('#ffc56a')
  const stars = [light('#ffdcaf', true), light('#b5cfff', true), light('#ffb8d5', true)]
  const petals = [petal('#ffccdd', '#fa76a8'), petal('#ffdfe4', '#ff97bf'), petal('#c8baff', '#967be9')]
  const glint = (x: number, y: number, size: number, i: number) => {
    ctx.drawImage(stars[i % 3], x - size / 2, y - size / 2, size, size)
  }

  function draw(w: number, h: number, time: number, zoom: number, formation: number) {
    const t = time / 1000,
      count = Math.round(Math.min(310, 82 + (w * h) / 7200))
    ctx.save()
    ctx.fillStyle = 'rgba(3,4,27,' + 0.8 * zoom + ')'
    if (zoom) ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#ffe8fa'
    for (let i = 0; i < count; i++) {
      const { x, y, z, phase, speed } = flecks[i]
      const pulse = 0.5 + 0.5 * Math.sin(phase + t * speed * 2)
      const px = x * w,
        py = y * h * 0.81
      const dim = Math.abs(x - 0.5) < 0.3 && y > 0.33 && y < 0.75 ? 0.39 : 1
      ctx.globalAlpha = (0.21 + 0.78 * pulse) * dim * (1 - 0.87 * zoom)
      if (z > 0.89) glint(px, py, 9 + 13 * pulse, i)
      else {
        const r = z > 0.64 ? 1.8 : 1
        ctx.fillRect(Math.floor(px), Math.floor(py), r, r)
      }
      // The opening meteor shower dissolves as the last glyphs land.
      if (formation < 1 && i < count / 4) {
        const by = ((y + t * 0.14 * speed) % 1) * h
        for (let j = 0; j < 8; j++) {
          ctx.globalAlpha = 0.35 * (1 - j / 8) ** 2 * (1 - formation) * z
          ctx.fillRect(px, by - j * 6, 1.5, j ? 5 : 2)
        }
      }
    }
    // Long, infrequent shooting stars high above the lettering.
    const cycle = t % 10
    if (cycle < 1.25) {
      const x = w * (0.88 - 0.34 * cycle),
        y = h * (0.035 + 0.21 * cycle)
      ctx.fillStyle = '#ffe8f5'
      for (let i = 0; i < 32; i++) {
        ctx.globalAlpha = Math.sin((cycle * Math.PI) / 1.25) * (1 - i / 32) ** 3 * (1 - zoom)
        ctx.fillRect(x + w * i * 0.0034, y - h * i * 0.0021, 2, 1.5)
        if (!i) glint(x, y, 17, 0)
      }
    }
    // Tiny fireflies drift just over the banks of flowers.
    for (let i = 0; i < count * 0.18; i++) {
      const { x, y, z, phase, speed } = flecks[i + 45]
      const side = i % 2 ? 1 : -1
      const px = w * (0.5 + side * (0.5 - x * 0.31)) + 14 * Math.sin(t * speed + phase)
      const py = h * (0.52 + x * 0.23 + y * 0.27) + 12 * Math.sin(t * 0.62 + phase)
      ctx.globalAlpha = (0.19 + 0.76 * (0.5 + 0.5 * Math.cos(phase + t * 2 * speed)) ** 2) * (1 - zoom)
      const size = 10 + z * 24
      ctx.drawImage(gold, px - size / 2, py - size / 2, size, size)
    }
    // Square-edged petals flip in depth as they drift past the viewer.
    ctx.imageSmoothingEnabled = false
    for (let i = 0; i < Math.min(36, count * 0.14); i++) {
      const { x, y, z, phase, speed } = flecks[i + 105]
      const fall = (y + t * speed * 0.037) % 1
      const px = ((x * w + fall * w * 0.22 + Math.sin(phase + t * 0.72) * 32) % (w + 30)) - 15
      const py = fall * (h + 32) - 16
      const size = (0.72 + z * 1.14) * Math.min(1.3, Math.max(0.78, w / 1250))
      const center = Math.abs(px - w * 0.5) < w * 0.32 && Math.abs(py - h * 0.47) < h * 0.23
      ctx.save()
      ctx.globalAlpha = (0.4 + 0.5 * z) * (center ? 0.2 : 1) * (1 - zoom)
      ctx.translate(Math.round(px), Math.round(py))
      ctx.rotate(Math.sin(phase + t * speed) * 1.12 + 0.5)
      ctx.scale(size, size * Math.cos(t * 1.4 + phase))
      ctx.drawImage(petals[i % 3], -4, -3)
      ctx.restore()
    }
    ctx.restore()
  }

  function burst(x: number, y: number, age: number) {
    if (age < 0 || age > 1) return
    ctx.save()
    for (let i = 0; i < 24; i++) {
      const { z, phase } = flecks[i]
      const distance = (1 - (1 - age) ** 3) * (50 + z * 105)
      ctx.globalAlpha = (1 - age) ** 1.5
      glint(x + distance * Math.cos(phase), y + distance * Math.sin(phase) + 24 * age ** 2, 8 + z * 21, i)
    }
    ctx.restore()
  }
  return { draw, burst }
}
