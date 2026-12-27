// Hedra's messages to `/hedra`: only a real, fresh signature is believed, and each finished job lands once.
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import rateLimiter from '@convex-dev/rate-limiter/test'
import { convexTest } from 'convex-test'
import { expect, test, vi } from 'vitest'
import { signed } from '../cook/hedra'
import { api, internal } from '../convex/_generated/api'
import { PARTS } from '../convex/bosses'
import { price, WHOLE } from '../convex/purse'
import schema from '../convex/schema'
vi.stubGlobal('fetch', () => {
  throw new Error('no web here')
})

const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const body = new TextEncoder().encode('{"job_id":"job_1","status":"COMPLETED"}').buffer as ArrayBuffer
function delivery(b: ArrayBuffer, at: number) {
  const h = { at: String(Math.floor(at / 1000)), id: 'job_1', event: 'job.completed', again: 'false' },
    hash = createHash('sha256').update(Buffer.from(b)).digest('hex'),
    message = [h.at, h.id, h.event, h.again, hash].join('\n')
  return { ...h, sig: sign(null, Buffer.from(message), privateKey).toString('hex') }
}
test('a real message from Hedra is believed', () => {
  const now = Date.now()
  expect(signed(delivery(body, now), body, now, publicKey)).toBe(true)
})
test('a changed body, a changed job, an old message or a missing signature is not', () => {
  const now = Date.now(),
    d = delivery(body, now),
    other = new TextEncoder().encode('{"job_id":"job_2","status":"COMPLETED"}').buffer as ArrayBuffer
  expect(signed(d, other, now, publicKey)).toBe(false)
  expect(signed({ ...d, id: 'job_2' }, body, now, publicKey)).toBe(false)
  expect(signed(delivery(body, now - 6 * 60_000), body, now, publicKey)).toBe(false)
  expect(signed({ ...d, sig: '' }, body, now, publicKey)).toBe(false)
})
test('Hedra’s own key is what checks it in the game', () => {
  const now = Date.now()
  expect(signed(delivery(body, now), body, now)).toBe(false) // signed by a stranger
})
test('a whole boss, tune and noises included, fits the money kept for it', () => {
  const bought = PARTS.filter((n) => n !== 'start' && n !== 'poster')
  expect(price('sheet') + bought.reduce((sum, n) => sum + price(n), 0)).toBeLessThanOrEqual(WHOLE)
})
test('a finished job lands once, and a job that was replaced lands never', async () => {
  vi.useFakeTimers()
  const t = convexTest(schema, import.meta.glob(['../convex/**/*.ts', '../convex/**/*.js']))
  rateLimiter.register(t)
  await t.mutation(internal.purse.allow, { names: ['*'], cents: 1000 })
  await t.withIdentity({ subject: 'a' }).mutation(api.bosses.make, { words: 'a teapot' })
  const boss = (await t.run((ctx) => ctx.db.query('bosses').first()))!._id
  await t.mutation(internal.bosses.begin, {
    boss,
    sheet: JSON.stringify({ name: 'X', title: 'Y' }),
    avoid: '',
  })
  await t.mutation(internal.bosses.sent, { boss, name: 'still', job: 'job_1' })
  expect(await t.query(internal.bosses.waiting, { job: 'job_1' })).toBe(true)
  expect(await t.mutation(internal.bosses.claim, { job: 'job_1' })).toMatchObject({ boss, name: 'still' })
  expect(await t.mutation(internal.bosses.claim, { job: 'job_1' })).toBeNull() // the second messenger gets nothing
  expect(await t.query(internal.bosses.waiting, { job: 'job_1' })).toBe(false)
  await t.mutation(internal.bosses.sent, { boss, name: 'still', job: 'job_2' }) // tried again
  expect(await t.mutation(internal.bosses.claim, { job: 'job_1' })).toBeNull()
  vi.useRealTimers()
})
