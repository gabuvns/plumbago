import { useEffect, useMemo, useState } from 'react'
import { FileText, LoaderCircle } from 'lucide-react'
import { api } from '../../app/api'
import { Modal } from '../../components/ui/Modal'
import { useI18n } from '../../i18n'

export function NewPostModal({ onClose, onCreate, busy }) {
  const { t } = useI18n()
  const [title, setTitle] = useState('')
  const [language, setLanguage] = useState('pt-br')
  const [archetype, setArchetype] = useState('default')
  const [archetypes, setArchetypes] = useState([{ id: 'default', name: t('new.defaultTemplate'), origin: 'built-in', theme: '', hasBody: false, preview: '' }])
  const [loadingTemplates, setLoadingTemplates] = useState(true)
  useEffect(() => {
    let active = true
    api.listArchetypes().then((items) => {
      if (!active) return
      setArchetypes(items)
      if (items.some((item) => item.id === 'default')) setArchetype('default')
    }).catch(() => {}).finally(() => { if (active) setLoadingTemplates(false) })
    return () => { active = false }
  }, [])
  const selected = useMemo(() => archetypes.find((item) => item.id === archetype), [archetype, archetypes])
  return (
    <Modal title={t('new.title')} onClose={onClose} width="600px">
      <form className="modal-form" onSubmit={(event) => { event.preventDefault(); onCreate({ title, language, archetype }) }}>
        <label>{t('new.fieldTitle')}<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t('new.placeholder')} /></label>
        <div className="two-fields"><label>{t('new.language')}<select value={language} onChange={(event) => setLanguage(event.target.value)}><option value="en-us">English (US)</option><option value="pt-br">Português (Brasil)</option></select></label><label>{t('new.template')}<select value={archetype} disabled={loadingTemplates} onChange={(event) => setArchetype(event.target.value)}>{loadingTemplates && <option>{t('new.templateLoading')}</option>}{archetypes.map((item) => <option key={item.id} value={item.id}>{item.id === 'default' ? t('new.defaultTemplate') : item.name}</option>)}</select></label></div>
        {selected && <div className="archetype-summary"><FileText size={18} /><div><strong>{selected.id === 'default' ? t('new.defaultTemplate') : selected.name}</strong><span>{t(`new.templateOrigin.${selected.origin}`, { theme: selected.theme || '' })}</span>{selected.preview && <p>{selected.preview}</p>}</div></div>}
        <p className="form-hint">{t('new.hint')}</p>
        <footer><button type="button" className="button quiet" onClick={onClose}>{t('common.cancel')}</button><button className="button primary" disabled={!title.trim() || busy}>{busy && <LoaderCircle className="spin" size={16} />} {t('new.create')}</button></footer>
      </form>
    </Modal>
  )
}
