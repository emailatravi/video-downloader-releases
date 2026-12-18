#!/usr/bin/env node
// Publishes a version of the Terms of Use and the Privacy Policy (one version covers both).
//
//   node scripts/build-terms.mjs <terms.md> --privacy <privacy.md> --date YYYY-MM-DD [--draft]
//
// Writes:
//   terms/terms.md, privacy/privacy.md   the exact texts the app downloads (hashes in terms.json)
//   terms.json        { version, effectiveDate, url, textUrl, sha256,
//                       privacyUrl, privacyTextUrl, privacySha256 }
//   terms/index.html, privacy/index.html   the readable pages
//
// The version comes from the "**Version:** N" line of each source; both must match. Bump
// it for any wording change in either. Without --draft the script refuses to run while
// [PLACEHOLDERS] remain.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://video-downloader.techutil.app'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const args = process.argv.slice(2)
const date = args[args.indexOf('--date') + 1]
const privacySrc = args.includes('--privacy') ? args[args.indexOf('--privacy') + 1] : undefined
const src = args.find((a, i) => !a.startsWith('--') && !['--date', '--privacy'].includes(args[i - 1]))
const draft = args.includes('--draft')
if (!src || !privacySrc || !args.includes('--date') || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
  console.error('usage: build-terms.mjs <terms.md> --privacy <privacy.md> --date YYYY-MM-DD [--draft]')
  process.exit(2)
}

const DOCS = {
  terms: { src, dir: 'terms', file: 'terms.md', title: 'Terms of Use', nav: 'Terms' },
  privacy: { src: privacySrc, dir: 'privacy', file: 'privacy.md', title: 'Privacy Policy', nav: 'Privacy' },
}
const built = {}
for (const [kind, doc] of Object.entries(DOCS)) built[kind] = build(doc)
if (built.terms.version !== built.privacy.version) {
  console.error(`Version mismatch: Terms v${built.terms.version}, Privacy Policy v${built.privacy.version}.`)
  process.exit(1)
}
writeFileSync(
  join(root, 'terms.json'),
  JSON.stringify(
    {
      version: built.terms.version,
      effectiveDate: date,
      url: `${BASE}/terms/`,
      textUrl: `${BASE}/terms/terms.md`,
      sha256: built.terms.sha256,
      privacyUrl: `${BASE}/privacy/`,
      privacyTextUrl: `${BASE}/privacy/privacy.md`,
      privacySha256: built.privacy.sha256,
    },
    null,
    2,
  ) + '\n',
)
for (const [kind, b] of Object.entries(built)) {
  console.log(`${DOCS[kind].title} v${b.version} (${date})${draft ? ' DRAFT' : ''} sha256 ${b.sha256}`)
}

function build({ src, dir, file, title: docTitle, nav }) {
let text = readFileSync(src, 'utf8')
  .replace(/^<!--[\s\S]*?-->\s*/, '') // drafting notes
  .replace('[YYYY-MM-DD]', date)
  .replace(/\r\n/g, '\n')
  .trimEnd() + '\n'

const left = [...new Set(text.match(/\[[A-Z][A-Z -]+\]/g) || [])]
if (left.length && !draft) {
  console.error(`Placeholders still in ${src}: ${left.join(', ')}. Fill them, or pass --draft.`)
  process.exit(1)
}
const version = Number(text.match(/\*\*Version:\*\*\s*(\d+)/)?.[1])
if (!Number.isInteger(version) || version < 1) {
  console.error('No "**Version:** N" line found.')
  process.exit(1)
}

const sha256 = createHash('sha256').update(text, 'utf8').digest('hex')
mkdirSync(join(root, dir), { recursive: true })
writeFileSync(join(root, dir, file), text)

// ---- Minimal Markdown to HTML (headings, paragraphs, nested lists, bold) ----
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inline = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(https:\/\/[^\s<)]+[^\s<).,])/g, '<a href="$1">$1</a>')
    .replace(/\b([a-z0-9._-]+@[a-z0-9-]+\.[a-z.]*[a-z])\b/gi, '<a href="mailto:$1">$1</a>')
