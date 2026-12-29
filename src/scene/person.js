import * as THREE from 'three'
import { createCharacter } from './character.js'

export const createMe = ({ screen }) => {
  const V3 = THREE.Vector3
  const me = createCharacter({ skin: '#d99f79', hair: "#26222b", hairStyle: "flow", beard: 'none', glasses: false, eyes: 'calm', eyeColor: '#4a2c1a', hat: 'none', shirt: '#131419', tee: true, over: 'none', legs: 'shorts', legColor: '#6f7355', boots: '#eceae4', gloves: false, scarf: 'none', bag: false, rod: false, height: 1.04, width: .98, face: { blush: .7 } })
  const box = (w, h, d, r = .006) => { const s = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r; s.absarc(a, b, r * 2, 0, Math.PI / 2); s.absarc(-a, b, r * 2, Math.PI / 2, Math.PI); s.absarc(-a, -b, r * 2, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r * 2, Math.PI * 1.5, Math.PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelSize: .002, bevelThickness: .002, bevelSegments: 2, curveSegments: 6 }); g.rotateX(-Math.PI / 2); return g }
  const alu = new THREE.MeshStandardMaterial({ color: 0xb9c0cc, metalness: .9, roughness: .34 }), ink = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: .5 })
  const lap = new THREE.Group(), lid = new THREE.Group(), piece = (to, g, m, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; to.add(o); return o }
  piece(lap, box(.33, .010, .225), alu); piece(lap, box(.28, .001, .10), ink, 0, .0125, -.03); lid.position.set(0, .012, .118); lap.add(lid)
  piece(lid, box(.33, .007, .225), alu, 0, 0, -.115).rotation.x = 0
  piece(lid, new THREE.PlaneGeometry(.30, .195), screen, 0, -.004, -.115).rotation.x = Math.PI / 2
  const logo = piece(lid, new THREE.CircleGeometry(.026, 32), new THREE.MeshStandardMaterial({ color: 0xffc83d, emissive: 0xffa61e, emissiveIntensity: .5, roughness: .4 }), 0, .0098, -.115); logo.rotation.x = -Math.PI / 2
  lid.rotation.x = 2.3

  const pad = new THREE.Group(), shell = new THREE.MeshPhysicalMaterial({ color: 0xf2f4f8, roughness: .38, clearcoat: .4 })
  { const s = new THREE.Shape(); s.moveTo(-.055, .050); s.lineTo(.055, .050); s.bezierCurveTo(.100, .056, .118, .030, .126, -.010); s.bezierCurveTo(.136, -.055, .134, -.092, .112, -.094); s.bezierCurveTo(.088, -.096, .080, -.044, .056, -.036); s.lineTo(-.056, -.036)
    s.bezierCurveTo(-.080, -.044, -.088, -.096, -.112, -.094); s.bezierCurveTo(-.134, -.092, -.136, -.055, -.126, -.010); s.bezierCurveTo(-.118, .030, -.100, .056, -.055, .050)
    const g = new THREE.ExtrudeGeometry(s, { depth: .020, bevelSize: .011, bevelThickness: .013, bevelSegments: 6, curveSegments: 18 }); g.translate(0, 0, -.01); piece(pad, g, shell)
    piece(pad, new THREE.BoxGeometry(.078, .044, .004), shell, 0, .030, .0235); const bar = new THREE.MeshStandardMaterial({ color: 0x2f7bff, emissive: 0x2f7bff, emissiveIntensity: 2 })
    for (const q of [-1, 1]) {
      piece(pad, new THREE.BoxGeometry(.003, .046, .005), bar, q * .043, .030, .0235)
      const st = new THREE.Group(); st.position.set(q * .040, -.014, .022); pad.add(st); piece(st, new THREE.CylinderGeometry(.017, .019, .006, 28), ink).rotation.x = Math.PI / 2; piece(st, new THREE.CylinderGeometry(.0065, .0065, .018, 14), ink, 0, 0, .009).rotation.x = Math.PI / 2
      const top = piece(st, new THREE.CylinderGeometry(.0135, .0125, .006, 28), ink, 0, 0, .019); top.rotation.x = Math.PI / 2; (pad.userData.sticks ??= []).push(st)
      piece(pad, new THREE.CapsuleGeometry(.009, .034, 6, 12), ink, q * .083, .058, .002).rotation.z = Math.PI / 2 - q * .15
    }
    for (const [i, c] of [0x35c7a5, 0xff5a5f, 0x5a8dff, 0xf08ac8].entries()) { const a = Math.PI / 2 - i * Math.PI / 2; piece(pad, new THREE.CylinderGeometry(.0078, .0078, .008, 20), new THREE.MeshStandardMaterial({ color: c, roughness: .35 }), .084 + Math.cos(a) * .017, .022 + Math.sin(a) * .017, .024).rotation.x = Math.PI / 2 }
    piece(pad, new THREE.BoxGeometry(.036, .011, .006), ink, -.084, .022, .024); piece(pad, new THREE.BoxGeometry(.011, .036, .006), ink, -.084, .022, .024) }

  const art = document.createElement('canvas'); art.width = 224; art.height = 256
  { const c = art.getContext('2d'); c.scale(2, 2)
    c.fillStyle = '#1970DB'; c.fill(new Path2D('M60.9333 49.4697C59.9109 50.5096 59.783 52.1379 60.6302 53.326L111.624 124.834C112.568 126.158 111.626 128 110.004 128L2.03109 127.999C0.930868 127.999 0.0389666 127.104 0.0389666 125.999V2.01791C0.0389666 0.912878 0.930881 0.0170803 2.03111 0.017086L104.785 0.0176236C106.554 0.0176329 107.445 2.16021 106.203 3.42427L60.9333 49.4697ZM47.9202 66.7967C47.1989 65.7871 45.7455 65.6749 44.8792 66.5621L19.4058 92.6506C19.0406 93.0247 18.836 93.5277 18.836 94.0516V106.656C18.836 107.761 19.7279 108.657 20.8282 108.657H73.9411C75.5634 108.657 76.5054 106.814 75.5598 105.49L47.9202 66.7967Z'))
    c.fillStyle = '#53ABF3'; c.fill(new Path2D('M104.616 0H1.99213C0.891908 0 0 0.895802 0 2.00083V107.723C0 109.517 2.17107 110.405 3.41854 109.119L106.042 3.39755C107.273 2.12995 106.379 0 104.616 0Z')) }
  const mark = new THREE.CanvasTexture(art); mark.colorSpace = THREE.SRGBColorSpace; mark.anisotropy = 8
  const print = new THREE.MeshStandardMaterial({ map: mark, transparent: true, alphaTest: .3, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })
  logo.geometry = new THREE.PlaneGeometry(.056, .064); logo.material = print
  const hips = me.children.find(o => o.isBone), chest = hips.children.filter(o => o.isBone).sort((a, b) => b.position.y - a.position.y)[0]
  const word = document.createElement('canvas'); word.width = 512; word.height = 128
  const write = () => { const c = word.getContext('2d'); c.clearRect(0, 0, 512, 128); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 98px Gabarito,sans-serif'; c.fillText('Kohi-Labs', 256, 68, 500) }
  write()
  const wordMap = new THREE.CanvasTexture(word); wordMap.colorSpace = THREE.SRGBColorSpace; wordMap.anisotropy = 8
  document.fonts?.load('800 98px Gabarito').then(() => { write(); wordMap.needsUpdate = true }, () => {})
  const ink2 = print.clone(); ink2.map = wordMap
  const patch = new THREE.PlaneGeometry(.212, .053, 24, 4), q = patch.attributes.position
  for (let i = 0; i < q.count; i++) q.setZ(i, .1016 - 3.4 * q.getX(i) ** 2 - Math.max(q.getY(i) + .03, 0) * .2) // the front of the shirt, measured
  patch.computeVertexNormals(); const badge = new THREE.Mesh(patch, ink2); badge.position.set(0, .23, 0); chest.add(badge)

  const palm = new THREE.Group(), props = { laptop: lap, pad, hold: palm }, POSE = { laptop: 'desk', pad: 'gamepad', hold: 'present' }
  lap.position.set(0, -.012, 0); lap.rotation.x = .06; pad.scale.setScalar(1.06); pad.rotation.x = -.75; pad.position.set(0, .038, .036)
  const holders = Object.fromEntries(Object.entries(props).map(([k, o]) => { const g = new THREE.Group(); g.add(o); return [k, g] }))
  me.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
  let now = '', busy = 0, t = 0
  const act = me.userData
  act.lookAt = new V3(0, 1.2, 9)
  Object.assign(act, {
    prop: 'laptop', gaze: act.lookAt, palm,
    wave: () => { if (act.prop === 'hold') return; now = ''; busy = act.pose('hello'); act.face('laugh') },
    update(dt, calm) {
      t += dt; busy -= dt
      if (busy <= 0 && now !== act.prop) { now = act.prop; act.hold(holders[now]); act.pose(POSE[now], { loop: true }); if (calm) for (let i = 0; i < 60; i++) act.animate(.016, 0, false) }
      for (const [i, st] of pad.userData.sticks.entries()) st.rotation.set(Math.sin(t * 3.1 + i * 2) * .28, Math.cos(t * 2.3 + i) * .28, 0)
      act.animate(calm ? 0 : dt, 0, false)
    }
  })
  return me
}
