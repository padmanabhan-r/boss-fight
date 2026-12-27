import { registerStaticRoutes } from '@convex-dev/static-hosting'
import { httpRouter } from 'convex/server'
import { components, internal } from './_generated/api'
import { httpAction } from './_generated/server'
const http = httpRouter()
/** Hedra says a picture, film or sound is done. The signature is checked before anything is believed. */
http.route({
  path: '/hedra',
  method: 'POST',
  handler: httpAction(async (ctx, req) => {
    const h = (n: string) => req.headers.get('x-hedra-webhook-' + n) ?? ''
    const ok = await ctx.runAction(internal.make.heard, {
      at: h('timestamp'),
      id: h('id'),
      event: h('event'),
      again: h('redelivery'),
      sig: h('signature'),
      body: await req.arrayBuffer(),
    })
    return new Response(null, { status: ok ? 200 : 401 })
  }),
})
registerStaticRoutes(http, components.staticHosting) // the pages of the game itself
export default http
