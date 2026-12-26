import { FOOT, handAt, type Fight, type Keys } from '../src/rules'
/** Somebody playing: sees each attack only some of the time, and acts a little early or late. `sees` 1 and `late` 0 never misses. Returns the keys for this moment. */
export function person(sees: number, late: number, seed: number, jumps = false) {
  const luck = (id: number, n: number) => {
    const s = Math.sin(id * 127.1 + n * 311.7 + seed * 74.7) * 43758.5453
    return s - Math.floor(s)
  }
  return (f: Fight): Keys & { jump: boolean } => {
    const g = f.g,
      h = g.hero,
      hd = Math.hypot(h.x - FOOT.x, h.z - FOOT.z),
      ha = Math.atan2(h.x - FOOT.x, h.z - FOOT.z),
      saw = (id: number) => luck(id, 1) < sees,
      off = (id: number) => (luck(id, 2) - 0.5) * late
    let x = -h.x * 0.25,
      z = (5.5 - h.z) * 0.3,
      dash = false,
      jump = false
    for (const q of g.falls)
      if (q.t > -0.1 + late && !q.done && saw(q.id)) {
        const dx = h.x - q.x,
          dz = h.z - q.z,
          d = Math.hypot(dx, dz) || 0.01
        if (d < 2.6) {
          x += (dx / d) * 3 + (d < 0.1 ? 1 : 0)
          z += (dz / d) * 3
        }
      }
    for (const c of g.coins)
      if (saw(c.id) && Math.hypot(c.x - h.x, c.z - h.z) < 2.2 + off(c.id) * 8) dash = true
    for (const r of g.rings)
      if (saw(r.id)) {
        const e = hd - r.t * r.speed,
          near = 1.5 + off(r.id) * 8
        if (e > 0 && e < near && (!r.gap || Math.abs(ha - r.at) > r.gap / 2 - 0.05)) {
          if (jumps) jump = true
          else dash = true
        }
      }
    for (const q of g.hands)
      if (
        saw(q.id) &&
        q.t > q.warn &&
        Math.abs(ha - handAt(q)) * hd < 3.2 + off(q.id) * 8 &&
        (ha - handAt(q)) * q.from < 0
      ) {
        if (jumps) jump = true
        else {
          dash = true
          x += q.from * 4
        }
      }
    const L = Math.max(1, Math.hypot(x, z))
    return { x: x / L, z: z / L, dash, jump, big: h.charge >= 3 }
  }
}
