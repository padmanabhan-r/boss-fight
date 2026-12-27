import * as T from 'three'
import { LOOK } from './look'
import {
  FOOT,
  handAt,
  SETTLE,
  type Coin,
  type Fall,
  type Fight,
  type Hand,
  type Ring,
  type Shot,
} from './rules'
const HOT = new T.Color(1, 0.22, 0.05)
/** Everything that can hurt you is this one colour, whoever is throwing it. */
const DANGER = new T.Color(1, 0.2, 0.05)
export interface Props {
  throws: T.Texture
  falls: T.Texture
  swings: T.Texture
  shapes: { throws: number; falls: number; swings: number }
}
/** A cut-out picture that takes the room's light and still reads in the dark. */
const paper = (map: T.Texture, shine = 0.5, color = 0xffffff) => {
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({
    map,
    color,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: shine,
    roughness: 0.8,
    alphaTest: 0.3,
    transparent: true,
    side: T.DoubleSide,
  })
}
/** The same shape in one bright colour, a little bigger, as a warning edge. */
const outline = (map: T.Texture, color: T.Color) =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { map: { value: map }, c: { value: color } },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform sampler2D map;uniform vec3 c;varying vec2 v;void main(){float a=texture2D(map,v).a;gl_FragColor=vec4(c,smoothstep(.2,.7,a)*.9);}',
  })

function gear(r: number, teeth: number, depth: number) {
  const s = new T.Shape()
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * Math.PI * 2,
      q = i % 4 < 2 ? r : r * 0.8
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q)
  }
  const hole = new T.Path()
  hole.absarc(0, 0, r * 0.28, 0, Math.PI * 2, true)
  s.holes.push(hole)
  return new T.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.05,
    bevelSegments: 2,
    curveSegments: 20,
  }).translate(0, 0, -depth / 2)
}
function hand() {
  // An ornate clock hand: long shaft, a ring, and a spade at the tip. Lies along +z, 21 long.
  const s = new T.Shape()
  const P: [number, number][] = [
    [-0.3, -1.5],
    [0.3, -1.5],
    [0.3, 0],
    [0.4, 8],
    [1.05, 9.2],
    [0.4, 10.6],
    [1.35, 12.4],
    [0, 20],
    [-1.35, 12.4],
    [-0.4, 10.6],
    [-1.05, 9.2],
    [-0.4, 8],
    [-0.3, 0],
  ]
  P.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1]))
  return new T.ExtrudeGeometry(s, {
    depth: 0.3,
    bevelEnabled: true,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 2,
  }).rotateX(Math.PI / 2)
}
function numeral(n: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(100, 90, 10, 128, 128, 130)
  g.addColorStop(0, '#fff3d2')
  g.addColorStop(1, '#d9b36c')
  x.fillStyle = g
  x.fillRect(0, 0, 256, 256)
  x.strokeStyle = '#6b3410'
  x.lineWidth = 12
  x.beginPath()
  x.arc(128, 128, 108, 0, 7)
  x.stroke()
  x.fillStyle = '#24130a'
  x.font = '700 150px Georgia,serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText(String(n), 128, 138)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const floorMat = (frag: string, u: Record<string, T.IUniform>) =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: u,
    side: T.DoubleSide,
    vertexShader:
      'varying vec2 v;varying float back;void main(){v=uv;vec4 w=modelMatrix*vec4(position,1.);back=smoothstep(-22.8,-15.,w.z);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 v;varying float back;${frag}`,
  })

