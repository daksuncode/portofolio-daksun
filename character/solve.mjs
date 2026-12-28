import * as THREE from '../node_modules/three/build/three.module.js'
import { readFileSync } from 'node:fs'
const src = readFileSync(process.argv[2] + '/src/character.js', 'utf8'), V = (x, y, z) => new THREE.Vector3(x, y, z)
const pick = n => { const m = src.match(new RegExp(`\\b${n} = V\\(([^)]*)\\)`)); return V(...m[1].split(',').map(Number)) }
const S = pick('SHOULDER'), E = pick('ELBOW'), W = pick('WRIST'), D = W.clone().sub(E).normalize()
const fist = W.clone().addScaledVector(D, .066).add(V(-.012, 0, .012)), el = E.clone().sub(S), h = fist.clone().sub(E), q = new THREE.Quaternion(), p = new THREE.Quaternion(), e = new THREE.Euler()
const at = ([a, b, c, d]) => { q.setFromEuler(e.set(a, 0, b)); p.setFromEuler(e.set(c, 0, d)); const elbow = el.clone().applyQuaternion(q).add(S); return [h.clone().applyQuaternion(p).applyQuaternion(q).add(elbow), elbow] }
for (const [name, x, y, z] of [['laptop', .150, .665, .262], ['pad', .112, .700, .250]]) {
  let best = [-.6, -.2, -1.2, 0], score = 1e9, k = .6
  for (let i = 0; i < 60000; i++) { const t = best.map((v, j) => v + (Math.random() - .5) * k * (j === 3 ? .5 : 1)), [f, l] = at(t); const s = f.distanceTo(V(x, y, z)) + .10 * Math.max(l.y - .70, 0) + .05 * Math.abs(l.x - .205) + .012 * Math.abs(t[3]) + (t[2] > -.15 ? 1 : 0); if (s < score) { score = s; best = t } if (i % 6000 === 5999) k *= .5 }
  const [f, l] = at(best); console.log(name, best.map(v => +v.toFixed(3)).join(', '), 'hand', f.toArray().map(v => v.toFixed(3)).join(), 'elbow', l.toArray().map(v => v.toFixed(3)).join())
}
console.log('S', S.toArray(), 'E', E.toArray(), 'W', W.toArray())
const D0 = D.clone(), basis = (d, n) => { const z = n.clone().addScaledVector(d, -n.dot(d)).normalize(); return new THREE.Matrix4().makeBasis(d.clone().normalize(), z, d.clone().normalize().cross(z)) }
const armQ = new THREE.Quaternion().setFromUnitVectors(el.clone().normalize(), V(.74, -.60, .30).normalize()), r3 = v => +v.toFixed(3), ea = new THREE.Euler().setFromQuaternion(armQ)
console.log('hello arm', r3(ea.x), r3(ea.z), 'y', r3(ea.y))
for (const lean of [-.06, .46]) {
  const world = basis(V(lean, 1, .16), V(0, 0, 1)).multiply(basis(D0, V(-1, 0, 0)).invert()), qf = armQ.clone().invert().multiply(new THREE.Quaternion().setFromRotationMatrix(world)), ef = new THREE.Euler().setFromQuaternion(qf)
  console.log('hello fore', lean, r3(ef.x), r3(ef.y), r3(ef.z))
}
