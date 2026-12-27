import { expect, test } from 'vitest'
import { PARTS } from '../convex/bosses'
import { famous } from '../cook/famous'
import { recipe } from '../cook/recipe'
import { rude } from '../cook/rude'
import { aloud, askFit, readFit, type Sheet } from '../cook/sheet'
import { comeback } from '../src/comeback'
import { LINES as TYPED } from './lines/lines'
import { UNFIT } from './lines/unfit'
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
test('famous names are turned down, and invented characters are not', () => {
  for (const l of ['Mickey Mouse with an axe', 'DARTH VADER as a toaster', 'an angry Spider-Man'])
    expect(famous(l), l).toBe(true)
  for (const l of TYPED) if ('keep' in l) expect(famous(l.words), l.words).toBe(false)
  expect(famous('a barbiecue with teeth')).toBe(false)
})
test('rude lines are turned down, in disguise too, and silly ones are not', () => {
  for (const l of [
    'a sexy lamp',
    'a f.u.c.k.i.n.g toaster',
    'a f u c k toaster',
    'an angry sh1t',
    'a n a z i spoon',
    'a Hitler teapot',
  ])
    expect(rude(l), l).toBe(true)
  for (const l of [...TYPED, ...UNFIT]) if ('keep' in l) expect(rude(l.words), l.words).toBe(false)
  for (const l of [
    'a cocktail shaker from Scunthorpe',
    'a method actor made of cheese',
    'a skilled grape with 2 hats and 100 legs',
    'a b c book that bites',
    'a therapist couch with teeth',
    'a cockerel with an axe',
  ])
    expect(rude(l), l).toBe(false)
})
test('the second reading sees the line and the writing, and only a clear yes is a yes', () => {
  const asked = askFit({ words: 'a teapot', name: 'POURNADO', lines: { rise: 'TEA TIME' } } as Sheet)
  for (const w of ['a teapot', 'POURNADO', 'TEA TIME']) expect(asked).toContain(w)
  expect(readFit('{"line":true,"writing":true}')).toBe('yes')
  expect(readFit('{"line":true,"writing":false}')).toBe('again')
  for (const no of ['{"line":false,"writing":true}', '{"line":"true","writing":true}', '{}'])
    expect(readFit(no), no).toBe('no')
  expect(() => readFit('sure, looks fine')).toThrow()
})

test('the lamp is lit when a boss falls, dips no more than twice, and is out before it rises', () => {
  for (const calm of [false, true]) {
    let dips = 0
    for (let s = 0; s < 6; s += 1 / 120) if (comeback(s, calm).dark > comeback(s + 1 / 120, calm).dark) dips++
    expect(comeback(0, calm)).toEqual({ dark: 0, heat: 0, near: 0 })
    expect(dips).toBe(calm ? 0 : 2)
    expect(comeback(5.9, calm).dark).toBe(1)
    expect(comeback(5.9, calm).near).toBe(1)
  }
})
