function installSilentlyAndRestart(updater) {
  if (!updater || typeof updater.quitAndInstall !== 'function') throw new Error('The Plumbago update installer is unavailable.')
  updater.quitAndInstall(true, true)
}

module.exports = { installSilentlyAndRestart }
