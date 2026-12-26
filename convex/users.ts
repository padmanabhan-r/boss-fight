import { vGoogleProfile } from '@convex-dev/auth/methods/google/server'
import { getAuthUserId } from '@convex-dev/auth/server'
import { v } from 'convex/values'
import { components } from './_generated/api'
import { env, internalMutation, query } from './_generated/server'
export const createUser = internalMutation({ args: { method: v.object({ name: v.literal('emailPassword'), profile: v.object({}) }) }, returns: v.id('users'), handler: ctx => ctx.db.insert('users', {}) })
export const createNamed = internalMutation({ args: { method: v.object({ name: v.literal('usernamePassword'), profile: v.object({}) }) }, returns: v.id('users'), handler: ctx => ctx.db.insert('users', {}) })
// Only a first name is kept from Google, to greet the player.
export const createGoogle = internalMutation({ args: { method: v.object({ name: v.literal('google'), profile: vGoogleProfile }) }, returns: v.id('users'), handler: (ctx, a) => ctx.db.insert('users', { name: a.method.profile.name?.split(' ')[0].slice(0, 30) }) })
export const me = query({
  args: {}, returns: v.union(v.null(), v.object({ name: v.string() })),
  handler: async ctx => { const userId = await getAuthUserId(ctx); if (!userId) return null; return { name: (await ctx.db.get(userId))?.name ?? await ctx.runQuery(components.authUsername.public.getUsername, { userId }) ?? 'Your account' } },
})
/** Which ways to log in are switched on. A name and password stands in until email is. */
export const ways = query({ args: {}, returns: v.object({ email: v.boolean(), google: v.boolean() }), handler: async () => ({ email: !!env.RESEND_API_KEY && !!env.SENDER_EMAIL, google: env.AUTH_GOOGLE_CLIENT_ID !== 'unset' }) })
