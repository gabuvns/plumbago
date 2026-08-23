const test = require('node:test')
const assert = require('node:assert/strict')

function memoryStorage() {
  const values = new Map()
  return { getItem: (key) => values.get(key) || null, setItem: (key, value) => values.set(key, value), values }
}

test('derives the next first-publish action from real product state', async () => {
  const { buildLaunchGuide } = await import('../src/lib/launch-guide.js')
  const initial = buildLaunchGuide({ context: { root: '/blog', hugo: 'hugo v0.164.0' }, git: { ready: true } })
  assert.equal(initial.progress, 20)
  assert.equal(initial.next.id, 'design')

  const ready = buildLaunchGuide({
    context: { root: '/blog', hugo: 'hugo v0.164.0', theme: 'ananke' },
    git: { ready: true },
    posts: [{ id: 'content/posts/hello/index.en-us.md' }],
    publishing: { repository: { fullName: 'writer/blog' } },
    site: { hostingConfigured: true, publicUrl: 'https://writer.example/' },
  })
  assert.equal(ready.progress, 100)
  assert.equal(ready.next, null)
  assert.equal(ready.complete, true)
})

test('persists seen and explicitly skipped optional steps without storing the blog path', async () => {
  const { LAUNCH_GUIDE_STORAGE_KEY, markLaunchGuideSeen, readLaunchGuidePreferences, skipLaunchGuideStep } = await import('../src/lib/launch-guide.js')
  const storage = memoryStorage()
  const root = 'C:\\Users\\writer\\private-blog'
  let preferences = readLaunchGuidePreferences(root, storage)
  preferences = markLaunchGuideSeen(root, preferences, storage)
  preferences = skipLaunchGuideStep(root, preferences, 'design', storage)
  preferences = skipLaunchGuideStep(root, preferences, 'live', storage)

  assert.deepEqual(readLaunchGuidePreferences(root, storage), { seen: true, skipped: ['design'] })
  assert.doesNotMatch(storage.values.get(LAUNCH_GUIDE_STORAGE_KEY), /private-blog|Users|writer/)
})

test('treats skipped custom-site guidance as complete but keeps launch required', async () => {
  const { buildLaunchGuide } = await import('../src/lib/launch-guide.js')
  const guide = buildLaunchGuide({
    context: { root: '/blog', hugo: 'hugo v0.164.0' },
    git: { ready: true },
    preferences: { skipped: ['design', 'content', 'github'] },
  })
  assert.equal(guide.progress, 80)
  assert.equal(guide.next.id, 'live')
  assert.equal(guide.steps.find((step) => step.id === 'design').skipped, true)
})
