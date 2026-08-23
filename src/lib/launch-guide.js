export const LAUNCH_GUIDE_STORAGE_KEY = 'plumbago.launchGuide.v1'

const optionalSteps = new Set(['design', 'content', 'github'])

function storageKey(root) {
  let hash = 2166136261
  for (const character of String(root || '')) {
    hash ^= character.codePointAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function normalizePreferences(value = {}) {
  return {
    seen: Boolean(value.seen),
    skipped: [...new Set(Array.isArray(value.skipped) ? value.skipped.filter((id) => optionalSteps.has(id)) : [])],
  }
}

function readAll(storage) {
  try {
    const parsed = JSON.parse(storage?.getItem?.(LAUNCH_GUIDE_STORAGE_KEY) || '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export function readLaunchGuidePreferences(root, storage = globalThis.localStorage) {
  return normalizePreferences(readAll(storage)[storageKey(root)])
}

export function saveLaunchGuidePreferences(root, preferences, storage = globalThis.localStorage) {
  const all = readAll(storage)
  const normalized = normalizePreferences(preferences)
  try { storage?.setItem?.(LAUNCH_GUIDE_STORAGE_KEY, JSON.stringify({ ...all, [storageKey(root)]: normalized })) } catch { /* Device-local guidance remains optional when storage is unavailable. */ }
  return normalized
}

export function markLaunchGuideSeen(root, preferences, storage = globalThis.localStorage) {
  return saveLaunchGuidePreferences(root, { ...preferences, seen: true }, storage)
}

export function skipLaunchGuideStep(root, preferences, id, storage = globalThis.localStorage) {
  if (!optionalSteps.has(id)) return normalizePreferences(preferences)
  return saveLaunchGuidePreferences(root, { ...preferences, skipped: [...(preferences?.skipped || []), id] }, storage)
}

export function restoreLaunchGuideStep(root, preferences, id, storage = globalThis.localStorage) {
  return saveLaunchGuidePreferences(root, { ...preferences, skipped: (preferences?.skipped || []).filter((item) => item !== id) }, storage)
}

export function buildLaunchGuide({ context = {}, posts = [], site = {}, git = {}, publishing = {}, deployment = {}, preferences = {} } = {}) {
  const skipped = new Set(normalizePreferences(preferences).skipped)
  const definitions = [
    { id: 'tools', complete: Boolean(context.root && context.hugo && git.ready), action: context.hugo ? 'git' : 'hugo', optional: false },
    { id: 'design', complete: Boolean(context.theme), action: 'theme', optional: true },
    { id: 'content', complete: posts.length > 0, action: 'post', optional: true },
    { id: 'github', complete: Boolean(publishing.repository), action: 'github', optional: true },
    { id: 'live', complete: Boolean((site.hostingConfigured && site.publicUrl) || (deployment.state === 'live' && deployment.liveUrl)), action: 'deploy', optional: false },
  ]
  const steps = definitions.map((step) => ({ ...step, skipped: step.optional && skipped.has(step.id), complete: step.complete || (step.optional && skipped.has(step.id)) }))
  const completed = steps.filter((step) => step.complete).length
  return {
    steps,
    completed,
    total: steps.length,
    progress: Math.round((completed / steps.length) * 100),
    next: steps.find((step) => !step.complete) || null,
    complete: completed === steps.length,
  }
}
