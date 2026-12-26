import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { NOISES, recipe } from '../cook/recipe'
import { aloud, LINES, type Sheet } from '../cook/sheet'
test('no two parts of a boss share a name', () => {
  const films = ['idle', 'slam', 'ring', 'throw', 'sweep', 'hurt', 'die', 'enter', 'enter2'], all = [...films, 'still', 'start', 'poster', 'scene1', 'scene2', 'throws', 'falls', 'swings', 'music', ...LINES.map(l => 'v-' + l), ...Object.keys(NOISES).map(n => 's-' + n)]
  expect(new Set(all).size).toBe(all.length); expect(readFileSync('convex/bosses.ts', 'utf8')).toContain("map(n => 's-' + n)")
})
test('a picture is never told what not to draw', () => {
  const s = { short: 'a furious desk calendar', look: 'Thick cardboard.' } as Sheet, r = recipe(s, 'bald man in a blue suit')
  expect(r.still).toContain('desk calendar'); expect(JSON.stringify([r.still, r.scene1, r.scene2, r.enter])).not.toContain('bald man')
})
test('acting notes are not read out loud', () => { expect(aloud('[roaring, pages flapping] QUICK SYNC')).toBe('QUICK SYNC'); expect(aloud('SEE YOU [quietly] MONDAY')).toBe('SEE YOU MONDAY') })
