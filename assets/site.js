// Video Downloader website: small motion touches. Everything works without this script.
;(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

  // ---- Year ----
  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()))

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

  // ---- Hero window tilts up into place ----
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

  // ---- Typing effect in the mock URL field ----
  const typed = document.getElementById('typed')
  if (typed && !reduce) {
    const full = typed.textContent
    let i = 0
    typed.textContent = ''
    const tick = () => {
      typed.textContent = full.slice(0, ++i)
      if (i < full.length) setTimeout(tick, 28 + Math.random() * 40)
    }
    setTimeout(tick, 700)
  }
})()
