#!/usr/bin/env node
/**
 * The website in its other languages: writes each page of PAGES to /<language>/… from the English page, which stays the only
 * one written by hand, and languages/<code>.json ({ "English text": "its translation" }). It also puts the language menu and
 * the links for search engines into the English pages, between their <!-- languages --> marks, and all pages into sitemap.xml.
 *
 *   node scripts/build-languages.mjs            write the pages; fails on a text without its translation, naming it
 *   node scripts/build-languages.mjs --texts    write languages/en.json, the texts to translate
 *   node scripts/build-languages.mjs --check    write nothing; fails when a page isn't as this script would write it
 *
 * In a text, tags are numbered: "Read the <1>Terms</1>." A translation has the same ones, in the order it needs. So are version
 * numbers, {1}: a new release changes the English pages alone. What is inside translate="no" stays as it is.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'https://video-downloader.techutil.app'
export const PAGES = ['index.html', 'extension/index.html', 'extension/whats-new/index.html', 'extension/uninstalled/index.html']
/** Address, `lang`, own name, Open Graph's name; the extension's order (extension/src/text/languages.ts). */
export const LANGUAGES = [
  ['de', 'de', 'Deutsch', 'de_DE'], ['fr', 'fr', 'Français', 'fr_FR'], ['es', 'es', 'Español', 'es_ES'], ['pt-br', 'pt-BR', 'Português (Brasil)', 'pt_BR'],
  ['it', 'it', 'Italiano', 'it_IT'], ['ja', 'ja', '日本語', 'ja_JP'], ['ko', 'ko', '한국어', 'ko_KR'], ['id', 'id', 'Bahasa Indonesia', 'id_ID'],
  ['tr', 'tr', 'Türkçe', 'tr_TR'], ['vi', 'vi', 'Tiếng Việt', 'vi_VN'], ['th', 'th', 'ไทย', 'th_TH'], ['pl', 'pl', 'Polski', 'pl_PL'],
  ['nl', 'nl', 'Nederlands', 'nl_NL'], ['uk', 'uk', 'Українська', 'uk_UA'], ['ru', 'ru', 'Русский', 'ru_RU'], ['zh-hant', 'zh-Hant', '繁體中文', 'zh_TW'],
  ['zh-hans', 'zh-Hans', '简体中文', 'zh_CN'], ['hi', 'hi', 'हिन्दी', 'hi_IN'],
  ['ar', 'ar', 'العربية', 'ar_AR'], ['sv', 'sv', 'Svenska', 'sv_SE'], ['da', 'da', 'Dansk', 'da_DK'],
  ['no', 'no', 'Norsk', 'nb_NO'], ['fi', 'fi', 'Suomi', 'fi_FI'], ['cs', 'cs', 'Čeština', 'cs_CZ'], ['ro', 'ro', 'Română', 'ro_RO'],
  ['el', 'el', 'Ελληνικά', 'el_GR'], ['hu', 'hu', 'Magyar', 'hu_HU']
].map(([path, code, name, og]) => ({ path, code, name, og }))
/** Full stops that aren't a "."; Thai has none. */
const STOPS = { ja: '。', 'zh-hans': '。', 'zh-hant': '。', th: ' ', hi: '।' }
/** Texts of this script and not of a page. */
const OWN = ['Language', 'This page is also in English.', 'Close']

const INLINE = new Set(['a', 'b', 'strong', 'em', 'code', 'br', 'kbd'])
const VOID = new Set(['br'])
/** Attributes that are read or shown; `data-say-…`: what a page's script says. */
const SPOKEN = /^(?:alt|aria-label|title|placeholder|data-say-[\w-]+)$/
const META = /\b(?:name|property)="(?:description|og:title|og:description|og:image:alt|twitter:title|twitter:description|twitter:image:alt)"/
const says = (text) => /\p{L}/u.test(text.replace(/<\/?\d+>|&\w+;/g, '')) && !/^(?:PartSave|TechUtil)$/.test(text)
const tidy = (text) => text.replace(/\s+/g, ' ')
const tagName = (tag) => /^<\/?([\w-]+)/.exec(tag)?.[1].toLowerCase()

/** What `say` gives for a text, with its version numbers in place again. */
function saidBy(say, text) {
  const versions = []
  const asked = text.replace(/\b\d+\.\d+\.\d+\b/g, (v) => `{${versions.push(v)}}`)
  return say(asked).replace(/\{(\d+)\}/g, (_, n) => versions[n - 1])
}

