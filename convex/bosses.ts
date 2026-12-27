import { HOUR, RateLimiter } from '@convex-dev/rate-limiter'
import { ConvexError, v } from 'convex/values'
import { famous } from '../cook/famous.ts'
import { rude } from '../cook/rude'
import { UNFIT } from '../cook/sheet'
import { NOISES } from '../cook/recipe.ts'
import { LINES, type Sheet } from '../cook/sheet.ts'
import { components, internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import { dry, open, take } from './purse.ts'
import { join, player } from './users.ts'
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from './_generated/server'

/** Characters each player may create. */
export const EACH = 1
const limits = new RateLimiter(components.rateLimiter, {
  // Refused and failed tries do not use up a character, but they still cost a little.
  tries: { kind: 'fixed window', rate: 8, period: 24 * HOUR },
  // Every new boss costs real money, so this one is shared by everybody.
  everyone: { kind: 'fixed window', rate: 5, period: 24 * HOUR },
  fought: { kind: 'token bucket', rate: 60, period: HOUR, capacity: 20 },
})
const FULL = 'The workshop is full for today. Fight one of these instead.'
const SLOW = 'This one took too long. Try another.'
const CLOSED = 'The workshop has run out of clay for now. Fight one of these instead.'

// The 30 pieces of a boss, by kind.
const SPOKEN = LINES.map((l) => 'v-' + l)
const SOUNDS = ['music', ...Object.keys(NOISES).map((n) => 's-' + n)]
const FILMS = ['idle', 'slam', 'ring', 'throw']
const PROPS = ['throws', 'falls', 'swings']
/** Pictures the player may see while the rest is still being made. */
const EARLY = ['still', 'start', 'poster']
/** Full-size scenes the entrance film is made from. They are never shown. */
const WORKING = ['scene1', 'scene2']
export const PARTS = [...EARLY, ...WORKING, 'enter', ...FILMS, ...PROPS, ...SPOKEN, ...SOUNDS]

/** What must be finished before a part can start. */
function needs(name: string) {
  if (name === 'still') return []
  if (name === 'enter') return ['scene1', 'scene2']
  return ['still'] // everything else is drawn, filmed or voiced from the puppet's own picture
}

/** How long a piece may stay silent before it is started again. */
const SILENT = 8 * 60_000
/** Writing tries itself again a few times, so it is given longer. */
const WRITING = 20 * 60_000

const partsOf = (ctx: QueryCtx, boss: Id<'bosses'>) =>
  ctx.db
    .query('parts')
    .withIndex('by_boss_and_name', (q) => q.eq('boss', boss))
    .take(60)
const partOf = (ctx: QueryCtx, boss: Id<'bosses'>, name: string) =>
  ctx.db
    .query('parts')
    .withIndex('by_boss_and_name', (q) => q.eq('boss', boss).eq('name', name))
    .unique()
const anySlug = (ctx: QueryCtx, slug: string) =>
  ctx.db
    .query('bosses')
    .withIndex('by_slug', (q) => q.eq('slug', slug))
    .unique()
/** A boss that was taken down is gone for everybody, by its link too. */
const bySlug = async (ctx: QueryCtx, slug: string) => {
  const b = await anySlug(ctx, slug)
  return b?.hidden ? null : b
}
const owned = (ctx: QueryCtx, owner: Id<'users'>) =>
  ctx.db
    .query('bosses')
    .withIndex('by_owner', (q) => q.eq('owner', owner))
    .order('desc')
    .take(100)
/** Refused and failed characters do not use up a player's turn. */
const counts = (b: Doc<'bosses'>) => b.status !== 'refused' && b.status !== 'failed'
/** What anybody may see of a boss, on a card. */
const shown = async (ctx: QueryCtx, b: Doc<'bosses'>) => {
  const still =
    b.status === 'ready'
      ? ((await partOf(ctx, b._id, 'poster')) ?? (await partOf(ctx, b._id, 'start')))
      : null
  return {
    slug: b.slug,
    words: b.words,
    status: b.status,
    note: b.note,
    name: b.name,
    title: b.title,
    fights: b.fights,
    beaten: b.beaten,
    picture: still?.file ? await ctx.storage.getUrl(still.file) : null,
  }
}

/** A signed-in player typed a character. Nothing is paid for until every limit has said yes. */
export const make = mutation({
  args: { words: v.string() },
  returns: v.string(),
  handler: async (ctx, a) => {
    const owner = await join(ctx)
    if (!owner) throw new ConvexError('Log in first, so we can save it for you.')
    const words = a.words.replace(/\s+/g, ' ').trim()
    if (words.length < 3) throw new ConvexError('Tell me a little more about it.')
    if (words.length > 160) throw new ConvexError('Keep it to 160 letters.')
    if (rude(words)) throw new ConvexError(UNFIT)
    if (famous(words)) throw new ConvexError('Nobody famous, please. Dream up a character of your own.')
    const have = (await owned(ctx, owner)).filter(counts),
      busy = have.find((b) => b.status !== 'ready')
    if (busy) throw new ConvexError('One at a time. Your last one is still being made.')
    if (have.length >= EACH) throw new ConvexError('You have made your character. Now go and fight it.')
    if (!(await open(ctx)))
      throw new ConvexError('The workshop is closed right now. Fight one of these instead.')
    if (!(await limits.limit(ctx, 'tries', { key: owner })).ok)
      throw new ConvexError('That is enough tries for today. Come back tomorrow.')
    // Only looked at here. It is used up once a character is accepted, so refused ones never shut anyone else out.
    if (!(await limits.check(ctx, 'everyone')).ok) throw new ConvexError(FULL)
    const slug = Array.from(
      { length: 8 },
      () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)],
    ).join('')
    const boss = await ctx.db.insert('bosses', {
      slug,
      words,
      owner,
      status: 'writing',
      fights: 0,
      beaten: 0,
    })
    await ctx.scheduler.runAfter(0, internal.make.write, { boss, words, tries: 0 })
    await ctx.scheduler.runAfter(WRITING, internal.bosses.stuck, { boss }) // in case the writing goes silent
    return slug
  },
})
/** A boss as it is right now: how far along it is and, when it is ready, everything the fight needs. */
export const get = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const b = await bySlug(ctx, slug)
    if (!b) return null
    const parts = await partsOf(ctx, b._id),
      files: Record<string, string> = {},
      shapes: Record<string, number> = {},
      ready = b.status === 'ready'
    for (const p of parts) {
      if (p.aspect) shapes[p.name] = p.aspect
      if (p.file && (ready ? !WORKING.includes(p.name) : EARLY.includes(p.name))) {
        const u = await ctx.storage.getUrl(p.file)
        if (u) files[p.name] = u
      }
    }
    const s = b.sheet && ready ? (JSON.parse(b.sheet) as Sheet) : null
    const card = s && {
      words: b.words,
      name: s.name,
      title: s.title,
      screen: s.green ? ('pink' as const) : ('green' as const),
      back: b.back ?? [0, 177, 64],
      glow: s.glow,
      style: s.style,
      favourite: s.favourite,
      pitch: s.pitch,
      won: s.won,
      lost: s.lost,
      throws: s.throws,
      falls: s.falls,
      swings: s.swings,
      shapes: shapes as { throws: number; falls: number; swings: number },
      ...(files.enter2 ? { shots: 2 } : {}),
      ...(b.quiet ? { quiet: true, shakes: !!b.avoid } : {}),
    }
    return {
      ...(await shown(ctx, b)),
      files,
      card,
      done: parts.filter((p) => p.status === 'ready').length,
      total: parts.length,
    }
  },
})
/** How a finished boss was made: every piece, when it was started and when it landed, in seconds from the typed line. */
export const made = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const b = await bySlug(ctx, slug)
    if (b?.status !== 'ready' || !b.sheet) return null
    const s = JSON.parse(b.sheet) as Sheet,
      after = (t: number) => (t - b._creationTime) / 1000,
      parts = await partsOf(ctx, b._id)
    return {
      ...(await shown(ctx, b)),
      lines: s.lines,
      throws: s.throws,
      falls: s.falls,
      swings: s.swings,
      dollars: parts.reduce((sum, p) => sum + (p.cost ?? 0), 0),
      parts: await Promise.all(
        parts.map(async (p) => {
          const kept = p.file && (await ctx.db.system.get('_storage', p.file))
          return {
            name: p.name,
            hedra: p.cost !== undefined, // older noises and tunes were made elsewhere
            from: p.since ? after(p.since) : null, // a small copy is never started, it comes with its scene
            to: kept ? after(kept._creationTime) : null,
            url: p.file && !WORKING.includes(p.name) ? await ctx.storage.getUrl(p.file) : null,
          }
        }),
      ),
    }
  },
})
/** The newest bosses that are ready to fight. */
export const latest = query({
  args: {},
  handler: async (ctx) =>
    Promise.all(
      (
        await ctx.db
          .query('bosses')
          .withIndex('by_status', (q) => q.eq('status', 'ready'))
          .order('desc')
          .take(24)
      )
        .filter((b) => !b.hidden)
        .map((b) => shown(ctx, b)),
    ),
})
/** Is the workshop taking new characters? */
export const workshop = query({ args: {}, returns: v.boolean(), handler: (ctx) => open(ctx) })
/** The characters of the player who is asking. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const owner = await player(ctx)
    if (!owner) return null
    const all = await owned(ctx, owner)
    // One that was taken down is not shown, and does not hand the turn back.
    const kept = all.filter((b) => counts(b) && !b.hidden),
      gone = all.filter((b) => counts(b) && b.hidden).length
    return { each: EACH - gone, bosses: await Promise.all(kept.map((b) => shown(ctx, b))) }
  },
})
/** A fight ended. Counted for the card, and limited so nobody can run the numbers up. */
export const fought = mutation({
  args: { slug: v.string(), won: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { slug, won }) => {
    const b = await bySlug(ctx, slug)
    if (b?.status === 'ready' && (await limits.limit(ctx, 'fought', { key: slug })).ok)
      await ctx.db.patch('bosses', b._id, { fights: b.fights + 1, beaten: b.beaten + (won ? 1 : 0) })
    return null
  },
})

