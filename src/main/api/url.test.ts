import { pathToFileURL } from 'node:url'

import type { Session } from 'electron'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { appListeners, shellMock } = vi.hoisted(() => ({
  appListeners: new Map<string, (...args: unknown[]) => void>(),
  shellMock: { openExternal: vi.fn() }
}))

vi.mock('electron', () => ({
  app: { on: (name: string, fn: (...args: unknown[]) => void) => appListeners.set(name, fn) },
  shell: shellMock
}))
vi.mock('electron-log', () => ({ default: { info: vi.fn(), warn: vi.fn() } }))

import {
  type AppIpcMain,
  createAppIpcMain,
  createAppOriginMatcher,
  createAppUrlMatcher,
  createIsTrustedSender,
  isAllowedNavigation,
  isAllowedPermission,
  openExternal,
  registerPermissionHandlers,
  registerWebContentsHandlers
} from './url'

const PROD = 'file:///opt/ASGARDEX/resources/app.asar/build/renderer/index.html'
const DEV = 'http://localhost:3000'

describe('main/api/url createAppUrlMatcher (prod, file://)', () => {
  const isAppUrl = createAppUrlMatcher(PROD, 'linux')

  it('accepts the app page, with or without hash routes and queries', () => {
    expect(isAppUrl(PROD)).toBe(true)
    expect(isAppUrl(`${PROD}#/wallet/assets`)).toBe(true)
    expect(isAppUrl(`${PROD}?x=1#/swap`)).toBe(true)
  })

  it('rejects any other local file', () => {
    expect(isAppUrl('file:///opt/ASGARDEX/resources/app.asar/build/renderer/other.html')).toBe(false)
    expect(isAppUrl('file:///etc/passwd')).toBe(false)
    expect(isAppUrl('file:///home/user/.vultisig/vault.vult')).toBe(false)
  })

  it('rejects remote pages and junk', () => {
    expect(isAppUrl('https://evil.example/index.html')).toBe(false)
    expect(isAppUrl('http://localhost:3000')).toBe(false)
    expect(isAppUrl('about:blank')).toBe(false)
    expect(isAppUrl('not a url')).toBe(false)
  })

  it('rejects a file URL with a remote host', () => {
    expect(isAppUrl('file://server/opt/ASGARDEX/resources/app.asar/build/renderer/index.html')).toBe(false)
  })
})

describe('main/api/url createAppUrlMatcher (macOS)', () => {
  const MAC = pathToFileURL('/Applications/ASGARDEX.app/Contents/Resources/app.asar/build/renderer/index.html', {
    windows: false
  }).href
  const isAppUrl = createAppUrlMatcher(MAC, 'darwin')

  it('accepts the app page inside the .app bundle', () => {
    expect(isAppUrl(`${MAC}#/wallet`)).toBe(true)
  })

  it('rejects other files and remote pages', () => {
    expect(isAppUrl('file:///Applications/ASGARDEX.app/Contents/Resources/app.asar/build/renderer/other.html')).toBe(
      false
    )
    expect(isAppUrl('file:///Users/me/Library/Application%20Support/ASGARDEX/storage/wallets.json')).toBe(false)
    expect(isAppUrl('https://evil.example/index.html')).toBe(false)
  })
})

// BASE_URL_PROD is pathToFileURL(<install dir>); the page URL is what Chromium reports.
const winBase = (p: string) => pathToFileURL(p, { windows: true }).href