const slug = (s) => s.toLowerCase().replace(/^\d+\.\s*/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const lines = text.split('\n')
let title = docTitle
const toc = []
const out = []
const meta = []
let para = []
const stack = [] // { type: 'ul'|'ol', indent }

const flushPara = () => {
  if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`)
  para = []
}
const closeLists = (toIndent = -1) => {
  while (stack.length && stack.at(-1).indent > toIndent) {
    out.push(`</li></${stack.pop().type}>`)
  }
}
let inSummary = false

for (const raw of lines) {
  const line = raw.replace(/\s+$/, '')
  const li = line.match(/^(\s*)(-|\d+\.)\s+(.*)$/)
  if (/^# /.test(line)) {
    title = line.slice(2).trim()
    continue
  }
  const m = line.match(/^\*\*(Version|Effective date|Latest version):\*\*\s*(.*)$/)
  if (m) {
    meta.push([m[1], m[2]])
    continue
  }
  if (/^## /.test(line)) {
    flushPara()
    closeLists()
    if (inSummary) out.push('</div>'), (inSummary = false)
    const h = line.slice(3).trim()
    const id = slug(h)
    toc.push([id, h])
    if (/summary/i.test(h)) out.push('<div class="summary">'), (inSummary = true)
    out.push(`<h2 id="${id}">${inline(h)}</h2>`)
    continue
  }
  if (li) {
    flushPara()
    const indent = li[1].length
    const type = li[2] === '-' ? 'ul' : 'ol'
    if (!stack.length || indent > stack.at(-1).indent) {
      out.push(`<${type}><li>`)
      stack.push({ type, indent })
    } else {
      closeLists(indent)
      out.push('</li><li>')
    }
    out.push(inline(li[3]))
    continue
  }
  if (!line.trim()) {
    flushPara()
    continue
  }
  if (stack.length && /^\s+/.test(line)) {
    out.push(' ' + inline(line.trim())) // continuation of a list item
    continue
  }
  closeLists()
  para.push(line.trim())
}
flushPara()
closeLists()
if (inSummary) out.push('</div>')

const metaHtml = meta
  .filter(([k]) => k !== 'Latest version')
  .map(([k, v]) => `<span>${esc(k)}: ${esc(v)}</span>`)
  .join('')

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${docTitle} · Video Downloader</title>
  <meta name="description" content="${docTitle} for the Video Downloader desktop app, version ${version}." />
  <meta name="color-scheme" content="dark light" />
  <link rel="canonical" href="${BASE}/${dir}/" />
  <meta name="robots" content="${draft ? 'noindex' : 'index, follow'}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Video Downloader by TechUtil" />
  <meta property="og:url" content="${BASE}/${dir}/" />
  <meta property="og:title" content="${docTitle} · Video Downloader" />
  <meta property="og:description" content="${docTitle} for the Video Downloader desktop app by TechUtil, version ${version}." />
  <meta property="og:image" content="${BASE}/assets/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${BASE}/assets/og-image.png" />
  <link rel="icon" href="../favicon.ico" sizes="48x48" />
  <link rel="icon" href="../assets/logo.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="../apple-touch-icon.png" />
  <link rel="stylesheet" href="../assets/site.css" />
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="nav scrolled">
    <div class="wrap">
      <a class="brand" href="../index.html"><img src="../assets/logo.svg" alt="" width="28" height="28" />Video Downloader</a>
      <nav class="nav-links" aria-label="Primary">
        <a class="wide-only" href="../index.html#features">Features</a>
        <a class="wide-only" href="../index.html#how">How it works</a>
        <a href="../index.html#faq">FAQ</a>
        <a href="../terms/index.html"${dir === 'terms' ? ' aria-current="page"' : ''}>Terms</a>
        <a href="../privacy/index.html"${dir === 'privacy' ? ' aria-current="page"' : ''}>Privacy</a>
      </nav>
      <a class="btn btn-primary btn-sm" href="../index.html#download">Download</a>
    </div>
  </header>
  <main id="main" class="doc">
    <div class="wrap doc-grid">
      <aside class="toc" aria-label="On this page">
        <b>On this page</b>
        <ol>${toc.map(([id, h]) => `<li><a href="#${id}">${esc(h)}</a></li>`).join('')}</ol>
      </aside>
      <article>
        <div class="doc-head">
          <span class="eyebrow">Legal</span>
          <h1>${esc(title.replace(/^Video Downloader:\s*/, ''))}</h1>
          <div class="doc-meta">${metaHtml}${draft ? '<span>Draft</span>' : ''}</div>
        </div>
        <div class="prose">
${out.join('\n')}
        </div>
        <p class="hash mt48">Plain text: <a href="${file}">${file}</a> · SHA-256 ${sha256}</p>
      </article>
    </div>
  </main>
  <footer>
    <div class="wrap">
      <a class="brand" href="../index.html"><img src="../assets/logo.svg" alt="" width="28" height="28" />Video Downloader</a>
      <nav aria-label="Footer">
        <a href="../index.html#download">Download</a>
        <a href="../index.html#faq">FAQ</a>
        <a href="../terms/index.html">Terms of Use</a>
        <a href="../privacy/index.html">Privacy Policy</a>
        <a href="mailto:video.downloader@techutil.app">Contact</a>
      </nav>
      <p class="fine">© ${date.slice(0, 4)} TechUtil. This website counts visits with Cloudflare Web Analytics, which uses no cookies and collects no personal data. The app sends usage data and crash reports only if you opt in; see the <a href="../privacy/index.html">Privacy Policy</a>.</p>
    </div>
  </footer>
</body>
</html>
`
writeFileSync(join(root, dir, 'index.html'), page)
if (left.length) console.log(`Placeholders left in ${file}: ${left.join(', ')}`)
return { version, sha256 }
}
