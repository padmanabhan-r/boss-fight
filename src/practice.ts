// The warm-up before a first fight: walk, jump a ring, dash through rings, fire the big shot. Nothing here can hurt you.
import { CHARGE, HEARTS, type Boss, type Ev, type Fight } from './rules'
const rest = { film: 'idle', length: 0.4, cues: [] }
export const PRACTICE: Boss = {
  words: '',
  name: '',
  title: '',
  hp: 1e9,
  comesBack: 1,
  opening: [],
  phases: [['rest'], ['rest'], ['rest']],
  rest: [0.1, 0.1, 0.1],
  moves: { rest, ring: { film: 'idle', length: 2.2, cues: [{ at: 0.35, do: 'ring', speed: 6, gap: 0 }] } },
}
export const SPOTS = [
  { x: -3.4, z: 5.5 },
  { x: 3.4, z: 5.5 },
]
export type Step = 'move' | 'jump' | 'dodge' | 'big' | 'done'
export function practice() {
  const p = { step: 'move' as Step, spot: 0, missed: false, near: false }
  /** One ring after another, and a word when the next is close. */
  function send(f: Fight) {
    const g = f.g,
      h = g.hero,
      d = Math.hypot(h.x, h.z + 4)
    if (!g.rings.length && !g.opening.length && (g.name !== 'ring' || !g.move)) g.opening = ['ring']
    p.near =
      g.rings.some((r) => {
        const gap = d - r.t * r.speed
        return gap > 0 && gap < 1.9
      }) &&
      h.dash <= 0 &&
      h.y <= 0
  }
  /** Call after every step of the fight, with what just happened. */
  function watch(f: Fight, ev: Ev[]) {
    const g = f.g,
      h = g.hero
    h.hp = HEARTS
    p.near = false
    if (p.step === 'move') {
      h.charge = 0
      const s = SPOTS[p.spot]
      if (Math.hypot(h.x - s.x, h.z - s.z) < 1.3 && ++p.spot === SPOTS.length) p.step = 'jump'
    } else if (p.step === 'jump') {
      for (const e of ev) {
        if (e.k === 'ouch') p.missed = true
        if (e.k === 'over') {
          p.step = 'dodge'
          p.missed = false
          h.safe = Math.max(h.safe, 0.9)
          return
        }
      }
      send(f)
    } else if (p.step === 'dodge') {
      for (const e of ev) {
        if (e.k === 'ouch') p.missed = true
        if (e.k === 'charge') {
          p.missed = false
          h.safe = Math.max(h.safe, 0.9)
        }
      }
      if (h.charge >= CHARGE) {
        p.step = 'big'
        g.rings = []
        g.opening = []
        return
      }
      send(f)
    } else if (p.step === 'big' && ev.some((e) => e.k === 'hit' && e.big)) p.step = 'done'
  }
  return { p, watch }
}
