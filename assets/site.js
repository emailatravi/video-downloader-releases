// Video Downloader website. Fills download links from the latest GitHub release and adds
// small motion touches. Everything degrades to plain links if this script or the API fails.
;(() => {
  const REPO = 'emailatravi/video-downloader-releases'
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

  // ---- Which OS is this? ----
  function detectOS() {
    const p = (navigator.userAgentData?.platform || navigator.platform || '').toLowerCase()
    const ua = navigator.userAgent.toLowerCase()
    if (/iphone|ipad|android/.test(ua)) return 'mobile'
    if (p.includes('mac') || ua.includes('mac os')) return 'mac'
    if (p.includes('win') || ua.includes('windows')) return 'win'
    if (p.includes('linux') || ua.includes('linux')) return 'linux'
    return 'other'
  }
  const os = detectOS()

  // Apple Silicon can't be read reliably from the UA; WebGL renderer is the usual hint.
  function macArch() {
    try {
      const gl = document.createElement('canvas').getContext('webgl')
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
      const r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
      if (/apple m\d|apple gpu/i.test(r)) return 'arm64'
      if (/intel|amd|radeon|nvidia/i.test(r)) return 'x64'
    } catch {}
    return 'arm64'
  }

  const card = document.querySelector(`.platform[data-os="${os}"]`)
  if (card) card.classList.add('current')

  const labels = {
    mac: ['Download for macOS', 'macOS 12 or later · Apple Silicon and Intel'],
    win: ['Download for Windows', 'Windows 10 or 11 · 64-bit'],
    linux: ['Download for Linux', 'AppImage or .deb · 64-bit (x64)'],
  }
  if (labels[os]) {
    document.querySelectorAll('[data-primary-label]').forEach((el) => (el.textContent = labels[os][0]))
    const note = document.querySelector('[data-primary-note]')
    if (note) note.textContent = labels[os][1]
  }

  const mb = (n) => `${Math.round(n / 1048576)} MB`

  // ---- Latest release ----
  fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((rel) => {
      const assets = rel.assets || []
      // `suffix` may list alternatives with `|`: Tauri builds (0.3.0 on) are named darwin-*/win32-x64/linux-x64,
      // the Electron ones (0.2.x) mac-*/win-x64/linux-x86_64/amd64.
      const find = (suffix) => suffix.split('|').map((s) => assets.find((a) => a.name.endsWith(s) && !a.name.includes('-qa.'))).find(Boolean)
      const version = String(rel.tag_name || '').replace(/^v/, '')
      if (version) document.querySelectorAll('[data-version]').forEach((el) => (el.textContent = version))
      if (rel.published_at) {
        const d = new Date(rel.published_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
        document.querySelectorAll('[data-date]').forEach((el) => (el.textContent = `, released ${d}`))
      }
      document.querySelectorAll('[data-asset]').forEach((a) => {
        const asset = find(a.dataset.asset)
        if (!asset) return
        a.href = asset.browser_download_url
        const s = a.querySelector('.size')
        if (s) s.textContent = `· ${mb(asset.size)}`
      })
      const sums = find('SHA256SUMS.txt')
      const sumLink = document.querySelector('[data-checksums]')
      if (sumLink) sumLink.href = sums ? sums.browser_download_url : rel.html_url

      // Hero button downloads the right file directly.
      let primary = null
      if (os === 'mac') primary = find(`darwin-${macArch()}.dmg|mac-${macArch()}.dmg`)
      if (os === 'win') primary = find('win32-x64.exe|win-x64.exe')
      if (os === 'linux') primary = find('.AppImage')
      if (primary) document.querySelectorAll('.hero [data-primary-dl]').forEach((a) => (a.href = primary.browser_download_url))
    })
    .catch(() => {
      const sumLink = document.querySelector('[data-checksums]')
      if (sumLink) sumLink.href = `https://github.com/${REPO}/releases/latest`
    })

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
