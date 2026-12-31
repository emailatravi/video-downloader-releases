// The home page's first screen: shows each feature in turn. Without script the first one is shown.
;(() => {
  const tour = document.querySelector('.tour')
  if (!tour) return
  const list = tour.querySelector('[role=tablist]')
  const tabs = [...list.children]
  const pause = tour.querySelector('.tour-pause')
  const scene = tour.querySelector('.scene')
  let now = 0

  function show(n, focus) {
    now = (n + tabs.length) % tabs.length
    tabs.forEach((tab, i) => {
      const on = i === now
      tab.setAttribute('aria-selected', String(on))
      tab.tabIndex = on ? 0 : -1
      document.getElementById(tab.getAttribute('aria-controls')).classList.toggle('on', on)
    })
    scene.dataset.shows = tabs[now].id.replace('tour-', '')
    // Only the row moves, never the page.
    if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: tabs[now].offsetLeft - list.offsetLeft - 24, behavior: 'smooth' })
    if (focus) tabs[now].focus({ preventScroll: true })
  }
  function play(on) {
    tour.classList.toggle('plays', on)
    pause.textContent = on ? pause.dataset.sayPause : pause.dataset.sayPlay
  }

  tabs.forEach((tab, i) => tab.addEventListener('click', () => (play(false), show(i))))
  list.addEventListener('keydown', (e) => {
    const to = { ArrowDown: now + 1, ArrowRight: now + 1, ArrowUp: now - 1, ArrowLeft: now - 1, Home: 0, End: tabs.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    play(false)
    show(to, true)
  })
  // The bar under the chosen feature has run out.
  list.addEventListener('animationend', () => show(now + 1))
  pause.addEventListener('click', () => play(!tour.classList.contains('plays')))

  // It waits while someone points at it, has the keyboard in it, or has scrolled past it.
  const why = new Set()
  const wait = (reason, on) => {
    why[on ? 'add' : 'delete'](reason)
    tour.classList.toggle('waits', why.size > 0)
  }
  for (const el of [list, scene]) {
    el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && wait('pointer', true))
    el.addEventListener('pointerleave', () => wait('pointer', false))
  }
  list.addEventListener('focusin', () => wait('focus', tour.querySelector(':focus-visible') !== null))
  list.addEventListener('focusout', () => wait('focus', false))
  new IntersectionObserver(([e]) => wait('away', !e.isIntersecting), { threshold: 0.2 }).observe(scene)

  show(0)
  // Who asked for less motion moves through it themselves.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  pause.hidden = still
  play(!still)
})()
