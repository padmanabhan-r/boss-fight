// The rules of a fight, with no drawing in them. Same seed and same moves in, same fight out.
export type Line = string
export type Cue = { at: number } & (
  | { do: 'ring'; speed: number; gap: number }
  | { do: 'fan'; n: number; spread: number; speed: number }
  | { do: 'fall'; n: number; every: number }
  | { do: 'hand'; warn: number; time: number }
  | { do: 'say'; line: Line }
)
export interface Move {
  film: string
  length: number
  cues: Cue[]
  open?: [number, number]
}
export interface Boss {
  words: string
  name: string
  title: string
  hp: number
  comesBack: number
  opening: string[]
  phases: string[][]
  rest: number[]
  moves: Record<string, Move>
}
export interface Keys {
  x: number
  z: number
  dash: boolean
  big: boolean
  jump?: boolean
}
export type Ev =
  | {
      k:
        | 'shoot'
        | 'jump'
        | 'thud'
        | 'over'
        | 'dash'
        | 'charge'
        | 'big'
        | 'down'
        | 'rise'
        | 'won'
        | 'lost'
        | 'heart'
    }
  | { k: 'ouch'; x: number; z: number }
  | { k: 'hit'; dmg: number; open: boolean; big: boolean; x: number; y: number }
  | { k: 'film'; film: string }
  | { k: 'say'; line: Line }
  | { k: 'ring' | 'fan' | 'hand' }
  | { k: 'fall' | 'land' | 'settle'; x: number; z: number }
  | { k: 'phase'; phase: number }

export const ARENA = { x: 9, near: 9, far: 0 }
export const FOOT = { x: 0, z: -4 }
/** How long a fallen thing lies on the table before it fades, in seconds. */
export const SETTLE = 0.85
const SPEED = 7.8,
  DASH = 17,
  DASH_FOR = 0.27,
  SAFE = 0.36,
  COOL = 0.62,
  FIRE = 0.15,
  JUMP = 8.6,
  FALL = 24,
  CLEAR = 0.4 // a jump lasts 0.7 s and is high enough for all but its first and last instant
export const HEARTS = 5,
  CHARGE = 3

export interface Ring {
  id: number
  t: number
  speed: number
  gap: number
  at: number
  over?: boolean
}
export interface Coin {
  id: number
  x: number
  z: number
  vx: number
  vz: number
  n: number
}
export interface Fall {
  id: number
  x: number
  z: number
  t: number
  land: number
  done: boolean
  /** It has lain on the table and is fading away. Nothing it does now can hurt. */
  gone?: boolean
}
export interface Hand {
  id: number
  t: number
  from: 1 | -1
  warn: number
  time: number
  over?: boolean
}
export interface Shot {
  id: number
  x: number
  y: number
  z: number
  big: boolean
  tx: number
  ty: number
}

