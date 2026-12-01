export const KEYSTORE_IDLE_LOCK_MINUTES = 5
export const KEYSTORE_IDLE_LOCK_MS = KEYSTORE_IDLE_LOCK_MINUTES * 60 * 1000
export const KEYSTORE_IDLE_LOCK_STORAGE_KEY = 'asgdx-keystore-idle-lock'

export const readKeystoreIdleLockEnabled = (): boolean => {
  try {
    return localStorage.getItem(KEYSTORE_IDLE_LOCK_STORAGE_KEY) !== 'false'
  } catch {
    return true
  }
}

export const writeKeystoreIdleLockEnabled = (enabled: boolean): void => {
  localStorage.setItem(KEYSTORE_IDLE_LOCK_STORAGE_KEY, enabled ? 'true' : 'false')
}

export type IdleLockController = {
  notifyActivity: () => void
  notifyUnlocked: (unlocked: boolean) => void
  stop: () => void
}

/**
 * Arms a single timer while the keystore is unlocked. Activity restarts it.
 * The timer is cleared when the keystore locks or the controller stops.
 */
export const createIdleLockController = (
  lock: () => void,
  timeoutMs = KEYSTORE_IDLE_LOCK_MS,
  schedule: (fn: () => void, ms: number) => number = (fn, ms) => window.setTimeout(fn, ms) as unknown as number,
  cancel: (id: number) => void = (id) => window.clearTimeout(id)
): IdleLockController => {
  let timer: number | undefined
  let unlocked = false

  const clear = () => {
    if (timer !== undefined) cancel(timer)
    timer = undefined
  }

  const arm = () => {
    clear()
    if (!unlocked) return
    timer = schedule(() => {
      timer = undefined
      if (unlocked) lock()
    }, timeoutMs)
  }

  return {
    notifyActivity: () => {
      if (unlocked) arm()
    },
    notifyUnlocked: (next) => {
      unlocked = next
      if (next) arm()
      else clear()
    },
    stop: () => {
      unlocked = false
      clear()
    }
  }
}
