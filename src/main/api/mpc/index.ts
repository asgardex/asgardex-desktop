/**
 * MPC (Vultisig) IPC Handlers
 *
 * Registers IPC handlers for MPC wallet operations.
 * All SDK calls happen in the main process.
 */

import * as path from 'path'

import type { Chain, SignBytesOptions, Signature, SigningPayload, VaultBase } from '@vultisig/sdk'
import { BrowserWindow, dialog, type IpcMain, type IpcMainInvokeEvent } from 'electron'
import log from 'electron-log'
import * as fs from 'fs-extra'

import {
  ASGARDEX_TO_SDK_CHAIN,
  BalanceResult,
  CreateFastVaultParams,
  CreateSecureVaultParams,
  MpcIPCMessages,
  SendTransactionParams,
  SerializedVault,
  SignBytesParams,
  VaultImportOptions
} from '../../../shared/api/mpcTypes'
import {
  buildDeleteConsent,
  buildSendConsent,
  buildSignBytesConsent,
  isMpcConsentApproved,
  MPC_CONSENT_BUTTONS,
  MPC_CONSENT_CANCEL_INDEX,
  MpcConsentDenied,
  type MpcConsentCopy
} from './consent'
import { disposeSDK, getSDK, initializeSDK, isSDKInitialized, takeLastPasswordRequiredVaultId } from './sdk'

/**
 * Safely send IPC message — guards against destroyed renderer windows
 */
function safeSend(event: IpcMainInvokeEvent, channel: string, ...args: unknown[]): void {
  if (!event.sender.isDestroyed()) {
    event.sender.send(channel, ...args)
  }
}

/**
 * Runtime input validation helpers
 */
