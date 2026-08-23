import { useMemo, useState } from 'react'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { ClipboardCheck, Code2, FileText } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { useI18n } from '../../i18n'

export function PasteReviewModal({ clean, plain, onClose, onInsert }) {
  const { t } = useI18n()
  const [choice, setChoice] = useState('clean')
  const source = choice === 'clean' ? clean : plain
  const preview = useMemo(() => DOMPurify.sanitize(marked.parse(source || '', { breaks: true })), [source])
  return <Modal title={t('paste.title')} onClose={onClose} width="820px">
    <div className="paste-review">
      <header><ClipboardCheck size={23} /><div><strong>{t('paste.heading')}</strong><p>{t('paste.copy')}</p></div></header>
      <nav aria-label={t('paste.choice')}><button className={choice === 'clean' ? 'active' : ''} onClick={() => setChoice('clean')}><Code2 size={16} /> {t('paste.clean')}</button><button className={choice === 'plain' ? 'active' : ''} onClick={() => setChoice('plain')}><FileText size={16} /> {t('paste.plain')}</button></nav>
      <div className="paste-compare"><section><small>{t('paste.preview')}</small><article className="markdown-preview" dangerouslySetInnerHTML={{ __html: preview }} /></section><section><small>{t('paste.source')}</small><textarea readOnly value={source} aria-label={t('paste.source')} /></section></div>
      <footer><span>{t('paste.footer')}</span><div><button className="button quiet" onClick={onClose}>{t('common.cancel')}</button><button className="button primary" disabled={!source} onClick={() => onInsert(source)}>{t('paste.insert')}</button></div></footer>
    </div>
  </Modal>
}
