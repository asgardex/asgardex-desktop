import { Action as ActionAPI, MidgardApi } from '@xchainjs/xchain-mayamidgard'

import { createActionsServiceFactory } from '../factory/actions'
import { getRequestType, mapAction } from './action.utils'
import { Action } from './types'

export const createActionsService = createActionsServiceFactory<MidgardApi, ActionAPI, Action>({
  fetchActions: (api, { address, txid, asset, requestType, limit, offset }) =>
    api.getActions(address, txid, asset, requestType, undefined, limit, offset),
  getRequestType,
  mapAction
})
