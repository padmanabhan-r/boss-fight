import { useCompletePasswordRecovery, useCompleteSignUpWithEmailPassword, useSignInWithEmailPassword, useSignUpWithEmailPassword, useStartPasswordRecovery } from '@convex-dev/auth/methods/email-password/react'
import { useOauth, useSignInWithGoogle } from '@convex-dev/auth/methods/google/react'
import { useSignInWithUsernamePassword, useSignUpWithUsernamePassword } from '@convex-dev/auth/methods/username-password/react'
import { useQuery } from 'convex/react'
import { useState } from 'react'
import { api } from '../convex/_generated/api'
type Bad = { error: string; minimumLength?: number; maximumLength?: number; retryAfterMs?: number }
const say = (b: Bad) => ({
  USERNAME_TAKEN: 'That name is taken.', USERNAME_TOO_SHORT: `Use at least ${b.minimumLength} letters in the name.`, USERNAME_TOO_LONG: `Use at most ${b.maximumLength} letters in the name.`, USERNAME_HAS_SURROUNDING_WHITESPACE: 'The name cannot start or end with a space.', USERNAME_HAS_INVALID_CHARACTERS: 'Use only letters, numbers and - _ in the name.',
  INVALID_EMAIL: 'That email does not look right.', EMAIL_TAKEN: 'That email has an account already. Log in instead.', USER_NOT_FOUND: 'Nobody has logged in with that yet. Is it your first time?', INVALID_CREDENTIALS: 'Those do not match.',
  PASSWORD_TOO_SHORT: `The password needs at least ${b.minimumLength} letters.`, PASSWORD_TOO_LONG: 'That password is too long.', PASSWORD_HAS_SURROUNDING_WHITESPACE: 'The password cannot start or end with a space.', PASSWORD_TOO_COMMON: 'Too many people use that password. Pick another.', RATE_LIMITED: `Too many tries. Wait ${Math.ceil((b.retryAfterMs ?? 0) / 1000)} seconds.`,
  MISSING_SECRET: 'Open this link in the same browser you started in.', INVALID_CHALLENGE: 'This link is used or too old. Ask for a new one.', INCORRECT_CODE: 'This is not the newest link. Open the last email we sent.',
} as Record<string, string>)[b.error] ?? 'Something went wrong. Please try again.'
const Password = ({ fresh, off }: { fresh: boolean; off: boolean }) => <label htmlFor="password">{fresh ? 'New password' : 'Password'}<input id="password" name="password" type="password" autoComplete={fresh ? 'new-password' : 'current-password'} required disabled={off} /></label>
export function Login({ close }: { close: () => void }) {
  const ways = useQuery(api.users.ways), named = { up: useSignUpWithUsernamePassword(api.auth), into: useSignInWithUsernamePassword(api.auth) }, mail = { up: useSignUpWithEmailPassword(api.auth), into: useSignInWithEmailPassword(api.auth), lost: useStartPasswordRecovery(api.auth) }, google = useSignInWithGoogle(api.auth), { flowError } = useOauth()
  const [first, setFirst] = useState(true), [error, setError] = useState(''), [sent, setSent] = useState(''), pending = named.up.pending || named.into.pending || mail.up.pending || mail.into.pending || mail.lost.pending
  if (!ways) return null
  if (sent) return <div className="panel" role="status"><h2>Check your email</h2><p>We sent a link to {sent}. Open it in this browser and we carry on from here.</p><div className="row"><button type="button" className="plain" onClick={() => setSent('')}>Use another email</button></div></div>
  async function forgot(form: HTMLFormElement) { setError(''); const email = String(new FormData(form).get('email')); if (!email) { setError('Type your email first.'); return } const r = await mail.lost.startPasswordRecovery({ email }); if (r.success) setSent(email); else setError(say(r.userError as Bad)) }
  return <form className="panel" onSubmit={async e => {
    e.preventDefault(); setError(''); const d = new FormData(e.currentTarget), password = String(d.get('password')), email = String(d.get('email')), username = String(d.get('username'))
    if (ways.email && first) { const r = await mail.up.signUp({ email, password }); if (r.success) setSent(email); else setError(say(r.userError as Bad)); return }
    const r = ways.email ? await mail.into.signIn({ email, password }) : first ? await named.up.signUp({ username, password }) : await named.into.signIn({ username, password }); if (r.status !== 'complete') setError(say(r.userError as Bad))
  }}>
    <h2>{first ? 'Who is making it?' : 'Welcome back'}</h2><p>So your character is saved, on any device.</p>
    {ways.google && <button type="button" onClick={async () => { setError(''); const r = await google.signIn(); if (r.status !== 'redirect') setError('Google did not answer. Please try again.') }}>Continue with Google</button>}
    {ways.email ? <label htmlFor="username">Email<input id="username" name="email" type="email" autoComplete="username" required disabled={pending} /></label> : <label htmlFor="username">Name<input id="username" name="username" autoComplete="username" required disabled={pending} /></label>}
    <Password fresh={first} off={pending} />
    {(error || flowError) && <p className="bad" role="alert">{error || (flowError?.error === 'ACCESS_DENIED' ? 'Google login was cancelled.' : 'Google login did not finish. Please try again.')}</p>}
    <div className="row"><button disabled={pending}>{pending ? 'One moment' : first ? 'Start' : 'Log in'}</button><button type="button" className="plain" onClick={() => { setFirst(!first); setError('') }}>{first ? 'I have been here before' : 'It is my first time'}</button>{ways.email && !first && <button type="button" className="plain" onClick={e => void forgot(e.currentTarget.form!)}>Forgot it</button>}<button type="button" className="plain" onClick={close}>Not now</button></div>
  </form>
}
const Note = ({ title, text }: { title: string; text: string }) => <div className="panel"><h2>{title}</h2><p>{text}</p><div className="row"><a className="button" href="/">Back to the game</a></div></div>
/** Where the link in the first email lands. */
export function Confirm({ code }: { code: string }) { const s = useCompleteSignUpWithEmailPassword(api.auth, { emailCode: code }); if (s.status === 'complete') location.replace('/'); return s.status === 'error' ? <Note title="That link did not work" text={say(s.userError as Bad)} /> : <Note title="One moment" text="Checking your link." /> }
/** Where the link for a forgotten password lands. */
export function Reset({ code }: { code: string }) {
  const s = useCompletePasswordRecovery(api.auth, { emailCode: code }), [error, setError] = useState('')
  if (s.status === 'error') return <Note title="That link did not work" text={say(s.userError as Bad)} />; if (s.status === 'complete') { location.replace('/'); return null } if (s.status !== 'ready') return <Note title="One moment" text="Checking your link." />
  return <form className="panel" onSubmit={async e => { e.preventDefault(); const r = await s.completePasswordRecovery({ newPassword: String(new FormData(e.currentTarget).get('password')) }); if (r.status === 'complete') location.replace('/'); else setError(say(r.userError as Bad)) }}><h2>Pick a new password</h2><Password fresh off={s.pending} />{error && <p className="bad" role="alert">{error}</p>}<div className="row"><button disabled={s.pending}>Save it</button></div></form>
}
