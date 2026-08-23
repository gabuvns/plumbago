import { useEffect, useMemo, useRef, useState } from 'react'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import TurndownService from 'turndown'
import {
  AlertCircle, Bold, Braces, Check, Clock3, Code2, Copy, Heading2, ImagePlus, Italic, Link,
  Link2, List, ListTree, LoaderCircle, LockKeyhole, PencilLine, Redo2, Save, Undo2, UploadCloud,
} from 'lucide-react'
import { api } from '../../app/api'
import { useI18n } from '../../i18n'
import { dateTimeInputValue } from '../../lib/dates'
import {
  createEditHistory, editablePostSnapshot, extractOutline, insertMarkdown, normalizePastedText,
  recordEdit, redoEdit, undoEdit,
} from '../../lib/writing-studio'
import { PasteReviewModal } from './PasteReviewModal'
import { PostOutline } from './PostOutline'
import { WritingToolsModal } from './WritingToolsModal'

const visualTurndown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced' })

function tableMarkdown(table) {
  const rows = [...table.querySelectorAll('tr')].map((row) => [...row.querySelectorAll('th, td')].map((cell) => normalizePastedText(cell.textContent).replaceAll('|', '\\|')))
  if (!rows.length) return ''
  const width = Math.max(...rows.map((row) => row.length))
  const normalized = rows.map((row) => [...row, ...Array(Math.max(0, width - row.length)).fill('')])
  return [normalized[0], Array(width).fill('---'), ...normalized.slice(1)].map((row) => `| ${row.join(' | ')} |`).join('\n')
}

function pastedContent(clipboardData) {
  const plain = normalizePastedText(clipboardData.getData('text/plain'))
  const html = clipboardData.getData('text/html')
  if (!html) return { clean: plain, plain }
  const document = new DOMParser().parseFromString(html, 'text/html')
  document.querySelectorAll('table').forEach((table) => {
    const replacement = document.createElement('p')
    replacement.textContent = `\n${tableMarkdown(table)}\n`
    table.replaceWith(replacement)
  })
  const safeHtml = DOMPurify.sanitize(document.body.innerHTML, {
    FORBID_TAGS: ['script', 'style', 'meta', 'link'],
    FORBID_ATTR: ['style', 'class', 'id'],
  })
  return { clean: normalizePastedText(visualTurndown.turndown(safeHtml)) || plain, plain }
}

function MarkdownToolbar({ onFormat, onImages, onTools, onOutline, outlineOpen, onDuplicate, onUndo, onRedo, canUndo, canRedo, disabled }) {
  const { t } = useI18n()
  return (
    <div className="markdown-toolbar" onMouseDown={(event) => { if (event.target.closest('button')) event.preventDefault() }}>
      <button disabled={disabled || !canUndo} onClick={onUndo} title={t('studio.undo')}><Undo2 size={16} /></button>
      <button disabled={disabled || !canRedo} onClick={onRedo} title={t('studio.redo')}><Redo2 size={16} /></button>
      <span />
      <button disabled={disabled} onClick={() => onFormat('bold', '**', '**', t('toolbar.boldText'))} title={t('toolbar.bold')}><Bold size={16} /></button>
      <button disabled={disabled} onClick={() => onFormat('italic', '_', '_', t('toolbar.italicText'))} title={t('toolbar.italic')}><Italic size={16} /></button>
      <button disabled={disabled} onClick={() => onFormat('formatBlock', '## ', '', t('toolbar.headingText'), 'h2')} title={t('toolbar.heading')}><Heading2 size={16} /></button>
      <button disabled={disabled} onClick={() => onFormat('insertUnorderedList', '- ', '', t('toolbar.listText'))} title={t('toolbar.list')}><List size={16} /></button>
      <button disabled={disabled} onClick={() => onFormat('createLink', '[', '](https://)', t('toolbar.linkText'), 'https://')} title={t('toolbar.link')}><Link size={16} /></button>
      <button disabled={disabled} onClick={onImages} title={t('toolbar.images')}><ImagePlus size={16} /></button>
      <button disabled={disabled} onClick={() => onFormat('formatBlock', '`', '`', t('toolbar.codeText'), 'pre')} title={t('toolbar.code')}><Code2 size={16} /></button>
      <span />
      <button disabled={disabled} onClick={() => onTools('blocks')} title={t('studio.openBlocks')}><Braces size={16} /></button>
      <button disabled={disabled} onClick={() => onTools('links')} title={t('studio.openLinks')}><Link2 size={16} /></button>
      <button className={outlineOpen ? 'active' : ''} onClick={onOutline} title={t('outline.title')}><ListTree size={16} /></button>
      <button disabled={!onDuplicate} onClick={onDuplicate} title={t('studio.duplicate')}><Copy size={16} /></button>
    </div>
  )
}

