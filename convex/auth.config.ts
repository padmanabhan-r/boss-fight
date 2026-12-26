import type { AuthConfig } from 'convex/server'
import { env } from './_generated/server'
// Players log in with WorkOS AuthKit, which checks their email. Convex checks the tokens it hands out.
const id = env.WORKOS_CLIENT_ID,
  jwks = `https://api.workos.com/sso/jwks/${id}`
export default {
  providers: [
    { type: 'customJwt', issuer: 'https://api.workos.com/', algorithm: 'RS256', jwks, applicationID: id },
    { type: 'customJwt', issuer: `https://api.workos.com/user_management/${id}`, algorithm: 'RS256', jwks },
  ],
} satisfies AuthConfig
