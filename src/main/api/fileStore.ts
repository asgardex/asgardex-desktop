import type { IpcMain } from 'electron'
import * as fs from 'fs-extra'

import { StorageVersion, StoreFileName } from '../../shared/api/types'
import { getStoreFilesIPCMessages } from '../../shared/ipc/fileStore'
import { buildJsonFilePath } from '../utils/file'
import { STORAGE_DIR } from './const'

/**
 * Migration: replace retired NineRealms URLs with their replacements.
 * URLs don't map 1:1 by domain pattern, so we use an explicit lookup.
 */
const NINEREALMS_URL_MAP: Record<string, string> = {
  'https://midgard.ninerealms.com': 'https://gateway.liquify.com/chain/thorchain_midgard',
  'https://thornode.ninerealms.com': 'https://gateway.liquify.com/chain/thorchain_api',
  'https://rpc.ninerealms.com': 'https://gateway.liquify.com/chain/thorchain_rpc',
  'https://stagenet-midgard.ninerealms.com': '',
  'https://stagenet-thornode.ninerealms.com': '',
  'https://stagenet-rpc.ninerealms.com': '',
  'https://haskoin.ninerealms.com/btc': 'https://api.haskoin.com/btc',
  'https://haskoin.ninerealms.com/btctest': 'https://api.haskoin.com/btctest',
  'https://litecoin.ninerealms.com': '',
  // Public *.thorchain.network API hosts stopped resolving in July 2026.
  'https://midgard.thorchain.network': 'https://gateway.liquify.com/chain/thorchain_midgard',
  'https://thornode.thorchain.network': 'https://gateway.liquify.com/chain/thorchain_api',
  'https://rpc.thorchain.network': 'https://gateway.liquify.com/chain/thorchain_rpc'
}

export const migrateNineRealmsUrls = <T>(data: T): { data: T; changed: boolean } => {
  let json = JSON.stringify(data)
  if (!json.includes('ninerealms.com') && !json.includes('thorchain.network')) return { data, changed: false }
  for (const [oldUrl, newUrl] of Object.entries(NINEREALMS_URL_MAP)) {
    json = json.split(oldUrl).join(newUrl)
  }
  return { data: JSON.parse(json) as T, changed: true }
}

// If `fullFilePathname' does not exist, `fs.remove` silently does nothing.
// @see https://github.com/jprichardson/node-fs-extra/blob/master/docs/remove.md
const removeFile = async (fullFilePathname: string) => fs.remove(fullFilePathname)

const isFileExist = async (path: string) => fs.pathExists(path)

// full file path - it includes a version number, so we can ignore deprecated config files (if needed)
const getFilePath = (fileStoreName: StoreFileName, version: string) =>
  buildJsonFilePath(STORAGE_DIR, fileStoreName, version)

/**
 * Stores whose renderer must learn that an existing file could not be read.
 * Falling back to defaults here would let the next save replace the user's data.
 */
const STORES_REPORTING_READ_FAILURES: ReadonlySet<StoreFileName> = new Set<StoreFileName>(['assetFavourites'])

/**
 * @returns
 * 1. in case it's impossible to read from file will return Promise.resolve(defaultValue),
 *    or Promise.reject for stores listed in `STORES_REPORTING_READ_FAILURES`
 * 2. in case content was read returns Promise.resolve(fileContent)
 */
export const getFileContent = async <T extends StorageVersion>(name: StoreFileName, defaultValue: T): Promise<T> => {
  const path = getFilePath(name, defaultValue.version)
  // If file does not exist create a new one with defaultValue as content
  if (!(await isFileExist(path))) {
    await fs.writeJSON(path, { ...defaultValue })
    return defaultValue
  }

  try {
    // Try to read and parse appropriate JSON store-file
    const fileContent = await fs.readJSON(path)
    // Combine file content with provided default value
    const merged = { ...defaultValue, ...fileContent }
    // Migrate retired Nine Realms and *.thorchain.network URLs to Liquify
    const { data: migrated, changed } = migrateNineRealmsUrls(merged)
    if (changed) {
      await fs.writeJSON(path, migrated)
    }
    return migrated
  } catch (error) {
    if (STORES_REPORTING_READ_FAILURES.has(name)) throw error
    // Resolve with default value in case of any error
    return defaultValue
  }
}
const mergeIntoFile = async <T extends StorageVersion>(name: StoreFileName, data: Partial<T>, defaultValue: T) => {
  const path = getFilePath(name, defaultValue.version)
  const fileData = await getFileContent(name, defaultValue)
  // Combine Partial data with previously saved data
  const targetData: T = { ...fileData, ...data }
  return fs.writeJSON(path, targetData).then(() => targetData)
}

// Last pending save per store. Saves to the same store run one after another,
// so overlapping read-merge-write cycles cannot drop each other's changes.
const pendingSaves = new Map<StoreFileName, Promise<unknown>>()

/**
 * Saves combined store-file's content with partial provided data to the file.
 * Saves to the same store are serialised; a failed save does not block later ones.
 * Will return rejected Promise in case if fs.writeJSON was failed to write to the file
 *
 * @returns
 * 1. in case content was written: Promise.resolve(composedContent)
 * 2. in case there was any issue while writing: Promise.reject
 */
export const saveToFile = <T extends StorageVersion>(name: StoreFileName, data: Partial<T>, defaultValue: T) => {
  const previous = pendingSaves.get(name) ?? Promise.resolve()
  const save = previous.catch(() => undefined).then(() => mergeIntoFile(name, data, defaultValue))
  pendingSaves.set(name, save)
  return save
}

export const getFileStoreService = <T extends StorageVersion>(name: StoreFileName, defaultValue: T) => {
  const path = getFilePath(name, defaultValue.version)

  const ipcMessages = getStoreFilesIPCMessages(name)

  const registerIpcHandlersMain = (ipcMain: Pick<IpcMain, 'handle'>) => {
    ipcMain.handle(ipcMessages.SAVE_FILE, (_, data: T) => saveToFile(name, data, defaultValue))
    ipcMain.handle(ipcMessages.REMOVE_FILE, () => removeFile(path))
    ipcMain.handle(ipcMessages.GET_FILE, () => getFileContent(name, defaultValue))
    ipcMain.handle(ipcMessages.FILE_EXIST, () => isFileExist(path))
  }

  return {
    registerIpcHandlersMain
  }
}
