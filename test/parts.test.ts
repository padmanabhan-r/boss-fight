import { expect, test } from 'vitest'
import { PARTS } from '../convex/bosses'
import { recipe } from '../cook/recipe'
import { aloud, type Sheet } from '../cook/sheet'
test('no two parts of a boss share a name', () => {
  expect(new Set(PARTS).size).toBe(PARTS.length)
  expect(PARTS.length).toBe(30)
})
test('a picture is never told what not to draw', () => {
  const s = { short: 'a furious desk calendar', look: 'Thick cardboard.' } as Sheet,
    r = recipe(s, 'bald man in a blue suit')
  expect(r.still).toContain('desk calendar')
  expect(JSON.stringify([r.still, r.scene1, r.scene2, r.enter])).not.toContain('bald man')
})
test('acting notes are not read out loud', () => {
  expect(aloud('[roaring, pages flapping] QUICK SYNC')).toBe('QUICK SYNC')
  expect(aloud('SEE YOU [quietly] MONDAY')).toBe('SEE YOU MONDAY')
})
