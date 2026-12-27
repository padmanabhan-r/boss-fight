import '@fontsource/londrina-solid/400.css'
import '@fontsource/londrina-solid/900.css'
import './style.css'
import * as T from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { Arena, type Props } from './arena'
import { Bits } from './bits'
import { ConvexClient } from 'convex/browser'
import { api } from '../convex/_generated/api'
import { angrier, ease, LEVELS, loadBoss } from './boss'
const server = new ConvexClient(import.meta.env.VITE_CONVEX_URL)
import { comeback } from './comeback'
import { BossFilm, whole } from './film'
import { Hero } from './hero'
import { LOOK } from './look'
import { CHARGE, fight, FOOT, HEARTS, type Ev, type Fight, type Keys } from './rules'
import { practice, PRACTICE, SPOTS, type Step } from './practice'
import { hush, level, loadSounds, play, say, silent, sleep, startMusic, stopMusic, wake } from './sound'

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E
const touch = matchMedia('(pointer:coarse)').matches,
  calm = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0.25 : 1
document.body.classList.toggle('touch', touch)

// the room
const gl = new T.WebGLRenderer({
  canvas: $<HTMLCanvasElement>('game'),
  antialias: false,
  powerPreference: 'high-performance',
})
gl.toneMapping = T.NeutralToneMapping
gl.toneMappingExposure = 1.15
gl.shadowMap.enabled = true
gl.shadowMap.type = T.PCFShadowMap
let ratio = Math.min(devicePixelRatio, 2)
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(46, 1, 0.1, 120)
const slug =
  (new URLSearchParams(location.search).get('boss') ?? '').match(/^[a-z0-9-]{1,40}$/)?.[0] ?? 'clock'
const { boss, card, at, ours } = await loadBoss(slug).catch(() => {
  location.replace('/')
  return new Promise<never>(() => {})
})
$('start').hidden = false
document.body.style.setProperty('--pic', `url(${at('start.jpg')})`)
const tl = new T.TextureLoader()
/** One dropped picture must not stop a fight, so each gets three tries. */
const picture = async (u: string) => {
  for (let i = 1; i < 3; i++)
    try {
      return await tl.loadAsync(u)
    } catch {
      await new Promise((r) => setTimeout(r, 600 * i))
    }
  return tl.loadAsync(u)
}
const [floor, back, ...own] = await Promise.all(
  [
    '/floor.webp',
    '/back.jpg',
    ...(card.shapes ? ['throws', 'falls', 'swings'].map((n) => at(n + '.webp')) : []),
  ].map(picture),
)
const props: Props | null = card.shapes
  ? { throws: own[0], falls: own[1], swings: own[2], shapes: card.shapes }
  : null
const arena = new Arena(scene, { floor, back }, card.glow, props),
  film = new BossFilm(),
  hero = new Hero(),
  glow = new Bits(scene, 700, true),
  bits = new Bits(scene, 500, false)
if (touch) arena.sun.shadow.mapSize.set(1024, 1024)
film.home = FOOT.x
film.mesh.position.set(FOOT.x, 0, FOOT.z)
film.cast.position.set(FOOT.x, 0, FOOT.z)
scene.add(film.cast, film.mirror, film.mesh, hero.g)
const comp = new EffectComposer(
    gl,
    new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: touch ? 2 : 4 }),
  ),
  bloom = new UnrealBloomPass(new T.Vector2(2, 2), 0.34, 0.35, 1)
comp.addPass(new RenderPass(scene, cam))
comp.addPass(bloom)
comp.addPass(new OutputPass())
// One grade over the whole picture, so the painted room, the table and the filmed boss look shot on the same night:
// shadows a touch bluer, light a touch warmer, the corners a little darker.
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader:
    'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;varying vec2 u;