/** `html` with each text as `say` gives it, and each tag as `tag` does. */
function through(html, say, tag) {
  // Comments, scripts and styles pass as they are.
  const tokens = html.match(/<!--[^]*?-->|<script\b[^]*?<\/script>|<style\b[^]*?<\/style>|<[^>]+>|[^<]+/g)
  let out = ''
  let run = []
  const flush = () => {
    // Tags and space around the words stay outside of the text.
    let [from, to] = [0, run.length]
    const outer = (i) => !says(run[i]) || run[i].startsWith('<')
    while (from < to && outer(from) && !opensInside(run, from, to)) from++
    while (to > from && outer(to - 1) && !closesInside(run, from, to)) to--
    const plain = (part) => part.map((x) => (x.startsWith('<') ? tag(x) : x)).join('')
    out += plain(run.slice(0, from))
    if (from < to) {
      const tags = []
      const open = []
      const text = run.slice(from, to).map((x) => {
        if (!x.startsWith('<')) return x
        if (x.startsWith('</')) return `</${open.pop()}>`
        tags.push(x)
        if (!VOID.has(tagName(x))) open.push(tags.length)
        return `<${tags.length}>`
      }).join('')
      const [, before, words, after] = /^(\s*)([^]*?)(\s*)$/.exec(text)
      const said = saidBy(say, tidy(words))
      out += before + said.replace(/<(\/?)(\d+)>/g, (_, end, n) => (end ? `</${tagName(tags[n - 1])}>` : tag(tags[n - 1]))) + after
    }
    // The full stop after a link or a bold word at the end of a text, in the language's own form.
    out += plain(from < to && say.stop ? run.slice(to).map((x, i) => (i === 0 ? x.replace(/^[.;]/, say.stop) : x)) : run.slice(to))
    run = []
  }
  // The element that stays as it is, and how many of its kind are open in it.
  let kept
  for (const token of tokens) {
    if (kept) {
      if (tagName(token) === kept.name && token.startsWith('<')) kept.deep += token.startsWith('</') ? -1 : 1
      out += token.startsWith('<') ? tag(token, true) : token
      if (!kept.deep) kept = undefined
      continue
    }
    if (/^<[^>]* translate="no"/.test(token)) {
      flush()
      kept = { name: tagName(token), deep: 1 }
      out += tag(token, true)
      continue
    }
    if (!token.startsWith('<') || (INLINE.has(tagName(token)) && !token.startsWith('<!'))) run.push(token)
    else {
      flush()
      // A script's own tag may name a file; what it holds is no text.
      out += /^<(?:!|style)/.test(token) ? token : token.replace(/^<[^>]+>/, (x) => tag(x))
    }
  }
  flush()
  return out
}
/** Where the element opened (or closed) at an end of the run has its other end; the text keeps those that hold only some of it. */
function partner(run, at, step) {
  let deep = 0
  for (let i = at; i >= 0 && i < run.length; i += step) {
    if (!run[i].startsWith('<') || VOID.has(tagName(run[i]))) continue
    deep += run[i].startsWith('</') === step > 0 ? -1 : 1
    if (!deep) return i
  }
  return at
}
const wordsIn = (run, from, to) => run.slice(from, to).some((x) => !x.startsWith('<') && says(x))
const opensInside = (run, at, to) => run[at].startsWith('<') && !run[at].startsWith('</') && !VOID.has(tagName(run[at])) && wordsIn(run, partner(run, at, 1), to)
const closesInside = (run, from, to) => run[to - 1].startsWith('</') && wordsIn(run, from, partner(run, to - 1, -1))

/** A tag with its spoken attributes as `say` gives them. */
const spoken = (tag, say) => tag.replace(/([\w:-]+)="([^"]*)"/g, (all, name, value) => ((SPOKEN.test(name) || (name === 'content' && META.test(tag))) && says(value) ? `${name}="${saidBy(say, value).replaceAll('"', '&quot;')}"` : all))

const strip = (html) => html.replace(/\n? *<!-- languages -->[^]*?<!-- \/languages -->/g, '')
export function textsOf(html) {
  const texts = new Set()
  const hear = (text) => (texts.add(text), text)
  through(strip(html), hear, (tag, kept) => (kept ? tag : spoken(tag, hear)))
  return [...texts]
}