// ---- Used only by the workshop. Nothing below can be called from a browser.

export const read = internalQuery({
  args: { boss: v.id('bosses') },
  handler: async (ctx, { boss }) => {
    const b = await ctx.db.get('bosses', boss)
    return b && { ...b, parts: await partsOf(ctx, boss) }
  },
})
/** Take a boss down, or put it back: `npx convex run bosses:hide '{"slug":"…","hidden":true}'`. */
export const hide = internalMutation({
  args: { slug: v.string(), hidden: v.boolean() },
  returns: v.string(),
  handler: async (ctx, { slug, hidden }) => {
    const b = await anySlug(ctx, slug)
    if (!b) throw new Error('no such boss')
    await ctx.db.patch('bosses', b._id, { hidden })
    return `${b.name ?? b.words} is ${hidden ? 'hidden' : 'back'}`
  },
})
/** Give a boss up, and say why. */
export const stop = internalMutation({
  args: {
    boss: v.id('bosses'),
    status: v.union(v.literal('refused'), v.literal('failed')),
    note: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, a) => {
    await ctx.db.patch('bosses', a.boss, { status: a.status, note: a.note })
    return null
  },
})
/** The character is written, so its 30 pieces can be started. */
export const begin = internalMutation({
  args: { boss: v.id('bosses'), sheet: v.string(), avoid: v.string() },
  returns: v.null(),
  handler: async (ctx, a) => {
    const b = await ctx.db.get('bosses', a.boss)
    if (b?.status !== 'writing') return null
    if (!(await limits.limit(ctx, 'everyone')).ok) {
      await ctx.db.patch('bosses', a.boss, { status: 'failed', note: FULL })
      return null
    }
    const s = JSON.parse(a.sheet) as Sheet
    await ctx.db.patch('bosses', a.boss, {
      status: 'making',
      sheet: a.sheet,
      avoid: a.avoid,
      name: s.name,
      title: s.title,
      quiet: true,
    })
    for (const name of PARTS)
      await ctx.db.insert('parts', { boss: a.boss, name, status: 'waiting', tries: 0, since: 0 })
    await start(ctx, a.boss)
    return null
  },
})
/** Start everything that has what it needs, and look again later in case something goes silent. */
async function start(ctx: MutationCtx, boss: Id<'bosses'>) {
  const parts = await partsOf(ctx, boss),
    ready = new Set(parts.filter((p) => p.status === 'ready').map((p) => p.name))
  for (const p of parts) {
    if (p.status !== 'waiting' || !needs(p.name).every((n) => ready.has(n))) continue
    if (p.name === 'start' || p.name === 'poster') continue // these two come with scene1 and scene2
    if (!(await take(ctx, p.name))) {
      if (!(await dry(ctx))) continue // not allowed yet, so it waits
      // The money is gone, so say so and give the player their turn back.
      await ctx.db.patch('bosses', boss, { status: 'failed', note: CLOSED })
      return
    }
    await ctx.db.patch('parts', p._id, { status: 'making', since: Date.now(), job: undefined })
    await ctx.scheduler.runAfter(0, internal.make.part, { boss, name: p.name })
  }
  await ctx.scheduler.runAfter(SILENT + 60_000, internal.bosses.stuck, { boss })
}
/** Hedra has started on a part. */
export const sent = internalMutation({
  args: { boss: v.id('bosses'), name: v.string(), job: v.string() },
  returns: v.null(),
  handler: async (ctx, a) => {
    const p = await partOf(ctx, a.boss, a.name)
    if (p?.status === 'making') await ctx.db.patch('parts', p._id, { job: a.job })
    return null
  },
})
/** Is a part still waiting for this job? */
export const waiting = internalQuery({
  args: { job: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { job }) => {
    const p = await ctx.db
      .query('parts')
      .withIndex('by_job', (q) => q.eq('job', job))
      .first()
    return p?.status === 'making'
  },
})
/** Take a finished job for its part, once. Hedra's message and our own look may both arrive; only the first gets it. */
export const claim = internalMutation({
  args: { job: v.string() },
  returns: v.union(v.null(), v.object({ boss: v.id('bosses'), name: v.string(), since: v.number() })),
  handler: async (ctx, { job }) => {
    const p = await ctx.db
      .query('parts')
      .withIndex('by_job', (q) => q.eq('job', job))
      .first()
    if (p?.status !== 'making') return null
    await ctx.db.patch('parts', p._id, { job: undefined })
    return { boss: p.boss, name: p.name, since: p.since }
  },
})
/** A piece is finished. The last one makes the boss ready. */
export const done = internalMutation({
  args: {
    boss: v.id('bosses'),
    name: v.string(),
    file: v.id('_storage'),
    aspect: v.optional(v.number()),
    back: v.optional(v.array(v.number())),
    cost: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, a) => {
    const p = await partOf(ctx, a.boss, a.name)
    if (!p || p.status === 'ready' || (await ctx.db.get('bosses', a.boss))?.status !== 'making') {
      // a late piece never wakes a boss that was given up
      await ctx.storage.delete(a.file)
      return null
    }
    await ctx.db.patch('parts', p._id, { status: 'ready', file: a.file, aspect: a.aspect, cost: a.cost })
    if (a.back) await ctx.db.patch('bosses', a.boss, { back: a.back })
    if ((await partsOf(ctx, a.boss)).every((q) => q.status === 'ready'))
      await ctx.db.patch('bosses', a.boss, { status: 'ready', readyAt: Date.now() })
    else if (a.name === 'still' || WORKING.includes(a.name)) await start(ctx, a.boss)
    return null
  },
})
/** A part went wrong. Three goes each, then the boss is given up and does not count. */
export const again = internalMutation({
  args: { boss: v.id('bosses'), names: v.array(v.string()) },
  returns: v.null(),
  handler: async (ctx, a) => {
    if ((await ctx.db.get('bosses', a.boss))?.status !== 'making') return null
    for (const name of a.names) {
      const p = await partOf(ctx, a.boss, name)
      if (p?.status !== 'making') continue
      if (p.tries >= 2) {
        await ctx.db.patch('bosses', a.boss, {
          status: 'failed',
          note: 'This one fell apart on the workbench. Try describing it another way.',
        })
        return null
      }
      // Another go is another bill.
      if (!(await take(ctx, name))) {
        if (await dry(ctx)) {
          await ctx.db.patch('bosses', a.boss, { status: 'failed', note: CLOSED })
          return null
        }
        await ctx.db.patch('parts', p._id, { status: 'waiting', tries: p.tries + 1, job: undefined })
        continue
      }
      await ctx.db.patch('parts', p._id, { tries: p.tries + 1, since: Date.now(), job: undefined })
      await ctx.scheduler.runAfter(3000, internal.make.part, { boss: a.boss, name })
    }
    return null
  },
})
/** Look for anything that went silent. It gets another go, or the player gets their turn back. */
export const stuck = internalMutation({
  args: { boss: v.id('bosses') },
  returns: v.null(),
  handler: async (ctx, { boss }) => {
    const b = await ctx.db.get('bosses', boss)
    if (b?.status === 'writing' && Date.now() - b._creationTime >= WRITING)
      await ctx.db.patch('bosses', boss, { status: 'failed', note: SLOW })
    if (b?.status !== 'making') return null
    let any = false,
      busy = false
    for (const p of await partsOf(ctx, boss)) {
      if (p.status !== 'making') continue
      busy = true
      if (Date.now() - p.since > SILENT) {
        if (p.tries >= 2) {
          await ctx.db.patch('bosses', boss, { status: 'failed', note: SLOW })
          return null
        }
        await ctx.db.patch('parts', p._id, { status: 'waiting', tries: p.tries + 1, job: undefined })
        any = true
      }
    }
    if (any) await start(ctx, boss)
    // Something is on its second or third go, so look once more later.
    else if (busy) await ctx.scheduler.runAfter(SILENT + 60_000, internal.bosses.stuck, { boss })
    return null
  },
})
/** Carry on with a boss whose parts were waiting to be paid for. */
export const carryOn = internalMutation({
  args: { slug: v.string() },
  returns: v.null(),
  handler: async (ctx, { slug }) => {
    const b = await bySlug(ctx, slug)
    if (b?.status === 'making') await start(ctx, b._id)
    return null
  },
})
/** Make some parts of a boss once more. Each one is a new bill, so the purse decides. */
export const redo = internalMutation({
  args: { slug: v.string(), names: v.array(v.string()), avoid: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, a) => {
    const b = await bySlug(ctx, a.slug)
    if (!b) return null
    await ctx.db.patch('bosses', b._id, {
      status: 'making',
      ...(a.avoid === undefined ? {} : { avoid: a.avoid }),
    })
    for (const n of a.names) {
      const p = await partOf(ctx, b._id, n)
      if (p?.file) await ctx.storage.delete(p.file)
      if (p)
        await ctx.db.patch('parts', p._id, { status: 'waiting', tries: 0, file: undefined, job: undefined })
    }
    await start(ctx, b._id)
    return null
  },
})
/** Every part of a boss that is still being made, with where to find it. For the workshop only. */
export const peek = internalQuery({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const b = await bySlug(ctx, slug)
    return (
      b && {
        status: b.status,
        note: b.note,
        parts: await Promise.all(
          (await partsOf(ctx, b._id)).map(async (p) => ({
            name: p.name,
            status: p.status,
            tries: p.tries,
            cost: p.cost,
            url: p.file ? await ctx.storage.getUrl(p.file) : null,
          })),
        ),
      }
    )
  },
})
/** Tidy the wording of a line, for the owner of the game only. Nothing is made again. */
export const reword = internalMutation({
  args: { slug: v.string(), words: v.string() },
  returns: v.null(),
  handler: async (ctx, { slug, words }) => {
    const b = await bySlug(ctx, slug)
    if (b) await ctx.db.patch('bosses', b._id, { words })
    return null
  },
})
