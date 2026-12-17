import { Action as ActionAPI, MidgardApi } from '@xchainjs/xchain-midgard'

import { createActionsServiceFactory } from '../factory/actions'
import { getRequestType, mapAction } from './action.utils'
import { Action } from './types'

export const createActionsService = createActionsServiceFactory<MidgardApi, ActionAPI, Action>({
  // THOR's client also takes the requested TxType, as `txType` after `type`
  fetchActions: (api, { address, txid, asset, requestType, type, limit, offset }) =>
    api.getActions(address, txid, asset, requestType, type, undefined, limit, offset),
  getRequestType,
  mapAction
})
