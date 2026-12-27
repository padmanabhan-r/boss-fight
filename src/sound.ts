const OWN = [
    'roar',
    'slam',
    'throw',
    'swing',
    'land',
    'hit',
    'burst',
    'music',
    'v-rise',
    'v-wakey',
    'v-late',
    'v-time',
    'v-face',
    'v-slow',
    'v-nine',
    'v-every',
    'v-fine',
  ],
  SHARED = ['shoot', 'dash', 'ouch', 'wind', 'ding']
const raw = new Map<string, Promise<ArrayBuffer>>(),
  buf = new Map<string, AudioBuffer>(),
  last = new Map<string, number>(),
  even = new Map<string, { from: number; gain: number }>()
let pitch = 1,
  hall: AudioNode | null = null
let ctx: AudioContext | null = null,
  out: GainNode,
  music: AudioBufferSourceNode | null = null,
  tune: GainNode
export const loadSounds = (at: (file: string) => string, voicePitch: number) => {
  pitch = voicePitch
  return Promise.all(
    [...OWN.map((n) => [n, at(n + '.mp3')]), ...SHARED.map((n) => [n, `/sound/${n}.mp3`])].map(
      ([n, from]) => {
        const p = fetch(from).then((r) => r.arrayBuffer())
        raw.set(n, p)
        return p
      },
    ),
  )
}
/** Skip silence at the front, and bring the loudest moment to the same level for every file. */
function level0(b: AudioBuffer, n: string) {
  const d = b.getChannelData(0),
    w = Math.round(b.sampleRate * 0.05)
  let from = 0,
    top = 0
  while (from < d.length && Math.abs(d[from]) < 0.012) from++
  for (let i = 0; i + w * 4 < d.length; i += w) {
    let q = 0
    for (let j = i; j < i + w * 4; j += 4) q += d[j] * d[j]
    top = Math.max(top, Math.sqrt(q / w))
  }
  even.set(n, {
    from: Math.min(from / b.sampleRate, b.duration * 0.5),
    gain: n === 'music' ? 1 : Math.min(6, 0.24 / Math.max(top, 0.02)),
  })
}
/** Sound was switched off on the front page. */
export const silent = () => localStorage.getItem('sound') === 'off'
/** Switch the sound off, or on again, from inside a fight. */
export function hush(off: boolean) {
  localStorage.setItem('sound', off ? 'off' : 'on')
  if (ctx) out.gain.value = off ? 0 : 0.5
}
/** Browsers allow sound only after a press, so this runs from the first one. */
export function wake() {
  if (ctx) {
    void ctx.resume()
    return
  }
  const s = (navigator as { audioSession?: { type: string } }).audioSession
  if (s) s.type = 'playback' // an iPhone's silent switch would mute the game
  ctx = new AudioContext()
  const squash = ctx.createDynamicsCompressor()
  out = ctx.createGain()
  out.gain.value = silent() ? 0 : 0.5
  out.connect(squash).connect(ctx.destination)
  tune = ctx.createGain()
  tune.gain.value = 0
  tune.connect(out)
  const echo = ctx.createDelay(0.3),
    back = ctx.createGain()
  echo.delayTime.value = 0.055
  back.gain.value = 0.32
  echo.connect(back).connect(echo)
  back.connect(out)
  hall = echo // a monster speaks in a big room
  for (const [n, p] of raw)
    void p
      .then((b) => ctx!.decodeAudioData(b.slice(0)))
      .then((b) => {
        level0(b, n)
        buf.set(n, b)
      })
}
let ear: AnalyserNode | null = null
/** How loud it is right now, 0 to 1, and how many sounds are ready. */
export function level() {
  if (!ctx) return { state: 'none', ready: 0, peak: 0 }
  if (!ear) {
    ear = ctx.createAnalyser()
    ear.fftSize = 2048
    out.connect(ear)
  }
  const d = new Float32Array(2048)
  ear.getFloatTimeDomainData(d)
  return { state: ctx.state, ready: buf.size, peak: d.reduce((a, b) => Math.max(a, Math.abs(b)), 0) }
}
export function play(n: string, vol = 1, rate = 1, gap = 0) {
  if (!ctx || !buf.has(n)) return
  const now = ctx.currentTime
  if (now - (last.get(n) ?? -9) < gap) return
  last.set(n, now)
  const s = ctx.createBufferSource(),
    g = ctx.createGain()
  const v = n.startsWith('v-'),
    e = even.get(n)!
  s.buffer = buf.get(n)!
  s.playbackRate.value = v ? rate * pitch : rate
  g.gain.value = vol * e.gain
  s.connect(g).connect(out)
  if (v && pitch !== 1 && hall) g.connect(hall)
  s.start(0, e.from)
}
export function say(n: string) {
  if (!ctx) return
  play('v-' + n, 1.15, 1, 0.5)
  const t = ctx.currentTime
  if (music) {
    tune.gain.cancelScheduledValues(t)
    tune.gain.setTargetAtTime(0.22, t, 0.05)
    tune.gain.setTargetAtTime(0.5, t + 1.6, 0.4)
  }
}
export function startMusic(rate = 1) {
  if (!ctx) return
  stopMusic(0.05)
  if (!buf.has('music')) {
    setTimeout(() => startMusic(rate), 200)
    return
  }
  music = ctx.createBufferSource()
  music.buffer = buf.get('music')!
  music.loop = true
  music.playbackRate.value = rate
  music.connect(tune)
  music.start()
  tune.gain.cancelScheduledValues(ctx.currentTime)
  tune.gain.setTargetAtTime(0.5, ctx.currentTime, 0.1)
}
export function stopMusic(fade = 0.4) {
  if (!ctx || !music) return
  const m = music
  music = null
  tune.gain.cancelScheduledValues(ctx.currentTime)
  tune.gain.setTargetAtTime(0, ctx.currentTime, fade / 3)
  m.stop(ctx.currentTime + fade)
}
export const sleep = (on: boolean) => {
  if (ctx) void (on ? ctx.suspend() : ctx.resume())
}
