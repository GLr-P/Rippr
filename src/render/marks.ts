// What a fight leaves behind and the streaks it draws: scratches that glow and cool down, scorch marks, weapon sweeps, hit flares.
import * as THREE from 'three'

const TAU = Math.PI * 2
const bowlY = 'float r = min(length(p.xz), 7.68); p.y = .026 * r * r'

/** Scratches and burns on the bowl. One mesh; the oldest marks get replaced. */
export class Scars {
  mesh: THREE.Mesh
  private n = 0; private N = 420; private geo = new THREE.BufferGeometry(); private mat: THREE.ShaderMaterial
  private pos: THREE.BufferAttribute; private inf: THREE.BufferAttribute; private from = 1e9; private to = -1
  constructor() {
    const uv = new Float32Array(this.N * 8), ix: number[] = []
    for (let i = 0; i < this.N; i++) { uv.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); const q = i * 4; ix.push(q, q + 2, q + 1, q, q + 3, q + 2) }
    this.pos = new THREE.BufferAttribute(new Float32Array(this.N * 12), 3); this.inf = new THREE.BufferAttribute(new Float32Array(this.N * 12).fill(-99), 3)
    this.geo.setAttribute('position', this.pos); this.geo.setAttribute('inf', this.inf); this.geo.setAttribute('q', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(ix)
    this.mat = new THREE.ShaderMaterial({
      uniforms: { now: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: `attribute vec3 inf; attribute vec2 q; varying vec2 u; varying vec3 i; void main() { u = q; i = inf; vec3 p = position; ${bowlY} + .035; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      // inf: when it was made, how hot, and whether it's a burn (1) or a scratch (0). Color is already multiplied by alpha.
      fragmentShader: `uniform float now; varying vec2 u; varying vec3 i; void main() {
float age = now - i.x; if (age > 16.) discard; float fade = smoothstep(16., 9., age), heat = i.y * exp(-age * (i.z > .5 ? 1.5 : 1.1));
float a = i.z > .5 ? smoothstep(1., .25, length(u) + .13 * sin(atan(u.y, u.x) * 7. + i.x * 9.)) : smoothstep(1., .55, abs(u.y)) * smoothstep(1., .3, abs(u.x));
vec3 c = mix(vec3(1., .12, .01), vec3(1., .62, .2), clamp(heat, 0., 1.)) * heat * 3.4 * (i.z > .5 ? a * a : a);
gl_FragColor = vec4(c * fade, a * fade * (i.z > .5 ? .62 : .5)); }`,
    })
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 0
  }
  private put(x: number, z: number, dx: number, dz: number, l: number, w: number, now: number, heat: number, burn: number) {
    if (Math.hypot(x, z) > 9) return
    const i = this.n++ % this.N, ax = dx * l, az = dz * l, bx = -dz * w, bz = dx * w
    ;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([p, q], k) => { this.pos.setXYZ(i * 4 + k, x + ax * p + bx * q, 0, z + az * p + bz * q); this.inf.setXYZ(i * 4 + k, now, heat, burn) })
    this.from = Math.min(this.from, i); this.to = Math.max(this.to, i)
  }
  scratch(x: number, z: number, ang: number, len: number, now: number, heat = 1) { this.put(x, z, Math.cos(ang), Math.sin(ang), len, 0.035 + Math.random() * 0.035, now, heat, 0) }
  burn(x: number, z: number, r: number, now: number, heat = 1) { this.put(x, z, 1, 0, r, r, now, heat, 1) }
  update(now: number) {
    this.mat.uniforms.now.value = now
    if (this.to < 0) return
    for (const a of [this.pos, this.inf]) { a.clearUpdateRanges(); a.addUpdateRange(this.from * 12, (this.to - this.from + 1) * 12); a.needsUpdate = true }
    this.from = 1e9; this.to = -1
  }
  dispose() { this.geo.dispose(); this.mat.dispose() }
}

/** The bright arc a blade draws behind it when it swings fast. */
export class Sweep {
  group = new THREE.Group()
  private mat: THREE.ShaderMaterial; private geo: THREE.BufferGeometry; private k = 0
  constructor(tips: { r: number; a: number }[], color: THREE.Color) {
    const p: number[] = [], q: number[] = [], ix: number[] = [], N = 22, span = Math.min(1.9, (TAU / Math.max(1, tips.length)) * 0.85)
    for (const t of tips) { const b = p.length / 3; for (let i = 0; i <= N; i++) { const u = i / N; for (const e of [0, 1]) { const r = e ? t.r : Math.max(1, t.r * 0.62); p.push(r, t.a, u * span); q.push(u, e) } } for (let i = 0; i < N; i++) ix.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2) }
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.geo.setAttribute('q', new THREE.Float32BufferAttribute(q, 2)); this.geo.setIndex(ix)
    this.mat = new THREE.ShaderMaterial({
      uniforms: { c: { value: color }, dir: { value: 1 }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute vec2 q; uniform float dir; varying vec2 u; void main() { u = q; float a = position.y - dir * position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(a) * position.x, 0., sin(a) * position.x, 1.); }',
      fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 u; void main() { float b = clamp(1. - u.x, 0., 1.), a = b * b * smoothstep(0., .9, u.y) * (.35 + .65 * smoothstep(.72, 1., u.y)); gl_FragColor = vec4(mix(c, vec3(2.4), .6 * smoothstep(.8, 1., u.y) * b) * a * k, 1.); }',
    })
    const m = new THREE.Mesh(this.geo, this.mat); m.frustumCulled = false; m.renderOrder = 2; this.group.add(m)
  }
  /** speed: how fast the weapon turns, in radians a second. */
  update(speed: number, on: boolean, dt: number) { const want = on ? Math.min(1, Math.max(0, (Math.abs(speed) - 2) / 4)) : 0; this.k += (want - this.k) * Math.min(1, dt * 10); this.mat.uniforms.k.value = this.k; if (speed) this.mat.uniforms.dir.value = Math.sign(speed); this.group.visible = this.k > 0.02 }
  dispose() { this.geo.dispose(); this.mat.dispose() }
}

/** A short bright star where two tops meet, always turned to the camera. */
export class Flares {
  group = new THREE.Group()
  private list: { m: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; t: number; s: number }[] = []; private geo = new THREE.PlaneGeometry(2, 2); private i = 0
  constructor() {
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, k: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main() { u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 u; void main() { vec2 a = abs(u); float d = length(u), e = smoothstep(1., .2, d); float s = (.012 / (a.y + .012) * pow(max(0., 1. - a.x), 2.) + .012 / (a.x + .012) * pow(max(0., 1. - a.y * 1.5), 2.)) + .5 * exp(-d * 9.); gl_FragColor = vec4((c * s + vec3(1.) * exp(-d * 16.)) * e * k, 1.); }' }))
      m.visible = false; m.renderOrder = 4; m.frustumCulled = false; this.group.add(m); this.list.push({ m, t: 1, s: 1 })
    }
  }
  add(x: number, y: number, z: number, s: number, c: THREE.Color) { const q = this.list[this.i++ % this.list.length]; q.t = 0; q.s = s; q.m.position.set(x, y, z); q.m.material.uniforms.c.value.copy(c); q.m.userData.roll = Math.random() * 1.2 - 0.6; q.m.visible = true }
  update(dt: number, cam: THREE.Camera) { for (const q of this.list) { if (!q.m.visible) continue; q.t += dt / 0.2; if (q.t >= 1) { q.m.visible = false; continue } q.m.quaternion.copy(cam.quaternion); q.m.rotateZ(q.m.userData.roll); q.m.scale.setScalar(q.s * (0.5 + 0.7 * q.t)); q.m.material.uniforms.k.value = 3 * (1 - q.t) ** 2 } }
  dispose() { this.geo.dispose(); for (const q of this.list) q.m.material.dispose() }
}
