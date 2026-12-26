import * as T from 'three'
// You: a thumb-sized wooden peg doll in striped pyjamas and a nightcap, armed with a lit match.
function stripes() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const x = c.getContext('2d')!
  x.fillStyle = '#e9e2cf'
  x.fillRect(0, 0, 256, 64)
  x.fillStyle = '#2f7f86'
  for (let i = 0; i < 256; i += 32) x.fillRect(i, 0, 15, 64)
  const t = new T.CanvasTexture(c)
  t.wrapS = T.RepeatWrapping
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export class Hero {
  g = new T.Group()
  body = new T.Group()
  cap: T.Group[] = []
  flame: T.Mesh
  light = new T.PointLight(0xffb35a, 14, 9, 1.8)
  arm = new T.Group()
  run = 0
  kick = 0
  land = 0
  lean = new T.Vector2()
  mats: T.MeshStandardMaterial[] = []
  sway = new T.Vector2()
  constructor() {
    const m = (c: number, o: T.MeshStandardMaterialParameters = {}) => {
      const k = new T.MeshStandardMaterial({ color: c, roughness: 0.7, ...o })
      this.mats.push(k)
      return k
    }
    const wood = m(0xe0ae78),
      pj = m(0xffffff, { map: stripes(), roughness: 0.95 }),
      cloth = m(0x2f7f86, { roughness: 1 }),
      white = m(0xfff6e4, { roughness: 1 })
    const add = (p: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) => {
      const k = new T.Mesh(geo, mat)
      k.position.set(x, y, z)
      k.castShadow = true
      p.add(k)
      return k
    }
    add(
      this.body,
      new T.LatheGeometry(
        [
          [0, 0.12],
          [0.4, 0.12],
          [0.45, 0.2],
          [0.43, 0.5],
          [0.3, 0.9],
          [0.2, 1.02],
          [0, 1.04],
        ].map((p) => new T.Vector2(p[0], p[1])),
        28,
      ),
      pj,
    )
    add(this.body, new T.TorusGeometry(0.21, 0.07, 10, 24), white, 0, 1.0).rotation.x = Math.PI / 2
    add(this.body, new T.SphereGeometry(0.36, 28, 20), wood, 0, 1.32)
    for (const s of [-1, 1]) {
      const f = add(this.body, new T.SphereGeometry(0.17, 14, 10), cloth, s * 0.2, 0.12, -0.08)
      f.scale.set(1, 0.7, 1.5)
    }
    const band = add(this.body, new T.TorusGeometry(0.32, 0.085, 10, 28), white, 0, 1.48)
    band.rotation.x = Math.PI / 2 + 0.12
    let at: T.Object3D = this.body,
      y = 1.48,
      r = 0.33
    for (let i = 0; i < 6; i++) {
      const j = new T.Group()
      j.position.y = y
      const r2 = r * 0.76
      add(j, new T.CylinderGeometry(r2, r, 0.27, 20), i % 2 ? white : cloth, 0, 0.125)
      add(j, new T.SphereGeometry(r2, 16, 10), i % 2 ? white : cloth, 0, 0.25)
      at.add(j)
      at = j
      y = 0.25
      r = r2
      this.cap.push(j)
    }
    add(at, new T.SphereGeometry(0.15, 16, 12), white, 0, 0.32)
    this.arm.position.set(0.36, 0.86, -0.05)
    this.body.add(this.arm)
    add(this.arm, new T.CapsuleGeometry(0.09, 0.32, 6, 12), pj, 0.05, -0.02, -0.18).rotation.x =
      Math.PI / 2 - 0.3
    add(this.arm, new T.BoxGeometry(0.06, 1.15, 0.06), m(0xe7c99a), 0.08, 0.35, -0.42).rotation.x = -0.35
    const left = add(this.body, new T.CapsuleGeometry(0.09, 0.3, 6, 12), pj, -0.42, 0.72)
    left.rotation.z = -0.5
    this.flame = new T.Mesh(
      new T.SphereGeometry(0.13, 14, 12),
      new T.MeshBasicMaterial({ color: new T.Color(4, 2, 0.6) }),
    )
    this.flame.position.set(0.08, 0.92, -0.62)
    this.flame.scale.y = 1.6
    this.arm.add(this.flame)
    this.light.position.set(0.1, 1.2, -0.7)
    this.arm.add(this.light)
    this.g.add(this.body)
    this.g.scale.setScalar(1.22)
  }
  tick(
    dt: number,
    h: {
      x: number
      y: number
      vy: number
      z: number
      vx: number
      vz: number
      dash: number
      safe: number
      charge: number
      hp: number
    },
    t: number,
    lost: boolean,
  ) {
    this.g.position.set(h.x, h.y, h.z)
    const sp = Math.hypot(h.vx, h.vz),
      f = 1 - Math.exp(-dt * 14)
    this.run += dt * (4 + sp * 2.1)
    this.lean.lerp(new T.Vector2(h.vx, h.vz), f)
    this.kick *= Math.exp(-dt * 12)
    const up = h.y > 0,
      go = up ? 0 : Math.min(1, sp / 6),
      dash = h.dash > 0
    this.body.position.y = dash ? 0.12 : Math.abs(Math.sin(this.run)) * 0.24 * go
    this.body.rotation.set(
      this.lean.y * (dash ? 0.045 : 0.026) + this.kick * 0.25,
      -this.lean.x * 0.045,
      -this.lean.x * (dash ? 0.05 : 0.028) + Math.sin(this.run) * 0.1 * go,
    )
    this.land = up ? 1 : this.land * Math.exp(-dt * 13)
    const sq = dash ? 0.84 : up ? 1.1 + h.vy * 0.008 : 1 - this.land * 0.24 + Math.sin(t * 3) * 0.012
    this.body.scale.set(2 - sq, sq, 2 - sq)
    if (lost) {
      this.body.rotation.set(-1.45, 0.4, 0)
      this.body.position.y = 0.3
    }
    this.sway.lerp(new T.Vector2(this.lean.x * 0.05, this.lean.y * 0.05), 1 - Math.exp(-dt * 7))
    this.cap.forEach((c, i) => {
      const k = i ? 1 : 0.35
      c.rotation.set(
        (0.24 - this.sway.y * 0.45 + Math.sin(t * 5 - i * 0.7) * 0.03) * k,
        0,
        (0.13 + this.sway.x * 0.4 + Math.sin(this.run - i * 0.6) * 0.05 * go) * k,
      )
    })
    const load = h.charge >= 3
    this.flame.scale.setScalar(
      load ? 2.3 + Math.sin(t * 22) * 0.3 : 0.9 + h.charge * 0.25 + Math.sin(t * 30) * 0.12,
    )
    this.flame.scale.y *= 1.6
    this.light.intensity = (load ? 60 : 14 + h.charge * 7) * (0.9 + Math.sin(t * 27) * 0.1)
    this.g.visible = lost || !(h.safe > 0.4 && Math.sin(t * 42) > 0.2)
  }
}
