// The opening: the name slams down over the monsters, a tap starts the music. The same tune carries on over the front page.
const files = ['thud', 'begin', 'tick', 'theme'] as const,
  raw = new Map(files.map((n) => [n, fetch(`/title/${n}.mp3`).then((r) => r.arrayBuffer())])),
  buf = new Map<string, AudioBuffer>()
// A sound that never arrives is only missing. `wake` skips it, so it is not worth a report.
for (const p of raw.values()) p.catch(() => {})
const LOUD = { thud: 1.6, begin: 0.55, tick: 0.3, theme: 0.34 }
let ctx: AudioContext | null = null,
  all: GainNode,
  playing = false,
  wanted = false,
  on = localStorage.getItem('sound') !== 'off'
const tell = new Set<() => void>()
export const sound = {
  on: () => on,
  watch: (f: () => void) => {
    tell.add(f)
    return () => {
      tell.delete(f)
    }
  },
  flip() {
    on = !on
    localStorage.setItem('sound', on ? 'on' : 'off')
    wake()
    all.gain.setTargetAtTime(on ? 1 : 0, ctx!.currentTime, 0.05)
    tell.forEach((f) => f())
  },
}
function play(n: (typeof files)[number], late = 0) {
  const b = buf.get(n)
  if (!ctx || !b) return
  const s = ctx.createBufferSource(),
    g = ctx.createGain()
  s.buffer = b
  g.gain.value = LOUD[n]
  s.connect(g).connect(all)
  if (n === 'theme') s.loop = true
  s.start(ctx.currentTime + late)
}
function tune(late = 0) {
  wanted = true
  if (playing || !buf.has('theme')) return // still on its way: it starts when it lands
  playing = true
  play('theme', late)
}
/** Browsers allow sound only after a press. */
function wake() {
  if (ctx) {
    void ctx.resume()
    return Promise.resolve()
  }
  const s = (navigator as { audioSession?: { type: string } }).audioSession
  if (s) s.type = 'playback'
  ctx = new AudioContext()
  all = ctx.createGain()
  all.gain.value = on ? 1 : 0
  const squash = ctx.createDynamicsCompressor()
  all.connect(squash).connect(ctx.destination)
  return Promise.all(
    [...raw].map(async ([n, p]) => {
      try {
        buf.set(n, await ctx!.decodeAudioData((await p).slice(0)))
        if (n === 'theme' && wanted) tune()
      } catch {
        /* silent, never broken */
      }
    }),
  ).then(() => {})
}
document.addEventListener('visibilitychange', () => {
  if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume())
})
document.addEventListener('click', (e) => {
  if (document.getElementById('title')) return
  const press = !!(e.target as Element).closest?.('button,a')
  void wake().then(() => {
    if (press) play('tick')
    tune()
  })
})
/** Splinters and dust, thrown up where a word lands. */
function dust(c: HTMLCanvasElement) {
  const g = c.getContext('2d')!,
    k = Math.min(2, devicePixelRatio),
    bits: {
      x: number
      y: number
      vx: number
      vy: number
      r: number
      age: number
      life: number
      wood: boolean
    }[] = []
  let then = performance.now(),
    live = true
  const fit = () => {
    c.width = innerWidth * k
    c.height = innerHeight * k
  }
  fit()
  addEventListener('resize', fit)
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - then) / 1000)
    then = now
    g.clearRect(0, 0, c.width, c.height)
    if (Math.random() < dt * 14)
      bits.push({
        x: Math.random() * innerWidth,
        y: innerHeight + 5,
        vx: (Math.random() - 0.5) * 20,
        vy: -30 - Math.random() * 50,
        r: 1 + Math.random() * 1.6,
        age: 0,
        life: 7,
        wood: true,
      })
    for (let i = bits.length; i--;) {
      const b = bits[i]!
      b.age += dt
      if (b.age > b.life) {
        bits.splice(i, 1)
        continue
      }
      b.x += b.vx * dt
      b.y += b.vy * dt
      if (b.life < 7) {
        b.vx *= 1 - 2.4 * dt
        b.vy = b.vy * (1 - 1.5 * dt) + (b.wood ? 700 : -20) * dt
      }
      const q = 1 - b.age / b.life
      g.globalAlpha = b.wood ? q : q * 0.16
      g.fillStyle = b.wood ? '#ffb03a' : '#d8c3a0'
      g.beginPath()
      g.arc(b.x * k, b.y * k, b.r * k * (b.wood ? 1 : 1 + b.age * 2.5), 0, 7)
      g.fill()
    }
    if (live) requestAnimationFrame(loop)
    else removeEventListener('resize', fit)
  }
  requestAnimationFrame(loop)
  return {
    hit(r: DOMRect, at: number) {
      for (let i = 0; i < 70; i++) {
        const wood = i % 3 === 0
        bits.push({
          x: r.left + Math.random() * r.width,
          y: r.top + r.height * at,
          vx: (Math.random() - 0.5) * 620,
          vy: -Math.random() * (wood ? 420 : 120),
          r: wood ? 1.5 + Math.random() * 2.5 : 10 + Math.random() * 16,
          age: 0,
          life: 0.6 + Math.random() * 0.7,
          wood,
        })
      }
    },
    stop() {
      live = false
    },
  }
}
export function opening() {
  if (location.pathname !== '/' || location.search || sessionStorage.getItem('opened')) return
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
    el = document.createElement('button')
  el.id = 'title'
  el.type = 'button'
  el.setAttribute(
    'aria-label',
    'Boss Fight. Made with Convex, Hedra, WorkOS, AssemblyAI and Sentry. Tap to start',
  )
  el.innerHTML = `<span class="room"></span><canvas></canvas><span class="name"><img class="one" src="/title/logo.webp" alt=""><img class="two" src="/title/logo.webp" alt=""></span><span class="with"><i>Made with</i>${['convex', 'hedra', 'workos', 'assemblyai', 'sentry'].map((n) => `<img class="${n}" src="/logos/${n}.svg" alt="">`).join('')}</span><span class="press">Tap to start</span>`
  document.body.append(el)
  document.documentElement.classList.add('held')
  el.focus({ preventScroll: true })
  // It has the focus from the start, so the ring waits for somebody who uses the keyboard.
  el.onkeydown = () => el.classList.add('keys')
  const name = el.querySelector<HTMLElement>('.name')!,
    bits = calm ? null : dust(el.querySelector('canvas')!),
    shake = (n: number) => {
      if (!calm)
        el.animate(
          [0, 1, 2, 3, 4, 5].map((i) => ({
            transform: `translate(${(i % 2 ? 1 : -1) * n * (1 - i / 5)}px,${(i % 3 ? -1 : 1) * n * (1 - i / 5)}px)`,
          })),
          260,
        )
    }
  const land = (word: string, at: number) => {
    el.classList.add(word)
    setTimeout(
      () => {
        bits?.hit(name.getBoundingClientRect(), at)
        shake(word === 'b' ? 14 : 9)
        play('thud')
      },
      calm ? 0 : 170,
    )
  }
  // Nothing under the opening can be reached with the Tab key until it has gone.
  const behind = (off: boolean) => {
    for (const id of ['home', 'start']) document.getElementById(id)?.toggleAttribute('inert', off)
  }
  // Browsers stay silent until a press, so the name waits for the tap and lands with its sound.
  const leave = () => {
      document.documentElement.classList.remove('held')
      bits?.stop()
      behind(false)
      el.remove()
    },
    ready = el
      .querySelector('img')!
      .decode()
      .catch(() => {})
  el.classList.add('ready')
  behind(true)
  let gone = false
  el.onclick = () => {
    if (gone) {
      leave()
      return
    }
    gone = true
    sessionStorage.setItem('opened', '1')
    el.classList.add('lit')
    void Promise.all([ready, Promise.race([wake(), new Promise((r) => setTimeout(r, 900))])]).then(() => {
      setTimeout(() => land('a', 0.5), 80)
      setTimeout(() => land('b', 0.98), 560)
      setTimeout(() => {
        play('begin')
        tune(0.35)
        shake(18)
        el.classList.add('roar')
      }, 1080)
      setTimeout(() => el.classList.add('made'), 1350) // who it is made with, once the name has landed
      setTimeout(() => el.classList.add('go'), 3150)
      setTimeout(leave, calm ? 3200 : 3650)
    })
  }
}
