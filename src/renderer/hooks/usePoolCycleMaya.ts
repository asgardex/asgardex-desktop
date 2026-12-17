import { useMayachainContext } from '../contexts/MayachainContext'
import { useProtocolPoolCycle } from './usePoolCycle'

export const usePoolCycleMaya = (enabled = true) => {
  const { mimir$, reloadMimir, mayachainConstantsState$, reloadMayachainConstants } = useMayachainContext()
  return useProtocolPoolCycle(
    { mimir$, reloadMimir, constantsState$: mayachainConstantsState$, reloadConstants: reloadMayachainConstants },
    enabled
  )
}
