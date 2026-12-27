'use node'
// The workshop, where Convex runs the jobs and Hedra makes the pieces. Every picture, film and spoken line is its own
// job, so they are made side by side, and one failure repeats only itself.
import * as Sentry from '@sentry/node'
import sharp from 'sharp'
import { v } from 'convex/values'
import { cutOut, stand } from '../cook/cut.ts'
import { NOISES, PROPS, recipe } from '../cook/recipe.ts'
import {
  aloud,
  ask,
  askAvoid,
  askFit,
  check,
  readAvoid,
  readFit,
  UNFIT,
  VOICES,
  type Sheet,
} from '../cook/sheet.ts'
import { Empty, film, picture, speak, write as writer } from '../cook/hedra.ts'
import { music, noise } from '../cook/studio.ts'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import { env, internalAction, type ActionCtx } from './_generated/server'

if (env.SENTRY_DSN)
  Sentry.init({
    dsn: env.SENTRY_DSN,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
    defaultIntegrations: false,
  })
/**
 * Tell us which part of which boss went wrong. What the player typed is not sent: an answer from outside
 * can repeat it, so only the start of the message goes.
 */
async function report(e: unknown, part: string, boss: string) {
  console.error(part, String(e).slice(0, 300))
  if (!env.SENTRY_DSN) return
  const kind =
      e instanceof SyntaxError
        ? 'the answer was not readable'
        : String(e instanceof Error ? e.message : e).match(/^[\w .-]{0,60}/)![0],
    safe = new Error(kind)
  safe.name = e instanceof Error ? e.name : 'Error'
  safe.stack =
    e instanceof Error && e.stack
      ? `${safe.name}: ${kind}\n${e.stack
          .split('\n')
          .filter((l) => /^\s+at /.test(l))
          .join('\n')}`
      : safe.stack
  Sentry.captureException(safe, { tags: { app: 'boss-fight', part, boss } })
  await Sentry.flush(2000)
}
const CLOSED = 'The workshop has run out of clay for now. Fight one of these instead.'
/** Turn the typed line into a character, or refuse it. */
export const write = internalAction({
  args: { boss: v.id('bosses'), words: v.string(), tries: v.number() },
  returns: v.null(),
  handler: async (ctx, a) => {
    try {
      if (!(await ctx.runMutation(internal.purse.buy, { name: 'sheet' }))) throw new Empty('not allowed')
      const s = check(a.words, await writer(ask(a.words)))
      if ('refuse' in s)
        await ctx.runMutation(internal.bosses.stop, { boss: a.boss, status: 'refused', note: s.refuse })
      else {
        const [fit, avoid] = await Promise.all([writer(askFit(s), 4000, 0), writer(askAvoid(s.short), 4000)])
        const verdict = readFit(fit)
        if (verdict === 'again') throw new Error('the writing was not fit')
        if (verdict === 'no')
          await ctx.runMutation(internal.bosses.stop, { boss: a.boss, status: 'refused', note: UNFIT })
        else
          await ctx.runMutation(internal.bosses.begin, {
            boss: a.boss,
            sheet: JSON.stringify(s),
            avoid: readAvoid(avoid),
          })
      }
    } catch (e) {
      await report(e, 'sheet', a.boss)
      if (e instanceof Empty)
        await ctx.runMutation(internal.bosses.stop, { boss: a.boss, status: 'failed', note: CLOSED })
      else if (a.tries < 3)
        await ctx.scheduler.runAfter(3000, internal.make.write, { ...a, tries: a.tries + 1 })
      else
        await ctx.runMutation(internal.bosses.stop, {
          boss: a.boss,
          status: 'failed',
          note: 'I could not picture that one. Try describing it another way.',
        })
    }
    return null
  },
})
/** Keep a finished file, and tell the boss it has arrived. */
async function save(
  ctx: ActionCtx,
  boss: Id<'bosses'>,
  name: string,
  b: Buffer,
  type: string,
  more: { aspect?: number; back?: number[]; cost?: number } = {},
) {
  const file = await ctx.storage.store(new Blob([new Uint8Array(b)], { type }))
  await ctx.runMutation(internal.bosses.done, { boss, name, file, ...more })
}
/** Make one picture, film or spoken line. */
export const part = internalAction({
  args: { boss: v.id('bosses'), name: v.string() },
  returns: v.null(),
  handler: async (ctx, { boss, name }) => {
    const b = await ctx.runQuery(internal.bosses.read, { boss })
    if (b?.status !== 'making' || !b.sheet) return null
    const s = JSON.parse(b.sheet) as Sheet,
      r = recipe(s, b.avoid ?? ''),
      T = Date.now(),
      prop = PROPS.find((p) => p[0] === name),
      move = r.films[name]
    const have = async (n: string) =>
      Buffer.from(await (await ctx.storage.get(b.parts.find((p) => p.name === n)!.file!))!.arrayBuffer())
    try {
      if (name === 'still') {
        const p = await picture(r.still, '16:9'),
          f = await stand(p.bytes, r.screen)
        await save(ctx, boss, name, f.png, 'image/png', { back: f.back, cost: p.cost })
      } else if (name.startsWith('v-')) {
        const p = await speak(VOICES[s.voice], aloud(s.lines[name.slice(2) as keyof Sheet['lines']]))
        await save(ctx, boss, name, p.bytes, 'audio/mpeg', { cost: p.cost })
      } else if (prop) {
        const p = await picture(r.prop(prop[0]), prop[1]),
          c = await cutOut(p.bytes, r.screen, prop[2])
        await save(ctx, boss, name, c.webp, 'image/webp', { aspect: c.aspect, cost: p.cost })
      } else if (move) {
        const still = await have('still'),
          f = await film(move.prompt, still, still)
        await save(ctx, boss, name, f.bytes, 'video/mp4', { cost: f.cost })
      } else if (name === 'scene1' || name === 'scene2') {
        const p = await picture(r[name], '16:9', await have('still')),
          jpg = (w: number) => sharp(p.bytes).resize(w).jpeg({ quality: 80 }).toBuffer()
        if (name === 'scene2') await save(ctx, boss, 'poster', await jpg(800), 'image/jpeg')
        else await save(ctx, boss, 'start', await jpg(1280), 'image/jpeg')
        await save(ctx, boss, name, p.bytes, 'image/png', { cost: p.cost })
      } else if (name === 'enter') {
        const f = b.avoid
          ? await film(r.enter, await have('scene2'), null, true)
          : await film(r.enter, await have('scene1'), await have('scene2'), true)
        await save(ctx, boss, name, f.bytes, 'video/mp4', { cost: f.cost })
      }
      console.log(`${s.name}: ${name} in ${((Date.now() - T) / 1000).toFixed(0)}s`)
    } catch (e) {
      await report(e, name, boss)
      if (e instanceof Empty)
        await ctx.runMutation(internal.bosses.stop, { boss, status: 'failed', note: CLOSED })
      else await ctx.runMutation(internal.bosses.again, { boss, names: [name] })
    }
    return null
  },
})
/** All the noises and the music in one job, because only a few may be made at once. */
export const sounds = internalAction({
  args: { boss: v.id('bosses') },
  returns: v.null(),
  handler: async (ctx, { boss }) => {
    const b = await ctx.runQuery(internal.bosses.read, { boss })
    if (b?.status !== 'making' || !b.sheet) return null
    const s = JSON.parse(b.sheet) as Sheet,
      missing = new Set(b.parts.filter((p) => p.status === 'making').map((p) => p.name)),
      bad: string[] = []
    const jobs: [string, () => Promise<Buffer>][] = [['music', () => music(s.music)]]
    for (const k of Object.keys(NOISES) as (keyof typeof NOISES)[])
      jobs.push(['s-' + k, () => noise(s.sounds[k], NOISES[k])])
    await Promise.all(
      jobs
        .filter(([n]) => missing.has(n))
        .map(async ([n, go]) => {
          try {
            await save(ctx, boss, n, await go(), 'audio/mpeg')
          } catch (e) {
            bad.push(n)
            await report(e, n, boss)
          }
        }),
    )
    if (bad.length) await ctx.runMutation(internal.bosses.again, { boss, names: bad })
    return null
  },
})
