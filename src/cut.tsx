import { type RefObject, useEffect, useRef } from 'react'
/** Take the flat pink or green away, and what it reflects on the edges. The corner says which colour it is. */
export function clear(d: Uint8ClampedArray) {
  if (!d[3]) return // it was cut out already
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
/** The part of the picture the character fills, with room to move, in the shape of the space it will stand in. */
function around({ data: d, width: w, height: h }: ImageData, shape: number) {
  let l = w,
    t = h,
    r = 0,
    b = 0
  for (let y = 4; y < h - 4; y += 2)
    for (let x = 4; x < w - 4; x += 2)
      if (d[(y * w + x) * 4 + 3]! > 200) {
        l = Math.min(l, x)
        r = Math.max(r, x)
        t = Math.min(t, y)
        b = Math.max(b, y)
      }
  if (r <= l || b <= t) return [0, 0, w, h] as const
  const tall = Math.max((b - t) * 1.12, ((r - l) * 1.08) / shape)
  return [(l + r - tall * shape) / 2, b + (b - t) * 0.03 - tall, tall * shape, tall].map(Math.round) as [
    number,
    number,
    number,
    number,
  ]
}
/** The first picture has a flat backdrop, to be cut away. Here that happens in the browser, so only the character shows. */
export function Cut({ src, alt, close }: { src: string; alt: string; close?: number }) {
  const at = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const im = new Image()
    let live = true
    im.crossOrigin = 'anonymous'
    im.src = src
    im.onload = () => {
      const c = at.current
      if (!live || !c) return
      const w = (c.width = Math.min(close ? 1920 : 900, im.naturalWidth)),
        h = (c.height = Math.round((w * im.naturalHeight) / im.naturalWidth)),
        g = c.getContext('2d')!
      g.drawImage(im, 0, 0, w, h)
      const all = g.getImageData(0, 0, w, h)
      clear(all.data)
      if (close) {
        const [x, y, wide, tall] = around(all, close)
        c.width = wide
        c.height = tall
        g.putImageData(all, -x, -y)
      } else g.putImageData(all, 0, 0)
      c.classList.add('on')
    }
    return () => {
      live = false
    }
  }, [src, close])
  return <canvas ref={at} role="img" aria-label={alt} />
}
/** Paint a flat-backdrop film onto a canvas, cut out, for as long as it plays. The box is the part of the picture to show. */
export function usePainted(
  at: RefObject<HTMLCanvasElement | null>,
  v: RefObject<HTMLVideoElement | null>,
  [x, y, wide, tall]: readonly [number, number, number, number],
) {
  useEffect(() => {
    let id = 0,
      last = -1
    const step = () => {
      const f = v.current,
        c = at.current
      if (f && c && f.videoWidth && f.readyState > 1 && f.currentTime !== last) {
        last = f.currentTime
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
