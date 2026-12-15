export const IDLE_PRIVATE_MINUTES = 10
export const IDLE_PRIVATE_MS = IDLE_PRIVATE_MINUTES * 60 * 1000
export const IDLE_PRIVATE_STORAGE_KEY = 'asgdx-keystore-idle-lock'
// #1335 wrote asgdx-idle-private. Read it only when the original key is absent.
const IDLE_PRIVATE_RENAMED_KEY = 'asgdx-idle-private'

export const readIdlePrivateEnabled = (): boolean => {
  try {
    const saved = localStorage.getItem(IDLE_PRIVATE_STORAGE_KEY) ?? localStorage.getItem(IDLE_PRIVATE_RENAMED_KEY)
    return saved !== 'false'
  } catch {
    return true
  }
}

export const writeIdlePrivateEnabled = (enabled: boolean): void => {
  localStorage.setItem(IDLE_PRIVATE_STORAGE_KEY, enabled ? 'true' : 'false')
}

export type IdlePrivateController = {
  notifyActivity: () => void
  stop: () => void
}

/**
 * Arms a single timer. Activity restarts it. When it fires, the callback runs once
 * until the next activity. `stop` clears the timer.
 * Timers pause while the system sleeps, so activity first checks the wall clock: if the
 * timeout passed while the timer was pending, the callback runs before the timer restarts.
 */
export const createIdlePrivateController = (
  onIdle: () => void,
  timeoutMs = IDLE_PRIVATE_MS,
  schedule: (fn: () => void, ms: number) => number = (fn, ms) => window.setTimeout(fn, ms) as unknown as number,
  cancel: (id: number) => void = (id) => window.clearTimeout(id),
  now: () => number = Date.now
): IdlePrivateController => {
  let timer: number | undefined
  let armedAt = 0
  let running = true

  const clear = () => {
    if (timer !== undefined) cancel(timer)
    timer = undefined
  }

  const arm = () => {
    clear()
    if (!running) return
    armedAt = now()
    timer = schedule(() => {
      timer = undefined
      if (running) onIdle()
    }, timeoutMs)
  }

  arm()

  return {
    notifyActivity: () => {
      if (!running) return
      if (timer !== undefined && now() - armedAt >= timeoutMs) onIdle()
      arm()
    },
    stop: () => {
      running = false
      clear()
    }
  }
}
