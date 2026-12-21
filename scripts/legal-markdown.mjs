// Minimal Markdown to HTML for the legal texts (headings, paragraphs, nested lists, bold, code,
// links), shared by build-terms.mjs and build-extension-terms.mjs.
export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inline = (s) =>
  esc(s)
    .replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(https:\/\/[^\s<)]+[^\s<).,])/g, '<a href="$1">$1</a>')
    .replace(/\b([a-z0-9._-]+@[a-z0-9-]+\.[a-z.]*[a-z])\b/gi, '<a href="mailto:$1">$1</a>')
const slug = (s) => s.toLowerCase().replace(/^\d+\.\s*/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// Returns the "# " title, the "**Version:**"-style lines as [name, value], the table of contents
// as [id, heading], and the HTML of the rest.
export function renderLegal(text) {
  const lines = text.split('\n')
  let title = ''
  const toc = []
  const out = []
  const meta = []
  let para = []
  let item = [] // the lines of the current list item
  const stack = [] // { type: 'ul'|'ol', indent }

  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`)
    para = []
    if (item.length) out.push(inline(item.join('\n ')))
    item = []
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
      flush()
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
      flush()
      const indent = li[1].length
      const type = li[2] === '-' ? 'ul' : 'ol'
      if (!stack.length || indent > stack.at(-1).indent) {
        out.push(`<${type}><li>`)
        stack.push({ type, indent })
      } else {
        closeLists(indent)
        out.push('</li><li>')
      }
      item.push(li[3])
      continue
    }
    if (!line.trim()) {
      flush()
      continue
    }
    if (stack.length && /^\s+/.test(line)) {
      if (item.length) item.push(line.trim())
      else para.push(line.trim())
      continue
    }
    if (item.length) flush()
    closeLists()
    para.push(line.trim())
  }
  flush()
  closeLists()
  if (inSummary) out.push('</div>')

  return { title, meta, toc, html: out.join('\n') }
}
