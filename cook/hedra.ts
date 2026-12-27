// Hedra writes the character, draws it, films it, gives it a voice, its noises and its tune. One key, one wallet:
// https://api.hedra.com/v3
import { createHash, createPublicKey, verify } from 'node:crypto'
const AT = 'https://api.hedra.com/v3'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const PICTURE = 'gpt-image-2.5-flare' // 1.3 cents a picture
const FILM = 'minimax-h3-max-turbo' // 2.5 or 4 cents a second
const WRITER = 'glm-5.3-flash' // $0.15 in and $0.50 out per million tokens
const SPEECH = 'minimax-speech-25-turbo-preview' // 7.14 cents per thousand letters spoken
const NOISE = 'elevenlabs-sound-effects' // 0.71 cents a second, whole seconds
const MUSIC = 'elevenlabs-music' // 60 cents a minute

/** The wallet is empty, so trying again will not help. */
export class Empty extends Error {}
export interface Made {
  bytes: Buffer
  cost: number
  /** What kind of file Hedra says it is. */
  type: string
}
async function call(path: string, init: RequestInit = {}, tries = 5): Promise<Response> {
  const key = process.env.HEDRA_API_KEY
  if (!key) throw new Empty('HEDRA_API_KEY is not set')
  for (let i = 0; ; i++) {
    const r = await fetch(AT + path, {
      ...init,
      headers: { ...init.headers, Authorization: `Key ${key}` },
      signal: AbortSignal.timeout(130_000),
    }).catch((e) => e as Error)
    if (r instanceof Response && r.ok) return r
    const why = r instanceof Response ? `hedra ${r.status} ${(await r.text()).slice(0, 400)}` : String(r)
    if (r instanceof Response && r.status === 402) throw new Empty(why)
    if (i >= tries || (r instanceof Response && r.status < 500 && r.status !== 429)) throw new Error(why)
    await wait(3000 + 4000 * i)
  }
}
const post = (path: string, body: object, more: Record<string, string> = {}, tries?: number) =>
  call(
    path,
    { method: 'POST', headers: { 'Content-Type': 'application/json', ...more }, body: JSON.stringify(body) },
    tries,
  )
/** Hedra only takes pictures it is holding itself, so ours are handed over first. */
async function lend(b: Buffer) {
  const f = new FormData()
  f.append('file', new Blob([new Uint8Array(b)], { type: 'image/png' }), 'picture.png')
  return {
    source: 'url',
    url: ((await (await call('/files', { method: 'POST', body: f })).json()) as { url: string }).url,
  }
}
interface Job {
  status: string
  cost?: number | null
  outputs: { status: string; url: string | null; content_type?: string | null }[]
  error?: unknown
}
/** One thing to make: which model, and what to give it. */
export interface Order {
  model: string
  input: object
}
/**
 * Start a job. When it is done, Hedra posts to our own address (`/hedra`), which Convex answers. A repeated request
 * is charged once.
 */
