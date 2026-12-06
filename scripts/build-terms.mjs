#!/usr/bin/env node
// Publishes a version of the Terms of Use.
//
//   node scripts/build-terms.mjs <source.md> --date YYYY-MM-DD [--draft]
//
// Writes:
//   terms/terms.md     the exact text the app downloads (its sha256 goes in terms.json)
//   terms.json         { version, effectiveDate, url, textUrl, sha256 }
//   terms/index.html   the readable page
//
// The version comes from the "**Version:** N" line of the source. Bump it for any wording
// change. Without --draft the script refuses to run while [PLACEHOLDERS] remain.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://video-downloader.techutil.app'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const args = process.argv.slice(2)
const src = args.find((a) => !a.startsWith('--') && !/^\d{4}-\d{2}-\d{2}$/.test(a))
const date = args[args.indexOf('--date') + 1]
const draft = args.includes('--draft')
if (!src || !args.includes('--date') || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
  console.error('usage: build-terms.mjs <source.md> --date YYYY-MM-DD [--draft]')
  process.exit(2)
}

let text = readFileSync(src, 'utf8')
  .replace(/^<!--[\s\S]*?-->\s*/, '') // drafting notes
  .replace('[YYYY-MM-DD]', date)
  .replace(/\r\n/g, '\n')
  .trimEnd() + '\n'

const left = [...new Set(text.match(/\[[A-Z][A-Z -]+\]/g) || [])]
if (left.length && !draft) {
  console.error(`Placeholders still in the terms: ${left.join(', ')}. Fill them, or pass --draft.`)
  process.exit(1)
}
const version = Number(text.match(/\*\*Version:\*\*\s*(\d+)/)?.[1])
if (!Number.isInteger(version) || version < 1) {
  console.error('No "**Version:** N" line found.')
  process.exit(1)
}

const sha256 = createHash('sha256').update(text, 'utf8').digest('hex')
writeFileSync(join(root, 'terms/terms.md'), text)
writeFileSync(
  join(root, 'terms.json'),
  JSON.stringify({ version, effectiveDate: date, url: `${BASE}/terms/`, textUrl: `${BASE}/terms/terms.md`, sha256 }, null, 2) + '\n',
)

// ---- Minimal Markdown to HTML (headings, paragraphs, nested lists, bold) ----
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inline = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(https:\/\/[^\s<)]+[^\s<).,])/g, '<a href="$1">$1</a>')
    .replace(/\b([a-z0-9._-]+@[a-z0-9-]+\.[a-z.]*[a-z])\b/gi, '<a href="mailto:$1">$1</a>')
const slug = (s) => s.toLowerCase().replace(/^\d+\.\s*/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const lines = text.split('\n')
let title = 'Terms of Use'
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
  <title>Terms of Use · Video Downloader</title>
  <meta name="description" content="Terms of Use for the Video Downloader desktop app, version ${version}." />
  <meta name="color-scheme" content="dark light" />
  <link rel="canonical" href="${BASE}/terms/" />
  <meta name="robots" content="${draft ? 'noindex' : 'index, follow'}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Video Downloader by TechUtil" />
  <meta property="og:url" content="${BASE}/terms/" />
  <meta property="og:title" content="Terms of Use · Video Downloader" />
  <meta property="og:description" content="Terms of Use for the Video Downloader desktop app by TechUtil, version ${version}." />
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
        <a href="index.html" aria-current="page">Terms</a>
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
        <p class="hash mt48">Plain text: <a href="terms.md">terms.md</a> · SHA-256 ${sha256}</p>
      </article>
    </div>
  </main>
  <footer>
    <div class="wrap">
      <a class="brand" href="../index.html"><img src="../assets/logo.svg" alt="" width="28" height="28" />Video Downloader</a>
      <nav aria-label="Footer">
        <a href="../index.html#download">Download</a>
        <a href="../index.html#faq">FAQ</a>
        <a href="index.html">Terms of Use</a>
        <a href="mailto:ravi@techutil.app">Contact</a>
      </nav>
      <p class="fine">© ${date.slice(0, 4)} TechUtil. This website counts visits with Cloudflare Web Analytics, which uses no cookies and collects no personal data. The app itself has no analytics.</p>
    </div>
  </footer>
</body>
</html>
`
writeFileSync(join(root, 'terms/index.html'), page)
console.log(`Terms v${version} (${date})${draft ? ' DRAFT' : ''} sha256 ${sha256}`)
if (left.length) console.log(`Placeholders left: ${left.join(', ')}`)
