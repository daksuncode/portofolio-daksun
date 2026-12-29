import { createContext, useContext, useEffect, useState } from 'react'
import Hero from './Hero.jsx'
import { COMMITS, PROJECTS } from './data.js'

const Lang = createContext('id')
export const useT = () => { const l = useContext(Lang); return (id, en) => (l === 'id' ? id : en) }
const EMAIL = 'dicky@kohi-labs.com'

const remembered = () => {
  let l
  try { l = localStorage.lang } catch {}
  return l === 'id' || l === 'en' ? l : navigator.language.startsWith('id') ? 'id' : 'en'
}

export default function App() {
  const [lang, setLang] = useState(remembered)
  useEffect(() => {
    document.documentElement.lang = lang
    try { localStorage.lang = lang } catch {}
  }, [lang])
  return (
    <Lang.Provider value={lang}>
      <Hero onLang={() => setLang(lang === 'id' ? 'en' : 'id')} />
      <Visitors />
      <Work />
      <Git />
      <Journey />
      <Contact />
    </Lang.Provider>
  )
}

function Visitors() {
  const t = useT()
  const cards = [
    [t('Mencari engineer', 'Hiring an engineer'),
      t('Saya menulis frontend, backend, dan deployment, dan pernah bekerja di UI/UX research & design di IDCloudHost. Jadi saya bisa ikut sejak desain, bukan hanya setelahnya.', 'I write frontend, backend and deployment, and I have worked in UI/UX research & design at IDCloudHost. So I can join at the design stage, not only after it.'),
      'https://github.com/daksuncode', t('Buka GitHub saya', 'Open my GitHub')],
    [t('Punya masalah bisnis', 'Solving a business problem'),
      t('Ceritakan masalahnya, belum perlu ada spesifikasi. Bersama Kohi Labs, saya bantu memilih solusi yang masuk akal lalu membangunnya.', "Tell me the problem; you don't need a spec yet. With Kohi Labs, I help you choose a sensible solution and then build it."),
      'https://www.kohi-labs.com', t('Kenali Kohi Labs', 'Meet Kohi Labs')],
    [t('Cuma penasaran', 'Just curious'),
      t('Mulai dari Fish-fi, desa nelayan 3D yang bisa dimainkan langsung di browser. Itu cara paling cepat untuk tahu apa yang saya suka buat.', 'Start with Fish-fi, a 3D fishing village you can play right in the browser. It is the quickest way to see what I like to make.'),
      'https://fish-fi.kohi-labs.com', t('Mainkan Fish-fi', 'Play Fish-fi')],
  ]
  return (
    <section id="for" className="band"><div className="in">
      <h2>{t('Anda ke sini untuk apa?', 'What brings you here?')}</h2>
      <div className="three">{cards.map(([title, text, url, label]) => (
        <div key={url}><h3>{title}</h3><p>{text}</p><a href={url}>{label}</a></div>
      ))}</div>
    </div></section>
  )
}

const WORKS = PROJECTS.filter(p => p.img)
const FILTERS = [...new Set(WORKS.flatMap(p => p.skills))]

function Work() {
  const t = useT(), [only, setOnly] = useState('')
  return (
    <section id="work" className="band"><div className="in">
      <h2>{t('Proyek dan alat yang saya pakai', 'Projects, and what I build them with')}</h2>
      <div id="chips" className="row">{FILTERS.map(s => (
        <button key={s} type="button" aria-pressed={only === s} onClick={() => setOnly(only === s ? '' : s)}>{s}</button>
      ))}</div>
      <p>{t('Pilih satu skill untuk melihat proyek yang memakainya.', 'Pick a skill to see which projects use it.')}</p>
      <div>{WORKS.map(p => (
        <article key={p.k} className={only && !p.skills.includes(only) ? 'work off' : 'work'}>
          <img src={p.img} alt={t(p.alt.id, p.alt.en)} loading="lazy" />
          <div>
            <h3>{p.name}</h3>
            <p>{t(p.text.id, p.text.en)}</p>
            <p className="stack">{p.skills.join(', ')}</p>
            <span className="row">{p.links.map((l, i) => <a key={l.url} className={i ? 'btn line' : 'btn'} href={l.url}>{t(l.id, l.en)}</a>)}</span>
          </div>
        </article>
      ))}</div>
    </div></section>
  )
}

const START = Date.UTC(2026, 4, 4), DAY = 864e5
const CELLS = Array.from({ length: 239 }, (_, i) => { const d = new Date(START + i * DAY); return { d, n: COMMITS[d.toISOString().slice(5, 10)] || 0 } })
const TOTAL = Object.values(COMMITS).reduce((a, b) => a + b, 0)
const shade = n => (n > 40 ? 100 : n > 20 ? 84 : n > 8 ? 64 : 42)

