import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
export default defineSchema({
  users: defineTable({ name: v.optional(v.string()), workos: v.optional(v.string()) }).index('by_workos', [
    'workos',
  ]),
  bosses: defineTable({
    slug: v.string(),
    words: v.string(),
    owner: v.id('users'),
    status: v.union(
      v.literal('writing'),
      v.literal('making'),
      v.literal('ready'),
      v.literal('refused'),
      v.literal('failed'),
    ),
    note: v.optional(v.string()),
    sheet: v.optional(v.string()),
    avoid: v.optional(v.string()),
    name: v.optional(v.string()),
    title: v.optional(v.string()),
    back: v.optional(v.array(v.number())),
    readyAt: v.optional(v.number()),
    quiet: v.optional(v.boolean()),
    hidden: v.optional(v.boolean()), // taken down
    fights: v.number(),
    beaten: v.number(),
  })
    .index('by_slug', ['slug'])
    .index('by_owner', ['owner'])
    .index('by_status', ['status']),
  // What may be spent on making bosses, in cents. One row at most.
  purse: defineTable({ names: v.array(v.string()), cents: v.number(), taken: v.number(), ever: v.number() }),
  // One row for each picture, film and sound of a boss.
  parts: defineTable({
    boss: v.id('bosses'),
    name: v.string(),
    status: v.union(v.literal('waiting'), v.literal('making'), v.literal('ready')),
    tries: v.number(),
    since: v.number(),
    file: v.optional(v.id('_storage')),
    aspect: v.optional(v.number()),
    cost: v.optional(v.number()),
    job: v.optional(v.string()), // the Hedra job making it now
  })
    .index('by_boss_and_name', ['boss', 'name'])
    .index('by_job', ['job']),
})
