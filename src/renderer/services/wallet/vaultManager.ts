/**
 * Vault Manager Service
 *
 * Manages Vultisig MPC vault lifecycle:
 * - SDK initialization and vault listing
 * - Vault selection, creation, deletion
 * - Password lock/unlock
 * - State management for Vultisig mode
 *
 * All SDK calls go through window.apiMpc (IPC to main process).
 *
 * NOTE: Transaction signing is NOT handled here.
 * Sign transactions via unified wallet flow (Phase 5B-C):
 *   prepareTx() → signBytes() → broadcastTx()
 */

import * as O from 'fp-ts/Option'
import { timer } from 'rxjs'

import { LastOpenedWallet } from '../../../shared/api/types'
import { WalletType } from '../../../shared/wallet/types'
import { probeVultisigVaultImport, replaceVultisigVaultImport } from '../../helpers/importVultisigVault'
import { createScopedLogger } from '../../helpers/logger'
import { observableState } from '../../helpers/stateHelper'

const logger = createScopedLogger('Vultisig')
import { getStorageState } from '../storage/common'
import { VaultManager, VultisigPhase, VultisigState, VultisigVaultInfo, CreateFastVaultParams } from './types'

/** Callback type for saving the last opened wallet to persistent storage */
type SaveWalletCallback = (wallet: LastOpenedWallet | undefined) => void

const INITIAL_VULTISIG_STATE: VultisigState = {
  mode: 'standalone-vultisig',
  phase: VultisigPhase.VaultSelection,
  availableVaults: [],
  activeVault: null,
  addresses: {}
}