void main(){vec4 t=texture2D(tDiffuse,u);vec3 c=t.rgb;float l=dot(c,vec3(.2126,.7152,.0722));
c+=vec3(-.01,.004,.035)*(1.-smoothstep(.0,.45,l))+vec3(.035,.012,-.02)*smoothstep(.4,1.,l);
c=mix(vec3(l),c,1.05);
c*=1.-.3*smoothstep(.45,1.,length(u-.5)*1.41);
c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
gl_FragColor=vec4(c,t.a);}`,
})
comp.addPass(grade)
/** Turns each finishing touch on or off to match LOOK. */
function applyLook() {
  grade.enabled = LOOK.grade
  glow.heat.value = LOOK.heat ? 1 : 0
  film.shine.value = LOOK.mirror ? 1 : 0
  film.mirror.visible = LOOK.mirror
}
applyLook()
if (location.hash === '#test')
  Object.assign(window, {
    // the same moment drawn with and without a touch, for before-and-after pictures
    __grab: (o: Partial<typeof LOOK>) => {
      Object.assign(LOOK, o)
      applyLook()
      comp.render(0)
      return gl.domElement.toDataURL('image/png')
    },
    __look: LOOK,
  })
let wide = 0,
  tallScreen = false
function size() {
  const w = innerWidth,
    h = innerHeight
  gl.setPixelRatio(ratio)
  gl.setSize(w, h, false)
  comp.setPixelRatio(ratio)
  comp.setSize(w, h)
  tallScreen = w / h < 0.9
  wide = Math.min(1, Math.max(0, w / h - 1.85) * 3)
  cam.aspect = w / h
  cam.fov = tallScreen ? 66 : w / h < 1.4 ? 54 : 46
  cam.updateProjectionMatrix()
  for (const b of [glow, bits])
    (b.p.material as T.ShaderMaterial).uniforms.h.value =
      (h * ratio) / (2 * Math.tan((cam.fov * Math.PI) / 360))
}
addEventListener('resize', size)
addEventListener('orientationchange', () => setTimeout(size, 350))
size()

// your hands
const down = new Set<string>(),
  keys: Keys = { x: 0, z: 0, dash: false, big: false, jump: false }
let jumpAsk = 0,
  dashAsk = 0,
  bigAsk = 0
const MOVE: Record<string, [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}
addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
    rest(!resting)
    return
  }
  if (resting) return // the keys belong to the pause page
  if (e.code in MOVE || e.code === 'Space') {
    if (mode === 'fight') e.preventDefault()
  }
  down.add(e.code)
  if (e.repeat) return
  if (e.code === 'Space') jumpAsk = 0.16
  const dodge = e.code === 'KeyQ' || e.code.startsWith('Shift')
  if (dodge) dashAsk = 0.14
  if (e.code === 'KeyE' || e.code === 'Enter') bigAsk = 0.3
  if (e.code === 'KeyR' && mode === 'end') again()
  if (mode === 'fight') tooSoon(dodge, e.code === 'KeyE' || e.code === 'Enter')
})
addEventListener('keyup', (e) => down.delete(e.code))
addEventListener('blur', () => down.clear())
$('game').addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') bigAsk = 0.3
})
const stick = { id: -1, x0: 0, y0: 0, x: 0, z: 0 },
  knob = $('stick')
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' || mode !== 'fight' || resting) return
  if (e.clientX > innerWidth * 0.6) {
    dashAsk = 0.14
    return
  }
  if (stick.id >= 0) return
  stick.id = e.pointerId
  stick.x0 = e.clientX
  stick.y0 = e.clientY
  knob.style.cssText = `left:${e.clientX - 54}px;top:${e.clientY - 54}px;bottom:auto;opacity:1`
})
addEventListener('pointermove', (e) => {
  if (e.pointerId !== stick.id) return
  const dx = e.clientX - stick.x0,
    dy = e.clientY - stick.y0,
    d = Math.hypot(dx, dy),
    m = Math.min(1, 52 / (d || 1)),
    q = Math.min(1, d / 52),
    k = q < 0.15 ? 0 : (0.16 + 0.84 * Math.pow((q - 0.15) / 0.85, 1.3)) / (d || 1)
  stick.x = dx * k
  stick.z = dy * k
  ;(knob.firstElementChild as HTMLElement).style.transform = `translate(${dx * m}px,${dy * m}px)`
})
for (const n of ['pointerup', 'pointercancel'])
  addEventListener(n, (e) => {
    if ((e as PointerEvent).pointerId !== stick.id) return
    stick.id = -1
    stick.x = stick.z = 0
    ;(knob.firstElementChild as HTMLElement).style.transform = ''
    knob.style.opacity = '.6'
  })
$('bjump').addEventListener('pointerdown', (e) => {
  e.stopPropagation()
  jumpAsk = 0.16
})
$('bdash').addEventListener('pointerdown', (e) => {
  e.stopPropagation()
  dashAsk = 0.14
  tooSoon(true, false)
})
$('bbig').addEventListener('pointerdown', (e) => {
  e.stopPropagation()
  bigAsk = 0.3
  tooSoon(false, true)
})

/** A press that cannot do anything yet still gets an answer. */
function tooSoon(dodge: boolean, big: boolean) {
  const h = f.g.hero
  if (f.g.state !== 'fight' || !((dodge && h.cool > 0.14) || (big && h.charge < CHARGE))) return
  play('ding', 0.22, 0.55, 0.15)
  if (big) {
    const el = $(touch ? 'bbig' : 'load')
    el.classList.remove('no')
    void el.offsetWidth
    el.classList.add('no')
  }
}
// what the screen says
$('bname').textContent = boss.name
$('cname').textContent = boss.name
$('ctitle').textContent = boss.title
$('tname').textContent = boss.name
$('twords').textContent = boss.words
$<HTMLImageElement>('tpic').src = at('poster.jpg') || at('start.jpg')
$('hearts').innerHTML = '<i></i>'.repeat(HEARTS)
const hearts = [...$('hearts').children],
  pips = [...$('load').querySelectorAll('span')]
let hintFor = 0,
  taught = { ring: false, charge: false, big: false },
  first = true
function hint(s: string, secs: number) {
  if (lesson) return
  $('hint').textContent = s
  $('hint').classList.add('on')
  hintFor = secs
}
function show() {
  const h = f.g.hero
  hearts.forEach((e, i) => e.classList.toggle('off', i >= h.hp))
  pips.forEach((e, i) => e.classList.toggle('on', i < h.charge))
  const k = f.g.hp / f.g.max
  $('hp').style.transform = $('ghost').style.transform = `scaleX(${k})`
  const full = h.charge >= CHARGE
  $('load').classList.toggle('full', full)
  $('loadword').textContent = full ? 'Press E' : 'Big shot'
  $('bbig').classList.toggle('on', full)
  $('bbig').dataset.n = String(Math.min(CHARGE, h.charge))
}

// a rest in the middle of a fight
let resting = false,
  soon: { wait: number; go: () => void }[] = []
/** Do this later in the fight. A pause holds it back, and a new fight forgets it. */
const later = (wait: number, go: () => void) => soon.push({ wait, go })
function rest(on: boolean) {
  if (on === resting || (on && (mode !== 'fight' || lesson || !['fight', 'down'].includes(f.g.state)))) return
  resting = on
  film.hold(on)
  sleep(on || document.hidden)
  down.clear()
  jumpAsk = dashAsk = bigAsk = 0
  $('paused').hidden = !on
  $('rest').hidden = on
  $('pad').hidden = on || !touch
  if (!on) return
  $('ptext').textContent = `${boss.name} can wait. It isn't happy about it.`
  $('quiet').textContent = silent() ? 'Turn sound on' : 'Turn sound off'
  $('on').focus({ preventScroll: true })
}
$('rest').onclick = () => rest(true)
$('rest').onpointerdown = (e) => e.stopPropagation()
$('on').onclick = () => rest(false)
$('over').onclick = (e) => {
  e.preventDefault()
  rest(false)
  begin()
}
$('quiet').onclick = (e) => {
  e.preventDefault()
  hush(!silent())
  $('quiet').textContent = silent() ? 'Turn sound on' : 'Turn sound off'
}

