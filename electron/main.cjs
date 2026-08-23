const { app, BrowserWindow, clipboard, dialog, ipcMain, safeStorage, shell } = require('electron')
const fs = require('node:fs/promises')
const path = require('node:path')
const packageMetadata = require('../package.json')
const service = require('./plumbago-service.cjs')
const updater = require('./core/updater.cjs')
const { buildDiagnosticsReport, diagnosticsFilename } = require('./core/diagnostics.cjs')

app.setName('Plumbago')

let mainWindow
let blogRoot = null
let previewProcess = null
let previewConfiguration = ''
let githubToken = ''
let githubTokenSource = ''
let encryptedGitHubToken = ''
let cloudflareToken = ''
let encryptedCloudflareToken = ''
let bloggerImportPath = ''
let ignoreGitHubCli = false
let hugoRuntimeSelections = {}
let defaultHugoRuntime = null

const GITHUB_CLIENT_ID = process.env.PLUMBAGO_GITHUB_CLIENT_ID || packageMetadata.plumbago?.githubOAuthClientId || ''

const settingsPath = () => path.join(app.getPath('userData'), 'settings.json')
const legacySettingsPath = () => path.join(app.getPath('appData'), 'Plum', 'settings.json')

function decryptStoredToken(value) {
  if (!value || !safeStorage.isEncryptionAvailable()) return ''
  try {
    return safeStorage.decryptString(Buffer.from(value, 'base64'))
  } catch {
    return ''
  }
}

async function loadSettings() {
  let settings
  try {
    settings = JSON.parse(await fs.readFile(settingsPath(), 'utf8').catch(() => fs.readFile(legacySettingsPath(), 'utf8')))
  } catch {
    blogRoot = null
    return
  }
  encryptedGitHubToken = String(settings.githubToken || '')
  encryptedCloudflareToken = String(settings.cloudflareToken || '')
  githubToken = decryptStoredToken(encryptedGitHubToken)
  cloudflareToken = decryptStoredToken(encryptedCloudflareToken)
  hugoRuntimeSelections = settings.hugoRuntimeSelections && typeof settings.hugoRuntimeSelections === 'object' ? settings.hugoRuntimeSelections : {}
  defaultHugoRuntime = settings.defaultHugoRuntime && typeof settings.defaultHugoRuntime === 'object' ? settings.defaultHugoRuntime : null
  if (githubToken) githubTokenSource = 'plumbago'
  if (!settings.blogRoot) return
  try {
    activateStoredHugoRuntime(settings.blogRoot)
    await service.validateBlog(settings.blogRoot)
    blogRoot = settings.blogRoot
  } catch {
    blogRoot = null
  }
}

async function persistSettings() {
  await fs.mkdir(path.dirname(settingsPath()), { recursive: true })
  await fs.writeFile(settingsPath(), JSON.stringify({ blogRoot, githubToken: encryptedGitHubToken, cloudflareToken: encryptedCloudflareToken, hugoRuntimeSelections, defaultHugoRuntime }, null, 2), 'utf8')
}

function activateStoredHugoRuntime(root) {
  const key = service.runtimePreferenceKey(root)
  const selection = hugoRuntimeSelections[key] || defaultHugoRuntime
  if (selection) {
    try { service.setHugoRuntimeSelection(root, selection) } catch { service.clearHugoRuntimeSelection(root) }
  } else {
    service.clearHugoRuntimeSelection(root)
  }
}

function rememberHugoRuntime(root, selection) {
  const normalized = service.setHugoRuntimeSelection(root, selection)
  hugoRuntimeSelections[service.runtimePreferenceKey(root)] = normalized
  defaultHugoRuntime = normalized
  return normalized
}

function stopPreview() {
  previewProcess?.kill()
  previewProcess = null
  previewConfiguration = ''
}

async function setCloudflareToken(token) {
  cloudflareToken = String(token || '')
  encryptedCloudflareToken = cloudflareToken && safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(cloudflareToken).toString('base64')
    : ''
  await persistSettings()
  return { persistent: Boolean(encryptedCloudflareToken) }
}

async function ensureCloudflareToken() {
  if (!cloudflareToken) throw new Error('Connect Cloudflare first.')
  return cloudflareToken
}

