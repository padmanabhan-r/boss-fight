import { ConvexProvider, ConvexReactClient, useQuery } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { api } from '../convex/_generated/api'
import { clear, Cut } from './cut'
import './made.css'
type Made = NonNullable<FunctionReturnType<typeof api.bosses.made>>
const LABELS: Record<string, string> = {
  still: 'The puppet',
  scene1: 'Scene: before',
  scene2: 'Scene: awake',
  start: 'Small copy',
  poster: 'Small copy',
  enter: 'Film: the entrance',
  idle: 'Film: ready',
  slam: 'Film: slam',
  ring: 'Film: roar',
  throw: 'Film: throw',
  throws: 'What it throws',
  falls: 'What it drops',
  swings: 'What it swings',
  music: 'The tune',
}
const label = (n: string) => LABELS[n] ?? (n.startsWith('v-') ? 'Spoken line' : `Noise: ${n.slice(2)}`)
/** The spoken lines in the order a fight hears them. */
const SAID = ['rise', 'wakey', 'time', 'late', 'face', 'slow', 'nine', 'every', 'fine'] as const
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** Do something when an element comes into view, and again when it leaves. */
function useSeen(at: React.RefObject<Element | null>, then: (seen: boolean) => void) {
  const now = useRef(then)
  now.current = then
  useEffect(() => {
    const o = new IntersectionObserver((e) => now.current(e.at(-1)!.isIntersecting), { threshold: 0.25 })
    o.observe(at.current!)
    return () => o.disconnect()
  }, [at])
}

