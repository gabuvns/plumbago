const assert = require('node:assert/strict')
const test = require('node:test')

let studio
test.before(async () => { studio = await import('../src/lib/writing-studio.js') })

test('creates portable Markdown and built-in Hugo blocks', () => {
  assert.match(studio.createRichBlock('table', { columns: 3, rows: 2 }), /^\| Column 1 \| Column 2 \| Column 3 \|/)
  assert.equal(studio.createRichBlock('callout', { tone: 'tip', content: 'Keep it simple.' }), '> **Tip:** Keep it simple.')
  assert.equal(studio.createRichBlock('summary'), '<!--more-->')
  assert.equal(studio.createRichBlock('youtube', { id: 'dQw4w9WgXcQ' }), '{{< youtube dQw4w9WgXcQ >}}')
  assert.equal(studio.createRichBlock('figure', { src: 'cover.jpg', alt: 'A flower' }), '{{< figure src="cover.jpg" alt="A flower" >}}')
  assert.match(studio.createRichBlock('gallery', { sources: 'one.jpg\ntwo.jpg' }), /figure src="one\.jpg"[\s\S]*figure src="two\.jpg"/)
})

test('normalizes pasted text without collapsing intentional paragraphs', () => {
  assert.equal(studio.normalizePastedText('\uFEFFHello\u00A0world  \r\n\r\n\r\n\r\nNext'), 'Hello world\n\n\nNext')
})

test('creates Hugo-aware internal links and extracts an outline outside code fences', () => {
  assert.equal(studio.createInternalLink({ id: 'content/posts/hello/index.en-us.md', title: 'Hello' }), '[Hello]({{< relref "posts/hello" >}})')
  assert.deepEqual(studio.extractOutline('# Start\n\n```md\n## Ignore\n```\n\n## Next'), [
    { level: 1, title: 'Start', line: 1, offset: 0 },
    { level: 2, title: 'Next', line: 7, offset: 30 },
  ])
})

test('inserts blocks with stable spacing and keeps a useful cursor position', () => {
  assert.deepEqual(studio.insertMarkdown('Before', '> Note', 6, 6), { value: 'Before\n\n> Note', selection: 14 })
})

test('coalesces typing bursts and supports whole-post undo and redo', () => {
  const original = { title: 'One', body: '', tags: [], draft: true }
  let history = studio.recordEdit(studio.createEditHistory(), original, 'body', 100)
  history = studio.recordEdit(history, { ...original, body: 'H' }, 'body', 400)
  assert.equal(history.past.length, 1)
  const undone = studio.undoEdit(history, { ...original, body: 'Hi' })
  assert.equal(undone.value.body, '')
  const redone = studio.redoEdit(undone.history, undone.value)
  assert.equal(redone.value.body, 'Hi')
})
