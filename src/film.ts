import * as T from 'three'
// The boss is film shot on flat green. The green is taken out while drawing, so it stands in the 3D room.
const NAMES = ['idle', 'slam', 'ring', 'throw', 'sweep', 'hurt', 'die']
export const TALL = 19.5,
  WIDE = (TALL * 16) / 9
/** How far up the picture every boss's feet are, as a part of its height. */
const FEET = 0.097
/** A file fetched to the end, so it plays without waiting for the network. Tries three times. */
export async function whole(url: string) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url)
      if (r.ok) return URL.createObjectURL(await r.blob())
    } catch {
      /* try again */
    }
    await new Promise((r) => setTimeout(r, 600))
  }
  return url
}
/** When the fight needs each film's big moment, in seconds: the slam landing, the mouth opening, the thing leaving its hand. */
const BEAT: Record<string, number> = { slam: 1.12, ring: 0.5, throw: 0.95 }
/** Where in a film to start so its big moment lands on that beat. The film's own sound says when it is: the first time it gets properly loud. */
async function lead(url: string, beat: number) {
  try {
    const a = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(
        await (await fetch(url)).arrayBuffer(),
      ),
      d = a.getChannelData(0),
      n = Math.round(a.sampleRate * 0.05),
      loud: number[] = []
    for (let i = 0; i + n <= d.length; i += n) {
      let e = 0
      for (let j = i; j < i + n; j++) e += d[j]! * d[j]!
      loud.push(Math.sqrt(e / n))
    }
    const top = Math.max(...loud),
      at = loud.findIndex((x) => x > top * 0.6) * 0.05
    return top < 0.01 ? 0 : Math.max(0, Math.min(2.2, at - beat))
  } catch {
    return 0
  }
}
/** Players' bosses have four films. For the rest, one of those stands in and the game does the acting. */
const INSTEAD: Record<string, string> = { sweep: 'throw', hurt: 'idle', die: 'idle' }
/** The picture cut into 20 by 12 pieces, each knowing its own middle and its own luck. */
function pieces() {
  const g = new T.PlaneGeometry(WIDE, TALL, 20, 12).toNonIndexed(),
    p = g.getAttribute('position'),
    mid = new Float32Array(p.count * 2),
    luck = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i += 6) {
    let x = 0,
      y = 0
    for (let j = 0; j < 6; j++) {
      x += p.getX(i + j) / 6
      y += p.getY(i + j) / 6
    }
    const l = [Math.random(), Math.random(), Math.random()]
    for (let j = 0; j < 6; j++) {
      mid.set([x, y + TALL / 2 - TALL * FEET], (i + j) * 2)
      luck.set(l, (i + j) * 3)
    }
  }
  g.translate(0, TALL / 2 - TALL * FEET, 0)
  g.setAttribute('mid', new T.BufferAttribute(mid, 2))
  g.setAttribute('luck', new T.BufferAttribute(luck, 3))
  return g
}
export class BossFilm {
  films = new Map<string, { el: HTMLVideoElement; tex: T.VideoTexture; from: number; rate: number }>()
  now = ''
  want = ''
  home = 0
  mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  /** Its shadow on the table: the same film, laid flat, away from the light. */
  cast: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  /** Its faint reflection in the polished table: the same film, upside down under its feet, fading as it goes. */
  mirror: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  shine = { value: 1 }
  flash = 0
  punch = 0
  u = {
    broken: { value: 0 },
    map: { value: null as T.Texture | null },
    flash: { value: 0 },
    rage: { value: 0 },
    px: { value: new T.Vector2(1 / 1280, 1 / 720) },
    pink: { value: 0 },
    back: { value: new T.Color(0.008, 0.663, 0.282) },
    lid: { value: 2 },
  }
  constructor() {
    const mat = new T.ShaderMaterial({
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec2 mid;attribute vec3 luck;uniform float broken;varying vec2 v;void main(){v=uv;vec3 p=position;
  if(broken>0.){float t=max(0.,broken-luck.z*.12-mid.y*.012);vec2 go=vec2(mid.x*1.1+(luck.x-.5)*9.,4.+luck.y*9.);float y=mid.y+go.y*t-17.*t*t,low=.25+luck.z*.5,down=smoothstep(low+.6,low,y);
    float land=(go.y+sqrt(go.y*go.y+68.*max(.1,mid.y-low)))/34.,k=min(t,land),a=(luck.x-.5)*11.*k;vec2 q=(p.xy-mid)*mix(1.,.8,min(1.,t*3.));q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;q.y*=mix(1.,.35,down);p=vec3(mid.x+go.x*k+q.x,max(y,low)+q.y,(luck.y-.3)*7.*k);}
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform sampler2D map;uniform float flash;uniform float rage;uniform vec2 px;uniform float pink;uniform vec3 back;uniform float lid;varying vec2 v;
float key(vec3 c){return pink>.5?1.-smoothstep(.34,.6,min(c.r,c.b)-c.g):1.-smoothstep(.07,.27,c.g-max(c.r,c.b));}
float cut(vec2 p){return key(texture2D(map,p).rgb);}
void main(){
  vec3 c=texture2D(map,v).rgb;
  vec3 c1=texture2D(map,v+vec2(px.x,0.)).rgb,c2=texture2D(map,v-vec2(px.x,0.)).rgb,c3=texture2D(map,v+vec2(0.,px.y)).rgb,c4=texture2D(map,v-vec2(0.,px.y)).rgb;
  float near=(key(c1)+key(c2)+key(c3)+key(c4))*.25,a=min(key(c),near+.15);
  c+=(c-(c1+c2+c3+c4)*.25)*.75*smoothstep(.97,1.,near); // film is soft at this size, so bring its edges back
  a*=smoothstep(0.,.015,v.x)*smoothstep(1.,.985,v.x)*smoothstep(0.,.01,v.y)*smoothstep(1.,.985,v.y)*smoothstep(lid+.12,lid,v.y);
  if(a<.02)discard;
  vec2 s=px*3.;float R=cut(v+vec2(s.x,0.)),L=cut(v-vec2(s.x,0.)),n=min(min(R,L),min(cut(v+vec2(0.,s.y)),cut(v-vec2(0.,s.y))));
  c=clamp((c-(1.-a)*back)/max(a,.35),0.,1.);if(pink>.5){float m=max(0.,min(c.r,c.b)-c.g*1.05-.03)*(1.-smoothstep(.55,.98,min(a,n)));c.r-=m;c.b-=m;float k=1.-smoothstep(.5,.98,min(a,n));c.r=mix(c.r,min(c.r,c.g*1.3+.03),k);c.b=mix(c.b,min(c.b,c.g*1.05+.02),k);}else{c.g=min(c.g,max(c.r,c.b)*1.02);c.b=min(c.b,max(c.r,c.g)*1.15);}
  if(pink<.5){float k=1.-smoothstep(.5,.98,min(a,n)),lim=c.r*1.08+.03;c.g=mix(c.g,min(c.g,lim),k);c.b=mix(c.b,min(c.b,lim*1.05),k);} // the green screen shines on its edges
  a=smoothstep(.45,.97,a);c*=mix(.72,1.,smoothstep(.25,1.,n)); // the last sliver of screen goes, and the edge turns into its own shade instead of a pale line
  c=pow(c,vec3(2.2))*(.86+.4*smoothstep(0.,.6,v.y));
  c*=mix(vec3(.8,.9,1.14),vec3(1.16,1.,.8),smoothstep(.34,.66,v.x))*mix(.5,1.,smoothstep(.09,.2,v.y)); // the lamp is on the right, the window on the left, and its feet are in its own shade
  c+=(vec3(1.,.48,.13)*max(0.,L-R)+vec3(.16,.34,.8)*max(0.,R-L))*(c*1.5+.03)*a; // light catches what is there, so an edge keeps its cloth, paper or skin
  if(rage>0.){float e=0.;for(int i=1;i<4;i++){vec2 q=px*3.*float(i);e+=1.-(cut(v+vec2(q.x,0.))+cut(v-vec2(q.x,0.))+cut(v+vec2(0.,q.y))+cut(v-vec2(0.,q.y)))*.25;}e=smoothstep(0.,1.6,e);c=mix(c,c*vec3(1.1,.45,.35)+vec3(.62,.035,.005),e*rage);} // anger glows in from its edges and leaves its colours alone
  c=mix(c,vec3(2.2,1.7,1.1),flash*.7);
  gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
}`,
    })
    this.mesh = new T.Mesh(pieces(), mat)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
    this.cast = new T.Mesh(
      new T.PlaneGeometry(WIDE, TALL).translate(0, TALL / 2 - TALL * FEET, 0),
      new T.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        vertexShader:
          'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x-position.y*.62,.03,-position.y*.4,1.);}',
        fragmentShader: `uniform sampler2D map;uniform vec2 px;uniform float pink;uniform float broken;uniform float lid;varying vec2 v;
float key(vec2 p){vec3 c=texture2D(map,p).rgb;return pink>.5?1.-smoothstep(.34,.6,min(c.r,c.b)-c.g):1.-smoothstep(.07,.27,c.g-max(c.r,c.b));}
void main(){float h=max(0.,v.y-.09);vec2 q=px*(2.+30.*h);
  float a=(key(v)*2.+key(v+q)+key(v-q)+key(v+vec2(q.x,-q.y))+key(v+vec2(-q.x,q.y)))/6.;
  a*=smoothstep(0.,.03,v.x)*smoothstep(1.,.97,v.x)*smoothstep(.02,.09,v.y)*smoothstep(min(lid,.95)+.05,min(lid,.95)-.1,v.y);
  gl_FragColor=vec4(.012,.008,.02,a*.85*(1.-h*.6)*max(0.,1.-broken*4.));}`,
      }),
    )
    this.cast.frustumCulled = false
    this.cast.renderOrder = 1
    this.mirror = new T.Mesh(
      new T.PlaneGeometry(WIDE, TALL, 1, 8).translate(0, TALL / 2 - TALL * FEET, 0),
      new T.ShaderMaterial({
        uniforms: { ...this.u, shine: this.shine },
        transparent: true,
        depthWrite: false,
        side: T.BackSide, // upside down, it faces the other way
        // Drawn where its mirror image would be seen, but kept at the table's depth, so whatever stands in front still hides it.
        vertexShader: `varying vec2 v;varying float h;void main(){v=uv;vec4 w=modelMatrix*vec4(position,1.);h=max(w.y,0.);
  vec3 p=vec3(w.x,-h,w.z),f=cameraPosition+(p-cameraPosition)*cameraPosition.y/(cameraPosition.y+h);f.y=.02;
  vec4 a=projectionMatrix*viewMatrix*vec4(p,1.),b=projectionMatrix*viewMatrix*vec4(f,1.);a.z=b.z/b.w*a.w;gl_Position=a;}`,
        fragmentShader: `uniform sampler2D map;uniform vec2 px;uniform float pink;uniform float broken;uniform float lid;uniform float shine;varying vec2 v;varying float h;
float key(vec3 c){return pink>.5?1.-smoothstep(.34,.6,min(c.r,c.b)-c.g):1.-smoothstep(.07,.27,c.g-max(c.r,c.b));}
void main(){vec2 q=px*(2.+h*1.2);
  vec3 c0=texture2D(map,v).rgb,c1=texture2D(map,v+vec2(q.x,0.)).rgb,c2=texture2D(map,v-vec2(q.x,0.)).rgb,c3=texture2D(map,v+vec2(0.,q.y)).rgb,c4=texture2D(map,v-vec2(0.,q.y)).rgb;
  float a=(key(c0)*2.+key(c1)+key(c2)+key(c3)+key(c4))/6.;vec3 c=(c0*2.+c1+c2+c3+c4)/6.;
  if(pink>.5){c.r=min(c.r,c.g*1.3+.03);c.b=min(c.b,c.g*1.05+.02);}else c.g=min(c.g,max(c.r,c.b));
  a*=smoothstep(0.,.03,v.x)*smoothstep(1.,.97,v.x)*smoothstep(.085,.115,v.y)*smoothstep(min(lid,.95)+.05,min(lid,.95)-.1,v.y);
  a*=pow(max(0.,1.-h/8.),2.)*.32*max(0.,1.-broken*4.)*shine;
  if(a<.004)discard;
  gl_FragColor=vec4(pow(c,vec3(2.2))*vec3(1.,.8,.62),a);
  #include <colorspace_fragment>
}`,
      }),
    )
    this.mirror.frustumCulled = false
    this.mirror.renderOrder = 1
  }
  /** Fetch every film whole first: phones will not load a video by themselves until somebody taps. */
  load(
    at: (file: string) => string,
    small: boolean,
    pink: boolean,
    back: number[],
    got: () => void,
    line = false,
    lands = 0,
    lid = 2,
  ) {
    this.u.pink.value = pink ? 1 : 0
    this.u.lid.value = lid
    this.u.back.value.setRGB(back[0] / 255, back[1] / 255, back[2] / 255, T.LinearSRGBColorSpace)
    const shelf = document.createElement('div')
    shelf.className = 'shelf'
    document.body.append(shelf)
    return Promise.all(
      BossFilm.has(at).map(async (n) => {
        const el = document.createElement('video')
        el.muted = true
        el.setAttribute('muted', '')
        el.playsInline = true
        el.setAttribute('playsinline', '')
        el.preload = 'auto'
        el.loop = n === 'idle'
        shelf.append(el)
        const tex = new T.VideoTexture(el)
        tex.colorSpace = T.NoColorSpace
        tex.minFilter = T.LinearFilter
        tex.generateMipmaps = false
        const f = { el, tex, from: 0, rate: 1 }
        this.films.set(n, f)
        el.src = await whole(at(`${small ? 's/' : ''}${n}.mp4`))
        got()
        if (lands && n === 'slam') {
          f.from = Math.max(0, lands - BEAT.slam!)
          f.rate = Math.min(1, lands / BEAT.slam!) // one that lands too soon is played a little slower
        }
        if (line && BEAT[n]) f.from = await lead(el.src, BEAT[n])
        await new Promise<void>((done) => {
          el.onloadeddata = el.onerror = () => done()
          setTimeout(done, 700)
          el.load()
        })
      }),
    )
  }
  static has(at: (file: string) => string) {
    return NAMES.filter((n) => at(n + '.mp4'))
  }
  /** Called inside the first tap. After it, a phone lets each film start on its own. */
  unlock() {
    for (const [n, { el }] of this.films)
      if (el.paused)
        void el
          .play()
          .then(() => {
            if (this.want !== n) {
              el.pause()
              el.currentTime = this.films.get(n)!.from
            }
          })
          .catch(() => {})
  }
  /** Start a film. The old one stays on screen until the new one has a picture to show. */
  play(n: string, rate = 1) {
    if (!this.films.has(n)) {
      if (n === 'die') {
        this.falling = true
        this.gone = 0.0001
        for (const { el } of this.films.values()) el.pause()
        return
      }
      if (n === 'hurt') this.reel = 1
      n = INSTEAD[n] ?? 'idle'
    }
    const f = this.films.get(n)
    if (!f) return
    if (this.falling && n !== 'idle') return
    if (!this.falling && !this.mending) this.gone = 0
    this.want = n
    f.el.playbackRate = rate * f.rate
    if (n !== 'idle' || f.el.paused) f.el.currentTime = f.from
    const show = () => {
      if (this.want !== n) return
      const old = this.films.get(this.now)
      this.now = n
      if (f.el.videoWidth) this.u.px.value.set(1 / f.el.videoWidth, 1 / f.el.videoHeight)
      f.tex.needsUpdate = true
      this.u.map.value = f.tex
      if (old && old !== f) {
        old.el.pause()
        old.el.currentTime = old.from
      }
    }
    void f.el.play().catch(() => {})
    if ('requestVideoFrameCallback' in f.el) {
      f.el.requestVideoFrameCallback(show)
      setTimeout(show, 400)
    } else setTimeout(show, 60)
  }
  private held: HTMLVideoElement[] = []
  /** Stop on this picture, or carry on from it. */
  hold(on: boolean) {
    if (on) this.held = [...this.films.values()].map((f) => f.el).filter((el) => !el.paused && !el.ended)
    for (const el of this.held)
      if (on) el.pause()
      else void el.play().catch(() => {})
    if (!on) this.held = []
  }
  /** Beaten, then not: it springs back up out of its own heap. */
  spring() {
    if (this.falling) {
      this.falling = false
      this.mending = true
      this.gone = Math.min(this.gone, 1.5)
    } else this.up = 0
    this.play('idle')
  }
  /** Whole again at once, for a new fight. */
  whole() {
    this.falling = this.mending = false
    this.gone = this.reel = 0
    this.up = 1
  }
  up = 1
  gone = 0
  falling = false
  mending = false
  reel = 0
  age = 0
  tick(dt: number) {
    this.up = Math.min(1, this.up + dt * 1.5)
    const k = this.up,
      pop = k < 1 ? 1 - Math.pow(2, -9 * k) * Math.cos(k * 13) * 0.85 : 1
    this.flash = Math.max(0, this.flash - dt * 7)
    this.punch *= Math.exp(-dt * 9)
    this.u.flash.value = this.flash
    if (this.falling) this.gone += dt
    else if (this.mending) {
      this.gone = Math.max(0, this.gone - dt * (0.5 + this.gone * 1.6))
      if (!this.gone) {
        this.mending = false
        this.punch = 0.16
        this.flash = 0.7
      }
    }
    this.age += dt
    this.reel *= Math.exp(-dt * 2.2)
    this.u.broken.value = this.gone
    this.mesh.rotation.z = this.reel > 0.01 ? Math.sin(this.age * 15) * 0.16 * this.reel : 0
    this.mesh.position.x = this.home + (this.reel > 0.01 ? Math.sin(this.age * 11) * 0.8 * this.reel : 0)
    this.cast.position.x = this.mesh.position.x
    this.mesh.scale.set((1 + this.punch * 0.5) * (2 - Math.min(1.6, pop)), (1 - this.punch) * pop, 1)
    this.cast.scale.copy(this.mesh.scale)
    this.mirror.position.copy(this.mesh.position)
    this.mirror.scale.copy(this.mesh.scale)
  }
}
