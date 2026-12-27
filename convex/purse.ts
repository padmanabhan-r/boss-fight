import { v } from 'convex/values'
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from './_generated/server'

// The purse: money for making bosses.
// Nothing is bought unless the purse names that part and still has room for it. With no purse, nothing is bought.

/** The most one go at a part can cost, in cents, rounded up. */
const PRICES: Record<string, number> = {
  sheet: 1,
  music: 60,
  enter: 20,
  idle: 13,
  slam: 13,
  ring: 13,
  throw: 13,
  scene1: 3,
  scene2: 3,
}
/** A spoken line is a cent, a noise three (up to three seconds). Any other picture is two. */
export const price = (name: string) =>
  PRICES[name] ?? (name.startsWith('v-') ? 1 : name.startsWith('s-') ? 3 : 2)
/** A complete boss, in cents: every part once, rounded up. */
export const WHOLE = 180

/** There is one purse at most. */
const purse = (ctx: QueryCtx) => ctx.db.query('purse').first()
const allows = (names: string[], name: string) =>
  names.includes('*') ||
  names.includes(
    name.startsWith('v-') ? 'voices' : name.startsWith('s-') || name === 'music' ? 'sounds' : name,
  )

/** Take the money for one go at one part. False means do not buy it. */
export async function take(ctx: MutationCtx, name: string) {
  const p = await purse(ctx)
  const c = price(name)
  if (!p || !allows(p.names, name) || p.taken + c > p.cents) return false
  await ctx.db.patch('purse', p._id, { taken: p.taken + c, ever: p.ever + c })
  return true
}
/** Has the money really gone? When only some parts are allowed, the others are just waiting for their own yes. */
export async function dry(ctx: QueryCtx) {
  const p = await purse(ctx)
  return !p?.names.length || p.names.includes('*')
}
/** Bosses being made right now still have bills to come, so each keeps a whole boss's money back. */
const unfinished = async (ctx: QueryCtx) =>
  (
    await Promise.all(
      (['writing', 'making'] as const).map((s) =>
        ctx.db
          .query('bosses')
          .withIndex('by_status', (q) => q.eq('status', s))
          .take(50),
      ),
    )
  ).flat().length
/** Is there room to begin a new boss? When every part is allowed, there must be room for all of it. */
export async function open(ctx: QueryCtx) {
  const p = await purse(ctx)
  if (!p) return false
  const left = p.cents - p.taken
  if (p.names.includes('*')) return left >= WHOLE * (1 + (await unfinished(ctx)))
  return p.names.includes('sheet') && left >= price('sheet')
}
export const buy = internalMutation({
  args: { name: v.string() },
  returns: v.boolean(),
  handler: (ctx, { name }) => take(ctx, name),
})
/** Allow these parts, up to this many cents. It replaces what was allowed before. */
export const allow = internalMutation({
  args: { names: v.array(v.string()), cents: v.number() },
  returns: v.null(),
  handler: async (ctx, a) => {
    if (!(a.cents >= 0 && a.cents <= 2000)) throw new Error('between 0 and 2000 cents')
    const p = await purse(ctx)
    if (p) await ctx.db.patch('purse', p._id, { ...a, taken: 0 })
    else await ctx.db.insert('purse', { ...a, taken: 0, ever: 0 })
    return null
  },
})
/** What is allowed, what has been taken, and what the bills really said. */
export const look = internalQuery({
  args: {},
  handler: async (ctx) => {
    const parts = await ctx.db.query('parts').order('desc').take(500)
    return {
      purse: await purse(ctx),
      bills: parts
        .filter((p) => p.cost !== undefined)
        .map((p) => ({ name: p.name, tries: p.tries, cost: p.cost })),
    }
  },
})
