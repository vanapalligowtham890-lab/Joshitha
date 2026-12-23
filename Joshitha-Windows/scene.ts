import { Easing } from '@tweenjs/tween.js'
import { H, W, sat, smooth, tilt } from './portrait'
import { createWords, finish, lift } from './words'
import { sky, seededRandom } from './sky'

export type Mode = 'intro' | 'portrait' | 'zoom'
export type Status = { mode: Mode; paused: boolean; reduced: boolean }
export function scene(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  heading: HTMLElement,
  caption: HTMLElement,
  emit: (status: Status) => void
) {
  const ctx = canvas.getContext('2d')!
  const words = createWords(image)
  const garden = sky(ctx)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const random = seededRandom(798)
  let reduced = motion.matches
  let time = reduced ? finish : 0,
    frame = 0,
    last = 0,
    paused = false,
    mode: Mode = reduced ? 'portrait' : 'intro'
  let width = 0,
    height = 0,
    dpr = 1,
    scale = 1,
    midY = 0,
    startSize = 0,
    startY = 0,
    finalY = 0,
    finalSize = 0
  let gx = 0,
    gy = 0,
    tx = 0,
    ty = 0,
    nextLook = 0,
    blinkAt = finish + 650
  let focusX = 271,
    focusY = 285,
    tapX = 0,
    tapY = 0,
    tapped = -2000
  let fromX = focusX,
    fromY = focusY,
    toX = focusX,
    toY = focusY
  let zoom = 0,
    initialZoom = 0,
    zoomStart = -2000

  function announce() {
    canvas.dataset.state = mode
    emit({ mode, paused, reduced })
  }
  function schedule() {
    if (!document.hidden && !frame) frame = requestAnimationFrame(draw)
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    // Limit backing store cost on high-density phones and ultra-wide monitors.
    dpr = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(4200000 / (width * height)))
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    const tall = smooth((height / width - 0.8) / 0.83)
    const compact = height < 420
    midY = height * (compact ? 0.42 : 0.442 + 0.02 * tall)
    scale = Math.min((width * (0.77 + 0.255 * tall)) / W, (height * (compact ? 0.43 : 0.462)) / H)
    startSize = Math.min(width * 0.207, height * 0.204)
    startY = height * 0.438
    finalY = height * (0.135 + 0.122 * tall)
    finalSize = Math.min(width * 0.155, height * (compact ? 0.124 : 0.115))
    caption.style.top =
      (compact ? height * 0.68 : Math.max(height * (0.69 - 0.09 * tall), midY + H * scale * 0.56)) + 'px'
    schedule()
  }
  function gaze(dt: number) {
    if (time < finish || reduced) return
    if (time >= nextLook) {
      tx = (random() - 0.5) * 15
      ty = (random() - 0.5) * 6
      nextLook = time + 1150 + random() * 1340
    }
    if (time >= blinkAt + 290) blinkAt = time + 1480 + random() * 460
    const b = time - blinkAt
    const blink = b < 0 ? 0 : b < 100 ? smooth(b / 100) : 1 - smooth((b - 100) / 190)
    const easing = 1 - Math.exp(-dt / 115)
    gx += (tx + Math.sin(time * 0.0011) * 0.9 - gx) * easing
    gy += (ty + Math.cos(time * 0.00085) * 0.5 - gy) * easing
    words.update(gx, gy, blink * 0.995)
  }
  function draw(now: number) {
    frame = 0
    const still = reduced
    const dt = last && !paused && !still ? Math.min(100, now - last) : 0
    last = now
    time += dt
    if (mode === 'intro' && time >= finish) {
      mode = 'portrait'
      announce()
    }
    const target = Number(mode === 'zoom')
    const progress = still ? 1 : Easing.Cubic.InOut(sat((time - zoomStart) / 900))
    zoom = initialZoom + (target - initialZoom) * progress
    focusX = fromX + (toX - fromX) * progress
    focusY = fromY + (toY - fromY) * progress
    const up = lift(time)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    garden.draw(width, height, time, zoom, smooth((time - 2800) / 2450))

    const size = startSize + (finalSize - startSize) * up
    const y = startY + (finalY - startY) * up
    heading.style.fontSize = startSize + 'px'
    heading.style.transform = 'translate(-50%,-50%) translateY(' + y + 'px) scale(' + size / startSize + ')'
    heading.style.opacity = String((1 - smooth((zoom - 0.015) / 0.32)) * (0.5 + 0.5 * smooth(time / 740)))
    caption.style.opacity = String(smooth((time - 4750) / 1260) * (1 - smooth(zoom / 0.38)))

    gaze(dt)
    const zoomScale = Math.min(width / 320, height / 192)
    const s = scale + (zoomScale - scale) * zoom
    const dx = focusX - W / 2,
      dy = focusY - H / 2,
      c = Math.cos(tilt),
      sn = Math.sin(tilt)
    // Interpolate the pan independently of magnification. The chosen iris
    // travels directly from its resting point to the center of the close-up.
    const x = width / 2 - (dx * c - dy * sn) * zoomScale * zoom
    const cameraY = midY + (height * 0.45 - midY) * zoom - (dx * sn + dy * c) * zoomScale * zoom
    const age = (time - tapped) / 1100
    words.render(ctx, time, s, x, cameraY, zoom, focusX, focusY, age, still)
    if (time < finish) words.scatter(ctx, time, width, height, startSize, startY, scale, midY)
    if (!still) garden.burst(tapX, tapY, age)
    if (!paused && !still) schedule()
  }

  function reset(skip: boolean) {
    time = skip || reduced ? finish : 0
    mode = time === finish ? 'portrait' : 'intro'
    zoom = initialZoom = tx = ty = gx = gy = nextLook = last = 0
    zoomStart = tapped = -2000
    blinkAt = finish + 650
    words.update(0, 0, 0)
    words.highlight(0, 0, -2000)
    announce()
    schedule()
  }
  function replay() {
    paused = false
    reset(false)
  }
  function togglePause() {
    if (reduced) return
    paused = !paused
    last = 0
    announce()
    schedule()
  }
  function aim(x: number, y: number) {
    if (paused || reduced || mode === 'intro') return
    if (mode === 'zoom') words.highlight(x * dpr, y * dpr, time)
    tx = Math.tanh(((x - width / 2) / width) * 4) * 11
    ty = Math.tanh(((y - midY) / height) * 5) * 4.5
    nextLook = time + 1650
  }
  function changeZoom(right: boolean) {
    initialZoom = zoom
    zoomStart = paused ? time - 900 : time
    fromX = toX = focusX
    fromY = toY = focusY
    if (mode === 'zoom') {
      mode = 'portrait'
      tapped = -2000
    } else {
      mode = 'zoom'
      toX = right ? 824 : 271
      toY = right ? 264 : 285
      // A second tap can reverse an unfinished zoom or select the other eye.
      if (!zoom) {
        fromX = toX
        fromY = toY
      }
      tapped = time
      if (blinkAt > time + 760) blinkAt = time + 670
    }
    announce()
    schedule()
  }
  function activate(x = width / 2, y = midY) {
    if (mode === 'intro') {
      reset(true)
      return
    }
    aim(x, y)
    tapX = x
    tapY = y
    changeZoom(x >= width / 2)
  }
  function escape() {
    if (mode === 'zoom') changeZoom(false)
  }
  function visibility() {
    if (frame) cancelAnimationFrame(frame)
    frame = last = 0
    schedule()
  }
  function preference() {
    reduced = motion.matches
    paused = false
    reset(true)
  }
  motion.addEventListener('change', preference)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('resize', resize)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  announce()
  return {
    activate,
    replay,
    escape,
    togglePause,
    aim,
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', visibility)
      motion.removeEventListener('change', preference)
    },
  }
}