// making it felt
let f: Fight = fight(boss, 1),
  mode: 'start' | 'enter' | 'fight' | 'end' = 'start',
  trauma = 0,
  stop = 0,
  slow = 1,
  acc = 0,
  t = 0,
  zoom = 0,
  red = 0,
  dark = 0,
  near = 0,
  rose = false,
  runs = 0,
  losses = 0,
  lv = Math.min(LEVELS, Math.max(1, Number(localStorage.getItem('level:' + slug)) || 1)),
  beat = false
const C = (r: number, g: number, b: number) => new T.Color(r, g, b),
  SPARK = C(3, 1.5, 0.4),
  GOLD = C(2.6, 1.7, 0.6),
  WHITE = C(0.95, 0.93, 0.88),
  WOOD = C(0.2, 0.1, 0.05),
  DUST = C(0.3, 0.22, 0.16),
  BRASS = C(0.6, 0.38, 0.12)
const shake = (n: number) => {
  trauma = Math.min(1, trauma + n)
}
function feel(e: Ev) {
  const h = f.g.hero
  switch (e.k) {
    case 'film':
      film.play(e.film)
      break
    case 'say':
      say(e.line)
      break
    case 'shoot':
      play('shoot', 0.13, 0.9 + Math.random() * 0.3, 0.05)
      hero.kick = 0.5
      break
    case 'jump':
      play('dash', 0.4, 1.5)
      bits.burst(5, h.x, 0.1, h.z, 2.4, 0.3, 0.5, DUST, { fall: 1, drag: 4, feather: 1 })
      break
    case 'thud':
      play('land', 0.16, 1.7, 0.05)
      bits.burst(7, h.x, 0.1, h.z, 3, 0.4, 0.5, DUST, { fall: 1, drag: 4, feather: 1 })
      break
    case 'dash':
      play('dash', 0.55, 1.1)
      bits.burst(4, h.x, 0.6, h.z, 2, 0.3, 0.9, WHITE, { fall: 2, drag: 3, feather: 1 })
      break
    case 'charge':
      play('ding', 0.7, 1.5 + h.charge * 0.25)
      stop = Math.max(stop, 0.06)
      glow.burst(26, h.x, 1, h.z, 7, 0.45, 0.5, GOLD, { fall: 0, drag: 5 })
      zoom = 0.35
      if (first && !taught.charge) {
        taught.charge = true
        hint('Yes! Get past 3 attacks to load your big shot', 3.4)
      }
      if (h.charge >= CHARGE && !taught.big) hint(touch ? 'Loaded. Hit Big shot!' : 'Loaded. Press E!', 5)
      show()
      break
    case 'big':
      taught.big = true
      hintFor = Math.min(hintFor, 0.1)
      play('throw', 0.9, 1.3)
      play('shoot', 1, 0.45)
      shake(0.35)
      hero.kick = 2
      show()
      break
    case 'hit':
      if (e.big) {
        stop = 0.13
        shake(0.85)
        zoom = 1
        film.flash = 1
        film.punch = 0.17
        play('slam', 0.9, 1.25)
        play('roar', 0.55, 0.8)
        say('face')
        glow.burst(90, e.x, e.y, FOOT.z + 0.6, 19, 0.75, 0.9, SPARK, { drag: 2.2, fall: 10, hot: 1 })
        bits.burst(26, e.x, e.y, FOOT.z + 0.6, 13, 0.4, 1.8, BRASS, { up: 3 })
      } else {
        film.flash = Math.max(film.flash, e.open ? 0.22 : 0.14)
        film.punch = Math.max(film.punch, 0.012)
        play('hit', e.open ? 0.3 : 0.14, (e.open ? 1.25 : 0.95) + Math.random() * 0.2, 0.07)
        glow.burst(e.open ? 6 : 3, e.x, e.y, FOOT.z + 0.4, e.open ? 9 : 6, 0.34, 0.35, SPARK, {
          drag: 3,
          hot: 1,
        })
      }
      show()
      break
    case 'ouch':
      stop = 0.1
      shake(0.7)
      red = 1
      play('ouch', 1)
      bits.burst(34, e.x, 1, e.z, 6, 0.42, 2.6, WHITE, { fall: 1.6, drag: 2.4, up: 2, feather: 1 })
      if (Math.random() < 0.4 && f.g.state === 'fight' && !lesson) say('slow')
      show()
      break
    case 'ring':
      if (lesson) {
        play('wind', 0.45)
        break
      }
      if (f.g.name.startsWith('slam')) {
        play('slam', 1, 1, 0.2)
        shake(0.7)
        for (const s of [-1, 1]) {
          bits.burst(22, s * 5.2, 0.3, FOOT.z + 1, 9, 0.38, 1.4, WOOD, { up: 5 })
          bits.burst(12, s * 5.2, 0.4, FOOT.z + 1, 8, 1.7, 1, DUST, { fall: -0.6, drag: 3, feather: 2 })
        }
      } else {
        play('roar', 0.75, 1, 0.3)
        shake(0.35)
      }
      if (first && !taught.ring) {
        taught.ring = true
        hint(touch ? 'Jump over it, or Dodge through it' : 'Space: jump over it. Q: dodge through it.', 3.2)
      }
      break
    case 'fan':
      play('throw', 0.8)
      break
    case 'hand':
      play('wind', 0.6)
      {
        const a = f.g.hands.at(-1)!
        later(a.warn, () => {
          play('swing', 0.95)
          shake(0.25)
        })
      }
      break
    case 'land':
      play('land', 0.42, 0.85 + Math.random() * 0.4, 0.05)
      shake(0.16)
      bits.burst(9, e.x, 0.2, e.z, 6, 0.26, 0.9, WOOD, { up: 3 })
      glow.burst(7, e.x, 0.3, e.z, 7, 0.3, 0.4, SPARK, { hot: 1 })
      break
    case 'settle':
      // a little dust as it goes
      if (LOOK.settle) bits.burst(6, e.x, 0.15, e.z, 1.6, 0.34, 0.7, DUST, { fall: 1, drag: 4, feather: 1 })
      break
    case 'phase':
      say('face')
      stop = 0.16
      shake(1)
      film.flash = 1
      film.punch = 0.2
      play('roar', 0.8, 0.7)
      play('burst', 0.6, 1.2)
      glow.burst(110, 0, 6, FOOT.z + 0.6, 18, 0.7, 1.1, SPARK, { drag: 2, hot: 1 })
      startMusic(1.05)
      break
    case 'heart':
      show()
      break
    case 'down':
      film.play('die')
      film.flash = 1
      slow = 0.3
      stop = 0.2
      shake(1)
      zoom = 1
      stopMusic(0.3)
      play('burst', 1)
      play('slam', 1, 0.8)
      glow.burst(160, 0, 6, FOOT.z + 0.6, 21, 0.85, 1.4, SPARK, { drag: 1.8, hot: 1 })
      bits.burst(60, 0, 6, FOOT.z + 0.6, 14, 0.45, 2.4, BRASS, { up: 5 })
      rose = false
      show()
      later(1.1, () => $('boss').classList.add('away'))
      later(1.9, () => play('wind', 0.7, 0.5))
      break
    case 'rise':
      film.u.rage.value = 1
      film.flash = 1
      film.punch = 0.2
      stop = 0.12
      zoom = 1
      startMusic(1.12)
      shake(1)
      play('roar', 1, 1.15)
      play('slam', 1, 0.75)
      glow.burst(150, 0, 5, FOOT.z + 0.6, 20, 0.8, 1.2, SPARK, { drag: 1.9, hot: 1 })
      bits.burst(40, 0, 0.4, FOOT.z + 1.2, 12, 0.5, 1.6, DUST, { up: 3 })
      $('back').hidden = false
      later(1.3, () => ($('back').hidden = true))
      $('hp').style.transform = $('ghost').style.transform = 'scaleX(0)'
      $('bar').classList.add('fills')
      $('boss').classList.remove('away')
      later(0.15, show)
      later(1.3, () => $('bar').classList.remove('fills'))
      break
    case 'won':
      $('rest').hidden = true
      film.play('die')
      film.flash = 1
      slow = 0.25
      stop = 0.25
      shake(1)
      zoom = 1
      stopMusic(0.2)
      play('burst', 1)
      play('roar', 0.7, 0.6)
      glow.burst(220, 0, 6, FOOT.z + 0.6, 24, 0.95, 1.8, GOLD, { drag: 1.6 })
      bits.burst(80, 0, 6, FOOT.z + 0.6, 16, 0.5, 3, BRASS, { up: 6 })
      setTimeout(() => say('fine'), 2300)
      setTimeout(() => finish(true), 5600)
      show()
      break
    case 'lost':
      $('rest').hidden = true
      slow = 0.35
      stopMusic(1)
      film.play('ring')
      setTimeout(() => {
        say('every')
        play('roar', 0.4)
      }, 500)
      setTimeout(() => finish(false), 800)
      show()
      break
  }
}
/** "a heavy brass desk stapler, face down" is "The desk stapler" once it has hit you. */
const thing = (s: string) =>
    'The ' +
    s
      .split(/,| with | sweeping | like | that | it /)[0]!
      .trim()
      .split(' ')
      .slice(-2)
      .join(' '),
  GOT = {
    slam: 'Its slam',
    roar: 'Its roar',
    throws: thing(card.throws ?? 'a flying number'),
    falls: thing(card.falls ?? 'a falling cog'),
    swings: thing(card.swings ?? 'the minute hand'),
  }
