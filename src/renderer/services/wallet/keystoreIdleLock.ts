export const IDLE_PRIVATE_MINUTES = 10
export const IDLE_PRIVATE_MS = IDLE_PRIVATE_MINUTES * 60 * 1000
/** Kept so a choice saved by the earlier idle-lock switch still applies. */
export const IDLE_PRIVATE_STORAGE_KEY = 'asgdx-keystore-idle-lock'

export const readIdlePrivateEnabled = (): boolean => {
  try {
    return localStorage.getItem(IDLE_PRIVATE_STORAGE_KEY) !== 'false'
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
 */
export const createIdlePrivateController = (
  onIdle: () => void,
  timeoutMs = IDLE_PRIVATE_MS,
  schedule: (fn: () => void, ms: number) => number = (fn, ms) => window.setTimeout(fn, ms) as unknown as number,
  cancel: (id: number) => void = (id) => window.clearTimeout(id)
): IdlePrivateController => {
  let timer: number | undefined
  let running = true

  const clear = () => {
    if (timer !== undefined) cancel(timer)
    timer = undefined
  }

  const arm = () => {
    clear()
    if (!running) return
    timer = schedule(() => {
      timer = undefined
      if (running) onIdle()
    }, timeoutMs)
  }

  arm()

  return {
    notifyActivity: () => {
      if (running) arm()
    },
    stop: () => {
      running = false
      clear()
    }
  }
}
