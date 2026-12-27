// A boss is a folder: a small description, films, sounds and pictures of what it throws, drops and swings.
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../convex/_generated/api'
import { clock } from './clock'
import type { Boss, Cue, Move } from './rules'
export type Style = 'heavy' | 'quick' | 'wild' | 'sly'
export type Favourite = 'slam' | 'roar' | 'throw' | 'sweep'
export interface Card {
  words: string
  name: string
  title: string
  screen: 'green' | 'pink'
  back: number[]
  glow: string
  style: Style
  favourite: Favourite
  pitch: number
  won: string
  lost: string
  small?: boolean
  films?: string[]
  shots?: number
  quiet?: boolean
  /** When its slam hits the table, in seconds, for a film that does not land on the usual beat. */
  lands?: number
  /** Nothing above this part of the picture is drawn: cards it tosses up would be cut off by the film's edge. */
  lid?: number
  shakes?: boolean
  throws?: string
  falls?: string
  swings?: string
  shapes?: { throws: number; falls: number; swings: number }
}
export interface Loaded {
  slug: string
  card: Card
  boss: Boss
  at: (file: string) => string
  ours: boolean
}
const WAY = {
  // how each kind of boss fights: pace of the attacks, rest between them, health, and how much of each
  heavy: { pace: 0.92, rest: 1.15, hp: 1500, coins: 0, cogs: 3, gap: 0, late: 0 },
  quick: { pace: 1.15, rest: 0.7, hp: 1200, coins: 0, cogs: -1, gap: 0.1, late: 0 },
  wild: { pace: 1.02, rest: 0.85, hp: 1350, coins: 2, cogs: 1, gap: 0.05, late: 0 },
  sly: { pace: 1, rest: 1, hp: 1300, coins: -1, cogs: 0, gap: -0.05, late: 0.3 },
} as const
const FILM: Record<Favourite, string> = { slam: 'slam', roar: 'ring', throw: 'throw', sweep: 'sweep' }
/** Turns "sly, loves to sweep" into a full fight. Every number stays inside what a person can dodge. */
export function build(
  style: Style,
  favourite: Favourite,
): Pick<Boss, 'hp' | 'comesBack' | 'opening' | 'phases' | 'rest' | 'moves'> {
  const w = WAY[style],
    sp = (n: number) => n * w.pace,
    gap = (n: number) => Math.max(0.45, n + w.gap),
    say = (at: number, line: string): Cue => ({ at, do: 'say', line })
  const ring = (at: number, speed: number, g: number): Cue => ({
      at,
      do: 'ring',
      speed: sp(speed),
      gap: g ? gap(g) : 0,
    }),
    fan = (at: number, n: number, spread: number, speed: number): Cue => ({
      at,
      do: 'fan',
      n: n + w.coins,
      spread: spread * (w.coins > 0 ? 1.2 : 1),
      speed: sp(speed),
    })
  const fall = (at: number, n: number, every: number): Cue => ({ at, do: 'fall', n: n + w.cogs, every }),
    hand = (at: number, warn: number, time: number): Cue => ({
      at,
      do: 'hand',
      warn: warn + (w.late ? 0.15 : 0),
      time: time / w.pace,
    }),
    L = w.late
  const m = (f: Favourite, length: number, cues: Cue[], open?: [number, number]): Move => ({
    film: FILM[f],
    length,
    cues,
    ...(open ? { open } : {}),
  })
  const moves: Record<string, Move> = {
    roar: m('roar', 2.5 + L, [say(0.2, 'wakey'), ring(0.55, 7.5, 0.75), ring(1.55 + L, 7.5, 0.75)]),
    roar2: m('roar', 2.6 + L, [
      say(0.2, 'wakey'),
      ring(0.55, 8.5, 0.6),
      ring(1.2, 8.5, 0.6),
      ring(1.85 + L, 8.5, 0.6),
    ]),
    roar3: m('roar', 2.6 + L, [
      ring(0.5, 9, 0.5),
      fall(0.9, 4, 0.18),
      ring(1.15, 9, 0.5),
      ring(1.8 + L, 9, 0.5),
    ]),
    throw: m('throw', 2.3, [say(0.2, 'time'), fan(0.95, 5, 1.15, 11)]),
    throw2: m('throw', 2.4 + L, [fan(0.95, 5, 1.15, 12), fan(1.5 + L, 6, 1.4, 12)]),
    throw3: m('throw', 2.4 + L, [fan(0.85, 5, 1.1, 13), fan(1.25, 6, 1.4, 13), fan(1.65 + L, 7, 1.7, 13)]),
    slam: m('slam', 2.5, [ring(1.12, 11, 0), fall(1.2, 5, 0.22)], [1.15, 2.4]),
    slam2: m('slam', 2.6, [ring(1.12, 12, 0), fall(1.2, 9, 0.16)], [1.15, 2.4]),
    slam3: m('slam', 2.6, [ring(1.12, 12, 0), fall(1.2, 7, 0.16), ring(1.75 + L, 9, 0.6)], [1.15, 2.4]),
    sweep: m('sweep', 2.9 + L, [hand(0.15, 1.1, 1.35), say(0.5, 'late')]),
    sweep2: m('sweep', 3 + L, [hand(0.15, 1, 1.15), say(0.4, 'late'), hand(1.3 + L, 0.85, 1.1)]),
    sweep3: m('sweep', 3 + L, [hand(0.1, 0.95, 1.05), hand(1 + L, 0.8, 1.05), fan(1.4, 5, 1.3, 11)]),
  }
  const all: Favourite[] = ['roar', 'throw', 'slam', 'sweep'],
    order = [favourite, ...all.filter((x) => x !== favourite)]
  return {
    hp: w.hp,
    comesBack: 0.3,
    rest: [0.75, 0.45, 0.3].map((r) => r * w.rest),
    moves,
    opening: order,
    phases: ['', '2', '3'].map((n) => [...order, favourite].map((x) => x + n)),
  }
}
/** The first fight is a real one. Each loss in a row makes the next try kinder (up to twice). */
export function ease(b: Boss, lost: number): Boss {
  const n = Math.min(2, lost),
    slow = [0.93, 0.84, 0.77][n],
    more = [1.35, 1.7, 2.1][n],
    few = [0.84, 0.72, 0.58][n]
  const cue = (c: Cue): Cue =>
    c.do === 'ring'
      ? { ...c, speed: c.speed * slow, gap: c.gap && c.gap * (1 + 0.12 * n) }
      : c.do === 'fan'
        ? { ...c, speed: c.speed * slow, n: Math.max(3, Math.round(c.n * few)) }
        : c.do === 'fall'
          ? { ...c, n: Math.max(2, Math.round(c.n * few)) }
          : c.do === 'hand'
            ? { ...c, time: c.time / slow }
            : c
  return {
    ...b,
    hp: Math.round(b.hp * [0.96, 0.9, 0.78][n]),
    rest: b.rest.map((r) => r * more),
    moves: Object.fromEntries(Object.entries(b.moves).map(([k, m]) => [k, { ...m, cues: m.cues.map(cue) }])),
  }
}
export const LEVELS = 3
/** The same boss, angrier: quicker attacks, more of them, less rest between. Level 1 is the boss as it came. */
export function angrier(b: Boss, level: number): Boss {
  const n = Math.max(0, Math.min(LEVELS, level) - 1)
  if (!n) return b
  const fast = [1, 1.12, 1.22][n],
    rest = [1, 0.7, 0.5][n],
    more = [0, 1, 2][n]
  const cue = (c: Cue): Cue =>
    c.do === 'ring'
      ? { ...c, speed: c.speed * fast, gap: c.gap && Math.max(0.42, c.gap * [1, 0.93, 0.87][n]) }
      : c.do === 'fan'
        ? { ...c, speed: c.speed * fast, n: c.n + more }
        : c.do === 'fall'
          ? { ...c, n: c.n + more }
          : c.do === 'hand'
            ? { ...c, warn: Math.max(0.7, c.warn / fast), time: c.time / fast }
            : c
  // From level 2 it no longer opens gently: the first stage already uses the second stage's attacks.
  return {
    ...b,
    hp: Math.round(b.hp * [1, 1.1, 1.2][n]),
    comesBack: b.comesBack + 0.1 * n,
    rest: b.rest.map((r) => r * rest),
    opening: b.phases[1].slice(0, 4),
    phases: [b.phases[1], n > 1 ? b.phases[2] : b.phases[1], b.phases[2]],
    moves: Object.fromEntries(Object.entries(b.moves).map(([k, m]) => [k, { ...m, cues: m.cues.map(cue) }])),
  }
}
/** These bosses came with the game. Every other one was made by a player and lives in Convex. */
export const READY = ['five-oclock', 'clock', 'potato', 'sponge', 'popcorn']
export async function loadBoss(slug: string): Promise<Loaded> {
  let card: Card, at: Loaded['at']
  const ours = READY.includes(slug)
  if (ours) {
    const r = await fetch(`/bosses/${slug}/boss.json`)
    if (!r.ok) throw new Error('no such boss')
    card = (await r.json()) as Card
    const own = card.films
    at = (f) =>
      own && f.endsWith('.mp4') && !f.startsWith('enter') && !own.includes(f.slice(0, -4))
        ? ''
        : `/bosses/${slug}/${f}`
  } else {
    const b = await new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL).query(api.bosses.get, { slug })
    if (!b?.card) throw new Error('not ready')
    card = b.card
    const files = b.files
    at = (f) => {
      const n = f.replace(/\.\w+$/, '')
      return files[f.endsWith('.mp3') && files['s-' + n] ? 's-' + n : n]
    }
  }
  return {
    slug,
    card,
    at,
    ours,
    boss:
      slug === 'clock'
        ? clock
        : { words: card.words, name: card.name, title: card.title, ...build(card.style, card.favourite) },
  }
}