describe('main/api/url createAppUrlMatcher (Windows)', () => {
  const RENDERER = 'resources\\app.asar\\build\\renderer\\index.html'

  it('matches when Node keeps a lowercase drive and Chromium upper-cases it', () => {
    const isAppUrl = createAppUrlMatcher(winBase(`c:\\Program Files\\ASGARDEX\\${RENDERER}`), 'win32')
    expect(isAppUrl('file:///C:/Program%20Files/ASGARDEX/resources/app.asar/build/renderer/index.html#/wallet')).toBe(
      true
    )
    expect(isAppUrl('file:///c:/program%20files/asgardex/resources/app.asar/build/renderer/index.html')).toBe(true)
  })

  it('matches a per-user install with unicode and # in the user name', () => {
    const base = winBase(`C:\\Users\\Zoë #1\\AppData\\Local\\Programs\\asgardex\\${RENDERER}`)
    const isAppUrl = createAppUrlMatcher(base, 'win32')
    expect(isAppUrl(`${base}#/swap`)).toBe(true)
    expect(isAppUrl(base.replace('file:///C:', 'file:///c:'))).toBe(true)
  })

  it('matches a UNC share install, which Chromium reports with the server as host', () => {
    const isAppUrl = createAppUrlMatcher(winBase(`\\\\server\\share\\ASGARDEX\\${RENDERER}`), 'win32')
    expect(isAppUrl('file://server/share/ASGARDEX/resources/app.asar/build/renderer/index.html#/')).toBe(true)
    expect(isAppUrl('file://other/share/ASGARDEX/resources/app.asar/build/renderer/index.html')).toBe(false)
  })

  it('still rejects other files and remote pages', () => {
    const isAppUrl = createAppUrlMatcher(winBase(`C:\\Program Files\\ASGARDEX\\${RENDERER}`), 'win32')
    expect(isAppUrl('file:///C:/Program%20Files/ASGARDEX/resources/app.asar/build/renderer/other.html')).toBe(false)
    expect(isAppUrl('file:///C:/Windows/win.ini')).toBe(false)
    expect(isAppUrl('https://evil.example/index.html')).toBe(false)
  })
})

describe('main/api/url createAppOriginMatcher', () => {
  it('prod: any file origin is the app (windows can only show the app page)', () => {
    const isAppOrigin = createAppOriginMatcher(PROD)
    expect(isAppOrigin('file://')).toBe(true)
    expect(isAppOrigin('file:///')).toBe(true)
    expect(isAppOrigin('https://evil.example')).toBe(false)
  })

  it('dev: only the Vite server origin', () => {
    const isAppOrigin = createAppOriginMatcher(DEV)
    expect(isAppOrigin('http://localhost:3000')).toBe(true)
    expect(isAppOrigin('http://localhost:3001')).toBe(false)
    expect(isAppOrigin('file://')).toBe(false)
  })
})

describe('main/api/url createAppUrlMatcher (dev, Vite server)', () => {
  const isAppUrl = createAppUrlMatcher(DEV)

  it('accepts the dev server origin only', () => {
    expect(isAppUrl('http://localhost:3000/')).toBe(true)
    expect(isAppUrl('http://localhost:3000/#/wallet')).toBe(true)
    expect(isAppUrl('http://localhost:3001/')).toBe(false)
    expect(isAppUrl('http://127.0.0.1:3000/')).toBe(false)
    expect(isAppUrl('https://localhost:3000/')).toBe(false)
  })
})

describe('main/api/url isAllowedNavigation', () => {
  const isAppUrl = createAppUrlMatcher(PROD, 'linux')

  it('lets the main frame load only the app', () => {
    expect(isAllowedNavigation(`${PROD}#/`, true, isAppUrl)).toBe(true)
    expect(isAllowedNavigation('https://evil.example', true, isAppUrl)).toBe(false)
    expect(isAllowedNavigation('about:blank', true, isAppUrl)).toBe(false)
  })

  it('lets a sub frame be an empty document, nothing remote', () => {
    expect(isAllowedNavigation('about:blank', false, isAppUrl)).toBe(true)
    expect(isAllowedNavigation('about:srcdoc', false, isAppUrl)).toBe(true)
    expect(isAllowedNavigation('https://evil.example', false, isAppUrl)).toBe(false)
  })
})

type Handler = (...args: unknown[]) => unknown

const fakeContents = (type = 'window') => {
  const events = new Map<string, Handler>()
  let openHandler: Handler | undefined
  return {
    events,
    open: (url: string) => openHandler?.({ url }),
    contents: {
      getType: () => type,
      on: (name: string, fn: Handler) => events.set(name, fn),
      setWindowOpenHandler: (fn: Handler) => {
        openHandler = fn
      }
    }
  }
}

