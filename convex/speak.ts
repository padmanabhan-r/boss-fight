// Say who you want to fight: a short recording becomes words, through AssemblyAI.
import { DAY, RateLimiter } from '@convex-dev/rate-limiter'
import { ConvexError, v } from 'convex/values'
import { components, internal } from './_generated/api'
import { action, env, internalMutation } from './_generated/server'
const limits = new RateLimiter(components.rateLimiter, {
  // It fills up again all day, so a rush never closes it until tomorrow.
  said: { kind: 'token bucket', rate: 300, period: DAY, capacity: 30 },
})
const AT = 'https://api.assemblyai.com/v2/'
export const allow = internalMutation({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => (await limits.limit(ctx, 'said')).ok,
})
export const hear = action({
  args: { sound: v.bytes() },
  returns: v.string(),
  handler: async (ctx, { sound }) => {
    const key = env.ASSEMBLYAI_API_KEY
    if (!key) throw new ConvexError('Speaking is not switched on yet. Please type it.')
    if (sound.byteLength < 1000) throw new ConvexError('I did not hear anything. Try again.')
    if (sound.byteLength > 900_000) throw new ConvexError('That was a bit long. Try one sentence.')
    if (!(await ctx.runMutation(internal.speak.allow, {})))
      throw new ConvexError('My ears need a few minutes. Please type it.')
    const call = async (path: string, body?: BodyInit, type = 'application/json') => {
      const r = await fetch(AT + path, {
        method: body ? 'POST' : 'GET',
        headers: { authorization: key, 'Content-Type': type },
        body,
      })
      if (!r.ok) throw new Error(`AssemblyAI ${r.status}`)
      return (await r.json()) as Record<string, string>
    }
    const { upload_url } = await call('upload', sound, 'application/octet-stream'),
      { id } = await call(
        'transcript',
        JSON.stringify({
          audio_url: upload_url,
          speech_models: ['assemblyai-stt-3-7'],
          language_detection: true,
          audio_end_at: 12_000,
        }),
      )
    for (let i = 0; i < 40; i++) {
      const t = await call('transcript/' + id)
      if (t.status === 'completed') {
        const text = (t.text ?? '')
          .trim()
          .replace(/[.\s]+$/, '')
          .slice(0, 160)
        if (!text) throw new ConvexError('I did not catch that. Try again.')
        return text
      }
      if (t.status === 'error') throw new ConvexError('I did not catch that. Try again.')
      await new Promise((r) => setTimeout(r, 700))
    }
    throw new ConvexError('That took too long. Please type it.')
  },
})