function finish(won: boolean) {
  if (!ours) void server.mutation(api.bosses.fought, { slug, won }).catch(() => {})
  if (mode !== 'fight') return
  mode = 'end'
  losses = won ? 0 : losses + 1
  beat = won
  $('hud').hidden = $('pad').hidden = $('rest').hidden = true
  $('end').hidden = false
  const n = f.g.taken,
    s = Math.round(f.g.t - f.g.since) // the clock stops at the last blow, not after the collapse
  $('end').classList.toggle('won', won)
  $('trophy').hidden = !won
  if (won) {
    $('ttime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
    $('thits').textContent = n ? `${n}` : 'None'
    $('tlevel').textContent = String(lv)
  }
  $('etitle').textContent = won ? card.won : card.lost
  $('etext').textContent = won
    ? `${n ? '' : 'It never touched you. '}${lv < LEVELS ? `Level\u00a0${lv + 1} is faster and angrier.` : `That was level ${LEVELS}, the last one.`}`
    : `${GOT[f.g.by || 'roar']} got you. ${boss.name} ${f.g.back ? 'had already been beaten once. So close.' : `had ${Math.ceil((f.g.hp / f.g.max) * 100)}% left.`}${losses < 3 ? ' It will be a little slower next time.' : ''}`
  $('again').textContent = won && lv < LEVELS ? `Fight level ${lv + 1}` : 'Fight again'
  if (won && lv < LEVELS) localStorage.setItem('level:' + slug, String(lv + 1))
  setTimeout(() => {
    if (mode === 'end') $('again').focus({ preventScroll: true })
  }, 1200) // a jump pressed as the fight ends must not skip this page
}
// how to play: the moves on one page, then each one tried for real, and only then the fight
let lesson: ReturnType<typeof practice> | null = null,
  told = '',
  ending = 0
const mark = new T.Mesh(
  new T.RingGeometry(0.95, 1.25, 48).rotateX(-Math.PI / 2),
  new T.MeshBasicMaterial({ color: C(2.4, 1.5, 0.5), transparent: true, depthWrite: false }),
)
mark.visible = false
mark.position.y = 0.04
scene.add(mark)
const cap = (...k: string[]) => k.map((x) => `<kbd>${x}</kbd>`).join('')
const TELL: Record<Step, [string, string]> = touch
  ? {
      move: ['', 'Drag on the left to walk to the light. Your match fires on its own.'],
      jump: ['', 'Tap Jump to hop over the ring.'],
      dodge: ['', 'Tap Dodge to dash right through the ring.'],
      big: ['', 'Every 3 attacks you get past load your big shot. Tap it!'],
      done: ['', 'You have got it!'],
    }
  : {
      move: [cap('W', 'A', 'S', 'D') + ' or arrows', 'Walk to the light. Your match fires on its own.'],
      jump: [cap('Space'), 'Jump over the ring.'],
      dodge: [cap('Q'), 'Dodge right through the ring.'],
      big: [cap('E') + ' or click', 'Every 3 attacks you get past load your big shot. Fire it!'],
      done: ['', 'You have got it!'],
    }
const ORDER: Step[] = ['move', 'jump', 'dodge', 'big']
$('moves').innerHTML = (
  [
    ['Move', cap('W', 'A', 'S', 'D'), 'Drag on the left', 'Your match fires on its own.'],
    ['Jump', cap('Space'), 'Jump', 'Over the glowing rings.'],
    ['Dodge', cap('Q'), 'Dodge', 'Dash through anything.'],
    ['Big shot', cap('E'), 'Big shot', 'Get past 3 attacks to load it.'],
  ] as const
)
  .map(
    ([name, keys, tap, why]) =>
      `<li><b>${name}</b><span>${touch ? `<kbd>${tap}</kbd>` : keys}</span><i>${why}</i></li>`,
  )
  .join('')
$('goal').textContent =
  `Empty its bar before it takes your ${HEARTS} hearts. Beat it once and it gets back up, so stay sharp.`
function howTo() {
  $('start').hidden = true
  $('how').hidden = false
  $('try').focus({ preventScroll: true })
}
$('try').onclick = () => warmUp()
$('straight').onclick = (e) => {
  e.preventDefault()
  localStorage.setItem('practised', '1')
  $('how').hidden = true
  enter()
}
function warmUp() {
  wake()
  film.unlock()
  const v = $<HTMLVideoElement>('enter')
  v.muted = true
  void v
    .play()
    .then(() => {
      if (lesson) {
        v.pause()
        v.currentTime = 0
      }
    })
    .catch(() => {}) // a phone lets it play later only if it has played inside a tap
  $('start').hidden = $('how').hidden = true
  $('hud').hidden = false
  $('pad').hidden = !touch
  $('lesson').hidden = false
  $('skip').hidden = false
  $('skip').textContent = 'Skip practice'
  $('skip').onclick = () => warmed(false)
  document.body.classList.add('warming')
  lesson = practice()
  told = ''
  ending = 0
  f = fight(PRACTICE, 1)
  mode = 'fight'
  slow = 1
  stop = 0
  acc = 0
  film.u.rage.value = 0
  film.whole()
  film.play('idle')
  show()
  down.clear()
  if (location.hash === '#test')
    Object.assign(window, {
      __f: f,
      __keys: keys,
      __lesson: lesson,
      __ask: {
        dash: () => {
          dashAsk = 0.14
        },
        big: () => {
          bigAsk = 0.3
        },
      },
    })
}
function warmed(all: boolean) {
  lesson = null
  mark.visible = false
  document.body.classList.remove('warming')
  document.body.dataset.step = ''
  $('lesson').hidden = $('hud').hidden = $('pad').hidden = true
  $('skip').textContent = 'Skip'
  localStorage.setItem('practised', '1')
  runs = 1 // no need to say it all again in the fight
  if (!all) {
    enter()
    return
  }
  mode = 'start'
  $('skip').hidden = true
  $('set').hidden = false
  $('real').focus({ preventScroll: true })
}
function teach(real: number) {
  const p = lesson!.p,
    n = f.g.hero.charge
  document.body.dataset.step = p.step
  const words =
    p.missed && (p.step === 'jump' || p.step === 'dodge')
      ? p.step === 'jump'
        ? 'Almost. Jump just before the ring reaches you.'
        : 'Almost. Dodge just as the ring touches you.'
      : p.step === 'dodge' && n > 1
        ? `Yes! ${CHARGE - n} more.`
        : TELL[p.step][1]
  $('lstep').textContent =
    p.step === 'done' ? 'Practice done' : `Practice ${ORDER.indexOf(p.step) + 1} of ${ORDER.length}`
  if (told !== p.step + words) {
    if (told && !p.missed) play('ding', 0.6, 1.3)
    told = p.step + words
    $('lkeys').innerHTML = TELL[p.step][0]
    $('ltext').textContent = words
  }
  mark.visible = p.step === 'move'
  if (mark.visible) {
    const s = SPOTS[p.spot]
    mark.position.x = s.x
    mark.position.z = s.z
    mark.scale.setScalar(1 + Math.sin(t * 5) * 0.1)
    glow.add(
      s.x + (Math.random() - 0.5) * 1.8,
      0.1,
      s.z + (Math.random() - 0.5) * 1.8,
      0,
      2.2,
      0,
      0.16,
      0.7,
      GOLD,
      0,
      1,
    )
  }
  $('lesson').classList.toggle('now', p.near)
  if (p.near && n < 2) slow = Math.min(slow, 0.4) // the first rings wait for you a little
  if (p.step === 'done' && (ending += real) > 1.4) warmed(true)
}
function begin() {
  $('start').hidden = $('end').hidden = $('card').hidden = $('enter').hidden = $('skip').hidden = true
  $<HTMLVideoElement>('enter').pause()
  $('hud').hidden = $('rest').hidden = false
  $('pad').hidden = !touch
  soon = []
  f = fight(ease(angrier(boss, lv), losses), (Math.random() * 1e9) | 0)
  mode = 'fight'
  slow = 1
  stop = 0
  acc = 0
  rose = false
  first = runs++ === 0
  film.u.rage.value = [0, 0.6, 1][lv - 1] ?? 1
  $('lv').textContent = `Level ${lv}`
  film.whole()
  film.play('idle')
  $('back').hidden = true
  $('boss').classList.remove('away')
  $('bar').classList.remove('fills')
  startMusic(1)
  show()
  down.clear()
  if (first)
    hint(
      touch
        ? 'Drag the left side to move. Your match fires on its own.'
        : 'WASD or arrows to move. Your match fires on its own.',
      2.6,
    )
  if (location.hash === '#test')
    Object.assign(window, {
      __f: f,
      __film: film,
      __keys: keys,
      __ask: {
        jump: () => {
          jumpAsk = 0.16
        },
        dash: () => {
          dashAsk = 0.14
        },
        big: () => {
          bigAsk = 0.3
        },
      },
      __fps: fps,
      __level: level,
    })
}
/** After a win the next level begins; after a loss, the same one. */
function again() {
  const up = beat && lv < LEVELS
  if (up) lv++
  beat = false
  begin()
  if (up) {
    hint(`Level ${lv}. It is angrier now.`, 2.8)
    play('roar', 0.8, 0.85)
    shake(0.5)
  }
}
function enter() {
  const v = $<HTMLVideoElement>('enter')
  mode = 'enter'
  $('start').hidden = true
  v.hidden = false
  $('skip').hidden = false
  let gone = false,
    roared = false
  const go = () => {
    if (gone) return
    gone = true
    film.flash = 0.8
    shake(0.6)
    begin()
  }
  $('skip').onclick = go
  v.ontimeupdate = () => {
    if (!gone && (!next || v.src === next) && v.currentTime > (v.duration || 8) - 2.1 && $('card').hidden) {
      $('card').hidden = false
      say('rise')
    }
    if (card.quiet && !roared && v.currentTime > (card.shakes ? 0.7 : 1.9)) {
      roared = true
      play('burst', 0.7)
      play('roar', 1, 0.9)
    }
  }
  v.onended = () => {
    if (next && v.src !== next && !gone) {
      v.src = next
      v.play().catch(go)
    } else setTimeout(go, 700)
  }
  v.onerror = go
  v.muted = !!card.quiet || silent()
  wake()
  film.unlock()
  if (!card.shakes) {
    v.play().catch(go)
    return
  }
  // The little thing trembles, harder and harder, then bursts open into the film.
  void v
    .play()
    .then(() => {
      v.pause()
      v.currentTime = 0
    })
    .catch(() => {})
  v.hidden = true
  $('start').hidden = false
  $('start').classList.add('shakes')
  play('wind', 0.8, 0.6)
  setTimeout(() => {
    $('start').classList.remove('shakes')
    $('start').hidden = true
    if (gone) return
    $('boom').hidden = false
    play('slam', 1)
    setTimeout(() => {
      $('boom').hidden = true
    }, 700)
    v.hidden = false
    v.play().catch(go)
  }, 1700)
}
let next = '' // the second shot of an entrance, if it has one
$('go').onclick = () => {
  if (localStorage.getItem('practised')) enter()
  else howTo()
}
$('real').onclick = () => {
  $('set').hidden = true
  enter()
}
$('fightname').textContent = boss.name
$('warm').onclick = (e) => {
  e.preventDefault()
  if (!go.disabled) howTo()
}
$('again').onclick = again
$('first').onclick = (e) => {
  e.preventDefault()
  lv = 1
  localStorage.removeItem('level:' + slug)
  $('first').hidden = true
  if (!go.disabled) go.textContent = 'Fight it'
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) rest(true) // nobody should lose to another tab
  sleep(document.hidden || resting)
  acc = 0
})

