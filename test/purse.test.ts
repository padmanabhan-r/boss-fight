// The money rules, on a pretend Convex. Nothing is bought: the jobs never start and the web is switched off.
import rateLimiter from '@convex-dev/rate-limiter/test'
import { convexTest } from 'convex-test'
import { expect, test, vi } from 'vitest'
import { api, internal } from '../convex/_generated/api'
import schema from '../convex/schema'
vi.useFakeTimers()
vi.stubGlobal('fetch', () => {
  throw new Error('no web here')
})
const files = import.meta.glob(['../convex/**/*.ts', '../convex/**/*.js'])
const world = async (cents: number) => {
  const t = convexTest(schema, files)
  rateLimiter.register(t)
  await t.mutation(internal.purse.allow, { names: ['*'], cents })
  return t
}
type World = Awaited<ReturnType<typeof world>>
const as = (t: World, subject: string) => t.withIdentity({ subject }),
  why = (p: Promise<unknown>) =>
    p.then(
      () => 'yes',
      (e) => String(e.data ?? e.message),
    )
const newest = async (t: World) => (await t.run((ctx) => ctx.db.query('bosses').order('desc').first()))!
const purse = async (t: World) => (await t.run((ctx) => ctx.db.query('purse').first()))!
const making = (t: World) =>
  t.run(async (ctx) =>
    (await ctx.db.query('parts').collect()).filter((p) => p.status === 'making').map((p) => p.name),
  )
const sheet = JSON.stringify({ name: 'X', title: 'Y' })
async function finish(t: World, name: string) {
  const file = await t.run((ctx) => ctx.storage.store(new Blob(['x'])))
  await t.mutation(internal.bosses.done, { boss: (await newest(t))._id, name, file })
}
async function begun(t: World, who = 'a') {
  await as(t, who).mutation(api.bosses.make, { words: 'a teapot' })
  await t.mutation(internal.bosses.begin, { boss: (await newest(t))._id, sheet, avoid: '' })
}

test('one player gets one character, however fast they press', async () => {
  const t = await world(500),
    got = await Promise.all(
      [1, 2, 3, 4, 5].map(() => why(as(t, 'a').mutation(api.bosses.make, { words: 'a teapot' }))),
    )
  expect(got.filter((g) => g === 'yes')).toHaveLength(1)
})
test('a shut purse makes nothing, and nobody starts without room for a whole character', async () => {
  for (const cents of [0, 179]) {
    const t = await world(cents)
    expect(await t.query(api.bosses.workshop, {})).toBe(false)
    expect(await why(as(t, 'a').mutation(api.bosses.make, { words: 'a teapot' }))).toMatch(/closed/)
  }
  const t = await world(270)
  await as(t, 'a').mutation(api.bosses.make, { words: 'a teapot' })
  expect(await why(as(t, 'b').mutation(api.bosses.make, { words: 'a teapot' }))).toMatch(/closed/)
})
test('a famous name costs nothing, not even a try', async () => {
  const t = await world(500)
  expect(await why(as(t, 'a').mutation(api.bosses.make, { words: 'Mickey Mouse with an axe' }))).toMatch(
    /famous/,
  )
  expect((await purse(t)).taken).toBe(0)
  expect(await why(as(t, 'a').mutation(api.bosses.make, { words: 'a teapot' }))).toBe('yes')
})
test('the purse is never overspent, even when every piece asks at once', async () => {
  const t = await world(40)
  await Promise.all(Array.from({ length: 20 }, () => t.mutation(internal.purse.buy, { name: 'idle' })))
  expect((await purse(t)).taken).toBe(39)
})
test('when the money runs out half way, the player is told and gets their turn back', async () => {
  const t = await world(500)
  await begun(t)
  await t.run(async (ctx) => {
    await ctx.db.patch((await ctx.db.query('purse').first())!._id, { taken: 470 })
  })
  await finish(t, 'still')
  const b = await newest(t)
  expect(b.status).toBe('failed')
  expect(b.note).toMatch(/run out/)
  await t.mutation(internal.purse.allow, { names: ['*'], cents: 180 })
  expect(await why(as(t, 'a').mutation(api.bosses.make, { words: 'a teapot' }))).toBe('yes')
})
test('a piece that fails when the money has gone ends it too', async () => {
  const t = await world(500)
  await begun(t)
  await finish(t, 'still')
  await t.run(async (ctx) => {
    await ctx.db.patch((await ctx.db.query('purse').first())!._id, { taken: 500 })
  })
  await t.mutation(internal.bosses.again, { boss: (await newest(t))._id, names: ['idle'] })
  expect((await newest(t)).status).toBe('failed')
})
test('a late piece never wakes a character that was given up', async () => {
  const t = await world(500)
  await begun(t)
  await finish(t, 'still')
  await t.mutation(internal.bosses.stop, { boss: (await newest(t))._id, status: 'failed', note: 'x' })
  const { taken } = await purse(t)
  await finish(t, 'scene1')
  await finish(t, 'scene2')
  expect((await purse(t)).taken).toBe(taken)
  expect((await newest(t)).status).toBe('failed')
})
test('refused characters never shut anyone else out', async () => {
  const t = await world(2000)
  for (let i = 0; i < 6; i++) {
    await as(t, 'a').mutation(api.bosses.make, { words: 'somebody famous' })
    await t.mutation(internal.bosses.stop, { boss: (await newest(t))._id, status: 'refused', note: 'no' })
  }
  expect(await why(as(t, 'b').mutation(api.bosses.make, { words: 'a teapot' }))).toBe('yes')
})
test('five new characters a day for everyone together', async () => {
  const t = await world(2000)
  for (const who of ['a', 'b', 'c', 'd', 'e']) await begun(t, who)
  expect(await why(as(t, 'f').mutation(api.bosses.make, { words: 'a teapot' }))).toMatch(/full/)
})
test('a character is ready when all 30 pieces are, and costs less than the money kept for it', async () => {
  const t = await world(180)
  await begun(t)
  await finish(t, 'still')
  await finish(t, 'start')
  await finish(t, 'poster')
  for (let i = 0; i < 4; i++) for (const n of await making(t)) await finish(t, n)
  expect((await newest(t)).status).toBe('ready')
  expect((await purse(t)).taken).toBeLessThanOrEqual(180)
  expect(await t.run((ctx) => ctx.db.query('parts').collect())).toHaveLength(30)
})
test('writing that goes silent gives the player their turn back', async () => {
  const t = await world(270)
  await as(t, 'a').mutation(api.bosses.make, { words: 'a teapot' })
  const { _id: boss } = await newest(t)
  await t.mutation(internal.bosses.stuck, { boss })
  expect((await newest(t)).status).toBe('writing')
  vi.setSystemTime(Date.now() + 21 * 60_000)
  await t.mutation(internal.bosses.stuck, { boss })
  expect((await newest(t)).status).toBe('failed')
  expect(await why(as(t, 'a').mutation(api.bosses.make, { words: 'a teapot' }))).toBe('yes')
})

