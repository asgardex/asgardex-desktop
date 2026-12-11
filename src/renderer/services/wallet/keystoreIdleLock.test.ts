import { describe, expect, it, vi } from 'vitest'

import { createIdlePrivateController, readIdlePrivateEnabled, writeIdlePrivateEnabled } from './keystoreIdleLock'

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

describe('idlePrivate', () => {
  it('is on unless the stored value is false', () => {
    localStorage.removeItem('asgdx-keystore-idle-lock')
    expect(readIdlePrivateEnabled()).toBe(true)

    writeIdlePrivateEnabled(false)
    expect(readIdlePrivateEnabled()).toBe(false)

    writeIdlePrivateEnabled(true)
    expect(readIdlePrivateEnabled()).toBe(true)
  })

  it('hides after the idle timeout and restarts the timer on activity', () => {
    const hide = vi.fn()
    const clock = fakeClock()
    const controller = createIdlePrivateController(hide, 1000, clock.schedule, clock.cancel)

    clock.advance(999)
    expect(hide).not.toHaveBeenCalled()

    controller.notifyActivity()
    clock.advance(999)
    expect(hide).not.toHaveBeenCalled()

    clock.advance(1)
    expect(hide).toHaveBeenCalledOnce()

    clock.advance(1000)
    expect(hide).toHaveBeenCalledOnce()

    controller.notifyActivity()
    clock.advance(1000)
    expect(hide).toHaveBeenCalledTimes(2)
  })

  it('does not hide after it is stopped', () => {
    const hide = vi.fn()
    const clock = fakeClock()
    const controller = createIdlePrivateController(hide, 1000, clock.schedule, clock.cancel)

    controller.stop()
    controller.notifyActivity()
    clock.advance(1000)
    expect(hide).not.toHaveBeenCalled()
  })
})
