// Video Downloader website: small motion touches. Everything works without this script.
;(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

  // ---- Year ----
  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()))

  // ---- The visitor's browser: its card is marked, and the main button installs directly ----
  // Whether a browser's version is out is said once, by its card: a link there means it is.
  const ua = navigator.userAgent
  const browser = /Mobi|Android|iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? undefined
    : /Edg\//.test(ua) ? 'edge' : /Firefox\//.test(ua) ? 'firefox' : /Chrome\//.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : undefined
  const cards = [...document.querySelectorAll('[data-browser]')]
  const card = cards.find((c) => c.dataset.browser === browser)
  const get = document.querySelector('[data-get]')
  if (card && get) {
    card.classList.add('current')
    const nameOf = (c) => c.querySelector('h3').textContent
    const link = card.querySelector('a.btn')
    const note = document.querySelector('[data-get-note]')
    if (link) {
      get.href = link.href
      document.querySelector('[data-get-label]').textContent = link.textContent
      note.textContent = `${card.querySelector('.req').textContent} · Free`
    } else {
      const ready = cards.filter((c) => c.querySelector('a.btn')).map(nameOf)
      note.textContent = `Coming soon for ${nameOf(card)}.${ready.length ? ` Available now for ${new Intl.ListFormat('en').format(ready)}.` : ''}`
    }
  }

  // ---- Nav border on scroll ----
  const nav = document.querySelector('.nav')
  const onScroll = () => nav && nav.classList.toggle('scrolled', scrollY > 8)
  addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  // ---- Reveal on scroll ----
  const items = document.querySelectorAll('.reveal')
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'))
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return
          const siblings = [...e.target.parentElement.children].filter((c) => c.classList.contains('reveal'))
          e.target.style.transitionDelay = `${Math.min(siblings.indexOf(e.target), 6) * 60}ms`
          e.target.classList.add('in')
          io.unobserve(e.target)
        })
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    items.forEach((el) => io.observe(el))
  }

  // ---- Hero picture tilts up into place ----
  const stage = document.getElementById('stage')
  if (stage) requestAnimationFrame(() => setTimeout(() => stage.classList.add('in'), reduce ? 0 : 250))

  // ---- Feature cards follow the pointer with a soft glow ----
  document.querySelectorAll('.feature').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    })
  })
})()
