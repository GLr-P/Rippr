// The last step of every frame: glow around bright things, film-like contrast, dark corners. Also decides how sharp to draw, by how fast this device is.
import * as THREE from 'three'

const vert = 'varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'
const pass = (frag: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec2 px;\n' + frag, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false })
const MIPS = 5
/** Levels of effort: sharpness, soft edges, glow. */
const LEVELS = [{ dpr: 2, aa: 4, glow: true }, { dpr: 1.5, aa: 4, glow: true }, { dpr: 1.25, aa: 2, glow: true }, { dpr: 1, aa: 2, glow: true }, { dpr: 0.8, aa: 0, glow: false }]

export class Post {
  level = 0
  private r: THREE.WebGLRenderer; private rt!: THREE.WebGLRenderTarget; private down: THREE.WebGLRenderTarget[] = []; private up: THREE.WebGLRenderTarget[] = []
  private cam = new THREE.Camera(); private scene = new THREE.Scene(); private quad: THREE.Mesh
  // First step keeps only what is brighter than white, and evens out single hot pixels.
  private first = pass(`vec3 s(vec2 o) { vec3 c = min(texture2D(t, u + o * px).rgb, vec3(14.)); float m = max(c.r, max(c.g, c.b)); c *= smoothstep(.85, 1.7, m); return c / (1. + m * .25); }
void main() { gl_FragColor = vec4((s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * .25, 1.); }`, {})
  private half = pass('void main() { gl_FragColor = (texture2D(t, u + vec2(-1.,-1.) * px) + texture2D(t, u + vec2(1.,-1.) * px) + texture2D(t, u + vec2(-1.,1.) * px) + texture2D(t, u + px)) * .25; }', {})
  private grow = pass(`uniform sampler2D b;
void main() { vec3 c = texture2D(t, u).rgb * 4.; c += (texture2D(t, u + vec2(px.x, 0.)).rgb + texture2D(t, u - vec2(px.x, 0.)).rgb + texture2D(t, u + vec2(0., px.y)).rgb + texture2D(t, u - vec2(0., px.y)).rgb) * 2.;
c += texture2D(t, u + px).rgb + texture2D(t, u - px).rgb + texture2D(t, u + vec2(px.x, -px.y)).rgb + texture2D(t, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(texture2D(b, u).rgb + c / 16. * .9, 1.); }`, { b: { value: null } })
  private last = pass(`uniform sampler2D b; uniform float glow, time, dark, kick; uniform vec3 shade;
void main() {
  vec3 c = texture2D(t, u).rgb;
  if (kick > .02) { vec2 o = (u - .5) * dot(u - .5, u - .5) * kick * .07; c.r = texture2D(t, u - o).r; c.b = texture2D(t, u + o).b; }
  c += texture2D(b, u).rgb * glow;
  float l = dot(c, vec3(.2126, .7152, .0722)); c += shade * .05 * exp(-l * 9.);
  c *= .92; c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.);
  c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.12);
  vec2 q = u - .5; c *= 1. - dark * smoothstep(.12, .62, dot(q, q) * 1.35);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
  c += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022;
  gl_FragColor = vec4(c, 1.);
}`, { b: { value: null }, glow: { value: 0.55 }, time: { value: 0 }, dark: { value: 0.75 }, kick: { value: 0 }, shade: { value: new THREE.Color('#1a2a6a') } })
  constructor(r: THREE.WebGLRenderer) {
    this.r = r
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
    this.quad = new THREE.Mesh(g, this.first); this.quad.frustumCulled = false; this.scene.add(this.quad)
    try { this.level = Math.max(0, Math.min(LEVELS.length - 1, +(localStorage.getItem('rippr.detail') ?? 0) || 0)) } catch { /* private mode */ }
  }
  size(w: number, h: number) {
    const L = LEVELS[this.level], d = Math.min(L.dpr, devicePixelRatio || 1, Math.max(0.6, Math.sqrt(4.5e6 / (w * h)))), W = Math.max(1, Math.round(w * d)), H = Math.max(1, Math.round(h * d))
    this.r.setPixelRatio(d); this.r.setSize(w, h, false)
    for (const x of [this.rt, ...this.down, ...this.up]) x?.dispose()
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: L.aa })
    const mk = (i: number) => new THREE.WebGLRenderTarget(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1)), { type: THREE.HalfFloatType, depthBuffer: false })
    this.down = L.glow ? Array.from({ length: MIPS }, (_, i) => mk(i)) : []; this.up = L.glow ? Array.from({ length: MIPS - 1 }, (_, i) => mk(i)) : []
  }
  private go(m: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null) { m.uniforms.t.value = from.texture; m.uniforms.px.value.set(1 / from.width, 1 / from.height); this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam) }
  /** Colors split apart at the edges for a moment after a hard hit. */
  set kick(k: number) { this.last.uniforms.kick.value = k }
  set mood(o: { shade: string; dark: number }) { this.last.uniforms.shade.value.set(o.shade); this.last.uniforms.dark.value = o.dark }
  /** Gets everything in a scene ready to draw, so nothing stutters the first time it shows up. */
  prepare(s: THREE.Scene, c: THREE.Camera) { this.r.setRenderTarget(this.rt); this.r.compile(s, c); this.r.setRenderTarget(null) }
  render(s: THREE.Scene, c: THREE.Camera) {
    const r = this.r
    r.setRenderTarget(this.rt); r.render(s, c)
    const shadows = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false
    if (this.down.length) {
      this.go(this.first, this.rt, this.down[0])
      for (let i = 1; i < MIPS; i++) this.go(this.half, this.down[i - 1], this.down[i])
      for (let i = MIPS - 2; i >= 0; i--) { this.grow.uniforms.b.value = this.down[i].texture; this.go(this.grow, i === MIPS - 2 ? this.down[MIPS - 1] : this.up[i + 1], this.up[i]) }
      this.last.uniforms.b.value = this.up[0].texture
    }
    this.last.uniforms.glow.value = this.down.length ? 0.48 : 0; this.last.uniforms.time.value = (performance.now() / 40) % 97
    this.go(this.last, this.rt, null); r.shadowMap.autoUpdate = shadows
  }
  // ---- keep it smooth ----
  private slow = 0; private n = 0
  /** Call once a frame during fights. Returns true when it changed how sharp the picture is. */
  watch(dt: number) {
    if (dt > 0.09) return false
    this.n++; if (dt > 1 / 48) this.slow++
    if (this.n < 90) return false
    const bad = this.slow > 40; this.n = this.slow = 0
    if (!bad || this.level >= LEVELS.length - 1) return false
    this.level++; try { localStorage.setItem('rippr.detail', String(this.level)) } catch { /* private mode */ }
    return true
  }
}
