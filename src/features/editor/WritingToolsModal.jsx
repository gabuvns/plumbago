import { useMemo, useState } from 'react'
import { AlertTriangle, Braces, Code2, GalleryHorizontal, Image, Link2, MessageSquareQuote, SeparatorHorizontal, Superscript, Table2, Video } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { useI18n } from '../../i18n'
import { createInternalLink, createRichBlock } from '../../lib/writing-studio'

const blocks = [
  { id: 'table', icon: <Table2 size={18} /> },
  { id: 'callout', icon: <MessageSquareQuote size={18} /> },
  { id: 'code', icon: <Code2 size={18} /> },
  { id: 'footnote', icon: <Superscript size={18} /> },
  { id: 'summary', icon: <SeparatorHorizontal size={18} /> },
  { id: 'figure', icon: <Image size={18} /> },
  { id: 'youtube', icon: <Video size={18} /> },
  { id: 'vimeo', icon: <Video size={18} /> },
  { id: 'gallery', icon: <GalleryHorizontal size={18} /> },
]

function BlockFields({ kind, values, setValues }) {
  const { t } = useI18n()
  const field = (name, value) => setValues((current) => ({ ...current, [name]: value }))
  if (kind === 'table') return <div className="two-fields"><label>{t('studio.fields.columns')}<input type="number" min="2" max="6" value={values.columns || 2} onChange={(event) => field('columns', event.target.value)} /></label><label>{t('studio.fields.rows')}<input type="number" min="1" max="12" value={values.rows || 2} onChange={(event) => field('rows', event.target.value)} /></label></div>
  if (kind === 'callout') return <><div className="two-fields"><label>{t('studio.fields.tone')}<select value={values.tone || 'note'} onChange={(event) => field('tone', event.target.value)}><option value="note">{t('studio.tone.note')}</option><option value="tip">{t('studio.tone.tip')}</option><option value="warning">{t('studio.tone.warning')}</option><option value="important">{t('studio.tone.important')}</option></select></label><label>{t('studio.fields.title')}<input value={values.title || ''} onChange={(event) => field('title', event.target.value)} /></label></div><label>{t('studio.fields.content')}<textarea rows="4" value={values.content || ''} onChange={(event) => field('content', event.target.value)} /></label></>
  if (kind === 'code') return <><label>{t('studio.fields.language')}<input value={values.language || ''} onChange={(event) => field('language', event.target.value)} placeholder="js, css, bash…" /></label><label>{t('studio.fields.code')}<textarea className="code-textarea" rows="7" value={values.content || ''} onChange={(event) => field('content', event.target.value)} /></label></>
  if (kind === 'footnote') return <><label>{t('studio.fields.reference')}<input value={values.reference || ''} onChange={(event) => field('reference', event.target.value)} /></label><div className="two-fields"><label>{t('studio.fields.id')}<input value={values.id || 'note'} onChange={(event) => field('id', event.target.value)} /></label><label>{t('studio.fields.footnote')}<input value={values.content || ''} onChange={(event) => field('content', event.target.value)} /></label></div></>
  if (kind === 'figure') return <><label>{t('studio.fields.source')}<input value={values.src || ''} onChange={(event) => field('src', event.target.value)} placeholder="cover.jpg" /></label><div className="two-fields"><label>{t('studio.fields.alt')}<input value={values.alt || ''} onChange={(event) => field('alt', event.target.value)} /></label><label>{t('studio.fields.caption')}<input value={values.caption || ''} onChange={(event) => field('caption', event.target.value)} /></label></div></>
  if (kind === 'youtube' || kind === 'vimeo') return <label>{t('studio.fields.videoId')}<input value={values.id || ''} onChange={(event) => field('id', event.target.value)} placeholder={kind === 'youtube' ? 'dQw4w9WgXcQ' : '76979871'} /></label>
  if (kind === 'gallery') return <><label>{t('studio.fields.gallerySources')}<textarea rows="6" value={values.sources || ''} onChange={(event) => field('sources', event.target.value)} placeholder={'image-one.jpg\nimage-two.jpg'} /></label><label>{t('studio.fields.altPrefix')}<input value={values.altPrefix || ''} onChange={(event) => field('altPrefix', event.target.value)} /></label></>
  return <div className="studio-no-fields"><SeparatorHorizontal size={24} /><p>{t('studio.summaryHelp')}</p></div>
}

