const assert = require('node:assert/strict')
const test = require('node:test')
const { buildDiagnosticsReport, diagnosticsFilename } = require('../electron/core/diagnostics.cjs')

test('diagnostics describe the environment without exposing private blog data', () => {
  const report = buildDiagnosticsReport({
    app: { version: '1.1.0', platform: 'win32', architecture: 'x64' },
    context: {
      root: 'C:\\Users\\writer\\Secret Blog',
      configFile: 'C:\\Users\\writer\\Secret Blog\\hugo.toml',
      theme: 'paper',
      runtime: { kind: 'wsl', distro: 'Ubuntu-24.04', platform: 'linux' },
      hugo: { version: '0.148.2', executable: '/usr/local/bin/hugo' },
    },
    git: { ready: true, git: { status: 'ready', version: '2.45.2' }, repository: { status: 'ready' } },
    site: { hostingProvider: 'github-pages', hostingConfigured: true, publicUrl: 'https://writer.example/blog/' },
    publishing: { remote: 'git@github.com:writer/private-blog.git' },
  })

  const text = JSON.stringify(report)
  assert.equal(report.blog.folderName, 'Secret Blog')
  assert.equal(report.blog.configurationFile, 'hugo.toml')
  assert.equal(report.hugo.executable, 'hugo')
  assert.equal(report.publishing.hasPublicUrl, true)
  assert.equal(report.publishing.hasRemote, true)
  assert.doesNotMatch(text, /C:\\\\Users|github\.com:writer|writer\.example/)
})

test('diagnostics filename is predictable and portable', () => {
  assert.equal(diagnosticsFilename(new Date('2026-08-22T12:00:00Z')), 'plumbago-diagnostics-2026-08-22.json')
})
