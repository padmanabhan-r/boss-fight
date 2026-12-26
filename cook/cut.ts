// Pictures on a flat colour: find the figure, stand it on the same line every time, or cut it out.
import sharp from 'sharp'
import type { Screen } from './recipe.ts'
/** How much a colour is the screen and not the figure, 0 to 255. */
const screenness = (s: Screen, r: number, g: number, b: number) =>
  s === 'green' ? g - Math.max(r, b) : Math.min(r, b) - g
async function read(png: Buffer, s: Screen) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const col = new Uint32Array(w),
    row = new Uint32Array(h)
  let edge = 0,
    back = [0, 0, 0],
    n = 0
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 3) {
      if (screenness(s, data[i], data[i + 1], data[i + 2]) < 60) {
        col[x]++
        row[y]++
        if (x < 3 || y < 3 || x > w - 4 || y > h - 4) edge++
      } else if (y < 12) {
        back[0] += data[i]
        back[1] += data[i + 1]
        back[2] += data[i + 2]
        n++
      }
    }
  const from = (a: Uint32Array, min: number) => a.findIndex((v) => v >= min),
    to = (a: Uint32Array, min: number) => a.length - 1 - [...a].reverse().findIndex((v) => v >= min),
    least = Math.max(3, w / 500)
  if (!n || from(col, least) < 0) throw new Error('no flat background or no figure')
  return {
    data,
    w,
    h,
    edge: edge / (6 * (w + h)),
    back: back.map((v) => Math.round(v / n)),
    box: { left: from(col, least), top: from(row, least), right: to(col, least), bottom: to(row, least) },
  }
}
/** The boss on a 1920 by 1080 picture, always the same size and with its feet on the same line. */
export async function stand(png: Buffer, s: Screen) {
  const p = await read(png, s),
    W = 1920,
    H = 1080,
    feet = 975
  if (p.edge > 0.004) throw new Error('the figure touches the edge')
  const w = p.box.right - p.box.left + 1,
    h = p.box.bottom - p.box.top + 1,
    k = Math.min(620 / h, 860 / w),
    pad = Math.round(Math.min(p.box.left, p.box.top, p.w - 1 - p.box.right, p.h - 1 - p.box.bottom, 24)),
    cw = w + pad * 2,
    ch = h + pad * 2
  const fig = await sharp(png)
    .extract({ left: p.box.left - pad, top: p.box.top - pad, width: cw, height: ch })
    .resize(Math.round(cw * k), Math.round(ch * k), { kernel: 'lanczos3' })
    .png()
    .toBuffer()
  const [r, g, b] = p.back
  return {
    back: p.back,
    png: await sharp({ create: { width: W, height: H, channels: 3, background: { r, g, b } } })
      .composite([
        { input: fig, left: Math.round(W / 2 - (cw * k) / 2), top: Math.round(feet - (h + pad) * k) },
      ])
      .png()
      .toBuffer(),
  }
}
/** One object cut out of its background, trimmed, with see-through edges. */
export async function cutOut(png: Buffer, s: Screen, size: number) {
  const p = await read(png, s),
    out = Buffer.alloc(p.w * p.h * 4)
  for (let i = 0, j = 0; i < p.data.length; i += 3, j += 4) {
    let r = p.data[i],
      g = p.data[i + 1],
      b = p.data[i + 2]
    const a = Math.min(1, Math.max(0, 1 - (screenness(s, r, g, b) - 18) / 60))
    if (s === 'green') g = Math.min(g, Math.max(r, b))
    else {
      r = Math.min(r, Math.max(g, 60) + 40)
      b = Math.min(b, Math.max(g, 60) + 40)
    }
    out[j] = r
    out[j + 1] = g
    out[j + 2] = b
    out[j + 3] = a * 255
  }
  const { left, top, right, bottom } = p.box,
    width = right - left + 1,
    height = bottom - top + 1
  return {
    aspect: +(width / height).toFixed(3),
    webp: await sharp(out, { raw: { width: p.w, height: p.h, channels: 4 } })
      .extract({ left, top, width, height })
      .resize({ width: size, height: size, fit: 'inside' })
      .webp({ quality: 88 })
      .toBuffer(),
  }
}
