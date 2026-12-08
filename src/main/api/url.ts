import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  app,
  ipcMain,
  shell,
  type IpcMain,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  type Session,
  type WebContents
} from 'electron'
import log from 'electron-log'

const EXTERNALS_WHITELIST = [
  'thorchain.net',
  'testnet.thorchain.net',
  'docs.thorchain.org',
  'dev.thorchain.org',
  'docs.mayaprotocol.com',
  'discord.gg',
  'twitter.com',
  'github.com',
  'explorer.binance.org',
  'testnet-explorer.binance.org',
  'blockstream.info',
  'dex.binance.org',
  'testnet-dex.binance.org',
  'thoryield.com',
  'app.thoryield.com',
  'etherscan.io',
  'ropsten.etherscan.io',
  'tltc.bitaps.com',
  'ltc.bitaps.com',
  'www.blockchain.com',
  'api.blockcypher.com',
  'blockchair.com',
  'blockexplorer.one',
  'testnet.thorswap.finance',
  'stagenet.thorswap.finance',
  'app.thorswap.finance',
  'viewblock.io',
  'runescan.io',
  'scan.chainflip.io',
  'testnet.midgard.thorchain.info',
  'gateway.liquify.com',
  'mayanode.mayachain.info',
  'testnet.thornode.thorchain.info',
  'midgard.thorchain.network',
  'thornode.thorchain.network',
  'rpc.thorchain.network',
  'www.mintscan.io',
  'explorer.theta-testnet.polypore.xyz',
  'snowtrace.dev',
  'routescan.io',
  'bscscan.com',
  'track.thorchain.org',
  'www.xscanner.org',
  'explorer.mayachain.info',
  'www.explorer.mayachain.info',
  'insight.dash.org',

  'midgard.mayachain.com',
  'asgardex.com',
  'arbiscan.io',
  'explorer.solana.com',
  'adastat.net',
  'tronscan.org',
  'suiscan.xyz',
  'basescan.org',
  'x.com',
  'livenet.xrpl.org',
  'runebond.com',
  'www.runebond.com',
  'app.runebond.com',
  // lightweight-charts attribution logo on the trading chart
  'tradingview.com',
  'www.tradingview.com'
]

// RUNEBond node profile pages live on a per-node subdomain, `<node address>.runebond.com`
// (the "RUNEBond profile" link in BondNodeDetailView / FindNodeView, built from the
// integrators API in services/runebond/runebond.ts). Allow exactly that shape (a THORChain
// mainnet, stagenet or testnet bech32 node address) rather than every runebond.com
// subdomain, so a stray or taken-over subdomain is not trusted.
const RUNEBOND_NODE_PROFILE_HOST = /^(?:thor|sthor|tthor)1[02-9ac-hj-np-z]{38}\.runebond\.com$/

const isWhitelisted = (hostname: string) =>
  EXTERNALS_WHITELIST.includes(hostname) || RUNEBOND_NODE_PROFILE_HOST.test(hostname)

const isSafeWebUrl = ({ protocol, username, password, port }: URL) =>
  protocol === 'https:' && username === '' && password === '' && port === ''

export const openExternal = (target: string) => {
  try {
    const url = new URL(target)
    if (isSafeWebUrl(url) && isWhitelisted(url.hostname)) {
      // Hand the OS the URL that was checked, re-serialised, never the raw text: another
      // parser could read the raw text (backslashes, whitespace, odd escapes) as a
      // different host.
      return shell.openExternal(url.href)
    }
    return Promise.reject(`URL ${target} has been blocked by ASGARDEX`)
  } catch (_e) {
    return Promise.reject(`URL ${target} could not be parsed`)
  }
}

/**
 * Which URLs count as "the app itself": the one `file://…/renderer/index.html` in prod,
 * or the Vite dev server origin in dev. Only those may be shown in an app window or
 * call the preload bridge.
 */
export type AppUrlMatcher = (url: string) => boolean

/**
 * A `file:` URL as a comparable file path, or undefined if it is not one.
 *
 * Node and Chromium do not write the same file URL the same way: on Windows Chromium
 * upper-cases the drive letter (`file:///C:/…`) while Node keeps what it was given
 * (`file:///c:/…`), and a UNC share appears as the URL host. So compare file paths, not
 * URL strings, and ignore case on Windows, where paths are case-insensitive.
 */
