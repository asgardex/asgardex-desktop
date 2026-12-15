import { describe, expect, it, vi } from 'vitest'

import {
  IDLE_PRIVATE_STORAGE_KEY,
  createIdlePrivateController,
  readIdlePrivateEnabled,
  writeIdlePrivateEnabled
} from './idlePrivate'

const fakeClock = () => {
  let queued: { fn: () => void; at: number } | undefined
  let now = 0
  // System sleep: wall-clock time passes but the pending timer does not fire.
  const sleep = (ms: number) => {
    now += ms
  }
  const getNow = () => now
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
  return { schedule, cancel, advance, sleep, getNow }
}

describe('idlePrivate', () => {
  it('is on unless the stored value is false', () => {
    localStorage.removeItem('asgdx-keystore-idle-lock')
    localStorage.removeItem('asgdx-idle-private')
    expect(IDLE_PRIVATE_STORAGE_KEY).toBe('asgdx-keystore-idle-lock')
    expect(readIdlePrivateEnabled()).toBe(true)

    writeIdlePrivateEnabled(false)
    expect(localStorage.getItem('asgdx-keystore-idle-lock')).toBe('false')
    expect(readIdlePrivateEnabled()).toBe(false)

    writeIdlePrivateEnabled(true)
    expect(readIdlePrivateEnabled()).toBe(true)
  })

  it('keeps an off choice saved under the renamed key when the original key is absent', () => {
    localStorage.removeItem('asgdx-keystore-idle-lock')
    localStorage.setItem('asgdx-idle-private', 'false')
    expect(readIdlePrivateEnabled()).toBe(false)

    localStorage.setItem('asgdx-keystore-idle-lock', 'true')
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

  it('hides on the first activity after a sleep longer than the timeout', () => {
    const hide = vi.fn()
    const clock = fakeClock()
    const controller = createIdlePrivateController(hide, 1000, clock.schedule, clock.cancel, clock.getNow)

    clock.sleep(5000)
    expect(hide).not.toHaveBeenCalled()

    controller.notifyActivity()
    expect(hide).toHaveBeenCalledOnce()

    controller.notifyActivity()
    expect(hide).toHaveBeenCalledOnce()
  })

  it('does not hide on activity after a sleep shorter than the timeout', () => {
    const hide = vi.fn()
    const clock = fakeClock()
    const controller = createIdlePrivateController(hide, 1000, clock.schedule, clock.cancel, clock.getNow)

    clock.sleep(999)
    controller.notifyActivity()
    expect(hide).not.toHaveBeenCalled()
  })
})
