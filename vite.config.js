import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { PROJECTS } from './src/data.js'

/* Every project page gets an HTML file of its own, so that a shared link shows its name, text and picture */
let out
const pages = {
  name: 'project-pages', apply: 'build',
  configResolved: c => { out = resolve(c.root, c.build.outDir) },
  closeBundle: async () => {
    const home = await readFile(`${out}/index.html`, 'utf8'), esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    await mkdir(`${out}/projects`, { recursive: true })
    for (const p of PROJECTS) {
      const title = `${p.name} | Dicky Abdurahman`, url = `https://daksun.id/projects/${p.slug}`
      const swap = [
        [/<title>.*?<\/title>/, `<title>${title}</title>`],
        [/(<meta name="description" content=")[^"]*/, `$1${esc(p.text.en)}`], [/(<meta property="og:description" content=")[^"]*/, `$1${esc(p.text.en)}`],
        [/(<meta property="og:title" content=")[^"]*/, `$1${title}`], [/(<meta property="og:url" content=")[^"]*/, `$1${url}`],
        [/(<link rel="canonical" href=")[^"]*/, `$1${url}`], [/(<meta property="og:image" content=")[^"]*/, `$1https://daksun.id${p.img}`],
        [/<link rel="preload" as="image"[^>]*wide[^>]*>\s*/, ''], [/<link rel="preload" as="image"[^>]*tall[^>]*>\s*/, ''],
      ]
      let page = home
      for (const [from, to] of swap) { if (!from.test(page)) throw Error(`index.html has no ${from}`); page = page.replace(from, to) }
      await writeFile(`${out}/projects/${p.slug}.html`, page)
    }
  },
}

export default { plugins: [react(), pages], server: { port: 5200 } }
