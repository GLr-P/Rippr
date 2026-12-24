// The light and weather of every bowl.
import * as THREE from 'three'

export interface Mood { lamp: string; left: string; right: string; strip: string; dark: string; air: 'dust' | 'snow' | 'rain' | 'embers' | 'drips' }
export const MOODS: Record<string, Mood> = {
  classic: { lamp: '#ffdcae', left: '#2a62ff', right: '#ff6a2a', strip: '#2f7bff', dark: '#05070d', air: 'dust' },
  bumpers: { lamp: '#ffd0ea', left: '#ff2090', right: '#18d0ff', strip: '#ff2fa0', dark: '#0a0412', air: 'dust' },
  ice: { lamp: '#d4efff', left: '#2a90ff', right: '#7a50ff', strip: '#48ccff', dark: '#030a12', air: 'snow' },
  scrap: { lamp: '#ffc68a', left: '#8fd010', right: '#ff6a1a', strip: '#a6f016', dark: '#060803', air: 'embers' },
  drain: { lamp: '#bdf7de', left: '#10d898', right: '#1a60ff', strip: '#18f5a8', dark: '#020b0a', air: 'drips' },
  roof: { lamp: '#c4d6ff', left: '#7a3cff', right: '#2f7aff', strip: '#8a4dff', dark: '#05050f', air: 'rain' },
  foundry: { lamp: '#ffa866', left: '#ff3208', right: '#ff8a1a', strip: '#ff4a0a', dark: '#0b0402', air: 'embers' },
  cup: { lamp: '#ffeac0', left: '#ffa814', right: '#e01440', strip: '#ffb81c', dark: '#0a0305', air: 'dust' },
}

/** A color brighter than the screen can show, so it glows. */
export const hdr = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k)

const KIND = {
  dust: { n: 90, v: -0.12, drift: 0.35, size: 0.06, k: 1.1, h: 9 }, snow: { n: 150, v: -1.1, drift: 0.6, size: 0.1, k: 1.2, h: 12 },
  embers: { n: 80, v: 1.5, drift: 0.8, size: 0.09, k: 5, h: 9 }, rain: { n: 170, v: -26, drift: 0, size: 0.7, k: 0.5, h: 16 }, drips: { n: 46, v: -15, drift: 0, size: 0.35, k: 0.9, h: 16 },
}
/** Dust in the lamp light, snow, rain, or sparks off hot metal. Moves on the graphics card. */
export class Air {
  mesh: THREE.LineSegments | THREE.Points
  private mat: THREE.ShaderMaterial
  constructor(m: Mood) {
    const K = KIND[m.air], line = m.air === 'rain' || m.air === 'drips', p: number[] = [], e: number[] = []
    for (let i = 0; i < K.n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 14, y = Math.random() * K.h, s = Math.random(); for (let j = 0; j < (line ? 2 : 1); j++) { p.push(Math.cos(a) * r, y, Math.sin(a) * r); e.push(s, j) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 2))
    const c = m.air === 'embers' ? hdr('#ff7a1c', K.k) : hdr(m.lamp, K.k)
    this.mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, c: { value: c }, px: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec2 e; uniform float t, px; varying float a;
void main() { vec3 p = position; float h = ${K.h.toFixed(1)}, y = mod(p.y + t * ${K.v.toFixed(2)} * (.7 + e.x * .6), h); a = smoothstep(0., .8, y) * smoothstep(h, h - 2., y); p.y = y ${line ? `+ e.y * ${K.size}` : ''};
p.x += sin(t * .7 + e.x * 40.) * ${K.drift.toFixed(2)}; p.z += cos(t * .6 + e.x * 60.) * ${K.drift.toFixed(2)}; a *= smoothstep(14., 8., length(p.xz)) * (.4 + .6 * e.x);
vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; ${line ? '' : `gl_PointSize = px * ${K.size} * (.5 + e.x) / -v.z * 3.;`} }`,
      fragmentShader: `uniform vec3 c; varying float a; void main() { ${line ? 'gl_FragColor = vec4(c, a * .5);' : 'float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c, a * smoothstep(1., .2, d) * .7);'} }`,
    })
    this.mesh = line ? new THREE.LineSegments(g, this.mat) : new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; this.mesh.position.y = 0.2; this.mesh.renderOrder = 3
  }
  update(t: number, h: number) { this.mat.uniforms.t.value = t; this.mat.uniforms.px.value = h }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose() }
}