function VisualEditor({ html, assetMap, onChange, onPasteReview, placeholder, readOnly }) {
  const editorRef = useRef(null)

  useEffect(() => {
    if (editorRef.current && document.activeElement !== editorRef.current && editorRef.current.innerHTML !== html) editorRef.current.innerHTML = html
  }, [html])

  function update(event) {
    if (readOnly) return
    let nextHtml = DOMPurify.sanitize(event.currentTarget.innerHTML)
    for (const [name, data] of Object.entries(assetMap)) nextHtml = nextHtml.replaceAll(data, name)
    onChange(visualTurndown.turndown(nextHtml))
  }

  function paste(event) {
    if (readOnly) return
    event.preventDefault()
    const selection = window.getSelection()
    const range = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null
    onPasteReview(pastedContent(event.clipboardData), (source) => {
      editorRef.current?.focus()
      const insertion = document.createElement('div')
      insertion.innerHTML = DOMPurify.sanitize(marked.parse(source, { breaks: true }))
      const target = range || document.createRange()
      if (!range) target.selectNodeContents(editorRef.current)
      target.deleteContents()
      const fragment = document.createDocumentFragment()
      while (insertion.firstChild) fragment.append(insertion.firstChild)
      target.insertNode(fragment)
      editorRef.current.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }))
    })
  }

  return <div ref={editorRef} className="visual-editor" contentEditable={!readOnly} suppressContentEditableWarning data-placeholder={placeholder} onInput={update} onPaste={paste} spellCheck="true" aria-readonly={readOnly} />
}

