import { ConvexProviderWithAuthKit } from '@convex-dev/workos'
import { AuthKitProvider, useAuth } from '@workos-inc/authkit-react'
import { ConvexReactClient, useConvexAuth, useMutation, useQuery } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { api } from '../convex/_generated/api'
import { Cut, usePainted } from './cut'
import { Speak } from './speak'
import { opening, sound } from './title'
opening()
const Sound = () => {
  const on = useSyncExternalStore(sound.watch, sound.on)
  return (
    <button className="plain" aria-pressed={on} onClick={sound.flip}>
      {on ? 'Sound on' : 'Sound off'}
    </button>
  )
}
const OURS = [
  ['five-oclock', "FIVE O'CLOCK", 'my boss books meetings at 5 on a Friday'],
  ['potato', 'SPUD HOPPER', 'a potato with chicken legs and bunny ears'],
  ['sponge', 'SOAKZILLA', 'a sponge with a clown nose and egg eyes'],
  ['popcorn', 'KERNEL KHAN', 'a popcorn tub with a wand, a wizard hat and a snake-like tail'],
  ['clock', 'OLD SIX A.M.', 'my alarm clock'],
] as const
/** The boss whose making is on show, and its address. */
const SHOWN = { slug: 'php8kmfz', name: 'AUNT-O-MATIC 3000' }
const IDEAS = [
  'a teapot who gossips about everyone',
  'a seagull who wants my chips',
  'my flatmate never washes up',
  'a furious pickle who thinks it is a wrestler',
  'the printer that jams when I am late',
  'a toaster with trust issues',
]
interface One {
  slug: string
  words: string
  name?: string
  picture?: string | null
  fights?: number
  beaten?: number
}
const record = (b: One) =>
  !b.fights
    ? 'Nobody has fought it yet'
    : `${b.fights === 1 ? 'Fought once' : `Fought ${b.fights} times`}, ${!b.beaten ? 'never beaten' : b.beaten === 1 ? 'beaten once' : `beaten ${b.beaten} times`}`
