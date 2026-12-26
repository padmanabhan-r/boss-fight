// Tells us when something breaks on somebody's phone or laptop. Off until a Sentry address is set.
import * as Sentry from '@sentry/browser'
const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined
if (dsn) Sentry.init({ dsn, dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false }, tracesSampleRate: 0, environment: location.hostname === 'localhost' ? 'local' : 'online' })
const boss = new URLSearchParams(location.search).get('boss'); if (boss) Sentry.setTag('boss', boss)