export function Editor({ post, posts = [], locked = false, onUnlock, onChange, onSave, onOpenImages, onDropImages, onDuplicate, saveState }) {
  const { t } = useI18n()
  const [mode, setMode] = useState('split')
  const [assetMap, setAssetMap] = useState({})
  const [dragging, setDragging] = useState(false)
  const [toolsTab, setToolsTab] = useState('')
  const [outlineOpen, setOutlineOpen] = useState(false)
  const [pendingPaste, setPendingPaste] = useState(null)
  const [history, setHistory] = useState(createEditHistory)
  const textareaRef = useRef(null)
  const insertionRef = useRef({ start: 0, end: 0 })
  const expectedRef = useRef(editablePostSnapshot(post))

  useEffect(() => {
    const next = editablePostSnapshot(post)
    if (JSON.stringify(next) !== JSON.stringify(expectedRef.current)) {
      expectedRef.current = next
      setHistory(createEditHistory())
    }
  }, [post])

  useEffect(() => {
    let cancelled = false
    Promise.all((post.assets || []).map(async (name) => [name, await api.readAsset(post.id, name)]))
      .then((entries) => { if (!cancelled) setAssetMap(Object.fromEntries(entries)) })
      .catch(() => setAssetMap({}))
    return () => { cancelled = true }
  }, [post.id, post.assets])

  const preview = useMemo(() => {
    let markdown = post.body || ''
    for (const [name, data] of Object.entries(assetMap)) markdown = markdown.replaceAll(`](${name})`, `](${data})`)
    return DOMPurify.sanitize(marked.parse(markdown, { breaks: true }))
  }, [assetMap, post.body])
  const headings = useMemo(() => extractOutline(post.body), [post.body])

  function change(patch, group = '') {
    if (locked) return
    setHistory((current) => recordEdit(current, post, group))
    expectedRef.current = editablePostSnapshot({ ...post, ...patch })
    onChange(patch)
  }

  function restore(direction) {
    const result = direction === 'undo' ? undoEdit(history, post) : redoEdit(history, post)
    if (!result.value) return
    setHistory(result.history)
    expectedRef.current = result.value
    onChange(result.value)
  }

  useEffect(() => {
    function keyboard(event) {
      if (locked || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z' && event.key.toLowerCase() !== 'y') return
      event.preventDefault()
      const redo = event.key.toLowerCase() === 'y' || event.shiftKey
      restore(redo ? 'redo' : 'undo')
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })

  function format(command, before, after, fallback, commandValue) {
    if (locked) return
    if (mode === 'visual') {
      document.execCommand(command, false, commandValue)
      return
    }
    const textarea = textareaRef.current
    if (!textarea) return
    const body = post.body || ''
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selected = body.slice(start, end) || fallback
    const value = `${body.slice(0, start)}${before}${selected}${after}${body.slice(end)}`
    change({ body: value }, 'body')
    requestAnimationFrame(() => { textarea.focus(); textarea.setSelectionRange(start + before.length, start + before.length + selected.length) })
  }

  function openTools(tab) {
    const textarea = textareaRef.current
    insertionRef.current = textarea && document.activeElement === textarea
      ? { start: textarea.selectionStart, end: textarea.selectionEnd }
      : { start: (post.body || '').length, end: (post.body || '').length }
    setToolsTab(tab)
  }

  function insertPortable(source) {
    const result = insertMarkdown(post.body, source, insertionRef.current.start, insertionRef.current.end)
    change({ body: result.value }, 'insert')
    setToolsTab('')
    setPendingPaste(null)
    setMode('write')
    requestAnimationFrame(() => { textareaRef.current?.focus(); textareaRef.current?.setSelectionRange(result.selection, result.selection) })
  }

  function reviewTextPaste(event) {
    if (locked) return
    event.preventDefault()
    insertionRef.current = { start: event.currentTarget.selectionStart, end: event.currentTarget.selectionEnd }
    setPendingPaste(pastedContent(event.clipboardData))
  }

  function reviewVisualPaste(content, apply) {
    setPendingPaste({ ...content, apply })
  }

  function applyPaste(source) {
    if (pendingPaste?.apply) {
      pendingPaste.apply(source)
      setPendingPaste(null)
    } else insertPortable(source)
  }

  function selectHeading(heading) {
    setMode('write')
    requestAnimationFrame(() => {
      textareaRef.current?.focus()
      textareaRef.current?.setSelectionRange(heading.offset, heading.offset + heading.title.length + heading.level + 1)
    })
  }

  function drop(event) {
    event.preventDefault()
    setDragging(false)
    if (locked) return
    const files = Array.from(event.dataTransfer.files || [])
    if (files.length) onDropImages(files)
  }

  const status = locked
    ? { icon: <LockKeyhole size={14} />, label: t('editor.protected'), className: 'protected' }
    : saveState.saving
      ? { icon: <LoaderCircle className="spin" size={14} />, label: t('editor.saving'), className: 'saving' }
      : saveState.error
        ? { icon: <AlertCircle size={14} />, label: t('editor.saveError'), className: 'error' }
        : saveState.dirty
          ? { icon: <Clock3 size={14} />, label: t('editor.unsaved'), className: 'dirty' }
          : { icon: <Check size={14} />, label: t('editor.saved'), className: 'saved' }

  return (
    <section
      className={`editor ${locked ? 'is-locked' : ''} ${dragging ? 'is-dragging' : ''}`}
      onDragEnter={(event) => { if (!locked && event.dataTransfer.types.includes('Files')) { event.preventDefault(); setDragging(true) } }}
      onDragOver={(event) => { if (!locked && event.dataTransfer.types.includes('Files')) event.preventDefault() }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }}
      onDrop={drop}
    >
      {dragging && <div className="editor-drop-overlay"><div><UploadCloud size={34} /><strong>{t('editor.dropTitle')}</strong><span>{t('editor.dropTypes')}</span></div></div>}
      {locked && <div className="editor-protection" role="status"><LockKeyhole size={18} /><div><strong>{t('editor.protectedTitle')}</strong><span>{t('editor.protectedCopy')}</span></div><button className="button primary" type="button" onClick={onUnlock}><PencilLine size={15} /> {t('editor.startRevision')}</button></div>}
      <div className="editor-title-row">
        <input className="title-input" value={post.title} disabled={locked} onChange={(event) => change({ title: event.target.value }, 'title')} placeholder={t('editor.title')} />
        <div className={`save-state ${status.className}`}>{status.icon} {status.label}</div>
        <button className="button quiet save-now" onClick={onSave} disabled={locked || saveState.saving || !saveState.dirty}><Save size={15} /> {t('editor.saveNow')}</button>
      </div>
      <input className="description-input" value={post.description} disabled={locked} onChange={(event) => change({ description: event.target.value }, 'description')} placeholder={t('editor.description')} />
      <div className="metadata-row">
        <label>{t('editor.date')}<input type="date" value={post.date} disabled={locked} onChange={(event) => change({ date: event.target.value }, 'date')} /></label>
        <label>{t('editor.schedule')}<input type="datetime-local" value={dateTimeInputValue(post.publishDate)} disabled={locked} onChange={(event) => change({ publishDate: event.target.value ? new Date(event.target.value).toISOString() : '' }, 'schedule')} /></label>
        <label>{t('editor.tags')}<input value={post.tags.join(', ')} disabled={locked} onChange={(event) => change({ tags: event.target.value.split(',').map((tag) => tag.trim()) }, 'tags')} placeholder={t('editor.tagsPlaceholder')} /></label>
        <label className={`draft-toggle ${locked ? 'disabled' : ''}`}><input type="checkbox" checked={!post.draft} disabled={locked} onChange={(event) => change({ draft: !event.target.checked }, 'draft')} /><span /> {t('editor.published')}</label>
      </div>
      <div className="editor-controls">
        <MarkdownToolbar onFormat={format} onImages={onOpenImages} onTools={openTools} onOutline={() => setOutlineOpen((value) => !value)} outlineOpen={outlineOpen} onDuplicate={onDuplicate} onUndo={() => restore('undo')} onRedo={() => restore('redo')} canUndo={history.past.length > 0} canRedo={history.future.length > 0} disabled={locked} />
        <div className="view-toggle"><button className={mode === 'visual' ? 'active' : ''} onClick={() => setMode('visual')}>{t('editor.visual')}</button><button className={mode === 'write' ? 'active' : ''} onClick={() => setMode('write')}>{t('editor.write')}</button><button className={mode === 'split' ? 'active' : ''} onClick={() => setMode('split')}>{t('editor.split')}</button><button className={mode === 'preview' ? 'active' : ''} onClick={() => setMode('preview')}>{t('editor.preview')}</button></div>
      </div>
      <div className={`editor-writing-layout ${outlineOpen ? 'with-outline' : ''}`}>
        {outlineOpen && <PostOutline headings={headings} onSelect={selectHeading} />}
        <div className={`editor-workspace mode-${mode}`}>
          {mode === 'visual' && <VisualEditor html={preview} assetMap={assetMap} onChange={(body) => change({ body }, 'body')} onPasteReview={reviewVisualPaste} placeholder={t('editor.visualPlaceholder')} readOnly={locked} />}
          {!['preview', 'visual'].includes(mode) && <textarea ref={textareaRef} value={post.body || ''} readOnly={locked} aria-readonly={locked} onChange={(event) => change({ body: event.target.value }, 'body')} onPaste={reviewTextPaste} placeholder={t('editor.placeholder')} spellCheck="true" />}
          {!['write', 'visual'].includes(mode) && <article className="markdown-preview" dangerouslySetInnerHTML={{ __html: preview }} />}
        </div>
      </div>
      <footer className="editor-footer"><span>{t('editor.markdown')}</span><span>{t('editor.words', { count: post.body?.trim() ? post.body.trim().split(/\s+/).length : 0 })}</span><span className="autosave-hint">{t(locked ? 'editor.protectedHint' : 'editor.autosaveHint')}</span><button className="button primary compact" onClick={onSave} disabled={locked || saveState.saving || !saveState.dirty}><Save size={15} /> {t('common.save')}</button></footer>
      {toolsTab && <WritingToolsModal initialTab={toolsTab} posts={posts} currentPost={post} onClose={() => setToolsTab('')} onInsert={insertPortable} />}
      {pendingPaste && <PasteReviewModal clean={pendingPaste.clean} plain={pendingPaste.plain} onClose={() => setPendingPaste(null)} onInsert={applyPaste} />}
    </section>
  )
}