const Boss = ({ b, ours }: { b: One; ours?: boolean }) => (
  <a className="boss" href={`/?boss=${b.slug}`}>
    <img src={ours ? `/bosses/${b.slug}/poster.jpg` : (b.picture ?? '')} alt="" loading="lazy" />
    <b>{b.name}</b>
    <span>{b.words}</span>
    {!ours && <i>{record(b)}</i>}
  </a>
)
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
/** Where to ask for another character. */
const DEV = 'limb404'
/** One boss, awake and waiting: ours before you have typed a word, your own once you have made it. */
function Waiting({ own }: { own?: One }) {
  const at = useRef<HTMLCanvasElement>(null),
    v = useRef<HTMLVideoElement>(null),
    made = useQuery(api.bosses.get, own ? { slug: own.slug } : 'skip'),
    from = made?.files.idle,
    [film, setFilm] = useState<string>()
  usePainted(at, v, own ? undefined : [0.24, 0.2, 0.52, 0.72])
  useEffect(() => {
    if (!from) return
    let live = true,
      url = ''
    // Fetched whole, so the browser lets the page cut the character out of it.
    void fetch(from)
      .then((r) => r.blob())
      .then((b) => {
        if (live) setFilm((url = URL.createObjectURL(b)))
      })
      .catch(() => {})
    return () => {
      live = false
      URL.revokeObjectURL(url)
    }
  }, [from])
  const src = own ? film : '/bosses/five-oclock/idle.mp4'
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => {
      if (e!.isIntersecting && !calm) void v.current?.play().catch(() => {})
      else v.current?.pause()
    })
    look.observe(at.current!)
    return () => look.disconnect()
  }, [src])
  return (
    <a className="waiting" href={`/?boss=${own?.slug ?? 'five-oclock'}`}>
      <canvas
        ref={at}
        role="img"
        aria-label={
          own ? `${own.name}, awake and angry` : 'A furious desk calendar in a tie, stamping its feet'
        }
      />
      <video ref={v} src={src} muted loop playsInline preload="auto" />
      <span>
        <b>{own?.name ?? "FIVE O'CLOCK"}</b>
        <i>{own?.words ?? OURS[0][2]}</i>
        <span className="button">{own ? 'Fight yours' : 'Fight it now'}</span>
      </span>
    </a>
  )
}
const STEPS = [
  [0, 'Finding its face'],
  [8, 'Sharpening its weapons'],
  [35, 'Teaching it to roar'],
  [60, 'Rehearsing the big entrance'],
  [85, 'Making it angrier'],
] as const
function Making({ slug }: { slug: string }) {
  const b = useQuery(api.bosses.get, { slug })
  if (!b) return null
  const pc = b.total ? Math.round((b.done / b.total) * 100) : 0
  return (
    <section className="making" aria-live="polite">
      <div className="stage">
        {(b.files.poster ?? b.files.start) ? (
          <img src={b.files.poster ?? b.files.start} alt={`${b.name}, just made`} />
        ) : (
          b.files.still && <Cut src={b.files.still} alt={`${b.name}, just made`} />
        )}
      </div>
      <div>
        <h2>{b.name ?? 'Thinking it up'}</h2>
        <p>{b.title ?? b.words}</p>
        <div className="bar" role="progressbar" aria-valuenow={pc}>
          <i style={{ width: `${Math.max(4, pc)}%` }} />
        </div>
        <p>
          {b.status === 'writing' ? 'Working out who it is' : STEPS.findLast((s) => pc >= s[0])![1]}. It takes
          about two minutes, often less.
        </p>
        <a className="button" href="/?boss=potato">
          Fight a potato while you wait
        </a>
      </div>
    </section>
  )
}
const MADE = [
  ['Convex', 'https://www.convex.dev'],
  ['Hedra', 'https://www.hedra.com'],
  ['WorkOS', 'https://workos.com'],
  ['AssemblyAI', 'https://www.assemblyai.com'],
  ['Sentry', 'https://sentry.io'],
] as const
function Home() {
  const { isAuthenticated, isLoading } = useConvexAuth(),
    { user, signIn, signOut } = useAuth(),
    hello = useMutation(api.users.hello),
    open = useQuery(api.bosses.workshop),
    mine = useQuery(api.bosses.mine),
    all = useQuery(api.bosses.latest),
    make = useMutation(api.bosses.make)
  const [words, setWords] = useState(localStorage.getItem('words') ?? ''),
    [asking, setAsking] = useState(false),
    [error, setError] = useState(''),
    [sent, setSent] = useState(false),
    [sure, setSure] = useState(false),
    [last, setLast] = useState(localStorage.getItem('making')),
    [idea] = useState(() => IDEAS[Math.floor(Math.random() * IDEAS.length)])
  const watched = useQuery(api.bosses.get, last ? { slug: last } : 'skip'),
    busy = mine?.bosses.find((b) => b.status !== 'ready'),
    left = mine ? mine.each - mine.bosses.length : 1,
    yours = left > 0 ? undefined : mine?.bosses.find((b) => b.status === 'ready')
  useEffect(() => {
    if (watched && (watched.status === 'refused' || watched.status === 'failed')) {
      setError(watched.note ?? 'That one did not work. Try another.')
      setWords((w) => w || watched.words)
      localStorage.removeItem('making')
      setLast(null)
    }
  }, [watched])
  /** One each, so ask before it is used up. */
  function go() {
    setError('')
    localStorage.setItem('words', words)
    if (words.trim().length < 3) {
      setError('Describe somebody first.')
      return
    }
    if (!isAuthenticated) {
      localStorage.setItem('go', '1')
      setAsking(true)
      return
    }
    localStorage.removeItem('go')
    setSure(true)
  }
  async function yes() {
    setSent(true)
    try {
      const slug = await make({ words })
      localStorage.setItem('making', slug)
      setLast(slug)
      setWords('')
      localStorage.removeItem('words')
    } catch (e) {
      setError(e instanceof ConvexError ? String(e.data) : 'Something went wrong. Please try again.')
    } finally {
      setSent(false)
      setSure(false)
    }
  }
  const enter = () => void signIn(),
    bad = error && (
      <p className="bad" role="alert">
        {error}
      </p>
    )
  useEffect(() => {
    if (!isAuthenticated) return
    void hello()
    setAsking(false)
    if (localStorage.getItem('go')) go()
  }, [isAuthenticated])
  return (
    <div className="page">
      <header>
        <img className="mark" src="/title/logo.webp" alt="Boss Fight" />
        <a className="plain making-of" href={`/?made=${SHOWN.slug}`}>
          How it's made
        </a>
        <Sound />
        {!isLoading &&
          (isAuthenticated ? (
            <>
              <span>{user?.firstName || user?.email.split('@')[0]}</span>
              <button className="plain" onClick={() => signOut({ returnTo: location.origin })}>
                Log out
              </button>
            </>
          ) : (
            <button className="plain" onClick={enter}>
              Log in
            </button>
          ))}
      </header>
      <div className={yours ? 'hero spent' : 'hero'}>
        <h1>Who do you want to fight?</h1>
        {isAuthenticated && mine === undefined ? null : <Waiting key={yours?.slug} own={yours} />}
        <div className="yourself">
          {busy ? (
            <Making slug={busy.slug} />
          ) : yours ? (
            <div className="own">
              <h2>You've used your one character</h2>
              <p>
                This is a trial build, so it's one each. <span>{yours.name}</span> is yours to fight as often
                as you like.
              </p>
              <p>
                Want another? Message the developer on X:{' '}
                <a href={`https://x.com/${DEV}`} target="_blank" rel="noreferrer">
                  @{DEV}
                </a>
              </p>
              <a href={`/?made=${yours.slug}`}>See how yours was made</a>
            </div>
          ) : open === undefined || (isAuthenticated && mine === undefined) ? null : !open ? (
            <>
              {bad}
              <p className="ask">
                Every one of these began as a single typed line. New characters are closed for now, so pick a
                fight.
              </p>
            </>
          ) : asking && !isAuthenticated ? (
            <div className="panel">
              <h2>Log in first</h2>
              <blockquote>{words.trim()}</blockquote>
              <p>One character each, saved to your email so it is yours on any device.</p>
              <div className="row">
                <button autoFocus onClick={enter}>
                  Continue with email
                </button>
                <button
                  type="button"
                  className="plain"
                  onClick={() => {
                    localStorage.removeItem('go')
                    setAsking(false)
                  }}
                >
                  Not now
                </button>
              </div>
            </div>
          ) : left > 0 && sure ? (
            <div className="panel sure" role="group" aria-labelledby="sure">
              <h2 id="sure">Is this what you want?</h2>
              <blockquote>{words.trim()}</blockquote>
              <p>
                <b>You can only do this once.</b> After this you can fight it as often as you like, but you
                can't swap it for another.
              </p>
              <p>
                This is a free trial and we keep credits low, so it may not look exactly how you picture it.
                Your line and your character join the list below, where anyone can fight it.
              </p>
              <p>No real names, nobody famous, and nobody from films or games.</p>
              <div className="row">
                <button autoFocus disabled={sent} onClick={() => void yes()}>
                  {sent ? 'One moment' : 'Yes, bring it to life'}
                </button>
                <button type="button" className="plain" disabled={sent} onClick={() => setSure(false)}>
                  Let me change it
                </button>
              </div>
            </div>
          ) : left > 0 ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                go()
              }}
            >
              <label className="ask" htmlFor="words">
                Dream up a character, or tell us what drives you mad. We turn it into a creature, it comes
                alive, and you fight.
              </label>
              <textarea
                id="words"
                rows={2}
                maxLength={160}
                value={words}
                placeholder={idea}
                onChange={(e) => setWords(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    go()
                  }
                }}
              />
              {bad}
              <div className="row">
                <button disabled={sent}>{sent ? 'One moment' : 'Bring it to life'}</button>
                <Speak heard={setWords} wrong={setError} />
              </div>
              <p className="rule">
                <b>Made-up characters only, no real people.</b> Limited free preview: you get one, so make it
                count.
              </p>
            </form>
          ) : (
            <p className="ask">You have made your character. Time to fight it.</p>
          )}
        </div>
      </div>
      {!yours && !!mine?.bosses.some((b) => b.status === 'ready') && (
        <section>
          <h2>Yours</h2>
          <div className="line">
            {mine.bosses
              .filter((b) => b.status === 'ready')
              .map((b) => (
                <Boss key={b.slug} b={b} />
              ))}
          </div>
        </section>
      )}
      <section>
        <h2>Ready to fight</h2>
        <p className="ask">
          <a href={`/?made=${SHOWN.slug}`}>See how {SHOWN.name} was made</a>, from one line, in 74 seconds.
        </p>
        <div className="line">
          {all
            ?.filter((b) => !mine?.bosses.some((m) => m.slug === b.slug))
            .map((b) => (
              <Boss key={b.slug} b={b} />
            ))}
          {OURS.map(([slug, name, words]) => (
            <Boss key={slug} ours b={{ slug, name, words }} />
          ))}
        </div>
      </section>
      <footer>
        <h2>Made with</h2>
        <div>
          {MADE.map(([name, site]) => (
            <a key={name} href={site} target="_blank" rel="noreferrer">
              <img className={name.toLowerCase()} src={`/logos/${name.toLowerCase()}.svg`} alt={name} />
            </a>
          ))}
        </div>
        <p>
          This is a trial build, with one character each. Want more tries? Message the developer on X:{' '}
          <a href={`https://x.com/${DEV}`} target="_blank" rel="noreferrer">
            @{DEV}
          </a>
        </p>
      </footer>
    </div>
  )
}
const client = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL)
document.body.classList.add('front')
createRoot(document.getElementById('home')!).render(
  <AuthKitProvider
    clientId={import.meta.env.VITE_WORKOS_CLIENT_ID}
    redirectUri={`${location.origin}/callback`}
    devMode
    onRedirectCallback={() => location.replace('/')}
  >
    {/* devMode keeps the login in this browser: the game is served from its Convex address, which has no login domain of its own */}
    <ConvexProviderWithAuthKit client={client} useAuth={useAuth}>
      <Home />
    </ConvexProviderWithAuthKit>
  </AuthKitProvider>,
)
