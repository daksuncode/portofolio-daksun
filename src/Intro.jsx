import { useEffect, useLayoutEffect, useRef } from 'react'
import { useT } from './App.jsx'

const HOLD = 700, PATIENCE = 30000 // how long the greeting stays once typed: with the scene ready, and at most

/* Types a greeting on black until the 3D scene behind it can be used. Faster for someone who has seen it before.
   The letters and the caret are compositor animations, so they keep moving while the scene blocks the page. */
export const wanted = () => {
  if (location.search === '?intro') return true
  return ['', '#top', '#skill'].includes(location.hash) && !matchMedia('(prefers-reduced-motion:reduce)').matches
}

export default function Intro({ up, load, started, leave, done }) {
  const t = useT(), box = useRef(), caret = useRef(), typed = useRef(0), left = useRef(false)
  const lines = [
    t('Hai! Saya Dicky Abdurahman.', "Hi! I'm Dicky Abdurahman."),
    t('Co-Founder, AI Engineer & Full-Stack Engineer di Kohi Labs.', 'Co-Founder, AI Engineer & Full-Stack Engineer at Kohi Labs.'),
    t('Saya membuat produk web, dunia 3D, dan agen AI.', 'I make web products, 3D worlds and AI agents.'),
    '$ open daksun.id',
  ]

  // The caret grows into a window on the scene. Four black panels around it only have to move, which stays smooth
  // while the scene is drawing
  const go = () => {
    if (left.current) return
    left.current = true
    const el = box.current, W = el.clientWidth, H = el.clientHeight, wide = innerWidth > 900, r = caret.current.firstChild.getBoundingClientRect()
    const from = r.height > 1 ? [r.left, r.top, r.width, r.height] : [W / 2, H / 2, 1, 1]
    const mid = wide ? [W * .5, H * .16, W * .38, H * .68] : [W * .12, H * .4, W * .76, H * .42], full = [-2, -2, W + 4, H + 4]
    const run = (node, at) => node.animate([from, from, mid, mid, full].map((q, i) => ({ ...at(...q, i), offset: [0, .1, .45, .52, 1][i], easing: i === 1 ? 'cubic-bezier(.2,.9,.3,1)' : 'cubic-bezier(.7,0,.2,1)' })), { duration: 1700, fill: 'both' })
    const [fill, top, bottom, west, east] = el.querySelectorAll('[data-pane]')
    el.classList.add('go'); leave()
    run(fill, (x, y, w, h, i) => ({ transform: `translate(${x}px,${y}px) scale(${w / 100},${h / 100})`, opacity: i < 2 ? 1 : 0 }))
    run(top, (x, y) => ({ transform: `translateY(${y}px)` })); run(bottom, (x, y, w, h) => ({ transform: `translateY(${y + h}px)` }))
    run(west, x => ({ transform: `translateX(${x}px)` })); run(east, (x, y, w) => ({ transform: `translateX(${x + w}px)` }))
      .finished.then(() => box.current?.close(), () => {})
  }

  useLayoutEffect(() => { box.current.showModal(); box.current.focus() }, [])

  useEffect(() => {
    let gone = false
    const type = () => {
      if (gone) return
      const home = caret.current.offsetParent.getBoundingClientRect(), stops = []
      let at = 300, met
      try { met = localStorage.met && location.search !== '?intro' } catch {}
      const [CHAR, PAUSE] = met ? [14, 160] : [36, 480]
      for (const line of box.current.querySelectorAll('[data-line]')) {
        for (const c of line.querySelectorAll('i')) {
          c.animate({ opacity: [0, 1] }, { duration: 1, delay: at, fill: 'both' })
          const r = c.getBoundingClientRect()
          stops.push([at, `translate(${r.right - home.left + 3}px,${r.top - home.top + r.height * .08}px) scale(${r.width / 100},${r.height * .84 / 100})`]); at += CHAR
        }
        at += PAUSE
      }
      caret.current.animate(stops.map(([ms, transform]) => ({ transform, offset: ms / at, easing: 'steps(1,end)' })), { duration: at, fill: 'both' })
      typed.current = performance.now() + at
      requestAnimationFrame(() => setTimeout(started, 60))
    }
    Promise.race([document.fonts.load('600 40px "Geist Mono"'), new Promise(r => setTimeout(r, 800))]).then(type, type)
    return () => { gone = true }
  }, [])

  useEffect(() => {
    let timer
    const check = () => {
      const over = typed.current ? performance.now() - typed.current : -1
      if (over > (up ? HOLD : PATIENCE)) go(); else timer = setTimeout(check, 100)
    }
    check()
    return () => clearTimeout(timer)
  }, [up])

  return (
    <dialog id="intro" ref={box} tabIndex={-1} aria-label={lines[0]} onClose={done} onCancel={e => { e.preventDefault(); go() }} onClick={() => up && go()}>
      {['fill', 'top', 'bottom', 'west', 'east'].map(k => <em key={k} data-pane={k} />)}
      <div>
        {lines.map((line, n) => (
          <p key={n} data-line><span className="read">{line}</span><span aria-hidden="true">{line.split(' ').map((word, w) => <span key={w}>{w > 0 && ' '}<b className={word === '$' ? 'sign' : undefined}>{[...word].map((c, i) => <i key={i}>{c}</i>)}</b></span>)}</span></p>
        ))}
        <s ref={caret} aria-hidden="true"><u /></s>
      </div>
      <span className="load">{up ? t('Siap', 'Ready') : t('Menyiapkan dunia 3D', 'Preparing the 3D world') + ` ${Math.round(load * 100)}%`}</span>
      <button className="tog" type="button" onClick={go}>{t('Lewati', 'Skip')}</button>
    </dialog>
  )
}
