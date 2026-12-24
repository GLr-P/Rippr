// The bowl: a moulded plastic dish with a rim, open pockets, whatever that bowl does, and the floor it stands on.
import * as THREE from 'three'
import type { Arena } from '../../shared/arenas.ts'
import { canvas, rand } from './paint.ts'
import { height } from './fx.ts'
import { MOODS, hdr } from './mood.ts'
import { buildPlace } from './place.ts'

const TAU = Math.PI * 2
const shade = (h: string, k: number) => { const c = new THREE.Color(h); return '#' + (k < 0 ? c.lerp(new THREE.Color('#000'), -k) : c.lerp(new THREE.Color('#fff'), k)).getHexString() }
const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }

function bowlFace(id: string, A: Arena) {
  const S = 1024, [c, g] = canvas(S), r = rand(id.length * 97 + 5), M = S / 2, u = S / 20.6
  g.fillStyle = A.color; g.fillRect(0, 0, S, S)
  const ring = (d: number, w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w * u; g.beginPath(); g.arc(M, M, d * u, 0, TAU); g.stroke() }
  const lo = shade(A.color, -0.22), hi = shade(A.color, 0.16)
  // Moulded steps.
  ring(9.3, 0.9, lo); ring(6.4, 0.12, lo); ring(6.55, 0.06, hi); ring(3.2, 0.12, lo); ring(3.35, 0.06, hi)
  if (id === 'classic') { g.fillStyle = A.rim; for (let i = 0; i < 6; i++) { g.save(); g.translate(M, M); g.rotate((i / 6) * TAU + 0.52); g.beginPath(); g.moveTo(4.4 * u, -0.28 * u); g.lineTo(5.5 * u, 0); g.lineTo(4.4 * u, 0.28 * u); g.fill(); g.restore() } }
  if (id === 'bumpers') { const cs = ['#ffd21f', '#2ad0e0', '#ffffff']; for (let i = 0; i < 12; i++) { g.fillStyle = cs[i % 3]; g.save(); g.translate(M, M); g.rotate((i / 12) * TAU); g.beginPath(); g.moveTo(1.2 * u, 0); g.lineTo(2.9 * u, -0.42 * u); g.lineTo(2.9 * u, 0.42 * u); g.fill(); g.restore() } for (const [x, y] of A.posts ?? []) { g.fillStyle = lo; g.beginPath(); g.arc(M + x * 1.25 * u, M + y * 1.25 * u, 1.2 * u, 0, TAU); g.fill() } }
  if (id === 'ice') { ring(3.3, 0.22, '#d4323c'); ring(6.5, 0.22, '#2f6fc0'); g.fillStyle = '#2f6fc0'; g.beginPath(); g.arc(M, M, 0.4 * u, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 70; i++) { g.lineWidth = 1 + r() * 1.6; const a = r() * TAU, d = r() * 9 * u; g.beginPath(); g.arc(M + Math.cos(a) * d, M + Math.sin(a) * d, (2 + r() * 6) * u, a, a + 0.3 + r() * 0.5); g.stroke() } }
  if (id === 'scrap') { for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 8.6 * u; g.fillStyle = i % 2 ? 'rgba(60,34,18,.35)' : 'rgba(214,130,60,.3)'; g.beginPath(); g.ellipse(M + Math.cos(a) * d, M + Math.sin(a) * d, (0.4 + r()) * u, (0.3 + r() * 0.6) * u, a, 0, TAU); g.fill() } g.fillStyle = lo; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.beginPath(); g.arc(M + Math.cos(a) * 7.9 * u, M + Math.sin(a) * 7.9 * u, 0.13 * u, 0, TAU); g.fill() } }
  if (id === 'drain') { g.strokeStyle = 'rgba(190,240,230,.5)'; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { g.lineWidth = (0.1 + r() * 0.14) * u; g.beginPath(); for (let k = 0; k <= 40; k++) { const a = (i / 9) * TAU + k * 0.07, d = (1.4 + k * 0.17) * u; g.lineTo(M + Math.cos(a) * d, M + Math.sin(a) * d) } g.stroke() } g.fillStyle = '#0c2a28'; g.beginPath(); g.arc(M, M, 1.05 * u, 0, TAU); g.fill(); g.fillStyle = A.rim; for (let i = -2; i <= 2; i++) g.fillRect(M - 0.95 * u, M + i * 0.4 * u - 0.07 * u, 1.9 * u, 0.14 * u) }
  if (id === 'roof') { g.fillStyle = A.rim; for (let i = 0; i < 4; i++) { g.save(); g.translate(M, M); g.rotate((i / 4) * TAU); g.fillRect(3.9 * u, -0.16 * u, 4.4 * u, 0.32 * u); g.restore() } g.font = `900 ${3.4 * u}px Archivo, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', M, M + 0.15 * u) }
  if (id === 'foundry') { const q = g.createRadialGradient(M, M, 0, M, M, 2.6 * u); q.addColorStop(0, '#fff2b0'); q.addColorStop(0.35, '#ffa51f'); q.addColorStop(0.8, '#d8330a'); q.addColorStop(1, 'rgba(120,20,5,0)'); g.fillStyle = q; g.beginPath(); g.arc(M, M, 2.6 * u, 0, TAU); g.fill(); for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#e8a81a' : '#1a1b1f'; g.beginPath(); g.arc(M, M, 3.2 * u, (i / 24) * TAU, ((i + 1) / 24) * TAU); g.arc(M, M, 2.75 * u, ((i + 1) / 24) * TAU, (i / 24) * TAU, true); g.fill() } }
  if (id === 'cup') { ring(6.5, 0.18, A.rim); ring(3.25, 0.18, A.rim); g.fillStyle = A.rim; g.save(); g.translate(M, M); for (let i = 0; i < 5; i++) { g.rotate(TAU / 5); g.beginPath(); g.moveTo(0, -2.5 * u); g.lineTo(0.62 * u, -0.8 * u); g.lineTo(-0.62 * u, -0.8 * u); g.fill() } g.restore() }
  // Darker towards the rim, so the dish reads as deep.
  const deep = g.createRadialGradient(M, M, 2 * u, M, M, 9.8 * u); deep.addColorStop(0, 'rgba(0,0,0,0)'); deep.addColorStop(1, id === 'ice' ? 'rgba(20,70,110,.3)' : 'rgba(0,0,0,.42)'); g.fillStyle = deep; g.fillRect(0, 0, S, S)
  // Marks from earlier battles.
  if (id !== 'ice') { g.strokeStyle = 'rgba(255,255,255,.14)'; for (let i = 0; i < 60; i++) { g.lineWidth = 0.6 + r() * 1.4; const a = r() * TAU, d = r() * 7 * u; g.beginPath(); g.arc(M + Math.cos(a) * d * 0.4, M + Math.sin(a) * d * 0.4, (1.5 + r() * 6) * u, a, a + 0.15 + r() * 0.45); g.stroke() } }
  return tex(c)
}

/** Strips of light set into the bowl, and whatever else in it glows. */
function glowFace(id: string, A: Arena) {
  const S = 1024, [c, g] = canvas(S), M = S / 2, u = S / 20.6, L = MOODS[id].strip
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S)
  const ring = (d: number, w: number, a = 1) => { g.globalAlpha = a; g.strokeStyle = L; g.lineWidth = w * u; g.beginPath(); g.arc(M, M, d * u, 0, TAU); g.stroke(); g.globalAlpha = 1 }
  ring(6.47, 0.5, 0.05); ring(3.27, 0.5, 0.05); ring(6.47, 0.11); ring(3.27, 0.09)
  if (id === 'classic') { g.fillStyle = L; for (let i = 0; i < 6; i++) { g.save(); g.translate(M, M); g.rotate((i / 6) * TAU + 0.52); g.beginPath(); g.moveTo(4.4 * u, -0.28 * u); g.lineTo(5.5 * u, 0); g.lineTo(4.4 * u, 0.28 * u); g.fill(); g.restore() } }
  if (id === 'foundry') { const q = g.createRadialGradient(M, M, 0, M, M, 2.6 * u); q.addColorStop(0, '#ffd070'); q.addColorStop(0.35, '#ff7a14'); q.addColorStop(0.8, '#a01c04'); q.addColorStop(1, 'rgba(60,8,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(M, M, 2.6 * u, 0, TAU); g.fill() }
  return tex(c)
}

function floorFace(id: string, A: Arena) {
  const S = 1024, [c, g] = canvas(S), r = rand(id.length * 31 + 2), lo = shade(A.floor, -0.18), hi = shade(A.floor, 0.12)
  g.fillStyle = A.floor; g.fillRect(0, 0, S, S)
  const specks = (n: number, a: string, b: string) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? a : b; g.globalAlpha = 0.4; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3) } g.globalAlpha = 1 }
  if (id === 'classic') { specks(5000, lo, hi); g.strokeStyle = lo; g.lineWidth = 5; for (const v of [0.12, 0.88]) { g.beginPath(); g.moveTo(S * v, 0); g.lineTo(S * v, S); g.stroke() } }
  if (id === 'bumpers') { const cs = ['#ffd21f', '#2ad0e0', '#ff5fa8', '#7dff1f']; for (let i = 0; i < 240; i++) { g.save(); g.translate(r() * S, r() * S); g.rotate(r() * TAU); g.fillStyle = cs[i % 4]; if (i % 3 === 0) g.fillRect(-16, -3, 32, 6); else if (i % 3 === 1) { g.beginPath(); g.moveTo(0, -11); g.lineTo(10, 8); g.lineTo(-10, 8); g.fill() } else { g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill() } g.restore() } }
  if (id === 'ice') { g.strokeStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 160; i++) { g.lineWidth = 0.5 + r() * 2; g.beginPath(); g.arc(r() * S, r() * S, 80 + r() * 300, r() * TAU, r() * TAU + 0.4); g.stroke() } }
  if (id === 'scrap') { specks(7000, lo, hi); for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#3f342b' : '#7a6650'; g.beginPath(); g.ellipse(r() * S, r() * S, 8 + r() * 40, 5 + r() * 18, r() * 3, 0, TAU); g.fill() } }
  if (id === 'drain') { const b = S / 10; for (let y = 0; y < 10; y++) for (let x = -1; x < 6; x++) { g.fillStyle = r() < 0.5 ? A.floor : lo; g.fillRect((x + (y % 2) / 2) * b * 2 + 3, y * b + 3, b * 2 - 6, b - 6) } }
  if (id === 'roof') { specks(9000, lo, hi); g.strokeStyle = lo; g.lineWidth = 8; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, (S * i) / 5); g.lineTo(S, (S * i) / 5); g.stroke() } }
  if (id === 'foundry') { const b = S / 8; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? A.floor : hi; g.fillRect(x * b + 2, y * b + 2, b - 4, b - 4); g.fillStyle = lo; for (const [q, w] of [[14, 14], [b - 14, 14], [14, b - 14], [b - 14, b - 14]]) { g.beginPath(); g.arc(x * b + q, y * b + w, 4, 0, TAU); g.fill() } } }
  if (id === 'cup') { for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? A.floor : lo; g.beginPath(); g.moveTo(S / 2, S / 2); g.arc(S / 2, S / 2, S, (i / 40) * TAU, ((i + 1) / 40) * TAU); g.fill() } }
  return tex(c)
}

export interface Arena3D { group: THREE.Group; bowl: THREE.Group; tilt(t: number): void; tick(t: number, lite: boolean): void; dispose(): void }
export function buildArena(id: string, A: Arena): Arena3D {
  const group = new THREE.Group(), bowl = new THREE.Group(), trash: { dispose(): void }[] = []
  group.add(bowl)
  const add = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = bowl, cast = true) => { const x = new THREE.Mesh(g, m); x.receiveShadow = true; x.castShadow = cast; to.add(x); trash.push(g, m); return x }
  const gloss = id === 'ice' ? { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 } : { roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }

  // Inside of the bowl.
  const prof = Array.from({ length: 40 }, (_, i) => new THREE.Vector2((i / 39) * 7.72, height((i / 39) * 7.72)))
  const inner = new THREE.LatheGeometry(prof, 96), p = inner.attributes.position, uv = inner.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 16.48 + 0.5, -p.getZ(i) / 16.48 + 0.5)
  const face = bowlFace(id, A), lit = glowFace(id, A); trash.push(face, lit)
  add(inner, new THREE.MeshPhysicalMaterial({ map: face, color: id === 'ice' ? '#5f7f92' : id === 'cup' ? '#c8c8c8' : '#9a9a9a', side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: lit, emissiveIntensity: id === 'foundry' ? 1.9 : 1.5, ...gloss }), bowl, false)

  // Rim, all the way round, cut open where the pockets are.
  const low = id === 'roof' ? 0.45 : 1, step = A.pockets ? TAU / A.pockets : TAU, W = A.pocketW ?? 0
  const wall = [[9.6, 0], [9.78, 0.12], [9.95, 0.45], [10.08, 0.85], [10.25, 1.02], [10.6, 1.05], [11.1, 1.02], [11.35, 0.86], [11.45, 0.5], [11.5, -2.3]], open = [[9.6, 0], [9.78, 0.02], [9.95, 0.03], [10.08, 0.02], [10.25, 0], [10.6, -0.12], [11.1, -0.36], [11.35, -0.56], [11.45, -0.72], [11.5, -2.3]]
  const base = height(7.68), N = 288, Q = 0.8, v: number[] = [], ix: number[] = [], cs: number[] = [], cr = new THREE.Color(A.rim), cp = new THREE.Color(shade(A.rim, -0.55))
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU
    let k = 0
    if (A.pockets) { const d = Math.abs(((a + (A.pocketTurn ?? 0)) % step) - step / 2); k = 1 - Math.min(1, Math.max(0, (d - W) / 0.05)) }
    wall.forEach(([r, y], j) => { const o = open[j], R = r + (o[0] - r) * k, Y = base + y * low * (1 - k) + o[1] * k; v.push(Math.cos(a) * R * Q, j === 9 ? -0.35 : Y, Math.sin(a) * R * Q); const c = cr.clone().lerp(cp, k); cs.push(c.r, c.g, c.b) })
  }
  const L = wall.length
  for (let i = 0; i < N; i++) for (let j = 0; j < L - 1; j++) { const q = i * L + j; ix.push(q, q + 1, q + L, q + 1, q + L + 1, q + L) }
  const rim = new THREE.BufferGeometry(); rim.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); rim.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); rim.setIndex(ix); rim.computeVertexNormals()
  add(rim, new THREE.MeshPhysicalMaterial({ vertexColors: true, color: id === 'cup' ? '#b0b0b0' : '#7c7f88', side: THREE.DoubleSide, roughness: id === 'scrap' ? 0.6 : 0.35, metalness: id === 'scrap' || id === 'cup' || id === 'foundry' ? 0.75 : 0, clearcoat: 0.6 }))

  if (A.posts) for (const [x, z, r] of A.posts) {
    const y = height(Math.hypot(x, z))
    add(new THREE.CylinderGeometry(r * 0.92, r * 1.15, 0.9, 32).translate(x, y + 0.45, z), new THREE.MeshPhysicalMaterial({ color: '#f6f3ea', roughness: 0.4, clearcoat: 0.8 }))
    add(new THREE.TorusGeometry(r, 0.13, 12, 36).rotateX(Math.PI / 2).translate(x, y + 0.5, z), new THREE.MeshPhysicalMaterial({ color: '#1b1c20', roughness: 0.8 }))
    add(new THREE.CylinderGeometry(r * 0.78, r * 0.92, 0.16, 32).translate(x, y + 0.98, z), new THREE.MeshStandardMaterial({ color: '#ffd21f', emissive: '#ff9a0a', emissiveIntensity: 2.2, roughness: 0.4 }))
  }
  if (A.spikes) {
    const g = new THREE.ConeGeometry(0.13, 0.55, 8), s = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 1, roughness: 0.3 }), 72), d = new THREE.Object3D()
    for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; d.position.set(Math.cos(a) * 7.86, base + 0.5, Math.sin(a) * 7.86); d.rotation.set(0, -a, Math.PI / 2 - 0.25, 'YXZ'); d.updateMatrix(); s.setMatrixAt(i, d.matrix) }
    s.castShadow = true; bowl.add(s); trash.push(g, s.material as THREE.Material)
  }
  // A light strip round the outside of the bowl, and the light it throws on the floor.
  const strip = new THREE.Mesh(new THREE.TorusGeometry(9.27, 0.07, 8, 128).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: hdr(MOODS[id].strip, 3) })); strip.position.y = 0.25; bowl.add(strip); trash.push(strip.geometry, strip.material)
  const pool = new THREE.Mesh(new THREE.RingGeometry(8.6, 15, 96, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { c: { value: hdr(MOODS[id].strip, 0.26) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; varying vec2 p; void main() { float d = (length(p) - 8.8) / 6.; gl_FragColor = vec4(c, pow(clamp(1. - d, 0., 1.), 3.)); }' })); pool.position.y = -0.73; group.add(pool); trash.push(pool.geometry, pool.material)
  // Four feet, so the bowl stands on the floor.
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; add(new THREE.CylinderGeometry(0.8, 0.95, 0.5, 20).translate(Math.cos(a) * 8.5, -0.5, Math.sin(a) * 8.5), new THREE.MeshStandardMaterial({ color: '#1d1e22', roughness: 0.9 }), group) }
  const ft = floorFace(id, A); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(4, 4); trash.push(ft)
  if (id === 'cup') ft.repeat.set(1, 1)
  const place = buildPlace(id); group.add(place.group)
  const fl = add(new THREE.PlaneGeometry(id === 'roof' ? 28.4 : 130, id === 'roof' ? 28.4 : 130).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ft, color: '#4a4c55', roughness: 0.62, metalness: 0.1 }), group, false)
  fl.position.y = -0.75; fl.renderOrder = -3
  return {
    group, bowl, tick: place.tick,
    tilt(t) { if (A.tilt) { bowl.rotation.z = -Math.cos(t * 0.7) * 0.055; bowl.rotation.x = Math.sin(t * 0.7) * 0.055 } },
    dispose() { place.group.removeFromParent(); for (const x of trash) x.dispose() },
  }
}
