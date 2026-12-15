import { beforeEach, describe, expect, it, vi } from 'vitest'

import { VultisigVaultInfo } from './types'
import { createVaultManager } from './vaultManager'

const fastVault: VultisigVaultInfo = {
  id: 'fast-1',
  name: 'Fast',
  type: 'fast',
  isEncrypted: true,
  chains: ['Bitcoin']
}

describe('createVaultManager', () => {
  it('does not reject when the eager timer fires after window is gone', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
    const rejections: unknown[] = []
    const onRejection = (reason: unknown) => {
      rejections.push(reason)
    }
    process.on('unhandledRejection', onRejection)

    try {
      Reflect.deleteProperty(globalThis, 'window')
      expect(typeof window).toBe('undefined')

      createVaultManager(() => undefined)
      await new Promise((resolve) => setTimeout(resolve, 200))

      expect(rejections).toEqual([])
    } finally {
      process.off('unhandledRejection', onRejection)
      if (descriptor) Object.defineProperty(globalThis, 'window', descriptor)
    }
  })
})

describe('validatePassword', () => {
  const lockVault = vi.fn()
  const unlockVault = vi.fn()

  beforeEach(() => {
    lockVault.mockReset()
    unlockVault.mockReset()
    lockVault.mockResolvedValue(undefined)
    unlockVault.mockResolvedValue(undefined)
    Object.defineProperty(window, 'apiMpc', {
      configurable: true,
      value: {
        init: vi.fn().mockResolvedValue(undefined),
        listVaults: vi.fn().mockResolvedValue([]),
        lockVault,
        unlockVault
      }
    })
  })

  const activeFastVault = () => {
    const manager = createVaultManager(() => undefined)
    manager.setActiveVault(fastVault, { Bitcoin: 'bc1q' })
    return manager
  }

  it('rejects an empty password without touching the SDK', async () => {
    const manager = activeFastVault()

    await expect(manager.validatePassword('')).resolves.toBe(false)

    expect(lockVault).not.toHaveBeenCalled()
    expect(unlockVault).not.toHaveBeenCalled()
  })

  it('checks an active fast vault password by decrypting the vault file', async () => {
    const manager = activeFastVault()

    await expect(manager.validatePassword('correct')).resolves.toBe(true)

    expect(lockVault).toHaveBeenCalledWith('fast-1')
    expect(unlockVault).toHaveBeenCalledWith('fast-1', 'correct')
    expect(lockVault.mock.invocationCallOrder[0]).toBeLessThan(unlockVault.mock.invocationCallOrder[0])
  })

  it('rejects a wrong password for an active fast vault', async () => {
    unlockVault.mockRejectedValue(new Error('Incorrect password'))
    const manager = activeFastVault()

    await expect(manager.validatePassword('nope')).resolves.toBe(false)

    expect(lockVault).toHaveBeenCalledWith('fast-1')
    expect(unlockVault).toHaveBeenCalledWith('fast-1', 'nope')
  })

  it('accepts an unencrypted vault without a password check', async () => {
    const manager = createVaultManager(() => undefined)
    manager.setActiveVault({ ...fastVault, isEncrypted: false }, {})

    await expect(manager.validatePassword('anything')).resolves.toBe(true)

    expect(lockVault).not.toHaveBeenCalled()
    expect(unlockVault).not.toHaveBeenCalled()
  })
})

describe('exportVault', () => {
  const lockVault = vi.fn()
  const unlockVault = vi.fn()
  const exportVault = vi.fn()

  beforeEach(() => {
    lockVault.mockReset()
    unlockVault.mockReset()
    exportVault.mockReset()
    lockVault.mockResolvedValue(undefined)
    unlockVault.mockResolvedValue(undefined)
    exportVault.mockResolvedValue({ saved: true })
    Object.defineProperty(window, 'apiMpc', {
      configurable: true,
      value: {
        init: vi.fn().mockResolvedValue(undefined),
        listVaults: vi.fn().mockResolvedValue([]),
        lockVault,
        unlockVault,
        exportVault
      }
    })
  })

  const managerWith = (vault: VultisigVaultInfo) => {
    const manager = createVaultManager(() => undefined)
    manager.setActiveVault(vault, {})
    return manager
  }

  it('rejects a blank password for a fast vault before opening the save dialog', async () => {
    const manager = managerWith(fastVault)

    await expect(manager.exportVault(fastVault.id, '')).rejects.toThrow('Enter the vault password')

    expect(lockVault).not.toHaveBeenCalled()
    expect(exportVault).not.toHaveBeenCalled()
  })

  it('checks the fast-vault password, then encrypts the backup with it', async () => {
    const manager = managerWith(fastVault)

    await manager.exportVault(fastVault.id, 'creation-password')

    expect(unlockVault).toHaveBeenCalledWith(fastVault.id, 'creation-password')
    expect(exportVault).toHaveBeenCalledWith(fastVault.id, 'creation-password')
    expect(unlockVault.mock.invocationCallOrder[0]).toBeLessThan(exportVault.mock.invocationCallOrder[0])
  })

  it('does not write a backup when the fast-vault password is wrong', async () => {
    unlockVault.mockRejectedValue(new Error('Incorrect password'))
    const manager = managerWith(fastVault)

    await expect(manager.exportVault(fastVault.id, 'nope')).rejects.toThrow('Incorrect password')

    expect(exportVault).not.toHaveBeenCalled()
  })

  it('still encrypts a fast vault whose local file was saved without a password', async () => {
    const manager = managerWith({ ...fastVault, isEncrypted: false })

    await manager.exportVault(fastVault.id, 'creation-password')

    expect(unlockVault).not.toHaveBeenCalled()
    expect(exportVault).toHaveBeenCalledWith(fastVault.id, 'creation-password')
  })

  it('allows an unencrypted secure vault to export with no password', async () => {
    const secure: VultisigVaultInfo = { ...fastVault, id: 'secure-1', type: 'secure', isEncrypted: false }
    const manager = managerWith(secure)

    await manager.exportVault(secure.id, '')

    expect(unlockVault).not.toHaveBeenCalled()
    expect(exportVault).toHaveBeenCalledWith(secure.id, undefined)
  })
})
