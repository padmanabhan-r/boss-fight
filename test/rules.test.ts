import { expect, test } from 'vitest'
import { fight, handAt, HEARTS, type Boss, type Cue, type Ev, type Keys } from '../src/rules'
import { clock } from '../src/clock'
const still: Keys = { x: 0, z: 0, dash: false, big: false }
const one = (...cues: Cue[]): Boss => ({
  ...clock,
  hp: 1e6,
  opening: ['a'],
  phases: [['b'], ['b'], ['b']],
  moves: { a: { film: 'a', length: 6, cues }, b: { film: 'b', length: 99, cues: [] } },
})
const play = (b: Boss, secs: number, keys: (f: ReturnType<typeof fight>) => Keys = () => still, seed = 1) => {
  const f = fight(b, seed),
    ev: Ev[] = []
  for (let i = 0; i < secs * 60; i++) ev.push(...f.step(1 / 60, keys(f)))
  return { f, ev }
}
const count = (ev: Ev[], k: Ev['k']) => ev.filter((e) => e.k === k).length

test('a ring with no gap costs one heart if you stand still', () =>
  expect(play(one({ at: 0, do: 'ring', speed: 8, gap: 0 }), 6).f.g.hero.hp).toBe(HEARTS - 1))
test('dashing through a ring costs nothing and loads the big shot once', () => {
  const { f, ev } = play(one({ at: 0, do: 'ring', speed: 8, gap: 0 }), 6, (f) => ({
    ...still,
    z: -1,
    dash: f.g.rings.some((r) => r.t * r.speed > Math.hypot(f.g.hero.x, f.g.hero.z + 4) - 1.6),
  }))
  expect(f.g.hero.hp).toBe(HEARTS)
  expect(count(ev, 'charge')).toBe(1)
  expect(f.g.hero.charge).toBe(1)
})
test('standing in the gap of a ring is safe', () => {
  const b = one({ at: 0, do: 'ring', speed: 8, gap: 0.8 })
  const { f } = play(b, 6, (f) => {
    const r = f.g.rings[0]
    if (!r) return still
    const x = Math.tan(r.at) * (f.g.hero.z + 4)
    return { ...still, x: Math.max(-1, Math.min(1, (x - f.g.hero.x) * 4)) }
  })
  expect(f.g.hero.hp).toBe(HEARTS)
})
test('a falling cog hits where it lands and not elsewhere', () => {
  expect(play(one({ at: 0, do: 'fall', n: 1, every: 0 }), 4).f.g.hero.hp).toBe(HEARTS - 1)
  expect(
    play(one({ at: 0, do: 'fall', n: 1, every: 0 }), 4, (f) => ({ ...still, x: f.g.falls.length ? 1 : 0 })).f
      .g.hero.hp,
  ).toBe(HEARTS)
})
test('the clock hand sweeps from one side to the other and hits once', () => {
  const a = { id: 1, t: 0, from: 1 as const, warn: 1, time: 1 }
  expect(handAt(a)).toBeGreaterThan(1.4)
  expect(handAt({ ...a, t: 2 })).toBeLessThan(-1.4)
  expect(play(one({ at: 0, do: 'hand', warn: 1, time: 1 }), 5).f.g.hero.hp).toBe(HEARTS - 1)
})
test('it comes back once, then it is beaten', () => {
  const b = { ...one(), hp: 60 }
  const { f, ev } = play(b, 25)
  expect(count(ev, 'down')).toBe(1)
  expect(count(ev, 'rise')).toBe(1)
  expect(count(ev, 'won')).toBe(1)
  expect(f.g.state).toBe('won')
})
test('five hits lose the fight, and nothing more happens to you', () => {
  const { f, ev } = play(clock, 90)
  expect(f.g.state).toBe('lost')
  expect(count(ev, 'lost')).toBe(1)
  expect(f.g.hero.hp).toBe(0)
})
test('the same seed and the same keys give the same fight', () => {
  const k = (f: ReturnType<typeof fight>) => ({ ...still, x: Math.sin(f.g.t), dash: f.g.t % 2 < 0.02 })
  expect(JSON.stringify(play(clock, 40, k, 7).f.g)).toBe(JSON.stringify(play(clock, 40, k, 7).f.g))
})
const near = (f: ReturnType<typeof fight>) =>
  f.g.rings.some((r) => {
    const e = Math.hypot(f.g.hero.x, f.g.hero.z + 4) - r.t * r.speed
    return e > 0 && e < 2
  })
test('jumping a ring costs nothing and loads the big shot once', () => {
  const { f, ev } = play(one({ at: 0, do: 'ring', speed: 8, gap: 0 }), 6, (f) => ({
    ...still,
    jump: near(f),
  }))
  expect(f.g.hero.hp).toBe(HEARTS)
  expect(count(ev, 'over')).toBe(1)
  expect(f.g.hero.charge).toBe(1)
  expect(f.g.hero.y).toBe(0)
})
test('jumping the swing costs nothing', () => {
  const { f, ev } = play(one({ at: 0, do: 'hand', warn: 1, time: 1 }), 5, (f) => ({
    ...still,
    jump: f.g.hands.some((a) => a.t > 1.3),
  }))
  expect(f.g.hero.hp).toBe(HEARTS)
  expect(count(ev, 'over')).toBe(1)
})
test('jumping does not save you from something thrown or falling', () => {
  for (const c of [
    { at: 0, do: 'fan', n: 1, spread: 0, speed: 11 },
    { at: 0, do: 'fall', n: 1, every: 0 },
  ] as Cue[])
    expect(play(one(c), 4, () => ({ ...still, jump: true })).f.g.hero.hp).toBe(HEARTS - 1)
})
