function safeBasename(value) {
  return String(value || '').split(/[\\/]/).filter(Boolean).at(-1) || ''
}

function buildDiagnosticsReport({ app = {}, context = {}, validation = {}, git = {}, site = {}, publishing = {}, deployment = {}, update = {} } = {}) {
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    application: {
      name: 'Plumbago',
      version: String(app.version || ''),
      packaged: Boolean(app.packaged),
      platform: String(app.platform || process.platform),
      architecture: String(app.architecture || process.arch),
      electron: String(app.electron || process.versions.electron || ''),
      node: String(app.node || process.versions.node || ''),
    },
    blog: {
      folderName: safeBasename(context.root),
      configurationFile: safeBasename(context.configFile || validation.configFile),
      theme: String(context.theme || validation.theme || ''),
      runtime: {
        kind: String(context.runtime?.kind || ''),
        distribution: String(context.runtime?.distro || ''),
        platform: String(context.runtime?.platform || ''),
      },
    },
    hugo: {
      detected: Boolean(context.hugo || validation.hugo),
      version: String(context.hugo?.version || context.hugoVersion || validation.hugo?.version || ''),
      executable: safeBasename(context.hugo?.executable || validation.hugo?.executable),
    },
    git: {
      ready: Boolean(git.ready),
      status: String(git.repository?.status || git.git?.status || ''),
      version: String(git.git?.version || ''),
      environment: String(git.git?.environment || ''),
      repositoryInitialized: git.repository?.status === 'ready',
    },
    publishing: {
      provider: String(site.hostingProvider || publishing.site?.hostingProvider || ''),
      configured: Boolean(site.hostingConfigured || publishing.site?.hostingConfigured),
      hasPublicUrl: Boolean(site.publicUrl || publishing.liveUrl),
      hasRemote: Boolean(publishing.remote),
      deploymentState: String(deployment.state || publishing.deployment?.state || ''),
    },
    update: {
      state: String(update.state || ''),
      availableVersion: String(update.availableVersion || update.version || ''),
      automaticInstallAvailable: Boolean(update.canAutoUpdate),
      reason: String(update.reason || ''),
    },
    privacy: {
      omitted: ['absolute paths', 'remote URLs', 'account names', 'tokens', 'post content'],
    },
  }
}

function diagnosticsFilename(date = new Date()) {
  const day = date.toISOString().slice(0, 10)
  return `plumbago-diagnostics-${day}.json`
}

module.exports = { buildDiagnosticsReport, diagnosticsFilename, safeBasename }
