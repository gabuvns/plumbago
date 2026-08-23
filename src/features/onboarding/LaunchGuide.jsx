import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, Circle, FileDown, FilePlus, Github, Globe2, LoaderCircle, Palette, RefreshCw, Rocket, Wrench } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { useI18n } from '../../i18n'
import { friendlyError } from '../../lib/errors'
import { buildLaunchGuide, markLaunchGuideSeen, readLaunchGuidePreferences, restoreLaunchGuideStep, skipLaunchGuideStep } from '../../lib/launch-guide'
import { api } from '../../app/api'

const stepIcons = { tools: Wrench, design: Palette, content: FilePlus, github: Github, live: Globe2 }

function settledValue(result) {
  return result?.status === 'fulfilled' ? result.value : {}
}

export function LaunchGuide({ context, posts, site, onClose, onAction, notify }) {
  const { t } = useI18n()
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [status, setStatus] = useState({ git: {}, publishing: {}, deployment: {} })
  const [preferences, setPreferences] = useState(() => readLaunchGuidePreferences(context.root))

  const refresh = useCallback(async (quiet = false) => {
    quiet ? setRefreshing(true) : setLoading(true)
    const results = await Promise.allSettled([api.gitReadiness(), api.publishingStatus(), api.deploymentStatus()])
    setStatus({ git: settledValue(results[0]), publishing: settledValue(results[1]), deployment: settledValue(results[2]) })
    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => { refresh() }, [refresh])

  const guide = useMemo(() => buildLaunchGuide({ context, posts, site: site || {}, ...status, preferences }), [context, posts, preferences, site, status])

  function close() {
    markLaunchGuideSeen(context.root, preferences)
    onClose()
  }

  function runAction(action) {
    markLaunchGuideSeen(context.root, preferences)
    onAction(action)
  }

  function toggleSkip(step) {
    setPreferences(step.skipped
      ? restoreLaunchGuideStep(context.root, preferences, step.id)
      : skipLaunchGuideStep(context.root, preferences, step.id))
  }

  async function exportDiagnostics() {
    try {
      const result = await api.exportDiagnostics()
      if (result?.saved) notify(t('launchGuide.diagnosticsSaved'))
    } catch (error) {
      notify(friendlyError(error, t), 'error')
    }
  }

  function openPreview() {
    api.openPreview().catch((error) => notify(friendlyError(error, t), 'error'))
  }

  function openPublicSite() {
    const url = site?.publicUrl || status.deployment?.liveUrl || status.publishing?.liveUrl
    if (url) api.openPublishingUrl(url).catch((error) => notify(friendlyError(error, t), 'error'))
  }

  return (
    <Modal title={t('launchGuide.title')} onClose={close} width="980px">
      <div className="launch-guide">
        <section className="launch-guide-hero">
          <div className="launch-guide-mark"><Rocket size={25} /></div>
          <div>
            <small>{t('launchGuide.eyebrow')}</small>
            <h3>{guide.complete ? t('launchGuide.completeTitle') : t('launchGuide.introTitle')}</h3>
            <p>{guide.complete ? t('launchGuide.completeCopy') : t('launchGuide.intro')}</p>
          </div>
          <div className="launch-progress-copy"><strong>{guide.completed}/{guide.total}</strong><span>{t('launchGuide.progress')}</span></div>
          <div className="launch-progress" role="progressbar" aria-label={t('launchGuide.progress')} aria-valuemin="0" aria-valuemax="100" aria-valuenow={guide.progress}><span style={{ width: `${guide.progress}%` }} /></div>
        </section>

        {loading ? <div className="launch-guide-loading"><LoaderCircle className="spin" size={24} /> {t('launchGuide.loading')}</div> : <div className="launch-guide-layout">
          <ol className="launch-steps">
            {guide.steps.map((step, index) => {
              const Icon = stepIcons[step.id]
              return <li className={`launch-step ${step.complete ? 'complete' : ''} ${step.skipped ? 'skipped' : ''}`} key={step.id}>
                <div className="launch-step-state" aria-hidden="true">{step.complete ? <Check size={18} /> : <Circle size={18} />}</div>
                <div className="launch-step-icon"><Icon size={20} /></div>
                <div className="launch-step-copy">
                  <small>{t('launchGuide.stepNumber', { number: index + 1 })}{step.optional ? ` · ${t('launchGuide.optional')}` : ''}</small>
                  <strong>{t(`launchGuide.${step.id}.title`)}</strong>
                  <p>{t(`launchGuide.${step.id}.copy`)}</p>
                </div>
                <div className="launch-step-actions">
                  <span className="launch-status">{t(step.skipped ? 'launchGuide.status.skipped' : step.complete ? 'launchGuide.status.complete' : 'launchGuide.status.todo')}</span>
                  {!step.complete && <button className="button quiet" type="button" onClick={() => runAction(step.action)}>{t(`launchGuide.${step.id}.action`)} <ArrowRight size={14} /></button>}
                  {step.optional && !step.complete && <button className="text-button" type="button" onClick={() => toggleSkip(step)}>{t('launchGuide.skip')}</button>}
                  {step.skipped && <button className="text-button" type="button" onClick={() => toggleSkip(step)}>{t('launchGuide.restore')}</button>}
                </div>
              </li>
            })}
          </ol>

          <aside className="launch-next">
            <Rocket size={22} />
            <small>{t('launchGuide.nextTitle')}</small>
            <h4>{guide.next ? t(`launchGuide.${guide.next.id}.title`) : t('launchGuide.completeTitle')}</h4>
            <p>{guide.next ? t(`launchGuide.${guide.next.id}.next`) : t('launchGuide.completeCopy')}</p>
            {guide.next && <button className="button primary" type="button" onClick={() => runAction(guide.next.action)}>{t(`launchGuide.${guide.next.id}.action`)} <ArrowRight size={15} /></button>}
            {guide.complete && (site?.publicUrl || status.deployment?.liveUrl || status.publishing?.liveUrl) && <button className="button primary" type="button" onClick={openPublicSite}>{t('launchGuide.openPublic')} <ArrowRight size={15} /></button>}
          </aside>
        </div>}

        <footer className="launch-guide-footer">
          <p>{t('launchGuide.footer')}</p>
          <div>
            <button className="button quiet" type="button" onClick={exportDiagnostics}><FileDown size={15} /> {t('launchGuide.diagnostics')}</button>
            <button className="button quiet" type="button" onClick={openPreview}><Globe2 size={15} /> {t('launchGuide.preview')}</button>
            <button className="button quiet" type="button" disabled={refreshing} onClick={() => refresh(true)}>{refreshing ? <LoaderCircle className="spin" size={15} /> : <RefreshCw size={15} />} {t('launchGuide.refresh')}</button>
          </div>
        </footer>
      </div>
    </Modal>
  )
}
