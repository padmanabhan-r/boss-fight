// Noises and music.
const AT = 'https://api.elevenlabs.io/v1/',
  wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const key = (n: string) => {
  const k = process.env[n]
  if (!k) throw new Error(n + ' is not set')
  return k
}
async function call(url: string, init: RequestInit = {}, tries = 6): Promise<Response> {
  for (let i = 0; ; i++) {
    const r = await fetch(url, {
      ...init,
      headers: { 'xi-api-key': key('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(170_000),
    }).catch((e) => e as Error)
    if (r instanceof Response && r.ok) return r
    const why = r instanceof Response ? `${r.status} ${(await r.text()).slice(0, 300)}` : String(r)
    if (i >= tries || (r instanceof Response && r.status < 500 && r.status !== 429)) throw new Error(why)
    await wait(4000 + 4000 * i)
  }
}
let busy = 0
const line: (() => void)[] = [] // only three sounds at a time, or the service says no
const sound = async (path: string, body: object) => {
  if (busy >= 3) await new Promise<void>((r) => line.push(r))
  busy++
  try {
    return Buffer.from(
      await (
        await call(
          AT + path + '?output_format=mp3_44100_128',
          { method: 'POST', body: JSON.stringify(body) },
          10,
        )
      ).arrayBuffer(),
    )
  } finally {
    busy--
    line.shift()?.()
  }
}
export const noise = (text: string, secs: number) =>
  sound('sound-generation', { text, duration_seconds: secs, prompt_influence: 0.6 })
export const music = (style: string) =>
  sound('music', {
    model_id: 'music_v1',
    music_length_ms: 60_000,
    prompt: `Instrumental boss battle music for a stop-motion animated comedy adventure. Starts at full energy at once with no intro. 144 BPM. ${style} Funny, menacing, relentless. Ends at full energy with no fade so it can loop. No vocals.`,
  })