export function fight(boss: Boss, seed: number) {
  let s = seed >>> 0,
    ids = 1
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const g = {
    t: 0,
    state: 'fight' as 'fight' | 'down' | 'won' | 'lost',
    since: 0,
    phase: 0,
    hp: boss.hp,
    max: boss.hp,
    back: false,
    hero: {
      x: 0,
      y: 0,
      vy: 0,
      z: 6.5,
      vx: 0,
      vz: 0,
      dx: 0,
      dz: -1,
      dash: 0,
      safe: 0,
      cool: 0,
      hp: HEARTS,
      charge: 0,
      fire: 0.6,
      dashId: 0,
      paid: 0,
      push: 0,
    },
    move: null as Move | null,
    name: '',
    mt: 0,
    cue: 0,
    wait: 1.1,
    stun: 0,
    bag: [] as string[],
    opening: [...boss.opening],
    rings: [] as Ring[],
    coins: [] as Coin[],
    falls: [] as Fall[],
    hands: [] as Hand[],
    shots: [] as Shot[],
    taken: 0,
    by: '' as '' | 'slam' | 'roar' | 'throws' | 'falls' | 'swings',
  }
  let ev: Ev[] = []
  const h = g.hero
  const open = () => g.stun > 0 || !!(g.move?.open && g.mt >= g.move.open[0] && g.mt <= g.move.open[1])

  // An attack touches the hero. Mid-dash it charges the big shot instead, once per dash.
  function touch(by: typeof g.by): boolean {
    if (h.dash > 0 || (h.safe > 0 && h.dashId > h.paid)) {
      if (h.dashId > h.paid && h.charge < CHARGE) {
        h.paid = h.dashId
        h.charge++
        ev.push({ k: 'charge' })
      }
      return false
    }
    if (h.safe > 0 || g.state !== 'fight') return false
    h.hp--
    g.taken++
    g.by = by
    h.push = 0.16
    h.dash = 0
    h.safe = 1.3
    h.paid = h.dashId
    ev.push({ k: 'ouch', x: h.x, z: h.z })
    if (h.hp <= 0) {
      g.state = 'lost'
      g.since = 0
      ev.push({ k: 'lost' })
    }
    return true
  }
  /** Rings and swings run along the table: in the air you are over them, and clearing one loads the big shot just as a dodge does. */
  function low(a: Ring | Hand, by: 'slam' | 'roar' | 'swings') {
    if (h.y > CLEAR && h.dash <= 0) {
      if (!a.over) {
        a.over = true
        ev.push({ k: 'over' })
        if (h.charge < CHARGE) {
          h.charge++
          ev.push({ k: 'charge' })
        }
      }
    } else if (!a.over) touch(by)
  }
  function clear() {
    g.rings = []
    g.coins = []
    g.falls = []
    g.hands = []
  }
  function next() {
    let n = g.opening.shift()
    if (!n) {
      if (!g.bag.length) {
        g.bag = [...boss.phases[g.phase]]
        for (let i = g.bag.length; i > 1;) {
          const j = Math.floor(rnd() * i--)
          ;[g.bag[i], g.bag[j]] = [g.bag[j], g.bag[i]]
        }
        if (g.bag[0] === g.name && g.bag.length > 1) g.bag.push(g.bag.shift()!)
      }
      n = g.bag.shift()!
    }
    g.name = n
    g.move = boss.moves[n]
    g.mt = 0
    g.cue = 0
    ev.push({ k: 'film', film: g.move.film })
  }
  function run(c: Cue) {
    if (c.do === 'ring') {
      g.rings.push({ id: ids++, t: 0, speed: c.speed, gap: c.gap, at: (rnd() - 0.5) * 1.5 })
      ev.push({ k: 'ring' })
    } else if (c.do === 'say') ev.push({ k: 'say', line: c.line })
    else if (c.do === 'hand') {
      g.hands.push({ id: ids++, t: 0, from: rnd() < 0.5 ? 1 : -1, warn: c.warn, time: c.time })
      ev.push({ k: 'hand' })
    } else if (c.do === 'fan') {
      const from = { x: FOOT.x, z: FOOT.z + 1.5 },
        a0 = Math.atan2(h.x - from.x, h.z - from.z)
      for (let i = 0; i < c.n; i++) {
        const a = a0 + (c.n > 1 ? (i / (c.n - 1) - 0.5) * c.spread : 0)
        g.coins.push({
          id: ids++,
          x: from.x,
          z: from.z,
          vx: Math.sin(a) * c.speed,
          vz: Math.cos(a) * c.speed,
          n: 1 + Math.floor(rnd() * 12),
        })
      }
      ev.push({ k: 'fan' })
    } else
      for (let i = 0; i < c.n; i++) {
        // The first lands where you are, the rest around you.
        const near = i % 3 === 0,
          x = near ? h.x + h.vx * 0.35 : (rnd() - 0.5) * 2 * ARENA.x,
          z = near ? h.z + h.vz * 0.35 : ARENA.far + 1 + rnd() * (ARENA.near - 1)
        g.falls.push({
          id: ids++,
          x: Math.max(-ARENA.x, Math.min(ARENA.x, x)),
          z: Math.max(ARENA.far, Math.min(ARENA.near, z)),
          t: -i * c.every,
          land: 1.05,
          done: false,
        })
      }
  }
  function hurt(dmg: number, big: boolean, x: number, y: number) {
    if (g.state !== 'fight') return
    const o = open()
    if (o && !big) dmg *= 2
    g.hp = Math.max(0, g.hp - dmg)
    ev.push({ k: 'hit', dmg, open: o, big, x, y })
    if (g.hp <= 0) {
      clear()
      g.move = null
      g.shots = []
      if (!g.back) {
        g.back = true
        g.state = 'down'
        g.since = 0
        ev.push({ k: 'down' })
      } else {
        g.state = 'won'
        g.since = 0
        ev.push({ k: 'won' })
      }
      return
    }
    if (g.phase === 0 && g.hp < g.max * 0.55) {
      g.phase = 1
      g.bag = []
      g.opening = []
      clear()
      ev.push({ k: 'phase', phase: 1 }, { k: 'heart' })
      h.hp = Math.min(HEARTS, h.hp + 1)
      big = true
    }
    if (big) {
      g.move = null
      g.stun = 1.7
      g.wait = 0.5
      ev.push({ k: 'film', film: 'hurt' })
    }
  }

  function step(dt: number, k: Keys): Ev[] {
    ev = []
    g.t += dt
    g.since += dt
    // hero
    h.dash = Math.max(0, h.dash - dt)
    h.safe = Math.max(0, h.safe - dt)
    h.cool = Math.max(0, h.cool - dt)
    let len = Math.hypot(k.x, k.z),
      kx = k.x,
      kz = k.z
    if (len > 1) {
      kx /= len
      kz /= len
      len = 1
    }
    if (g.state !== 'lost') {
      if (len > 0.15) {
        h.dx = kx / len
        h.dz = kz / len
      }
      // Standing still, a dodge goes into the attack and out the other side, not along with it.
      if (k.dash && h.cool <= 0) {
        h.dash = DASH_FOR
        h.cool = COOL
        h.safe = Math.max(h.safe, SAFE)
        h.dashId++
        if (len <= 0.15) {
          h.dx = 0
          h.dz = -1
        }
        ev.push({ k: 'dash' })
      }
      if (k.jump && h.y <= 0 && h.dash <= 0) {
        h.vy = JUMP
        h.y = 0.001
        ev.push({ k: 'jump' })
      }
      if (h.push > 0) {
        h.push -= dt
        const d = Math.hypot(h.x - FOOT.x, h.z - FOOT.z) || 1
        h.vx = ((h.x - FOOT.x) / d) * 11
        h.vz = ((h.z - FOOT.z) / d) * 11
      } else if (h.dash > 0) {
        h.vx = h.dx * DASH
        h.vz = h.dz * DASH
      } else {
        const f = 1 - Math.exp(-dt * 16)
        h.vx += (kx * SPEED - h.vx) * f
        h.vz += (kz * SPEED - h.vz) * f
      }
    } else {
      h.vx *= 0.9
      h.vz *= 0.9
    }
    if (h.y > 0) {
      h.vy -= FALL * dt
      h.y += h.vy * dt
      if (h.y <= 0) {
        h.y = h.vy = 0
        ev.push({ k: 'thud' })
      }
    }
    h.x = Math.max(-ARENA.x, Math.min(ARENA.x, h.x + h.vx * dt))
    h.z = Math.max(ARENA.far, Math.min(ARENA.near, h.z + h.vz * dt))

    // shooting: small sparks by themselves, the big one when it is loaded
    if (g.state === 'fight') {
      h.fire -= dt
      if (h.fire <= 0 && h.dash <= 0) {
        h.fire = FIRE
        g.shots.push({
          id: ids++,
          x: h.x + 0.35,
          y: h.y + 1.5,
          z: h.z - 0.5,
          big: false,
          tx: (rnd() - 0.5) * 3,
          ty: 4.9 + (rnd() - 0.5) * 3,
        })
        ev.push({ k: 'shoot' })
      }
      if (k.big && h.charge >= CHARGE) {
        h.charge = 0
        g.shots.push({ id: ids++, x: h.x, y: h.y + 1.6, z: h.z - 0.6, big: true, tx: 0, ty: 5.2 })
        ev.push({ k: 'big' })
      }
    }
    for (const b of g.shots) {
      const v = b.big ? 26 : 36,
        dx = b.tx - b.x,
        dy = b.ty - b.y,
        dz = FOOT.z - 0.4 - b.z,
        d = Math.hypot(dx, dy, dz) || 1,
        m = Math.min(d, v * dt)
      b.x += (dx / d) * m
      b.y += (dy / d) * m
      b.z += (dz / d) * m
      if (d - m < 0.05) {
        b.id = -b.id
        const near = h.z < 5
        hurt(b.big ? 85 : near ? 6 : 4, b.big, b.x, b.y)
        if (g.state !== 'fight') break
      }
    }
    g.shots = g.shots.filter((b) => b.id > 0)

    // boss
    if (g.state === 'fight') {
      if (g.stun > 0) g.stun -= dt
      else if (g.move) {
        g.mt += dt
        while (g.move && g.cue < g.move.cues.length && g.move.cues[g.cue].at <= g.mt)
          run(g.move.cues[g.cue++])
        if (g.mt >= g.move.length) {
          g.move = null
          g.wait = boss.rest[g.phase]
          ev.push({ k: 'film', film: 'idle' })
        }
      } else {
        g.wait -= dt
        if (g.wait <= 0) next()
      }
    } else if (g.state === 'down' && g.since > 6) {
      g.state = 'fight'
      g.phase = 2
      g.max = Math.round(boss.hp * boss.comesBack)
      g.hp = g.max
      g.bag = []
      g.opening = []
      g.stun = 0
      g.wait = 1.6
      h.hp = Math.min(HEARTS, h.hp + 1)
      ev.push({ k: 'rise' }, { k: 'heart' })
    }

    // attacks
    const ha = Math.atan2(h.x - FOOT.x, h.z - FOOT.z),
      hd = Math.hypot(h.x - FOOT.x, h.z - FOOT.z)
    for (const r of g.rings) {
      r.t += dt
      const off = Math.abs(ha - r.at)
      if (Math.abs(hd - r.t * r.speed) < 0.45 && off > r.gap / 2 - 0.35 / hd) low(r, r.gap ? 'roar' : 'slam')
    }
    g.rings = g.rings.filter((r) => r.t * r.speed < 24)
    for (const c of g.coins) {
      c.x += c.vx * dt
      c.z += c.vz * dt
      if (Math.hypot(c.x - h.x, c.z - h.z) < 0.95 && touch('throws')) c.id = -c.id
    }
    g.coins = g.coins.filter((c) => c.id > 0 && c.z < 17 && Math.abs(c.x) < 22)
    for (const f of g.falls) {
      const was = f.t
      f.t += dt
      if (was < 0 && f.t >= 0) ev.push({ k: 'fall', x: f.x, z: f.z })
      if (!f.done && f.t >= f.land) {
        f.done = true
        ev.push({ k: 'land', x: f.x, z: f.z })
        if (Math.hypot(f.x - h.x, f.z - h.z) < 1.5) touch('falls')
      }
      if (!f.gone && f.t >= f.land + SETTLE) {
        f.gone = true
        ev.push({ k: 'settle', x: f.x, z: f.z })
      }
    }
    g.falls = g.falls.filter((f) => f.t < f.land + SETTLE + 0.45)
    for (const a of g.hands) {
      a.t += dt
      if (a.t > a.warn) {
        const d = ha - handAt(a)
        if (Math.abs(d) < 1.2 && Math.abs(Math.sin(d)) * hd < 0.6) low(a, 'swings')
      }
    }
    g.hands = g.hands.filter((a) => a.t < a.warn + a.time + 0.15)
    return ev
  }
  return { g, step, open }
}
/** Where the sweeping clock hand points: 0 is straight at us, positive is to our right. */
export const handAt = (a: Hand) => {
  const p = Math.max(0, Math.min(1, (a.t - a.warn) / a.time))
  return a.from * 1.45 * (1 - 2 * (p * p * (3 - 2 * p)))
}
export type Fight = ReturnType<typeof fight>
