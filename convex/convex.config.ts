import { defineApp } from 'convex/server'
import { v } from 'convex/values'
import rateLimiter from '@convex-dev/rate-limiter/convex.config'
import staticHosting from '@convex-dev/static-hosting/convex.config'
const app = defineApp({
  env: {
    WORKOS_CLIENT_ID: v.string(),
    WORKOS_API_KEY: v.optional(v.string()), // logging in
    HEDRA_API_KEY: v.optional(v.string()),
    HEDRA_REPLY_TO: v.optional(v.string()), // a public address for a copy on a laptop
    ASSEMBLYAI_API_KEY: v.optional(v.string()),
    SENTRY_DSN: v.optional(v.string()),
  },
})
app.use(rateLimiter)
app.use(staticHosting)
export default app
