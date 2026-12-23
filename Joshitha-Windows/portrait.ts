export const W = 1100,
  H = 456,
  tilt = 0.039
export const sat = (x: number) => Math.min(1, Math.max(0, x))
export function smooth(x: number) {
  x = sat(x)
  return x * x * (3 - 2 * x)
}
export function surface(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}
// Traced lid landmarks in the upright, uncropped source.
const lids = [
  [
    [170, 438, 438],
    [193, 422, 465],
    [226, 405, 478],
    [263, 396, 482],
    [307, 395, 478],
    [350, 404, 473],
    [385, 425, 474],
    [406, 447, 475],
    [415, 471, 471],
  ],
  [
    [714, 467, 467],
    [733, 439, 466],
    [774, 399, 461],
    [816, 377, 460],
    [858, 373, 458],
    [900, 382, 451],
    [938, 397, 437],
    [979, 418, 418],
  ],
]
export function portrait(img: HTMLImageElement) {
  const src = surface(1182, 665)
  src.translate(0, 665)
  src.rotate(-Math.PI / 2)
  src.drawImage(img, 0, 0)
  const rgb = src.getImageData(0, 0, 1182, 665).data
  const grey = new Float32Array(1182 * 665)
  for (let i = 0; i < grey.length; i++)
    grey[i] = (0.23 * rgb[i * 4] + 0.67 * rgb[i * 4 + 1] + 0.1 * rgb[i * 4 + 2]) / 255
  const tone = new Float32Array(grey.length)
  for (let y = 100; y < 620; y++)
    for (let x = 18; x < 1164; x++) {
      const i = y * 1182 + x,
        v = grey[i]
      let mean = 0
      for (let j = -12; j <= 12; j += 6) for (let k = -12; k <= 12; k += 6) mean += grey[i + j * 1182 + k]
      tone[i] = sat(0.065 + 1.04 * v ** 1.39 + 0.55 * (v - mean / 25))
    }
  const field = surface(W, H),
    data = field.createImageData(W, H),
    buf = data.data
  // A feathered alpha mask keeps the night sky visible around the word portrait.
  const opacity = new Uint8ClampedArray(W * H)
  const colors = Array.from({ length: 256 }, (_, i) => {
    const l = sat((i / 255 - 0.07) * 1.3)
    return [Math.min(255, 36 + 273 * l), 26 + 220 * l ** 1.29, 87 + 161 * l ** 0.84]
  })
  const regions = lids.map((points, n) => {
    const cx = n ? 864 : 311,
      cy = n ? 404 : 425,
      cols = []
    let k = 1
    for (let x = points[0][0]; x < points.at(-1)![0]; x++) {
      while (x > points[k][0]) k++
      const a = points[k - 1],
        b = points[k],
        u = (x - a[0]) / (b[0] - a[0])
      cols.push({
        x,
        top: a[1] + u * (b[1] - a[1]),
        bottom: a[2] + u * (b[2] - a[2]),
        edge: smooth(Math.min(x - points[0][0], points.at(-1)![0] - x) / 26),
      })
    }
    return { cx, cy, cols }
  })
  function paint(x: number, y: number, v: number) {
    const i = 4 * ((y - 140) * W + x - 40)
    const color = colors[Math.round(v * 255)]
    buf[i] = color[0]
    buf[i + 1] = color[1]
    buf[i + 2] = color[2]
    buf[i + 3] = opacity[i >> 2]
  }
  for (let y = 140; y < 596; y++)
    for (let x = 40; x < 1140; x++) {
      const dy = y - 368 + tilt * (x - 590)
      const dx = x - 590
      const feather = Math.abs(dy) + 0.00019 * dx * dx
      opacity[(y - 140) * W + x - 40] =
        255 * smooth((222 - feather) / 100) * smooth((542 - Math.abs(dx)) / 141)
      paint(x, y, tone[y * 1182 + x])
    }
  field.putImageData(data, 0, 0)
  function update(dx: number, dy: number, blink: number) {
    for (const { cx, cy, cols } of regions) {
      for (const { x, top, bottom, edge } of cols) {
        const close = blink * (bottom - top),
          upper = top + close * 0.84,
          lower = bottom - close * 0.16
        for (let y = Math.floor(top) - 48; y < bottom + 24; y++) {
          let sx = x,
            sy = y
          // Slide the upper lash line down, easing to zero at the brow.
          if (y < upper) sy -= close * 0.84 * smooth((y - top + 48) / (upper - top + 48))
          else if (y > lower) sy += close * 0.16 * smooth((bottom + 24 - y) / (bottom + 24 - lower))
          else {
            const iris =
              smooth((91 - Math.sqrt((x - cx) ** 2 + (y - cy) ** 2)) / 32) *
              edge *
              smooth(Math.min(y - upper, lower - y) / 7)
            sx -= dx * iris
            sy -= dy * iris
          }
          const i = (sy | 0) * 1182 + (sx | 0),
            fx = sx % 1,
            fy = sy % 1
          let v =
            (tone[i] * (1 - fx) + tone[i + 1] * fx) * (1 - fy) +
            (tone[i + 1182] * (1 - fx) + tone[i + 1183] * fx) * fy
          if (y < upper) {
            const blend = blink * edge * smooth((upper - y - 7) / 20) * smooth((y - top + 48) / 32)
            v += blend * (tone[(Math.floor(top) - 57) * 1182 + x] * 0.94 - v)
          }
          paint(x, y, v)
        }
      }
    }
    field.putImageData(data, 0, 0, 120, 150, 830, 232)
  }
  return { field, update, buf }
}