const navEvent = (url: string, isMainFrame = true) => ({ url, isMainFrame, preventDefault: vi.fn() })

describe('main/api/url registerWebContentsHandlers', () => {
  beforeEach(() => {
    appListeners.clear()
    shellMock.openExternal.mockReset().mockResolvedValue(undefined)
    registerWebContentsHandlers(createAppUrlMatcher(PROD, 'linux'))
  })

  const create = (type?: string) => {
    const fake = fakeContents(type)
    appListeners.get('web-contents-created')?.({}, fake.contents)
    return fake
  }

  it('never opens an Electron window; a whitelisted URL opens in the system browser', () => {
    const { open } = create()
    expect(open('https://github.com/asgardex')).toEqual({ action: 'deny' })
    expect(shellMock.openExternal).toHaveBeenCalledWith('https://github.com/asgardex')
  })

  it('denies the window and does not open a non-whitelisted URL', () => {
    const { open } = create()
    expect(open('https://evil.example')).toEqual({ action: 'deny' })
    expect(shellMock.openExternal).not.toHaveBeenCalled()
  })

  it('blocks main-frame navigation away from the app', () => {
    const { events } = create()
    const remote = navEvent('https://evil.example')
    events.get('will-frame-navigate')?.(remote)
    expect(remote.preventDefault).toHaveBeenCalled()

    const app = navEvent(`${PROD}#/wallet`)
    events.get('will-frame-navigate')?.(app)
    expect(app.preventDefault).not.toHaveBeenCalled()
  })

  it('blocks a redirect away from the app', () => {
    const { events } = create()
    const redirect = navEvent('https://evil.example')
    events.get('will-redirect')?.(redirect)
    expect(redirect.preventDefault).toHaveBeenCalled()
  })

  it('opens the trading chart attribution link (tradingview.com is whitelisted)', () => {
    const { open } = create()
    expect(open('https://www.tradingview.com/?utm_medium=lwc-link&utm_source=asgardex')).toEqual({ action: 'deny' })
    expect(shellMock.openExternal).toHaveBeenCalledTimes(1)
  })

  it('cancels the Web Bluetooth device picker', () => {
    const { events } = create()
    const event = { preventDefault: vi.fn() }
    const callback = vi.fn()
    events.get('select-bluetooth-device')?.(event, [{ deviceId: 'x' }], callback)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(callback).toHaveBeenCalledWith('')
  })

  it('never attaches a webview', () => {
    const { events } = create()
    const attach = { preventDefault: vi.fn() }
    events.get('will-attach-webview')?.(attach)
    expect(attach.preventDefault).toHaveBeenCalled()
  })

  it('leaves DevTools navigation alone but still denies its popups', () => {
    const { events, open } = create('remote')
    expect(events.has('will-frame-navigate')).toBe(false)
    expect(open('https://example.com')).toEqual({ action: 'deny' })
  })
})

describe('main/api/url isAllowedPermission', () => {
  const isAppUrl = createAppUrlMatcher(PROD, 'linux')

  it('allows clipboard write for the app page only', () => {
    expect(isAllowedPermission('clipboard-sanitized-write', `${PROD}#/wallet`, isAppUrl)).toBe(true)
    expect(isAllowedPermission('clipboard-sanitized-write', 'https://evil.example', isAppUrl)).toBe(false)
    expect(isAllowedPermission('clipboard-sanitized-write', undefined, isAppUrl)).toBe(false)
  })

  it('refuses everything else, even for the app page', () => {
    for (const permission of ['clipboard-read', 'media', 'notifications', 'geolocation', 'hid', 'usb', 'serial']) {
      expect(isAllowedPermission(permission, PROD, isAppUrl)).toBe(false)
    }
  })
})