/** Every piece as a bar, from the moment it was started to the moment it landed. */
const FASTER = 8
function Times({ m }: { m: Made }) {
  const at = useRef<HTMLDivElement>(null),
    time = useRef<HTMLElement>(null),
    shown = useRef(false),
    tick = useRef(0)
  const rows = m.parts
      .filter((p) => p.to !== null)
      .map((p) => ({ name: p.name, from: p.from ?? p.to! - 0.4, to: p.to! }))
      .sort((a, b) => a.from - b.from || a.to - b.to),
    end = Math.max(...rows.map((r) => r.to)),
    drawn = rows.find((r) => r.name === 'still')!,
    together = rows.filter((r) => r.from >= drawn.to - 1 && r.from < drawn.to + 1),
    film = rows.find((r) => r.name === 'enter')!,
    all = [
      { name: 'writing', from: 0, to: drawn.from },
      ...rows.filter((r) => LABELS[r.name] !== 'Small copy'),
    ]
  function play() {
    cancelAnimationFrame(tick.current)
    for (const e of at.current!.querySelectorAll<HTMLElement>('[data-from]')) {
      const from = (Number(e.dataset.from) * 1000) / FASTER,
        long = (Number(e.dataset.to) * 1000) / FASTER - from
      for (const a of e.getAnimations({ subtree: true })) a.cancel()
      e.querySelector('i')!.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], {
        delay: from,
        duration: long,
        fill: 'backwards',
      })
      e.querySelector('span')!.animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: from,
        duration: 250,
        fill: 'backwards',
      })
    }
    const began = performance.now()
    const step = () => {
      const s = Math.min(end, ((performance.now() - began) / 1000) * FASTER)
      time.current!.textContent = clock(s)
      if (s < end) tick.current = requestAnimationFrame(step)
    }
    step()
  }
  useSeen(at, (seen) => {
    if (!seen || shown.current || still()) return
    shown.current = true
    play()
  })
  useEffect(() => () => cancelAnimationFrame(tick.current), [])
  return (
    <section>
      <h2>{Math.round(end)} seconds, start to finish</h2>
      <div className="times">
        <ol>
          <li>
            <b>{clock(0)}</b> Hedra reads the line and writes the character: its body, its weapons, its nine
            insults.
          </li>
          <li>
            <b>{clock(drawn.from)}</b> Hedra draws the puppet. Every scene and film copies this one picture.
          </li>
          <li>
            <b>{clock(drawn.to)}</b> Convex starts {together.length} jobs at the same moment, and keeps each
            piece as it lands.
          </li>
          <li>
            <b>{clock(film.from)}</b> Both scenes are in, so Hedra films the entrance.
          </li>
          <li>
            <b>{clock(end)}</b> Ready to fight.
          </li>
        </ol>
        <div className="chart" ref={at}>
          <p>
            <b ref={time}>{clock(end)}</b>
            <span className="key">Hedra</span>
            <span className="key other">Noises and the tune</span>
            <button className="plain" onClick={play}>
              Play it again
            </button>
          </p>
          <div
            role="img"
            aria-label={`${together.length} pieces being made side by side, ${Math.round(end)} seconds in all`}
          >
            {all.map((r) => (
              <div
                key={r.name}
                data-from={r.from}
                data-to={r.to}
                className={(r.from / end > 0.3 ? 'late ' : '') + (/^(s-|music)/.test(r.name) ? 'other' : '')}
                style={{ '--a': r.from / end, '--b': r.to / end } as React.CSSProperties}
              >
                <i />
                <span>{r.name === 'writing' ? 'Writing the character' : label(r.name)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
/** A fight film with its flat backdrop taken away as it plays. It only runs while it is on screen. */
function Film({ src, name }: { src: string; name: string }) {
  const at = useRef<HTMLCanvasElement>(null),
    v = useRef<HTMLVideoElement>(null)
  useSeen(at, (seen) => {
    if (seen && !still()) void v.current!.play().catch(() => {})
    else v.current!.pause()
  })
  function draw() {
    const f = v.current!,
      c = at.current
    if (!c || !f.videoWidth) return
    const w = f.videoWidth / 2,
      h = f.videoHeight,
      g = c.getContext('2d', { willReadFrequently: true })!
    if (c.width !== w) {
      c.width = w
      c.height = h
    }
    g.drawImage(f, w / 2, 0, w, h, 0, 0, w, h)
    const all = g.getImageData(0, 0, w, h)
    clear(all.data)
    g.putImageData(all, 0, 0)
    c.classList.add('on')
  }
  useEffect(() => {
    let id = 0,
      last = -1
    const step = () => {
      if (v.current && v.current.currentTime !== last && v.current.readyState > 1) {
        last = v.current.currentTime
        draw()
      }
      id = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <figure>
      <div className="stage tall">
        <canvas ref={at} role="img" aria-label={`The puppet, filmed: ${name}`} />
        <video ref={v} src={src} crossOrigin="anonymous" muted loop playsInline preload="auto" />
      </div>
      <figcaption>{name}</figcaption>
    </figure>
  )
}
const player = new Audio()
function Play({ src, children }: { src: string; children: React.ReactNode }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const look = () => setOn(!player.paused && player.src === src)
    for (const e of ['play', 'pause', 'ended', 'emptied']) player.addEventListener(e, look)
    return () => {
      for (const e of ['play', 'pause', 'ended', 'emptied']) player.removeEventListener(e, look)
    }
  }, [src])
  function press() {
    if (on) return player.pause()
    player.src = src
    void player.play().catch(() => {})
  }
  return (
    <button className="hear" aria-pressed={on} onClick={press}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d={on ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M4 2.5 17 10 4 17.5z'} />
      </svg>
      {children}
    </button>
  )
}
function Page({ m }: { m: Made }) {
  const at = Object.fromEntries(m.parts.map((p) => [p.name, p.url ?? ''])),
    said = SAID.map((k) => {
      const l = m.lines[k]
      const note = /^\s*\[(.*?)\]\s*/s.exec(l)
      return { k, how: note?.[1], text: l.slice(note?.[0].length ?? 0) }
    })
  return (
    <>
      <div className="hero made">
        <div>
          <h1>
            {m.name!.split(' ').map((w) => (
              <span key={w}>{w} </span>
            ))}
          </h1>
          <p className="ask">began as this one line:</p>
          <blockquote>{m.words}</blockquote>
          <p className="ask">
            Hedra made the pictures, the films and the voice, for {Math.round(m.dollars * 100)} cents. Convex
            ran every job side by side.
          </p>
          <div className="row">
            <a className="button" href={`/?boss=${m.slug}`}>
              Fight it
            </a>
          </div>
        </div>
        <figure>
          <video src={at.enter} poster={at.poster} controls playsInline preload="none" />
          <figcaption>Its entrance, filmed by Hedra. Press play.</figcaption>
        </figure>
      </div>
      <Times m={m} />
      <section>
        <h2>The pictures</h2>
        <div className="pictures">
          <figure>
            <div className="stage">
              <Cut src={at.still!} alt={`${m.name}, the first picture`} />
            </div>
            <figcaption>The puppet. Every film and scene is made from this.</figcaption>
          </figure>
          <figure>
            <img src={at.start} alt="An ordinary thing on a bedside table at night" loading="lazy" />
            <figcaption>Before it wakes</figcaption>
          </figure>
          <figure>
            <img src={at.poster} alt={`${m.name}, awake and roaring`} loading="lazy" />
            <figcaption>After</figcaption>
          </figure>
        </div>
        <div className="props">
          {(['throws', 'falls', 'swings'] as const).map((k) => (
            <figure key={k}>
              <div className={`stage ${k}`}>
                <img src={at[k]} alt="" loading="lazy" />
              </div>
              <figcaption>
                <b>{{ throws: 'It throws', falls: 'It drops', swings: 'It swings' }[k]}</b> {m[k]}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <section>
        <h2>The moves</h2>
        <div className="films">
          <Film src={at.idle!} name="Ready" />
          <Film src={at.slam!} name="Slam" />
          <Film src={at.ring!} name="Roar" />
          <Film src={at.throw!} name="Throw" />
        </div>
      </section>
      <section>
        <h2>The voice</h2>
        <p className="ask">Hedra wrote each line with a note on how to say it, then said it.</p>
        <div className="said">
          {said.map((l) => (
            <Play key={l.k} src={at[`v-${l.k}`]!}>
              <span>
                <b>{l.text}</b>
                <i>{l.how}</i>
              </span>
            </Play>
          ))}
        </div>
      </section>
      <section>
        <h2>The noises and the tune</h2>
        <div className="noises">
          {m.parts
            .filter((p) => /^(s-|music)/.test(p.name))
            .map((p) => (
              <Play key={p.name} src={p.url!}>
                {p.name === 'music' ? 'The tune' : p.name[2]!.toUpperCase() + p.name.slice(3)}
              </Play>
            ))}
        </div>
      </section>
      <section className="last">
        <h2>Now fight it, or make your own</h2>
        <div className="row">
          <a className="button" href={`/?boss=${m.slug}`}>
            Fight it
          </a>
          <a className="plain" href="/">
            Make your own
          </a>
        </div>
      </section>
    </>
  )
}
function Whole() {
  const slug = new URLSearchParams(location.search).get('made')!,
    m = useQuery(api.bosses.made, { slug })
  useEffect(() => {
    if (m) document.title = `How ${m.name} was made | Boss Fight`
  }, [m])
  return (
    <div className="page">
      <header>
        <a className="home" href="/">
          <img className="mark" src="/title/logo.webp" alt="Boss Fight, the front page" />
        </a>
      </header>
      {m === undefined ? (
        <p className="ask" role="status">
          Opening the workshop
        </p>
      ) : m === null ? (
        <div className="hero">
          <h1>Nothing on this shelf</h1>
          <p className="ask">There is no finished boss at this address.</p>
          <a className="button" href="/">
            See the ones that are ready
          </a>
        </div>
      ) : (
        <Page m={m} />
      )}
    </div>
  )
}
document.body.classList.add('front', 'workshop')
sessionStorage.setItem('opened', '1') // whoever comes from here has seen enough to skip the opening
createRoot(document.getElementById('home')!).render(
  <ConvexProvider client={new ConvexReactClient(import.meta.env.VITE_CONVEX_URL)}>
    <Whole />
  </ConvexProvider>,
)