function Git() {
  const t = useT(), [at, setAt] = useState(CELLS.length - 1), { d, n } = CELLS[at]
  const fmt = (date, o) => date.toLocaleDateString(t('id', 'en-GB'), { timeZone: 'UTC', ...o })
  const tell = e => { const i = [...e.currentTarget.children].indexOf(e.target); if (i >= 0) setAt(i) }
  const weeks = Math.ceil(CELLS.length / 7)
  return (
    <section id="git" className="band"><div className="in">
      <h2>Git 2026 Recap</h2>
      <p className="from">{t('GitLab, Gitea, dan GitHub', 'GitLab, Gitea and GitHub')}</p>
      <div className="two">
        <div><b>{Object.keys(COMMITS).length}</b><span>{t('hari aktif dalam 8 bulan', 'active days in 8 months')}</span></div>
        <p>{t(`${TOTAL.toLocaleString('id')} commit dari 7 Mei sampai 28 Desember 2026. Commit milik rekan tim tidak dihitung. Minggu terakhir Desember paling padat karena Fish-fi.`, `${TOTAL.toLocaleString('en')} commits from 7 May to 28 December 2026. Commits by teammates are not counted. The last week of December is the busiest because of Fish-fi.`)}</p>
      </div>
      <div id="heat" role="img" aria-label={t('Commit per hari, Mei sampai Desember 2026', 'Commits per day, May to December 2026')} onPointerOver={tell} onClick={tell}>
        {CELLS.map((c, i) => <i key={i} style={c.n ? { background: `color-mix(in srgb,var(--sun) ${shade(c.n)}%,#0a4fbd)` } : undefined} />)}
      </div>
      <div id="months" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${weeks},minmax(0,1fr))` }}>
        {[4, 5, 6, 7, 8, 9, 10, 11].map(m => { const s = new Date(Date.UTC(2026, m, m === 4 ? 4 : 1)); return <span key={m} style={{ gridRow: 1, gridColumn: `${Math.floor((s - START) / DAY / 7) + 1}/span 4` }}>{fmt(s, { month: 'short' })}</span> })}
      </div>
      <p id="tell">{fmt(d, { day: 'numeric', month: 'long' })}: {t(`${n || 'tidak ada'} commit`, `${n || 'no'} commit${n === 1 ? '' : 's'}`)}</p>
    </div></section>
  )
}

function Journey() {
  const t = useT()
  const steps = [
    ['2012', t('Mulai ngoding saat SMP.', 'Started coding in middle school.')],
    ['2015', t('Masuk SMK, jurusan listrik dan otomasi industri.', 'Vocational high school, electrical and industrial automation.')],
    ['2019', t('Kuliah S1 Ilmu Komputer di Universitas Pakuan.', 'Began a Computer Science degree at Universitas Pakuan.')],
    ['2025', t('Menerbitkan jurnal evaluasi usability LMS mobile Universitas Pakuan, sebagai penulis pertama.', "Published a journal paper on the usability of Universitas Pakuan's mobile LMS, as first author.")],
    [t('Kini', 'Now'), t('Co-Founder & Full-Stack Engineer di Kohi Labs.', 'Co-Founder & Full-Stack Engineer at Kohi Labs.')],
  ]
  return (
    <section id="path" className="band"><div className="in">
      <h2>{t('Dari ngoding di SMP sampai Kohi Labs', 'From coding in middle school to Kohi Labs')}</h2>
      <ol>{steps.map(([year, text]) => <li key={year}><b>{year}</b>{text}</li>)}</ol>
      <div className="two">
        <div><h3>{t('Asisten dosen praktikum', 'Assistant lecturer')}</h3><p>{t('Mengajar desain grafis, logo dan branding, hingga UI/UX di program vokasi Universitas Pakuan.', 'Taught graphic design, logo and branding, and UI/UX in the vocational programme at Universitas Pakuan.')}</p></div>
        <div><h3>{t('UI/UX di IDCloudHost', 'UI/UX at IDCloudHost')}</h3><p>{t('Riset dan desain, termasuk menyusun information architecture untuk navigasi produk.', 'Research and design, including the information architecture for product navigation.')}</p></div>
      </div>
    </div></section>
  )
}

function Contact() {
  const t = useT(), [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(EMAIL); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { getSelection().selectAllChildren(document.getElementById('mail')) }
  }
  return (
    <>
      <section id="hi" className="band"><div className="in">
        <h2>{t('Kirim saya email', 'Send me an email')}</h2>
        <a id="mail" href={`mailto:${EMAIL}`}>{EMAIL}</a>
        <div className="row">
          <button className="btn" type="button" aria-live="polite" onClick={copy}>{copied ? t('Tersalin', 'Copied') : t('Salin alamat', 'Copy address')}</button>
          <a className="btn line" href="https://github.com/daksuncode">GitHub</a>
          <a className="btn line" href="https://dribbble.com/dickyab">Dribbble</a>
          <a className="btn line" href="https://www.kohi-labs.com">Kohi Labs</a>
        </div>
      </div></section>
      <footer><div className="in">Dicky Abdurahman (Daksun)</div></footer>
    </>
  )
}
