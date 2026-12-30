import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { SKILLS } from '../data.js'
import { createMe } from './person.js'

export const createScene = ({ stage, track, calm, tags, pick, pickSkill, toggleSky, shown, loading, lost }) => {
  const TAU = Math.PI * 2, V3 = THREE.Vector3
  let seed = 7
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647 }

  const gl = new THREE.WebGLRenderer({ powerPreference: 'high-performance' })
  let ratio = Math.min(devicePixelRatio, 1.75, Math.max(1, Math.sqrt(1.25e6 / (innerWidth * innerHeight))))
  gl.setPixelRatio(ratio)
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.autoClear = true
  gl.shadowMap.enabled = true
  gl.shadowMap.type = THREE.PCFShadowMap
  stage.prepend(gl.domElement)

  const scene = new THREE.Scene(), world = new THREE.Group()
  const cam = new THREE.PerspectiveCamera(40, 1, .5, 400), mirror = new THREE.PerspectiveCamera(40, 1, .5, 400)
  scene.add(world); cam.layers.enable(1)

  const NOISE = `
  float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  uniform sampler2D noiseT;
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 u=i.xy+vec2(37.,239.)*i.z+f.xy;vec2 r=textureLod(noiseT,(u+.5)/256.,0.).rg;return mix(r.x,r.y,f.z);}
  float fbm(vec3 p){return .5*n3(p)+.25*n3(p*2.03+7.1)+.125*n3(p*4.12+21.5)+.0625*n3(p*8.36+50.7);}`

  const grain = new Uint16Array(256 * 256 * 4), cells = Float32Array.from({ length: 65536 }, () => rnd())
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    grain[(y * 256 + x) * 4] = THREE.DataUtils.toHalfFloat(cells[y * 256 + x])
    grain[(y * 256 + x) * 4 + 1] = THREE.DataUtils.toHalfFloat(cells[(y + 239) % 256 * 256 + (x + 37) % 256])
  }
  const noiseT = new THREE.DataTexture(grain, 256, 256, THREE.RGBAFormat, THREE.HalfFloatType)
  noiseT.wrapS = noiseT.wrapT = THREE.RepeatWrapping; noiseT.minFilter = noiseT.magFilter = THREE.LinearFilter; noiseT.needsUpdate = true

  const U = { noiseT: { value: noiseT }, time: { value: 0 }, dark: { value: 0 }, sun: { value: new V3(.13, .052, -1).normalize() } }

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform float time,dark;uniform vec3 sun;${NOISE}
    void main(){
      vec3 r=normalize(d);float y=max(r.y,0.),s=max(dot(r,sun),0.),g=smoothstep(-.02,.24,y);
      vec3 day=mix(vec3(.98,.60,.36),vec3(.72,.50,.52),smoothstep(0.,.07,y));day=mix(day,vec3(.07,.20,.56),g);
      day+=vec3(1.,.55,.22)*(pow(s,40.)*.32+pow(s,420.)*1.1)+vec3(1.,.82,.5)*smoothstep(.99955,.99972,s)*9.;
      vec3 nite=mix(vec3(.045,.085,.2),vec3(.006,.014,.055),g);
      nite+=vec3(.5,.62,.9)*(pow(s,60.)*.18+smoothstep(.9994,.99965,s)*2.4);
      nite+=step(.9975,h3(floor(r*170.)))*smoothstep(.42,.05,length(fract(r*170.)-.5))*1.6*smoothstep(.03,.2,y)*.75;
      vec2 p=r.xz/(y+.16);
      float c=smoothstep(.47,.78,fbm(vec3(p*1.15+time*.008,time*.01)))*smoothstep(.015,.14,y);
      day=mix(day,mix(vec3(.93,.72,.6),vec3(1.25,1.2,1.15),smoothstep(.03,.3,y)+pow(s,8.)*.5),c*.8);
      nite=mix(nite,vec3(.035,.05,.11),c*.7);
      gl_FragColor=vec4(mix(day,nite,dark),1.);
    }`
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 32), skyMat)
  sky.frustumCulled = false
  scene.add(sky)

  const pm = new THREE.PMREMGenerator(gl), bare = new THREE.Scene()
  const envs = [0, 1].map(n => { U.dark.value = n; const s = sky.clone(); bare.clear(); bare.add(s); return pm.fromScene(bare, .02, .5, 400).texture })
  U.dark.value = 0
  scene.fog = new THREE.Fog(0xf0c39a, 30, 140)

  const sunlight = new THREE.DirectionalLight(0xffdcb0, 4)
  sunlight.position.set(11, 9, 4.5)
  sunlight.castShadow = true
  sunlight.shadow.mapSize.set(2048, 2048)
  sunlight.shadow.bias = -.0004; sunlight.shadow.normalBias = .025; sunlight.shadow.radius = 3
  Object.assign(sunlight.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 32 })
  scene.add(sunlight)

    const surf = (color, { h = 'fbm(vO*7.)', code = 'diffuseColor.rgb*=mix(.72,1.2,hgt);', bump = .02, vert = '', frag = '', phys, ...o } = {}) => {
    const m = new THREE[phys ? 'MeshPhysicalMaterial' : 'MeshStandardMaterial']({ color, roughness: .85, ...o }), id = [h, code, bump, vert, frag, !!phys].join('|')
    m.onBeforeCompile = s => {
      s.uniforms.time = U.time; s.uniforms.noiseT = U.noiseT
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 own;varying vec3 vO;uniform float time;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=own;${vert}`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO;uniform float time;${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nfloat hgt=${h};${code}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;
          normal=normalize(abs(dt)*normal-sign(dt)*${bump.toFixed(4)}*(dFdx(hgt)*r1+dFdy(hgt)*r2));}${frag}`)
    }
    m.customProgramCacheKey = () => id
    return m
  }
  const wood = (c, axis = 'x') => surf(c, { h: `fbm(vO.${axis === 'x' ? 'xyz*vec3(2.,26.,26.)' : axis === 'y' ? 'xyz*vec3(26.,2.,26.)' : 'xyz*vec3(26.,26.,2.)'})`, code: 'diffuseColor.rgb*=mix(.5,1.3,hgt);', bump: .012, roughness: .78 })
  const M = {
    oak: wood(0x9a6b42), post: wood(0x6d4a30, 'y'), plank: wood(0xb08558, 'z'), white: wood(0xf3eee4, 'y'),
    plaster: surf(0xefe3cc, { h: 'fbm(vO*16.)', code: 'diffuseColor.rgb*=mix(.86,1.06,hgt)*mix(.72,1.,smoothstep(-.35,-.1,vO.y));', bump: .01 }),
    rock: surf(0x80776c, { h: 'fbm(vO*4.)+.35*fbm(vO*17.)', code: 'diffuseColor.rgb*=mix(.45,1.35,hgt*.8);', bump: .07, roughness: .92 }),
    tile: c => surf(c, {
      h: 'abs(sin(vO.z*30.+step(.5,fract(vO.y*7.))*1.57))*.55+fract(-vO.y*14.)*.6',
      code: 'diffuseColor.rgb*=mix(.45,1.1,hgt)*mix(.7,1.3,n3(vec3(floor(vO.y*14.),floor(vO.z*9.55),3.)));', bump: .035, roughness: .72 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xaab2bf, metalness: 1, roughness: .32 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: .5 }),
    cell: surf(0x0a1c4a, { phys: 1, h: '0.', bump: 0, roughness: .22, metalness: .55, clearcoat: 1, clearcoatRoughness: .04,
      code: 'vec2 q=abs(fract(vO.xz*vec2(9.,9.))-.5);float ln=smoothstep(.455,.485,max(q.x,q.y));float bus=smoothstep(.47,.5,abs(fract(vO.x*36.)-.5))*.35;diffuseColor.rgb=mix(diffuseColor.rgb*mix(.7,1.5,n3(floor(vO*9.))),vec3(.55,.6,.68),max(ln,bus));' }),
    win: new THREE.MeshStandardMaterial({ color: 0x33302c, roughness: .12, metalness: .2, emissive: 0xffa84a }),
    bulb: new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffc070 }),
  }

  const add = (to, geo, m, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m)
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n)
  const dummy = new THREE.Object3D(), tint = new THREE.Color()
  const many = (to, geo, m, n, each) => {
    const o = new THREE.InstancedMesh(geo, m, n)
    for (let i = 0; i < n; i++) {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); tint.set(0xffffff)
      each(dummy, i, tint); dummy.updateMatrix(); o.setMatrixAt(i, dummy.matrix); o.setColorAt(i, tint)
    }
    o.receiveShadow = true; o.frustumCulled = false; to.add(o); return o
  }

  const coast = (a, n) => 1 + .07 * Math.sin(a * 3 + n) + .05 * Math.sin(a * 5 + n * 2)
  const beach = surf(0xffffff, {
    h: 'fbm(vO*9.)', bump: .05, roughness: .95,
    code: `float gr=smoothstep(-.13,-.05,vO.y+(hgt-.5)*.09);
      vec3 sand=mix(vec3(.62,.47,.30),vec3(.86,.72,.50),hgt)*mix(.5,1.,smoothstep(-.3,-.235,vO.y));
      vec3 turf=mix(vec3(.10,.17,.035),vec3(.25,.33,.08),fbm(vO*3.));
      diffuseColor.rgb=mix(sand,turf,gr);` })
  const ground = surf(0xffffff, {
    h: 'fbm(vO*9.)', bump: .05, roughness: .95,
    code: `float gr=smoothstep(-.075,-.025,vO.y+(hgt-.5)*.05);
      vec3 sand=mix(vec3(.46,.31,.18),vec3(.80,.62,.40),hgt)*mix(.45,1.,smoothstep(-.2,-.1,vO.y));
      vec3 turf=mix(vec3(.10,.19,.035),vec3(.24,.36,.08),fbm(vO*3.));
      diffuseColor.rgb=mix(sand,turf,gr);` })
  const cliff = surf(0xffffff, {
    h: 'fbm(vO*vec3(3.,6.,3.))+.4*fbm(vO*14.)', bump: .11, roughness: .95,
    code: `float band=n3(vec3(vO.x*.7,vO.y*7.+hgt*1.5,vO.z*.7));
      vec3 soil=mix(vec3(.20,.10,.05),vec3(.46,.25,.13),hgt),stone=mix(vec3(.20,.16,.15),vec3(.56,.46,.40),hgt*.75)*mix(.75,1.15,band);
      diffuseColor.rgb=mix(stone,soil,smoothstep(-.75,-.3,vO.y+(hgt-.5)*.5));` })
  // The islands are small on screen, so their blades have one segment instead of three
  const [blade, stub] = [3, 1].map(parts => {
    const blade = new THREE.PlaneGeometry(.022, .15, 1, parts), p = blade.attributes.position
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) / .15 + .5; p.setXYZ(i, p.getX(i) * (1 - k * .9), k * .15, k * k * .035) }
    const n = blade.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0)
    return blade
  })
  const grass = surf(0xffffff, { side: THREE.DoubleSide, bump: 0, h: 'vO.y*6.6', code: 'diffuseColor.rgb*=mix(.42,1.25,hgt);', roughness: .7,
    vert: 'vec3 ip=instanceMatrix[3].xyz;float wv=n3v(ip.xz*1.4+time*.9)-.4;transformed.x+=wv*position.y*position.y*9.;transformed.z+=wv*position.y*position.y*5.;',
    frag: 'normal=normalize(vNormal);' })
  const baseCompile = grass.onBeforeCompile
  const withWind = f => s => { f(s); s.vertexShader = s.vertexShader.replace('varying vec3 vO;', 'varying vec3 vO;float hv(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4373.5);}float n3v(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hv(i),hv(i+vec2(1,0)),f.x),mix(hv(i+vec2(0,1)),hv(i+vec2(1,1)),f.x),f.y);}') }
  grass.onBeforeCompile = withWind(baseCompile)

  const SEA = .3, isles = []
  const shore = (k, a, dist, R, keep) => {
    const n = isles.length, g = new THREE.Group()
    g.position.set(Math.sin(a) * dist, SEA, Math.cos(a) * dist); g.rotation.y = a
    g.userData = { k, a, R }
    const rings = 44, seg = 110, pos = [], idx = []
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
      const e = i / rings * 1.45, t = j / seg * TAU, r = R * coast(t, n) * e, x = Math.sin(t) * r, z = Math.cos(t) * r
      const f = Math.min(Math.max((e - .6) / .4, 0), 1)
      pos.push(x, (e < 1 ? -SEA * Math.pow(f, 1.35) : -SEA - (e - 1) * .9) + .018 * Math.sin(x * 5 + n) * Math.cos(z * 4) * (1 - f), z)
      if (i < rings && j < seg) { const q = i * (seg + 1) + j; idx.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2) }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals()
    add(g, geo, beach)
    const lawn = many(g, blade, grass, 4200, (d, i, c) => {
      let x, z, t = 0
      do { const q = rnd(0, TAU), r = Math.sqrt(rnd()) * .76 * R * coast(q, n); x = Math.sin(q) * r; z = Math.cos(q) * r } while (t++ < 12 && keep.some(([u, v, r]) => Math.hypot(x - u, z - v) < r))
      d.position.set(x, t > 12 ? -.4 : -.012, z); d.rotation.set(rnd(-.25, .25), rnd(0, TAU), 0); d.scale.set(1, rnd(.5, 1.15), 1)
      c.setHSL(rnd(.2, .27), rnd(.45, .62), rnd(.2, .34))
    })
    lawn.layers.set(1)
    for (let i = 0; i < 8; i++) {
      const q = rnd(0, TAU); if (Math.cos(q) > .55 && k === 'fish') continue
      boulder(g, Math.sin(q) * R * coast(q, n) * rnd(.88, 1.02), -SEA + .02, Math.cos(q) * R * coast(q, n) * rnd(.88, 1.02), rnd(.09, .24))
    }
    world.add(g); return g
  }
  const POND = [.35, 1.02, .86]
  const island = (k, a, dist, R, y0, keep) => {
    const n = isles.length, g = new THREE.Group(), wet = k === 'fish'
    g.position.set(Math.sin(a) * dist, y0, Math.cos(a) * dist); g.rotation.y = a
    g.userData = { k, a, R, y0 }
    const shape = (rings, at, m) => {
      const seg = 120, pos = [], idx = []
      for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
        const t = j / seg * TAU; pos.push(...at(i / rings, t))
        if (i < rings && j < seg) { const q = i * (seg + 1) + j; idx.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2) }
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals()
      return add(g, geo, m)
    }
    const top = (e, t) => {
      const r = R * coast(t, n) * e, x = Math.sin(t) * r, z = Math.cos(t) * r, f = Math.max((e - .86) / .14, 0)
      let y = -.09 * f * f + .018 * Math.sin(x * 5 + n) * Math.cos(z * 4) * (1 - f)
      if (wet) { const q = Math.min(Math.max(1.12 - Math.hypot(x - POND[0], z - POND[1]) / POND[2], 0) / .3, 1); y -= .24 * q * q * (3 - 2 * q) }
      return [x, y, z]
    }
    shape(52, top, ground)
    shape(46, (e, t) => {
      const [x0, y1, z0] = top(1, t), w = 1 - Math.pow(e, 1.55) * .97
      const j = e < .02 ? 1 : 1 + (.10 * Math.sin(t * 7 + e * 5 + n) + .07 * Math.sin(t * 13 - e * 9) + .06 * Math.sin(e * 24 + Math.sin(t * 3) * 2)) * Math.min(e * 5, 1)
      return [x0 * w * j, y1 - e * R * (.84 + .16 * Math.sin(t * 4 + n) * (1 - e)), z0 * w * j]
    }, cliff)
    const lawn = many(g, stub, grass, 4200, (d, i, c) => {
      let x, z, t = 0
      do { const q = rnd(0, TAU), r = Math.sqrt(rnd()) * .93 * R * coast(q, n); x = Math.sin(q) * r; z = Math.cos(q) * r } while (t++ < 12 && keep.some(([u, v, r]) => Math.hypot(x - u, z - v) < r))
      d.position.set(x, t > 12 ? -.6 : -.02, z); d.rotation.set(rnd(-.25, .25), rnd(0, TAU), 0); d.scale.set(1, rnd(.5, 1.15), 1)
      c.setHSL(rnd(.2, .27), rnd(.45, .62), rnd(.2, .34))
    })
    lawn.layers.set(1)
    for (let i = 0; i < 7; i++) {
      const q = rnd(.9, TAU - .9), r = R * coast(q, n) * rnd(.84, .93)
      boulder(g, Math.sin(q) * r, 0, Math.cos(q) * r, rnd(.07, .17))
    }
    world.add(g); isles.push(g); return g
  }
  const boulder = (g, x, y, z, s) => {
    const geo = new THREE.IcosahedronGeometry(1, 5), p = geo.attributes.position, o = rnd(0, 50), v = new V3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const w = 1 + .2 * Math.sin(v.x * 2.7 + o) * Math.cos(v.z * 3.1 + o) + .1 * Math.sin(v.y * 6 + v.x * 5 + o)
      p.setXYZ(i, v.x * w, v.y * w * .72, v.z * w)
    }
    geo.computeVertexNormals()
    const m = add(g, geo, M.rock, x, y, z); m.scale.setScalar(s); m.rotation.y = o; return m
  }

  const leafArt = document.createElement('canvas'); leafArt.width = leafArt.height = 128
  { const c = leafArt.getContext('2d')
    for (let i = 0; i < 20; i++) {
      c.save(); c.translate(rnd(26, 102), rnd(26, 102)); c.rotate(rnd(0, TAU))
      const l = rnd(150, 255) | 0; c.fillStyle = `rgb(${l},${l},${l})`
      c.beginPath(); c.moveTo(0, -22); c.quadraticCurveTo(13, 0, 0, 22); c.quadraticCurveTo(-13, 0, 0, -22); c.fill(); c.restore()
    } }
  const leafMap = new THREE.CanvasTexture(leafArt); leafMap.colorSpace = THREE.SRGBColorSpace
  const leaf = surf(0xffffff, { map: leafMap, alphaTest: .5, side: THREE.DoubleSide, bump: 0, h: '0.', code: '', roughness: .75, frag: 'normal=normalize(vNormal);',
    vert: 'transformed+=vec3(sin(time*1.7+instanceMatrix[3].x*7.),cos(time*1.4+instanceMatrix[3].z*8.),0.)*.012;' })
  { const f = leaf.onBeforeCompile
    leaf.onBeforeCompile = s => { f(s); s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal=normalMatrix*normalize(instanceMatrix[3].xyz+vec3(0.,.12,0.));') } }
  const quad = new THREE.PlaneGeometry(1, 1)
  const tree = (g, x, z, s, [hue, sat, lit], n = 340) => {
    const t = new THREE.CylinderGeometry(.035 * s, .085 * s, .95 * s, 9, 6), p = t.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getY(i) * 4 / s) * .035 * s)
    add(g, t, M.post, x, .45 * s, z)
    const top = new THREE.Group(); top.position.set(x, 1.12 * s, z); g.add(top)
    const blobs = [[0, .1, 0, .42], [.3, -.05, .1, .3], [-.27, -.03, .16, .31], [.02, -.08, -.3, .32], [-.05, .33, .03, .28]]
    many(top, quad, leaf, n, (d, i, c) => {
      const [bx, by, bz, r] = blobs[i % 5], a = rnd(0, TAU), u = rnd(-1, 1), w = Math.sqrt(1 - u * u), q = r * rnd(.72, 1.02)
      d.position.set(bx + Math.cos(a) * w * q, by + u * q, bz + Math.sin(a) * w * q).multiplyScalar(s)
      d.rotation.set(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU)); d.scale.setScalar(rnd(.2, .32) * s)
      c.setHSL(hue + rnd(-.025, .025), sat, lit * rnd(.75, 1.2) * (.8 + .5 * (d.position.y / s + .35)))
    }).castShadow = true
  }
  const GREEN = [.27, .5, .2], LIME = [.23, .52, .27], PINK = [.97, .72, .7], CREAM = [.11, .7, .82]

  const house = (g, x, z, w, roof) => {
    const h = new THREE.Group(), H = w * .72, D = w * .9; h.position.set(x, 0, z); g.add(h)
    add(h, box(w * 1.04, .1, D * 1.05), M.rock, 0, .03)
    add(h, box(w, H, D), M.plaster, 0, H / 2)
    const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, w * .5)]), { depth: D, bevelEnabled: false })
    gable.translate(0, 0, -D / 2); add(h, gable, M.plaster, 0, H)
    const L = w * .78
    for (const s of [-1, 1]) {
      const r = new THREE.BoxGeometry(.05, L, D * 1.2); r.translate(0, -L / 2, 0)
      const o = add(h, r, roof, 0, H + w * .53); o.rotation.z = s * Math.PI / 4
    }
    const f = D / 2 + .012, beam = (bw, bh, bx, by, r = 0) => { add(h, box(bw, bh, .035), M.post, bx, by, f).rotation.z = r }
    beam(.05, H, -w / 2 + .025, H / 2); beam(.05, H, w / 2 - .025, H / 2); beam(w, .05, 0, H); beam(.045, w * .45, 0, H + w * .22)
    beam(w * .22, w * .22, -w * .22, H * .55); add(h, box(w * .18, w * .18, .02), M.win, -w * .22, H * .55, f + .012)
    beam(.012, w * .18, -w * .22, H * .55); add(h, box(.012, w * .18, .02), M.post, -w * .22, H * .55, f + .02)
    add(h, box(w * .24, H * .7, .03), M.oak, w * .2, H * .35, f + .008)
    return h
  }

  const home = island('kohi', TAU / 4, 5.3, 1.95, 2.2, [[0, 0, 1.24]])
  const deck = add(home, cyl(1.2, 1.24, .1, 56), surf(0xa87a4e, { h: 'fbm(vO.xyz*vec3(2.,20.,20.)+floor(vO.z*7.)*3.1)', bump: .012, roughness: .7,
    code: 'float gap=smoothstep(.46,.495,abs(fract(vO.z*7.)-.5));diffuseColor.rgb*=mix(.55,1.25,hgt)*(1.-.8*gap)*mix(.8,1.15,h3(vec3(floor(vO.z*7.),1.,2.)));' }), 0, .05)
  const mug = new THREE.Group(); mug.position.set(-.3, .1, -.2); home.add(mug)
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 72)
  const glaze = { phys: 1, h: 'fbm(vO*3.)', bump: .003, roughness: .28, clearcoat: 1, clearcoatRoughness: .06, side: THREE.DoubleSide }
  const china = surf(0xf4efe6, { ...glaze, code: 'diffuseColor.rgb*=mix(.94,1.03,hgt);' })
  add(mug, lathe([[0, .03], [.4, .03], [.45, .05], [.75, .1], [.82, .14], [.83, .12], [.5, .015], [.42, 0], [0, 0]]), china)
  add(mug, lathe([[0, .07], [.36, .07], [.44, .1], [.55, .3], [.6, .62], [.61, 1], [.6, 1.02], [.575, 1], [.565, .62], [.5, .3], [.38, .14], [0, .12]]),
    surf(0xf4efe6, { ...glaze, code: 'float bd=smoothstep(.27,.285,vO.y+(hgt-.5)*.05)*(1.-smoothstep(.71,.725,vO.y+(hgt-.5)*.05));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.01,.12,.62),bd)*mix(.9,1.06,hgt);' }))
  const ear = new THREE.CatmullRomCurve3([[-.57, .84, 0], [-.8, .87, 0], [-.93, .66, 0], [-.84, .42, 0], [-.55, .34, 0]].map(p => new V3(...p)))
  add(mug, new THREE.TubeGeometry(ear, 40, .058, 14), china)
  const coffee = add(mug, cyl(.57, .57, .01, 60), surf(0x2a1208, { h: 'fbm(vec3(vO.xz*4.+fbm(vec3(vO.xz*3.,time*.05))*2.,time*.04))', bump: .002, roughness: .12,
    code: 'float cr=smoothstep(.5,.72,hgt+.55*smoothstep(.36,.57,length(vO.xz)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.27,.11),cr*.85);' }), 0, .9)
  coffee.castShadow = false

  const lap = new THREE.Group(); lap.position.set(.55, .1, .5); lap.rotation.y = .3; home.add(lap)
  add(lap, box(.86, .03, .58), M.metal, 0, .02)
  many(lap, box(.045, .012, .045), M.dark, 60, (d, i) => d.position.set(-.33 + (i % 12) * .06, .038, -.2 + (i / 12 | 0) * .06))
  add(lap, box(.24, .004, .14), M.dark, 0, .037, .2)
  const lid = new THREE.Group(); lid.position.set(0, .035, -.29); lid.rotation.x = -.28; lap.add(lid)
  add(lid, box(.86, .56, .02), M.metal, 0, .28)
  const code = document.createElement('canvas'); code.width = 512; code.height = 320
  { const c = code.getContext('2d'); c.fillStyle = '#071233'; c.fillRect(0, 0, 512, 320)
    for (let y = 0; y < 12; y++) { let x = 30 + [0, 26, 52, 52, 26, 0, 0, 26, 52, 78, 52, 26][y]
      for (let k = 0; k < 4; k++) { const w = rnd(30, 95); c.fillStyle = ['#5cc8ff', '#ffc83d', '#e9f1ff', '#ff8f70'][rnd(0, 4) | 0]; c.fillRect(x, 24 + y * 23, w, 9); x += w + 12; if (x > 380) break } } }
  const codeMap = new THREE.CanvasTexture(code); codeMap.colorSpace = THREE.SRGBColorSpace
  const screen = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .2, emissive: 0xffffff, emissiveMap: codeMap })
  add(lid, new THREE.PlaneGeometry(.8, .5), screen, 0, .285, .012)
  tree(home, -1.38, .5, .66, LIME, 240); tree(home, 1.15, -.85, .95, GREEN)

  const steam = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.9), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float time,dark;${NOISE}
    void main(){float w=(fbm(vec3(u*vec2(1.5,2.)-vec2(0.,time*.35),time*.12))-.47)*u.y*1.3;
      float x=u.x-.5+w,n=fbm(vec3((u.x+w)*5.,u.y*3.-time*.55,time*.15));
      float a=exp(-x*x/(.006+.035*u.y))*smoothstep(0.,.12,u.y)*pow(1.-u.y,1.4)*smoothstep(.28,.75,n);
      gl_FragColor=vec4(vec3(mix(1.,.45,dark)),a*.75);}` }))
  steam.position.set(-.3, 1.98, -.2); home.add(steam)

  const lake = island('fish', 0, 5.3, 1.95, 2.05, [[-.6, -.45, .72], [.85, -.75, .12], [-1.15, .45, .12], [.35, 1.02, .98]])
  const cottage = house(lake, -.55, -.45, .95, M.tile(0x9c3a26)); cottage.rotation.y = .25
  add(cottage, box(.14, .5, .14), M.rock, .22, 1.15, -.2)
  tree(lake, .75, -.75, 1.05, PINK); tree(lake, 1.1, .15, .75, LIME, 240); tree(lake, -1.2, .5, .7, GREEN, 240)
  const pier = new THREE.Group(); pier.position.set(.02, .0, .3); pier.scale.setScalar(.62); pier.rotation.y = .28; lake.add(pier)
  for (let i = 0; i < 17; i++) { const b = add(pier, box(.56, .035, .082), M.oak, rnd(-.012, .012), .03, i * .092); b.rotation.y = rnd(-.03, .03) }
  for (const z of [.35, .9, 1.45]) for (const x of [-.27, .27]) add(pier, cyl(.028, .034, .85, 9), M.post, x, -.14, z)
  add(pier, box(.03, .03, 1.5), M.post, -.23, -.005, .75); add(pier, box(.03, .03, 1.5), M.post, .23, -.005, .75)
  add(pier, cyl(.02, .025, .55, 8), M.post, .27, .5, 1.45); add(pier, box(.09, .12, .09), M.bulb, .27, .73, 1.45)
  add(pier, box(.2, .16, .16), M.plank, -.14, .125, 1.2)
  const pond = new THREE.CircleGeometry(POND[2] * 1.1, 64); pond.rotateX(-Math.PI / 2)
  add(lake, pond, surf(0x0b5f6e, { phys: 1, roughness: .07, clearcoat: 1, clearcoatRoughness: .05, bump: .05, h: 'fbm(vec3(vO.xz*5.+vec2(0.,-time*.35),time*.35))',
    code: `vec2 g=vO.xz+vec2(${POND[0]},${POND[1]});float an=atan(g.x,g.y);if(length(g)>1.95*(1.+.07*sin(an*3.+1.)+.05*sin(an*5.+2.))*.995)discard;
      float ed=length(vO.xz)/${POND[2].toFixed(3)}+(hgt-.45)*.25;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.55,.52),smoothstep(.35,1.,ed));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9),smoothstep(1.72,1.9,length(g)+hgt*.1)*.75*step(0.,vO.z));` }), POND[0], -.085, POND[1]).castShadow = false
  const lip = 1.95 * coast(Math.atan2(POND[0], 1.85), 1) * .985, drop = new THREE.PlaneGeometry(.62, 3.4, 14, 40)
  { const q = drop.attributes.position
    for (let i = 0; i < q.count; i++) { const k = .5 - q.getY(i) / 3.4, x = q.getX(i) * (1 - .25 * k); q.setXYZ(i, x, -.082 - 3.2 * k * Math.min(k * 9, 1), -x * x * .35 + .42 * (1 - Math.exp(-k * 7)) - .03) } }
  const fall = new THREE.Mesh(drop, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float time,dark;${NOISE}
    void main(){float k=1.-u.y,n=fbm(vec3(u.x*16.,u.y*5.+time*2.6,time*.3)),m=n3(vec3(u.x*42.,u.y*7.+time*4.,2.));
      float a=smoothstep(0.,.16+k*.2,u.x+(n-.5)*.2)*smoothstep(0.,.16+k*.2,1.-u.x+(n-.5)*.2)*pow(1.-k,.75)*mix(.55,1.,smoothstep(.3,.65,n+m*.25));
      vec3 c=mix(vec3(.22,.58,.66),vec3(1.05,.98,.95),smoothstep(.35,.72,n*.7+m*.35+k*.25));
      gl_FragColor=vec4(c*mix(1.,.28,dark),a*.92);}` }))
  fall.position.set(Math.sin(Math.atan2(POND[0], 1.85)) * lip, 0, Math.cos(Math.atan2(POND[0], 1.85)) * lip); fall.rotation.y = Math.atan2(POND[0], 1.85); lake.add(fall)
  const boat = new THREE.Group(); boat.scale.setScalar(.6); lake.add(boat)
  const shell = new THREE.SphereGeometry(1, 40, 20, 0, TAU, Math.PI / 2, Math.PI / 2)
  { const p = shell.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * .23 * (1 - .25 * z * z), Math.max(y, -.62) * .24 + z * z * .07, z * .58) }
    shell.computeVertexNormals() }
  add(boat, shell, surf(0x8d3b22, { side: THREE.DoubleSide, h: 'fbm(vO*vec3(20.,40.,3.))', bump: .01, roughness: .55, code: 'diffuseColor.rgb*=mix(.6,1.2,hgt);if(!gl_FrontFacing)diffuseColor.rgb=vec3(.42,.27,.15)*mix(.6,1.2,hgt);' }))
  const rim = []; for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, z = Math.cos(t); rim.push(new V3(Math.sin(t) * .23 * (1 - .25 * z * z), z * z * .07, z * .58)) }
  add(boat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 80, .014, 7, true), M.oak)
  for (const z of [-.2, .17]) add(boat, box(.39, .02, .09), M.oak, 0, -.02, z)
  for (const s of [-1, 1]) { const o = add(boat, cyl(.01, .01, .85, 7), M.plank, s * .3, .06, .02); o.rotation.set(.12, 0, s * 1.25) }
  const fish = new THREE.Group(); fish.scale.setScalar(.6); lake.add(fish)
  const scale = new THREE.MeshPhysicalMaterial({ color: 0xf08a3c, roughness: .25, metalness: .35, clearcoat: 1 })
  add(fish, new THREE.SphereGeometry(.1, 20, 14), scale).scale.set(.5, .8, 1.5)
  add(fish, new THREE.ConeGeometry(.08, .13, 4), scale, 0, 0, -.18).scale.x = .3

  const solar = island('psh', TAU * .75, 5.3, 1.9, 2.45, [[-.15, -.4, .92], [-.72, .98, .28], [.05, .98, .28], [1.3, .1, .12]])
  const barn = house(solar, -.15, -.4, 1.3, M.tile(0x54575f))
  for (const s of [-1, 1]) {
    const hold = new THREE.Group(); hold.position.set(0, 1.3 * .72 + 1.3 * .53, 0); hold.rotation.z = s * Math.PI / 4; barn.add(hold)
    for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) {
      const p = new THREE.Group(); p.position.set(s * .06, -.27 - a * .42, -.4 + b * .4); p.rotation.z = -s * Math.PI / 2; hold.add(p)
      add(p, box(.4, .02, .38), M.metal); add(p, box(.375, .024, .355), M.cell, 0, .002)
    }
  }
  for (const x of [-.72, .05]) {
    const p = new THREE.Group(); p.position.set(x, 0, .98); solar.add(p)
    add(p, cyl(.02, .02, .36, 8), M.metal, -.2, .15); add(p, cyl(.02, .02, .36, 8), M.metal, .2, .15)
    const t = new THREE.Group(); t.position.y = .33; t.rotation.x = .55; p.add(t)
    add(t, box(.68, .022, .46), M.metal); add(t, box(.655, .026, .435), M.cell, 0, .002)
  }
  tree(solar, 1.25, .1, .9, GREEN); tree(solar, .95, .95, .62, LIME, 240); tree(solar, -1.3, .15, .75, LIME, 240)

  const love = island('memor', TAU / 2, 5.3, 1.9, 2.3, [[0, .55, .5], [0, 0, .32], [-1.25, -.3, .12], [1.3, -.25, .12]])
  const arch = new THREE.Group(); arch.position.set(0, 0, -.45); love.add(arch)
  for (const s of [-1, 1]) add(arch, cyl(.03, .035, .95, 10), M.white, s * .72, .47)
  add(arch, new THREE.TorusGeometry(.72, .03, 10, 50, Math.PI), M.white, 0, .94)
  const bloom = new THREE.Group(); bloom.position.y = .94; arch.add(bloom)
  many(bloom, quad, leaf, 620, (d, i, c) => {
    const a = rnd(-.28, Math.PI + .28), r = rnd(0, .13), q = rnd(0, TAU), R = .72 + Math.cos(q) * r
    d.position.set(Math.cos(a) * R, a < 0 || a > Math.PI ? -rnd(0, .5) : Math.sin(a) * R, Math.sin(q) * r)
    d.rotation.set(rnd(0, TAU), rnd(0, TAU), 0); d.scale.setScalar(rnd(.1, .2))
    i % 3 ? c.setHSL(rnd(.24, .29), .4, rnd(.16, .28)) : c.setHSL(rnd(.93, .99), .6, rnd(.62, .85))
  }).castShadow = true
  const petal = new THREE.IcosahedronGeometry(1, 1)
  many(bloom, petal, new THREE.MeshStandardMaterial({ roughness: .6 }), 90, (d, i, c) => {
    const a = rnd(0, Math.PI), q = rnd(0, TAU), R = .72 + Math.cos(q) * .13
    d.position.set(Math.cos(a) * R, Math.sin(a) * R, Math.sin(q) * .13); d.scale.setScalar(rnd(.025, .05)); c.setHSL(rnd(.92, 1), .65, rnd(.55, .9))
  }).castShadow = true
  const art = document.createElement('canvas'); art.width = 384; art.height = 512
  const paint = () => { const c = art.getContext('2d'); c.fillStyle = '#fdf8ef'; c.fillRect(0, 0, 384, 512)
    c.strokeStyle = '#0f8f80'; c.lineWidth = 5; c.strokeRect(22, 22, 340, 468); c.fillStyle = '#e2405c'
    c.beginPath(); c.moveTo(192, 210); c.bezierCurveTo(80, 130, 130, 60, 192, 112); c.bezierCurveTo(254, 60, 304, 130, 192, 210); c.fill()
    c.fillStyle = '#0c3b45'; c.textAlign = 'center'; c.font = '600 66px Gabarito,sans-serif'; c.fillText('memor.id', 192, 306)
    for (let i = 0; i < 81; i++) if ((i * 7919 % 13) % 2) c.fillRect(147 + i % 9 * 10, 345 + (i / 9 | 0) * 10, 10, 10) }
  paint()
  const artMap = new THREE.CanvasTexture(art); artMap.colorSpace = THREE.SRGBColorSpace; artMap.anisotropy = 8
  document.fonts?.ready.then(() => { paint(); artMap.needsUpdate = true })
  const easel = new THREE.Group(); easel.position.set(0, 0, -.1); love.add(easel)
  const board = new THREE.Group(); board.position.set(0, .62, .02); board.rotation.x = -.16; easel.add(board)
  add(board, box(.6, .8, .025), M.oak); add(board, new THREE.PlaneGeometry(.54, .72), new THREE.MeshStandardMaterial({ map: artMap, roughness: .7 }), 0, 0, .015)
  for (const s of [-1, 1]) add(easel, box(.035, 1.05, .03), M.oak, s * .2, .5, .03).rotation.set(-.16, 0, s * .12)
  add(easel, box(.03, 1, .03), M.oak, 0, .46, -.2).rotation.x = .24
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Group(); c.position.set((i % 2 ? 1 : -1) * (.48 + (i / 2 | 0) * .02), 0, .38 + (i / 2 | 0) * .34); c.rotation.y = Math.PI; love.add(c)
    add(c, box(.2, .02, .2), M.white, 0, .2); add(c, box(.2, .22, .018), M.white, 0, .33, -.09)
    for (const x of [-.085, .085]) for (const z of [-.085, .085]) add(c, cyl(.009, .009, .2, 6), M.white, x, .1, z)
  }
  for (const s of [-1, 1]) {
    add(love, cyl(.02, .025, 1.25, 8), M.post, s * 1.15, .6, .85)
    const wire = new THREE.CatmullRomCurve3([new V3(s * 1.15, 1.2, .85), new V3(s * 1.0, 1.05, .2), new V3(s * .72, 1.25, -.42)])
    add(love, new THREE.TubeGeometry(wire, 24, .005, 5), M.dark)
    for (let i = 1; i < 9; i++) { const p = wire.getPoint(i / 9); add(love, new THREE.SphereGeometry(.026, 12, 10), M.bulb, p.x, p.y - .03, p.z) }
  }
  many(love, petal, new THREE.MeshStandardMaterial({ roughness: .6 }), 150, (d, i, c) => {
    const a = rnd(0, TAU), r = rnd(.7, 1.3); d.position.set(Math.sin(a) * r, rnd(.05, .12), Math.cos(a) * r); d.scale.setScalar(rnd(.014, .026)); c.setHSL(rnd(.9, 1.02) % 1, .7, rnd(.6, .92))
  })
  tree(love, -1.25, -.3, .95, PINK); tree(love, 1.3, -.25, .85, CREAM)

  const hills = [[-82, 8, 0x24465c, 3], [-120, 15, 0x3d5f80, 11], [-170, 25, 0x5d7ba0, 23]].map(([z, h, c, o]) => {
    const g = new THREE.PlaneGeometry(520, 1, 420, 1), p = g.attributes.position
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) {
      const x = p.getX(i) * .045 + o, y = Math.sin(x) + .6 * Math.sin(x * 2.3 + o) + .28 * Math.sin(x * 5.1) + .13 * Math.sin(x * 11.7 + o) + .06 * Math.sin(x * 27)
      p.setY(i, h * Math.max(y * .42 + .22, 0) - .05)
    } else p.setY(i, -.6)
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c })); m.position.z = z; scene.add(m)
    return { m, day: new THREE.Color(c), night: new THREE.Color(c).multiplyScalar(.07) }
  })

  const sand = shore('me', 0, 0, 2, [[0, 0, 1.0]])
  const floor = add(sand, cyl(.98, 1.02, .09, 56), deck.material, 0, .035)
  floor.rotation.y = .4
  tree(sand, -1.05, -1.15, .62, GREEN, 260); tree(sand, .95, -1.3, .55, PINK, 220)
  const hero = createMe({ screen }), acts = hero.userData, gaze = acts.gaze
  hero.scale.setScalar(1.8); hero.position.set(0, SEA + .08, 0); scene.add(hero)

  const HUB = new V3(0, 2.3, 0), REACH = 2.2, wheel = new THREE.Group(), orbs = [], neutral = [], INK = new THREE.Color(0x10192f), CHALK = new THREE.Color(0xf4f6fb)
  wheel.position.copy(HUB); scene.add(wheel)
  const trail = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28, depthWrite: false })
  const orbits = [[1.0, -.17, .10, 1], [-1.08, .19, -.10, -1]].map(([y, lean, tilt, way]) => {
    const o = new THREE.Group(); o.position.y = y; o.rotation.set(lean, 0, tilt)
    const line = new THREE.Mesh(new THREE.TorusGeometry(REACH, .006, 6, 160), trail); line.rotation.x = Math.PI / 2; line.layers.set(1); o.add(line)
    wheel.add(o); return { o, way }
  })
  const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec3 n,v;uniform float dark;void main(){vec3 N=normalize(n),V=normalize(v);float f=pow(1.-max(dot(N,V),0.),2.4);
      float g=pow(max(dot(reflect(-V,N),normalize(vec3(.55,.75,.45))),0.),70.)+.35*pow(max(dot(reflect(-V,N),normalize(vec3(-.6,-.3,.6))),0.),24.);
      gl_FragColor=vec4(mix(vec3(.75,.9,1.),vec3(1.),g)*(1.-.25*dark)*(1.+g*2.),min(.025+f*.42+g*.75,1.));}` })
  const ballGeo = new THREE.SphereGeometry(.47, 40, 28), svg = new SVGLoader()
  for (const [n, k] of SKILLS.entries()) {
    const o = new THREE.Group(), core = new THREE.Group()
    const paint = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .42, envMapIntensity: .55, clearcoat: .6, clearcoatRoughness: .15, emissive: c, emissiveIntensity: .22 })
    for (const [color, d] of k.parts ?? [[k.color, k.d]]) {
    const main = paint(color)
    if (k.neutral) neutral.push(main)
    for (const sh of svg.parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}"/></svg>`).paths[0].toShapes()) {
      const g = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelSize: .16, bevelThickness: .3, bevelSegments: 2, curveSegments: 8 }); g.translate(-12, -12, -1.5); g.scale(.0245, -.0245, .0245)
      const i = g.index; if (i) { const a = i.array; for (let q = 0; q < a.length; q += 3) [a[q], a[q + 1]] = [a[q + 1], a[q]] } else { const a = g.attributes.position; for (let q = 0; q < a.count; q += 3) { const x = a.getX(q), y = a.getY(q), z = a.getZ(q); a.setXYZ(q, a.getX(q + 1), a.getY(q + 1), a.getZ(q + 1)); a.setXYZ(q + 1, x, y, z) } }
      g.computeVertexNormals(); g.computeBoundingBox(); const b = g.boundingBox
      add(core, g, k.k === 'python' && b.min.y + b.max.y < 0 ? paint('#ffd43b') : main)
    } }
    if (k.k === 'typescript') add(core, box(.52, .52, .05), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }))
    const shell = new THREE.Mesh(ballGeo, glass); shell.layers.set(1); o.add(core, shell); o.userData = { k: k.k, orbit: orbits[n % 2], a: ((n >> 1) + n % 2 * .5) / (SKILLS.length / 2) * TAU, core, size: .84 }
    wheel.add(o); orbs.push(o)
  }

  const lamps = [[lake, 0, .75, 1.2, 0xffa552], [solar, 0, .9, .8, 0xffa552], [love, 0, 1.1, .5, 0xffbe7a], [scene, 1.1, 3.1, 2.6, 0xffc48a]].map(([g, x, y, z, c]) => {
    const l = new THREE.PointLight(c, 0, g === scene ? 6 : 1.8, 1.6); l.position.set(x, y, z); g.add(l); return l
  })

  const shot = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 })
  const film = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const lens = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  lens.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { film: { value: film.texture } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D film;
    vec3 hot(float l){return max(textureLod(film,u,l).rgb-.95,0.);}
    void main(){
      vec3 c=min(texture2D(film,u).rgb,vec3(12.));
      c+=min(hot(3.)*.10+hot(4.)*.12+hot(5.)*.12+hot(6.)*.08,vec3(1.2));
      vec2 q=u-.5;c*=1.-dot(q,q)*.42;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })))
  const seaU = { refl: { value: shot.texture }, texM: { value: new THREE.Matrix4() }, isl: { value: new THREE.Vector4() } }
  const water = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .32, envMapIntensity: .25 })
  water.onBeforeCompile = s => {
    Object.assign(s.uniforms, seaU, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec4 vR;uniform mat4 texM;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vR=texM*vec4(vW,1.);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;varying vec4 vR;uniform float time,dark;uniform vec3 sun;uniform vec4 isl;uniform sampler2D refl;${NOISE}
      float wave(vec2 p){return fbm(vec3(p*.8+time*.1,time*.16))*.75+n3(vec3(p*4.2-time*.35,time*.5))*.16+n3(vec3(p*9.+time*.4,time*.7))*.05;}`)
      .replace('#include <color_fragment>', `
      float a=atan(vW.x,vW.z)-isl.w,e=length(vW.xz)-isl.z*(1.+.07*sin(a*3.)+.05*sin(a*5.));
      float s0=max(e,0.),fn=fbm(vec3(vW.xz*5.5,time*.35));
      vec3 sea=mix(vec3(.008,.07,.16),vec3(.03,.42,.44),exp(-s0*1.15));sea=mix(sea,vec3(.42,.55,.42),exp(-s0*6.)*.6);
      float foam=clamp((1.-smoothstep(0.,.03+.11*fn,s0))+smoothstep(.8,.98,sin(s0*10.+time*1.1+fn*4.5))*exp(-s0*2.6)*fn*1.5,0.,1.);
      diffuseColor.rgb=mix(sea,vec3(.92),foam);`)
      .replace('#include <normal_fragment_maps>', `
      float far=length(cameraPosition-vW),amp=.62/(1.+far*.035),w0=wave(vW.xz);
      vec3 nw=normalize(vec3((w0-wave(vW.xz+vec2(.05,0.)))/.05*amp,1.,(w0-wave(vW.xz+vec2(0.,.05)))/.05*amp));
      normal=normalize((viewMatrix*vec4(nw,0.)).xyz);`)
      .replace('#include <opaque_fragment>', `
      vec3 V=normalize(cameraPosition-vW);
      float F=.03+.97*pow(1.-max(dot(nw,V),0.),5.);
      vec3 rc=min(texture2D(refl,clamp(vR.xy/vR.w+nw.xz*vec2(.06,.13),.002,.998)).rgb,vec3(1.6));
      outgoingLight=mix(outgoingLight,rc,min(F*1.15,.88)*(1.-foam*.8));
      outgoingLight+=mix(vec3(1.,.62,.30)*2.4,vec3(.5,.65,1.)*.9,dark)*pow(max(dot(reflect(-V,nw),sun),0.),160.);
      #include <opaque_fragment>`)
  }
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(560, 560), water)
  sea.rotation.x = -Math.PI / 2; sea.receiveShadow = true; scene.add(sea)
  const plane = new THREE.Plane(), clip = new THREE.Vector4(), q4 = new THREE.Vector4()
  const orb = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8)); orb.position.copy(U.sun.value).multiplyScalar(130); orb.updateMatrixWorld()

  let W = 1, H = 1, far = 20, spin = TAU / 8, goal = null, picked = '', night = false, dist = 0, held = null, slow = 0, ticks = 0, close = 0, born = 0, primed = false, wide = true, stepNow = 0, turnA = 0, turnV = .32, skill = '', RR = 2.8, K = .4
  const size = () => {
    W = stage.clientWidth; H = stage.clientHeight
    wide = innerWidth > 900; const ox = wide ? -W * .19 : 0, oy = wide ? -H * .07 : -H * .17
    U.sun.value.set(wide ? .13 : .08, wide ? .052 : .02, -1).normalize(); orb.position.copy(U.sun.value).multiplyScalar(130); orb.updateMatrixWorld()
    gl.setPixelRatio(ratio); gl.setSize(W, H, false)
    film.setSize(W * ratio | 0, H * ratio | 0)
    shot.setSize(Math.max(W * ratio * .4, 4) | 0, Math.max(H * ratio * .4, 4) | 0)
    cam.aspect = mirror.aspect = W / H
    cam.setViewOffset(W, H, ox, oy, W, H); mirror.setViewOffset(W, H, ox, -oy, W, H)
    RR = wide ? 2.8 : 1.75; K = wide ? .42 : .32
    far = Math.max(8.4, (wide ? 7.4 : 4.9) / (.728 * cam.aspect * (wide ? .64 : 1)))
  }
  const sizer = new ResizeObserver(() => { usedAt = performance.now(); size() }); sizer.observe(stage); size()
  dist = far

  const turn = to => { const d = to - spin; goal = spin + Math.atan2(Math.sin(d), Math.cos(d)) }
  const settle = () => turn(Math.round((spin - TAU / 8) / (TAU / 4)) * TAU / 4 + TAU / 8)
  const ray = new THREE.Raycaster(), v = new V3()
  const hit = e => {
    const b = stage.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam)
    if (ray.intersectObject(orb).length) return 'sun'
    const s = ray.ray, p = new V3()
    let best, gap = 1e9
    for (const [y, r] of [[.6, .6], [1.5, .7], [2.4, .65]]) if (s.distanceToPoint(p.set(0, SEA + y, 0)) < r) { best = 'me'; gap = s.origin.distanceTo(p) }
    if (stepNow > 1.5) { for (const o of orbs) { const d = s.origin.distanceTo(o.getWorldPosition(p)); if (s.distanceToPoint(p) < .5 * o.scale.x && d < gap) { best = '#' + o.userData.k; gap = d } } return best }
    if (stepNow < .5) for (const o of isles) for (const y of [.35, 0, -.4]) { o.getWorldPosition(p); p.y += y * o.scale.x * 1.95; const d = s.origin.distanceTo(p); if (s.distanceToPoint(p) < o.scale.x * 1.5 && d < gap) { best = o.userData.k; gap = d } }
    return best
  }
  const cv = gl.domElement
  cv.onpointerdown = e => { held = { from: e.clientX, spin, turnA }; cv.setPointerCapture(e.pointerId) }
  cv.onpointermove = e => {
    if (!held) { stage.style.cursor = hit(e) ? 'pointer' : ''; if (!picked) ray.ray.at(dist * .6, gaze); return }
    if (Math.abs(e.clientX - held.from) > 5) held.moved = true
    if (held.moved) { goal = null; stage.classList.add('drag'); stage.style.cursor = ''; const go = (e.clientX - held.from) * .006; if (stepNow > 1.5) turnA = held.turnA + go; else spin = held.spin + go }
  }
  cv.onpointerup = e => {
    const k = held && !held.moved && hit(e)
    if (held?.moved && stepNow < .5) settle()
    if (k === 'sun') toggleSky(); else if (k === 'me') { pick(''); acts.wave() } else if (k?.[0] === '#') pickSkill(k.slice(1)); else if (k) pick(k === picked ? '' : k)
    held = null; stage.classList.remove('drag')
  }
  cv.onpointercancel = () => { held = null; stage.classList.remove('drag') }

  let dead = false
  cv.addEventListener('webglcontextlost', () => { if (dead) return; dead = true; cv.remove(); gl.setAnimationLoop(null); seen.disconnect(); sizer.disconnect(); ears.abort(); lost() })

  // 60 frames a second for the moments after an input, 30 for the rest (20 on a slow GPU), and none
  // after half a minute without input or while another window is in use
  let last = performance.now(), wakeAt = last, usedAt = last, dueAt = 0, step = 1 / 60, rest = 1 / 30, still = false, turnN = 0, enterAt = -1e5
  const wake = () => { wakeAt = usedAt = performance.now() }, ears = new AbortController(), input = { passive: true, signal: ears.signal }
  const at = new V3(), lens3 = new V3(), palmAt = new V3(0, 1.62, .55), LEVEL = [2.35, 1.72, 2.1, 1.6]
  const dusk = new THREE.Color().setRGB(.90, .56, .38), deep = new THREE.Color().setRGB(.045, .085, .2), warm = new THREE.Color(0xffdcb0), cool = new THREE.Color(0x8fb0ff)
  const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
  const draw = () => {
    const now = performance.now(), raw = (now - last) / 1000, dt = Math.min(raw, .05), ease = calm ? 1 : 1 - Math.exp(-3.5 * dt)
    last = now
    if (++ticks > 40 && raw < .2) {
      slow = slow * .95 + raw / step * .05
      if (slow > 1.8 && ticks > 120 && ratio > .8) { ratio -= .25; ticks = 0; slow = 0; size() }
    }
    if (!calm) U.time.value += dt
    const time = U.time.value
    if (goal !== null) spin += (goal - spin) * ease
    else if (!held && !picked && !calm) spin += Math.cos(time * .3) * .055 * dt
    if (goal !== null && !picked && Math.abs(goal - spin) < .003) goal = null
    world.rotation.y = spin
    const dark = U.dark.value += ((night ? 1 : 0) - U.dark.value) * ease
    const r0 = track.getBoundingClientRect(), want = Math.min(Math.max(-r0.top / Math.max(r0.height - H, 1), 0), 1) * 2
    stepNow += (want - stepNow) * (calm ? 1 : 1 - Math.exp(-6 * dt)); close += ((picked ? 1 : 0) - close) * (calm ? 1 : 1 - Math.exp(-3 * dt))
    const soft = (a, b) => { const q = Math.min(Math.max((stepNow - a) / (b - a), 0), 1); return q * q * (3 - 2 * q) }, pad = soft(.2, .85), skills = soft(1.15, 1.8)
    acts.prop = picked ? 'hold' : want > .5 && want < 1.5 ? 'pad' : 'laptop'

    at.set(0, 1.72, 0).lerp(v.set(0, wide ? 1.75 : 1.9, 0), pad).lerp(v.set(0, 2.2, 0), skills)
    const away = Math.pow(1 - Math.min(Math.max((now - enterAt - 500) / 2000, 0), 1), 3) // the camera moves in as the greeting leaves
    let d = far * (1 + .5 * away), lift = .2 + .16 * away
    d += ((wide ? 5 : 6.6) - d) * pad; lift += (.05 - lift) * pad; d += ((wide ? 8.4 : Math.max(5.9 / (.728 * cam.aspect), 9)) - d) * skills; lift += (.03 - lift) * skills
    at.lerp(v.copy(palmAt).add(lens3.set(0, wide ? .17 : .52, .1)), close); d += ((wide ? 2.05 : 3.3) - d) * close; lift += (.30 - lift) * close; dist = d
    cam.position.set(at.x, at.y + d * lift, at.z + d); cam.lookAt(at)
    mirror.position.set(at.x, -cam.position.y, cam.position.z); mirror.lookAt(at.x, -at.y, at.z)
    cam.updateMatrixWorld(); mirror.updateMatrixWorld(); mirror.updateProjectionMatrix()
    sky.position.copy(cam.position).setY(0)
    seaU.texM.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse)
    plane.set(new V3(0, 1, 0), .02).applyMatrix4(mirror.matrixWorldInverse)
    const pe = mirror.projectionMatrix.elements
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    q4.set((Math.sign(clip.x) + pe[8]) / pe[0], (Math.sign(clip.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14])
    clip.multiplyScalar(2 / clip.dot(q4))
    pe[2] = clip.x; pe[6] = clip.y; pe[10] = clip.z + 1; pe[14] = clip.w
    seaU.isl.value.set(0, 0, sand.userData.R, spin)
    acts.update(dt, calm)
    if (acts.palm.parent?.parent && acts.prop === 'hold') { acts.palm.getWorldPosition(v); v.y += .13; v.z += .06; if (v.y > 1 && v.y < 2.6) palmAt.lerp(v, ease) }
    if (picked) gaze.copy(palmAt).add(v.set(Math.sin(time * .5) * .5, .55 + .5 * Math.max(Math.sin(time * .7), 0), 1.6))
    for (const [n, o] of isles.entries()) {
      const u = o.userData; u.h = (u.h || 0) + ((picked === u.k ? 1 : 0) - (u.h || 0)) * (calm ? 1 : 1 - Math.exp(-3.6 * dt))
      const h = u.h * u.h * (3 - 2 * u.h), r = RR * (1 + pad * 1.6 + close * 1.1), sz = K * (1 - pad)
      v.copy(palmAt); const cx = v.x * Math.cos(spin) - v.z * Math.sin(spin), cz = v.x * Math.sin(spin) + v.z * Math.cos(spin)
      o.position.set(Math.sin(u.a) * r, LEVEL[n] + close * .5 + Math.sin(time * .8 + n * 1.7) * .07, Math.cos(u.a) * r).lerp(v.set(cx, palmAt.y + Math.sin(h * Math.PI) * .5, cz), h)
      const near = -spin + Math.sin(time * .5) * .3, dA = near - u.a; o.rotation.y = u.a + Math.atan2(Math.sin(dA), Math.cos(dA)) * h
      o.scale.setScalar(Math.max(sz + (.205 - sz) * h, .0001)); o.visible = o.scale.x > .01
    }
    turnV += ((skill ? .10 : .32) + Math.min(Math.abs(want - stepNow) * 6, 3) - turnV) * ease
    if (!calm && !(held && stepNow > 1.5)) turnA += dt * turnV
    wheel.visible = skills > .01 || !primed; wheel.scale.setScalar(Math.max(skills, .001)); wheel.position.copy(HUB);
    for (const m of neutral) { m.color.lerpColors(INK, CHALK, dark); m.emissive.copy(m.color) }
    for (const o of orbs) {
      const u = o.userData, a = u.a + turnA * u.orbit.way; u.size += ((skill === u.k ? 1.22 : .84) - u.size) * ease
      o.position.set(Math.sin(a) * REACH, 0, Math.cos(a) * REACH).applyEuler(u.orbit.o.rotation).add(u.orbit.o.position); o.scale.setScalar(u.size); u.core.rotation.y = Math.sin(time * .9 + u.a * 2) * .55
    }

    scene.environment = envs[dark > .5 ? 1 : 0]
    sunlight.intensity = 4.2 - 3.3 * dark; sunlight.color.lerpColors(warm, cool, dark)
    gl.toneMappingExposure = 1.05 + .45 * dark
    scene.fog.color.lerpColors(dusk, deep, dark); scene.fog.near = dist + 26; scene.fog.far = dist + 260
    M.win.emissiveIntensity = .25 + 3 * dark; M.bulb.emissiveIntensity = .4 + 5 * dark; screen.emissiveIntensity = .9 + .5 * dark
    for (const h of hills) h.m.material.color.lerpColors(h.day, h.night, dark)
    for (const l of lamps) l.intensity = (l.parent === scene ? 5 : .7) * dark

    steam.rotation.y = -spin - home.userData.a
    boat.position.set(.78, -.035 + Math.sin(time * 1.3) * .01, 1.0); boat.rotation.set(Math.sin(time * 1.1) * .03, .5, Math.sin(time * .9) * .05)
    const leap = (time * .5) % 3.2
    fish.visible = leap < 1
    fish.position.set(.42, -.2 + Math.sin(leap * Math.PI) * .5, 1.25 + leap * .4); fish.rotation.x = (leap - .5) * 2.3

    const full = step < .02 || !(turnN = (turnN + 1) % 3) // at rest the reflection and the shadows follow every third frame
    if (full) { sea.visible = false; gl.shadowMap.autoUpdate = !born; gl.setRenderTarget(shot); gl.render(scene, mirror); sea.visible = true }
    gl.shadowMap.autoUpdate = full
    gl.setRenderTarget(film); gl.render(scene, cam)
    gl.setRenderTarget(null); gl.render(lens, flatCam)
    if (!born && primed) { born = performance.now(); stage.classList.add('ready'); stage.dataset.ms = Math.round(born); shown() }

    for (const [n, o] of isles.entries()) {
      const b = tags[n], w = b.offsetWidth
      o.getWorldPosition(v); v.y += o.scale.x * (v.z < -.3 ? 3.1 : -2.1); v.project(cam)
      const x = Math.min(Math.max((v.x + 1) / 2 * W - w / 2, 8), W - w - 8), y = Math.min((1 - v.y) / 2 * H, H - 180) // stays above the arrows
      b.style.transform = `translate(${x}px,${y}px)`; b.style.visibility = pad > .3 || close > .25 ? 'hidden' : ''
    }
  }
  const loop = now => {
    if (held || goal !== null) wake()
    step = now - wakeAt < 2500 ? 1 / 60 : rest
    if (now < dueAt - 4 || (born && now - usedAt > (document.hasFocus() ? 30000 : 2500))) return
    dueAt = Math.max(dueAt + step * 1000, now); draw()
  }
  const seen = new IntersectionObserver(([e]) => { last = performance.now(); wake(); gl.setAnimationLoop(e.isIntersecting ? loop : null) })
  addEventListener('scroll', wake, input)
  for (const e of ['pointermove', 'pointerdown', 'keydown', 'focus']) addEventListener(e, () => { usedAt = performance.now() }, input)
  scene.environment = envs[0]

  // One mesh per material on each island instead of one per plank. `own` keeps the position the patterns are drawn from
  scene.traverse(o => { const a = o.geometry?.attributes; if (a && !a.own) o.geometry.setAttribute('own', a.position) })
  world.updateMatrixWorld(true)
  for (const g of [sand, ...isles]) {
    const sets = new Map(), back = g.matrixWorld.clone().invert()
    const walk = o => {
      if (o === steam || o === boat || o === fish || o === fall) return
      if (o.isMesh && !o.isInstancedMesh && !o.children.length) { const k = [o.material.uuid, o.castShadow, o.receiveShadow].join(); sets.has(k) ? sets.get(k).push(o) : sets.set(k, [o]) }
      o.children.forEach(walk)
    }
    walk(g)
    for (const set of sets.values()) if (set.length > 1) {
      const one = new THREE.Mesh(mergeGeometries(set.map(o => {
        const c = new THREE.BufferGeometry(), n = o.geometry.attributes.position.count
        for (const k of ['position', 'normal', 'uv', 'own']) c.setAttribute(k, o.geometry.attributes[k].clone())
        c.setIndex(o.geometry.index ? o.geometry.index.clone() : Array.from({ length: n }, (_, i) => i))
        return c.applyMatrix4(back.clone().multiply(o.matrixWorld))
      })), set[0].material)
      one.castShadow = set[0].castShadow; one.receiveShadow = set[0].receiveShadow; g.add(one)
      for (const o of set) { o.removeFromParent(); o.geometry.dispose() }
    }
  }

  ;(async () => {
    const parts = [sky, sea, ...hills.map(h => h.m), sand, hero, wheel, ...isles]
    // The first draw of a material blocks the page, so they come in one part at a time and the buttons keep working
    const mats = parts.map(o => { const s = new Set(); o.traverse(m => [m.material ?? []].flat().forEach(x => x.visible && s.add(x))); return s })
    for (const s of mats) for (const m of s) m.visible = false
    const met = new Set(), total = mats.reduce((a, s) => a + s.size, 0); let done = 0; film.setSize(64, 36); shot.setSize(32, 18) // only the shaders matter here, not the pixels
    for (const [n, o] of parts.entries()) {
      gl.setRenderTarget(film); const ready = gl.compileAsync({ traverse: f => o.traverse(f), traverseVisible() {} }, cam, scene); gl.setRenderTarget(null)
      await ready; if (dead) return
      for (const m of mats[n]) {
        loading(++done / total)
        if (m.visible) continue
        while (still && !dead) await new Promise(r => setTimeout(r, 50)) // the greeting is leaving, do not stall it
        m.visible = true
        const key = [m.type, m.customProgramCacheKey(), !!m.map, m.side, m.transparent, m.alphaTest].join(); if (met.has(key)) continue
        met.add(key); draw()
        await new Promise(r => setTimeout(r)); if (dead) return
      }
    }
    size()
    // Time a few frames: a GPU that needs more than 14 ms gets fewer pixels and frames, which keeps laptops quiet
    const c = gl.getContext(), px = new Uint8Array(4), cost = Math.min(...[0, 1, 2].map(() => {
      const t = performance.now(); draw(); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, px); return performance.now() - t
    }))
    if (cost > 14) { ratio = Math.min(ratio, Math.max(.8, ratio * Math.sqrt(14 / cost))); rest = 1 / 20; size() }
    stage.dataset.cost = Math.round(cost)
    U.time.value = 0; primed = true; draw() // also when the page was reloaded further down
    seen.observe(stage)
  })().catch(e => { console.error(e); if (!dead) lost() })

  return {
    aim: k => { wake(); picked = k; if (!k) settle() },
    skill: k => { wake(); skill = k },
    night: n => { wake(); night = n },
    hold: on => { still = on },
    enter: () => { wake(); enterAt = performance.now() },
    wave: () => { wake(); acts.wave() },
    destroy: () => { dead = true; ears.abort(); gl.setAnimationLoop(null); seen.disconnect(); sizer.disconnect(); cv.remove(); gl.dispose() }
  }
}
