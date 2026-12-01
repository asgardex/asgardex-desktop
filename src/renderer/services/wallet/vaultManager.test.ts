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

describe('deleteVault', () => {
  const deleteVault = vi.fn()

  beforeEach(() => {
    deleteVault.mockReset()
    Object.defineProperty(window, 'apiMpc', {
      configurable: true,
      value: {
        init: vi.fn().mockResolvedValue(undefined),
        listVaults: vi.fn().mockResolvedValue([]),
        deleteVault
      }
    })
  })

  it('leaves the vault in place when the OS confirm is cancelled', async () => {
    deleteVault.mockRejectedValue(new Error('Delete cancelled'))
    const manager = createVaultManager(() => undefined)
    manager.setActiveVault(fastVault, {})

    await manager.deleteVault(fastVault.id)

    expect(deleteVault).toHaveBeenCalledWith(fastVault.id)
    expect(manager.vultisigState().activeVault?.id).toBe(fastVault.id)
    expect(manager.vultisigState().error).toBeUndefined()
  })

  it('records a delete failure that is not a cancel', async () => {
    deleteVault.mockRejectedValue(new Error('disk failed'))
    const manager = createVaultManager(() => undefined)
    manager.setActiveVault(fastVault, {})

    await manager.deleteVault(fastVault.id)

    expect(manager.vultisigState().activeVault?.id).toBe(fastVault.id)
    expect(manager.vultisigState().error).toContain('disk failed')
  })
})