describe('main/api/url registerPermissionHandlers', () => {
  type Fn = (...args: unknown[]) => unknown
  const handlers = new Map<string, Fn>()
  const fakeSession = {
    setPermissionRequestHandler: (fn: Fn) => handlers.set('request', fn),
    setPermissionCheckHandler: (fn: Fn) => handlers.set('check', fn),
    setDevicePermissionHandler: (fn: Fn) => handlers.set('device', fn),
    on: (name: string, fn: Fn) => handlers.set(name, fn)
  } as unknown as Session

  beforeEach(() => {
    handlers.clear()
    registerPermissionHandlers(fakeSession, createAppUrlMatcher(PROD, 'linux'), createAppOriginMatcher(PROD))
  })

  it('answers permission requests: clipboard write from the app yes, camera no', () => {
    const callback = vi.fn()
    handlers.get('request')?.({}, 'clipboard-sanitized-write', callback, { requestingUrl: `${PROD}#/` })
    handlers.get('request')?.({}, 'media', callback, { requestingUrl: PROD })
    expect(callback.mock.calls).toEqual([[true], [false]])
  })

  it('answers permission checks from the full URL, falling back to the page URL', () => {
    const check = handlers.get('check')
    expect(check?.(null, 'clipboard-sanitized-write', 'file:///', { requestingUrl: PROD })).toBe(true)
    expect(check?.({ getURL: () => PROD }, 'clipboard-sanitized-write', 'file:///', {})).toBe(true)
    expect(check?.(null, 'notifications', 'file:///', { requestingUrl: PROD })).toBe(false)
  })

  it('answers frameless checks (navigator.permissions.query) from the origin', () => {
    const check = handlers.get('check')
    expect(check?.(null, 'clipboard-sanitized-write', 'file://', {})).toBe(true)
    expect(check?.(null, 'clipboard-sanitized-write', 'https://evil.example', {})).toBe(false)
    expect(check?.(null, 'notifications', 'file://', {})).toBe(false)
  })

  it('refuses all device access and cancels every device picker', () => {
    expect(handlers.get('device')?.({ deviceType: 'hid' })).toBe(false)

    for (const name of ['select-hid-device', 'select-usb-device']) {
      const event = { preventDefault: vi.fn() }
      const callback = vi.fn()
      handlers.get(name)?.(event, {}, callback)
      expect(event.preventDefault).toHaveBeenCalled()
      expect(callback).toHaveBeenCalledWith()
    }

    const event = { preventDefault: vi.fn() }
    const callback = vi.fn()
    handlers.get('select-serial-port')?.(event, [], {}, callback)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(callback).toHaveBeenCalledWith('')
  })
})

const isTrustedSender = createIsTrustedSender(createAppUrlMatcher(PROD, 'linux'))

type FakeFrame = { url: string; parent: FakeFrame | null }
const eventFrom = (senderFrame: FakeFrame | null) => ({ senderFrame }) as never

const topFrame = (url: string): FakeFrame => ({ url, parent: null })

describe('main/api/url createIsTrustedSender', () => {
  it('trusts the app page in the top frame', () => {
    expect(isTrustedSender(eventFrom(topFrame(`${PROD}#/wallet`)))).toBe(true)
  })

  it('rejects a remote page, another file, a sub frame, or no frame', () => {
    expect(isTrustedSender(eventFrom(topFrame('https://evil.example')))).toBe(false)
    expect(isTrustedSender(eventFrom(topFrame('file:///etc/passwd')))).toBe(false)
    expect(isTrustedSender(eventFrom({ url: PROD, parent: topFrame(PROD) }))).toBe(false)
    expect(isTrustedSender(eventFrom(null))).toBe(false)
  })

  it('rejects a disposed frame instead of throwing', () => {
    const disposed = {
      get senderFrame(): never {
        throw new Error('Render frame was disposed')
      }
    }
    expect(isTrustedSender(disposed as never)).toBe(false)
  })
})

