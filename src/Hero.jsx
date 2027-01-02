import { useEffect, useRef, useState } from 'react'
import { useT } from './App.jsx'
import Intro, { wanted } from './Intro.jsx'
import { ISLES, SKILLS } from './data.js'

const KEYS = ISLES.map(p => p.k)

export default function Hero({ onLang }) {
  const t = useT()
  const top = useRef(), stage = useRef(), tags = useRef(), world = useRef(null), act = useRef({})
  const [picked, setPicked] = useState(''), [skill, setSkill] = useState(''), [night, setNight] = useState(false)
  const [step, setStep] = useState(0), [flat, setFlat] = useState(false)
  const [intro, setIntro] = useState(wanted), [up, setUp] = useState(false), [load, setLoad] = useState(0), go = useRef()

  const move = by => setPicked(p => KEYS[p ? (KEYS.indexOf(p) + by + KEYS.length) % KEYS.length : by > 0 ? 0 : KEYS.length - 1])
  act.current = { picked, pick: setPicked, pickSkill: k => setSkill(s => (s === k ? '' : k)), toggleSky: () => setNight(n => !n), move, step }

  useEffect(() => {
    let gone = false, tries = 0, timer
    // Building the scene blocks the page, so let the greeting or the still image show first
    const shown = new Promise(r => { go.current = r; if (!intro) requestAnimationFrame(() => setTimeout(r)) })
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
    const boot = async () => {
      stage.current.classList.remove('ready')
      try {
        const { createScene } = await import('./scene/scene.js')
        await shown
        if (gone) return
        world.current = createScene({
          stage: stage.current, track: top.current, calm, tags: [...tags.current.children],
          pick: k => act.current.pick(k), pickSkill: k => act.current.pickSkill(k), toggleSky: () => act.current.toggleSky(),
          shown: () => setUp(true), loading: setLoad,
          lost: () => { world.current = null; if (tries++ < 1) timer = setTimeout(boot, 1200); else setFlat(true) },
        })
        if (act.current.picked) world.current.aim(act.current.picked)
        world.current.night(document.querySelector('#sky').dataset.night === 'true')
      } catch (e) { console.error(e); setFlat(true) }
    }
    boot()
    return () => { gone = true; clearTimeout(timer); world.current?.destroy(); world.current = null }
  }, [])

  useEffect(() => {
    if (intro) return
    try { localStorage.met = 1 } catch {}
    if (!up) return
    const timer = setTimeout(() => world.current?.wave(), 900)
    return () => clearTimeout(timer)
  }, [intro, up])

  useEffect(() => { world.current?.aim(picked) }, [picked])
  useEffect(() => { world.current?.skill(skill) }, [skill])
  useEffect(() => { world.current?.night(night) }, [night])

  useEffect(() => {
    if (flat) return setStep(0)
    const onScroll = () => {
      const r = top.current.getBoundingClientRect()
      setStep(Math.round(Math.min(Math.max(-r.top / Math.max(r.height - innerHeight, 1), 0), 1) * 2))
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [flat])
  useEffect(() => { if (step) setPicked('') }, [step])

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') setPicked('')
      if (act.current.step || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'ArrowRight') act.current.move(1)
      if (e.key === 'ArrowLeft') act.current.move(-1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  const project = ISLES.find(p => p.k === picked), tool = SKILLS.find(s => s.k === skill)

  return (
    <section id="top" ref={top} className={flat ? 'flat' : ''}><i id="skill" />{intro && <Intro up={up || flat} load={load} started={() => go.current()} leave={() => { if (up) world.current?.enter(); else world.current?.hold(true) }} done={() => { go.current(); world.current?.hold(false); setIntro(false) }} />}<div className="pin">
      <header>
        <a className="me" href="#top">Daksun</a>
        <nav>
          <a href="#skill">{t('Skill', 'Skills')}</a>
          <a href="#work">{t('Proyek', 'Projects')}</a>
          <a href="#path">{t('Perjalanan', 'Journey')}</a>
          <a href="#hi">{t('Kontak', 'Contact')}</a>
        </nav>
        <button className="tog" type="button" onClick={onLang}>{t('Read in English', 'Baca bahasa Indonesia')}</button>
      </header>

      <div id="say" aria-live="polite">
        {project ? (
          <article>
            <h2>{project.name}</h2>
            <p>{t(project.text.id, project.text.en)}</p>
            <div className="row">
              <a className="btn" href={project.links[0].url}>{t(project.links[0].id, project.links[0].en)}</a>
              <a className="btn line" href={`/projects/${project.slug}`}>{t('Baca detail', 'Read more')}</a>
              <button className="btn line shut" type="button" aria-label={t('Kembali', 'Back')} onClick={() => setPicked('')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
            </div>
          </article>
        ) : step === 1 ? (
          <article>
            <h2>{t('Saya juga bikin game', 'I make games too')}</h2>
            <p>{t('Fish-fi adalah desa nelayan 3D buatan saya dengan Three.js. Bisa langsung dimainkan di browser, di laptop maupun HP.', 'Fish-fi is a 3D fishing village I made with Three.js. You can play it right in the browser, on a laptop or a phone.')}</p>
            <div className="row"><a className="btn" href="https://fish-fi.kohi-labs.com">{t('Mainkan Fish-fi', 'Play Fish-fi')}</a></div>
          </article>
        ) : step === 2 ? (
          <article>
            <h2>{tool ? tool.name : t('Skill saya', 'My skills')}</h2>
            <p>{!tool ? t('Saya mengerjakan produk dari desain, antarmuka, API, dan database sampai rilis, termasuk agen AI. Klik salah satu logo untuk melihat apa yang saya kerjakan dengannya.', 'I work on a product from its design, interface, API and database to its release, AI agents included. Click a logo to see what I do with it.')
              : tool.text ? t(tool.text.id, tool.text.en) : t('Salah satu alat yang saya kuasai.', 'One of the tools I work with.')}</p>
            <div className="row">
              <a className="btn" href="#work">{t('Lihat proyek', 'See projects')}</a>
              {SKILLS.map(s => <button key={s.k} className="tog sr" type="button" onClick={() => act.current.pickSkill(s.k)}>{s.name}</button>)}
            </div>
          </article>
        ) : (
          <article>
            <h1>Dicky Abdurahman</h1>
            <p>{t('AI Engineer dengan latar full-stack. Saya membangun agen AI dan produk web, dari desain sampai rilis.', 'AI Engineer with a full-stack background. I build AI agents and web products, from design to release.')}</p>
            <div className="row">
              <a className="btn" href="#hi">{t('Hubungi saya', 'Get in touch')}</a>
              <a className="btn line" href="#work">{t('Lihat proyek', 'See projects')}</a>
              <a className="btn line" href="/CV-Dicky-Abdurahman.pdf" download>{t('Unduh CV', 'Download CV')}</a>
            </div>
          </article>
        )}
      </div>

      <div id="stage" ref={stage}>
        <div id="tags" ref={tags}>{ISLES.map(p => (
          <button key={p.k} type="button" data-k={p.k} aria-pressed={picked === p.k} onClick={() => setPicked(picked === p.k ? '' : p.k)}>{p.name}</button>
        ))}</div>
        <div id="hint">
          <span>{t('Klik, geser, atau scroll', 'Click, drag or scroll')}</span>
          <button className="tog" id="sky" type="button" data-night={night} onClick={() => setNight(!night)}>{night ? t('Siang', 'Day') : t('Malam', 'Night')}</button>
        </div>
      </div>

      {step === 0 && !flat && <>
        <button className="arrow prev" type="button" aria-label={t('Proyek sebelumnya', 'Previous project')} onClick={() => move(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
        <button className="arrow next" type="button" aria-label={t('Proyek berikutnya', 'Next project')} onClick={() => move(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
      </>}
    </div></section>
  )
}