/** Keeps one drawn thing for each thing in the rules, and reuses the spares. */
class Pool<D extends { id: number }, O extends T.Object3D> {
  live = new Map<number, O>()
  spare: O[] = []
  constructor(
    readonly scene: T.Object3D,
    readonly make: () => O,
    readonly set: (o: O, d: D, t: number) => void,
    warm = 0,
  ) {
    for (let i = 0; i < warm; i++) {
      const o = make()
      o.visible = false
      scene.add(o)
      this.spare.push(o)
    }
  }
  sync(list: D[], t: number) {
    const seen = new Set<number>()
    for (const d of list) {
      seen.add(d.id)
      let o = this.live.get(d.id)
      if (!o) {
        o = this.spare.pop() ?? this.make()
        if (!o.parent) this.scene.add(o)
        this.live.set(d.id, o)
      }
      o.visible = true
      this.set(o, d, t)
    }
    for (const [id, o] of this.live)
      if (!seen.has(id)) {
        o.visible = false
        this.live.delete(id)
        this.spare.push(o)
      }
  }
}
export class Arena {
  sun = new T.DirectionalLight(0xffdcb4, 4.6)
  glow = new T.PointLight(0xff8a2a, 0, 30, 1.5)
  eyes = new T.PointLight(0xffa040, 60, 22, 1.6)
  ember = new T.PointLight(0xff2a08, 0, 26, 1.5)
  rings
  coins
  falls
  hands
  shots
  back: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  shade: T.Mesh
  amber: T.Color
  /** How far the lamp is out: 0 is lit, 1 leaves only the moon in the window. */
  lamp: (out: number) => void
  constructor(
    readonly scene: T.Scene,
    tex: { floor: T.Texture; back: T.Texture },
    glow: string,
    props: Props | null,
  ) {
    this.amber = new T.Color(glow)
    const G = { value: DANGER }
    this.eyes.color.copy(this.amber).lerp(new T.Color(1, 0.7, 0.4), 0.3)
    scene.background = new T.Color(0x05070d)
    scene.fog = new T.Fog(0x0b1124, 26, 60)
    // wide enough for a phone on its side: the middle is the picture, the ends are its mirror
    tex.floor.wrapS = tex.floor.wrapT = tex.back.wrapS = tex.back.wrapT = T.MirroredRepeatWrapping
    tex.floor.repeat.set(4, 2)
    tex.floor.offset.x = -1
    tex.back.repeat.set(4, 1.5)
    tex.back.offset.x = -1.5
    tex.floor.colorSpace = tex.back.colorSpace = T.SRGBColorSpace
    tex.floor.anisotropy = 8
    const floor = new T.Mesh(
      new T.PlaneGeometry(168, 47).rotateX(-Math.PI / 2),
      new T.MeshStandardMaterial({ map: tex.floor, roughness: 0.62, metalness: 0, color: 0xc9ccd0 }),
    )
    floor.position.set(0, 0, 0.5)
    floor.receiveShadow = true
    scene.add(floor)
    this.back = new T.Mesh(
      new T.PlaneGeometry(216, 45.6),
      new T.MeshBasicMaterial({ map: tex.back, fog: false, color: 0xbfc4d2 }),
    )
    this.back.position.set(-1.5, 12.9, -23) // its own table edge sits exactly where this table ends
    scene.add(this.back)
    scene.add(new T.HemisphereLight(0x9fb0dc, 0x3a2010, 1.7))
    this.sun.position.set(12, 16, 9)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    const c = this.sun.shadow.camera
    c.left = -16
    c.right = 16
    c.top = 16
    c.bottom = -12
    c.far = 50
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.normalBias = 0.03
    scene.add(this.sun)
    const cool = new T.DirectionalLight(0x5c86ff, 1.1)
    cool.position.set(-14, 8, -4)
    scene.add(cool)
    // the lamp's pool of light on the table
    const pool = new T.Mesh(
      new T.PlaneGeometry(58, 34).rotateX(-Math.PI / 2),
      floorMat(
        'void main(){float d=length((v-.5)*2.);float k=pow(max(0.,1.-d),1.8);gl_FragColor=vec4(vec3(1.,.42,.1)*k*.42,k);}',
        {},
      ),
    )
    pool.position.set(19, 0.015, -11)
    scene.add(pool)
    const lit = new T.Color(0xbfc4d2),
      moon = new T.Color(0.02, 0.09, 0.48)
    this.lamp = (out) => {
      this.sun.intensity = 4.6 * (1 - 0.9 * out)
      this.back.material.color.copy(lit).lerp(moon, out)
      pool.visible = out < 0.6
    }
    this.glow.position.set(0, 2, -2)
    this.eyes.position.set(0, 7, 0)
    this.ember.position.set(FOOT.x, 4.2, FOOT.z - 1.2)
    scene.add(this.glow, this.eyes, this.ember)
    // the boss's shadow on the table
    this.shade = new T.Mesh(
      new T.PlaneGeometry(17, 5.4).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v;void main(){float d=length((v-.5)*2.);gl_FragColor=vec4(.01,.006,.015,.5*smoothstep(1.,.1,d)+.42*smoothstep(.62,.2,d));}',
      }),
    )
    this.shade.position.set(0, 0.02, FOOT.z + 0.1)
    this.shade.renderOrder = 1
    scene.add(this.shade)

    const wall = new T.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0)
    this.rings = new Pool<Ring, T.Group>(
      scene,
      () => {
        const g = new T.Group(),
          u = { r: { value: 1 }, gap: { value: 0 }, at: { value: 0 }, t: { value: 0 }, G }
        const w = new T.Mesh(
          wall,
          floorMat(
            'uniform vec3 G;uniform float gap,at,t;void main(){float a=(v.x>.5?v.x-1.:v.x)*6.28318;float d=abs(a-at);d=min(d,6.28318-d);if(gap>.01&&d<gap*.5)discard;float e=gap>.01?smoothstep(.09,0.,d-gap*.5):0.;float y=clamp(1.-v.y,0.,1.);float h=pow(y,1.7)*(.75+.25*sin(v.x*260.+t*30.));gl_FragColor=vec4(mix(G*1.8+.04,G*1.5+vec3(.7,.42,.2),e+pow(y,9.)*.8),h*back);}',
            u,
          ),
        )
        const f = new T.Mesh(
          new T.PlaneGeometry(56, 56).rotateX(-Math.PI / 2),
          floorMat(
            'uniform vec3 G;uniform float r,gap,at;void main(){vec2 p=(v-.5)*56.;p.y=-p.y;float d=length(p),a=atan(p.x,p.y);float g=abs(a-at);if(gap>.01&&g<gap*.5)discard;float q=d-r;float k=exp(-q*q*2.6)+.35*exp(q*.6)*step(q,0.);gl_FragColor=vec4((G*1.3+.05)*k,k*.8*back);}',
            u,
          ),
        )
        f.position.y = 0.04
        w.renderOrder = 4
        f.renderOrder = 1
        g.add(w, f)
        g.position.set(FOOT.x, 0, FOOT.z)
        g.userData.u = u
        return g
      },
      (g, r, t) => {
        const R = r.t * r.speed,
          u = g.userData.u
        u.r.value = R
        u.gap.value = r.gap
        u.at.value = r.at
        u.t.value = t
        g.children[0].scale.set(R, 1.35, R)
      },
      5,
    )

    const face = Array.from(
        { length: 12 },
        (_, i) =>
          new T.MeshStandardMaterial({
            map: numeral(i + 1),
            roughness: 0.45,
            metalness: 0.25,
            emissive: 0x6a3208,
            emissiveIntensity: 1,
          }),
      ),
      rim = new T.MeshStandardMaterial({
        color: 0xd08a2c,
        metalness: 0.8,
        roughness: 0.3,
        emissive: 0xff5a10,
        emissiveIntensity: 0.9,
      }),
      disc = new T.CylinderGeometry(0.82, 0.82, 0.26, 32)
    this.coins = props
      ? this.pictures(scene, props)
      : new Pool<Coin, T.Object3D>(
          scene,
          () => {
            const m = new T.Mesh<T.BufferGeometry, T.Material[]>(disc, [rim, face[0], face[0]])
            m.castShadow = true
            m.rotation.order = 'YXZ'
            return m
          },
          (m, c, t) => {
            ;(m as T.Mesh<T.BufferGeometry, T.Material[]>).material = [rim, face[c.n - 1], face[c.n - 1]]
            m.position.set(c.x, 0.95 + Math.abs(Math.sin(t * 6 + c.n)) * 0.35, c.z)
            m.rotation.set(
              Math.PI / 2 - 0.35 + Math.sin(t * 5 + c.n) * 0.25,
              Math.atan2(c.vx, c.vz) + Math.sin(t * 9 + c.n) * 0.5,
              0,
            )
          },
          14,
        )

    const drop = props && {
      geo: new T.PlaneGeometry(
        3.3 * Math.min(1.25, props.shapes.falls),
        (3.3 * Math.min(1.25, props.shapes.falls)) / props.shapes.falls,
      ),
      mat: paper(props.falls, 0.22),
    }
    const cog = [gear(1.35, 11, 0.4), gear(1.1, 9, 0.5)],
      brass = new T.MeshStandardMaterial({ color: 0xc58a35, metalness: 0.85, roughness: 0.35 }),
      mark = new T.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2)
    this.falls = new Pool<Fall, T.Group>(
      scene,
      () => {
        const g = new T.Group(),
          u = { k: { value: 0 } },
          // its own copy, so one can fade while the others stay solid
          c = new T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>(
            drop ? drop.geo : cog[0],
            (drop ? drop.mat : brass).clone(),
          )
        c.castShadow = true
        const m = new T.Mesh(
          mark,
          floorMat(
            'uniform float k;void main(){float d=length((v-.5)*2.)*1.4;float e=smoothstep(.06,.0,abs(d-.98))*1.2+step(d,k)*.35+smoothstep(1.,.7,d)*.12;gl_FragColor=vec4(vec3(1.7,.3,.06)*e,e*step(.001,k)*step(k,1.));}',
            u,
          ),
        )
        m.position.y = 0.05
        m.renderOrder = 1
        g.add(c, m)
        g.userData.u = u
        return g
      },
      (g, f, t) => {
        const k = f.t / f.land,
          c = g.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
        g.position.set(f.x, 0, f.z)
        g.userData.u.k.value = f.t < 0 ? 0 : k
        c.visible = f.t >= 0.25
        if (!drop) c.geometry = cog[f.id % 2]
        const over = Math.max(0, f.t - f.land)
        if (!LOOK.settle) {
          // before: one bounce, shrinking into the table, then gone
          c.visible &&= over < 0.5
          c.position.y = k < 1 ? 1.1 + 24 * Math.pow(1 - k, 1.5) : 0.9 + over * 5 - over * over * 16
          if (drop) c.rotation.set(-0.3, Math.sin(f.id) * 0.3, Math.sin(t * 3 + f.id) * 0.5 + over * 3)
          else c.rotation.set(t * 5 + f.id, f.id, over * 4)
          c.scale.setScalar(Math.max(0.01, 1 - over * 1.4))
          return
        }
        // one small bounce, then it lies flat where it landed, and fades
        const hop = Math.max(0, over * 3.2 - over * over * 11),
          lie = Math.min(1, over / 0.3),
          ease = lie * lie * (3 - 2 * lie),
          fade = 1 - Math.min(1, Math.max(0, over - SETTLE) / 0.4)
        c.position.y = k < 1 ? 1.1 + 24 * Math.pow(1 - k, 1.5) : (drop ? 1.1 : 0.25) + hop
        if (k < 1) {
          if (drop) c.rotation.set(-0.3, Math.sin(f.id) * 0.3, Math.sin(t * 3 + f.id) * 0.5)
          else c.rotation.set(t * 5 + f.id, f.id, 0)
          g.userData.spin = c.rotation.clone()
        } else {
          const r = g.userData.spin as T.Euler
          if (drop) {
            // a picture stays standing where it landed, leaning a little, so it can still be seen from the table
            c.rotation.set(-0.3 - 0.12 * ease, r.y, r.z * (1 - ease) + Math.sin(f.id * 7) * 0.12 * ease)
          } else {
            // a cog falls flat, by the shortest turn from however it was spinning
            const flat = -Math.PI / 2 + Math.PI * 2 * Math.round((r.x + Math.PI / 2) / (Math.PI * 2))
            c.rotation.set(r.x + (flat - r.x) * ease, r.y, 0)
          }
        }
        c.scale.setScalar(1)
        c.material.opacity = fade
        c.material.transparent = true
        c.material.alphaTest = drop ? Math.max(0.01, 0.3 * fade) : 0
        c.material.depthWrite = fade > 0.98
        c.castShadow = fade > 0.5
        c.visible &&= fade > 0.01
      },
      12,
    )

    const long =
      props &&
      (() => {
        const w = Math.max(2.6, Math.min(4.6, 21 * props.shapes.swings))
        return {
          geo: new T.PlaneGeometry(w, 21)
            .rotateX(-Math.PI / 2)
            .rotateY(Math.PI)
            .translate(0, 0, 9),
          mat: paper(props.swings, 0.16, 0x8a8078),
          edge: outline(props.swings, new T.Color(1.15, 0.26, 0.04)),
          wide: (w + 0.7) / w,
        }
      })()
    const iron = new T.MeshStandardMaterial({
        color: 0xe0a24a,
        metalness: 0.6,
        roughness: 0.3,
        emissive: 0x9a3206,
        emissiveIntensity: 0.35,
      }),
      shape = hand()
    this.hands = new Pool<Hand, T.Group>(
      scene,
      () => {
        const g = new T.Group(),
          u = { k: { value: 0 }, side: { value: 1 } },
          m = new T.Mesh<T.BufferGeometry, T.Material>(long ? long.geo : shape, long ? long.mat : iron),
          edge = new T.Mesh<T.BufferGeometry, T.Material>(
            long ? long.geo : shape,
            long ? long.edge : new T.MeshBasicMaterial({ color: new T.Color(3, 1, 0.2), side: T.BackSide }),
          )
        m.castShadow = true
        if (long) {
          edge.scale.set(long.wide, 1, 1.03)
          edge.position.y = -0.06
          m.renderOrder = 4
          edge.renderOrder = 3
        } else {
          edge.scale.set(1.22, 1.5, 1.008)
          edge.position.y = 0.1
        }
        const p = new T.Group()
        p.add(m, edge)
        p.position.y = 0.75
        const z = new T.Mesh(
          new T.CircleGeometry(20, 64, -Math.PI / 2 - 1.45, 2.9).rotateX(-Math.PI / 2),
          floorMat(
            'uniform float k,side;void main(){vec2 p=(v-.5)*2.;float a=atan(p.x,-p.y)/1.45*side;float s=fract((1.-a)*3.-k*3.);float e=(.1+.22*s*s)*smoothstep(1.,.6,length(p));gl_FragColor=vec4(vec3(1.5,.32,.06),e*k*step(k,1.));}',
            u,
          ),
        )
        z.position.y = 0.045
        z.renderOrder = 1
        g.add(p, z)
        g.position.set(FOOT.x, 0, FOOT.z)
        g.userData.u = u
        return g
      },
      (g, a) => {
        const u = g.userData.u,
          k = a.t / a.warn
        u.k.value = k
        u.side.value = a.from
        g.children[0].rotation.y =
          handAt(a) +
          (k < 1 ? a.from * (0.12 * Math.sin(Math.min(1, k) * Math.PI) + (1 - Math.min(1, k * 3)) * 0.5) : 0)
        g.children[0].visible = true
      },
      2,
    )

    const small = new T.SphereGeometry(0.16, 10, 8).scale(1, 1, 2.6),
      big = new T.SphereGeometry(0.75, 24, 18),
      hot = new T.MeshBasicMaterial({ color: new T.Color(5, 2.6, 0.8) }),
      core = new T.MeshBasicMaterial({ color: new T.Color(7, 4.4, 2) })
    this.shots = new Pool<Shot, T.Mesh>(
      scene,
      () => new T.Mesh(small, hot),
      (m, s) => {
        m.geometry = s.big ? big : small
        m.material = s.big ? core : hot
        m.position.set(s.x, s.y, s.z)
        m.lookAt(s.tx, s.ty, FOOT.z - 0.4)
      },
      12,
    )
  }
  /** What this boss throws: a picture that tumbles, with its light behind it. */
  pictures(scene: T.Scene, props: Props) {
    const a = props.shapes.throws,
      h = 2 * Math.min(1.2, 1.2 / a),
      geo = new T.PlaneGeometry(h * a, h),
      mat = paper(props.throws, 0.24, 0xb8b0a8),
      halo = floorMat(
        'uniform vec3 G;void main(){float d=length((v-.5)*2.);gl_FragColor=vec4(G*1.5+.1,pow(max(0.,1.-d),2.2)*.4);}',
        { G: { value: DANGER } },
      ),
      round = new T.PlaneGeometry(4.4, 4.4)
    return new Pool<Coin, T.Object3D>(
      scene,
      () => {
        const g = new T.Group(),
          m = new T.Mesh(geo, mat),
          l = new T.Mesh(round, halo)
        m.castShadow = true
        l.position.z = -0.1
        m.renderOrder = 4
        l.renderOrder = 3
        g.add(l, m)
        return g
      },
      (g, c, t) => {
        g.position.set(c.x, 1.25 + Math.abs(Math.sin(t * 6 + c.n)) * 0.35, c.z)
        g.rotation.x = -0.35
        g.children[1].rotation.z = t * (c.n % 2 ? 4 : -4) + c.n
      },
      14,
    )
  }
  /** `heat` is the red light in a beaten boss's wreck, from 0 to 1. */
  sync(f: Fight, t: number, dt: number, heat = 0) {
    const g = f.g
    this.rings.sync(g.rings, t)
    this.coins.sync(g.coins, t)
    this.falls.sync(g.falls, t)
    this.hands.sync(g.hands, t)
    this.shots.sync(g.shots, t)
    const r = g.rings[0]
    this.glow.intensity += ((r ? 160 / (1 + r.t * 1.6) : 0) - this.glow.intensity) * Math.min(1, dt * 12)
    this.glow.color.copy(HOT)
    this.eyes.intensity = (g.state === 'down' || g.state === 'won' ? 0 : 60) * (0.9 + Math.sin(t * 9) * 0.1)
    this.ember.intensity = heat * 420
  }
}