const addressOf = (page, path) => `/${path ? `${path}/` : ''}${page.replace(/index\.html$/, '')}`
/** The menu, and in it what assets/languages.js offers a visitor in their language. */
function menu(page, current, texts) {
  const own = texts[current] ?? ((t) => t)
  const all = [{ path: '', code: 'en', name: 'English' }, ...LANGUAGES]
  const entry = ({ path, code, name }) => `<a href="${addressOf(page, path)}" hreflang="${code}" lang="${code}"${path === current ? ' aria-current="page"' : ` data-line="${(texts[path] ?? ((t) => t))('This page is also in English.')}" data-close="${(texts[path] ?? ((t) => t))('Close')}"`}>${name}</a>`
  return `<details class="languages"><summary aria-label="${own('Language')}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></svg></summary><nav aria-label="${own('Language')}">${all.map(entry).join('')}</nav></details>`
}
/** For search engines; none for a page they leave out. */
const alternates = (page, html) => (/name="robots" content="noindex/.test(html) ? '' : [['x-default', ''], ['en', ''], ...LANGUAGES.map((l) => [l.code, l.path])].map(([code, path]) => `\n  <link rel="alternate" hreflang="${code}" href="${SITE}${addressOf(page, path)}" />`).join(''))
const mark = (text) => `<!-- languages -->${text}<!-- /languages -->`
function withLanguages(html, page, current, texts) {
  const script = `\n  ${mark('<script src="/assets/languages.js" defer></script>')}`
  return html
    .replace('</head>', `  ${mark(`${alternates(page, html)}\n  `)}\n</head>`)
    .replace(/(\n *)(<\/div>\s*<\/header>)/, (_, space, end) => `${space}  ${mark(menu(page, current, texts))}${space}${end}`)
    .replace(/\n<\/body>/, `${script}\n</body>`)
}

function translated(html, page, language, say) {
  const base = posix.dirname(`/${page}`)
  const move = (url) => {
    if (!url || /^(?:#|[a-z]+:)/i.test(url)) return url
    const [, path, rest] = /^([^?#]*)(.*)$/.exec(url)
    const to = posix.join(base, path).slice(1)
    const target = to === '' || to.endsWith('/') ? `${to}index.html` : to
    return (PAGES.includes(target) ? addressOf(target, language.path) : `/${to.replace(/index\.html$/, '')}`) + rest
  }
  const tag = (x, kept) => {
    if (/^<html\b/.test(x)) return x.replace(/lang="en"/, `lang="${language.code}"${language.code === 'ar' ? ' dir="rtl"' : ''}`)
    let y = (kept ? x : spoken(x, say)).replace(/\b(href|src)="([^"]*)"/g, (_, name, url) => `${name}="${move(url)}"`)
    if (/^<link\b.*rel="canonical"|property="og:url"/.test(y)) y = y.replace(`${SITE}${addressOf(page, '')}`, `${SITE}${addressOf(page, language.path)}`)
    return y.replace('content="en_US"', `content="${language.og}"`)
  }
  // The facts for search engines are the English page's: they name the product once.
  return through(html.replace(/\s*<script type="application\/ld\+json">[^]*?<\/script>/, ''), say, tag).replace(/<!doctype html>/i, `<!doctype html>\n<!-- Written by scripts/build-languages.mjs from ${page} and languages/${language.path}.json: change those. -->`)
}

const sitemap = (xml) => {
  const kept = (xml.match(/ *<url>.*<\/url>\n/g) ?? []).filter((u) => !LANGUAGES.some((l) => u.includes(`${SITE}/${l.path}/`)))
  const dated = (page) => /<lastmod>([^<]*)/.exec(kept.find((u) => u.includes(`<loc>${SITE}${addressOf(page, '')}</loc>`)) ?? '')?.[1]
  const more = LANGUAGES.flatMap((l) => PAGES.filter(dated).map((p) => `  <url><loc>${SITE}${addressOf(p, l.path)}</loc><lastmod>${dated(p)}</lastmod></url>\n`))
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...kept, ...more].join('')}</urlset>\n`
}

function run() {
  const read = (path) => readFileSync(join(root, path), 'utf8')
  const english = Object.fromEntries(PAGES.map((p) => [p, strip(read(p))]))
  const wanted = [...new Set([...OWN, ...PAGES.flatMap((p) => textsOf(english[p]))])]
  if (process.argv.includes('--texts')) {
    mkdirSync(join(root, 'languages'), { recursive: true })
    writeFileSync(join(root, 'languages', 'en.json'), `${JSON.stringify(wanted, null, 1)}\n`)
    return console.log(`${wanted.length} texts, ${wanted.join(' ').split(/\s+/).length} words → languages/en.json`)
  }
  const problems = []
  const texts = {}
  const tagsIn = (text) => (text.match(/<\/?\d+>|\{\d+\}/g) ?? []).sort().join()
  for (const l of LANGUAGES) {
    const file = join('languages', `${l.path}.json`)
    const has = existsSync(join(root, file)) ? JSON.parse(read(file)) : {}
    for (const text of wanted) {
      if (!has[text]?.trim()) problems.push(`${file} lacks: ${text}`)
      else if (tagsIn(has[text]) !== tagsIn(text)) problems.push(`${file} has other tags in: ${text}`)
    }
    for (const text of Object.keys(has)) if (!wanted.includes(text)) problems.push(`${file} has what no page says: ${text}`)
    texts[l.path] = Object.assign((text) => has[text] ?? text, { stop: STOPS[l.path] })
  }
  if (problems.length) throw new Error(`${problems.length} problems\n${problems.slice(0, 40).join('\n')}`)
  const files = { 'sitemap.xml': sitemap(read('sitemap.xml')) }
  for (const p of PAGES) {
    files[p] = withLanguages(english[p], p, '', texts)
    for (const l of LANGUAGES) files[join(l.path, p)] = withLanguages(translated(english[p], p, l, texts[l.path]), p, l.path, texts)
  }
  const stale = Object.entries(files).filter(([path, html]) => !existsSync(join(root, path)) || read(path) !== html).map(([path]) => path)
  if (process.argv.includes('--check')) {
    if (stale.length) throw new Error(`not as scripts/build-languages.mjs writes them:\n${stale.join('\n')}`)
    return console.log(`${Object.keys(files).length} files as they should be`)
  }
  for (const path of stale) {
    mkdirSync(join(root, dirname(path)), { recursive: true })
    writeFileSync(join(root, path), files[path])
  }
  console.log(`${stale.length} of ${Object.keys(files).length} files written`)
}
if (process.argv[1] === fileURLToPath(import.meta.url)) run()
