import { useMidgardMayaContext } from '../contexts/MidgardMayaContext'
import { ActionsPage } from '../services/midgard/mayaMidgard/types'
import { useProtocolHistoryActions } from './useMidgardHistoryActions'

export const useMayaMidgardHistoryActions = (itemsPerPage = 10) => {
  const {
    service: {
      actions: { getActions$ }
    }
  } = useMidgardMayaContext()
  return useProtocolHistoryActions<ActionsPage>(getActions$, itemsPerPage)
}
