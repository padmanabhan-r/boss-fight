import { defineApp } from 'convex/server'
import { v } from 'convex/values'
import auth from '@convex-dev/auth/convex.config.js'
import authEmail from '@convex-dev/auth/components/email/convex.config.js'
import authGoogle from '@convex-dev/auth/components/google/convex.config.js'
import authPassword from '@convex-dev/auth/components/password/convex.config.js'
import authUsername from '@convex-dev/auth/components/username/convex.config.js'
import rateLimiter from '@convex-dev/rate-limiter/convex.config'
import resend from '@convex-dev/resend/convex.config.js'
import staticHosting from '@convex-dev/static-hosting/convex.config'
const app = defineApp({ env: {
  AUTH_GOOGLE_CLIENT_ID: v.string(), AUTH_GOOGLE_CLIENT_SECRET: v.string(), // "unset" until Google login is switched on
  RESEND_API_KEY: v.optional(v.string()), SENDER_EMAIL: v.optional(v.string()), SITE_URL: v.optional(v.string()),
  HEDRA_API_KEY: v.optional(v.string()), ELEVENLABS_API_KEY: v.optional(v.string()), ASSEMBLYAI_API_KEY: v.optional(v.string()), SENTRY_DSN: v.optional(v.string()),
} })
app.use(auth); app.use(authPassword); app.use(authUsername); app.use(authEmail); app.use(resend); app.use(rateLimiter); app.use(staticHosting)
app.use(authGoogle, { httpPrefix: '/oauth/google', env: { CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID, CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET } })
export default app