function assertString(value: unknown, name: string): asserts value is string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${name} must be a non-empty string`)
  }
}

function assertBigIntString(value: unknown, name: string): asserts value is string {
  assertString(value, name)
  try {
    BigInt(value as string)
  } catch {
    throw new Error(`${name} must be a valid BigInt string`)
  }
}

/**
 * Wrap SDK errors into plain Error objects for safe IPC serialization
 */
/** Extract a human-readable message from any error (no stack traces) */
function errorMsg(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function wrapSDKError(error: unknown): Error {
  if (error instanceof Error) {
    // Create a plain Error with just the message — no stack traces across IPC
    const wrapped = new Error(error.message)
    wrapped.name = error.name
    return wrapped
  }
  return new Error(String(error))
}

/**
 * OS confirm bound to the copy built from the values this handler will use.
 * Cancel, Escape, and a missing window refuse the action. Default button is Cancel.
 */
async function requireMpcConsent(
  event: IpcMainInvokeEvent,
  copy: MpcConsentCopy,
  deniedMessage?: string
): Promise<void> {
  const parent = BrowserWindow.fromWebContents(event.sender)
  if (!parent || parent.isDestroyed()) {
    log.warn('[MPC IPC] Consent dialog has no live window; refusing')
    throw new MpcConsentDenied(deniedMessage)
  }

  log.info(`[MPC IPC] Waiting for OS consent: ${copy.title}`)
  const { response } = await dialog.showMessageBox(parent, {
    type: 'warning',
    title: copy.title,
    message: copy.message,
    detail: copy.detail,
    buttons: [...MPC_CONSENT_BUTTONS],
    defaultId: MPC_CONSENT_CANCEL_INDEX,
    cancelId: MPC_CONSENT_CANCEL_INDEX,
    noLink: true,
    normalizeAccessKeys: false
  })

  if (!isMpcConsentApproved(response)) {
    log.info(`[MPC IPC] OS consent denied: ${copy.title}`)
    throw new MpcConsentDenied(deniedMessage)
  }
  log.info(`[MPC IPC] OS consent approved: ${copy.title}`)
}

// SecureVault extends VaultBase with QR/device callbacks for signBytes and sign.
// VaultBase declares { signal?: AbortSignal } but SecureVault adds callbacks.
type SecureSigningOptions = {
  signal?: AbortSignal
  onQRCodeReady?: (qrPayload: string) => void
  onDeviceJoined?: (deviceId: string, totalJoined: number, required: number) => void
  onProgress?: (step: { step: string; message: string; progress: number }) => void
}

/**
 * Serialize a vault object for IPC transfer
 */
function serializeVault(vault: VaultBase): SerializedVault {
  return {
    id: vault.id,
    name: vault.name,
    type: vault.type,
    chains: vault.chains || [],
    threshold: vault.threshold || 2,
    signerCount: vault.signers?.length ?? 0,
    isEncrypted: vault.isEncrypted ?? false
  }
}

/**
 * Register all MPC IPC handlers
 */
export function registerMpcIpcHandlers(ipcMain: IpcMain): void {
  log.info('[MPC IPC] Registering handlers...')

  // ============================================
  // SDK Lifecycle
  // ============================================

  ipcMain.handle(MpcIPCMessages.MPC_INIT, async () => {
    try {
      const sdk = await initializeSDK()
      return { initialized: sdk.initialized }
    } catch (error) {
      log.error('[MPC IPC] Init failed:', error instanceof Error ? error.message : String(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_DISPOSE, async () => {
    try {
      // Cancel all active signing sessions before disposing SDK
      for (const [vaultId, controller] of signingControllers) {
        log.info(`[MPC IPC] Aborting signing for vault ${vaultId} during dispose`)
        controller.abort()
      }
      signingControllers.clear()
      disposeSDK()
    } catch (error) {
      log.error('[MPC IPC] Dispose failed:', errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_CANCEL_KEYGEN, async () => {
    try {
      // Note: SDK doesn't support abort signals yet, so we dispose the SDK
      // which will clean up resources. User will need to reinitialize to retry.
      log.info('[MPC IPC] Cancelling keygen operation (via dispose)')
      disposeSDK()
    } catch (error) {
      log.error('[MPC IPC] Cancel keygen failed:', errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  // ============================================
  // Vault Management
  // ============================================

  ipcMain.handle(MpcIPCMessages.MPC_LIST_VAULTS, async () => {
    try {
      const sdk = getSDK()
      const vaults = await sdk.listVaults()
      return vaults.map(serializeVault)
    } catch (error) {
      log.error('[MPC IPC] Failed to list vaults:', errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_CREATE_FAST_VAULT, async (_event, params: CreateFastVaultParams) => {
    try {
      const sdk = getSDK()
      log.info(`[MPC IPC] Creating fast vault: ${params.name}`)

      const vaultId = await sdk.createFastVault({
        name: params.name,
        email: params.email,
        password: params.password,
        onProgress: (step) => {
          // SDK may pass a string or an object {step, message, progress}
          const normalized =
            typeof step === 'object' && step !== null
              ? {
                  step: step.step || step.message || '',
                  message: step.message,
                  progress: step.progress
                }
              : { step: String(step) }
          log.debug(`[MPC IPC] Vault creation progress: ${normalized.step}`)
          safeSend(_event, MpcIPCMessages.MPC_CREATION_PROGRESS, normalized)
        }
      })

      log.info(`[MPC IPC] Fast vault created, awaiting verification: ${vaultId}`)
      return { vaultId }
    } catch (error) {
      log.error('[MPC IPC] Failed to create fast vault:', errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_CREATE_SECURE_VAULT, async (_event, params: CreateSecureVaultParams) => {
    try {
      const sdk = getSDK()
      const { name, password, devices = 2, threshold = 2 } = params
      log.info(`[MPC IPC] Creating secure vault: ${name} (${threshold}-of-${devices})`)

      const { vault } = await sdk.createSecureVault({
        name,
        password: password || '',
        devices,
        threshold,

        onQRCodeReady: (qrPayload: string) => {
          log.info(`[MPC IPC] QR code ready for secure vault`)
          safeSend(_event, MpcIPCMessages.MPC_SECURE_VAULT_QR_READY, qrPayload)
        },

        onDeviceJoined: (deviceId: string, totalJoined: number, required: number) => {
          log.info(`[MPC IPC] Device joined: ${deviceId} (${totalJoined}/${required})`)
          safeSend(_event, MpcIPCMessages.MPC_DEVICE_JOINED, { deviceId, totalJoined, required })
        },

        onProgress: (step: { step: string; message: string; progress: number }) => {
          log.debug(`[MPC IPC] Secure vault progress: ${step.step} - ${step.message} (${step.progress}%)`)
          safeSend(_event, MpcIPCMessages.MPC_CREATION_PROGRESS, {
            step: step.step,
            message: step.message,
            progress: step.progress
          })
        }
      })

      log.info(`[MPC IPC] Secure vault created: ${vault.name} (${vault.id})`)
      return serializeVault(vault)
    } catch (error) {
      log.error('[MPC IPC] Failed to create secure vault:', errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_VERIFY_VAULT, async (_event, vaultId: string, code: string) => {
    try {
      assertString(vaultId, 'vaultId')
      assertString(code, 'code')
      const sdk = getSDK()
      log.info(`[MPC IPC] Verifying vault: ${vaultId}`)

      const vault = await sdk.verifyVault(vaultId, code)
      log.info(`[MPC IPC] Vault verified: ${vault.name}`)

      return serializeVault(vault)
    } catch (error) {
      log.error('[MPC IPC] Failed to verify vault:', errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_DELETE_VAULT, async (_event, vaultId: string) => {
    try {
      assertString(vaultId, 'vaultId')
      const sdk = getSDK()
      const vault = await sdk.getVaultById(vaultId)
      if (!vault) throw new Error(`Vault not found: ${vaultId}`)

      await requireMpcConsent(
        _event,
        buildDeleteConsent({ vaultName: vault.name, vaultId: vault.id, vaultType: vault.type }),
        'Delete cancelled'
      )

      log.info(`[MPC IPC] Deleting vault: ${vaultId}`)
      await sdk.deleteVault(vault)
      log.info(`[MPC IPC] Vault deleted: ${vaultId}`)
    } catch (error) {
      if (error instanceof MpcConsentDenied) {
        log.info('[MPC IPC] Vault delete denied', { vaultId })
        throw error
      }
      log.error(`[MPC IPC] Failed to delete vault:`, errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_RENAME_VAULT, async (_event, vaultId: string, newName: string) => {
    try {
      assertString(vaultId, 'vaultId')
      assertString(newName, 'newName')
      // Sanitize input: trim, enforce max length, reject control characters
      const sanitized = newName
        .trim()
        .slice(0, 50)
        // eslint-disable-next-line no-control-regex
        .replace(/[\x00-\x1f\x7f]/g, '')
      if (!sanitized) throw new Error('Vault name cannot be empty')

      const sdk = getSDK()
      const vault = await sdk.getVaultById(vaultId)
      if (!vault) throw new Error(`Vault not found: ${vaultId}`)

      log.info(`[MPC IPC] Renaming vault ${vaultId} to: ${sanitized}`)
      await vault.rename(sanitized)
      log.info(`[MPC IPC] Vault renamed successfully: ${sanitized}`)
    } catch (error) {
      log.error('[MPC IPC] Failed to rename vault:', errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_GET_ADDRESSES, async (_event, vaultId: string) => {
    try {
      assertString(vaultId, 'vaultId')
      const sdk = getSDK()
      const vault = await sdk.getVaultById(vaultId)
      if (!vault) throw new Error(`Vault not found: ${vaultId}`)

      // Ensure all Asgardex-supported chains are enabled on the vault
      // vault.chains only contains what was added at creation — SDK supports 36 chains
      const desiredChains = Object.values(ASGARDEX_TO_SDK_CHAIN) as Chain[]
      const vaultChainsBefore = vault.chains || []
      const missingChains = desiredChains.filter((c) => !vaultChainsBefore.includes(c))

      if (missingChains.length > 0) {
        log.info(
          `[MPC IPC] Adding ${missingChains.length} missing chains to vault "${vault.name}": ${JSON.stringify(missingChains)}`
        )
        await vault.setChains([...vaultChainsBefore, ...missingChains])
      }

      log.info(`[MPC IPC] Vault "${vault.name}" chains: ${JSON.stringify(vault.chains || [])}`)

      // Derive addresses for all Asgardex-supported chains
      const addresses: Record<string, string> = {}

      for (const sdkChain of desiredChains) {
        try {
          const address = await vault.address(sdkChain)
          if (address) {
            addresses[sdkChain] = address
          }
        } catch (error) {
          log.warn(`[MPC IPC] Failed to get address for chain ${sdkChain}:`, errorMsg(error))
          // Continue with other chains
        }
      }

      log.info(`[MPC IPC] Derived addresses for ${Object.keys(addresses).length}/${desiredChains.length} chains`)
      return addresses
    } catch (error) {
      log.error('[MPC IPC] Failed to get addresses:', errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_GET_BALANCES, async (_event, vaultId: string) => {
    try {
      const sdk = getSDK()
      const vault = await sdk.getVaultById(vaultId)
      if (!vault) throw new Error(`Vault not found: ${vaultId}`)

      // Use batch method instead of manual loop
      const sdkBalances = await vault.balances()
      const balances: Record<string, BalanceResult> = {}

      for (const [chain, balance] of Object.entries(sdkBalances)) {
        balances[chain] = {
          amount: balance.amount.toString(),
          decimals: balance.decimals,
          symbol: balance.symbol,
          value: balance.value
        }
      }

      return balances
    } catch (error) {
      log.warn(`[MPC IPC] Failed to get balances:`, errorMsg(error))
      return {}
    }
  })

  // ============================================
  // Vault Import/Export
  // ============================================

  ipcMain.handle(
    MpcIPCMessages.MPC_IMPORT_VAULT,
    async (_event, vultContent: string, password?: string, options?: VaultImportOptions) => {
      takeLastPasswordRequiredVaultId()
      try {
        const sdk = getSDK()
        log.info(`[MPC IPC] Importing vault from .vult file`)

        const vault = await sdk.importVault(vultContent, password, options)
        log.info(`[MPC IPC] Vault imported: ${vault.name} (${vault.id})`)
        return { ok: true as const, vault: serializeVault(vault) }
      } catch (error) {
        const code = (error as { code?: string }).code
        if (code === 'DUPLICATE_VAULT') {
          return { ok: false as const, code: 'DUPLICATE_VAULT' as const }
        }
        if (code === 'EXISTING_VAULT_PASSWORD_REQUIRED') {
          const vaultId = takeLastPasswordRequiredVaultId()
          return vaultId
            ? { ok: false as const, code: 'EXISTING_VAULT_PASSWORD_REQUIRED' as const, vaultId }
            : { ok: false as const, code: 'EXISTING_VAULT_PASSWORD_REQUIRED' as const }
        }
        if (code === 'INVALID_PASSWORD') {
          log.info('[MPC IPC] Import rejected: invalid password')
          return { ok: false as const, code: 'INVALID_PASSWORD' as const }
        }
        log.error(`[MPC IPC] Failed to import vault:`, errorMsg(error))
        const wrapped = wrapSDKError(error)
        if (typeof code === 'string' && code) wrapped.name = code
        throw wrapped
      }
    }
  )

  ipcMain.handle(MpcIPCMessages.MPC_EXPORT_VAULT, async (_event, vaultId: string, password?: string) => {
    try {
      const sdk = getSDK()
      const vault = await sdk.getVaultById(vaultId)
      if (!vault) throw new Error(`Vault not found: ${vaultId}`)

      log.info(`[MPC IPC] Exporting vault: ${vaultId}`)

      const result = await vault.export(password)
      log.info(`[MPC IPC] Vault exported: ${vault.name} (${result.filename})`)

      // Show save dialog
      const saveResult = await dialog.showSaveDialog({
        title: 'Export Vultisig Vault',
        defaultPath: result.filename,
        filters: [
          { name: 'Vultisig Vault', extensions: ['vult'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      })

      if (saveResult.canceled || !saveResult.filePath) {
        log.info('[MPC IPC] Export cancelled by user')
        return { saved: false }
      }

      // Write to file (path from Electron save dialog is safe)
      await fs.writeFile(saveResult.filePath, result.data, 'utf-8') // trunk-ignore(eslint/security/detect-non-literal-fs-filename)
      log.info(`[MPC IPC] Vault saved to: ${saveResult.filePath}`)

      return { saved: true, filePath: saveResult.filePath }
    } catch (error) {
      log.error(`[MPC IPC] Failed to export vault:`, errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_OPEN_VAULT_FILE, async () => {
    log.info('[MPC IPC] Opening vault file dialog')

    try {
      const result = await dialog.showOpenDialog({
        title: 'Import Vultisig Vault',
        filters: [
          { name: 'Vultisig Vault', extensions: ['vult'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile']
      })

      if (result.canceled || result.filePaths.length === 0) {
        log.info('[MPC IPC] File dialog canceled')
        return null
      }

      const filePath = result.filePaths[0]
      const filename = path.basename(filePath)
      const content = await fs.readFile(filePath, 'utf-8') // trunk-ignore(eslint/security/detect-non-literal-fs-filename)
      const sdk = getSDK()
      const isEncrypted = sdk.isVaultEncrypted(content)

      log.info(`[MPC IPC] Vault file selected: ${filename}, encrypted: ${isEncrypted}`)
      return { content, filename, isEncrypted }
    } catch (error) {
      log.error('[MPC IPC] Failed to open vault file:', errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  // ============================================
  // Vault Lock/Unlock
  // ============================================

  ipcMain.handle(MpcIPCMessages.MPC_LOCK_VAULT, async (_event, vaultId: string) => {
    try {
      assertString(vaultId, 'vaultId')
      const sdk = getSDK()
      const vault = await sdk.getVaultById(vaultId)
      if (!vault) throw new Error(`Vault not found: ${vaultId}`)

      log.info(`[MPC IPC] Locking vault: ${vaultId}`)
      vault.lock() // Synchronous in SDK v0.3.0
      log.info(`[MPC IPC] Vault locked: ${vaultId}`)
    } catch (error) {
      log.error(`[MPC IPC] Failed to lock vault:`, errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  ipcMain.handle(MpcIPCMessages.MPC_UNLOCK_VAULT, async (_event, vaultId: string, password: string) => {
    try {
      assertString(vaultId, 'vaultId')
      assertString(password, 'password')
      const sdk = getSDK()
      const vault = await sdk.getVaultById(vaultId)
      if (!vault) throw new Error(`Vault not found: ${vaultId}`)

      log.info(`[MPC IPC] Unlocking vault: ${vaultId}`)
      await vault.unlock(password)
      log.info(`[MPC IPC] Vault unlocked successfully: ${vaultId}`)
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      log.error(`[MPC IPC] Failed to unlock vault: ${vaultId}`, msg)
      throw new Error(msg.includes('authenticate') ? 'Incorrect password' : msg)
    }
  })

  // Whether the vault can currently sign without a fresh password prompt, i.e.
  // its password is still cached and not expired. `getUnlockTimeRemaining()`
  // tracks exactly the password-cache TTL, so `> 0` means a signing request
  // won't hit an `onPasswordRequired` cache miss. Fails safe to `false` (prompt).
  ipcMain.handle(MpcIPCMessages.MPC_IS_VAULT_UNLOCKED, async (_event, vaultId: string) => {
    try {
      assertString(vaultId, 'vaultId')
      if (!isSDKInitialized()) return false
      const sdk = getSDK()
      const vault = await sdk.getVaultById(vaultId)
      if (!vault) return false
      const remaining = vault.getUnlockTimeRemaining()
      return typeof remaining === 'number' && remaining > 0
    } catch (error) {
      log.warn(`[MPC IPC] isVaultUnlocked check failed for ${vaultId}:`, errorMsg(error))
      return false
    }
  })

  // ============================================
  // Transaction Signing
  // ============================================

  // Track active signing sessions for cancellation
  const signingControllers = new Map<string, AbortController>()

  ipcMain.handle(MpcIPCMessages.MPC_SIGN_BYTES, async (_event, params: SignBytesParams) => {
    let heartbeat: ReturnType<typeof setInterval> | undefined
    let controller: AbortController | undefined
    const { vaultId, chain, data } = params

    try {
      const sdk = getSDK()
      assertString(vaultId, 'vaultId')
      assertString(chain, 'chain')
      assertString(data, 'data')

      const vault = await sdk.getVaultById(vaultId)
      if (!vault) throw new Error(`Vault not found: ${vaultId}`)

      // Convert Asgardex chain ID to SDK chain
      const sdkChain = ASGARDEX_TO_SDK_CHAIN[chain] as Chain | undefined
      if (!sdkChain) throw new Error(`Unsupported chain: ${chain}`)

      await requireMpcConsent(
        _event,
        buildSignBytesConsent({
          vaultName: vault.name,
          vaultId: vault.id,
          vaultType: vault.type,
          chain,
          sdkChain,
          data
        })
      )

      // Check if this is a secure vault that needs QR coordination
      const isSecureVault = vault.type === 'secure'

      log.info(`[MPC IPC] Signing bytes for chain ${chain} (SDK: ${sdkChain})`, {
        vaultId,
        vaultType: vault.type,
        isSecureVault,
        threshold: vault.threshold,
        signerCount: vault.signers?.length ?? 0,
        dataLength: data?.length
      })

      if (signingControllers.has(vaultId)) {
        throw new Error(`Signing already in progress for vault ${vaultId}`)
      }

      controller = new AbortController()
      signingControllers.set(vaultId, controller)

      // Heartbeat timer to log during long MPC ceremony
      let heartbeatCount = 0
      heartbeat = setInterval(() => {
        heartbeatCount++
        log.info(`[MPC IPC] Signing in progress... (${heartbeatCount * 10}s elapsed)`, {
          chain,
          vaultType: vault.type,
          aborted: controller!.signal.aborted
        })
      }, 10000)

      // First argument: data and chain only
      const signBytesOptions: SignBytesOptions = {
        data, // Hex string - SDK accepts with or without 0x
        chain: sdkChain
      }

      // Second argument: signal and callbacks
      // SDK expects callbacks in the SECOND parameter, not the first.
      // For SecureVault: { signal, onQRCodeReady, onDeviceJoined, onProgress }
      // For FastVault:   { signal, onProgress }
      const signingOptions: SecureSigningOptions = {
        signal: controller.signal,
        onProgress: (step) => {
          log.info(`[MPC IPC] Sign progress: ${step.step} - ${step.message} (${step.progress}%)`)
          safeSend(_event, MpcIPCMessages.MPC_SIGN_PROGRESS, step)
        }
      }

      // Add callbacks for secure vault signing (QR coordination)
      if (isSecureVault) {
        signingOptions.onQRCodeReady = (qrPayload: string) => {
          log.info(`[MPC IPC] Sign QR code ready (payload length: ${qrPayload?.length})`)
          safeSend(_event, MpcIPCMessages.MPC_SIGN_QR_READY, qrPayload)
        }

        signingOptions.onDeviceJoined = (deviceId: string, totalJoined: number, required: number) => {
          log.info(`[MPC IPC] Sign device joined: ${deviceId} (${totalJoined}/${required})`)
          safeSend(_event, MpcIPCMessages.MPC_SIGN_DEVICE_JOINED, { deviceId, totalJoined, required })
          if (totalJoined >= required) {
            log.info(`[MPC IPC] All devices joined (${totalJoined}/${required}), MPC ceremony starting...`)
          }
        }
      }

      log.info(`[MPC IPC] Calling vault.signBytes()`, {
        chain: sdkChain,
        isSecureVault,
        hasQRCallback: !!signingOptions.onQRCodeReady,
        hasDeviceCallback: !!signingOptions.onDeviceJoined,
        hasProgressCallback: !!signingOptions.onProgress
      })

      // SecureVault.signBytes() accepts extended options (onQRCodeReady, onDeviceJoined)
      // but VaultBase.signBytes() only declares { signal?: AbortSignal }
      const signature = await vault.signBytes(signBytesOptions, signingOptions as Parameters<VaultBase['signBytes']>[1])

      log.info(`[MPC IPC] Signing complete`, {
        chain,
        signatureLength: signature.signature.length,
        recovery: signature.recovery
      })
      return {
        signature: signature.signature,
        recovery: signature.recovery
      }
    } catch (error: unknown) {
      if (error instanceof MpcConsentDenied) {
        log.info('[MPC IPC] Byte signing denied', { chain, vaultId })
        throw error
      }
      const isAbortError = error instanceof Error && error.name === 'AbortError'
      if (isAbortError || controller?.signal.aborted) {
        log.warn(`[MPC IPC] Signing cancelled by user`, { chain })
        throw new Error('Signing cancelled')
      }
      log.error(`[MPC IPC] Signing failed:`, errorMsg(error))
      throw wrapSDKError(error)
    } finally {
      if (heartbeat) clearInterval(heartbeat)
      if (vaultId && controller && signingControllers.get(vaultId) === controller) {
        signingControllers.delete(vaultId)
      }
    }
  })

  // ============================================
  // Native SDK Transaction Pipeline
  // ============================================

  ipcMain.handle(MpcIPCMessages.MPC_SEND_TX, async (_event, params: SendTransactionParams) => {
    let heartbeat: ReturnType<typeof setInterval> | undefined
    let controller: AbortController | undefined
    const { vaultId, chain, receiver, amount, memo, decimals, ticker, id, approve, isDeposit } = params

    try {
      const sdk = getSDK()
      assertString(vaultId, 'vaultId')
      assertString(chain, 'chain')
      // For native deposits (MsgDeposit on THOR/MAYA), receiver is empty — sender is used as signer
      if (!isDeposit) {
        assertString(receiver, 'receiver')
      }
      assertBigIntString(amount, 'amount')
      if (memo !== undefined && typeof memo !== 'string') throw new Error('memo must be a string')
      if (id !== undefined && typeof id !== 'string') throw new Error('id must be a string')
      if (typeof ticker !== 'string') throw new Error('ticker must be a string')
      if (typeof decimals !== 'number') throw new Error('decimals must be a number')
      if (approve !== undefined) {
        assertString(approve.spender, 'approve.spender')
        assertBigIntString(approve.amount, 'approve.amount')
      }

      const vault = await sdk.getVaultById(vaultId)
      if (!vault) throw new Error(`Vault not found: ${vaultId}`)

      const sdkChain = ASGARDEX_TO_SDK_CHAIN[chain] as Chain | undefined
      if (!sdkChain) throw new Error(`Unsupported chain: ${chain}`)

      const isSecureVault = vault.type === 'secure'

      log.info(`[MPC IPC] sendTransaction starting`, {
        chain,
        sdkChain,
        vaultType: vault.type,
        isSecureVault,
        receiver: isDeposit ? '(deposit - MsgDeposit)' : receiver,
        amount,
        decimals,
        ticker,
        memo: memo || '(none)',
        isDeposit: !!isDeposit
      })

      // Build the exact values prepareSendTx will receive, then confirm those
      // before taking the signing lock or calling the SDK.
      const senderAddress: string = await vault.address(sdkChain)
      log.info(`[MPC IPC] Step 1: sender address`, { chain, senderAddress })

      const coin = {
        chain: sdkChain,
        address: senderAddress,
        decimals,
        ticker,
        ...(id ? { id } : {})
      }

      // ERC20 approve: ABI-encode calldata and put in memo as native coin contract call.
      // Workaround #5: hand-built calldata in memo. The SDK now exposes a typed
      // `prepareContractCallTx` alternative — candidate for follow-up cleanup.
      const isApprove = !!approve
      let txMemo = memo
      if (isApprove) {
        const selector = '095ea7b3'
        const paddedSpender = approve.spender.replace('0x', '').toLowerCase().padStart(64, '0')
        const amountHex = BigInt(approve.amount).toString(16).padStart(64, '0')
        txMemo = `0x${selector}${paddedSpender}${amountHex}`
        delete coin.id // Must be native for EVM resolver to use memo as tx data
        log.info(`[MPC IPC] Workaround #5 fired: hand-built ERC20 approve calldata in memo`, {
          chain,
          spender: approve.spender,
          calldataLength: txMemo.length
        })
      }

      // Zero-amount native contract calls (ERC20 approve, ERC20 pool tx via depositWithExpiry)
      // are rejected by the SDK's amount validation (amount <= 0 for native/fee coins).
      // Workaround #2: pass amount=1 to survive validation, then override toAmount="0" after.
      // The SDK now exposes a typed `prepareContractCallTx` alternative — candidate for
      // follow-up cleanup.
      let txAmount = BigInt(amount)
      const isZeroAmountContractCall = txAmount === 0n && !coin.id && txMemo?.startsWith('0x')
      if (isZeroAmountContractCall) {
        txAmount = 1n
        log.info(`[MPC IPC] Workaround #2 fired: zero-amount contract call — amount=1 to pass validation`, {
          chain,
          isApprove
        })
      }

      // For deposits, use sender address as receiver (SDK validation requires a valid address,
      // but MsgDeposit ignores receiver — the signer is used instead)
      const txReceiver = isDeposit ? senderAddress : receiver
      const prepareAmount = txAmount.toString()
      const signedToAmount = isZeroAmountContractCall ? '0' : prepareAmount

      await requireMpcConsent(
        _event,
        buildSendConsent({
          vaultName: vault.name,
          vaultId: vault.id,
          vaultType: vault.type,
          chain,
          sdkChain,
          senderAddress,
          signedReceiver: txReceiver,
          suppliedReceiver: receiver,
          isDeposit: !!isDeposit,
          prepareAmount,
          signedToAmount,
          decimals,
          ticker,
          signedAssetId: coin.id,
          memo: txMemo,
          approve: approve ? { spender: approve.spender, amount: approve.amount } : undefined
        })
      )

      if (signingControllers.has(vaultId)) {
        throw new Error(`Signing already in progress for vault ${vaultId}`)
      }

      controller = new AbortController()
      signingControllers.set(vaultId, controller)

      // Heartbeat timer for long MPC ceremonies
      let heartbeatCount = 0
      heartbeat = setInterval(() => {
        heartbeatCount++
        log.info(`[MPC IPC] sendTransaction in progress... (${heartbeatCount * 10}s elapsed)`, { chain })
      }, 10000)

      log.info(`[MPC IPC] Step 2: prepareSendTx`, {
        coin,
        receiver: txReceiver,
        amount: String(txAmount),
        memo: txMemo ? `${txMemo.slice(0, 20)}...` : '(none)',
        isDeposit: !!isDeposit
      })
      const keysignPayload = await vault.prepareSendTx({
        coin,
        receiver: txReceiver,
        amount: txAmount,
        memo: txMemo
      })
      log.info(`[MPC IPC] Step 2: prepareSendTx complete`)

      // Native DEX deposits (MsgDeposit) — only THOR and MAYA support this.
      // Workaround #1: narrow via the protobuf discriminator so TS sees the
      // THOR/MAYA-specific shape with isDeposit, not the union.
      if (isDeposit && (chain === 'THOR' || chain === 'MAYA')) {
        const bs = keysignPayload.blockchainSpecific
        if (bs.case === 'thorchainSpecific' || bs.case === 'mayaSpecific') {
          bs.value.isDeposit = true
          log.info(`[MPC IPC] Workaround #1 fired: patched ${chain} blockchainSpecific with isDeposit=true`)
        } else {
          log.warn(
            `[MPC IPC] Workaround #1 SKIPPED: ${chain} blockchainSpecific.case=${bs.case} (expected thorchainSpecific|mayaSpecific) — MsgDeposit will fail`
          )
        }
      }

      // Restore toAmount to 0 — the 1 wei was only to pass refineKeysignAmount.
      if (isZeroAmountContractCall) {
        keysignPayload.toAmount = '0'
        log.info(`[MPC IPC] Overrode toAmount to "0" (zero-amount contract call)`)
      }

      // Step 4: Extract message hashes
      log.info(`[MPC IPC] Step 3: extractMessageHashes`)
      const messageHashes: string[] = await vault.extractMessageHashes(keysignPayload)
      log.info(`[MPC IPC] Step 3: extractMessageHashes complete`, {
        hashCount: messageHashes.length
      })

      // Step 5: Sign with full transaction context
      const signingPayload: SigningPayload = {
        transaction: keysignPayload,
        chain: sdkChain,
        messageHashes
      }

      const signOptions: SecureSigningOptions = {
        signal: controller.signal
      }

      // Add callbacks for SecureVault (same events as signBytes)
      if (isSecureVault) {
        signOptions.onQRCodeReady = (qrPayload: string) => {
          log.info(`[MPC IPC] sendTx QR code ready (payload length: ${qrPayload?.length})`)
          safeSend(_event, MpcIPCMessages.MPC_SIGN_QR_READY, qrPayload)
        }

        signOptions.onDeviceJoined = (deviceId: string, totalJoined: number, required: number) => {
          log.info(`[MPC IPC] sendTx device joined: ${deviceId} (${totalJoined}/${required})`)
          safeSend(_event, MpcIPCMessages.MPC_SIGN_DEVICE_JOINED, { deviceId, totalJoined, required })
          if (totalJoined >= required) {
            log.info(`[MPC IPC] All devices joined, MPC ceremony starting...`)
          }
        }
      }

      log.info(`[MPC IPC] Step 4: sign (full payload)`, {
        isSecureVault,
        hashCount: messageHashes.length
      })
      // SecureVault.sign() accepts extended options (onQRCodeReady, onDeviceJoined)
      // but VaultBase.sign() only declares { signal?: AbortSignal }
      const signature: Signature = await vault.sign(signingPayload, signOptions as Parameters<VaultBase['sign']>[1])
      log.info(`[MPC IPC] Step 4: sign complete`, {
        signatureLength: signature?.signature?.length,
        format: signature?.format,
        recovery: signature?.recovery
      })

      // Step 6: Broadcast via SDK
      log.info(`[MPC IPC] Step 5: broadcastTx`)
      let txHash: string
      try {
        txHash = await vault.broadcastTx({
          chain: sdkChain,
          keysignPayload,
          signature
        })
      } catch (broadcastError: unknown) {
        // Some chains (e.g. Solana) may report "already been processed" if the SDK
        // submitted the tx internally before the explicit broadcast call.
        // The tx succeeded — treat this as success with a placeholder hash.
        // Workaround #7: defensive catch. The warn log lets us audit how often it
        // still fires so it can be removed once SDK broadcast handling stabilises.
        const broadcastMsg = errorMsg(broadcastError)
        if (broadcastMsg.includes('already been processed') || broadcastMsg.includes('AlreadyProcessed')) {
          log.warn(`[MPC IPC] Workaround #7 fired: legacy already-processed broadcast catch`, {
            chain
          })
          txHash = 'broadcast-duplicate-tx-already-processed'
        } else {
          throw broadcastError
        }
      }
      log.info(`[MPC IPC] Step 5: broadcastTx complete`, { txHash })

      return { txHash }
    } catch (error: unknown) {
      if (error instanceof MpcConsentDenied) {
        log.info('[MPC IPC] sendTransaction denied', { chain, vaultId })
        throw error
      }
      const isAbortError = error instanceof Error && error.name === 'AbortError'
      if (isAbortError || controller?.signal.aborted) {
        log.warn(`[MPC IPC] sendTransaction cancelled by user`, { chain })
        throw new Error('Signing cancelled')
      }
      log.error(`[MPC IPC] sendTransaction failed:`, errorMsg(error))
      throw wrapSDKError(error)
    } finally {
      if (heartbeat) clearInterval(heartbeat)
      if (vaultId && controller && signingControllers.get(vaultId) === controller) {
        signingControllers.delete(vaultId)
      }
    }
  })

  // Cancel an active signing session
  ipcMain.handle(MpcIPCMessages.MPC_CANCEL_SIGNING, async (_event, vaultId: string) => {
    try {
      const controller = signingControllers.get(vaultId)
      if (controller) {
        log.info(`[MPC IPC] Cancelling signing for vault: ${vaultId}`)
        controller.abort()
        signingControllers.delete(vaultId)
        return { cancelled: true }
      }
      log.warn(`[MPC IPC] No active signing session for vault: ${vaultId}`)
      return { cancelled: false }
    } catch (error) {
      log.error(`[MPC IPC] Failed to cancel signing:`, errorMsg(error))
      throw wrapSDKError(error)
    }
  })

  log.info('[MPC IPC] Handlers registered')
}

/**
 * Check if SDK is ready
 */
export { isSDKInitialized }
