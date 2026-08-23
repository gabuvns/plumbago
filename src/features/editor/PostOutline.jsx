import { ListTree } from 'lucide-react'
import { useI18n } from '../../i18n'

export function PostOutline({ headings, onSelect }) {
  const { t } = useI18n()
  return <aside className="post-outline" aria-label={t('outline.title')}><header><ListTree size={17} /><div><strong>{t('outline.title')}</strong><span>{t('outline.copy')}</span></div></header>{headings.length ? <nav>{headings.map((heading, index) => <button key={`${heading.line}:${index}`} style={{ '--outline-level': heading.level }} onClick={() => onSelect(heading)} title={t('outline.line', { line: heading.line })}><span>H{heading.level}</span>{heading.title}</button>)}</nav> : <div className="post-outline-empty"><p>{t('outline.empty')}</p><small>{t('outline.emptyHint')}</small></div>}</aside>
}
