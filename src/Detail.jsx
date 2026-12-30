import { useEffect } from 'react'
import { Contact, useT } from './App.jsx'
import { PROJECTS } from './data.js'
import { DETAILS } from './details.js'

export default function Detail({ project: p, onLang }) {
  const t = useT(), { lead, facts, parts, pics = [] } = DETAILS[p.k]
  const next = PROJECTS[(PROJECTS.indexOf(p) + 1) % PROJECTS.length]
  useEffect(() => { document.title = `${p.name} | Dicky Abdurahman` }, [p])
  return (
    <>
      <div id="cover">
        <header>
          <a className="me" href="/">Daksun</a>
          <nav>
            <a href="/#work">{t('Proyek', 'Projects')}</a>
            <a href="/#path">{t('Perjalanan', 'Journey')}</a>
            <a href="#hi">{t('Kontak', 'Contact')}</a>
          </nav>
          <button className="tog" type="button" onClick={onLang}>{t('Read in English', 'Baca bahasa Indonesia')}</button>
        </header>
        <div className="band"><div className="in">
          <div>
            <a href="/#work">{t('Semua proyek', 'All projects')}</a>
            <h1>{p.name}</h1>
            <p>{t(...lead)}</p>
            <div className="row">{p.links.map((l, i) => <a key={l.url} className={i ? 'btn line' : 'btn'} href={l.url}>{t(l.id, l.en)}</a>)}</div>
          </div>
          <img src={p.img} alt={t(p.alt.id, p.alt.en)} width="1280" height="800" />
        </div></div>
      </div>
      <main>
        <div id="facts" className="band"><dl className="in">{facts.map(([name, value]) => <div key={name[1]}><dt>{t(...name)}</dt><dd>{t(...value)}</dd></div>)}</dl></div>
        <div id="story" className="band"><div className="in">
          {parts.map(([title, ...texts]) => <section key={title[1]}><h2>{t(...title)}</h2><div>{texts.map(x => <p key={x[1]}>{t(...x)}</p>)}</div></section>)}
          {pics.length > 0 && <div id="pics">{pics.map(([src, says]) => <figure key={src}><img src={src} alt="" width="1280" height="720" loading="lazy" /><figcaption>{t(...says)}</figcaption></figure>)}</div>}
        </div></div>
        <a id="next" className="band" href={`/projects/${next.slug}`}><span className="in"><span>{t('Proyek berikutnya', 'Next project')}</span><b>{next.name}</b></span></a>
      </main>
      <Contact />
    </>
  )
}
