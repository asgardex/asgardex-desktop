import { describe, expect, it, vi } from 'vitest'

import { createIdleLockController, readKeystoreIdleLockEnabled, writeKeystoreIdleLockEnabled } from './keystoreIdleLock'

const fakeClock = () => {
  let queued: { fn: () => void; at: number } | undefined
  let now = 0
  const schedule = (fn: () => void, ms: number) => {
    queued = { fn, at: now + ms }
    return 1
  }
  const cancel = () => {
    queued = undefined
  }
  const advance = (ms: number) => {
    now += ms
    if (queued && queued.at <= now) {
      const fn = queued.fn
      queued = undefined
      fn()
    }
  }
  return { schedule, cancel, advance }
}

describe('keystoreIdleLock', () => {
  it('is on unless the stored value is false', () => {
    localStorage.removeItem('asgdx-keystore-idle-lock')
    expect(readKeystoreIdleLockEnabled()).toBe(true)

    writeKeystoreIdleLockEnabled(false)
    expect(readKeystoreIdleLockEnabled()).toBe(false)

    writeKeystoreIdleLockEnabled(true)
    expect(readKeystoreIdleLockEnabled()).toBe(true)
  })

  it('locks after the idle timeout and restarts the timer on activity', () => {
    const lock = vi.fn()
    const clock = fakeClock()
    const controller = createIdleLockController(lock, 1000, clock.schedule, clock.cancel)

    controller.notifyUnlocked(true)
    clock.advance(999)
    expect(lock).not.toHaveBeenCalled()

    controller.notifyActivity()
    clock.advance(999)
    expect(lock).not.toHaveBeenCalled()

    clock.advance(1)
    expect(lock).toHaveBeenCalledOnce()
  })

  it('does not lock while the keystore is locked', () => {
    const lock = vi.fn()
    const clock = fakeClock()
    const controller = createIdleLockController(lock, 1000, clock.schedule, clock.cancel)

    controller.notifyUnlocked(false)
    controller.notifyActivity()
    clock.advance(1000)
    expect(lock).not.toHaveBeenCalled()

    controller.notifyUnlocked(true)
    controller.notifyUnlocked(false)
    clock.advance(1000)
    expect(lock).not.toHaveBeenCalled()
  })
})
