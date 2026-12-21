import fs from 'fs'
import path, { join } from 'path'
import { pathToFileURL } from 'url'

import { BrowserWindow, app, nativeImage, session } from 'electron'
import electronDebug from 'electron-debug'
import log from 'electron-log'
import windowStateKeeper from 'electron-window-state'
import { either as E, function as FP } from 'fp-ts'

import {
  IPCLedgerAddressesIO,
  ipcKeystoreWalletsIO,
  ipcLedgerApproveERC20TokenParamsIO,
  ipcLedgerDepositTxParamsIO,
  ipcLedgerSendTxParamsIO,
  ipcSaveBalancesJsonParamsIO,
  ipcSaveCsvParamsIO
} from '../shared/api/io'
import type { IPCExportKeystoreParams, IPCLedgerAddressParams, StoreFileName } from '../shared/api/types'
import { DEFAULT_STORAGES } from '../shared/const'
import type { Locale } from '../shared/i18n/types'
import { registerAppCheckUpdatedHandler } from './api/appUpdate'
import { saveBalancesJson, saveCsv } from './api/export'
import { getFileStoreService } from './api/fileStore'
import { exportKeystore, initKeystoreWallets, loadKeystore, saveKeystoreWallets } from './api/keystore'
import {
  getAddress as getLedgerAddress,
  sendTx as sendLedgerTx,
  deposit as depositLedgerTx,
  verifyLedgerAddress,
  getAddresses as getLedgerAddresses,
  saveAddresses as saveLedgerAddresses
} from './api/ledger'
import { registerLiquifyAuth } from './api/liquifyAuth'
import { getLiquifyKeys } from './api/liquifyKeys'
import { installLiquifySafeFetch } from './api/liquifySafeFetch'
import { registerMpcIpcHandlers } from './api/mpc'
import { disposeSDK } from './api/mpc/sdk'
import { migrateHostDataIntoFlatpak } from './api/storageMigration'
import {
  createAppIpcMain,
  createAppOriginMatcher,
  createAppUrlMatcher,
  createIsTrustedSender,
  openExternal,
  registerPermissionHandlers,
  registerWebContentsHandlers
} from './api/url'
import IPCMessages from './ipc/messages'
import { setMenu } from './menu'
import { sanitizePathSegment } from './utils/file'
import { focusOrOpenWindow } from './utils/window'

export const IS_DEV = !app.isPackaged && import.meta.env.VITE_NODE_ENV !== 'production'
// Dev server port. Set VITE_PORT (in .env or the shell) to change it: electron.vite.config.mjs
// reads the same variable, so the dev server and this window URL always agree.
export const PORT = Number(import.meta.env.VITE_PORT) || 3000

export const APP_ROOT = join(__dirname, '..', '..')

const BASE_URL_DEV = `http://localhost:${PORT}`
// pathToFileURL builds a valid file URL on every OS (drive letters, UNC shares, spaces, `#`).
const BASE_URL_PROD = pathToFileURL(join(__dirname, '../renderer/index.html')).href
// use dev server for hot reload or file in production
export const BASE_URL = IS_DEV ? BASE_URL_DEV : BASE_URL_PROD
// The only page allowed in an app window and allowed to call the preload bridge.
const isAppUrl = createAppUrlMatcher(BASE_URL)
const isAppOrigin = createAppOriginMatcher(BASE_URL)
// Every IPC handler is registered through this: it rejects calls from any other sender.
const appIpcMain = createAppIpcMain(createIsTrustedSender(isAppUrl))

// Sandbox every renderer (main window, popups, DevTools), whatever its own options say.
// Must run before the app is ready.
app.enableSandbox()
// One running app per user data folder: two would share the file stores and the Ledger device.
// A second launch only wakes the running app (its 'second-instance' handler) and quits.
// Dev and packaged builds share that folder, so `yarn dev` quits while the installed app runs.
const isPrimaryInstance = app.requestSingleInstanceLock()
// Application icon
const APP_ICON = join(APP_ROOT, 'resources', process.platform.match('win32') ? 'icon.ico' : 'icon.png')

