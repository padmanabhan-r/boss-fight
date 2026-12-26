import { useEffect, useRef } from 'react'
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
      const all = g.getImageData(0, 0, w, h),
        d = all.data,
        pink = Math.min(d[0]!, d[2]!) > d[1]! // the corner says which backdrop it is
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i]!,
          v = d[i + 1]!,
          b = d[i + 2]!,
          far = pink ? Math.min(r, b) - v : v - Math.max(r, b)
        if (far <= 0) continue
        d[i + 3] = 255 * Math.max(0, Math.min(1, (130 - far) / 75))
        if (pink) {
          d[i] = r - far * 0.8
          d[i + 2] = b - far * 0.8
        } else d[i + 1] = v - far * 0.8
      }
      g.putImageData(all, 0, 0)
      c.classList.add('on')
    }
    return () => {
      live = false
    }
  }, [src])
  return <canvas ref={at} role="img" aria-label={alt} />
}
