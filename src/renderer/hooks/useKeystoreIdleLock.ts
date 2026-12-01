import { useEffect } from 'react'

import { option as O } from 'fp-ts'
import { useObservableState } from 'observable-hooks'

import { observableState } from '../helpers/stateHelper'
import { keystoreService } from '../services/wallet/keystore'
import {
  createIdleLockController,
  readKeystoreIdleLockEnabled,
  writeKeystoreIdleLockEnabled
} from '../services/wallet/keystoreIdleLock'
import { isKeystoreUnlocked } from '../services/wallet/types'

const { get$: keystoreIdleLockEnabled$, set: setIdleLockEnabledState } = observableState(readKeystoreIdleLockEnabled())

export { keystoreIdleLockEnabled$ }

export const setKeystoreIdleLockEnabled = (enabled: boolean) => {
  writeKeystoreIdleLockEnabled(enabled)
  setIdleLockEnabledState(enabled)
}

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'] as const

/**
 * Locks an unlocked keystore after a period with no pointer, key, or scroll activity.
 * The setting is on unless the user turns it off. Ledger and Vultisig are left alone.
 */
export const useKeystoreIdleLock = () => {
  const enabled = useObservableState(keystoreIdleLockEnabled$, readKeystoreIdleLockEnabled())

  useEffect(() => {
    if (!enabled) return

    const controller = createIdleLockController(() => {
      const state = keystoreService.keystoreState()
      if (O.isSome(state) && isKeystoreUnlocked(state.value)) {
        // Typed as void, implemented as async. Returning it lets a rejection settle here.
        void Promise.resolve()
          .then(() => keystoreService.lock())
          .catch(() => undefined)
      }
    })

    const subscription = keystoreService.keystoreState$.subscribe((state) => {
      controller.notifyUnlocked(O.isSome(state) && isKeystoreUnlocked(state.value))
    })

    let lastMove = 0
    const onActivity = (event: Event) => {
      if (event.type === 'mousemove') {
        const now = Date.now()
        if (now - lastMove < 1000) return
        lastMove = now
      }
      controller.notifyActivity()
    }

    ACTIVITY_EVENTS.forEach((eventName) => window.addEventListener(eventName, onActivity, { passive: true }))

    return () => {
      controller.stop()
      subscription.unsubscribe()
      ACTIVITY_EVENTS.forEach((eventName) => window.removeEventListener(eventName, onActivity))
    }
  }, [enabled])

  return { enabled }
}