describe('main/api/url createAppIpcMain', () => {
  const registered = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  const ipc = {
    handle: (channel: string, fn: (event: unknown, ...args: unknown[]) => unknown) => registered.set(channel, fn),
    on: (channel: string, fn: (event: unknown, ...args: unknown[]) => unknown) => registered.set(channel, fn)
  } as unknown as AppIpcMain

  beforeEach(() => registered.clear())

  it('runs a handler for the app and passes its arguments through', async () => {
    const handler = vi.fn(async (_event: unknown, a: number, b: number) => a + b)
    createAppIpcMain(isTrustedSender, ipc).handle('sum', handler)

    await expect(registered.get('sum')?.(eventFrom(topFrame(PROD)), 2, 3)).resolves.toBe(5)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('rejects an untrusted caller without running the handler', () => {
    const handler = vi.fn()
    createAppIpcMain(isTrustedSender, ipc).handle('keystore:save', handler)

    expect(() => registered.get('keystore:save')?.(eventFrom(topFrame('https://evil.example')), [])).toThrow(
      'IPC keystore:save rejected: untrusted sender'
    )
    expect(handler).not.toHaveBeenCalled()
  })

  it('ignores an untrusted fire-and-forget message', () => {
    const listener = vi.fn()
    createAppIpcMain(isTrustedSender, ipc).on('lang:update', listener)

    registered.get('lang:update')?.(eventFrom(topFrame('https://evil.example')), 'en')
    expect(listener).not.toHaveBeenCalled()

    registered.get('lang:update')?.(eventFrom(topFrame(PROD)), 'en')
    expect(listener).toHaveBeenCalledWith(expect.anything(), 'en')
  })
})

describe('main/api/url openExternal', () => {
  beforeEach(() => {
    shellMock.openExternal.mockReset().mockResolvedValue(undefined)
  })

  it('hands the OS the parsed URL, not the raw text that was checked', async () => {
    // The WHATWG parser reads `\\` as `/`, so the host it checks is github.com. Another
    // parser (the OS URL handler, a browser) could read the raw text differently.
    await openExternal('https://github.com\\@evil.example/')
    expect(shellMock.openExternal).toHaveBeenCalledWith('https://github.com/@evil.example/')
  })

  it('strips characters the parser drops (tabs, newlines, surrounding spaces)', async () => {
    await openExternal(' https://git\thub.com/asgardex\n')
    expect(shellMock.openExternal).toHaveBeenCalledWith('https://github.com/asgardex')
  })

  it('opens the exact runebond.com hosts', async () => {
    await openExternal('https://runebond.com/docs/runebond-finder-fee-vault/')
    await openExternal('https://www.runebond.com')
    await openExternal('https://app.runebond.com/nodes')
    expect(shellMock.openExternal).toHaveBeenCalledTimes(3)
  })

  // RUNEBond node profile links: `<node address>.runebond.com` (services/runebond/runebond.ts)
  const NODE = 'thor10czf2s89h79fsjmqqck85cdqeq536hw5ngz4lt'

  it('opens RUNEBond node profile pages on the node-address subdomain', async () => {
    await openExternal(`https://${NODE}.runebond.com`)
    await openExternal(`https://s${NODE}.runebond.com/`)
    await openExternal(`https://t${NODE}.runebond.com/`)
    expect(shellMock.openExternal).toHaveBeenCalledTimes(3)
    expect(shellMock.openExternal).toHaveBeenNthCalledWith(1, `https://${NODE}.runebond.com/`)
  })

  it('does not open other runebond.com subdomains', async () => {
    const blocked = [
      'https://evil.runebond.com/',
      `https://x.${NODE}.runebond.com/`, // nested label
      `https://${NODE}x.runebond.com/`, // too long
      `https://${NODE.slice(0, -1)}.runebond.com/`, // too short
      `https://${NODE.slice(0, -1)}b.runebond.com/`, // 'b' is not in the bech32 charset
      `https://maya${NODE.slice(4)}.runebond.com/`, // not a THORChain node
      `https://${NODE}.runebond.com.evil.example/`
    ]
    for (const url of blocked) await expect(openExternal(url)).rejects.toMatch(/blocked/)
    expect(shellMock.openExternal).not.toHaveBeenCalled()
  })

  it('blocks non-https, credentials and ports', async () => {
    await expect(openExternal('http://github.com/')).rejects.toMatch(/blocked/)
    await expect(openExternal('https://user:pw@github.com/')).rejects.toMatch(/blocked/)
    await expect(openExternal('https://github.com:8443/')).rejects.toMatch(/blocked/)
    expect(shellMock.openExternal).not.toHaveBeenCalled()
  })
})
