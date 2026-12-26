import { expect, test } from 'vitest'
import { angrier, build, ease, type Favourite, type Style } from '../src/boss'
import { person } from './people'
import { clock } from '../src/clock'
import { fight, FOOT, handAt, type Fight, type Keys } from '../src/rules'
/** A careful player: walks out of the marks, dodges through everything else, fires when loaded. */
function careful(f: Fight): Keys {
  const g = f.g,
    h = g.hero,
    hd = Math.hypot(h.x - FOOT.x, h.z - FOOT.z),
    ha = Math.atan2(h.x - FOOT.x, h.z - FOOT.z)
  let x = -h.x * 0.25,
    z = (5.5 - h.z) * 0.3,
    dash = false
  for (const q of g.falls)
    if (q.t > -0.1 && !q.done) {
      const dx = h.x - q.x,
        dz = h.z - q.z,
        d = Math.hypot(dx, dz) || 0.01
      if (d < 2.6) {
        x += (dx / d) * 3 + (d < 0.1 ? 1 : 0)
        z += (dz / d) * 3
      }
    }
  for (const c of g.coins) if (Math.hypot(c.x - h.x, c.z - h.z) < 2.2) dash = true
  for (const r of g.rings) {
    const e = hd - r.t * r.speed
    if (e > 0 && e < 1.5 && (!r.gap || Math.abs(ha - r.at) > r.gap / 2 - 0.05)) dash = true
  }
  for (const q of g.hands)
    if (q.t > q.warn && Math.abs(ha - handAt(q)) * hd < 3.2 && (ha - handAt(q)) * q.from < 0) {
      dash = true
      x += q.from * 4
    }
  const L = Math.max(1, Math.hypot(x, z))
  return { x: x / L, z: z / L, dash, big: h.charge >= 3 }
}
const S: Style[] = ['heavy', 'quick', 'wild', 'sly'],
  F: Favourite[] = ['slam', 'roar', 'throw', 'sweep']
test.each(S.flatMap((s) => F.map((v) => [s, v] as const)))(
  'a %s boss that loves to %s can be beaten, in one to two minutes',
  (s, v) => {
    const runs = [1, 2, 3, 4, 5, 6].map((seed) => {
      const f = fight({ words: '', name: '', title: '', ...build(s, v) }, seed)
      while (f.g.t < 200 && f.g.state !== 'won' && f.g.state !== 'lost') f.step(1 / 120, careful(f))
      return { end: f.g.state, t: Math.round(f.g.t), hits: f.g.taken }
    })
    const won = runs.filter((r) => r.end === 'won')
    console.log(s, v, runs.map((r) => `${r.end} ${r.t}s ${r.hits}`).join(' | '))
    expect(won.length).toBeGreaterThanOrEqual(3)
    expect(Math.max(...won.map((r) => r.t))).toBeLessThan(120)
  },
)
test('somebody new loses more often than not at first, and wins most of the time after losing twice', () => {
  const all = [clock, ...S.flatMap((s) => F.map((v) => ({ words: '', name: '', title: '', ...build(s, v) })))]
  const wins = [0, 1, 2].map((lost) => {
    let won = 0,
      runs = 0
    for (const b of all)
      for (let s = 1; s <= 8; s++) {
        const f = fight(ease(b, lost), s),
          p = person(0.6, 0.18, s, s % 2 === 0)
        while (f.g.t < 240 && f.g.state !== 'won' && f.g.state !== 'lost') f.step(1 / 120, p(f))
        runs++
        if (f.g.state === 'won') won++
      }
    return won / runs
  })
  console.log('somebody new wins', wins.map((w) => Math.round(w * 100) + '%').join(', then '))
  expect(wins[0]).toBeGreaterThan(0.25)
  expect(wins[0]).toBeLessThan(0.5)
  expect(wins[2]).toBeGreaterThan(0.65)
})
test('each level is harder than the last, and the last can still be beaten by somebody good', () => {
  const all = [clock, ...S.flatMap((s) => F.map((v) => ({ words: '', name: '', title: '', ...build(s, v) })))]
  const wins = (level: number, sees: number, late: number) => {
    let won = 0,
      runs = 0
    for (const b of all)
      for (let s = 1; s <= 6; s++) {
        const f = fight(ease(angrier(b, level), 0), s),
          p = person(sees, late, s, s % 2 === 0)
        while (f.g.t < 240 && f.g.state !== 'won' && f.g.state !== 'lost') f.step(1 / 120, p(f))
        runs++
        if (f.g.state === 'won') won++
      }
    return won / runs
  }
  const [a, b, c] = [1, 2, 3].map((l) => wins(l, 0.78, 0.12))
  expect(a).toBeGreaterThan(b! + 0.1)
  expect(b).toBeGreaterThan(c! + 0.1)
  expect(wins(3, 0.92, 0.06)).toBeGreaterThan(0.4)
})
