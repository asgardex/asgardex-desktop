/**
 * Every IPC handler must go through appIpcMain (createAppIpcMain in src/main/api/url.ts),
 * which checks the sender. eslint.config.mjs enforces that for src/main; this test runs
 * the real config against each way of reaching Electron's raw IPC, so a gap in the rule
 * fails here instead of slipping through review.
 */
import path from 'node:path'

import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '..', '..')
const eslint = new ESLint({ cwd: ROOT })

const guardMessages = async (code: string, file = 'src/main/api/someHandler.ts'): Promise<string[]> => {
  const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, file) })
  return result.messages
    .filter((m) => m.ruleId === 'no-restricted-imports' || m.ruleId === 'no-restricted-syntax')
    .map((m) => m.message)
}

const BYPASSES: Record<string, string> = {
  'named import': `import { ipcMain } from 'electron'\nipcMain.handle('x', () => 1)\n`,
  'renamed import': `import { ipcMain as m } from 'electron'\nm.handle('x', () => 1)\n`,
  'default import': `import electron from 'electron'\nelectron.ipcMain.handle('x', () => 1)\n`,
  'namespace import': `import * as electron from 'electron'\nelectron.ipcMain.handle('x', () => 1)\n`,
  'computed member': `import electron from 'electron'\nelectron['ipcMain'].handle('x', () => 1)\n`,
  'require member': `const m = require('electron').ipcMain\nm.handle('x', () => 1)\n`,
  'require destructure': `const { ipcMain } = require('electron')\nipcMain.handle('x', () => 1)\n`,
  'dynamic import': `export const f = async () => (await import('electron')).ipcMain.handle('x', () => 1)\n`,
  'dynamic import destructure': `export const f = async () => {\n  const { ipcMain } = await import('electron')\n  return ipcMain\n}\n`,
  'webContents.ipc.handle': `import type { WebContents } from 'electron'\nexport const f = (c: WebContents) => c.ipc.handle('x', () => 1)\n`,
  'webContents.ipc.on': `import type { WebContents } from 'electron'\nexport const f = (c: WebContents) => c.ipc.on('x', () => 1)\n`,
  'frame.ipc.handleOnce': `import type { WebFrameMain } from 'electron'\nexport const f = (fr: WebFrameMain) => fr.ipc.handleOnce('x', () => 1)\n`
}

describe('main/ipc guard (eslint.config.mjs)', () => {
  it.each(Object.entries(BYPASSES))('rejects raw IPC via %s', async (_name, code) => {
    expect(await guardMessages(code)).not.toHaveLength(0)
  })

  it('allows the normal electron imports the main process uses', async () => {
    const code = `import { BrowserWindow, app, shell } from 'electron'\nexport const x = [BrowserWindow, app, shell]\n`
    expect(await guardMessages(code)).toEqual([])
  })

  it('allows the guarded module itself (src/main/api/url.ts)', async () => {
    const code = `import { ipcMain } from 'electron'\nexport const x = ipcMain\n`
    expect(await guardMessages(code, 'src/main/api/url.ts')).toEqual([])
  })

  it('leaves the preload ipcRenderer bridge alone', async () => {
    const code = `import { ipcRenderer } from 'electron'\nexport const f = () => ipcRenderer.on('x', () => 1)\n`
    expect(await guardMessages(code, 'src/main/preload.ts')).toEqual([])
  })
}, 60_000)
