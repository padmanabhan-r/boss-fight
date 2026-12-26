import { setupConvexAuth } from '@convex-dev/auth/server'
import { setupEmailPassword } from '@convex-dev/auth/methods/email-password/server'
import { setupGoogle } from '@convex-dev/auth/methods/google/server'
import { setupUsernamePassword } from '@convex-dev/auth/methods/username-password/server'
import { components, internal } from './_generated/api'
import { env } from './_generated/server'
const SITE = env.SITE_URL ?? 'http://localhost:5250', createUser = internal.users.createUser
const auth = setupConvexAuth({ component: components.auth })
export const { signOut, refreshSession, isAuthenticated } = auth
export const { signUpWithUsernamePassword, signInWithUsernamePassword } = setupUsernamePassword(auth, { component: components.authPassword, usernameComponent: components.authUsername }).attachUserCallbacks({ createUser: internal.users.createNamed })
export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, { component: components.authGoogle, allowedRedirectOrigins: [SITE] }).attachUserCallbacks({ createUser: internal.users.createGoogle })
export const { signUpWithEmailPassword, completeSignUpWithEmailPassword, signInWithEmailPassword, startPasswordRecovery, checkPasswordRecovery, completePasswordRecovery } = setupEmailPassword(auth, {
  component: components.authEmail, passwordComponent: components.authPassword,
  emailSender: { kind: 'resend', sendEmail: components.resend.lib.sendEmail, apiKey: env.RESEND_API_KEY ?? '', from: `Boss Fight <${env.SENDER_EMAIL ?? 'onboarding@resend.dev'}>` },
  urls: { signUp: `${SITE}/validate-email`, changeEmail: `${SITE}/`, recovery: `${SITE}/reset-password` },
}).attachUserCallbacks({ createUser })