const initLogger = () => {
  log.transports.file.resolvePathFn = (variables: log.PathVariables) => {
    const safeFileName = sanitizePathSegment(variables.fileName as string, 'log file name')
    if (IS_DEV) {
      // Dev logs go to ./logs/ in the project root for easy access
      return path.join(APP_ROOT, 'logs', safeFileName)
    }
    // Production logs go to ~/.config/{appName}/logs/
    return path.join(app.getPath('userData'), 'logs', safeFileName)
  }

  // Explicit levels: keep prod logs lean (no debug in the file), console quiet
  log.transports.file.level = IS_DEV ? 'debug' : 'info'
  log.transports.console.level = IS_DEV ? 'debug' : 'warn'

  // Clear dev log on startup so each session starts clean (not from a second instance that is about
  // to quit: that would wipe the running instance's log)
  if (IS_DEV && isPrimaryInstance) {
    const devLogPath = path.join(APP_ROOT, 'logs', 'main.log')
    try {
      fs.writeFileSync(devLogPath, '', { flag: 'w' }) // eslint-disable-line security/detect-non-literal-fs-filename
    } catch (_e) {
      // logs dir may not exist yet — electron-log will create it
    }
  }
}

// set global configuration for logging
initLogger()

// disable the Electron Security Warnings shown when access the dev url
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = `${IS_DEV}`

log.debug(`Starting Electron main process`)

// Enable keyboard shortcuts and optionally activate DevTools on each created `BrowserWindow`.
electronDebug({ isEnabled: IS_DEV })

let mainWindow: BrowserWindow | null = null

const activateHandler = () => {
  if (mainWindow === null) {
    initMainWindow()
  }
}

const allClosedHandler = () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
}

const secondInstanceHandler = () => focusOrOpenWindow(mainWindow, initMainWindow)

const closeHandler = () => {
  mainWindow = null
}

const setupDevEnv = async () => {
  try {
    const { installExtension, REACT_DEVELOPER_TOOLS } = await import('electron-devtools-installer')
    const extension = await installExtension(REACT_DEVELOPER_TOOLS)
    log.info(`devtools extension loaded: ${extension.name} ${extension.version}`)
  } catch (e) {
    log.warn('unable to install devtools', e)
  }
}

const initMainWindow = async () => {
  const mainWindowState = windowStateKeeper({
    defaultWidth: IS_DEV ? 1600 : 1200,
    defaultHeight: IS_DEV ? 1000 : 800
  })

  mainWindow = new BrowserWindow({
    x: mainWindowState.x,
    y: mainWindowState.y,
    width: mainWindowState.width,
    height: mainWindowState.height,
    icon: nativeImage.createFromPath(APP_ICON),
    webPreferences: {
      // Disable Node.js integration
      // This recommendation is the default behavior in Electron since 5.0.0.
      // ^ https://www.electronjs.org/docs/tutorial/security#2-do-not-enable-nodejs-integration-for-remote-content
      nodeIntegration: false,
      // Context Isolation
      // ^ https://www.electronjs.org/docs/tutorial/context-isolation
      // From Electron 12, it will be enabled by default.
      contextIsolation: true,
      // Chromium OS sandbox for the renderer; the preload may only require('electron').
      // Already the Electron default here; set explicitly so it can't be lost by accident.
      sandbox: true,
      // No DevTools in production builds (guards against "paste this into the console" scams).
      devTools: IS_DEV,
      // preload script
      preload: join(__dirname, IS_DEV ? '../../build/preload/' : '../preload/', 'preload.js'),
      // for develop locally only to avoid CORS issues
      webSecurity: !IS_DEV,
      // `allowRunningInsecureContent` needs to set to `true`,
      // it will be changed to `false` whenever `webSecurity` is `true`
      // @see https://www.electronjs.org/docs/latest/api/browser-window#new-browserwindowoptions
      allowRunningInsecureContent: false
    }
  })

  // Set zoom factor for different OS
  mainWindow.webContents.on('did-finish-load', () => {
    // If the page that loaded does not pass the app-URL check, every bridge call will be
    // rejected as an untrusted sender. Say so loudly instead of leaving a dead wallet.
    const loadedUrl = mainWindow?.webContents.getURL() ?? ''
    if (!isAppUrl(loadedUrl)) {
      log.error(
        `[IPC] Loaded page does not match the app URL; IPC calls will be rejected. loaded=${loadedUrl} expected=${BASE_URL}`
      )
    }
    const scaleFactor = getDeviceScaleFactor()
    if (mainWindow && IS_DEV) {
      mainWindow.webContents.setZoomFactor(scaleFactor)
    }
  })

  mainWindowState.manage(mainWindow)
  mainWindow.on('closed', closeHandler)
  mainWindow.loadURL(BASE_URL)
  // hide menu at start, we need to wait for locale sent by `ipcRenderer`
  mainWindow.setMenuBarVisibility(false)
}