export function WritingToolsModal({ initialTab = 'blocks', posts, currentPost, onClose, onInsert }) {
  const { t } = useI18n()
  const [tab, setTab] = useState(initialTab)
  const [kind, setKind] = useState('table')
  const [values, setValues] = useState({ columns: 2, rows: 2, tone: 'note' })
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [label, setLabel] = useState('')
  const selectedPost = posts.find((item) => item.id === selectedId)
  const visiblePosts = posts.filter((item) => item.id !== currentPost.id && `${item.title} ${item.description} ${item.id}`.toLowerCase().includes(query.toLowerCase()))
  const generated = useMemo(() => {
    try {
      return { source: tab === 'links' ? selectedPost ? createInternalLink(selectedPost, label) : '' : createRichBlock(kind, values), error: '' }
    } catch (error) {
      return { source: '', error: error.code ? t(`studio.error.${error.code}`) : error.message }
    }
  }, [kind, label, selectedPost, t, tab, values])

  return <Modal title={t('studio.title')} onClose={onClose} width="900px">
    <div className="studio-modal">
      <nav className="studio-tabs" aria-label={t('studio.tabsLabel')}><button className={tab === 'blocks' ? 'active' : ''} onClick={() => setTab('blocks')}><Braces size={16} /> {t('studio.blocks')}</button><button className={tab === 'links' ? 'active' : ''} onClick={() => setTab('links')}><Link2 size={16} /> {t('studio.links')}</button></nav>
      <div className="studio-main">
        {tab === 'blocks' ? <aside className="studio-block-list" aria-label={t('studio.blockList')}>{blocks.map(({ id, icon }) => <button key={id} className={kind === id ? 'active' : ''} onClick={() => { setKind(id); setValues({ columns: 2, rows: 2, tone: 'note' }) }}>{icon}<span><strong>{t(`studio.block.${id}`)}</strong><small>{t(`studio.block.${id}.copy`)}</small></span></button>)}</aside> : <aside className="studio-link-list"><label>{t('studio.searchLinks')}<input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('studio.searchLinksPlaceholder')} /></label><div>{visiblePosts.map((item) => <button key={item.id} className={selectedId === item.id ? 'active' : ''} onClick={() => { setSelectedId(item.id); setLabel(item.title) }}><strong>{item.title}</strong><span>{item.language} · {item.draft ? t('posts.draft') : t('posts.live')}</span></button>)}</div>{!visiblePosts.length && <p>{t('studio.noLinks')}</p>}</aside>}
        <section className="studio-builder">
          <header><small>{t('studio.portable')}</small><h3>{tab === 'blocks' ? t(`studio.block.${kind}`) : t('studio.linkBuilder')}</h3><p>{tab === 'blocks' ? t(`studio.block.${kind}.detail`) : t('studio.linkHelp')}</p></header>
          <div className="studio-fields">{tab === 'blocks' ? <BlockFields kind={kind} values={values} setValues={setValues} /> : selectedPost ? <><label>{t('studio.fields.linkLabel')}<input value={label} onChange={(event) => setLabel(event.target.value)} /></label><div className="studio-link-target"><Link2 size={17} /><div><strong>{selectedPost.title}</strong><span>{selectedPost.id}</span></div></div></> : <div className="studio-no-fields"><Link2 size={24} /><p>{t('studio.chooseLink')}</p></div>}</div>
          <div className="studio-source"><div><strong>{t('studio.exactSource')}</strong><span>{t('studio.sourceHint')}</span></div>{generated.error ? <p className="studio-error"><AlertTriangle size={15} /> {generated.error}</p> : <pre>{generated.source || t('studio.sourceEmpty')}</pre>}</div>
        </section>
      </div>
      <footer className="studio-footer"><span>{t('studio.footer')}</span><div><button className="button quiet" onClick={onClose}>{t('common.cancel')}</button><button className="button primary" disabled={!generated.source || Boolean(generated.error)} onClick={() => onInsert(generated.source)}>{t('studio.insert')}</button></div></footer>
    </div>
  </Modal>
}