// every picture
/** `#fps` on the address shows how fast it runs, for testing on a phone. */
const speed = location.hash.includes('fps')
  ? document.body.appendChild(document.createElement('output'))
  : null
if (speed)
  speed.style.cssText =
    'position:fixed;left:8px;bottom:8px;z-index:99;font:12px system-ui;color:#fff;background:#000a;padding:4px 8px;border-radius:6px;pointer-events:none'
const look = new T.Vector3(),
  fps = { n: 0, slow: 0, worst: 0 }
let before = performance.now(),
  avg = 16,
  checked = 0,
  soft = 0, // how slow it was before the picture was last made softer
  settled = false
function frame(now: number) {
  requestAnimationFrame(frame)
  const real = Math.min(0.05, (now - before) / 1000),
    ms = now - before
  before = now
  if (resting) {
    comp.render(0)
    return
  }
  t += real
  if (mode === 'fight' && ms < 250) {
    // a longer gap is somebody looking at another tab
    fps.n++
    if (ms > 25) fps.slow++
    fps.worst = Math.max(fps.worst, ms)
    avg += (ms - avg) * 0.03
    checked += real
    if (checked > 3) {
      checked = 0
      if (speed)
        speed.textContent = `${Math.round(1000 / avg)} fps · ${ratio.toFixed(2)}x · touches ${LOOK.grade ? 'on' : 'off'}`
      // Softer only while it helps: a phone that saves power runs at half speed whatever we draw.
      if (soft && avg > soft * 0.93) {
        ratio /= 0.82
        settled = true
        size()
      }
      soft = 0
      if (avg > 21 && !settled && ratio > 0.8) {
        if (LOOK.grade || LOOK.mirror) {
          // the finishing touches go first, before the picture gets softer
          LOOK.grade = LOOK.mirror = false
          applyLook()
          avg = 16
        } else {
          soft = avg
          avg = 16
          ratio *= 0.82
          size()
        }
      }
    }
  }
  if (mode === 'fight' || mode === 'end') {
    jumpAsk -= real
    dashAsk -= real
    bigAsk -= real
    let x = stick.x,
      z = stick.z
    for (const k of down) {
      const m = MOVE[k]
      if (m) {
        if (m[0]) x = m[0]
        if (m[1]) z = m[1]
      }
    } // the newest key wins
    if (location.hash !== '#test' || x || z) {
      keys.x = x
      keys.z = z
    }
    if (stop > 0) stop -= real
    else acc += real * slow
    slow += (1 - slow) * (1 - Math.exp(-real * 1.1))
    let n = 0
    while (acc >= 1 / 120 && n++ < 8) {
      acc -= 1 / 120
      keys.jump = jumpAsk > 0
      keys.dash = dashAsk > 0
      keys.big = bigAsk > 0
      const ev = f.step(1 / 120, keys)
      lesson?.watch(f, ev)
      for (const e of ev) {
        if (e.k === 'jump') jumpAsk = 0
        if (e.k === 'dash') dashAsk = 0
        if (e.k === 'big') bigAsk = 0
        feel(e)
      }
    }
    if (lesson) teach(real)
    if (mode === 'fight') {
      for (const s of soon) if ((s.wait -= real) <= 0) s.go()
      soon = soon.filter((s) => s.wait > 0)
    }
    if (f.g.state === 'down' && !rose && f.g.since > 3.4) {
      rose = true
      say('nine')
      play('wind', 0.9, 0.7)
      later(1.7, () => {
        film.spring()
        shake(0.5)
      })
    }
  }
  const h = f.g.hero,
    dt = stop > 0 ? 0 : real * slow
  hero.tick(dt || 0.0001, h, t, f.g.state === 'lost')
  const fallen = f.g.state === 'down',
    room = comeback(fallen ? f.g.since : 0, calm < 1)
  dark = fallen ? room.dark : dark * Math.exp(-real * 7)
  near = fallen ? room.near : near * Math.exp(-real * 5)
  gl.toneMappingExposure = 1.15 * (1 - 0.45 * dark)
  arena.lamp(dark)
  if (fallen && room.heat) {
    film.u.rage.value = room.heat * 2
    if (f.g.since > 4.6) trauma = Math.max(trauma, 0.32)
  }
  arena.sync(f, t, real, fallen ? room.heat : 0)
  film.tick(real)
  glow.tick(dt)
  bits.tick(dt)
  if (h.dash > 0 && dt) glow.add(h.x, 0.5 + Math.random(), h.z, 0, 0.4, 0, 0.5, 0.3, GOLD, 0, 1)
  if (Math.random() < 0.1)
    glow.add(
      (Math.random() - 0.5) * 26,
      1 + Math.random() * 9,
      Math.random() * 14 - 4,
      0.15,
      0.1,
      0,
      0.07,
      6,
      C(0.5, 0.4, 0.3),
      0,
      0,
    )
  trauma = Math.max(0, trauma - real * 1.5)
  zoom *= Math.exp(-real * 7)
  red *= Math.exp(-real * 3.2)
  $('hurt').style.opacity = String(
    Math.max(red, h.hp === 1 && f.g.state === 'fight' ? 0.35 + Math.sin(t * 6) * 0.12 : 0),
  )
  if (hintFor > 0 && (hintFor -= real) <= 0) $('hint').classList.remove('on')
  const q = trauma * trauma * calm,
    far = (tallScreen ? 24 : 22.4) + wide * 2.6,
    f2 = 1 - Math.exp(-real * 5)
  look.x += (h.x - look.x) * f2
  look.z += (h.z - look.z) * f2
  cam.position.set(
    look.x * (tallScreen ? 0.86 : 0.42) + Math.sin(t * 53) * q * 0.6,
    (tallScreen ? 13.5 : 11.6) + Math.sin(t * 67) * q * 0.5,
    far + (look.z - 6) * (look.z > 6 ? 1.1 : 0.5) - zoom * 1.3 - near * 3.4, // step back as you do, so your feet stay in the picture
  )
  cam.lookAt(look.x * (tallScreen ? 0.6 : 0.16), tallScreen ? 2.2 : 3.9 - wide * 0.5, FOOT.z)
  cam.rotation.z += Math.sin(t * 41) * q * 0.03
  comp.render(real)
}