const getDeviceScaleFactor = () => {
  // Adjust this function to determine scale factor based on your requirements
  // Example: Adjust for different operating systems or screen resolutions
  const os = process.platform
  switch (os) {
    case 'win32':
      return 1.0 // Windows scale factor
    case 'darwin':
      return 1.0 // macOS scale factor
    case 'linux':
      return 1.5 // linux scale factor
    default:
      return 1.0 // Default scale factor for other OS
  }
}

const langChangeHandler = (locale: Locale) => {
  setMenu(locale, IS_DEV)
  // show menu, which is hidden at start
  if (mainWindow && !mainWindow.isMenuBarVisible()) {
    mainWindow.setMenuBarVisibility(true)
  }
}

const initIPC = () => {
  // Lang
  appIpcMain.on(IPCMessages.UPDATE_LANG, (_, locale: Locale) => langChangeHandler(locale))
  // Keystore
  appIpcMain.handle(IPCMessages.SAVE_KEYSTORE_WALLETS, async (_, params: unknown) => {
    return FP.pipe(
      // params need to be decoded
      ipcKeystoreWalletsIO.decode(params),
      E.fold(
        (e) => Promise.reject(e),
        (wallets) => saveKeystoreWallets(wallets)()
      )
    )
  })
  appIpcMain.handle(IPCMessages.EXPORT_KEYSTORE, async (_, params: IPCExportKeystoreParams) => exportKeystore(params))
  appIpcMain.handle(IPCMessages.SAVE_BALANCES_JSON, async (_, params: unknown) =>
    FP.pipe(
      ipcSaveBalancesJsonParamsIO.decode(params),
      E.fold(
        (e) => Promise.reject(e),
        (p) => saveBalancesJson(p)
      )
    )
  )
  appIpcMain.handle(IPCMessages.SAVE_CSV, async (_, params: unknown) =>
    FP.pipe(
      ipcSaveCsvParamsIO.decode(params),
      E.fold(
        (e) => Promise.reject(e),
        (p) => saveCsv(p)
      )
    )
  )
  appIpcMain.handle(IPCMessages.LOAD_KEYSTORE, async () => loadKeystore())
  appIpcMain.handle(IPCMessages.INIT_KEYSTORE_WALLETS, async () => initKeystoreWallets())
  // Url
  appIpcMain.handle(IPCMessages.OPEN_EXTERNAL_URL, async (_, url) => openExternal(url))
  // Ledger
  appIpcMain.handle(IPCMessages.GET_LEDGER_ADDRESS, async (_, params: IPCLedgerAddressParams) =>
    getLedgerAddress(params)
  )
  appIpcMain.handle(IPCMessages.VERIFY_LEDGER_ADDRESS, async (_, params: IPCLedgerAddressParams) =>
    verifyLedgerAddress(params)
  )
  appIpcMain.handle(IPCMessages.SEND_LEDGER_TX, async (_, params: unknown) => {
    return FP.pipe(
      // params need to be decoded
      ipcLedgerSendTxParamsIO.decode(params),
      E.fold((e) => Promise.reject(e), sendLedgerTx)
    )
  })
  appIpcMain.handle(IPCMessages.DEPOSIT_LEDGER_TX, async (_, params: unknown) => {
    return FP.pipe(
      // params need to be decoded
      ipcLedgerDepositTxParamsIO.decode(params),
      E.fold((e) => Promise.reject(e), depositLedgerTx)
    )
  })
  appIpcMain.handle(IPCMessages.APPROVE_LEDGER_ERC20_TOKEN, async (_, params: unknown) => {
    return FP.pipe(
      // params need to be decoded
      ipcLedgerApproveERC20TokenParamsIO.decode(params),
      E.fold(
        (e) => Promise.reject(e),
        async (p) => {
          const { approveLedgerERC20Token } = await import('./api/ledger/evm/approve')
          return approveLedgerERC20Token(p)
        }
      )
    )
  })
  appIpcMain.handle(IPCMessages.SAVE_LEDGER_ADDRESSES, async (_, params: IPCLedgerAddressesIO) =>
    saveLedgerAddresses(params)()
  )
  appIpcMain.handle(IPCMessages.GET_LEDGER_ADDRESSES, async () => getLedgerAddresses())
  // Update
  registerAppCheckUpdatedHandler(appIpcMain, IS_DEV)
  // Register all file-stored data services
  Object.entries(DEFAULT_STORAGES).forEach(([name, defaultValue]) => {
    getFileStoreService(name as StoreFileName, defaultValue).registerIpcHandlersMain(appIpcMain)
  })
  // MPC (Vultisig)
  registerMpcIpcHandlers(appIpcMain)
}