export async function send({ model, input }: Order): Promise<string> {
  // Hedra can only post to a public https address. A copy running on a laptop is looked at instead, unless a tunnel
  // to it is named in HEDRA_REPLY_TO.
  const site = [process.env.HEDRA_REPLY_TO, process.env.CONVEX_SITE_URL].find((u) =>
    u?.startsWith('https://'),
  )
  const { job_id } = (await (
    await post(
      `/models/${model}`,
      { input, ...(site ? { webhook: `${site}/hedra` } : {}) },
      { 'Idempotency-Key': crypto.randomUUID() },
    )
  ).json()) as { job_id: string }
  return job_id
}
/** A job's result, or null while it is still being made. A job that failed throws. */
export async function look(id: string): Promise<Made | null> {
  const { status } = (await (await call(`/jobs/${id}/status`)).json()) as { status: string }
  if (status !== 'COMPLETED' && status !== 'FAILED') return null
  const j = (await (await call(`/jobs/${id}`)).json()) as Job,
    o = j.outputs[0]
  if (j.status !== 'COMPLETED' || o?.status !== 'COMPLETED' || !o.url)
    throw new Error(`job failed: ${JSON.stringify(j.error ?? o ?? null).slice(0, 400)}`)
  const r = await fetch(o.url)
  if (!r.ok) throw new Error(`file ${r.status}`)
  return { bytes: Buffer.from(await r.arrayBuffer()), cost: j.cost ?? 0, type: o.content_type ?? '' }
}
/** Hedra's own key for signing what it posts to us. The same for every account. */
const SIGNER = '+TUnBY9v1joWeAJsrak2+PQidiiaxPGVFDFPlKdMWwY='
const signer = createPublicKey({
  key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(SIGNER, 'base64')]),
  format: 'der',
  type: 'spki',
})
/** The signed parts of what Hedra posts: its `X-Hedra-Webhook-*` headers. */
export interface Signed {
  at: string // Timestamp
  id: string // Id: the job
  event: string // Event
  again: string // Redelivery
  sig: string // Signature
}
/** Did Hedra really send this, in the last five minutes? The body is checked exactly as it came. */
export function signed(h: Signed, body: ArrayBuffer, now = Date.now(), key = signer) {
  if (!/^\d+$/.test(h.at) || Math.abs(now / 1000 - Number(h.at)) > 300) return false
  if (!/^[0-9a-f]{128}$/i.test(h.sig) || !h.id) return false
  const message = [
    h.at,
    h.id,
    h.event,
    h.again,
    createHash('sha256').update(Buffer.from(body)).digest('hex'),
  ].join('\n')
  return verify(null, Buffer.from(message), key, Buffer.from(h.sig, 'hex'))
}
export const picture = async (
  prompt: string,
  aspect: '16:9' | '1:1' | '9:16',
  like?: Buffer,
): Promise<Order> => ({
  model: PICTURE,
  input: {
    prompt,
    aspect_ratio: aspect,
    resolution: '1K',
    quality: 'medium',
    output_format: 'png',
    ...(like ? { images: [await lend(like)] } : {}),
  },
})
/** From one picture to another, five seconds at least. The same picture at both ends makes a loop. */
export async function film(
  prompt: string,
  start: Buffer,
  end: Buffer | null,
  sharp = false,
  secs = 5,
): Promise<Order> {
  const a = await lend(start)
  return {
    model: FILM,
    input: {
      prompt,
      resolution: sharp ? '768p' : '480p',
      duration_ms: secs * 1000,
      start_image: a,
      ...(end ? { end_image: end === start ? a : await lend(end) } : {}),
    },
  }
}
export const speak = (voice: string, text: string): Order => ({
  model: SPEECH,
  input: { text, voice_id: voice, stability: 0.3, language: 'en' },
})
export const noise = (text: string, secs: number): Order => ({
  model: NOISE,
  input: { text, duration_ms: Math.round(secs * 1000), prompt_influence: 0.6 },
})
export const music = (style: string): Order => ({
  model: MUSIC,
  input: {
    duration_ms: 60_000,
    force_instrumental: true,
    prompt: `Instrumental boss battle music for a stop-motion animated comedy adventure. Starts at full energy at once with no intro. 144 BPM. ${style} Funny, menacing, relentless. Ends at full energy with no fade so it can loop.`,
  },
})
/** Never repeated here: every answer is a new bill. */
export async function write(prompt: string, most = 9000, temperature = 0.9): Promise<string> {
  const r = (await (
    await post(
      '/chat/completions',
      {
        model: WRITER,
        messages: [{ role: 'user', content: prompt }],
        temperature,
        max_tokens: most,
        reasoning_effort: 'low',
        response_format: { type: 'json_object' },
      },
      {},
      0,
    )
  ).json()) as { choices: { message: { content: string | null } }[] }
  const text = r.choices[0]?.message.content
  if (!text) throw new Error('the writer said nothing')
  return text
}
