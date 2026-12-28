// node "<Fish-fi Game>/node_modules/rolldown/bin/cli.mjs" -c rolldown.config.mjs  ->  ../src/scene/character.js
import { readFileSync } from 'node:fs'
const F = 'C:/Users/Daksun/Desktop/Projects Kohi/Fish-fi Game', D = import.meta.dirname, flow = readFileSync(D + '/flow.js', 'utf8'), poses = readFileSync(D + '/poses.js', 'utf8')
export default { external: ['three'], input: D + '/entry.js', output: { file: D + '/../src/scene/character.js', format: 'es' },
  resolve: { alias: { fishfi: F, 'three/addons': F + '/node_modules/three/examples/jsm' } },
  plugins: [{ name: 'mine', resolveId(id) { if (id === './terrain.js') return D + '/noise.js' },
    transform(code, id) { const file = id.replace(/\\/g, '/')
      const swap = file.endsWith('src/motion.js') ? [["  wave: { time", poses + "  wave: { time"],
        ["set(`arm${i}`, arm[0], 0, s * arm[1]); set(`fore${i}`, arm[2], 0, s * (arm[3] ?? 0));", "set(`arm${i}`, arm[0], s * (arm[5] ?? 0), s * arm[1]); set(`fore${i}`, arm[2], s * (arm[4] ?? 0), s * (arm[3] ?? 0));"]]
        : !file.endsWith('src/character.js') ? [] : [["  if (style === 'short' || style === 'spiky') {\n", flow], ["loose = { short: 0.3,", "loose = { flow: 0.3, flowb: 0.3, short: 0.3,"],
        ["  add({ name: `scalp ${key}`", "  if (style.startsWith('flow')) add({ name: 'undercut', color: between(o.skin, o.hair, 0.90), tile: 'cropped', soft: 0, mesh: () => dome([[0, 58], [30, 50], [46, 30], [60, 12], ...CROP.filter(([az]) => az > 64)], 0.012, 0.02, 0.93) });\n  add({ name: `scalp ${key}`"],
        ["if (!hat) return q.isVector3 ? q : round(...q);", "if (!hat) { const at = q.isVector3 ? q.clone() : round(...q); if (style === 'flow') at.y -= 0.055; if (style === 'flowb') at.y -= 0.065; return at; }"],
        ["function dome(line, up, sink, from = 0.62) {", "function dome(line, up, sink, from = 0.62, drop = 0) {"], ["position.push(...p); normal.push(...v.subVectors(p, MIDDLE).normalize())", "position.push(p.x, p.y - drop, p.z); normal.push(...v.subVectors(p, MIDDLE).normalize())"], ["curly ? 0.92 : hat ? 0.9 : 0.8)", "curly ? 0.92 : hat ? 0.9 : 0.8, style === 'flow' ? 0.040 : style === 'flowb' ? 0.045 : 0)"],
        ["mesh: () => dome(HAIRLINE, hat", "mesh: () => dome(style.startsWith('flow') ? [[0, 33], [8, 31], [18, 25], [30, 18], [44, 12], [60, 9], [80, 10], [110, 8], [150, 2], [180, -4]] : HAIRLINE, hat"],
        ["C(part.color).lerp(CREAM, 0.055)", "((q) => q.lerp(CREAM, Math.min(0.055, (q.r + q.g + q.b) * 0.12)))(C(part.color))"], ["color: o.shirt, tile: 'shirt'", "color: o.shirt, tile: o.tee ? undefined : 'shirt'"],
        ["if (o.scarf !== 'scarf' && !['sweater'", "if (!o.tee && o.scarf !== 'scarf' && !['sweater'"]]
      for (const [a, b] of swap) { if (!code.includes(a)) throw new Error('missing ' + a); code = code.replace(a, () => b) }
      return swap.length ? code : undefined } }] }