test('while a piece is on another go, somebody always looks again later', async () => {
  const t = await world(1000)
  await begun(t)
  const boss = (await newest(t))._id,
    looks = () =>
      t.run(
        async (ctx) =>
          (await ctx.db.system.query('_scheduled_functions').collect()).filter((f) =>
            f.name.includes('stuck'),
          ).length,
      ),
    before = await looks()
  await t.mutation(internal.bosses.stuck, { boss }) // too early to call anything silent
  expect(await looks()).toBe(before + 1)
  await t.run((ctx) => ctx.db.patch('bosses', boss, { status: 'failed' }))
  await t.mutation(internal.bosses.stuck, { boss })
  expect(await looks()).toBe(before + 1) // and it stops once the boss is finished with
})

test('a rush of spoken lines closes speaking for minutes, not for the day', async () => {
  const t = await world(0),
    say = () => t.mutation(internal.speak.allow, {})
  let heard = 0
  for (let i = 0; i < 60; i++) if (await say()) heard++
  expect(heard).toBe(30)
  expect(await say()).toBe(false)
  vi.advanceTimersByTime(6 * 60_000)
  expect(await say()).toBe(true)
})

test('how a boss was made is shown once it is ready, with the time of every piece', async () => {
  const t = await world(1000)
  await begun(t)
  const boss = await newest(t)
  expect(await t.query(api.bosses.made, { slug: boss.slug })).toBeNull()
  vi.advanceTimersByTime(5000)
  await finish(t, 'still')
  await t.run((ctx) => ctx.db.patch('bosses', boss._id, { status: 'ready' }))
  const m = (await t.query(api.bosses.made, { slug: boss.slug }))!,
    piece = (n: string) => m.parts.find((p) => p.name === n)!
  expect(m.words).toBe('a teapot')
  expect(piece('still').from).toBeLessThan(piece('still').to!)
  expect(piece('still').url).toBeTruthy()
  expect(piece('scene1').url).toBeNull() // the full-size scenes are never handed out
  expect(await t.query(api.bosses.made, { slug: 'nobody' })).toBeNull()
})
test('a rude line costs nothing, not even a try', async () => {
  const t = await world(500)
  expect(await why(as(t, 'a').mutation(api.bosses.make, { words: 'a sexy lamp' }))).toMatch(
    /fit for everyone/,
  )
  expect((await purse(t)).taken).toBe(0)
  expect(await newest(t)).toBeNull()
})
test('a boss that is taken down is gone everywhere, and its maker does not get another', async () => {
  const t = await world(500)
  await begun(t)
  const b = await newest(t)
  await t.run((ctx) => ctx.db.patch(b._id, { status: 'ready' }))
  expect(await t.query(api.bosses.latest, {})).toHaveLength(1)
  await t.mutation(internal.bosses.hide, { slug: b.slug, hidden: true })
  expect(await t.query(api.bosses.latest, {})).toHaveLength(0)
  expect(await t.query(api.bosses.get, { slug: b.slug })).toBeNull()
  expect(await t.query(api.bosses.made, { slug: b.slug })).toBeNull()
  expect(await as(t, 'a').query(api.bosses.mine, {})).toEqual({ each: 0, bosses: [] })
  expect(await why(as(t, 'a').mutation(api.bosses.make, { words: 'a teapot' }))).toMatch(
    /made your character/,
  )
  await t.mutation(internal.bosses.hide, { slug: b.slug, hidden: false })
  expect(await t.query(api.bosses.latest, {})).toHaveLength(1)
})
