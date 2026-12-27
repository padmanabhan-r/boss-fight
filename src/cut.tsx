import { type RefObject, useEffect, useRef } from 'react'
/** Take the flat pink or green away, and what it reflects on the edges. The corner says which colour it is. */
export function clear(d: Uint8ClampedArray) {
  const pink = Math.min(d[0]!, d[2]!) > d[1]!
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]!,
      v = d[i + 1]!,
      b = d[i + 2]!,
      far = pink ? Math.min(r, b) - v : v - Math.max(r, b)
    if (far <= 0) continue
    d[i + 3] = 255 * Math.max(0, Math.min(1, pink ? (130 - far) / 75 : (72 - far) / 50))
    if (pink) {
      d[i] = r - far * 0.8
      d[i + 2] = b - far * 0.8
    } else d[i + 1] = v - far * 0.8
  }
}
/** The first picture has a flat backdrop, to be cut away. Here that happens in the browser, so only the character shows. */
export function Cut({ src, alt }: { src: string; alt: string }) {
  const at = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const im = new Image()
    let live = true
    im.crossOrigin = 'anonymous'
    im.src = src
    im.onload = () => {
      const c = at.current
      if (!live || !c) return
      const w = (c.width = Math.min(900, im.naturalWidth)),
        h = (c.height = Math.round((w * im.naturalHeight) / im.naturalWidth)),
        g = c.getContext('2d')!
      g.drawImage(im, 0, 0, w, h)
      const all = g.getImageData(0, 0, w, h)
      clear(all.data)
      g.putImageData(all, 0, 0)
      c.classList.add('on')
    }
    return () => {
      live = false
    }
  }, [src])
  return <canvas ref={at} role="img" aria-label={alt} />
}
type Box = readonly [number, number, number, number]
/** The part of the picture the character fills, with room to move, in the shape of the space it will stand in. */
function around(f: HTMLVideoElement, shape: number): Box {
  const w = 160,
    h = Math.round((w * f.videoHeight) / f.videoWidth),
    c = new OffscreenCanvas(w, h).getContext('2d')!
  c.drawImage(f, 0, 0, w, h)
  const d = c.getImageData(0, 0, w, h).data
  clear(d)
  let l = w,
    t = h,
    r = 0,
    b = 0
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++)
      if (d[(y * w + x) * 4 + 3]! > 200) {
        l = Math.min(l, x)
        r = Math.max(r, x)
        t = Math.min(t, y)
        b = Math.max(b, y)
      }
  if (r <= l || b <= t) return [0, 0, 1, 1]
  const tall = Math.min(h, Math.max((b - t) * 1.2, ((r - l) * 1.3) / shape)),
    wide = Math.min(w, tall * shape),
    foot = Math.min(h, b + (b - t) * 0.05)
  return [
    Math.max(0, Math.min(w - wide, (l + r - wide) / 2)) / w,
    Math.max(0, foot - tall) / h,
    wide / w,
    tall / h,
  ]
}
/** Paint a flat-backdrop film onto a canvas, cut out, for as long as it plays. The box is the part to show, or it is found. */
export function usePainted(
  at: RefObject<HTMLCanvasElement | null>,
  v: RefObject<HTMLVideoElement | null>,
  box?: Box,
) {
  useEffect(() => {
    let id = 0,
      last = -1,
      show = box
    const step = () => {
      const f = v.current,
        c = at.current
      if (f && c && f.videoWidth && f.readyState > 1 && f.currentTime !== last) {
        last = f.currentTime
        const [x, y, wide, tall] = (show ??= around(f, 1.252))
        const w = Math.round(f.videoWidth * wide),
          h = Math.round(f.videoHeight * tall),
          g = c.getContext('2d', { willReadFrequently: true })!
        if (c.width !== w || c.height !== h) {
          c.width = w
          c.height = h
        }
        g.drawImage(f, f.videoWidth * x, f.videoHeight * y, w, h, 0, 0, w, h)
        const all = g.getImageData(0, 0, w, h)
        clear(all.data)
        g.putImageData(all, 0, 0)
        c.classList.add('on')
      }
      id = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(id)
  }, [])
}
