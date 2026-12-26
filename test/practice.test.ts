import { expect, test } from 'vitest'
import { practice, PRACTICE, SPOTS } from '../src/practice'
import { fight, HEARTS } from '../src/rules'
/** Plays the warm-up. `good` dashes when a ring is near; otherwise the player only stands there. */
function run(good: boolean, secs: number) {
  const f = fight(PRACTICE, 7), l = practice(), seen = new Set<string>()
  for (let i = 0; i < secs * 120 && l.p.step !== 'done'; i++) {
    const h = f.g.hero, s = SPOTS[Math.min(l.p.spot, 1)], move = l.p.step === 'move', d = Math.hypot(h.x, h.z + 4), near = f.g.rings.some(r => d - r.t * r.speed > 0 && d - r.t * r.speed < 1)
    const ev = f.step(1 / 120, { x: move ? s.x - h.x : 0, z: move ? s.z - h.z : 0, dash: good && l.p.step === 'dodge' && near, big: good && l.p.step === 'big' }); l.watch(f, ev); seen.add(l.p.step)
    expect(f.g.state).toBe('fight'); expect(h.hp).toBe(HEARTS)
  }
  return { step: l.p.step, t: f.g.t, seen: [...seen], missed: l.p.missed }
}
test('the warm-up teaches walking, dashing and the big shot, in that order, and is short', () => { const r = run(true, 60); expect(r.seen).toEqual(['move', 'dodge', 'big', 'done']); expect(r.t).toBeLessThan(20) })
test('missing every ring never hurts and never moves on', () => { const r = run(false, 40); expect(r.step).toBe('dodge'); expect(r.missed).toBe(true) })
