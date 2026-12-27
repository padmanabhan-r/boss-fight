// Tells us when something breaks on somebody's phone or laptop. No names, words or voices are sent.
import * as Sentry from '@sentry/browser'
// It can only receive reports, so it is safe to publish.
const dsn = 'https://f53b3cd2b6c451f4f12795474bd25246@o4512628133724160.ingest.us.sentry.io/4512628137000963'
Sentry.init({
  dsn,
  // Only people's browsers report. Robots and test runs say so themselves.
  enabled: !navigator.webdriver && !/^(localhost|127\.|\[::1\])/.test(location.hostname),
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
  },
  tracesSampleRate: 0,
  initialScope: { tags: { app: 'boss-fight' } },
  environment: 'online',
})
const boss = new URLSearchParams(location.search).get('boss')
if (boss) Sentry.setTag('boss', boss)
