const test = require('node:test')
const assert = require('node:assert/strict')

test('normalizes and persists local editor, menu, and supporting-text preferences', async () => {
  const {
    ACCESSIBILITY_STORAGE_KEY,
    DEFAULT_EDITOR_FONT_SIZE,
    DEFAULT_MENU_FONT_SIZE,
    DEFAULT_SUPPORTING_TEXT_SCALE,
    applyAccessibilityPreferences,
    normalizeEditorFontSize,
    normalizeMenuFontSize,
    normalizeSupportingTextScale,
    readAccessibilityPreferences,
    saveAccessibilityPreferences,
  } = await import('../src/lib/accessibility.js')
  const values = new Map()
  const storage = { getItem: (key) => values.get(key) || null, setItem: (key, value) => values.set(key, value) }
  assert.equal(normalizeEditorFontSize(99), 22)
  assert.equal(normalizeEditorFontSize(5), 12)
  assert.equal(normalizeEditorFontSize('invalid'), DEFAULT_EDITOR_FONT_SIZE)
  assert.equal(normalizeMenuFontSize(99), 20)
  assert.equal(normalizeMenuFontSize(5), 12)
  assert.equal(normalizeMenuFontSize('invalid'), DEFAULT_MENU_FONT_SIZE)
  assert.equal(normalizeSupportingTextScale(999), 200)
  assert.equal(normalizeSupportingTextScale(50), 100)
  assert.equal(normalizeSupportingTextScale(154), 150)
  assert.equal(normalizeSupportingTextScale('invalid'), DEFAULT_SUPPORTING_TEXT_SCALE)

  const expected = { editorFontSize: 19, menuFontSize: 17, supportingTextScale: 160 }
  assert.deepEqual(saveAccessibilityPreferences({ editorFontSize: 19, menuFontSize: 17, supportingTextScale: 160 }, storage), expected)
  assert.deepEqual(readAccessibilityPreferences(storage), expected)
  assert.match(values.get(ACCESSIBILITY_STORAGE_KEY), /"menuFontSize":17/)
  assert.match(values.get(ACCESSIBILITY_STORAGE_KEY), /"supportingTextScale":160/)

  const style = new Map()
  const root = { style: { setProperty: (name, value) => style.set(name, value) } }
  assert.deepEqual(applyAccessibilityPreferences({ editorFontSize: 18, menuFontSize: 16, supportingTextScale: 170 }, root), { editorFontSize: 18, menuFontSize: 16, supportingTextScale: 170 })
  assert.equal(style.get('--editor-font-size'), '18px')
  assert.equal(style.get('--menu-font-size'), '16px')
  assert.equal(style.get('--supporting-text-scale'), '1.7')
})

test('adds new accessibility defaults to preferences saved by older versions', async () => {
  const { ACCESSIBILITY_STORAGE_KEY, DEFAULT_MENU_FONT_SIZE, DEFAULT_SUPPORTING_TEXT_SCALE, readAccessibilityPreferences } = await import('../src/lib/accessibility.js')
  const storage = { getItem: (key) => key === ACCESSIBILITY_STORAGE_KEY ? '{"editorFontSize":18}' : null }
  assert.deepEqual(readAccessibilityPreferences(storage), { editorFontSize: 18, menuFontSize: DEFAULT_MENU_FONT_SIZE, supportingTextScale: DEFAULT_SUPPORTING_TEXT_SCALE })
})