// share it, and hear when your own boss is finished
$('share').onclick = async (e) => {
  e.preventDefault()
  const url = `${location.origin}/?boss=${slug}`
  try {
    if (touch && navigator.share) await navigator.share({ title: `Can you beat ${boss.name}?`, url })
    else {
      await navigator.clipboard.writeText(url)
      $('share').textContent = 'Link copied'
    }
  } catch {
    /* they changed their mind */
  }
}
const waiting = localStorage.getItem('making')
if (waiting && waiting !== slug)
  server.onUpdate(api.bosses.get, { slug: waiting }, (b) => {
    const n = $<HTMLAnchorElement>('news')
    n.hidden = !b
    if (!b) {
      localStorage.removeItem('making')
      return
    }
    if (b.status === 'failed' || b.status === 'refused') {
      // the front page says why, and gives the words back
      n.href = '/'
      n.textContent = "Your character didn't make it. See why"
      n.classList.remove('go')
      return
    }
    n.href = b.status === 'ready' ? `/?boss=${waiting}` : '/'
    n.textContent =
      b.status === 'ready'
        ? `${b.name} is ready. Fight it!`
        : `Making ${b.name ?? 'your boss'}: ${b.total ? Math.round((b.done / b.total) * 100) : 0}%`
    n.classList.toggle('go', b.status === 'ready')
  })
if (waiting === slug) localStorage.removeItem('making')
// getting ready, with the words typing themselves
const go = $<HTMLButtonElement>('go'),
  phone = touch && Math.min(innerWidth, innerHeight) < 600
let have = 0
const got = () => {
  go.textContent = `Loading ${Math.round((++have / (BossFilm.has(at).length + 1)) * 100)}%`
}
void loadSounds(at, card.pitch)
hero.light.castShadow = false
await Promise.all([
  film.load(at, phone && !!card.small, card.screen === 'pink', card.back, got, !ours, card.lands, card.lid),
  whole(at('enter.mp4')).then((u) => {
    $<HTMLVideoElement>('enter').src = u
    got()
  }),
  card.shots === 2 &&
    whole(at('enter2.mp4')).then((u) => {
      next = u
    }),
])
film.play('idle')
gl.compile(scene, cam)
requestAnimationFrame(frame)
go.disabled = false
go.textContent = lv > 1 ? `Fight level ${lv}` : 'Fight it'
$('first').hidden = lv < 2
go.focus({ preventScroll: true })
let i = 0
const type = setInterval(() => {
  $('typed').textContent = boss.words.slice(0, ++i)
  if (i >= boss.words.length) clearInterval(type)
}, 75)
