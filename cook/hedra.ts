// Hedra writes the character, draws it, films it and gives it a voice. One key, one wallet: https://api.hedra.com/v3
const AT = 'https://api.hedra.com/v3'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const PICTURE = 'gpt-image-2.5-flare' // 1.3 cents a picture
const FILM = 'minimax-h3-max-turbo' // 2.5 or 4 cents a second
const WRITER = 'glm-5.3-flash' // $0.15 in and $0.50 out per million tokens
const SPEECH = 'minimax-speech-25-turbo-preview' // 7.14 cents per thousand letters spoken

/** The wallet is empty, so trying again will not help. */
export class Empty extends Error {}
export interface Made {
  bytes: Buffer
  cost: number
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
  outputs: { status: string; url: string | null }[]
  error?: unknown
}
async function job(model: string, input: object, every: number): Promise<Made> {
  const { job_id } = (await (
    await post(`/models/${model}`, { input }, { 'Idempotency-Key': crypto.randomUUID() })
  ).json()) as { job_id: string } // a repeated request is charged once
  for (const end = Date.now() + 420_000; Date.now() < end;) {
    await wait(every)
    const { status } = (await (await call(`/jobs/${job_id}/status`)).json()) as { status: string }
    if (status !== 'COMPLETED' && status !== 'FAILED') continue
    const j = (await (await call(`/jobs/${job_id}`)).json()) as Job,
      o = j.outputs[0]
    if (j.status !== 'COMPLETED' || o?.status !== 'COMPLETED' || !o.url)
      throw new Error(`${model} failed: ${JSON.stringify(j.error ?? o ?? null).slice(0, 400)}`)
    const r = await fetch(o.url)
    if (!r.ok) throw new Error(`${model} file ${r.status}`)
    return { bytes: Buffer.from(await r.arrayBuffer()), cost: j.cost ?? 0 }
  }
  throw new Error(model + ' took too long')
}
export const picture = async (prompt: string, aspect: '16:9' | '1:1' | '9:16', like?: Buffer) =>
  job(
    PICTURE,
    {
      prompt,
      aspect_ratio: aspect,
      resolution: '1K',
      quality: 'medium',
      output_format: 'png',
      ...(like ? { images: [await lend(like)] } : {}),
    },
    2000,
  )
/** From one picture to another, five seconds at least. The same picture at both ends makes a loop. */
export async function film(prompt: string, start: Buffer, end: Buffer | null, sharp = false, secs = 5) {
  const a = await lend(start)
  return job(
    FILM,
    {
      prompt,
      resolution: sharp ? '768p' : '480p',
      duration_ms: secs * 1000,
      start_image: a,
      ...(end ? { end_image: end === start ? a : await lend(end) } : {}),
    },
    4000,
  )
}
export const speak = (voice: string, text: string) =>
  job(SPEECH, { text, voice_id: voice, stability: 0.3, language: 'en' }, 1500)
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
