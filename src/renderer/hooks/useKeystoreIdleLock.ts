import { useEffect } from 'react'

import { useObservableState } from 'observable-hooks'
import { useDispatch } from 'react-redux'

import { observableState } from '../helpers/stateHelper'
import {
  createIdlePrivateController,
  readIdlePrivateEnabled,
  writeIdlePrivateEnabled
} from '../services/wallet/keystoreIdleLock'
import { actions } from '../store/app/slice'

const { get$: idlePrivateEnabled$, set: setIdlePrivateEnabledState } = observableState(readIdlePrivateEnabled())

export { idlePrivateEnabled$ }

export const setIdlePrivateEnabled = (enabled: boolean) => {
  writeIdlePrivateEnabled(enabled)
  setIdlePrivateEnabledState(enabled)
}

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'] as const

/**
 * Turns on private mode after a period with no pointer, key, or scroll activity.
 * The setting is on unless the user turns it off. Coming back does not turn private mode off.
 */
export const useKeystoreIdleLock = () => {
  const enabled = useObservableState(idlePrivateEnabled$, readIdlePrivateEnabled())
  const dispatch = useDispatch()

  useEffect(() => {
    if (!enabled) return

    const controller = createIdlePrivateController(() => {
      dispatch(actions.changePrivateData(true))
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
      ACTIVITY_EVENTS.forEach((eventName) => window.removeEventListener(eventName, onActivity))
    }
  }, [dispatch, enabled])

  return { enabled }
}
