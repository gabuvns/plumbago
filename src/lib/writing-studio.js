const EDITABLE_FIELDS = ['title', 'description', 'date', 'publishDate', 'expiryDate', 'draft', 'tags', 'featuredImage', 'body']

function text(value) {
  return String(value || '').trim()
}

function quote(value) {
  return text(value).replaceAll('\\', '\\\\').replaceAll('"', '\\"').replace(/[\r\n]+/g, ' ')
}

function safeIdentifier(value, fallback = '') {
  const result = text(value).replace(/[^a-zA-Z0-9_.-]/g, '')
  return result || fallback
}

function writingError(code, message) {
  const error = new Error(message)
  error.code = code
  throw error
}

function safeSource(value) {
  const source = text(value)
  if (!source || /["'{}<>\r\n]/.test(source)) writingError('mediaSource', 'Choose a valid media source.')
  return source
}

export function normalizePastedText(value) {
  return String(value || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
}

function tableBlock(values = {}) {
  const columns = Math.max(2, Math.min(6, Number(values.columns) || 2))
  const rows = Math.max(1, Math.min(12, Number(values.rows) || 2))
  const headers = Array.from({ length: columns }, (_, index) => text(values.headers?.[index]) || `Column ${index + 1}`)
  const separator = headers.map(() => '---')
  const cells = Array.from({ length: rows }, () => headers.map(() => ''))
  return [headers, separator, ...cells].map((row) => `| ${row.join(' | ')} |`).join('\n')
}

function calloutBlock(values = {}) {
  const labels = { note: 'Note', tip: 'Tip', warning: 'Warning', important: 'Important' }
  const title = text(values.title) || labels[values.tone] || labels.note
  const content = text(values.content) || 'Add the supporting text here.'
  return content.split('\n').map((line, index) => `> ${index === 0 ? `**${title}:** ` : ''}${line}`).join('\n')
}

function codeBlock(values = {}) {
  const content = String(values.content || '').trimEnd() || '// Add code here'
  const longest = Math.max(3, ...[...content.matchAll(/`+/g)].map((match) => match[0].length + 1))
  const fence = '`'.repeat(longest)
  return `${fence}${safeIdentifier(values.language)}\n${content}\n${fence}`
}

function footnoteBlock(values = {}) {
  const id = safeIdentifier(values.id, 'note')
  const reference = text(values.reference) || 'Referenced sentence'
  const content = text(values.content) || 'Add the footnote text here.'
  return `${reference}[^${id}]\n\n[^${id}]: ${content}`
}

function shortcode(name, attributes = {}) {
  const parameters = Object.entries(attributes).filter(([, value]) => text(value)).map(([key, value]) => `${key}="${quote(value)}"`).join(' ')
  return `{{< ${name}${parameters ? ` ${parameters}` : ''} >}}`
}

export function createRichBlock(kind, values = {}) {
  if (kind === 'table') return tableBlock(values)
  if (kind === 'callout') return calloutBlock(values)
  if (kind === 'code') return codeBlock(values)
  if (kind === 'footnote') return footnoteBlock(values)
  if (kind === 'summary') return '<!--more-->'
  if (kind === 'figure') return shortcode('figure', { src: safeSource(values.src), alt: values.alt, caption: values.caption, link: values.link })
  if (kind === 'youtube' || kind === 'vimeo') {
    const id = safeIdentifier(values.id)
    if (!id) writingError('videoId', 'Enter a valid video ID.')
    return `{{< ${kind} ${id} >}}`
  }
  if (kind === 'gallery') {
    const sources = String(values.sources || '').split(/[\n,]/).map((item) => item.trim()).filter(Boolean)
    if (!sources.length) writingError('gallery', 'Add at least one image filename.')
    return sources.map((src, index) => shortcode('figure', { src: safeSource(src), alt: `${text(values.altPrefix) || 'Gallery image'} ${index + 1}` })).join('\n\n')
  }
  writingError('block', 'Choose a supported writing block.')
}

export function insertMarkdown(body, insertion, start = String(body || '').length, end = start) {
  const source = String(body || '')
  const before = source.slice(0, start)
  const after = source.slice(end)
  const prefix = before && !before.endsWith('\n\n') ? before.endsWith('\n') ? '\n' : '\n\n' : ''
  const suffix = after && !after.startsWith('\n\n') ? after.startsWith('\n') ? '\n' : '\n\n' : ''
  const value = `${before}${prefix}${String(insertion || '').trim()}${suffix}${after}`
  const selection = before.length + prefix.length + String(insertion || '').trim().length
  return { value, selection }
}

export function contentReference(id) {
  return String(id || '')
    .replace(/^content\//, '')
    .replace(/\/index(?:\.[a-z]{2}(?:-[a-z]{2})?)?\.md$/i, '')
    .replace(/\.([a-z]{2}(?:-[a-z]{2})?)\.md$/i, '.md')
}

export function createInternalLink(post, label = '') {
  const reference = contentReference(post?.id)
  if (!reference || /["{}<>\r\n]/.test(reference)) writingError('page', 'Choose a valid Hugo page.')
  return `[${text(label) || text(post?.title) || 'Read more'}]({{< relref "${reference}" >}})`
}

export function extractOutline(markdown) {
  const headings = []
  let fenced = false
  String(markdown || '').split('\n').forEach((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; return }
    if (fenced) return
    const match = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (!match) return
    const title = match[2].replace(/\[([^\]]+)]\([^)]*\)/g, '$1').replace(/[*_`~]/g, '').trim()
    headings.push({ level: match[1].length, title, line: index + 1, offset: String(markdown || '').split('\n').slice(0, index).reduce((total, item) => total + item.length + 1, 0) })
  })
  return headings
}

export function editablePostSnapshot(post = {}) {
  return Object.fromEntries(EDITABLE_FIELDS.map((field) => [field, Array.isArray(post[field]) ? [...post[field]] : post[field] ?? (field === 'draft' ? true : '')]))
}

export function createEditHistory() {
  return { past: [], future: [], group: '', at: 0 }
}

export function recordEdit(history, current, group = '', at = Date.now()) {
  const coalesced = group && history.group === group && at - history.at < 800
  return {
    past: coalesced ? history.past : [...history.past.slice(-99), editablePostSnapshot(current)],
    future: [],
    group,
    at,
  }
}

export function undoEdit(history, current) {
  if (!history.past.length) return { history, value: null }
  return {
    value: history.past.at(-1),
    history: { past: history.past.slice(0, -1), future: [editablePostSnapshot(current), ...history.future].slice(0, 100), group: '', at: 0 },
  }
}

export function redoEdit(history, current) {
  if (!history.future.length) return { history, value: null }
  return {
    value: history.future[0],
    history: { past: [...history.past, editablePostSnapshot(current)].slice(-100), future: history.future.slice(1), group: '', at: 0 },
  }
}
