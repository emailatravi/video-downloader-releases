// The language menu, and one line for a visitor whose browser prefers another language than the page's. Nobody is sent
// anywhere by themselves, and nothing is asked of a server: what the line says is in the page (scripts/build-languages.mjs).
;(() => {
  const menu = document.querySelector('.languages')
  if (!menu) return
  const KEY = 'language-line'
  const links = [...menu.querySelectorAll('a')]
  document.addEventListener('click', (e) => !menu.contains(e.target) && (menu.open = false))
  menu.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    menu.open = false
    menu.querySelector('summary').focus()
  })
  const done = () => {
    try {
      localStorage.setItem(KEY, 'closed')
    } catch {
      // It is shown again next time.
    }
  }
  // Whoever chose a language knows where the menu is.
  links.forEach((a) => a.addEventListener('click', done))

  /** A browser's language as this website names it. */
  const ours = (tag) => {
    const [base, ...parts] = tag.toLowerCase().split('-')
    if (base === 'zh') return parts.includes('hant') || (!parts.includes('hans') && parts.some((p) => ['tw', 'hk', 'mo'].includes(p))) ? 'zh-Hant' : 'zh-Hans'
    return base === 'pt' ? 'pt-BR' : ['nb', 'nn'].includes(base) ? 'no' : base
  }
  const wanted = navigator.languages.map((tag) => links.find((a) => a.hreflang === ours(tag))).find(Boolean)
  let closed = true
  try {
    closed = localStorage.getItem(KEY) !== null
  } catch {
    // Storage is off: it couldn't be closed for good.
  }
  if (!wanted || wanted.hasAttribute('aria-current') || closed) return
  const line = document.createElement('p')
  line.className = 'language-line'
  line.lang = wanted.lang
  line.dir = wanted.lang === 'ar' ? 'rtl' : 'ltr'
  const link = Object.assign(document.createElement('a'), { href: wanted.href + location.search + location.hash, textContent: wanted.dataset.line })
  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: '×' })
  close.setAttribute('aria-label', wanted.dataset.close)
  link.addEventListener('click', done)
  close.addEventListener('click', () => (done(), line.remove()))
  line.append(link, close)
  document.querySelector('header.nav').before(line)
})()
