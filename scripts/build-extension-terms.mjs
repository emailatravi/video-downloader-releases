#!/usr/bin/env node
// Builds the browser extension's Terms of Use page, extension/terms/index.html.
//
//   node scripts/build-extension-terms.mjs <extension-terms.md> [--draft] [--date-later]
//
// The source is legal/extension-terms.md in the source repo, with its "**Version:** N" and
// "**Effective date:** YYYY-MM-DD" lines. A draft page says so and is kept out of search engines.
// --date-later: a page prepared before its release day, with a placeholder for the date; never push it. terms.json and
// /terms/ belong to the retired desktop app (build-terms.mjs) and are not touched.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { esc, renderLegal } from './legal-markdown.mjs'

const BASE = 'https://video-downloader.techutil.app'
const URL_ = `${BASE}/extension/terms/`
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const args = process.argv.slice(2)
const draft = args.includes('--draft')
const dateLater = args.includes('--date-later')
const src = args.find((a) => !a.startsWith('--'))
if (!src) {
  console.error('usage: build-extension-terms.mjs <extension-terms.md> [--draft] [--date-later]')
  process.exit(2)
}

const text = readFileSync(src, 'utf8').replace(/\r\n/g, '\n').replace(/^<!--[\s\S]*?-->\s*/, '')
const { meta, toc, html } = renderLegal(text)
const version = Number(meta.find(([k]) => k === 'Version')?.[1])
if (!Number.isInteger(version) || version < 1) {
  console.error('No "**Version:** N" line found.')
  process.exit(1)
}

const date = meta.find(([k]) => k === 'Effective date')?.[1]
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) {
  console.error('No "**Effective date:** YYYY-MM-DD" line found.')
  process.exit(1)
}

const description = `Terms of Use of PartSave – Video Downloader, the browser extension for Chrome, Edge, Firefox and Safari, version ${version}.`
const metaHtml = meta
  .filter(([k]) => k !== 'Latest version')
  .map(([k, v]) => [k, dateLater && k === 'Effective date' ? '[set on release day]' : v])
  .map(([k, v]) => `<span>${esc(k)}: ${esc(v)}</span>`)
  .join('')

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Terms of Use · PartSave – Video Downloader</title>
  <meta name="description" content="${description}" />
  <meta name="color-scheme" content="dark light" />
  <link rel="canonical" href="${URL_}" />
  <meta name="robots" content="${draft ? 'noindex' : 'index, follow'}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="PartSave by TechUtil" />
  <meta property="og:url" content="${URL_}" />
  <meta property="og:title" content="Terms of Use · PartSave – Video Downloader" />
  <meta property="og:description" content="${description}" />
  <meta property="og:image" content="${BASE}/assets/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${BASE}/assets/og-image.png" />
  <link rel="icon" href="../../favicon.ico" sizes="48x48" />
  <link rel="icon" href="../../assets/logo.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="../../apple-touch-icon.png" />
  <link rel="stylesheet" href="../../assets/site.css" />
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="nav scrolled">
    <div class="wrap">
      <a class="brand" href="../../index.html"><img src="../../assets/logo.svg" alt="" width="28" height="28" />PartSave</a>
      <nav class="nav-links" aria-label="Primary">
        <a class="wide-only" href="../../index.html#features">Features</a>
        <a class="wide-only" href="../../index.html#how">How it works</a>
        <a href="../../index.html#faq">FAQ</a>
        <a href="../privacy/index.html">Privacy</a>
        <a href="index.html" aria-current="page">Terms</a>
      </nav>
      <a class="btn btn-primary btn-sm" href="../../index.html#download">Get the extension</a>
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
          <span class="eyebrow">Browser extension</span>
          <h1>Terms of Use</h1>
          <div class="doc-meta">${metaHtml}${draft ? '<span>Draft</span>' : ''}</div>
        </div>
        <div class="prose">
${html}
        </div>
      </article>
    </div>
  </main>
  <footer>
    <div class="wrap">
      <a class="brand" href="../../index.html"><img src="../../assets/logo.svg" alt="" width="28" height="28" />PartSave</a>
      <nav aria-label="Footer">
        <a href="../../index.html#download">Get the extension</a>
        <a href="../../index.html#faq">FAQ</a>
        <a href="index.html">Terms of Use</a>
        <a href="../privacy/index.html">Privacy</a>
        <a href="../../index.html#desktop-app">Desktop app (retired)</a>
        <a href="mailto:video.downloader@techutil.app">Contact</a>
      </nav>
      <p class="fine">© 2026 TechUtil. This website counts visits with Cloudflare Web Analytics, which uses no cookies and collects no personal data. The extension sends usage data and error reports only if you opt in; see its <a href="../privacy/index.html">privacy page</a>.</p>
    </div>
  </footer>
</body>
</html>
`
mkdirSync(join(root, 'extension', 'terms'), { recursive: true })
writeFileSync(join(root, 'extension', 'terms', 'index.html'), page)
console.log(`Extension Terms of Use v${version} (${draft ? 'DRAFT' : date}) -> extension/terms/index.html`)