const init = async () => {
  // Before any window exists: keep app windows on the app URL, route window.open to the
  // whitelisted openExternal, and never attach a <webview>.
  registerWebContentsHandlers(isAppUrl)
  await app.whenReady()
  // Only clipboard write, only for the app page; no camera, mic, notifications or devices.
  registerPermissionHandlers(session.defaultSession, isAppUrl, isAppOrigin)
  if (IS_DEV) {
    // Dev only: report (never block) CSP violations in the DevTools console. Production
    // enforces the same policy through a <meta> tag added at build time.
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      if (!details.url.startsWith(BASE_URL_DEV)) return callback({ responseHeaders: details.responseHeaders })
      callback({
        responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy-Report-Only': [$RENDERER_DEV_CSP] }
      })
    })
  }
  if (IS_DEV) {
    await setupDevEnv()
  }
  // Import keystores + Vultisig vaults from host/legacy Flatpak on first sandbox
  // run, before the renderer or MPC SDK reads them. No-op outside Flatpak.
  await migrateHostDataIntoFlatpak()
  // Add the Liquify `X-API-KEY` header (from VITE_LIQUIFY_* keys, read in main only) for gateway.liquify.com requests.
  // Must be registered before the first window issues requests. No-op without keys.
  const liquifyKeys = getLiquifyKeys()
  registerLiquifyAuth(session.defaultSession.webRequest, liquifyKeys, log)
  // Ledger RPC in main sends the key via cosmjs `{url, headers}` using Node's global fetch: make sure
  // the header cannot follow a redirect off gateway.liquify.com (see liquifySafeFetch.ts).
  if (liquifyKeys.thornodeRpc) installLiquifySafeFetch()
  await initMainWindow()
  app.on('window-all-closed', allClosedHandler)
  app.on('activate', activateHandler)
  // Registered only once the window exists: an earlier second launch has nothing to focus yet,
  // and opening a window then would leave two.
  app.on('second-instance', secondInstanceHandler)
  app.on('will-quit', () => {
    disposeSDK()
  })
  initIPC()
}

if (isPrimaryInstance) {
  init().catch((error) => {
    log.error(`Unable to initial Electron app: ${error}`)
  })
} else {
  log.info('ASGARDEX is already running with this user data folder; switching to it and quitting this launch.')
  // exit, not quit: this launch opened no window or file, and app.quit() here crashed with SIGTRAP
  // while the imported modules were still starting up.
  app.exit(0)
}
