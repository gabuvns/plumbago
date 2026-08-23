const DEFAULT_WORKFLOW_INTERVAL_MINUTES = 60
const WORKFLOW_INTERVALS = [30, 60, 120, 240, 360, 720, 1440]

const CRON_BY_INTERVAL = new Map([
  [30, '13,43 * * * *'],
  [60, '13 * * * *'],
  [120, '13 */2 * * *'],
  [240, '13 */4 * * *'],
  [360, '13 */6 * * *'],
  [720, '13 */12 * * *'],
  [1440, '13 3 * * *'],
])

function requireWorkflowInterval(value) {
  const minutes = Number(value)
  if (!WORKFLOW_INTERVALS.includes(minutes)) throw new Error('Choose a supported background publishing frequency.')
  return minutes
}

function normalizeWorkflowInterval(value) {
  const minutes = Number(value)
  return WORKFLOW_INTERVALS.includes(minutes) ? minutes : DEFAULT_WORKFLOW_INTERVAL_MINUTES
}

function workflowCron(value) {
  return CRON_BY_INTERVAL.get(requireWorkflowInterval(value))
}

function workflowIntervalFromSource(source) {
  const match = String(source || '').match(/cron:\s*["']([^"']+)["']/)
  if (!match) return 0
  const cron = match[1].trim().replace(/\s+/g, ' ')
  for (const [minutes, candidate] of CRON_BY_INTERVAL) if (candidate === cron) return minutes
  return 0
}

function replaceWorkflowInterval(source, value) {
  const cron = workflowCron(value)
  const pattern = /(cron:\s*["'])[^"']+(["'])/
  if (!pattern.test(String(source || ''))) throw new Error('Plumbago could not find the scheduled trigger in this workflow.')
  return String(source).replace(pattern, (_match, before, after) => `${before}${cron}${after}`)
}

function workflowRunsPerDay(value) {
  return Math.round(1440 / requireWorkflowInterval(value))
}

module.exports = {
  DEFAULT_WORKFLOW_INTERVAL_MINUTES,
  WORKFLOW_INTERVALS,
  normalizeWorkflowInterval,
  replaceWorkflowInterval,
  requireWorkflowInterval,
  workflowCron,
  workflowIntervalFromSource,
  workflowRunsPerDay,
}