const toFilePathKey = (url: URL, windows: boolean): string | undefined => {
  if (url.protocol !== 'file:') return undefined
  const file = new URL(url.href)
  file.hash = '' // hash routes (`#/wallet/...`) are the same page
  file.search = ''
  try {
    // Pass a string: fileURLToPath rejects URL objects that are not Node's own.
    const filePath = (windows ? path.win32 : path.posix).normalize(fileURLToPath(file.href, { windows }))
    return windows ? filePath.toLowerCase() : filePath
  } catch {
    // e.g. a remote host in a file URL off Windows
    return undefined
  }
}

const parseUrl = (url: string): URL | undefined => {
  try {
    return new URL(url)
  } catch {
    return undefined
  }
}

export const createAppUrlMatcher = (baseUrl: string, platform: NodeJS.Platform = process.platform): AppUrlMatcher => {
  const base = new URL(baseUrl)

  if (base.protocol === 'file:') {
    const windows = platform === 'win32'
    const baseKey = toFilePathKey(base, windows)
    return (url: string): boolean => {
      const target = parseUrl(url)
      return baseKey !== undefined && target !== undefined && toFilePathKey(target, windows) === baseKey
    }
  }

  return (url: string): boolean => parseUrl(url)?.origin === base.origin
}

/**
 * For permission checks Electron sometimes passes only an origin. Every `file:` page
 * reports the same origin (`file://`), and app windows can only show the app page, so
 * in prod any `file:` origin is the app; in dev it must be the Vite server origin.
 */
export const createAppOriginMatcher = (baseUrl: string): ((origin: string) => boolean) => {
  const base = new URL(baseUrl)
  if (base.protocol === 'file:') return (origin: string) => /^file:\/\/\/?$/.test(origin)
  return (origin: string) => parseUrl(origin)?.origin === base.origin
}

/**
 * Navigation rule for app windows: the main frame may only load the app. A sub frame
 * may also be an empty document, which some UI libraries create; nothing else.
 */
export const isAllowedNavigation = (url: string, isMainFrame: boolean, isAppUrl: AppUrlMatcher): boolean =>
  isAppUrl(url) || (!isMainFrame && (url === 'about:blank' || url === 'about:srcdoc'))

/**
 * Keep every window on the app and out of remote content.
 *
 * The preload bridge is injected into whatever page a window shows, and `window.open`
 * children inherit it. Without these guards a renderer script could navigate the app
 * window, or open a new one, to a remote page that then gets `window.apiKeystore`,
 * `window.apiMpc`, and the rest of the bridge.
 *
 * - `window.open` never creates an Electron window. The URL goes to `openExternal`, so
 *   the whitelist above decides whether it opens in the browser.
 * - App windows may only navigate (or be redirected) to the app URL.
 * - `<webview>` is never attached.
 *
 * Register before the first window is created.
 */
export const registerWebContentsHandlers = (isAppUrl: AppUrlMatcher): void => {
  app.on('web-contents-created', (_event, contents) => setWebContentsHandlers(contents, isAppUrl))
}

const setWebContentsHandlers = (contents: WebContents, isAppUrl: AppUrlMatcher): void => {
  contents.setWindowOpenHandler(({ url }) => {
    log.info(`[url] window.open denied, passing to openExternal: ${url}`)
    openExternal(url).catch((error: unknown) => log.warn(`[url] window.open target blocked: ${String(error)}`))
    return { action: 'deny' }
  })

  // Web Bluetooth: without a listener Electron picks the first device found.
  contents.on('select-bluetooth-device', (event, _devices, callback) => {
    event.preventDefault()
    callback('')
  })

  contents.on('will-attach-webview', (event) => {
    event.preventDefault()
    log.warn('[url] <webview> attach blocked')
  })

  // DevTools, extension background pages, etc. load their own internal URLs.
  if (contents.getType() !== 'window') return

  contents.on('will-frame-navigate', (event) => {
    if (isAllowedNavigation(event.url, event.isMainFrame, isAppUrl)) return
    event.preventDefault()
    log.warn(`[url] navigation blocked (${event.isMainFrame ? 'main frame' : 'sub frame'}): ${event.url}`)
  })

  contents.on('will-redirect', (event) => {
    if (isAllowedNavigation(event.url, event.isMainFrame, isAppUrl)) return
    event.preventDefault()
    log.warn(`[url] redirect blocked: ${event.url}`)
  })
}

