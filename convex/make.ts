'use node'
// The workshop, where Convex runs the jobs and Hedra makes the pieces. Every picture, film, spoken line, noise and
// the tune is its own job, so they are made side by side, and one failure repeats only itself. Hedra posts to
// `/hedra` when a job is done; Convex also looks for itself, in case that message is lost.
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
import {
  Empty,
  film,
  look,
  music,
  noise,
  picture,
  send,
  signed,
  speak,
  write as writer,
  type Made,
  type Order,
} from '../cook/hedra.ts'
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
type Boss = NonNullable<Awaited<ReturnType<typeof read>>>
const read = (ctx: ActionCtx, boss: Id<'bosses'>) => ctx.runQuery(internal.bosses.read, { boss })
const kept = async (ctx: ActionCtx, b: Boss, n: string) =>
  Buffer.from(await (await ctx.storage.get(b.parts.find((p) => p.name === n)!.file!))!.arrayBuffer())
/** What to ask Hedra for, for one part. */
async function order(ctx: ActionCtx, b: Boss, name: string): Promise<Order | null> {
  const s = JSON.parse(b.sheet!) as Sheet,
    r = recipe(s, b.avoid ?? ''),
    prop = PROPS.find((p) => p[0] === name),
    move = r.films[name]
  if (name === 'still') return picture(r.still, '16:9')
  if (name.startsWith('v-'))
    return speak(VOICES[s.voice], aloud(s.lines[name.slice(2) as keyof Sheet['lines']]))
  if (name === 'music') return music(s.music)
  if (name.startsWith('s-')) {
    const k = name.slice(2) as keyof typeof NOISES
    return noise(s.sounds[k], NOISES[k])
  }
  if (prop) return picture(r.prop(prop[0]), prop[1])
  if (move) {
    const still = await kept(ctx, b, 'still')
    return film(move.prompt, still, still)
  }
  if (name === 'scene1' || name === 'scene2') return picture(r[name], '16:9', await kept(ctx, b, 'still'))
  if (name === 'enter')
    return b.avoid
      ? film(r.enter, await kept(ctx, b, 'scene2'), null, true)
      : film(r.enter, await kept(ctx, b, 'scene1'), await kept(ctx, b, 'scene2'), true)
  return null
}
/** Finish what Hedra made for one part, and keep it. */
async function finish(ctx: ActionCtx, b: Boss, boss: Id<'bosses'>, name: string, m: Made) {
  const s = JSON.parse(b.sheet!) as Sheet,
    r = recipe(s, b.avoid ?? ''),
    prop = PROPS.find((p) => p[0] === name)
  if (name === 'still') {
    const f = await stand(m.bytes, r.screen)
    await save(ctx, boss, name, f.png, 'image/png', { back: f.back, cost: m.cost })
  } else if (prop) {
    const c = await cutOut(m.bytes, r.screen, prop[2])
    await save(ctx, boss, name, c.webp, 'image/webp', { aspect: c.aspect, cost: m.cost })
  } else if (name === 'scene1' || name === 'scene2') {
    const jpg = (w: number) => sharp(m.bytes).resize(w).jpeg({ quality: 80 }).toBuffer()
    if (name === 'scene2') await save(ctx, boss, 'poster', await jpg(800), 'image/jpeg')
    else await save(ctx, boss, 'start', await jpg(1280), 'image/jpeg')
    await save(ctx, boss, name, m.bytes, 'image/png', { cost: m.cost })
  } else {
    const audio = name.startsWith('v-') || name.startsWith('s-') || name === 'music'
    await save(ctx, boss, name, m.bytes, m.type || (audio ? 'audio/mpeg' : 'video/mp4'), { cost: m.cost })
  }
}
/** Ask Hedra for one picture, film, spoken line, noise or the tune. Hedra says when it is done. */
export const part = internalAction({
  args: { boss: v.id('bosses'), name: v.string() },
  returns: v.null(),
  handler: async (ctx, { boss, name }) => {
    const b = await read(ctx, boss)
    if (b?.status !== 'making' || !b.sheet) return null
    try {
      const o = await order(ctx, b, name)
      if (!o) return null
      const job = await send(o)
      await ctx.runMutation(internal.bosses.sent, { boss, name, job })
      // In case Hedra's message never comes, look ourselves too.
      await ctx.scheduler.runAfter(45_000, internal.make.follow, { job, since: Date.now() })
    } catch (e) {
      await report(e, name, boss)
      if (e instanceof Empty)
        await ctx.runMutation(internal.bosses.stop, { boss, status: 'failed', note: CLOSED })
      else await ctx.runMutation(internal.bosses.again, { boss, names: [name] })
    }
    return null
  },
})
/** A job is finished, or has failed: whoever gets here first takes the result, the other does nothing. */
async function land(ctx: ActionCtx, job: string, how: string) {
  let m: Made | null = null,
    failed: unknown = null
  try {
    m = await look(job)
    if (!m) return false
  } catch (e) {
    failed = e
  }
  const mine = await ctx.runMutation(internal.bosses.claim, { job })
  if (!mine) return true
  const { boss, name } = mine
  try {
    if (failed) throw failed
    const b = await read(ctx, boss)
    if (b?.status !== 'making' || !b.sheet) return true
    await finish(ctx, b, boss, name, m!)
    console.log(`${name} landed ${how} after ${((Date.now() - mine.since) / 1000).toFixed(0)}s`)
  } catch (e) {
    await report(e, name, boss)
    await ctx.runMutation(internal.bosses.again, { boss, names: [name] })
  }
  return true
}
/** Look at a job: on Hedra's word, or ourselves in case that message is late or lost. Seven minutes, as before. */
export const follow = internalAction({
  args: { job: v.string(), since: v.number(), told: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, a) => {
    if (!(await ctx.runQuery(internal.bosses.waiting, { job: a.job }))) return null // already landed
    let over = false
    try {
      over = await land(ctx, a.job, a.told ? 'by webhook' : 'by looking')
    } catch (e) {
      console.error('follow', String(e).slice(0, 300)) // Hedra did not answer; look again
    }
    if (over || a.told) return null // the backup look carries on by itself
    if (Date.now() - a.since < 420_000)
      await ctx.scheduler.runAfter(15_000, internal.make.follow, { job: a.job, since: a.since })
    else {
      const mine = await ctx.runMutation(internal.bosses.claim, { job: a.job })
      if (mine) {
        await report(new Error('took too long'), mine.name, mine.boss)
        await ctx.runMutation(internal.bosses.again, { boss: mine.boss, names: [mine.name] })
      }
    }
    return null
  },
})
/** Hedra posted to `/hedra`. Only a message Hedra really signed is acted on, and the work is done after answering. */
export const heard = internalAction({
  args: {
    at: v.string(),
    id: v.string(),
    event: v.string(),
    again: v.string(),
    sig: v.string(),
    body: v.bytes(),
  },
  returns: v.boolean(),
  handler: async (ctx, a) => {
    if (!signed(a, a.body)) return false
    await ctx.scheduler.runAfter(0, internal.make.follow, { job: a.id, since: Date.now(), told: true })
    return true
  },
})
