import * as T from 'three'
// Everything that flies: sparks that glow, and feathers, chips and dust that do not.
export class Bits {
  p
  i = 0
  pos
  vel
  col
  look
  life
  spin
  geo = new T.BufferGeometry()
  /** Sparks marked hot cool as they fly: white-yellow, then orange, then deep red. 0 keeps them one colour. */
  heat = { value: 1 }
  constructor(
    scene: T.Scene,
    readonly n: number,
    readonly glow: boolean,
  ) {
    this.pos = new Float32Array(n * 3).fill(-99)
    this.vel = new Float32Array(n * 3)
    this.col = new Float32Array(n * 3)
    this.look = new Float32Array(n * 4)
    this.life = new Float32Array(n * 3)
    this.spin = new Float32Array(n)
    this.geo.setAttribute('position', new T.BufferAttribute(this.pos, 3))
    this.geo.setAttribute('color', new T.BufferAttribute(this.col, 3))
    this.geo.setAttribute('look', new T.BufferAttribute(this.look, 4))
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: glow ? T.AdditiveBlending : T.NormalBlending,
      uniforms: { h: { value: 900 }, heat: this.heat },
      vertexShader:
        'attribute vec3 color;attribute vec4 look;varying vec3 c;varying vec3 l;uniform float h;void main(){c=color;l=look.yzw;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=look.x*h/-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec3 c;varying vec3 l;uniform float heat;void main(){vec2 p=gl_PointCoord*2.-1.;float a;
${glow ? 'float d=length(p);a=pow(max(0.,1.-d),1.6);vec3 k=c;if(l.z>.5&&heat>.5){float r=l.y;vec3 b=mix(vec3(.6,.07,.015),vec3(1.,.42,.09),smoothstep(0.,.5,r));b=mix(b,vec3(1.,.8,.5),smoothstep(.55,1.,r));k=b*c.r*(.35+.35*r);}gl_FragColor=vec4(k*(1.+2.*a),a*l.x);' : 'float s=sin(l.y),k=cos(l.y);p=mat2(k,s,-s,k)*p;float w=l.z>.5?.34*(1.-p.x*p.x*.8):.55;a=smoothstep(w,w-.12,abs(p.y))*smoothstep(1.,.85,abs(p.x));gl_FragColor=vec4(c*(l.z>.5?.8+.3*step(abs(p.y),.04):1.),a*l.x);if(l.z>1.5)gl_FragColor=vec4(c,.2*l.x*pow(max(0.,1.-length(p)),1.4));'}
#include <colorspace_fragment>
}`,
    })
    this.p = new T.Points(this.geo, m)
    this.p.frustumCulled = false
    this.p.renderOrder = 5
    scene.add(this.p)
  }
  add(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    life: number,
    c: T.Color,
    fall = 14,
    drag = 1,
    feather = 0,
  ) {
    const i = (this.i = (this.i + 1) % this.n),
      j = i * 3
    this.pos.set([x, Math.max(y, size * 0.42), z], j)
    this.vel.set([vx, vy, vz], j)
    this.col.set([c.r, c.g, c.b], j)
    this.life.set([life, life, fall], j)
    this.look.set([size, 1, Math.random() * 6, feather], i * 4)
    this.spin[i] = drag
  }
  burst(
    n: number,
    x: number,
    y: number,
    z: number,
    speed: number,
    size: number,
    life: number,
    c: T.Color,
    o: { up?: number; fall?: number; drag?: number; feather?: number; hot?: number } = {},
  ) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283,
        b = Math.acos(Math.random() * 2 - 1),
        v = speed * (0.35 + Math.random() * 0.65)
      this.add(
        x,
        y,
        z,
        Math.sin(b) * Math.cos(a) * v,
        Math.abs(Math.cos(b)) * v + (o.up ?? 0),
        Math.sin(b) * Math.sin(a) * v,
        size * (0.5 + Math.random()),
        life * (0.5 + Math.random() * 0.7),
        c,
        o.fall ?? 14,
        o.drag ?? 1,
        o.hot ?? o.feather ?? 0,
      )
    }
  }
  tick(dt: number) {
    for (let i = 0; i < this.n; i++) {
      const j = i * 3
      if (this.life[j] <= 0) continue
      this.life[j] -= dt
      if (this.life[j] <= 0) {
        this.pos[j + 1] = -99
        continue
      }
      const d = Math.exp(-dt * this.spin[i])
      this.vel[j] *= d
      this.vel[j + 2] *= d
      this.vel[j + 1] = this.vel[j + 1] * d - this.life[j + 2] * dt
      this.pos[j] += this.vel[j] * dt
      this.pos[j + 1] += this.vel[j + 1] * dt
      this.pos[j + 2] += this.vel[j + 2] * dt
      const low = 0.06 + this.look[i * 4]! * 0.36 // half its own size, so the table never slices it
      if (this.pos[j + 1] < low && this.life[j + 2] > 0) {
        this.pos[j + 1] = low
        this.vel[j + 1] *= -0.35
        this.vel[j] *= 0.6
        this.vel[j + 2] *= 0.6
      }
      this.look[i * 4 + 1] = Math.min(1, (this.life[j] / this.life[j + 1]) * 2)
      // a spark keeps how hot it still is where a chip keeps its turn
      if (this.glow) this.look[i * 4 + 2] = this.life[j] / this.life[j + 1]
      else this.look[i * 4 + 2] += dt * 3
    }
    for (const k of ['position', 'color', 'look']) this.geo.attributes[k].needsUpdate = true
  }
}