/**
 * Browser permissions the app page may use. The only one today is clipboard write
 * (`navigator.clipboard.writeText` in `CopyLabel.tsx`). Electron grants every
 * permission by default, so without a handler a renderer script could get the camera,
 * microphone, notifications, or USB/HID devices without a prompt.
 */
const ALLOWED_PERMISSIONS: ReadonlySet<string> = new Set(['clipboard-sanitized-write'])

export const isAllowedPermission = (
  permission: string,
  requestingUrl: string | undefined,
  isAppUrl: AppUrlMatcher
): boolean => ALLOWED_PERMISSIONS.has(permission) && requestingUrl !== undefined && isAppUrl(requestingUrl)

/**
 * Allow only the permissions above, and only for the app page. Device access (WebHID,
 * WebUSB, Web Serial) is always refused: Ledger talks to the device from the main
 * process through node-hid, never from the renderer.
 *
 * Register after `app.whenReady()` and before the first window is created.
 */
export const registerPermissionHandlers = (
  ses: Session,
  isAppUrl: AppUrlMatcher,
  isAppOrigin: (origin: string) => boolean
): void => {
  ses.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    const allowed = isAllowedPermission(permission, details.requestingUrl, isAppUrl)
    if (!allowed) log.warn(`[url] permission request denied: ${permission} from ${details.requestingUrl}`)
    callback(allowed)
  })

  // Checks run often, so they are not logged. Prefer the full URL (a file:// page's
  // origin is just "file://"); checks with no frame, e.g. navigator.permissions.query,
  // carry only the origin.
  ses.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    const url = details.requestingUrl ?? webContents?.getURL()
    return url
      ? isAllowedPermission(permission, url, isAppUrl)
      : ALLOWED_PERMISSIONS.has(permission) && isAppOrigin(requestingOrigin)
  })

  ses.setDevicePermissionHandler(() => false)
  ses.on('select-hid-device', (event, _details, callback) => {
    event.preventDefault()
    callback()
  })
  ses.on('select-usb-device', (event, _details, callback) => {
    event.preventDefault()
    callback()
  })
  ses.on('select-serial-port', (event, _portList, _webContents, callback) => {
    event.preventDefault()
    callback('')
  })
}

/** The part of `ipcMain` handlers are registered through. */
export type AppIpcMain = {
  handle: IpcMain['handle']
  on: (channel: string, listener: Parameters<IpcMain['on']>[1]) => void
}

type IpcEvent = IpcMainEvent | IpcMainInvokeEvent

/**
 * Only the app's own top-level page may call the bridge. A sub frame, a destroyed
 * frame, or any page that is not the app URL is rejected.
 */
export const createIsTrustedSender =
  (isAppUrl: AppUrlMatcher) =>
  (event: IpcEvent): boolean => {
    try {
      const frame = event.senderFrame
      return frame !== null && frame.parent === null && isAppUrl(frame.url)
    } catch {
      // Reading a disposed frame throws.
      return false
    }
  }

const senderUrl = (event: IpcEvent): string => {
  try {
    return event.senderFrame?.url ?? '(no frame)'
  } catch {
    return '(disposed frame)'
  }
}

/**
 * Wrap `ipcMain` so every handler first checks the sender (Electron security checklist,
 * "Validate the sender of all IPC messages"). Register every handler through this.
 *
 * This is the only module allowed to import Electron's `ipcMain` (ESLint
 * `no-restricted-imports` in eslint.config.mjs), so no handler can skip the check.
 * `ipc` is only overridden in tests.
 */
export const createAppIpcMain = (
  isTrustedSender: (event: IpcEvent) => boolean,
  ipc: AppIpcMain = ipcMain
): AppIpcMain => {
  const appIpcMain: AppIpcMain = {
    handle: (channel, listener) => {
      ipc.handle(channel, (event, ...args) => {
        if (!isTrustedSender(event)) {
          log.warn(`[IPC] Rejected ${channel} from untrusted sender: ${senderUrl(event)}`)
          throw new Error(`IPC ${channel} rejected: untrusted sender`)
        }
        return listener(event, ...args)
      })
    },
    on: (channel, listener) => {
      ipc.on(channel, (event, ...args) => {
        if (!isTrustedSender(event)) {
          log.warn(`[IPC] Ignored ${channel} from untrusted sender: ${senderUrl(event)}`)
          return
        }
        listener(event, ...args)
      })
    }
  }
  return appIpcMain
}