async function setGitHubToken(token) {
  githubToken = String(token || '')
  githubTokenSource = githubToken ? 'plumbago' : ''
  encryptedGitHubToken = githubToken && safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(githubToken).toString('base64')
    : ''
  await persistSettings()
  return { persistent: Boolean(encryptedGitHubToken) }
}

async function ensureGitHubToken() {
  if (!githubToken && blogRoot && !ignoreGitHubCli) {
    githubToken = await service.githubCliToken(blogRoot).catch(() => '')
    if (githubToken) githubTokenSource = 'github-cli'
  }
  if (!githubToken) throw new Error('Connect a GitHub account first.')
  return githubToken
}

async function optionalGitHubToken() {
  await ensureGitHubToken().catch(() => '')
  return githubToken
}

function requireBlog() {
  if (!blogRoot) throw new Error('Escolha a pasta de um blog Hugo primeiro.')
  return blogRoot
}

function registerIpc() {
  ipcMain.handle('plumbago:get-context', async () => blogRoot ? service.validateBlog(blogRoot) : null)
  ipcMain.handle('plumbago:choose-blog', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'], title: 'Escolha a pasta do seu blog Hugo' })
    if (result.canceled) return null
    activateStoredHugoRuntime(result.filePaths[0])
    const context = await service.validateBlog(result.filePaths[0])
    blogRoot = result.filePaths[0]
    await persistSettings()
    return context
  })
  ipcMain.handle('plumbago:create-blog', async (_event, input) => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory', 'createDirectory'], title: 'Escolha onde o novo blog será criado' })
    if (result.canceled) return null
    const parent = result.filePaths[0]
    if (defaultHugoRuntime) service.setHugoRuntimeSelection(parent, defaultHugoRuntime)
    const runtimeSelection = service.hugoRuntimeSelection(parent)
    const context = await service.createSite(parent, input, runtimeSelection)
    blogRoot = context.root
    rememberHugoRuntime(blogRoot, runtimeSelection)
    await persistSettings()
    return context
  })
  ipcMain.handle('plumbago:list-themes', () => service.listThemes())
  ipcMain.handle('plumbago:install-theme', (_event, slug) => service.installTheme(requireBlog(), slug))
  ipcMain.handle('plumbago:deactivate-theme', () => service.deactivateTheme(requireBlog()))
  ipcMain.handle('plumbago:theme-configuration', () => service.themeConfiguration(requireBlog()))
  ipcMain.handle('plumbago:theme-preview-configuration', (_event, input) => service.previewThemeConfiguration(requireBlog(), input))
  ipcMain.handle('plumbago:theme-apply-configuration', async (_event, input) => {
    stopPreview()
    return service.applyThemeConfiguration(requireBlog(), input)
  })
  ipcMain.handle('plumbago:theme-save-preset', (_event, input) => service.saveThemePreset(requireBlog(), input))
  ipcMain.handle('plumbago:theme-delete-preset', (_event, id) => service.deleteThemePreset(requireBlog(), id))
  ipcMain.handle('plumbago:open-theme-preview', async (_event, previewId) => {
    const root = requireBlog()
    const launch = await service.themePreviewLaunch(root, previewId)
    stopPreview()
    previewProcess = service.spawnHugo(root, launch.args)
    previewConfiguration = `theme:${previewId}`
    await new Promise((resolve) => setTimeout(resolve, 900))
    await shell.openExternal(launch.url)
    return true
  })
  ipcMain.handle('plumbago:site-settings', () => service.siteSettings(requireBlog()))
  ipcMain.handle('plumbago:save-site-settings', (_event, input) => service.saveSiteSettings(requireBlog(), input))
  ipcMain.handle('plumbago:open-theme', async (_event, slug) => {
    const safeSlug = String(slug || '').toLowerCase()
    if (!/^[a-z0-9][a-z0-9-]{0,100}$/.test(safeSlug)) throw new Error('Tema inválido.')
    await shell.openExternal(`https://themes.gohugo.io/themes/${safeSlug}/`)
    return true
  })
  ipcMain.handle('plumbago:list-posts', () => service.listPosts(requireBlog()))
  ipcMain.handle('plumbago:read-post', (_event, id) => service.readPost(requireBlog(), id))
  ipcMain.handle('plumbago:save-post', (_event, post) => service.savePost(requireBlog(), post))
  ipcMain.handle('plumbago:create-post', (_event, input) => service.createPost(requireBlog(), input))
  ipcMain.handle('plumbago:list-archetypes', async () => {
    const root = requireBlog()
    const context = await service.validateBlog(root)
    return service.listArchetypes(root, context.theme)
  })
  ipcMain.handle('plumbago:duplicate-post', (_event, id, input) => service.duplicatePost(requireBlog(), id, input))
  ipcMain.handle('plumbago:delete-post', (_event, id) => service.deletePost(requireBlog(), id))
  ipcMain.handle('plumbago:taxonomy-index', () => service.taxonomyIndex(requireBlog()))
  ipcMain.handle('plumbago:taxonomy-preview-change', (_event, input) => service.previewTaxonomyChange(requireBlog(), input))
  ipcMain.handle('plumbago:taxonomy-apply-change', (_event, input) => service.applyTaxonomyChange(requireBlog(), input))
  ipcMain.handle('plumbago:page-inventory', () => service.pageInventory(requireBlog()))
  ipcMain.handle('plumbago:page-preview-change', (_event, input) => service.previewPageChange(requireBlog(), input))
  ipcMain.handle('plumbago:page-apply-change', (_event, input) => service.applyPageChange(requireBlog(), input))
  ipcMain.handle('plumbago:site-history', () => service.listSiteHistory(requireBlog()))
  ipcMain.handle('plumbago:post-history', (_event, id) => service.listPostHistory(requireBlog(), id))
  ipcMain.handle('plumbago:compare-post-revision', (_event, id, hash) => service.comparePostRevision(requireBlog(), id, hash))
  ipcMain.handle('plumbago:restore-post-revision', (_event, id, hash) => service.restorePostRevision(requireBlog(), id, hash))
  ipcMain.handle('plumbago:recovery-points', () => service.listRecoveryPoints(requireBlog()))
  ipcMain.handle('plumbago:create-recovery-point', async (_event, label) => service.createRecoveryPoint(requireBlog(), { reason: 'manual', label, paths: ['content', ...await service.siteConfigurationPaths(requireBlog())] }))
  ipcMain.handle('plumbago:restore-recovery-point', (_event, id) => service.restoreRecoveryPoint(requireBlog(), id))
  ipcMain.handle('plumbago:trash-list', () => service.listTrash(requireBlog()))
  ipcMain.handle('plumbago:trash-restore', (_event, id) => service.restoreTrashItem(requireBlog(), id))
  ipcMain.handle('plumbago:trash-delete', (_event, id) => service.deleteTrashItem(requireBlog(), id))
  ipcMain.handle('plumbago:hugo-readiness', () => service.hugoReadiness(requireBlog()))
  ipcMain.handle('plumbago:install-hugo', async (_event, runtimeId) => {
    const root = requireBlog()
    const readiness = await service.installHugo(root, runtimeId)
    return { ...readiness, context: await service.validateBlog(root) }
  })
  ipcMain.handle('plumbago:select-hugo-runtime', async (_event, runtimeId) => {
    const root = requireBlog()
    const previous = service.hugoRuntimeSelection(root)
    const key = service.runtimePreferenceKey(root)
    const previousStored = hugoRuntimeSelections[key]
    const previousDefault = defaultHugoRuntime
    try {
      const result = await service.selectHugoRuntime(root, runtimeId)
      rememberHugoRuntime(root, result.selection)
      await persistSettings()
      stopPreview()
      return { ...result, context: await service.validateBlog(root) }
    } catch (error) {
      service.setHugoRuntimeSelection(root, previous)
      if (previousStored) hugoRuntimeSelections[key] = previousStored
      else delete hugoRuntimeSelections[key]
      defaultHugoRuntime = previousDefault
      throw error
    }
  })
  ipcMain.handle('plumbago:use-wsl-for-blog', async (_event, distro) => {
    const root = requireBlog()
    const result = await service.selectHugoRuntime(root, `wsl:${distro}`)
    rememberHugoRuntime(root, result.selection)
    await persistSettings()
    stopPreview()
    return service.validateBlog(root)
  })
  ipcMain.handle('plumbago:git-status', () => service.gitStatus(requireBlog()))
  ipcMain.handle('plumbago:git-readiness', () => service.gitReadiness(requireBlog()))
  ipcMain.handle('plumbago:install-git', () => service.installGit(requireBlog()))
  ipcMain.handle('plumbago:initialize-git', () => service.ensureGitRepository(requireBlog()))
  ipcMain.handle('plumbago:git-config', () => service.gitConfig(requireBlog()))
  ipcMain.handle('plumbago:save-git-config', (_event, config) => service.saveGitConfig(requireBlog(), config))
  ipcMain.handle('plumbago:sync-git', async (_event, message) => service.syncGit(requireBlog(), message, { githubToken: await optionalGitHubToken() }))
  ipcMain.handle('plumbago:publishing-status', () => service.publishingStatus(requireBlog()))
  ipcMain.handle('plumbago:publish-blog', async (_event, message) => service.publishBlog(requireBlog(), message, { githubToken: await optionalGitHubToken() }))
  ipcMain.handle('plumbago:open-publishing-url', async (_event, value) => {
    let url
    try { url = new URL(String(value || '')) } catch { throw new Error('Invalid publishing URL.') }
    if (url.protocol !== 'https:') throw new Error('Publishing links must use HTTPS.')
    await shell.openExternal(url.href)
    return true
  })
  ipcMain.handle('plumbago:copy-text', (_event, value) => {
    const text = String(value || '').slice(0, 20_000)
    if (!text) throw new Error('There is no diagnostic information to copy.')
    clipboard.writeText(text)
    return true
  })
  ipcMain.handle('plumbago:export-diagnostics', async () => {
    const root = requireBlog()
    const settled = await Promise.allSettled([
      service.validateBlog(root),
      service.gitReadiness(root),
      service.siteSettings(root),
      service.publishingStatus(root),
      service.deploymentStatus(root, { githubToken: await optionalGitHubToken(), cloudflareToken }),
      updater.updateStatus(),
    ])
    const value = (index) => settled[index].status === 'fulfilled' ? settled[index].value : {}
    const report = buildDiagnosticsReport({
      app: { version: app.getVersion(), packaged: app.isPackaged, platform: process.platform, architecture: process.arch },
      context: value(0),
      validation: value(0),
      git: value(1),
      site: value(2),
      publishing: value(3),
      deployment: value(4),
      update: value(5),
    })
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Plumbago diagnostics',
      defaultPath: path.join(app.getPath('documents'), diagnosticsFilename()),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    })
    if (result.canceled || !result.filePath) return { saved: false }
    await fs.writeFile(result.filePath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
    return { saved: true }
  })
  ipcMain.handle('plumbago:github-status', async () => {
    await ensureGitHubToken().catch(() => '')
    if (!githubToken) return { configured: Boolean(GITHUB_CLIENT_ID), connected: false, account: null, persistent: false }
    try {
      const [account, authorization] = await Promise.all([service.githubAccount(githubToken), service.githubAuthorizationStatus(githubToken)])
      return { configured: true, connected: true, account, authorization, persistent: Boolean(encryptedGitHubToken) || githubTokenSource === 'github-cli', managedBy: githubTokenSource }
    } catch (error) {
      if (error.status !== 401) throw error
      await setGitHubToken('')
      return { configured: true, connected: false, account: null, persistent: false }
    }
  })
  ipcMain.handle('plumbago:github-begin-sign-in', async () => {
    ignoreGitHubCli = false
    const flow = await service.beginGitHubSignIn(GITHUB_CLIENT_ID)
    clipboard.writeText(flow.userCode)
    await shell.openExternal(flow.verificationUri)
    return flow
  })
  ipcMain.handle('plumbago:github-complete-sign-in', async (_event, deviceCode) => {
    void _event
    const result = await service.completeGitHubSignIn(GITHUB_CLIENT_ID, deviceCode)
    if (result.state !== 'complete') return result
    const storage = await setGitHubToken(result.token)
    return { state: 'complete', account: await service.githubAccount(githubToken), authorization: await service.githubAuthorizationStatus(githubToken), ...storage }
  })
  ipcMain.handle('plumbago:github-connect-token', async (_event, value) => {
    const token = String(value || '').trim()
    if (token.length < 20 || token.length > 512) throw new Error('Enter a valid GitHub access token.')
    const account = await service.githubAccount(token)
    ignoreGitHubCli = true
    const storage = await setGitHubToken(token)
    return { account, authorization: await service.githubAuthorizationStatus(token), ...storage }
  })
  ipcMain.handle('plumbago:github-disconnect', async () => {
    ignoreGitHubCli = true
    await setGitHubToken('')
    return true
  })
  ipcMain.handle('plumbago:github-repositories', async () => service.listGitHubRepositories(await ensureGitHubToken()))
  ipcMain.handle('plumbago:github-create-repository', async (_event, input) => service.createGitHubRepository(requireBlog(), await ensureGitHubToken(), input))
  ipcMain.handle('plumbago:github-connect-repository', async (_event, fullName, protocol) => service.connectGitHubRepository(requireBlog(), await ensureGitHubToken(), fullName, protocol))
  ipcMain.handle('plumbago:github-configure-pages', async () => service.configureGitHubPages(requireBlog(), await ensureGitHubToken()))
  ipcMain.handle('plumbago:cloudflare-status', async () => {
    if (!cloudflareToken) return { connected: false, persistent: false }
    try {
      await service.cloudflareTokenStatus(cloudflareToken)
      return { connected: true, persistent: Boolean(encryptedCloudflareToken) }
    } catch (error) {
      if (![401, 403].includes(error.status)) throw error
      await setCloudflareToken('')
      return { connected: false, persistent: false }
    }
  })
  ipcMain.handle('plumbago:cloudflare-connect-token', async (_event, value) => {
    const token = String(value || '').trim()
    await service.cloudflareTokenStatus(token)
    return setCloudflareToken(token)
  })
  ipcMain.handle('plumbago:cloudflare-disconnect', async () => {
    await setCloudflareToken('')
    return true
  })
  ipcMain.handle('plumbago:cloudflare-accounts', async () => service.listCloudflareAccounts(await ensureCloudflareToken()))
  ipcMain.handle('plumbago:cloudflare-projects', async (_event, accountId) => service.listCloudflareProjects(await ensureCloudflareToken(), accountId))
  ipcMain.handle('plumbago:deployment-status', async () => service.deploymentStatus(requireBlog(), {
    githubToken: await optionalGitHubToken(),
    cloudflareToken,
  }))
  ipcMain.handle('plumbago:deploy-site', async (_event, input) => {
    const provider = String(input?.provider || '')
    return service.deploySite(requireBlog(), input, {
      githubToken: provider === 'github-pages' ? await ensureGitHubToken() : await optionalGitHubToken(),
      cloudflareToken: provider === 'cloudflare-pages' ? await ensureCloudflareToken() : cloudflareToken,
    })
  })
  ipcMain.handle('plumbago:publishing-health', () => service.publishingHealth(requireBlog()))
  ipcMain.handle('plumbago:update-status', () => updater.updateStatus())
  ipcMain.handle('plumbago:check-for-updates', () => updater.checkForUpdates())
  ipcMain.handle('plumbago:download-update', () => updater.downloadUpdate())
  ipcMain.handle('plumbago:install-update', () => updater.installUpdate())
  ipcMain.handle('plumbago:choose-blogger-export', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      title: 'Choose a Blogger export',
      filters: [{ name: 'Blogger XML export', extensions: ['xml'] }],
    })
    if (result.canceled) return null
    bloggerImportPath = result.filePaths[0]
    return service.inspectBloggerExport(bloggerImportPath)
  })
  ipcMain.handle('plumbago:import-blogger-export', (_event, options) => {
    if (!bloggerImportPath) throw new Error('Choose a Blogger export first.')
    return service.importBloggerExport(requireBlog(), bloggerImportPath, options)
  })
  ipcMain.handle('plumbago:read-asset', (_event, postId, name) => service.readAsset(requireBlog(), postId, name))
  ipcMain.handle('plumbago:read-asset-info', (_event, postId, name) => service.readAssetInfo(requireBlog(), postId, name))
  ipcMain.handle('plumbago:media-library', () => service.buildMediaLibrary(requireBlog()))
  ipcMain.handle('plumbago:media-preview', (_event, id, width) => service.mediaPreview(requireBlog(), id, { width }))
  ipcMain.handle('plumbago:media-reuse', (_event, id, postId, options) => service.reuseMedia(requireBlog(), id, postId, options))
  ipcMain.handle('plumbago:media-update-reference', (_event, input) => service.updateMediaReference(requireBlog(), input))
  ipcMain.handle('plumbago:media-replace', async (_event, id) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      title: 'Choose the replacement image',
      filters: [{ name: 'Images', extensions: ['avif', 'gif', 'jpeg', 'jpg', 'png', 'svg', 'webp'] }],
    })
    return result.canceled ? null : service.replaceMedia(requireBlog(), id, result.filePaths[0])
  })
  ipcMain.handle('plumbago:media-derivative', (_event, id, options) => service.createMediaDerivative(requireBlog(), id, options))
  ipcMain.handle('plumbago:media-remove', (_event, id) => service.removeMedia(requireBlog(), id))
  ipcMain.handle('plumbago:media-trash-list', () => service.listMediaTrash(requireBlog()))
  ipcMain.handle('plumbago:media-trash-restore', (_event, id) => service.restoreMediaTrashItem(requireBlog(), id))
  ipcMain.handle('plumbago:media-trash-delete', (_event, id) => service.deleteMediaTrashItem(requireBlog(), id))
  ipcMain.handle('plumbago:site-review', () => service.siteReview(requireBlog()))
  ipcMain.handle('plumbago:apply-review-fix', (_event, input) => service.applyReviewFix(requireBlog(), input))
  ipcMain.handle('plumbago:editorial-calendar', async () => service.editorialCalendar(requireBlog(), { githubToken: await optionalGitHubToken() }))
  ipcMain.handle('plumbago:calendar-preview-change', (_event, input) => service.previewCalendarChange(requireBlog(), input))
  ipcMain.handle('plumbago:calendar-apply-change', async (_event, input) => service.applyEditorialCalendarChange(requireBlog(), input, { githubToken: await optionalGitHubToken() }))
  ipcMain.handle('plumbago:calendar-sync-changes', async () => service.syncCalendarChanges(requireBlog(), { githubToken: await optionalGitHubToken() }))
  ipcMain.handle('plumbago:calendar-save-timezone', (_event, timeZone) => service.saveCalendarTimeZone(requireBlog(), timeZone))
  ipcMain.handle('plumbago:calendar-enable-automation', async (_event, input) => service.enableCalendarAutomation(requireBlog(), input, { githubToken: await ensureGitHubToken(), cloudflareToken: input?.provider === 'cloudflare-pages' ? await ensureCloudflareToken() : cloudflareToken }))
  ipcMain.handle('plumbago:calendar-update-frequency', async (_event, input) => service.updateCalendarAutomationFrequency(requireBlog(), input, { githubToken: await ensureGitHubToken() }))
  ipcMain.handle('plumbago:calendar-disable-automation', async () => service.disableCalendarAutomation(requireBlog(), { githubToken: await ensureGitHubToken() }))
  ipcMain.handle('plumbago:calendar-run-automation', async () => service.runCalendarAutomationNow(requireBlog(), { githubToken: await ensureGitHubToken() }))
  ipcMain.handle('plumbago:import-images', async (_event, postId) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      title: 'Adicionar imagens ao post',
      filters: [{ name: 'Imagens', extensions: ['avif', 'gif', 'jpeg', 'jpg', 'png', 'svg', 'webp'] }],
    })
    return result.canceled ? [] : service.importImages(requireBlog(), postId, result.filePaths)
  })
  ipcMain.handle('plumbago:import-image-paths', (_event, postId, sourcePaths) => service.importImages(requireBlog(), postId, sourcePaths))
  ipcMain.handle('plumbago:open-preview', async () => {
    const root = requireBlog()
    await service.ensureBundleLanguages(root)
    if (previewConfiguration && previewConfiguration !== 'site') stopPreview()
    if (!previewProcess || previewProcess.exitCode !== null) {
      previewProcess = service.spawnHugo(root, ['server', '--buildDrafts', '--disableFastRender', '--port', '1313'])
      previewConfiguration = 'site'
      await new Promise((resolve) => setTimeout(resolve, 900))
    }
    await shell.openExternal('http://localhost:1313')
    return true
  })
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1040,
    minHeight: 680,
    backgroundColor: '#f7f6fb',
    title: 'Plumbago',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  if (process.env.VITE_DEV_SERVER_URL) mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  else if (process.argv.includes('--dev')) mainWindow.loadURL('http://localhost:5173')
  else mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

app.whenReady().then(async () => {
  if (process.platform === 'win32') app.setAppUserModelId('dev.gabu.plumbago')
  await loadSettings()
  registerIpc()
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => {
  stopPreview()
  if (process.platform !== 'darwin') app.quit()
})
