import { v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import { internalMutation, mutation, type MutationCtx, type QueryCtx } from './_generated/server'
/** The player who is asking, if they have logged in. */
export async function player(ctx: QueryCtx): Promise<Id<'users'> | null> {
  const who = await ctx.auth.getUserIdentity()
  if (!who) return null
  return (
    (
      await ctx.db
        .query('users')
        .withIndex('by_workos', (q) => q.eq('workos', who.subject))
        .unique()
    )?._id ?? null
  )
}
/** The same, and a first visit gets its own row. Only WorkOS's id is kept here, never the email. */
export async function join(ctx: MutationCtx): Promise<Id<'users'> | null> {
  const who = await ctx.auth.getUserIdentity()
  if (!who) return null
  return (await player(ctx)) ?? (await ctx.db.insert('users', { workos: who.subject }))
}
export const hello = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await join(ctx)
    return null
  },
})
/** Hand a character to a player. */
export const give = internalMutation({
  args: { slug: v.string(), to: v.id('users') },
  returns: v.null(),
  handler: async (ctx, { slug, to }) => {
    const b = await ctx.db
      .query('bosses')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()
    if (!b || !(await ctx.db.get('users', to))) throw new Error('no such character or player')
    await ctx.db.patch('bosses', b._id, { owner: to })
    return null
  },
})
