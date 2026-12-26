import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { NOISES } from '../cook/recipe'
import { LINES } from '../cook/sheet'
test('no two parts of a boss share a name', () => {
  const films = ['idle', 'slam', 'ring', 'throw', 'sweep', 'hurt', 'die', 'enter', 'enter2'], all = [...films, 'still', 'start', 'poster', 'scene1', 'scene2', 'throws', 'falls', 'swings', 'music', ...LINES.map(l => 'v-' + l), ...Object.keys(NOISES).map(n => 's-' + n)]
  expect(new Set(all).size).toBe(all.length); expect(readFileSync('convex/bosses.ts', 'utf8')).toContain("map(n => 's-' + n)")
})