export const createVaultManager = (onSaveWallet: SaveWalletCallback): VaultManager => {
  const {
    get$: vultisigState$,
    get: vultisigState,
    set: setVultisigState
  } = observableState<VultisigState>(INITIAL_VULTISIG_STATE)

  /**
   * Enter standalone Vultisig mode
   * If already in 'active' phase with a vault, preserves the current state
   * If a saved vault ID exists in storage, tries to restore it
   */
  const enterStandaloneMode = async () => {
    const currentState = vultisigState()

    // If we're already active with a vault, don't reset
    if (currentState.phase === VultisigPhase.Active && currentState.activeVault) {
      logger.info('Already in active state, preserving vault')
      return
    }

    setVultisigState({
      ...currentState,
      phase: VultisigPhase.VaultSelection
    })

    // Initialize SDK (idempotent — promise-lock in main process)
    // and load vaults if not already loaded
    try {
      await window.apiMpc.init()
      if (currentState.availableVaults.length === 0) {
        await loadVaults()
      }

      // Try to restore saved vault
      const storageState = getStorageState()
      const savedVaultId =
        O.isSome(storageState) && storageState.value.lastOpenedWallet?.type === WalletType.Vultisig
          ? storageState.value.lastOpenedWallet.vaultId
          : undefined
      if (savedVaultId) {
        const vaults = vultisigState().availableVaults
        const savedVault = vaults.find((v) => v.id === savedVaultId)
        if (savedVault) {
          logger.info('Restoring saved vault:', savedVault.name)
          await selectVault(savedVaultId)
        } else {
          logger.info('Saved vault not found, clearing storage')
          onSaveWallet(undefined)
        }
      }
    } catch (error) {
      logger.error('Failed to initialize:', error)
      setVultisigState((prev) => ({
        ...prev,
        error: String(error)
      }))
    }
  }

  /**
   * Exit standalone Vultisig mode
   * Clears the saved vault ID from storage but preserves vault list
   */
  const exitStandaloneMode = () => {
    onSaveWallet(undefined)
    const currentState = vultisigState()
    // Preserve availableVaults so they're still visible in dropdown
    // Just reset the active state
    setVultisigState({
      ...INITIAL_VULTISIG_STATE,
      availableVaults: currentState.availableVaults
    })
  }

  /**
   * Load available vaults from SDK
   */
  const loadVaults = async () => {
    try {
      const vaults = await window.apiMpc.listVaults()
      const vaultInfos: VultisigVaultInfo[] = vaults.map((v) => ({
        id: v.id,
        name: v.name,
        type: v.type,
        isEncrypted: v.isEncrypted,
        chains: v.chains
      }))
      setVultisigState((prev) => ({ ...prev, availableVaults: vaultInfos, error: undefined }))
    } catch (error) {
      logger.error('Failed to load vaults:', error)
      setVultisigState((prev) => ({ ...prev, error: String(error) }))
    }
  }

  /**
   * Select a vault
   * If requireUnlock is true (default), sets phase to 'vault-locked' for password entry
   * If requireUnlock is false (newly created vaults), sets phase to 'active' directly
   * Vault ID is saved to persistent storage only after successful activation
   */
  const selectVault = async (vaultId: string, requireUnlock = true) => {
    logger.info('selectVault called:', vaultId, 'requireUnlock:', requireUnlock)
    const currentState = vultisigState()
    logger.info('currentState.phase:', currentState.phase, 'availableVaults:', currentState.availableVaults.length)
    const vault = currentState.availableVaults.find((v) => v.id === vaultId)

    if (!vault) {
      logger.warn('Vault not found:', vaultId)
      setVultisigState((prev) => ({
        ...prev,
        error: 'Vault not found'
      }))
      return
    }

    try {
      // Require password unlock (unless this is a newly created/verified vault or unencrypted vault)
      if (requireUnlock && vault.isEncrypted) {
        // Vault is encrypted and needs password - set to locked state
        logger.info('Setting vault to locked state:', vault.name)
        setVultisigState((prev) => ({
          ...prev,
          phase: VultisigPhase.VaultLocked,
          activeVault: vault,
          addresses: {},
          error: undefined
        }))
        logger.info('Vault selected, waiting for password:', vault.name)
        return
      }

      // No unlock required (newly created vault) - get addresses and activate
      const addresses = await window.apiMpc.getAddresses(vaultId)

      setVultisigState((prev) => ({
        ...prev,
        phase: VultisigPhase.Active,
        activeVault: vault,
        addresses,
        error: undefined
      }))

      // Save active vault ID to storage only after successful activation
      onSaveWallet({ type: WalletType.Vultisig, vaultId })
      logger.info('Vault activated directly:', vault.name)
    } catch (error) {
      logger.error('Failed to select vault:', error)
      onSaveWallet(undefined)
      setVultisigState((prev) => ({
        ...prev,
        error: String(error)
      }))
    }
  }

  /**
   * Create a new fast vault
   */
  const createFastVault = async (params: CreateFastVaultParams): Promise<string> => {
    setVultisigState((prev) => ({
      ...prev,
      phase: VultisigPhase.VaultCreation,
      activeVault: null,
      addresses: {},
      error: undefined
    }))

    // Subscribe to progress events - use functional update to avoid race conditions
    const unsubscribe = window.apiMpc.onCreationProgress((data) => {
      setVultisigState((currentState) => ({
        ...currentState,
        creationProgress: data.message || data.step
      }))
    })

    try {
      const result = await window.apiMpc.createFastVault(params)
      unsubscribe()

      setVultisigState((prev) => ({
        ...prev,
        phase: VultisigPhase.Verification,
        pendingVaultId: result.vaultId,
        creationProgress: undefined
      }))

      return result.vaultId
    } catch (error) {
      unsubscribe()
      logger.error('Failed to create vault:', error)
      setVultisigState((prev) => ({
        ...prev,
        phase: VultisigPhase.VaultSelection,
        error: String(error),
        creationProgress: undefined
      }))
      throw error
    }
  }

  /**
   * Verify vault with email code
   * Newly verified vaults are activated directly (user just entered password)
   */
  const verifyVault = async (vaultId: string, code: string) => {
    try {
      const vault = await window.apiMpc.verifyVault(vaultId, code)

      // Reload vaults and select the new one (skip unlock since user just created it)
      await loadVaults()
      await selectVault(vault.id, false) // requireUnlock = false for new vaults
    } catch (error) {
      logger.error('Failed to verify vault:', error)
      setVultisigState((prev) => ({
        ...prev,
        error: String(error)
      }))
      throw error
    }
  }

  /**
   * Delete a vault
   * Called from the unified wallet list — caller handles navigation
   */
  const deleteVault = async (vaultId: string) => {
    try {
      await window.apiMpc.deleteVault(vaultId)

      const wasActive = vultisigState().activeVault?.id === vaultId

      if (wasActive) {
        // Exit vultisig mode — unified wallet picker handles what's next
        exitStandaloneMode()
      }

      // Refresh vault list
      await loadVaults()
    } catch (error) {
      logger.error('Failed to delete vault:', error)
      setVultisigState((prev) => ({
        ...prev,
        error: String(error)
      }))
    }
  }

  /**
   * Rename a vault
   * Updates the name in the SDK and refreshes the vault list
   */
  const renameVault = async (vaultId: string, newName: string) => {
    try {
      await window.apiMpc.renameVault(vaultId, newName)
      await loadVaults() // Refresh vault list

      // If renaming the active vault, update activeVault name in the refreshed state
      setVultisigState((prev) => {
        if (prev.activeVault?.id === vaultId) {
          return { ...prev, activeVault: { ...prev.activeVault, name: newName } }
        }
        return prev
      })

      logger.info('Vault renamed:', vaultId, '->', newName)
    } catch (error) {
      logger.error('Failed to rename vault:', error)
      setVultisigState((prev) => ({
        ...prev,
        error: String(error)
      }))
      throw error
    }
  }

  /**
   * Export a vault as a .vult file
   * Triggers a "Save As" dialog in the main process
   */
  const findVault = (vaultId: string) => {
    const state = vultisigState()
    return (
      state.availableVaults.find((vault) => vault.id === vaultId) ??
      (state.activeVault?.id === vaultId ? state.activeVault : undefined)
    )
  }

  /**
   * A fast vault is created with a password, and that password is what
   * VultiServer checks at signing time. An encrypted secure vault has one too.
   * The backup file must be encrypted with that same password.
   */
  const exportRequiresPassword = (vaultId: string): boolean => {
    const vault = findVault(vaultId)
    if (!vault) return true
    return vault.type === 'fast' || vault.isEncrypted
  }

  /**
   * Export a vault to .vult file via Save As dialog.
   * Fast vaults and encrypted vaults require the vault password. It is checked
   * against the stored file when that file is encrypted, then used to encrypt
   * the backup. An unencrypted secure vault may still export with no password.
   */
  const exportVault = async (vaultId: string, password?: string) => {
    try {
      const pwd = password && password.length > 0 ? password : undefined
      if (exportRequiresPassword(vaultId) && !pwd) {
        throw new Error('Enter the vault password')
      }

      const vault = findVault(vaultId)
      // SDK 6.1.0 unlock() does not check the password while keyshares are
      // already loaded. Clear them first so a wrong password is rejected and
      // the correct one is cached for the export that follows.
      if (pwd && vault?.isEncrypted) {
        await window.apiMpc.lockVault(vaultId)
        await window.apiMpc.unlockVault(vaultId, pwd)
      }

      await window.apiMpc.exportVault(vaultId, pwd)
      logger.info('Vault exported:', vaultId, 'encrypted:', !!pwd)
    } catch (error) {
      logger.error('Failed to export vault:', error)
      throw error
    }
  }

  const openVaultFile = () => window.apiMpc.openVaultFile()

  const importVault = async (content: string, password?: string) => {
    try {
      return await probeVultisigVaultImport(content, password)
    } catch (error) {
      logger.error('Failed to import vault:', error)
      throw error
    }
  }

  const importVaultReplace = async (content: string, password?: string) => {
    try {
      return await replaceVultisigVaultImport(content, password)
    } catch (error) {
      logger.error('Failed to replace imported vault:', error)
      throw error
    }
  }

  /**
   * Fill the SDK password cache for a vault that is already stored.
   * Used when import cannot compare an encrypted local share yet.
   * Unlike unlockVault(), this does not select the vault or change phase.
   */
  const unlockStoredVault = async (vaultId: string, password: string) => {
    await window.apiMpc.unlockVault(vaultId, password)
  }

  /**
   * Reload the vault list and select a vault that was just imported, with no
   * further password prompt. True only when that vault is the active one.
   * Wallet-mode switching stays on appWalletService.
   */
  const activateImportedVault = async (vaultId: string): Promise<boolean> => {
    await loadVaults()
    await selectVault(vaultId, false)
    const state = vultisigState()
    return state.phase === VultisigPhase.Active && state.activeVault?.id === vaultId
  }

  /**
   * Reset to vault selection phase
   */
  const resetToVaultSelection = () => {
    setVultisigState((prev) => ({
      ...prev,
      phase: VultisigPhase.VaultSelection,
      activeVault: null,
      addresses: {},
      pendingVaultId: undefined,
      creationProgress: undefined,
      error: undefined
    }))
  }

  /**
   * Set active vault directly (used after secure vault creation)
   * This allows setting vault data without going through the normal selectVault flow
   * Saves the vault ID to persistent storage for restoration
   */
  const setActiveVault = (vault: VultisigVaultInfo, addresses: Record<string, string>) => {
    setVultisigState((prev) => ({
      ...prev,
      phase: VultisigPhase.Active,
      activeVault: vault,
      addresses,
      error: undefined
    }))

    // Save active vault ID to storage for restoration on app restart
    onSaveWallet({ type: WalletType.Vultisig, vaultId: vault.id })
  }

  /**
   * Initialize SDK and load vaults eagerly (for dropdown display)
   * This is called on service creation so vaults are available immediately
   */
  const initializeAndLoadVaults = async () => {
    // apiMpc exists only in Electron. The startup timer can also fire after a
    // test environment has removed `window`, and a bare read rejects the run.
    try {
      if (typeof window === 'undefined' || !window.apiMpc) {
        logger.debug('apiMpc not available, skipping eager initialization')
        return
      }
      logger.info('Initializing SDK and loading vaults eagerly...')
      await window.apiMpc.init()
      await loadVaults()
      logger.info('Vaults loaded:', vultisigState().availableVaults.length)
    } catch (error) {
      logger.error('Failed to initialize eagerly:', error)
    }
  }

  /**
   * Lock the active vault
   * Clears addresses and sets phase to 'vault-locked' to show unlock screen
   * User can then unlock the same vault or select another wallet
   */
  const lockVault = async () => {
    const currentState = vultisigState()
    if (!currentState.activeVault) {
      logger.warn('No active vault to lock')
      return
    }

    const vaultId = currentState.activeVault.id
    const vaultName = currentState.activeVault.name
    const isEncrypted = currentState.activeVault.isEncrypted

    // Always transition to VaultLocked phase, keeping activeVault set so the
    // HeaderLock dropdown stays visible and the user lands on UnlockView
    // (which has create / import / select options — matches keystore lock UX).
    // For unencrypted vaults, re-selecting the same vault from UnlockView
    // immediately re-activates it (no password needed); for encrypted vaults
    // a password prompt appears.
    setVultisigState((prev) => ({ ...prev, phase: VultisigPhase.VaultLocked, addresses: {} }))
    logger.info('Vault locked:', vaultName, 'encrypted:', isEncrypted)

    // Inform SDK to clear cached password (no-op for unencrypted vaults — SDK's
    // VaultBase.lock() early-returns when isVaultEncrypted() is false)
    try {
      await window.apiMpc.lockVault(vaultId)
    } catch (error) {
      logger.error('Failed to lock vault in SDK:', error)
    }
  }

  /**
   * Unlock the active vault with password
   * Sets phase to 'active' and fetches addresses
   * For unencrypted vaults, password is ignored and vault is activated directly
   */
  const unlockVault = async (password?: string) => {
    const currentState = vultisigState()
    logger.info('unlockVault called, currentPhase:', currentState.phase)
    if (!currentState.activeVault) {
      logger.info('unlockVault: No active vault to unlock')
      throw new Error('No active vault to unlock')
    }

    const vaultId = currentState.activeVault.id
    const vaultName = currentState.activeVault.name
    const isEncrypted = currentState.activeVault.isEncrypted
    logger.info('unlockVault: Attempting to unlock vault:', vaultName, 'id:', vaultId, 'isEncrypted:', isEncrypted)

    try {
      // Only call SDK unlock for encrypted vaults
      if (isEncrypted) {
        logger.info('unlockVault: Calling apiMpc.unlockVault...')
        await window.apiMpc.unlockVault(vaultId, password!)
        logger.info('unlockVault: apiMpc.unlockVault succeeded')
      } else {
        logger.info('unlockVault: Vault is not encrypted, skipping password check')
      }

      // Get addresses now that vault is unlocked
      logger.info('unlockVault: Fetching addresses via apiMpc.getAddresses...')
      const addresses = await window.apiMpc.getAddresses(vaultId)
      logger.info('unlockVault: Addresses received:', {
        chainCount: Object.keys(addresses).length,
        chains: Object.keys(addresses),
        addressCount: Object.keys(addresses).length
      })

      logger.info('unlockVault: Updating state to phase: active')
      setVultisigState((prev) => ({ ...prev, phase: VultisigPhase.Active, addresses, error: undefined }))

      // Save active vault ID to storage only after successful unlock and activation
      onSaveWallet({ type: WalletType.Vultisig, vaultId })
      logger.info('unlockVault: State updated, vault unlocked:', vaultName)
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error)
      logger.error('unlockVault: Failed to unlock vault:', errorMsg)
      setVultisigState((prev) => ({
        ...prev,
        error: errorMsg
      }))
      throw error
    }
  }

  /**
   * Validate vault password without modifying VaultManager state.
   *
   * Used by send confirmation modal to verify the password before triggering a tx.
   * Unlike {@link unlockVault}, this does NOT update phase, addresses, or error state.
   *
   * SDK 6.1.0 `unlock()` writes the password into the cache and then returns
   * immediately when keyshares are already in memory, so a wrong password would
   * be treated as valid. `lockVault` clears those shares first, which forces the
   * following `unlockVault` to decrypt the vault file. A wrong password throws
   * and leaves the cache empty. A correct one refreshes the password-cache TTL,
   * which the signing ceremony needs.
   */
  const validatePassword = async (password: string): Promise<boolean> => {
    const currentState = vultisigState()
    if (!currentState.activeVault) return false

    // If vault is not encrypted, password validation always passes
    if (!currentState.activeVault.isEncrypted) return true

    if (!password) return false

    const vaultId = currentState.activeVault.id
    try {
      await window.apiMpc.lockVault(vaultId)
      await window.apiMpc.unlockVault(vaultId, password)
      return true
    } catch {
      return false
    }
  }

  /**
   * Check if the active vault is locked
   */
  const isVaultLocked = (): boolean => {
    const currentState = vultisigState()
    return currentState.phase === VultisigPhase.VaultLocked
  }

  // Eagerly load vaults on service creation (for dropdown)
  // Use RxJS timer to not block keystore initialization
  timer(100).subscribe(() => {
    initializeAndLoadVaults()
  })

  return {
    vultisigState$,
    vultisigState,
    enterStandaloneMode,
    exitStandaloneMode,
    loadVaults,
    selectVault,
    createFastVault,
    verifyVault,
    deleteVault,
    renameVault,
    exportVault,
    openVaultFile,
    importVault,
    importVaultReplace,
    unlockStoredVault,
    activateImportedVault,
    resetToVaultSelection,
    setActiveVault,
    lockVault,
    unlockVault,
    validatePassword,
    isVaultLocked
  }
}
